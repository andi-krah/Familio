-- Familio 1.5 – als Projekteigentümer im Supabase SQL Editor ausführen.
begin;
create table if not exists public.familio_language (
  user_id uuid primary key references auth.users(id) on delete cascade,
  language text not null check (language in ('de', 'uk'))
);
alter table public.familio_language enable row level security;
revoke all on public.familio_language from public, anon, authenticated;
grant select, insert, update (language, user_id) on public.familio_language to authenticated;
drop policy if exists own_language on public.familio_language;
create policy own_language on public.familio_language
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
commit;
