import { randomUUID } from "node:crypto";
import { correoCliente, correoInterno } from "@/lib/server/correo";
import { calcularGarantias, rangoEdad } from "@/lib/server/fechas";
import { guardarRegistro } from "@/lib/server/postgres";
import { actualizarRespaldo } from "@/lib/server/excel";
import { leerRegistro } from "@/lib/server/validar";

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

  const id = randomUUID();
  const garantia = calcularGarantias(datos.fecha_compra, datos.productos, datos.modelos);

  // 1. Guardar en Vercel Postgres
  try {
    await guardarRegistro({
      id,
      ...datos,
      rango_edad: rangoEdad(datos.fecha_nacimiento),
      doble: garantia.doble ? 1 : 0,
      garantias: garantia.items,
      acepta_terminos: 1,
    });
    console.log("Registro guardado en Postgres:", id);
  } catch (eDb) {
    console.error("Error guardando en Postgres:", eDb);
    return responder(500, { ok: false, error: "No pudimos guardar su registro. Intente de nuevo." });
  }

  // 2. Generar Excel de respaldo (opcional, se envía en correo interno)
  let excel = null;
  try {
    excel = await actualizarRespaldo();
    console.log("Excel de respaldo generado");
  } catch (e) {
    console.error("Error generando Excel:", e);
  }

  // 3. Enviar correos. Si fallan, el registro ya quedó guardado: se informa en los logs.
  const [cli, int] = await Promise.allSettled([
    correoCliente(datos, garantia),
    correoInterno(datos, { id, garantia, archivos, excel }),
  ]);
  if (cli.status === "rejected") console.error("Correo al cliente:", cli.reason);
  if (int.status === "rejected") console.error("Correo interno:", int.reason);

  return responder(200, { ok: true, correo: cli.status === "fulfilled" });
}
