-- Familio 2.1. Dateien bis 5 MiB. Kein öffentlicher Bucket und keine Freigabe-URLs.
begin;
create table if not exists public.familio_documents (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 family_id uuid default null,
 title text not null check(length(btrim(title)) between 1 and 100),
 category text not null check(category in ('invoice','contract','other')),
 mime text not null check(mime in ('application/pdf','image/jpeg','image/png')),
 bytes integer not null check(bytes between 1 and 5242880),
 payload text not null check(octet_length(payload)=4*((bytes+2)/3)),
 created timestamptz not null default now()
);
create index if not exists familio_documents_owner on public.familio_documents(owner_id,created);
create index if not exists familio_documents_family on public.familio_documents(family_id,created);
alter table public.familio_documents enable row level security;
revoke all on public.familio_documents from public,anon,authenticated;
grant select,insert(family_id,title,category,mime,bytes,payload),delete on public.familio_documents to authenticated;
drop policy if exists docs_read on public.familio_documents;
drop policy if exists docs_add on public.familio_documents;
drop policy if exists docs_delete on public.familio_documents;
create policy docs_read on public.familio_documents for select to authenticated using (
 (select to_jsonb(public.mein_profil())->>'rolle') is not null and
 ((family_id is null and owner_id=(select auth.uid())) or family_id=(select public.familio_group_id()))
);
create policy docs_add on public.familio_documents for insert to authenticated with check (
 owner_id=(select auth.uid()) and (select to_jsonb(public.mein_profil())->>'rolle') is not null and
 (family_id is null or (family_id=(select public.familio_group_id()) and (select to_jsonb(public.mein_profil())->>'rolle')='planen'))
);
create policy docs_delete on public.familio_documents for delete to authenticated using (
 owner_id=(select auth.uid()) and (select to_jsonb(public.mein_profil())->>'rolle') is not null and
 (family_id is null or family_id=(select public.familio_group_id()))
);
commit;
