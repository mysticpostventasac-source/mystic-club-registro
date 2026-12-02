-- Tabla para registros de Mystic Club
CREATE TABLE IF NOT EXISTS registros (
  id UUID PRIMARY KEY,
  nombre TEXT NOT NULL,
  email TEXT NOT NULL,
  celular TEXT,
  pais TEXT,
  provincia TEXT,
  direccion TEXT,
  tienda TEXT,
  sucursal TEXT,
  fecha_compra DATE,
  productos TEXT,
  linea TEXT,
  doble SMALLINT DEFAULT 0,
  garantias TEXT,
  contacto TEXT,
  fecha_nacimiento DATE,
  rango_edad TEXT,
  genero TEXT,
  civil TEXT,
  vivienda TEXT,
  red TEXT,
  conocio TEXT,
  marca TEXT,
  pagina TEXT,
  acepta_terminos SMALLINT DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Índice para búsquedas rápidas por email
CREATE INDEX IF NOT EXISTS idx_registros_email ON registros(email);

-- Índice para ordenamiento por fecha
CREATE INDEX IF NOT EXISTS idx_registros_created_at ON registros(created_at DESC);
