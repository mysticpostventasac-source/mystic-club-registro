import { timingSafeEqual } from "node:crypto";
import { generarExcel } from "@/lib/server/excel";
import { hoyISO } from "@/lib/server/fechas";
import { supabaseAdmin, todosLosRegistros } from "@/lib/server/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Descarga del Excel con todos los registros, al momento.
// Abrir /api/respaldo en el navegador: pide usuario (cualquiera) y la contraseña ADMIN_PASSWORD.
function autorizado(req) {
  const clave = process.env.ADMIN_PASSWORD;
  if (!clave) return false;
  const [tipo, valor] = (req.headers.get("authorization") || "").split(" ");
  if (tipo !== "Basic" || !valor) return false;
  const pass = Buffer.from(valor, "base64").toString().split(":").slice(1).join(":");
  const a = Buffer.from(pass), b = Buffer.from(clave);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req) {
  if (!autorizado(req)) {
    return new Response("Acceso restringido", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Mystic Club"' } });
  }
  try {
    const buffer = await generarExcel(await todosLosRegistros(supabaseAdmin()));
    return new Response(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="registros-mystic-club-${hoyISO()}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error(e);
    return new Response("No se pudo generar el Excel.", { status: 500 });
  }
}
