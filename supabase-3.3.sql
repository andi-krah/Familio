-- Nach 3.2.2 ausführen. Bisherige Bilder bleiben an ihrem Speicherort.
begin;
alter table public.familio_baby add column if not exists avatar text
 check(length(avatar)<100000 and avatar like 'data:image/jpeg;base64,%');
grant insert(avatar),update(avatar) on public.familio_baby to authenticated;
alter table public.familio_baby_log add column if not exists has_photo boolean
 generated always as (photo is not null) stored;

create table if not exists public.familio_baby_photos(
 id uuid primary key default gen_random_uuid(),
 baby uuid not null references public.familio_baby(id) on delete cascade,
 months integer check(months>0),
 log_id uuid references public.familio_baby_log(id) on delete cascade,
 created timestamptz not null default clock_timestamp(),
 photo text not null check(length(photo)<950000 and photo like 'data:image/jpeg;base64,%'),
 check(num_nonnulls(months,log_id)=1)
);
create index if not exists baby_photo_order on public.familio_baby_photos(baby,created,id);
create index if not exists baby_photo_log on public.familio_baby_photos(log_id);
alter table public.familio_baby_photos enable row level security;
revoke all on public.familio_baby_photos from public,anon,authenticated;
grant select,insert(baby,months,log_id,photo),delete on public.familio_baby_photos to authenticated;
drop policy if exists photo_parents on public.familio_baby_photos;
create policy photo_parents on public.familio_baby_photos for all to authenticated
 using (baby in (select id from public.familio_baby))
 with check (baby in (select id from public.familio_baby) and
  (log_id is null or exists(select 1 from public.familio_baby_log l
   where l.id=log_id and l.baby=familio_baby_photos.baby and l.kind in ('album','moment'))));

create or replace function public.familio_photo_changed() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 update public.familio_baby set revision=gen_random_uuid() where id=coalesce(new.baby,old.baby);
 return null;
end $$;
revoke all on function public.familio_photo_changed() from public,anon,authenticated;
create or replace trigger photo_changed after insert or delete on public.familio_baby_photos
 for each row execute function public.familio_photo_changed();
commit;
