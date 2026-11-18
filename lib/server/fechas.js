import { GARANTIA, MODELOS, ZONA_HORARIA } from "./config.js";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

// "YYYY-MM-DD" → Date a medianoche UTC (sin corrimientos por zona horaria).
export function fechaUTC(iso) {
  if (!ISO.test(iso || "")) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1, d));
  return f.getUTCFullYear() === y && f.getUTCMonth() === m - 1 && f.getUTCDate() === d ? f : null;
}

export const aISO = (f) => f.toISOString().slice(0, 10);

// Hoy en la zona horaria del negocio, como "YYYY-MM-DD".
export function hoyISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function sumarMeses(f, meses) {
  const y = f.getUTCFullYear(), m = f.getUTCMonth() + meses, d = f.getUTCDate();
  const ultimo = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, ultimo)));
}

// Una garantía por producto. Con 2 productos o más, cada garantía se duplica.
// `modelos` va alineado con `productos` (mismo orden).
export function calcularGarantias(fechaCompra, productos, modelos = []) {
  const compra = fechaUTC(fechaCompra);
  const doble = productos.length >= GARANTIA.minimoParaDoble;
  const items = productos.map((producto, i) => {
    const base = GARANTIA.porProducto[producto];
    const meses = doble ? base * GARANTIA.factor : base;
    const m = MODELOS[producto]?.[modelos[i]];
    return { producto, modelo: m?.codigo ?? null, linea: m?.linea ?? null, meses_base: base, meses, vence: aISO(sumarMeses(compra, meses)) };
  });
  return { doble, items };
}

// "Horno a gas: 4 años" / "Extractor: 1 año"
export function duracion(meses) {
  if (meses % 12 === 0) return meses === 12 ? "1 año" : `${meses / 12} años`;
  return `${meses} meses`;
}

export function rangoEdad(fechaNac) {
  const n = fechaUTC(fechaNac), h = fechaUTC(hoyISO());
  let edad = h.getUTCFullYear() - n.getUTCFullYear();
  if (h.getUTCMonth() < n.getUTCMonth() || (h.getUTCMonth() === n.getUTCMonth() && h.getUTCDate() < n.getUTCDate())) edad--;
  if (edad < 25) return "18 a 24";
  if (edad < 35) return "25 a 34";
  if (edad < 45) return "35 a 44";
  if (edad < 55) return "45 a 54";
  if (edad < 65) return "55 a 64";
  return "65 o más";
}

// Fecha legible en español: 12 de noviembre de 2027
export function fechaLarga(iso) {
  return new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(fechaUTC(iso));
}

// Fecha/hora de un timestamptz convertida a la hora local del negocio, como Date "de pared" en UTC (para Excel).
export function horaLocalParaExcel(ts) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: ZONA_HORARIA, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(ts)).map((x) => [x.type, x.value])
  );
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute));
}
