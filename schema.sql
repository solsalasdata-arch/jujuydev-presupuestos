-- =====================================================================
--  Kount · Presupuestos transparentes — schema.sql
--  Pegar completo en Supabase → SQL Editor → Run. Es idempotente.
--
--  Modelo de permisos:
--    · anon (público)  → solo lectura de eventos con is_public = true,
--                        sus cotizaciones, gastos y fotos de boletas.
--    · organizadores   → usuarios de Supabase Auth listados en
--                        public.organizers: lectura/escritura total.
--  Para habilitar un organizador (después de crearlo en Auth → Users):
--    insert into public.organizers (user_id)
--    select id from auth.users where email = 'tu-mail@ejemplo.com';
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Organizadores
-- ---------------------------------------------------------------------
create table if not exists public.organizers (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_organizer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.organizers where user_id = auth.uid());
$$;

grant execute on function public.is_organizer() to anon, authenticated;

-- ---------------------------------------------------------------------
-- Eventos
-- ---------------------------------------------------------------------
create table if not exists public.events (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (char_length(name) between 1 and 160),
  description    text,
  location       text,
  start_date     date,
  end_date       date,
  sponsor_name   text,
  sponsor_budget numeric(14, 2) not null default 0 check (sponsor_budget >= 0),
  category_budgets jsonb not null default '{}'::jsonb,   -- planificado por rubro: {"coffee_break": 200000, ...}
  currency       text not null default 'ARS' check (currency in ('ARS', 'USD', 'USDC', 'SOL')),
  is_public      boolean not null default true,
  created_by     uuid references auth.users (id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint events_dates_chk check (end_date is null or start_date is null or end_date >= start_date)
);

alter table public.events add column if not exists category_budgets jsonb not null default '{}'::jsonb;

-- ---------------------------------------------------------------------
-- Cotizaciones (precios consultados a proveedores antes del evento)
-- ---------------------------------------------------------------------
create table if not exists public.quotes (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  category    text not null check (category in ('coffee_break', 'almuerzo', 'logistica', 'premios', 'merch', 'otros')),
  supplier    text not null check (char_length(supplier) between 1 and 160),
  item        text not null check (char_length(item) between 1 and 240),
  amount      numeric(14, 2) check (amount >= 0),   -- null = pedido, sin respuesta todavía
  contact     text,                                  -- WhatsApp / teléfono / email del proveedor
  quoted_at   date not null default current_date,
  notes       text,
  is_selected boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists quotes_event_idx on public.quotes (event_id);

-- Migración para bases creadas con una versión anterior de este archivo:
-- cotizaciones pendientes (sin precio), contacto y categoría "merch".
alter table public.quotes add column if not exists contact text;
alter table public.quotes alter column amount drop not null;
alter table public.quotes drop constraint if exists quotes_category_check;
alter table public.quotes add constraint quotes_category_check
  check (category in ('coffee_break', 'almuerzo', 'logistica', 'premios', 'merch', 'otros'));
-- Una sola cotización elegida por categoría y evento.
create unique index if not exists quotes_one_selected_per_category
  on public.quotes (event_id, category) where is_selected;

-- ---------------------------------------------------------------------
-- Gastos reales
-- ---------------------------------------------------------------------
create table if not exists public.expenses (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references public.events (id) on delete cascade,
  expense_date date not null default current_date,
  supplier     text not null check (char_length(supplier) between 1 and 160),
  category     text not null check (category in ('coffee_break', 'almuerzo', 'logistica', 'premios', 'merch', 'otros')),
  description  text,
  amount       numeric(14, 2) not null check (amount >= 0),
  receipt_path text,                 -- ruta dentro del bucket "boletas"
  quote_id     uuid references public.quotes (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists expenses_event_idx on public.expenses (event_id, expense_date);

alter table public.expenses drop constraint if exists expenses_category_check;
alter table public.expenses add constraint expenses_category_check
  check (category in ('coffee_break', 'almuerzo', 'logistica', 'premios', 'merch', 'otros'));

-- ---------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists events_touch on public.events;
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();

drop trigger if exists quotes_touch on public.quotes;
create trigger quotes_touch before update on public.quotes
  for each row execute function public.touch_updated_at();

drop trigger if exists expenses_touch on public.expenses;
create trigger expenses_touch before update on public.expenses
  for each row execute function public.touch_updated_at();

-- Una cotización sin precio (pendiente) nunca queda elegida.
create or replace function public.unselect_unpriced_quote()
returns trigger
language plpgsql
as $$
begin
  if new.amount is null then
    new.is_selected := false;
  end if;
  return new;
end;
$$;

drop trigger if exists quotes_unselect_unpriced on public.quotes;
create trigger quotes_unselect_unpriced before insert or update on public.quotes
  for each row execute function public.unselect_unpriced_quote();

update public.quotes set is_selected = false where amount is null and is_selected;

-- ---------------------------------------------------------------------
-- Marcar / desmarcar cotización elegida (atómico)
-- ---------------------------------------------------------------------
create or replace function public.toggle_quote_selection(p_quote_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  q public.quotes;
begin
  if not public.is_organizer() then
    raise exception 'Solo organizadores pueden elegir cotizaciones' using errcode = '42501';
  end if;

  select * into q from public.quotes where id = p_quote_id for update;
  if not found then
    raise exception 'Cotización inexistente';
  end if;

  if q.is_selected then
    update public.quotes set is_selected = false where id = q.id;
  elsif q.amount is null then
    raise exception 'Cargá el precio antes de elegir esta cotización';
  else
    update public.quotes set is_selected = false
      where event_id = q.event_id and category = q.category and is_selected;
    update public.quotes set is_selected = true where id = q.id;
  end if;
end;
$$;

grant execute on function public.toggle_quote_selection(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Vista de resumen financiero (respeta RLS de las tablas base)
-- ---------------------------------------------------------------------
create or replace view public.event_summary
with (security_invoker = true) as
select
  e.id                                                   as event_id,
  e.name,
  e.currency,
  e.sponsor_budget,
  coalesce(sum(x.amount), 0)::numeric(14, 2)            as total_spent,
  (e.sponsor_budget - coalesce(sum(x.amount), 0))::numeric(14, 2) as remaining,
  count(x.id)                                            as expense_count
from public.events e
left join public.expenses x on x.event_id = e.id
group by e.id;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.organizers enable row level security;
alter table public.events     enable row level security;
alter table public.quotes     enable row level security;
alter table public.expenses   enable row level security;

drop policy if exists organizers_self_read on public.organizers;
create policy organizers_self_read on public.organizers
  for select to authenticated using (user_id = auth.uid());

-- Eventos
drop policy if exists events_read on public.events;
create policy events_read on public.events
  for select to anon, authenticated
  using (is_public or public.is_organizer());

drop policy if exists events_write on public.events;
create policy events_write on public.events
  for all to authenticated
  using (public.is_organizer())
  with check (public.is_organizer());

-- Cotizaciones
drop policy if exists quotes_read on public.quotes;
create policy quotes_read on public.quotes
  for select to anon, authenticated
  using (exists (select 1 from public.events e
                 where e.id = quotes.event_id and (e.is_public or public.is_organizer())));

drop policy if exists quotes_write on public.quotes;
create policy quotes_write on public.quotes
  for all to authenticated
  using (public.is_organizer())
  with check (public.is_organizer());

-- Gastos
drop policy if exists expenses_read on public.expenses;
create policy expenses_read on public.expenses
  for select to anon, authenticated
  using (exists (select 1 from public.events e
                 where e.id = expenses.event_id and (e.is_public or public.is_organizer())));

drop policy if exists expenses_write on public.expenses;
create policy expenses_write on public.expenses
  for all to authenticated
  using (public.is_organizer())
  with check (public.is_organizer());

grant select on public.events, public.quotes, public.expenses, public.event_summary to anon, authenticated;
grant insert, update, delete on public.events, public.quotes, public.expenses to authenticated;
grant select on public.organizers to authenticated;

-- ---------------------------------------------------------------------
-- Storage: bucket público "boletas" (fotos de comprobantes)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('boletas', 'boletas', true, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists boletas_public_read on storage.objects;
create policy boletas_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'boletas');

drop policy if exists boletas_organizer_insert on storage.objects;
create policy boletas_organizer_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'boletas' and public.is_organizer());

drop policy if exists boletas_organizer_update on storage.objects;
create policy boletas_organizer_update on storage.objects
  for update to authenticated
  using (bucket_id = 'boletas' and public.is_organizer())
  with check (bucket_id = 'boletas' and public.is_organizer());

drop policy if exists boletas_organizer_delete on storage.objects;
create policy boletas_organizer_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'boletas' and public.is_organizer());
