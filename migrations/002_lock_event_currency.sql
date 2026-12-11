begin;

create or replace function public.check_event_currency_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.quotes where event_id = old.id)
     or exists (select 1 from public.expenses where event_id = old.id) then
    raise exception 'No se puede cambiar la moneda si hay cotizaciones o gastos.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists events_lock_currency on public.events;
create trigger events_lock_currency before update of currency on public.events
  for each row when (old.currency is distinct from new.currency)
  execute function public.check_event_currency_change();

create or replace function public.lock_movement_event()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.events where id = new.event_id for no key update;
  return new;
end;
$$;

drop trigger if exists quotes_lock_event on public.quotes;
create trigger quotes_lock_event before insert or update of event_id on public.quotes
  for each row execute function public.lock_movement_event();

drop trigger if exists expenses_lock_event on public.expenses;
create trigger expenses_lock_event before insert or update of event_id on public.expenses
  for each row execute function public.lock_movement_event();

revoke execute on function public.check_event_currency_change(), public.lock_movement_event() from public, anon, authenticated;

commit;
