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
  console.log("=== INICIO POST /api/registro ===");

  let fd;
  try {
    fd = await req.formData();
    console.log("FormData leído exitosamente");
  } catch (e) {
    console.error("Error leyendo FormData:", e);
    return responder(400, { ok: false, error: "No pudimos leer el formulario. Intente de nuevo." });
  }

  // Campo trampa: los bots lo llenan, las personas no lo ven.
  if (fd.get("empresa_web")) return responder(200, { ok: true });

  const { datos, archivos, error } = leerRegistro(fd);
  if (error) {
    console.error("Error en leerRegistro:", error);
    return responder(400, { ok: false, error });
  }

  console.log("Datos recibidos:", { id: datos.id, nombre: datos.nombre, email: datos.email });

  const id = randomUUID();
  const garantia = calcularGarantias(datos.fecha_compra, datos.productos, datos.modelos);

  // 1. Guardar en Vercel Postgres
  try {
    console.log("Intentando guardar registro en Postgres...");
    const registroData = {
      id,
      nombre: datos.nombre,
      email: datos.email,
      celular: datos.celular || null,
      pais: datos.pais || null,
      provincia: datos.provincia || null,
      direccion: datos.direccion || null,
      tienda: datos.tienda || null,
      sucursal: datos.sucursal || null,
      fecha_compra: datos.fecha_compra || null,
      productos: Array.isArray(datos.productos) ? datos.productos.join(", ") : datos.productos,
      linea: datos.linea || null,
      doble: garantia.doble ? 1 : 0,
      garantias: JSON.stringify(garantia.items),
      contacto: Array.isArray(datos.contacto_preferido) ? datos.contacto_preferido.join(", ") : datos.contacto_preferido,
      fecha_nacimiento: datos.fecha_nacimiento || null,
      rango_edad: rangoEdad(datos.fecha_nacimiento),
      genero: datos.genero || null,
      civil: datos.estado_civil || null,
      vivienda: datos.tipo_vivienda || null,
      red: datos.red_social || null,
      conocio: datos.como_conocio || null,
      marca: datos.marca_anterior || null,
      pagina: datos.pagina_visitada || null,
    };

    console.log("Datos para Postgres:", JSON.stringify(registroData).substring(0, 200));

    await guardarRegistro(registroData);
    console.log("✓ Registro guardado en Postgres:", id);
  } catch (eDb) {
    console.error("✗ Error guardando en Postgres:", eDb.message || eDb);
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
