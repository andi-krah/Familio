-- Familio 2.0, nach 1.8. Keine bestehenden Nutzdaten werden geändert.
begin;
create table if not exists public.familio_household (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('wish','meter','waste')),
 family_id uuid default public.familio_group_id(),
 owner_id uuid default auth.uid() references auth.users(id) on delete set null,
 title text not null check(length(btrim(title)) between 1 and 150),
 note text not null default '' check(length(note)<=800),
 tag date check(tag between date '2000-01-01' and date '2100-12-31'),
 code text not null default '',
 reading numeric(15,3) check(reading>=0 and reading<1000000000000),
 price numeric(10,4) check(price>=0 and price<1000000),
 done boolean not null default false,
 revision uuid not null default gen_random_uuid(),
 check(family_id is not null or kind='wish'),
 check((kind='wish' and code='' and reading is null and tag is null) or
       (kind='meter' and tag is not null and reading is not null and code in ('power','water','gas')) or
       (kind='waste' and tag is not null and reading is null and code in ('rest','paper','bio','yellow','other')))
);
create index if not exists familio_household_group on public.familio_household(family_id,tag);
create unique index if not exists familio_household_day on public.familio_household(family_id,kind,tag,code,lower(btrim(title))) where kind in ('meter','waste');
alter table public.familio_household enable row level security;
revoke all on public.familio_household from public,anon,authenticated;
grant select,insert(kind,family_id,title,note,tag,code,reading,price),update(title,note,tag,code,reading,price,done),delete on public.familio_household to authenticated;
drop policy if exists household_read on public.familio_household;
drop policy if exists household_write on public.familio_household;
create policy household_read on public.familio_household for select to authenticated using (
 (select to_jsonb(public.mein_profil())->>'rolle') is not null and
 (family_id=(select public.familio_group_id()) or (kind='wish' and family_id is null and owner_id=(select auth.uid())))
);
create policy household_write on public.familio_household for all to authenticated using (
 ((select to_jsonb(public.mein_profil())->>'rolle')='planen' and family_id=(select public.familio_group_id())) or
 ((select to_jsonb(public.mein_profil())->>'rolle') is not null and kind='wish' and family_id is null and owner_id=(select auth.uid()))
) with check (
 ((select to_jsonb(public.mein_profil())->>'rolle')='planen' and family_id=(select public.familio_group_id())) or
 ((select to_jsonb(public.mein_profil())->>'rolle') is not null and kind='wish' and family_id is null and owner_id=(select auth.uid()))
);
drop trigger if exists household_revision on public.familio_household;
create trigger household_revision before update on public.familio_household for each row execute function public.familio_post_revision();
commit;
