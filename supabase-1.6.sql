-- Familio 1.6. Nach der Installation Mitglieder zuordnen (UPDATE-1.6.md).
begin;
create table if not exists public.familio_members (
 user_id uuid primary key references auth.users on delete cascade,
 family_id uuid not null
);
alter table public.familio_members enable row level security;
revoke all on public.familio_members from public,anon,authenticated;

create or replace function public.familio_group_id() returns uuid
language sql stable security definer set search_path='' as $$
 select family_id from public.familio_members where user_id=auth.uid()
$$;
revoke all on function public.familio_group_id() from public,anon;
grant execute on function public.familio_group_id() to authenticated;

create table if not exists public.familio_posts (
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null default public.familio_group_id(),
 kind text not null check(kind in ('birthday','note')),
 body text not null check(length(btrim(body)) between 1 and 1200),
 born date, pinned boolean not null default false,
 created timestamptz not null default clock_timestamp(),
 revision uuid not null default gen_random_uuid(),
 check ((kind='note' and born is null) or
        (kind='birthday' and born is not null and born between date '1800-01-01' and (now() at time zone 'Europe/Berlin')::date and length(body)<=80 and not pinned))
);
create index if not exists familio_posts_family on public.familio_posts(family_id,id);
create or replace function public.familio_post_revision() returns trigger
language plpgsql set search_path='' as $$
begin
 new.revision=gen_random_uuid();
 return new;
end $$;
drop trigger if exists post_revision on public.familio_posts;
create trigger post_revision before update on public.familio_posts for each row execute function public.familio_post_revision();
alter table public.familio_posts enable row level security;
revoke all on public.familio_posts from public,anon,authenticated;
grant select,delete,insert(kind,body,born,pinned),update(kind,body,born,pinned) on public.familio_posts to authenticated;
drop policy if exists family_read on public.familio_posts;
drop policy if exists family_plan on public.familio_posts;
create policy family_read on public.familio_posts for select to authenticated
 using (family_id=(select public.familio_group_id()) and (select to_jsonb(public.mein_profil())->>'rolle' is not null));
create policy family_plan on public.familio_posts for all to authenticated
 using (family_id=(select public.familio_group_id()) and (select to_jsonb(public.mein_profil())->>'rolle')='planen')
 with check (family_id=(select public.familio_group_id()) and (select to_jsonb(public.mein_profil())->>'rolle')='planen');

create table if not exists public.familio_alerts (
 user_id uuid primary key references public.familio_members(user_id) on delete cascade,
 lead int not null default 1 check(lead in (-1,0,1,7)),
 board boolean not null default true,
 agenda boolean not null default true,
 seen timestamptz
);
alter table public.familio_alerts enable row level security;
revoke all on public.familio_alerts from public,anon,authenticated;
grant select,insert,update on public.familio_alerts to authenticated;
drop policy if exists own_alerts on public.familio_alerts;
create policy own_alerts on public.familio_alerts to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- Freiwilliger Zusatzversand. Abos und Schlüssel sind nicht öffentlich lesbar.
create table if not exists public.familio_devices (
 endpoint text primary key check(length(endpoint)<=2048),
 user_id uuid not null references public.familio_members(user_id) on delete cascade,
 subscription jsonb not null check(pg_column_size(subscription)<8192),
 since timestamptz not null default now(), last_board timestamptz, last_birthday date
);
alter table public.familio_devices enable row level security;
revoke all on public.familio_devices from public,anon,authenticated;
grant select(endpoint),update(last_board,last_birthday),delete on public.familio_devices to service_role;
create or replace function public.familio_device(daten jsonb, aktiv boolean default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare ep text:=daten->>'endpoint';
begin
 if aktiv is false then
  delete from public.familio_devices where user_id=auth.uid() and endpoint=ep;
 elsif aktiv is true then
  if public.familio_group_id() is null or public.mein_profil() is null or
     daten#>>'{keys,p256dh}' is null or daten#>>'{keys,auth}' is null then raise exception 'invalid subscription'; end if;
  insert into public.familio_devices(endpoint,user_id,subscription) values(ep,auth.uid(),daten)
   on conflict(endpoint) do update set subscription=excluded.subscription where familio_devices.user_id=auth.uid();
 end if;
 return exists(select 1 from public.familio_devices where endpoint=ep and user_id=auth.uid());
end $$;
revoke all on function public.familio_device(jsonb,boolean) from public,anon;
grant execute on function public.familio_device(jsonb,boolean) to authenticated;

create or replace function public.familio_due() returns table(subscription jsonb, birthday date, board timestamptz)
language sql security definer set search_path='' as $$
 with clock as (select now() at time zone 'Europe/Berlin' as berlin_now),
 due as (
 select d.subscription,
 case when berlin_now::time>=time '09:00' and d.last_birthday is distinct from berlin_now::date and exists (
  select 1 from public.familio_posts p
  cross join lateral (values(berlin_now::date),(berlin_now::date+coalesce(a.lead,1))) as dates(day)
  where p.family_id=m.family_id and p.kind='birthday' and coalesce(a.lead,1)>=0
   and (to_char(p.born,'MMDD')=to_char(day,'MMDD') or
        (to_char(p.born,'MMDD')='0229' and to_char(day,'MMDD')='0228' and extract(month from day+1)=3))
 ) then berlin_now::date end as birthday,
 (select max(p.created) from public.familio_posts p where p.family_id=m.family_id and p.kind='note'
   and coalesce(a.board,true) and p.created>greatest(d.since,d.last_board,a.seen,now()-interval '1 day')) as board
 from public.familio_devices d join public.familio_members m using(user_id)
 left join public.familio_alerts a using(user_id) cross join clock
 ) select * from due where birthday is not null or board is not null
$$;
revoke all on function public.familio_due() from public,anon,authenticated;
grant execute on function public.familio_due() to service_role;
commit;
