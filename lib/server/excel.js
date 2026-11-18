import ExcelJS from "exceljs";
import { ARCHIVO_RESPALDO, BUCKET_RESPALDOS, GARANTIA } from "./config.js";
import { duracion, fechaUTC, hoyISO, horaLocalParaExcel } from "./fechas.js";
import { todosLosRegistros } from "./supabase.js";

const CREMA = "FFF5E6D0";
const CARBON = "FF161615";
const FECHA = { numFmt: "dd/mm/yyyy" };

// Hoja 1 · una fila por producto: es la que se usa para controlar vencimientos.
const COL_GARANTIAS = [
  { header: "Cliente", key: "nombre", width: 26 },
  { header: "Celular", key: "celular", width: 15 },
  { header: "Correo", key: "email", width: 30 },
  { header: "País", key: "pais", width: 11 },
  { header: "Provincia / Estado", key: "provincia", width: 18 },
  { header: "Producto", key: "producto", width: 18 },
  { header: "Modelo", key: "modelo", width: 17 },
  { header: "Línea", key: "linea", width: 11 },
  { header: "Fecha de compra", key: "compra", width: 14, style: FECHA },
  { header: "Garantía base (meses)", key: "base", width: 11 },
  { header: "Duplicada", key: "doble", width: 10 },
  { header: "Garantía total (meses)", key: "meses", width: 11 },
  { header: "Garantía vence", key: "vence", width: 14, style: FECHA },
  { header: "Días restantes", key: "dias", width: 10 },
  { header: "Estado", key: "estado", width: 12 },
  { header: "Tienda", key: "tienda", width: 18 },
  { header: "Sucursal", key: "sucursal", width: 18 },
  { header: "ID registro", key: "id", width: 38 },
];

// Hoja 2 · una fila por cliente con todos sus datos.
const COL_REGISTROS = [
  { header: "Fecha de registro", key: "registro", width: 18, style: { numFmt: "dd/mm/yyyy hh:mm" } },
  { header: "Nombre", key: "nombre", width: 26 },
  { header: "Correo", key: "email", width: 30 },
  { header: "Celular", key: "celular", width: 15 },
  { header: "País", key: "pais", width: 11 },
  { header: "Provincia / Estado", key: "provincia", width: 18 },
  { header: "Dirección", key: "direccion", width: 34 },
  { header: "Tienda", key: "tienda", width: 18 },
  { header: "Sucursal", key: "sucursal", width: 18 },
  { header: "Fecha de compra", key: "compra", width: 14, style: FECHA },
  { header: "Productos y modelos", key: "productos", width: 40 },
  { header: "Línea", key: "linea", width: 16 },
  { header: "Garantía duplicada", key: "doble", width: 11 },
  { header: "Garantías", key: "garantias", width: 46 },
  { header: "Contacto preferido", key: "contacto", width: 22 },
  { header: "Fecha de nacimiento", key: "nacimiento", width: 14, style: FECHA },
  { header: "Rango de edad", key: "edad", width: 11 },
  { header: "Género", key: "genero", width: 11 },
  { header: "Estado civil", key: "civil", width: 12 },
  { header: "Vivienda", key: "vivienda", width: 12 },
  { header: "Red social", key: "red", width: 12 },
  { header: "Conoció la marca por", key: "conocio", width: 18 },
  { header: "Marca anterior", key: "marca", width: 16 },
  { header: "Página visitada", key: "pagina", width: 24 },
  { header: "Facturas (Supabase)", key: "facturas", width: 40 },
  { header: "Estado interno", key: "estado_interno", width: 12 },
  { header: "ID", key: "id", width: 38 },
];

function cabecera(ws) {
  const head = ws.getRow(1);
  head.height = 32;
  head.eachCell((c) => {
    c.font = { bold: true, color: { argb: CREMA } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CARBON } };
    c.alignment = { vertical: "middle", wrapText: true };
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columns.length } };
}

const fmtFecha = (iso) => { const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; };

export async function generarExcel(filas) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Mystic Club";
  wb.created = new Date();

  // ---- Garantías ----
  const wg = wb.addWorksheet("Garantías", { views: [{ state: "frozen", ySplit: 1, xSplit: 1 }] });
  wg.columns = COL_GARANTIAS;
  const L = (key) => wg.getColumn(key).letter;
  let n = 1;
  for (const r of filas) {
    for (const g of r.garantias || []) {
      const row = wg.addRow({
        nombre: r.nombre, celular: r.celular, email: r.email, pais: r.pais, provincia: r.provincia,
        producto: g.producto, modelo: g.modelo, linea: g.linea, compra: fechaUTC(r.fecha_compra), base: g.meses_base, doble: r.garantia_doble ? "Sí" : "No",
        meses: g.meses, vence: fechaUTC(g.vence), tienda: r.tienda, sucursal: r.sucursal, id: r.id,
      });
      n = row.number;
      const v = `${L("vence")}${n}`;
      row.getCell("dias").value = { formula: `IF(${v}="","",${v}-TODAY())` };
      row.getCell("estado").value = { formula: `IF(${v}="","",IF(${v}<TODAY(),"Vencida",IF(${v}-TODAY()<=30,"Por vencer","Vigente")))` };
    }
  }
  cabecera(wg);
  wg.getColumn("dias").numFmt = "0";
  if (n > 1) {
    const regla = (texto, fondo, letra) => ({
      type: "containsText", operator: "containsText", text: texto,
      style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: fondo } }, font: { color: { argb: letra }, bold: true } },
    });
    wg.addConditionalFormatting({
      ref: `${L("estado")}2:${L("estado")}${n}`,
      rules: [regla("Vencida", "FFF8D7D3", "FF9B1C14"), regla("Por vencer", "FFFCEFCB", "FF8A5A00"), regla("Vigente", "FFDDF1E2", "FF1B6B35")],
    });
  }

  // ---- Registros ----
  const wr = wb.addWorksheet("Registros", { views: [{ state: "frozen", ySplit: 1, xSplit: 2 }] });
  wr.columns = COL_REGISTROS;
  for (const r of filas) {
    wr.addRow({
      registro: horaLocalParaExcel(r.created_at),
      nombre: r.nombre, email: r.email, celular: r.celular, pais: r.pais, provincia: r.provincia, direccion: r.direccion,
      tienda: r.tienda, sucursal: r.sucursal, compra: fechaUTC(r.fecha_compra), productos: (r.productos || []).map((p, i) => (r.modelos?.[i] ? `${p} (${r.modelos[i]})` : p)).join("\n"), linea: r.linea,
      doble: r.garantia_doble ? "Sí" : "No",
      garantias: (r.garantias || []).map((g) => `${g.producto}${g.modelo ? " " + g.modelo : ""}: ${duracion(g.meses)} (vence ${fmtFecha(g.vence)})`).join("\n"),
      contacto: (r.contacto_preferido || []).join(", "), nacimiento: fechaUTC(r.fecha_nacimiento), edad: r.rango_edad,
      genero: r.genero, civil: r.estado_civil, vivienda: r.tipo_vivienda, red: r.red_social, conocio: r.como_conocio,
      marca: r.marca_anterior, pagina: r.pagina_visitada, facturas: (r.facturas || []).join("\n"), estado_interno: r.estado, id: r.id,
    });
  }
  cabecera(wr);
  for (const k of ["garantias", "productos"]) wr.getColumn(k).alignment = { wrapText: true, vertical: "top" };

  // ---- Léame ----
  const info = wb.addWorksheet("Léame");
  info.columns = [{ width: 120 }];
  const reglas = Object.entries(GARANTIA.porProducto).map(([p, m]) => `${p}: ${duracion(m)}`).join(" · ");
  [
    "Respaldo de registros Mystic Club. Se regenera completo con cada registro nuevo.",
    `Generado: ${hoyISO()}. La fuente principal de datos es la tabla "registros" en Supabase.`,
    `Garantía base desde la fecha de compra → ${reglas}.`,
    `Si el cliente registra ${GARANTIA.minimoParaDoble} productos o más, la garantía de cada producto se multiplica por ${GARANTIA.factor}.`,
    "Hoja 'Garantías': una fila por producto. 'Días restantes' y 'Estado' se recalculan al abrir el archivo. Por vencer = 30 días o menos.",
  ].forEach((t) => info.addRow([t]));

  return Buffer.from(await wb.xlsx.writeBuffer());
}

// Regenera el Excel con todos los registros y lo guarda en Storage (archivo actual + copia del día).
export async function actualizarRespaldo(sb) {
  const buffer = await generarExcel(await todosLosRegistros(sb));
  const tipo = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const subir = (ruta) => sb.storage.from(BUCKET_RESPALDOS).upload(ruta, buffer, { contentType: tipo, upsert: true });
  const [a, b] = await Promise.all([subir(ARCHIVO_RESPALDO), subir(`historial/registros-${hoyISO()}.xlsx`)]);
  if (a.error) throw a.error;
  if (b.error) console.error("Respaldo diario:", b.error);
  return buffer;
}
