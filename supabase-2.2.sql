-- Familio 2.2 nach 2.1. Die bestehenden Haushaltsregeln gelten weiterhin.
begin;
alter table public.familio_household
 add column if not exists product_url text check(product_url is null or (kind='wish' and length(product_url)<=1500 and product_url like 'https://%')),
 add column if not exists picture text check(picture is null or (kind='wish' and length(picture)<=180000 and picture like 'data:image/jpeg;base64,%'));
grant insert(product_url,picture),update(product_url,picture) on public.familio_household to authenticated;
commit;
