import { randomUUID } from "node:crypto";
import { correoCliente, correoInterno } from "@/lib/server/correo";
import { calcularGarantias, rangoEdad } from "@/lib/server/fechas";
import { guardarRegistro } from "@/lib/server/postgres";
import { leerRegistro } from "@/lib/server/validar";

export const runtime = "nodejs";
export const maxDuration = 60;

const json = (status, body) => Response.json(body, { status });

export async function POST(req) {
  try {
    console.log("=== POST /api/registro INICIO ===");

    // 1. LEER FORMULARIO
    console.log("PASO 1: Leyendo formulario...");
    let formData;
    try {
      formData = await req.formData();
    } catch (e) {
      console.error("FAIL 1: No se puede leer formData:", e.message);
      return json(400, { ok: false, error: "Error al leer el formulario" });
    }

    // 2. VALIDAR TRAMPA ANTI-BOT
    console.log("PASO 2: Validando anti-bot...");
    if (formData.get("empresa_web")) {
      console.log("OK 2: Campo trampa detectado (bot)");
      return json(200, { ok: true });
    }

    // 3. PROCESAR DATOS DEL FORMULARIO
    console.log("PASO 3: Procesando datos...");
    let datos, error;
    try {
      const resultado = leerRegistro(formData);
      datos = resultado.datos;
      error = resultado.error;
    } catch (e) {
      console.error("FAIL 3: leerRegistro error:", e.message);
      return json(500, { ok: false, error: "Error procesando formulario" });
    }

    if (error) {
      console.error("FAIL 3: Validación:", error);
      return json(400, { ok: false, error });
    }

    if (!datos || !datos.nombre || !datos.email) {
      console.error("FAIL 3: Datos incompletos");
      return json(400, { ok: false, error: "Datos incompletos" });
    }

    console.log("OK 3: Datos procesados:", datos.email);

    // 4. GENERAR ID Y CALCULAR GARANTÍAS
    console.log("PASO 4: Generando ID y garantías...");
    const id = randomUUID();
    let garantia;
    try {
      garantia = calcularGarantias(datos.fecha_compra, datos.productos, datos.modelos);
      console.log("OK 4: ID generado, garantías calculadas");
    } catch (e) {
      console.error("FAIL 4: Error calculando garantías:", e.message);
      garantia = { items: [], doble: false };
    }

    // 5. GUARDAR EN POSTGRES (PRINCIPAL)
    console.log("PASO 5: Guardando en Postgres...");
    try {
      const datosGuardar = {
        id,
        nombre: datos.nombre || null,
        email: datos.email || null,
        celular: datos.celular || null,
        pais: datos.pais || null,
        provincia: datos.provincia || null,
        direccion: datos.direccion || null,
        tienda: datos.tienda || null,
        sucursal: datos.sucursal || null,
        fecha_compra: datos.fecha_compra || null,
        productos: Array.isArray(datos.productos) ? datos.productos.join(", ") : (datos.productos || null),
        linea: datos.linea || null,
        doble: garantia.doble ? 1 : 0,
        garantias: JSON.stringify(garantia.items || []),
        contacto: Array.isArray(datos.contacto_preferido) ? datos.contacto_preferido.join(", ") : (datos.contacto_preferido || null),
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

      await guardarRegistro(datosGuardar);
      console.log("OK 5: Registro guardado en Postgres:", id);
    } catch (e) {
      console.error("FAIL 5: Error Postgres:", e.message);
      return json(500, { ok: false, error: "Error guardando registro" });
    }

    // 6. PREPARAR DATOS PARA CORREOS
    console.log("PASO 6: Preparando datos para correos...");
    const datosCorreo = {
      ...datos,
      productos: Array.isArray(datos.productos) ? datos.productos : [datos.productos].filter(Boolean),
      modelos: Array.isArray(datos.modelos) ? datos.modelos : [datos.modelos].filter(Boolean),
      contacto_preferido: Array.isArray(datos.contacto_preferido) ? datos.contacto_preferido : (datos.contacto_preferido ? [datos.contacto_preferido] : []),
    };

    // 7. ENVIAR CORREO AL CLIENTE (SIN BLOQUEAR)
    console.log("PASO 7: Enviando correo al cliente...");
    let correoClienteOk = false;
    try {
      await correoCliente(datosCorreo, garantia);
      correoClienteOk = true;
      console.log("OK 7: Correo al cliente enviado");
    } catch (e) {
      console.error("WARN 7: Error enviando correo al cliente:", e.message);
      // NO FRENAMOS - el registro ya se guardó
    }

    // 8. ENVIAR CORREO INTERNO (SIN BLOQUEAR)
    console.log("PASO 8: Enviando correo interno...");
    try {
      await correoInterno(datosCorreo, {
        id,
        garantia,
        adjuntos: []  // Sin adjuntos por ahora - las facturas son opcionales
      });
      console.log("OK 8: Correo interno enviado");
    } catch (e) {
      console.error("WARN 8: Error enviando correo interno:", e.message);
      // NO FRENAMOS
    }

    // 9. ÉXITO
    console.log("OK 9 FINAL: Registro completado exitosamente");
    return json(200, {
      ok: true,
      id,
      correo: correoClienteOk,
      mensaje: "Registro recibido correctamente. Revisa tu correo."
    });

  } catch (e) {
    console.error("ERROR GENERAL:", e.message);
    return json(500, { ok: false, error: "Error interno del servidor" });
  }
}
