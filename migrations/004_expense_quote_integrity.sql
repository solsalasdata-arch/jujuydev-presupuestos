begin;

do $$
begin
  if exists (
    select from public.expenses x join public.quotes q on q.id = x.quote_id
    where (x.event_id, x.category) is distinct from (q.event_id, q.category)
  ) then
    raise exception 'Hay gastos con cotizaciones de otro evento o categoría. Revisá esos vínculos antes de continuar.';
  end if;
end
$$;

alter table public.quotes add constraint quotes_id_event_category_key unique (id, event_id, category);
alter table public.expenses drop constraint expenses_quote_id_fkey;
alter table public.expenses add constraint expenses_quote_matches_event_and_category
  foreign key (quote_id, event_id, category) references public.quotes (id, event_id, category)
  on delete set null (quote_id);
create index expenses_quote_id_idx on public.expenses (quote_id) where quote_id is not null;

commit;
