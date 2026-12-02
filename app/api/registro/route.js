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
  console.log("1. INICIO POST /api/registro");

  let fd;
  try {
    console.log("2. Leyendo FormData...");
    fd = await req.formData();
    console.log("3. OK FormData leido");
  } catch (e) {
    console.error("3. FAIL FormData:", String(e));
    return responder(400, { ok: false, error: "No pudimos leer el formulario." });
  }

  if (fd.get("empresa_web")) return responder(200, { ok: true });

  console.log("4. Llamando leerRegistro...");
  let datos, archivos, error;
  try {
    const res = leerRegistro(fd);
    datos = res.datos;
    archivos = res.archivos;
    error = res.error;
    console.log("5. OK leerRegistro completado");
  } catch (e) {
    console.error("5. FAIL leerRegistro:", String(e));
    return responder(500, { ok: false, error: "Error en validacion." });
  }

  if (error) {
    console.error("6. FAIL validacion:", error);
    return responder(400, { ok: false, error });
  }

  console.log("6. OK Datos OK. Generando UUID...");
  const id = randomUUID();
  const garantia = calcularGarantias(datos.fecha_compra, datos.productos, datos.modelos);

  console.log("7. Guardando en Postgres...");
  try {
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

    console.log("7b. Llamando guardarRegistro...");
    await guardarRegistro(registroData);
    console.log("8. OK Registro guardado en Postgres");
  } catch (eDb) {
    console.error("8. FAIL Postgres:", String(eDb));
    return responder(500, { ok: false, error: "Error Postgres." });
  }

  console.log("9. Generando Excel...");
  let excel = null;
  try {
    excel = await actualizarRespaldo();
    console.log("10. OK Excel generado");
  } catch (e) {
    console.error("10. WARN Excel:", String(e));
  }

  console.log("11. Enviando correos...");
  const [cli, int] = await Promise.allSettled([
    correoCliente(datos, garantia),
    correoInterno(datos, { id, garantia, archivos, excel }),
  ]);
  if (cli.status === "rejected") console.error("WARN Correo cliente:", String(cli.reason));
  if (int.status === "rejected") console.error("WARN Correo interno:", String(int.reason));

  console.log("12. FIN - Devolviendo OK");
  return responder(200, { ok: true, correo: cli.status === "fulfilled" });
}
