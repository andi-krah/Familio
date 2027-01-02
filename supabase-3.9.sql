-- Familio 3.9, nach den Updates bis 3.8.1. Keine Änderung vorhandener Einträge.
begin;
create table if not exists public.familio_food_plan(
 id uuid primary key default gen_random_uuid(),
 baby uuid not null references public.familio_baby(id) on delete cascade,
 day date not null check(day between date '2000-01-01' and date '2100-12-31'),
 title text not null check(length(trim(title)) between 1 and 120),
 unique(baby,day,title)
);
alter table public.familio_food_plan enable row level security;
revoke all on public.familio_food_plan from public,anon,authenticated;
grant select,insert(baby,day,title),delete on public.familio_food_plan to authenticated;
drop policy if exists food_parents on public.familio_food_plan;
create policy food_parents on public.familio_food_plan for all to authenticated
 using (baby in (select id from public.familio_baby))
 with check (baby in (select id from public.familio_baby where born<=day));

create table if not exists public.familio_trips(
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null default public.familio_group_id(),
 title text not null check(length(trim(title)) between 1 and 120),
 starts date not null check(starts>=date '2000-01-01'),
 ends date not null check(ends between starts and date '2100-12-31'),
 budget integer not null check(budget>=0)
);
create index if not exists familio_trips_family on public.familio_trips(family_id);
create table if not exists public.familio_trip_items(
 id uuid primary key default gen_random_uuid(),
 trip uuid not null references public.familio_trips(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 120),
 cent integer check(cent>0),
 packed boolean not null default false check(cent is null or not packed)
);
create index if not exists familio_trip_parent on public.familio_trip_items(trip);
alter table public.familio_trips enable row level security;
alter table public.familio_trip_items enable row level security;
revoke all on public.familio_trips,public.familio_trip_items from public,anon,authenticated;
grant select,insert(title,starts,ends,budget),update(budget),delete on public.familio_trips to authenticated;
grant select,insert(trip,title,cent),update(packed),delete on public.familio_trip_items to authenticated;
drop policy if exists trips_read on public.familio_trips;
drop policy if exists trips_plan on public.familio_trips;
create policy trips_read on public.familio_trips for select to authenticated using (
 family_id=(select public.familio_group_id()) and (select to_jsonb(public.mein_profil())->>'rolle') is not null);
create policy trips_plan on public.familio_trips for all to authenticated using (
 family_id=(select public.familio_group_id()) and (select to_jsonb(public.mein_profil())->>'rolle')='planen');
drop policy if exists items_read on public.familio_trip_items;
drop policy if exists items_plan on public.familio_trip_items;
create policy items_read on public.familio_trip_items for select to authenticated using (
 trip in (select id from public.familio_trips));
create policy items_plan on public.familio_trip_items for all to authenticated using (
 trip in (select id from public.familio_trips) and (select to_jsonb(public.mein_profil())->>'rolle')='planen');
commit;
