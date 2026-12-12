begin;

insert into auth.users values ('10000000-0000-0000-0000-000000000000'), ('20000000-0000-0000-0000-000000000000');
insert into public.organizers (user_id) values ('10000000-0000-0000-0000-000000000000');
insert into public.events (id, name, is_public) values
  ('10000000-1000-0000-0000-000000000000', 'public', true),
  ('20000000-2000-0000-0000-000000000000', 'private', false);
insert into public.quotes (id, event_id, category, supplier, item, amount, notes) values
  ('30000000-3000-0000-0000-000000000000', '10000000-1000-0000-0000-000000000000', 'otros', 'supplier', 'item', 100, 'private note');

set role anon;
do $$
begin
  if (select count(*) from public.published_events) <> 1
    or (select count(*) from public.published_quotes) <> 1
    or has_table_privilege(current_user, 'public.quotes', 'select')
    or has_function_privilege(current_user, 'public.claim_receipt_cleanup()', 'execute')
    or has_function_privilege(current_user, 'public.toggle_quote_selection(uuid)', 'execute')
    or exists (select from information_schema.columns
      where table_name = 'published_quotes' and column_name = 'notes') then
    raise exception 'anonymous access exceeds public contract';
  end if;
end
$$;
reset role;

do $$
begin
  if not exists (
    select from pg_catalog.pg_proc
    where oid = 'public.is_organizer()'::regprocedure
      and prosecdef and 'search_path=""' = any(proconfig)
  ) then
    raise exception 'organizer helper has an unsafe search path';
  end if;
end
$$;

select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000000', true);
set role authenticated;
do $$
begin
  if exists (select from public.events) or exists (select from storage.objects) then
    raise exception 'non-organizer access exceeds public contract';
  end if;
  begin
    perform public.claim_receipt_cleanup();
    raise exception 'non-organizer claimed cleanup';
  exception when insufficient_privilege then null;
  end;
end
$$;
reset role;

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000000', true);
set role authenticated;
do $$
declare
  event_id constant uuid := '10000000-1000-0000-0000-000000000000';
  quote_id constant uuid := '30000000-3000-0000-0000-000000000000';
  path constant text := '10000000-1000-0000-0000-000000000000/40000000-4000-0000-0000-000000000000.pdf';
  abandoned constant text := '10000000-1000-0000-0000-000000000000/50000000-5000-0000-0000-000000000000.pdf';
  expense_id uuid;
begin
  perform public.toggle_quote_selection(quote_id);
  if not exists (select from public.quotes where id = quote_id and is_selected) then
    raise exception 'organizer could not select a quote';
  end if;
  begin
    insert into storage.objects values ('boletas', path);
    raise exception 'unreserved upload succeeded';
  exception when insufficient_privilege then null;
  end;
  perform public.reserve_receipt_upload(path);
  insert into storage.objects values ('boletas', path);
  perform public.reserve_receipt_upload(abandoned);
  insert into storage.objects values ('boletas', abandoned);
  begin
    insert into public.expenses (event_id, category, supplier, amount, quote_id)
      values ('20000000-2000-0000-0000-000000000000', 'otros', 'supplier', 100, quote_id);
    raise exception 'cross-event quote link succeeded';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.expenses (event_id, category, supplier, amount, quote_id)
      values (event_id, 'almuerzo', 'supplier', 100, quote_id);
    raise exception 'cross-category quote link succeeded';
  exception when foreign_key_violation then null;
  end;
  insert into public.expenses (event_id, category, supplier, amount, quote_id, receipt_path)
    values (event_id, 'otros', 'supplier', 100, quote_id, path) returning id into expense_id;
  delete from storage.objects where name = path;
  if found then raise exception 'Storage allowed deletion of an attached receipt'; end if;
  if exists (select from public.claim_receipt_cleanup()) then raise exception 'claimed recent upload'; end if;
  begin
    update public.quotes set category = 'almuerzo' where id = quote_id;
    raise exception 'linked quote changed category';
  exception when foreign_key_violation then null;
  end;
  delete from public.quotes where id = quote_id;
  if exists (select from public.expenses x where x.id = expense_id and x.quote_id is not null) then
    raise exception 'deleting quote did not unlink the expense';
  end if;
  delete from public.events where id = event_id;
  if not exists (select from public.claim_receipt_cleanup() as pending where pending = path) then
    raise exception 'event cascade did not queue the receipt';
  end if;
  begin
    perform public.complete_receipt_cleanup(array[path]);
    raise exception 'completed cleanup without deleting the object';
  exception when raise_exception then
    if sqlerrm <> 'Quedaron boletas pendientes de eliminar.' then raise; end if;
  end;
  delete from storage.objects where name = path;
  if not found then raise exception 'Storage did not allow claimed receipt deletion'; end if;
  perform public.complete_receipt_cleanup(array[path]);
end
$$;
reset role;

update public.receipt_cleanup set available_at = now() - interval '1 second';
set role authenticated;
do $$
declare
  abandoned constant text := '10000000-1000-0000-0000-000000000000/50000000-5000-0000-0000-000000000000.pdf';
begin
  if not exists (select from public.claim_receipt_cleanup() as pending where pending = abandoned) then
    raise exception 'abandoned upload not claimed after grace period';
  end if;
  delete from storage.objects where name = abandoned;
  perform public.complete_receipt_cleanup(array[abandoned]);
end
$$;
reset role;
do $$
begin
  if exists (select from public.receipt_cleanup) or exists (select from storage.objects) then
    raise exception 'cleanup did not drain the queue';
  end if;
end
$$;
select 'Public access, receipt lifecycle and quote integrity verified' as result;
rollback;
