import { GARANTIA, MODELOS, OTRA_TIENDA, REGIONES, TIENDAS } from "./config.js";
import { fechaUTC, hoyISO } from "./fechas.js";

const TIPOS = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];
const MAX_ARCHIVO = 4 * 1024 * 1024;
const MAX_PRODUCTOS = 5;

const txt = (v, max = 160) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

// Lee y valida el FormData del formulario. Devuelve { datos, archivos } o { error }.
export function leerRegistro(fd) {
  const g = (k, max) => txt(fd.get(k), max);
  const lista = (k) => [...new Set(fd.getAll(k).map((v) => txt(v, 80)).filter(Boolean))].slice(0, 12);

  const datos = {
    nombre: g("nombre", 120),
    email: g("email", 160).toLowerCase(),
    celular: g("celular", 20),
    pais: g("pais", 60),
    provincia: g("provincia", 60),
    direccion: g("direccion", 300),
    fecha_nacimiento: g("fecha_nacimiento", 10),
    genero: g("genero", 40),
    estado_civil: g("estado_civil", 40),
    tipo_vivienda: g("tipo_vivienda", 40),
    red_social: g("red_social", 40),
    contacto_preferido: lista("contacto"),
    tienda: g("tienda", 120),
    sucursal: null,
    fecha_compra: g("fecha_compra", 10),
    productos: [],
    modelos: [],
    como_conocio: g("como_conocio", 60),
    marca_anterior: g("marca_anterior", 80) || null,
    visito_web: g("visito_web") === "Sí",
    pagina_visitada: g("pagina_visitada", 200) || null,
  };

  const faltan = {
    nombre: "Nombre y apellido", email: "Correo electrónico", celular: "Celular", pais: "País", provincia: "Provincia / Estado", direccion: "Dirección",
    fecha_nacimiento: "Fecha de nacimiento", genero: "Género", estado_civil: "Estado civil", tipo_vivienda: "Tipo de vivienda",
    red_social: "Red social", tienda: "Tienda", fecha_compra: "Fecha de compra", como_conocio: "Dónde conoció la marca",
  };
  for (const [k, nombre] of Object.entries(faltan)) if (!datos[k]) return { error: `Falta el campo «${nombre}».` };
  if (!datos.contacto_preferido.length) return { error: "Indique cómo prefiere ser contactado." };
  // Productos uno por uno: cantidad N → producto_1..N (tipo) y modelo_1..N. Se permiten tipos repetidos.
  const cantidad = Number(g("cantidad", 2));
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_PRODUCTOS) return { error: "Indique cuántos productos va a registrar." };
  for (let i = 1; i <= cantidad; i++) {
    const tipo = g(`producto_${i}`, 60);
    const ref = cantidad > 1 ? ` del producto ${i}` : "";
    if (!GARANTIA.porProducto[tipo]) return { error: `Seleccione el tipo${ref}.` };
    const m = MODELOS[tipo][g(`modelo_${i}`, 40)];
    if (!m) return { error: `Seleccione el modelo${ref}.` };
    datos.productos.push(tipo);
    datos.modelos.push(m.codigo);
  }
  datos.linea = [...new Set(datos.productos.map((p, i) => MODELOS[p][datos.modelos[i]].linea))].join(", ");
  // Tienda del catálogo (con sucursal obligatoria) u "Otra tienda" con su nombre.
  if (datos.tienda === OTRA_TIENDA) {
    datos.tienda = g("tienda_otra", 120);
    if (!datos.tienda) return { error: "Escriba el nombre de la tienda." };
  } else if (TIENDAS[datos.tienda]) {
    const suc = g("sucursal", 80);
    if (!TIENDAS[datos.tienda].sucursales.some((s) => s.nombre === suc)) return { error: `Seleccione la sucursal de ${datos.tienda}.` };
    datos.sucursal = suc;
  } else return { error: "Seleccione la tienda donde compró." };
  if (!fd.get("visito_web")) return { error: "Indique si visitó una página web antes de comprar." };
  if (datos.visito_web && !datos.pagina_visitada) return { error: "Indique qué página web visitó." };
  const region = REGIONES[datos.pais];
  if (!region) return { error: "Seleccione Panamá o Venezuela como país." };
  if (!region.lista.includes(datos.provincia)) return { error: `Seleccione ${region.etiqueta === "Estado" ? "el estado" : "la provincia"}.` };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(datos.email)) return { error: "Revise el correo electrónico." };
  if (!/^[0-9+()\-\s]{7,20}$/.test(datos.celular)) return { error: "Revise el número de celular." };

  const hoy = hoyISO();
  const nac = fechaUTC(datos.fecha_nacimiento);
  if (!nac || datos.fecha_nacimiento < "1920-01-01") return { error: "Revise la fecha de nacimiento." };
  const limite18 = `${Number(hoy.slice(0, 4)) - 18}${hoy.slice(4)}`;
  if (datos.fecha_nacimiento > limite18) return { error: "Debe ser mayor de 18 años para registrarse." };
  if (!fechaUTC(datos.fecha_compra) || datos.fecha_compra < "2020-01-01") return { error: "Revise la fecha de compra." };
  if (datos.fecha_compra > hoy) return { error: "La fecha de compra no puede ser posterior a hoy." };

  if (fd.get("acepta") !== "on") return { error: "Debe aceptar los términos y condiciones." };

  const archivos = [];
  for (const k of ["factura1", "factura2", "factura3"]) {
    const f = fd.get(k);
    if (!f || typeof f === "string" || !f.size) continue;
    if (!TIPOS.includes(f.type)) return { error: `"${f.name}" no es una imagen ni un PDF.` };
    if (f.size > MAX_ARCHIVO) return { error: `"${f.name}" pesa más de 4 MB.` };
    archivos.push(f);
  }
  if (!archivos.length || !(fd.get("factura1")?.size > 0)) return { error: "Adjunte la foto de su factura." };

  return { datos, archivos };
}

export function nombreSeguro(nombre) {
  return nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "_").slice(-60) || "factura";
}
