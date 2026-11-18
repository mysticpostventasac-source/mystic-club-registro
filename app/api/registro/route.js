import { randomUUID } from "node:crypto";
import { BUCKET_FACTURAS } from "@/lib/server/config";
import { correoCliente, correoInterno } from "@/lib/server/correo";
import { actualizarRespaldo } from "@/lib/server/excel";
import { calcularGarantias, rangoEdad } from "@/lib/server/fechas";
import { supabaseAdmin } from "@/lib/server/supabase";
import { leerRegistro, nombreSeguro } from "@/lib/server/validar";

export const runtime = "nodejs";
export const maxDuration = 60;

const responder = (status, body) => Response.json(body, { status });

export async function POST(req) {
  let fd;
  try {
    fd = await req.formData();
  } catch {
    return responder(400, { ok: false, error: "No pudimos leer el formulario. Intente de nuevo." });
  }

  // Campo trampa: los bots lo llenan, las personas no lo ven.
  if (fd.get("empresa_web")) return responder(200, { ok: true });

  const { datos, archivos, error } = leerRegistro(fd);
  if (error) return responder(400, { ok: false, error });

  let sb;
  try {
    sb = supabaseAdmin();
  } catch (e) {
    console.error(e);
    return responder(500, { ok: false, error: "El registro no está disponible en este momento. Intente más tarde." });
  }

  const id = randomUUID();
  const garantia = calcularGarantias(datos.fecha_compra, datos.productos, datos.modelos);

  // 1. Facturas al bucket privado.
  const adjuntos = [];
  const rutas = [];
  try {
    for (const [i, f] of archivos.entries()) {
      const nombre = `${i + 1}-${nombreSeguro(f.name)}`;
      const ruta = `${id}/${nombre}`;
      const buffer = Buffer.from(await f.arrayBuffer());
      const { error: e } = await sb.storage.from(BUCKET_FACTURAS).upload(ruta, buffer, { contentType: f.type });
      if (e) throw e;
      rutas.push(ruta);
      adjuntos.push({ nombre, buffer, tipo: f.type });
    }
  } catch (e) {
    console.error("Subida de facturas:", e);
    if (rutas.length) await sb.storage.from(BUCKET_FACTURAS).remove(rutas);
    return responder(500, { ok: false, error: "No pudimos guardar sus facturas. Intente de nuevo." });
  }

  // 2. Registro en la base de datos.
  const { error: eDb } = await sb.from("registros").insert({
    id,
    ...datos,
    rango_edad: rangoEdad(datos.fecha_nacimiento),
    facturas: rutas,
    garantias: garantia.items,
    garantia_doble: garantia.doble,
    acepta_terminos: true,
  });
  if (eDb) {
    console.error("Insertar registro:", eDb);
    await sb.storage.from(BUCKET_FACTURAS).remove(rutas);
    return responder(500, { ok: false, error: "No pudimos guardar su registro. Intente de nuevo." });
  }

  // 3. Respaldo en Excel y correos. Si fallan, el registro ya quedó guardado: se informa en los logs.
  let excel = null;
  try {
    excel = await actualizarRespaldo(sb);
  } catch (e) {
    console.error("Respaldo Excel:", e);
  }

  const [cli, int] = await Promise.allSettled([
    correoCliente(datos, garantia),
    correoInterno(datos, { id, garantia, adjuntos, excel }),
  ]);
  if (cli.status === "rejected") console.error("Correo al cliente:", cli.reason);
  if (int.status === "rejected") console.error("Correo interno:", int.reason);

  return responder(200, { ok: true, correo: cli.status === "fulfilled" });
}
