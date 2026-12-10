-- Procedural Livery Radar: aerolíneas (libreas) y caché de vuelos

create table if not exists public.airlines (
  icao text primary key,
  name text not null,
  primary_hex text not null default '#f8fafc',
  secondary_hex text not null,
  accent_hex text not null,
  winglet_hex text not null,
  tail_pattern text not null default 'solid' check (tail_pattern in ('stripes', 'gradient', 'solid')),
  created_at timestamptz not null default now()
);

create table if not exists public.flights_cache (
  icao24 text primary key,
  callsign text not null default '',
  lat double precision,
  lon double precision,
  altitude_ft double precision,
  speed_kts double precision,
  heading_deg double precision,
  vertical_rate_fpm double precision,
  on_ground boolean not null default false,
  origin text,
  destination text,
  dest_lat double precision,
  dest_lon double precision,
  aircraft_type text,
  route_checked boolean not null default false,
  type_checked boolean not null default false,
  source text not null default 'opensky',
  fetched_at timestamptz not null default now()
);

create index if not exists flights_cache_fetched_at_idx on public.flights_cache (fetched_at desc);

alter table public.airlines enable row level security;
alter table public.flights_cache enable row level security;

drop policy if exists "airlines are public" on public.airlines;
create policy "airlines are public" on public.airlines for select to anon, authenticated using (true);

drop policy if exists "flights cache is public" on public.flights_cache;
create policy "flights cache is public" on public.flights_cache for select to anon, authenticated using (true);

-- Colores aproximados (no oficiales)
insert into public.airlines (icao, name, primary_hex, secondary_hex, accent_hex, winglet_hex, tail_pattern) values
  ('LAN', 'LATAM Chile',            '#f8fafc', '#1b1464', '#ed1651', '#1b1464', 'stripes'),
  ('LPE', 'LATAM Perú',             '#f8fafc', '#1b1464', '#ed1651', '#1b1464', 'stripes'),
  ('LXP', 'LATAM Chile (doméstico)', '#f8fafc', '#1b1464', '#ed1651', '#1b1464', 'stripes'),
  ('TAM', 'LATAM Brasil',           '#f8fafc', '#1b1464', '#ed1651', '#1b1464', 'stripes'),
  ('SKU', 'Sky Airline',            '#f8fafc', '#84cc16', '#a855f7', '#84cc16', 'gradient'),
  ('JAT', 'JetSMART',               '#f8fafc', '#0ea5e9', '#ef4444', '#ef4444', 'solid'),
  ('ARG', 'Aerolíneas Argentinas',  '#f8fafc', '#7dd3fc', '#1e3a8a', '#7dd3fc', 'gradient'),
  ('AAL', 'American Airlines',      '#cbd5e1', '#1e3a8a', '#dc2626', '#1e3a8a', 'stripes'),
  ('DAL', 'Delta',                  '#f8fafc', '#0b1f4d', '#c8102e', '#c8102e', 'solid'),
  ('UAL', 'United',                 '#f8fafc', '#002244', '#1d4ed8', '#002244', 'gradient'),
  ('IBE', 'Iberia',                 '#f8fafc', '#d7192d', '#fcc000', '#d7192d', 'solid'),
  ('AFR', 'Air France',             '#f8fafc', '#002157', '#ef4135', '#002157', 'stripes'),
  ('KLM', 'KLM',                    '#e0f2fe', '#00a1de', '#f8fafc', '#00a1de', 'solid'),
  ('AMX', 'Aeroméxico',             '#f8fafc', '#0b2343', '#94a3b8', '#0b2343', 'gradient'),
  ('AVA', 'Avianca',                '#f8fafc', '#da291c', '#f8fafc', '#da291c', 'solid'),
  ('CMP', 'Copa Airlines',          '#f8fafc', '#0b2a6f', '#c5a14a', '#0b2a6f', 'gradient'),
  ('GLO', 'GOL',                    '#f8fafc', '#ff6b00', '#f8fafc', '#ff6b00', 'solid'),
  ('DSM', 'LATAM Argentina',        '#f8fafc', '#1b1464', '#ed1651', '#1b1464', 'stripes'),
  ('BOV', 'Boliviana de Aviación',  '#f8fafc', '#0f766e', '#facc15', '#0f766e', 'gradient'),
  ('QFA', 'Qantas',                 '#f8fafc', '#e0001b', '#f8fafc', '#e0001b', 'solid')
on conflict (icao) do update set
  name = excluded.name, primary_hex = excluded.primary_hex, secondary_hex = excluded.secondary_hex,
  accent_hex = excluded.accent_hex, winglet_hex = excluded.winglet_hex, tail_pattern = excluded.tail_pattern;
