begin;

alter table public.events alter column is_public set default false;

update storage.buckets set public = false where id = 'boletas';
drop policy if exists boletas_public_read on storage.objects;
drop policy if exists boletas_organizer_read on storage.objects;
create policy boletas_organizer_read on storage.objects
  for select to authenticated
  using (bucket_id = 'boletas' and public.is_organizer());

drop policy if exists events_read on public.events;
drop policy if exists quotes_read on public.quotes;
drop policy if exists expenses_read on public.expenses;
revoke all on public.events, public.quotes, public.expenses, public.event_summary from public, anon;

create or replace view public.published_events with (security_barrier = true) as
select id, name, description, location, start_date, end_date, sponsor_name, sponsor_budget, currency, is_public
from public.events
where is_public or public.is_organizer();

create or replace view public.published_quotes with (security_barrier = true) as
select q.id, q.event_id, q.category, q.supplier, q.item, q.amount, q.quoted_at, q.is_selected
from public.quotes q
join public.published_events e on e.id = q.event_id;

create or replace view public.published_expenses with (security_barrier = true) as
select x.id, x.event_id, x.expense_date, x.supplier, x.category, x.description, x.amount
from public.expenses x
join public.published_events e on e.id = x.event_id;

revoke all on public.published_events, public.published_quotes, public.published_expenses from public, anon, authenticated;
grant select on public.published_events, public.published_quotes, public.published_expenses to anon, authenticated;

commit;
