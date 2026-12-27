-- AZEEL schema. Runs unchanged on Supabase and on the local Postgres used for development.
--
-- Two rules shape everything here:
--   1. A stock claim cannot exist without saying who confirmed it, when, and from what source.
--      `inventory` enforces that with NOT NULL columns, and it is never seeded.
--   2. Sample stock lives in its own table, `demo_inventory`, so the two can never be mixed by a query.

create type public.user_role as enum ('customer', 'admin');
create type public.stock_status as enum ('in_stock', 'on_order', 'not_available');
create type public.order_status as enum ('placed', 'dealer_contacted', 'confirmed', 'allocated', 'ready', 'delivered', 'cancelled');
create type public.payment_status as enum ('pending', 'demo', 'authorised', 'paid', 'failed', 'refunded');
create type public.request_status as enum ('requested', 'confirmed', 'completed', 'declined', 'cancelled');

-- People ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text,
  city text,
  role public.user_role not null default 'customer',
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') $$;

-- Catalogue ------------------------------------------------------------------
create table public.motorcycles (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  family text not null,
  headline text not null,
  tagline text not null,
  story text not null,
  price_low integer check (price_low > 0),
  price_high integer check (price_high >= price_low),
  price_basis text not null,
  price_source_url text not null,
  price_captured_at date not null,
  price_note text,
  specs jsonb not null,
  tyres jsonb not null,
  tyres_listed boolean not null default true,
  uses text[] not null default '{}',
  featured boolean not null default false,
  active boolean not null default true,
  sort integer not null default 0,
  updated_at timestamptz not null default now()
);

create table public.motorcycle_colours (
  motorcycle_slug text not null references public.motorcycles (slug) on delete cascade,
  id text not null check (id ~ '^[a-z0-9-]+$'),
  name text not null,
  tank text not null check (tank ~ '^#[0-9A-Fa-f]{6}$'),
  panel text not null check (panel ~ '^#[0-9A-Fa-f]{6}$'),
  stripe text not null check (stripe ~ '^#[0-9A-Fa-f]{6}$'),
  matte boolean not null default false,
  engine text not null default 'silver' check (engine in ('silver', 'black')),
  active boolean not null default true,
  sort integer not null default 0,
  primary key (motorcycle_slug, id)
);

-- Dealers --------------------------------------------------------------------
create table public.dealers (
  id text primary key,
  name text not null,
  type text not null check (type in ('sales', 'service', 'spares')),
  city text not null,
  area text not null default '',
  address text not null,
  pincode text,
  lat double precision,
  lng double precision,
  phone text,
  hours jsonb,
  source_url text not null,
  map_url text,
  captured_at date not null,
  active boolean not null default true,
  payments_authorised boolean not null default false,
  updated_at timestamptz not null default now()
);
create index dealers_city_idx on public.dealers (city, type) where active;

-- Stock ----------------------------------------------------------------------
create table public.inventory (
  id uuid primary key default gen_random_uuid(),
  dealer_id text not null references public.dealers (id) on delete cascade,
  motorcycle_slug text not null,
  colour_id text not null,
  status public.stock_status not null,
  delivery_min_days integer check (delivery_min_days >= 0),
  delivery_max_days integer check (delivery_max_days >= delivery_min_days),
  test_ride boolean,
  ex_showroom integer check (ex_showroom > 0),
  source text not null check (length(btrim(source)) >= 3),
  verified_by uuid not null references public.profiles (id),
  verified_at timestamptz not null default now(),
  valid_until timestamptz not null,
  check (valid_until > verified_at),
  unique (dealer_id, motorcycle_slug, colour_id),
  foreign key (motorcycle_slug, colour_id) references public.motorcycle_colours (motorcycle_slug, id) on delete cascade
);
comment on table public.inventory is 'Dealer-confirmed stock only. Rows past valid_until are treated as unknown.';

create table public.demo_inventory (
  dealer_id text not null references public.dealers (id) on delete cascade,
  motorcycle_slug text not null,
  colour_id text not null,
  status public.stock_status not null,
  delivery_min_days integer,
  delivery_max_days integer,
  test_ride boolean,
  primary key (dealer_id, motorcycle_slug, colour_id),
  foreign key (motorcycle_slug, colour_id) references public.motorcycle_colours (motorcycle_slug, id) on delete cascade
);
comment on table public.demo_inventory is 'INVENTED SAMPLE ROWS for presentations. Shown only while settings.demo_mode is on, always labelled.';

-- Garage: wishlist and cart ----------------------------------------------------
create table public.wishlist_items (
  user_id uuid not null references public.profiles (id) on delete cascade,
  motorcycle_slug text not null,
  colour_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, motorcycle_slug, colour_id),
  foreign key (motorcycle_slug, colour_id) references public.motorcycle_colours (motorcycle_slug, id) on delete cascade
);

create table public.cart_items (
  user_id uuid not null references public.profiles (id) on delete cascade,
  motorcycle_slug text not null,
  colour_id text not null,
  city text,
  dealer_id text references public.dealers (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, motorcycle_slug, colour_id),
  foreign key (motorcycle_slug, colour_id) references public.motorcycle_colours (motorcycle_slug, id) on delete cascade
);

-- Bookings -------------------------------------------------------------------
create sequence public.order_number_seq start 1001;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('AZ-' || to_char(now(), 'YY') || '-' || nextval('public.order_number_seq')),
  user_id uuid not null references public.profiles (id),
  dealer_id text not null references public.dealers (id),
  status public.order_status not null default 'placed',
  payment_status public.payment_status not null default 'pending',
  is_demo boolean not null default true,
  contact jsonb not null,
  deposit integer not null check (deposit >= 0),
  currency text not null default 'INR',
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_dealer_idx on public.orders (dealer_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  motorcycle_slug text not null,
  motorcycle_name text not null,
  colour_id text not null,
  colour_name text not null,
  price_low integer,
  price_high integer,
  price_captured_at date,
  on_road_low integer,
  on_road_high integer
);
create index order_items_order_idx on public.order_items (order_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  provider text not null check (provider in ('demo', 'razorpay')),
  provider_order_id text unique,
  provider_payment_id text unique,
  amount integer not null check (amount >= 0),
  status public.payment_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);

-- Requests a dealer has to answer ----------------------------------------------
create table public.test_rides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  motorcycle_slug text not null references public.motorcycles (slug),
  dealer_id text not null references public.dealers (id),
  preferred_date date not null,
  preferred_slot text not null check (preferred_slot in ('morning', 'afternoon', 'evening')),
  full_name text not null,
  phone text not null,
  note text not null default '',
  status public.request_status not null default 'requested',
  dealer_reply text,
  created_at timestamptz not null default now()
);
create index test_rides_user_idx on public.test_rides (user_id, created_at desc);

create table public.availability_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  motorcycle_slug text not null,
  colour_id text not null,
  dealer_id text not null references public.dealers (id),
  full_name text not null,
  phone text not null,
  status public.request_status not null default 'requested',
  dealer_reply text,
  created_at timestamptz not null default now(),
  foreign key (motorcycle_slug, colour_id) references public.motorcycle_colours (motorcycle_slug, id)
);
create index availability_requests_user_idx on public.availability_requests (user_id, created_at desc);

-- Operations -----------------------------------------------------------------
create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text not null,
  detail jsonb not null default '{}',
  at timestamptz not null default now()
);

-- Companion transcripts hold raw model messages, so no browser-facing role can read them.
create table public.companion_sessions (
  id uuid primary key default gen_random_uuid(),
  visitor text not null,
  user_id uuid references public.profiles (id) on delete cascade,
  messages jsonb not null default '[]',
  -- Changes whenever the instructions or tools do. Stored model reasoning is only valid with the ones it was written under.
  prompt_version text not null default '',
  -- What the conversation is about: motorcycle, town.
  context jsonb not null default '{}',
  turns integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index companion_sessions_visitor_idx on public.companion_sessions (visitor, updated_at desc);

create table public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (bucket, window_start)
);
