begin;

create table public.receipt_cleanup (
  path text primary key,
  available_at timestamptz not null,
  claimed boolean not null default false
);
alter table public.receipt_cleanup enable row level security;
revoke all on public.receipt_cleanup from public, anon, authenticated;
create index receipt_cleanup_due_idx on public.receipt_cleanup (available_at, path);
create index expenses_receipt_path_idx on public.expenses (receipt_path) where receipt_path is not null;

create function public.reserve_receipt_upload(p_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_organizer() then raise exception 'Solo organizadores' using errcode = '42501'; end if;
  if p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.][a-z0-9]{1,10}$' then
    raise exception 'Ruta de boleta no válida';
  end if;
  insert into public.receipt_cleanup (path, available_at) values (p_path, now() + interval '15 minutes');
end
$$;

create function public.track_expense_receipt()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  old_path text := case when tg_op = 'INSERT' then null else old.receipt_path end;
  new_path text := case when tg_op = 'DELETE' then null else new.receipt_path end;
begin
  if old_path is not distinct from new_path then return null; end if;
  if new_path is not null then
    delete from public.receipt_cleanup where path = new_path and not claimed;
    if not found then raise exception 'La reserva de esta boleta ya no está disponible.'; end if;
    if not exists (select from storage.objects where bucket_id = 'boletas' and name = new_path) then
      raise exception 'No se encontró la boleta subida.';
    end if;
  end if;
  if old_path is not null then
    insert into public.receipt_cleanup (path, available_at) values (old_path, now())
      on conflict (path) do nothing;
  end if;
  return null;
end
$$;

create trigger expenses_track_receipt after insert or update of receipt_path or delete on public.expenses
  for each row execute function public.track_expense_receipt();

create function public.claim_receipt_cleanup()
returns setof text language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_organizer() then raise exception 'Solo organizadores' using errcode = '42501'; end if;
  return query
    with due as (
      select item.path from public.receipt_cleanup item
      where item.available_at <= now()
        and not exists (select from public.expenses x where x.receipt_path = item.path)
      order by item.available_at, item.path
      limit 100 for update skip locked
    )
    update public.receipt_cleanup item
      set claimed = true, available_at = now() + interval '5 minutes'
      from due where item.path = due.path returning item.path;
end
$$;

create function public.complete_receipt_cleanup(p_paths text[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_organizer() then raise exception 'Solo organizadores' using errcode = '42501'; end if;
  delete from public.receipt_cleanup item
    where item.claimed and item.path = any(p_paths)
      and not exists (select from storage.objects where bucket_id = 'boletas' and name = item.path);
  if exists (select from public.receipt_cleanup where path = any(p_paths)) then
    raise exception 'Quedaron boletas pendientes de eliminar.';
  end if;
end
$$;

create function public.can_modify_receipt(p_path text, p_delete boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_organizer() and exists (
    select from public.receipt_cleanup item
    where item.path = p_path and (
      (p_delete and item.claimed) or
      (not p_delete and not item.claimed and item.available_at > now())
    )
  );
$$;

revoke execute on function public.reserve_receipt_upload(text), public.track_expense_receipt(),
  public.claim_receipt_cleanup(), public.complete_receipt_cleanup(text[]), public.can_modify_receipt(text, boolean)
  from public, anon, authenticated;
grant execute on function public.reserve_receipt_upload(text), public.claim_receipt_cleanup(),
  public.complete_receipt_cleanup(text[]), public.can_modify_receipt(text, boolean) to authenticated;

drop policy if exists boletas_organizer_insert on storage.objects;
create policy boletas_organizer_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'boletas' and public.can_modify_receipt(name, false));
drop policy if exists boletas_organizer_update on storage.objects;
drop policy if exists boletas_organizer_delete on storage.objects;
create policy boletas_organizer_delete on storage.objects for delete to authenticated
  using (bucket_id = 'boletas' and public.can_modify_receipt(name, true));

commit;
