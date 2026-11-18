-- Mystic Club · registro de compras
-- Ejecutar completo en Supabase → SQL Editor. Se puede volver a ejecutar sin perder datos.

create table if not exists public.registros (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  nombre             text not null check (char_length(nombre) between 2 and 120),
  email              text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  celular            text not null check (char_length(celular) between 7 and 20),
  pais               text not null check (pais in ('Panamá', 'Venezuela')),
  provincia          text not null,               -- provincia (Panamá) o estado (Venezuela)
  direccion         text not null check (char_length(direccion) <= 300),
  fecha_nacimiento   date not null,
  rango_edad         text,
  genero             text not null,
  estado_civil       text not null,
  tipo_vivienda      text not null,
  red_social         text not null,
  contacto_preferido text[] not null default '{}',
  tienda             text not null check (char_length(tienda) <= 120),
  sucursal           text,                        -- sucursal de la tienda (Rodelag) o vacío si fue "Otra tienda"
  fecha_compra       date not null,
  productos          text[] not null check (cardinality(productos) > 0),   -- categorías
  modelos            text[] not null default '{}',                       -- un modelo por categoría, mismo orden
  linea              text,                                              -- líneas de los modelos (Luce / Essenza / Armonía)
  como_conocio       text not null,
  marca_anterior     text,
  visito_web         boolean not null default false,
  pagina_visitada    text,
  facturas           text[] not null check (cardinality(facturas) between 1 and 3),
  -- Una garantía por producto: [{"producto","modelo","linea","meses_base","meses","vence"}]. Duplicada si hay 2 productos o más.
  garantias          jsonb not null,
  garantia_doble     boolean not null default false,
  acepta_terminos    boolean not null check (acepta_terminos),
  estado             text not null default 'nuevo'   -- para el equipo: nuevo / contactado / instalado
);

-- Si la tabla venía de una versión anterior, agrega las columnas nuevas.
alter table public.registros add column if not exists linea text;
alter table public.registros add column if not exists fecha_compra date;
alter table public.registros add column if not exists provincia text;
alter table public.registros add column if not exists sucursal text;
alter table public.registros add column if not exists modelos text[] not null default '{}';
alter table public.registros alter column linea drop not null;
alter table public.registros add column if not exists garantias jsonb;
alter table public.registros add column if not exists garantia_doble boolean not null default false;
-- Columnas de una versión anterior (una sola garantía por registro).
drop view if exists public.garantias_por_vencer;
alter table public.registros drop column if exists garantia_meses;
alter table public.registros drop column if exists garantia_vence;

create index if not exists registros_created_at_idx on public.registros (created_at desc);
create index if not exists registros_email_idx on public.registros (lower(email));

-- RLS activo y SIN políticas públicas: solo el servidor (service_role) lee y escribe.
alter table public.registros enable row level security;
drop policy if exists "registro publico" on public.registros;

-- Vista: una fila por producto con su garantía (para consultar desde el panel de Supabase).
create or replace view public.garantias
with (security_invoker = true) as
select r.id as registro_id, r.nombre, r.email, r.celular, r.pais, r.provincia, r.tienda, r.sucursal, r.fecha_compra,
       g->>'producto' as producto,
       g->>'modelo' as modelo,
       g->>'linea' as linea,
       (g->>'meses')::int as meses,
       r.garantia_doble as duplicada,
       (g->>'vence')::date as vence,
       (g->>'vence')::date - current_date as dias_restantes
from public.registros r
cross join lateral jsonb_array_elements(r.garantias) g;

-- Vista: garantías que vencen en los próximos 60 días.
create or replace view public.garantias_por_vencer
with (security_invoker = true) as
select * from public.garantias
where vence between current_date and current_date + 60
order by vence;

-- Buckets privados: facturas y respaldos en Excel.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('facturas', 'facturas', false, 5242880,
   array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf']),
  ('respaldos', 'respaldos', false, 52428800,
   array['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Ya no se permite subir desde el navegador: el servidor sube con service_role.
drop policy if exists "subir facturas" on storage.objects;
