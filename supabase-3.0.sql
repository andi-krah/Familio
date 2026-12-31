-- Familio Baby, nach 2.2. Ein geschütztes Profil je Familie.
begin;
create table if not exists public.familio_baby(
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null unique default public.familio_group_id(),
 owner_id uuid not null default auth.uid() references auth.users on delete cascade,
 partner uuid references public.familio_members(user_id) on delete set null,
 name text not null check(length(trim(name)) between 1 and 60),
 born date not null check(born between '2000-01-01' and current_date+1),
 curve text not null check(curve in ('boys','girls','none')),
 reminder time,
 revision uuid not null default gen_random_uuid()
);
create table if not exists public.familio_baby_log(
 id uuid primary key default gen_random_uuid(),
 baby uuid not null references public.familio_baby on delete cascade,
 author uuid default auth.uid() references auth.users on delete set null,
 kind text not null check(kind in ('sleep','food','growth','check','vaccine','medicine','health','moment','album')),
 started timestamptz not null,
 ended timestamptz,
 payload jsonb not null default '{}' check(jsonb_typeof(payload)='object' and octet_length(payload::text)<12000),
 photo text check(photo is null or (kind in ('album','moment','vaccine') and length(photo)<950000 and photo like 'data:image/jpeg;base64,%')),
 check(ended is null or (kind='sleep' and ended>started))
);
create index if not exists baby_dates on public.familio_baby_log(baby,started);
create unique index if not exists baby_running on public.familio_baby_log(baby) where kind='sleep' and ended is null;
create unique index if not exists baby_unique on public.familio_baby_log(baby,kind,started,md5(lower(trim(coalesce(payload->>'title','')))));
alter table public.familio_baby enable row level security;
alter table public.familio_baby_log enable row level security;
revoke all on public.familio_baby,public.familio_baby_log from public,anon,authenticated;
grant select,insert(name,born,curve),update(partner,reminder,name,born,curve) on public.familio_baby to authenticated;
grant select,insert(baby,kind,started,ended,payload,photo),update(ended),delete on public.familio_baby_log to authenticated;

create or replace function public.familio_baby_guard() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' and not exists(select 1 from public.familio_admins where family_id=new.family_id and user_id=auth.uid()) then raise exception 'admin'; end if;
 if new.partner is not null and (new.partner=new.owner_id or not exists(select 1 from public.familio_members where user_id=new.partner and family_id=new.family_id)) then raise exception 'partner'; end if;
 new.revision:=gen_random_uuid();
 return new;
end $$;
revoke all on function public.familio_baby_guard() from public,anon,authenticated;
create or replace trigger baby_guard before insert or update on public.familio_baby for each row execute function public.familio_baby_guard();
drop policy if exists parents on public.familio_baby;
create policy parents on public.familio_baby for select to authenticated using (
 family_id=(select public.familio_group_id()) and (select auth.uid()) in (owner_id,partner)
 and (select to_jsonb(public.mein_profil())->>'rolle') is not null);
drop policy if exists creator on public.familio_baby;
create policy creator on public.familio_baby for insert to authenticated with check (
 owner_id=(select auth.uid()) and family_id=(select public.familio_group_id()) and (select to_jsonb(public.mein_profil())->>'rolle')='planen');
drop policy if exists guardian on public.familio_baby;
create policy guardian on public.familio_baby for update to authenticated using (
 owner_id=(select auth.uid()) and family_id=(select public.familio_group_id()) and (select to_jsonb(public.mein_profil())->>'rolle')='planen');
drop policy if exists parent_log on public.familio_baby_log;
create policy parent_log on public.familio_baby_log for all to authenticated
 using (baby in (select id from public.familio_baby))
 with check (baby in (select id from public.familio_baby));

-- Änderungen serialisieren. Nur die Profilrevision an Realtime melden.
create or replace function public.familio_baby_changed() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and (old.kind<>'sleep' or old.ended is not null or new.ended is null) then raise exception 'closed'; end if;
 update public.familio_baby set revision=gen_random_uuid() where id=coalesce(new.baby,old.baby);
 -- Bei einem inzwischen geänderten Medikamentenprotokoll erneut prüfen.
 if tg_op='INSERT' and new.kind='medicine' and
   (select count(*) from public.familio_baby_log l
    where l.baby=new.baby and l.kind='medicine' and l.id<>new.id
    and l.started>new.started-interval '24 hours' and l.started<new.started+interval '24 hours')
    is distinct from (new.payload->>'reviewed')::integer then
   raise exception 'review' using errcode='23505';
 end if;
 if tg_op<>'DELETE' and new.kind='sleep' and exists(
  select 1 from public.familio_baby_log l where l.baby=new.baby and l.kind='sleep' and l.id<>new.id
  and tstzrange(l.started,l.ended) && tstzrange(new.started,new.ended)
 ) then raise exception 'overlap' using errcode='23P01'; end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function public.familio_baby_changed() from public,anon,authenticated;
create or replace trigger baby_changed after insert or update of ended or delete on public.familio_baby_log for each row execute function public.familio_baby_changed();
do $$ begin
 if exists(select from pg_publication where pubname='supabase_realtime') and not exists(
 select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='familio_baby')
 then alter publication supabase_realtime add table public.familio_baby; end if;
end $$;
commit;
