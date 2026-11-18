// Genera public/v1.html, v2.html y v3.html a partir de paginas/ (la misma fuente que se publica como vista previa).
import fs from "node:fs";

const RESET = `<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>`;

for (const v of ["v1", "v2", "v3"]) {
  const src = fs.readFileSync(`paginas/${v}.html`, "utf8");
  const corte = src.indexOf("</style>") + "</style>".length;
  const head = src.slice(0, corte);
  const body = src.slice(corte);
  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="Registre su compra Mystic Italy y forme parte de Mystic Club.">
<meta name="theme-color" content="#161615">
<link rel="icon" href="img/logo-mystic-italy-mark.webp">
${RESET}
${head}
</head>
<body>${body}
</body>
</html>
`;
  fs.writeFileSync(`public/${v}.html`, html);
}
fs.copyFileSync("paginas/registro.js", "public/registro.js");

const catalogo = JSON.parse(fs.readFileSync("lib/catalogo.json", "utf8"));
delete catalogo._nota;
const plantilla = fs.readFileSync("paginas/catalogo.plantilla.js", "utf8");
fs.writeFileSync("public/catalogo.js", plantilla.replace("/*CATALOGO*/", JSON.stringify(catalogo)));
console.log("Páginas generadas en public/");
