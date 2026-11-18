# Mystic Club · Registro de compra

Formulario de registro de clientes Mystic Italy. Next.js en Vercel, datos y facturas en Supabase, correo por SMTP y respaldo en Excel.

## Qué pasa cuando un cliente envía el formulario

1. Las fotos de factura se optimizan en el navegador y se envían a `/api/registro`.
2. El servidor valida todo, sube las facturas al bucket privado `facturas` y guarda la fila en `registros`, con la **garantía de cada producto** calculada desde la fecha de compra.
3. Regenera el Excel con **todos** los registros y lo guarda en el bucket `respaldos`:
   - `registros-mystic-club.xlsx` (siempre el más reciente)
   - `historial/registros-AAAA-MM-DD.xlsx` (una copia por día)
4. Envía dos correos desde `instalacionesmysticitaly@mysticlatinoamerica.com`:
   - **Al cliente:** confirma que se recibió su información y que lo contactarán para coordinar la instalación.
   - **Al buzón de instalaciones:** todos los datos, las facturas adjuntas y el Excel actualizado como copia de respaldo.

Si el Excel o el correo fallan, el registro igual queda guardado y el error aparece en los logs de Vercel.

### Garantía

| Producto | Garantía |
|---|---|
| Horno a gas / Horno eléctrico | 2 años |
| Encimera o tope | 2 años |
| Campana extractora | 1 año |

Si el cliente registra **2 productos o más**, la garantía de **cada** producto se duplica (por ejemplo, horno + campana = horno 4 años y campana 2 años). Con 1 producto se mantiene la garantía regular. Los meses están en `lib/catalogo.json` y la regla en `lib/server/config.js`.

### Producto → modelo → foto

Primero el cliente indica **cuántos productos** va a registrar (1 a 5). Por cada producto elige el **tipo** (Horno a gas, Horno eléctrico, Encimera o tope, Campana extractora), luego el **modelo** (agrupado por línea: Luce, Essenza, Armonía) y se muestra su foto. Puede repetir tipos (por ejemplo, 2 campanas). El modelo y la línea quedan guardados en cada garantía.

Para agregar un modelo: sume la foto en `public/img/productos/` y una entrada en `lib/catalogo.json` (`codigo`, `linea`, `tipo` opcional, `img`).

### Tienda y sucursal

En "¿En qué tienda compró?" el cliente elige **Rodelag** (y luego la **sucursal**, agrupada por provincia, con la provincia del cliente primero) u **Otra tienda** (y escribe el nombre). Las 16 sucursales de Rodelag están en `lib/catalogo.json` → `tiendas`. Para sumar otra cadena, agréguela ahí con sus sucursales.

### País y provincia

Solo Panamá y Venezuela. Al elegir el país se despliegan las provincias (Panamá) o los estados (Venezuela). Las listas están en `lib/catalogo.json`.

### El Excel

- **Garantías** (primera hoja): una fila por producto, con fecha de compra, garantía base, si se duplicó, fecha de vencimiento, **Días restantes** y **Estado** (Vigente / Por vencer / Vencida, con colores). Las dos últimas son fórmulas y se actualizan solas al abrir el archivo.
- **Registros**: una fila por cliente con todos sus datos.

Hay tres formas de obtenerlo:
- Llega adjunto en cada correo de nuevo registro.
- Está en Supabase → Storage → `respaldos`.
- Se descarga al momento en `https://SU-DOMINIO/api/respaldo`. Pide usuario (cualquiera) y la contraseña `ADMIN_PASSWORD`.

## Las 3 versiones

| Ruta | Diseño |
|---|---|
| `/v1` | Pieza de atención al cliente (crema y tricolor) |
| `/v2` | Estilo del sitio Mystic Italy (champagne, serif) |
| `/v3` | Logo oficial y patrón de pétalos |
| `/` | La que indique `VERSION_ACTIVA` (por defecto 3) |

Las tres usan el mismo envío (`paginas/registro.js`) y el mismo backend. Para elegir una, cambie `VERSION_ACTIVA` en Vercel y vuelva a desplegar.

## Estructura

| Archivo | Para qué |
|---|---|
| `paginas/v1.html`, `v2.html`, `v3.html` | Fuente de cada diseño. Se editan aquí. |
| `paginas/registro.js` | Envío real (optimiza fotos y llama a `/api/registro`). |
| `paginas/registro-demo.js` | Envío simulado para los enlaces de vista previa. |
| `scripts/build-paginas.mjs` | Genera `public/v*.html` (corre solo en `npm run dev` y `npm run build`). |
| `app/api/registro/route.js` | Guarda el registro, actualiza el Excel y envía los correos. |
| `app/api/respaldo/route.js` | Descarga protegida del Excel. |
| `lib/catalogo.json` | **Productos y meses de garantía**, provincias y estados. |
| `lib/server/config.js` | Regla de garantía duplicada, remitente, buzón interno y contacto. |
| `lib/server/excel.js` | Columnas y formato del Excel. |
| `lib/server/correo.js` | Textos de los correos. |
| `supabase/schema.sql` | Tabla, vistas `garantias` y `garantias_por_vencer`, y buckets. |

## 1. Supabase

1. Cree un proyecto en supabase.com.
2. Abra **SQL Editor**, pegue `supabase/schema.sql` y ejecútelo.
3. En **Project Settings → API** copie la *Project URL* y la *service_role key*. Esa clave solo va en el servidor.

## 2. Correo

Use el SMTP del buzón `instalacionesmysticitaly@mysticlatinoamerica.com`:
- **Microsoft 365:** `smtp.office365.com`, puerto 587. El administrador debe activar *SMTP autenticado* para ese buzón.
- **Google Workspace:** `smtp.gmail.com`, puerto 465, con una *contraseña de aplicación*.

## 3. Local

```bash
cp .env.example .env.local   # complete los valores
npm install
npm run dev
```

## 4. Vercel

1. Suba el proyecto a GitHub e impórtelo en vercel.com (Vercel detecta Next.js).
2. En **Environment Variables** cargue las variables de `.env.example`.
3. **Deploy**.

## Pendiente antes de publicar

- Reemplazar las condiciones de ejemplo de cada versión y enlazar los términos legales reales.
- Confirmar las listas de productos y países.
