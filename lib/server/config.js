// Configuración del negocio. Todo lo sensible viene de variables de entorno (ver .env.example).

import catalogo from "../catalogo.json" with { type: "json" };

// ---- Garantía ----
// Meses por categoría en lib/catalogo.json, contados desde la FECHA DE COMPRA.
// Regla de promoción: si el cliente registra `minimoParaDoble` productos o más, la garantía de CADA producto se multiplica por `factor`.
export const GARANTIA = {
  porProducto: Object.fromEntries(Object.entries(catalogo.categorias).map(([cat, c]) => [cat, c.meses])),
  minimoParaDoble: 2,
  factor: 2,
};

// Modelo por categoría: { "Horno a gas": { "MI-AHOG60": { codigo, linea, tipo, img } } }
export const MODELOS = Object.fromEntries(
  Object.entries(catalogo.categorias).map(([cat, c]) => [cat, Object.fromEntries(c.modelos.map((m) => [m.codigo, m]))])
);

export const REGIONES = catalogo.regiones;
export const TIENDAS = catalogo.tiendas;
export const OTRA_TIENDA = "Otra tienda";

// Zona horaria para fechas en el Excel y los correos.
export const ZONA_HORARIA = process.env.ZONA_HORARIA || "America/Panama";

// ---- Correo ----
export const CORREO = {
  remitente: process.env.MAIL_FROM || "Mystic Italy Instalaciones <instalacionesmysticitaly@mysticlatinoamerica.com>",
  // Buzón interno que recibe cada registro con las facturas y el Excel actualizado.
  interno: process.env.MAIL_INTERNO || "instalacionesmysticitaly@mysticlatinoamerica.com",
  // Dirección pública del sitio, para el logo de los correos.
  sitio: (process.env.SITE_URL || "").replace(/\/$/, ""),
};

export const CONTACTO = {
  email: "sac@mysticlatinoamerica.com",
  whatsapp: "6314-6220",
  horario: "Lunes a viernes de 8:00 a.m. a 5:00 p.m. · Sábados de 8:00 a.m. a 12:00 p.m.",
};

// ---- Almacenamiento ----
export const BUCKET_FACTURAS = "facturas";
export const BUCKET_RESPALDOS = "respaldos";
export const ARCHIVO_RESPALDO = "registros-mystic-club.xlsx";
