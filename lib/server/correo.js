import nodemailer from "nodemailer";
import { CONTACTO, CORREO } from "./config.js";
import { duracion, fechaLarga } from "./fechas.js";

let transporte = null;
function smtp() {
  if (transporte) return transporte;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  const port = Number(SMTP_PORT || 587);
  const pass = SMTP_PASS.includes('%') ? decodeURIComponent(SMTP_PASS) : SMTP_PASS;
  transporte = nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass } });
  return transporte;
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const primerNombre = (n) => n.split(" ")[0];

// Plantilla con colores de marca. Tablas e inline styles para que se vea bien en Outlook y Gmail.
function plantilla({ titulo, cuerpo }) {
  const logo = CORREO.sitio
    ? `<img src="${CORREO.sitio}/img/logo-correo.png" width="200" alt="Mystic Italy · lujo redefinido" style="display:block;margin:0 auto;border:0">`
    : `<div style="font:600 28px Arial,sans-serif;color:#f5e6d0;text-align:center">mystic ITALY</div>`;
  return `<!doctype html><html lang="es"><body style="margin:0;background:#efe9df">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efe9df;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#161615;border-radius:16px;overflow:hidden">
<tr><td style="padding:32px 32px 8px">${logo}</td></tr>
<tr><td style="padding:16px 32px 8px;font:700 24px/1.25 Arial,sans-serif;color:#f5e6d0;text-align:center">${titulo}</td></tr>
<tr><td style="padding:8px 32px 32px;font:15px/1.6 Arial,sans-serif;color:#d8cfc1">${cuerpo}</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid #33302b;font:12px/1.6 Arial,sans-serif;color:#a0978a;text-align:center">
Mystic Italy · Latinoamérica<br>${esc(CONTACTO.email)} · WhatsApp ${esc(CONTACTO.whatsapp)} (solo chats)<br>${esc(CONTACTO.horario)}
</td></tr></table></td></tr></table></body></html>`;
}

const fila = (k, v) =>
  `<tr><td style="padding:6px 12px 6px 0;color:#a0978a;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;color:#f5e6d0">${esc(v)}</td></tr>`;

// Tabla de garantías por producto.
function tablaGarantias(g) {
  const filas = g.items
    .map((x) => `<tr><td style="padding:8px 12px;border-top:1px solid #33302b;color:#f5e6d0">${esc(x.producto)}${x.modelo ? `<br><span style="font-size:12px;color:#a0978a">${esc(x.modelo)} · Línea ${esc(x.linea)}</span>` : ""}</td><td style="padding:8px 12px;border-top:1px solid #33302b;color:#f5e6d0;white-space:nowrap">${esc(duracion(x.meses))}</td><td style="padding:8px 12px;border-top:1px solid #33302b;color:#d8cfc1;white-space:nowrap">${esc(fechaLarga(x.vence))}</td></tr>`)
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="font:14px/1.4 Arial,sans-serif;border:1px solid #33302b;border-radius:10px;margin:0 0 10px">
<tr><td style="padding:8px 12px;color:#a0978a">Producto</td><td style="padding:8px 12px;color:#a0978a">Garantía</td><td style="padding:8px 12px;color:#a0978a">Válida hasta</td></tr>${filas}</table>`;
}

export async function correoCliente(d, g) {
  const t = smtp();
  if (!t) throw new Error("SMTP no configurado");
  const nota = g.doble
    ? `<p style="margin:0 0 18px;color:#f5e6d0">Por registrar ${g.items.length} productos, <strong>la garantía de cada uno se duplicó</strong>.</p>`
    : `<p style="margin:0 0 18px;font-size:13px;color:#a0978a">Si registra 2 productos Mystic Italy o más, la garantía de cada uno se duplica.</p>`;
  const cuerpo = `
<p style="margin:0 0 14px">Hola ${esc(primerNombre(d.nombre))},</p>
<p style="margin:0 0 14px">Hemos recibido su información correctamente. Nuestro equipo de instalaciones lo contactará en los próximos días para <strong style="color:#f5e6d0">coordinar la instalación</strong> de su producto Mystic Italy.</p>
<p style="margin:0 0 8px">Resumen de su registro:</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font:14px/1.5 Arial,sans-serif;margin:0 0 18px">
${fila("Tienda", d.sucursal ? `${d.tienda} · ${d.sucursal}` : d.tienda)}${fila("Fecha de compra", fechaLarga(d.fecha_compra))}${fila("Ubicación", `${d.provincia}, ${d.pais}`)}${fila("Contacto preferido", d.contacto_preferido.join(", "))}
</table>
<p style="margin:0 0 8px">Su garantía, contada desde la fecha de compra:</p>
${tablaGarantias(g)}
${nota}
<p style="margin:0">Si necesita algo antes, responda a este correo o escríbanos por WhatsApp al ${esc(CONTACTO.whatsapp)}.</p>
<p style="margin:18px 0 0">Gracias por formar parte de <strong style="color:#f5e6d0">Mystic Club</strong>.</p>`;
  await t.sendMail({
    from: CORREO.remitente,
    replyTo: CORREO.interno,
    to: d.email,
    subject: "Mystic Italy · Hemos recibido su registro",
    html: plantilla({ titulo: "¡Gracias por registrar su compra!", cuerpo }),
    text: `Hola ${primerNombre(d.nombre)}, hemos recibido su información. Nuestro equipo lo contactará para coordinar la instalación de su producto Mystic Italy.\n\nGarantía:\n${g.items.map((x) => `- ${x.producto} ${x.modelo || ""}: ${duracion(x.meses)}, válida hasta el ${fechaLarga(x.vence)}`).join("\n")}\n\nTienda: ${d.tienda}${d.sucursal ? " · " + d.sucursal : ""}. WhatsApp: ${CONTACTO.whatsapp}.`,
  });
}

export async function correoInterno(d, extra) {
  const t = smtp();
  if (!t) throw new Error("SMTP no configurado");
  const cuerpo = `
<p style="margin:0 0 12px">Nuevo registro recibido. Coordinar instalación con el cliente.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font:14px/1.5 Arial,sans-serif">
${fila("Nombre", d.nombre)}${fila("Correo", d.email)}${fila("Celular", d.celular)}${fila("Contacto preferido", d.contacto_preferido.join(", "))}
${fila("País", d.pais)}${fila(d.pais === "Venezuela" ? "Estado" : "Provincia", d.provincia)}${fila("Dirección", d.direccion)}${fila("Tienda", d.sucursal ? `${d.tienda} · ${d.sucursal}` : d.tienda)}${fila("Productos", d.productos.map((p, i) => `${p} (${d.modelos[i]})`).join(", "))}${fila("Línea", d.linea)}
${fila("Fecha de compra", fechaLarga(d.fecha_compra))}${fila("Garantía duplicada", extra.garantia.doble ? "Sí (2 productos o más)" : "No")}
${fila("Facturas", `${extra.adjuntos.length} adjunta(s)`)}${fila("ID", extra.id)}
</table>
<p style="margin:16px 0 8px">Garantías:</p>
${tablaGarantias(extra.garantia)}
<p style="margin:16px 0 0;color:#a0978a">${extra.excel ? "Se adjunta el Excel de respaldo actualizado con todos los registros." : "No se pudo generar el Excel de respaldo en este envío. Revise los registros de Vercel."}</p>`;
  const attachments = extra.adjuntos.map((a) => ({ filename: a.nombre, content: a.buffer, contentType: a.tipo }));
  if (extra.excel) attachments.push({ filename: "registros-mystic-club.xlsx", content: extra.excel });
  await t.sendMail({
    from: CORREO.remitente,
    replyTo: d.email,
    to: CORREO.interno,
    subject: `Nuevo registro · ${d.nombre} · ${d.modelos.join(", ")}`,
    html: plantilla({ titulo: "Nuevo registro Mystic Club", cuerpo }),
    attachments,
  });
}
