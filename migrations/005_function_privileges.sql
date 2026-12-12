begin;

alter function public.is_organizer() set search_path = '';
revoke execute on function public.is_organizer() from public;
grant execute on function public.is_organizer() to anon, authenticated;

alter function public.toggle_quote_selection(uuid) set search_path = '';
revoke execute on function public.toggle_quote_selection(uuid) from public, anon;
grant execute on function public.toggle_quote_selection(uuid) to authenticated;

commit;
