-- RELIGHT RWANDA Supabase PostgreSQL Schema
-- Run this SQL in your Supabase Dashboard -> SQL Editor

create table if not exists public.relight_accounts (
  id bigint primary key,
  name text not null,
  phone text not null unique,
  email text not null default '',
  district text not null default '',
  sector text not null default '',
  address text not null default '',
  role text not null default 'Customer',
  password_hash text not null,
  bulbs text not null default '',
  bulb_type text not null default '',
  partner_note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.relight_requests (
  id bigint primary key,
  type text not null,
  bulb text not null,
  qty integer not null default 1,
  date text not null,
  phone text not null,
  location text not null default '',
  note text not null default '',
  photo text not null default '',
  owner text not null,
  owner_phone text not null,
  owner_address text not null default '',
  status text not null default 'Pending',
  created_at timestamptz not null default now()
);

create table if not exists public.relight_messages (
  id bigint primary key,
  phone text not null,
  sender_name text not null,
  sender_role text not null,
  text text not null,
  date_label text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.relight_broadcasts (
  id bigint primary key,
  to_phone text not null default '',
  text text not null,
  from_name text not null,
  date_label text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.relight_projects (
  id bigint primary key,
  title text not null,
  description text not null default '',
  image text not null,
  created_label text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.relight_reviews (
  id bigint primary key,
  name text not null,
  text text not null,
  stars integer not null default 5,
  created_at timestamptz not null default now()
);

create table if not exists public.relight_invoices (
  id text primary key,
  number text not null,
  customer text not null,
  phone text not null,
  description text not null,
  amount numeric not null default 0,
  date_label text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.relight_products (
  id text primary key,
  name text not null,
  price numeric not null default 0,
  stock integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.relight_technicians (
  id text primary key,
  name text not null,
  phone text not null,
  skill text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.relight_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (server uses SUPABASE_SERVICE_ROLE_KEY)
alter table public.relight_accounts enable row level security;
alter table public.relight_requests enable row level security;
alter table public.relight_messages enable row level security;
alter table public.relight_broadcasts enable row level security;
alter table public.relight_projects enable row level security;
alter table public.relight_reviews enable row level security;
alter table public.relight_invoices enable row level security;
alter table public.relight_products enable row level security;
alter table public.relight_technicians enable row level security;
alter table public.relight_settings enable row level security;
