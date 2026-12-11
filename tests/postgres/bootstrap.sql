create role anon;
create role authenticated;
create schema auth;
create schema storage;
grant usage on schema auth, storage to anon, authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table storage.buckets (
  id text primary key, name text, public boolean, file_size_limit int, allowed_mime_types text[]
);
create table storage.objects (bucket_id text references storage.buckets, name text, primary key (bucket_id, name));
alter table storage.objects enable row level security;
grant select, insert, delete on storage.objects to authenticated;
grant select on storage.objects to anon;
alter default privileges in schema public grant all on tables to anon, authenticated;
