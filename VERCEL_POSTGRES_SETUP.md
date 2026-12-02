# Configuración de Vercel Postgres

## Pasos para activar Vercel Postgres:

### 1. En el dashboard de Vercel:
- Ve a tu proyecto **Mystic Club Registro**
- Haz clic en la pestaña **Storage**
- Haz clic en **Create Database** (o **Create New Database**)
- Selecciona **Postgres**
- Dale un nombre (ej: `mystic-club-db`)
- Haz clic en **Create**

### 2. Vercel automaticamente creará:
- Una base de datos PostgreSQL
- Una variable de entorno `POSTGRES_PRISMA_URL` (conexión segura)
- Una variable de entorno `POSTGRES_URL_NON_POOLING` (para migraciones)
- Una variable de entorno `POSTGRES_URL` (conexión estándar)

### 3. Ejecutar las migraciones SQL:

Tienes dos opciones:

#### Opción A: Por terminal local (con `psql` instalado):
```bash
# Instalar psql si no lo tienes
# En Windows: https://www.postgresql.org/download/windows/

# Conectarse a la DB y ejecutar el script
psql $POSTGRES_URL_NON_POOLING < scripts/setup-postgres.sql
```

#### Opción B: Por el Data Studio de Vercel:
- Ve a **Storage** → Tu database
- Haz clic en **Data Studio**
- En **SQL Editor**, copia y ejecuta el contenido de `scripts/setup-postgres.sql`

### 4. Verificar que la tabla existe:
- Ve a **Storage** → Tu database → **Data Studio**
- En **SQL Editor**, ejecuta:
  ```sql
  SELECT * FROM registros LIMIT 1;
  ```
- Si no hay error, ¡todo está listo! ✅

## Notas:
- Vercel automáticamente configura las variables de entorno
- Tu aplicación ya usa `@vercel/postgres` correctamente
- El respaldo Excel se genera cada vez que llega un registro
- No hay límite de almacenamiento en el plan gratuito
