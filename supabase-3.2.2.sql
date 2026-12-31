-- Ergänzungen zu errechneten Monatskarten, nach Familio 3.0
begin;
create table if not exists public.familio_baby_months(
 baby uuid not null references public.familio_baby(id) on delete cascade,
 months integer not null check(months>0),
 title text not null default '' check(length(title)<=250),
 note text not null default '' check(length(note)<=250),
 photo text check(length(photo)<950000 and photo like 'data:image/jpeg;base64,%'),
 has_photo boolean generated always as (photo is not null) stored,
 revision uuid not null default gen_random_uuid(),
 primary key(baby,months)
);
alter table public.familio_baby_months enable row level security;
revoke all on public.familio_baby_months from public,anon,authenticated;
grant select,insert(baby,months,title,note,photo),update(title,note,photo) on public.familio_baby_months to authenticated;
drop policy if exists month_parents on public.familio_baby_months;
create policy month_parents on public.familio_baby_months for all to authenticated
 using (baby in (select id from public.familio_baby))
 with check (baby in (select id from public.familio_baby));

-- Gleicher Realtime-Kanal wie für die übrigen Babyeinträge.
create or replace function public.familio_month_changed() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 new.revision:=gen_random_uuid();
 update public.familio_baby set revision=gen_random_uuid() where id=new.baby;
 return new;
end $$;
revoke all on function public.familio_month_changed() from public,anon,authenticated;
create or replace trigger month_changed before insert or update on public.familio_baby_months
 for each row execute function public.familio_month_changed();
commit;
