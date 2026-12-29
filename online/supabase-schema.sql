-- TechnoSchool Online Portal — Supabase Schema
-- Paste this into Supabase Dashboard -> SQL Editor -> New Query -> Run

create table if not exists public.ts_users (
  id text primary key,
  username text unique not null,
  email text,
  full_name text not null,
  password_hash text not null,
  role text not null default 'admin',
  auth_provider text not null default 'local',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.ts_schools (
  id text primary key,
  school_name text not null,
  executive_name text,
  order_signature text,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.ts_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Index for fast executive & signature queries
create index if not exists idx_ts_schools_exec on public.ts_schools (executive_name);
create index if not exists idx_ts_schools_sig on public.ts_schools (order_signature);
create index if not exists idx_ts_users_email on public.ts_users (lower(email));
