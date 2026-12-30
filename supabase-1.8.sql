-- Familio 1.8, nach 1.6. Nur bestehende Einzelmitglieder automatisch einsetzen.
begin;
create table if not exists public.familio_admins(
 family_id uuid primary key,
 user_id uuid unique not null references public.familio_members(user_id) on delete cascade
);
create table if not exists public.familio_invites(
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null references public.familio_admins(family_id) on delete cascade,
 email text not null check(length(email) between 3 and 254),
 expires timestamptz not null default now()+interval '7 days',
 unique(family_id,email)
);
alter table public.familio_admins enable row level security;
alter table public.familio_invites enable row level security;
revoke all on public.familio_admins,public.familio_invites from public,anon,authenticated;
insert into public.familio_admins(family_id,user_id)
select family_id,(array_agg(user_id))[1] from public.familio_members
group by family_id having count(*)=1 on conflict do nothing;

create or replace function public.familio_manage(op text, target text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 fam uuid;
 boss boolean:=false;
 mail text;
 result jsonb;
 invite uuid;
 role_name text:=to_jsonb(public.mein_profil())->>'rolle';
begin
 if me is null or role_name is null then raise exception 'profile'; end if;
 select lower(u.email) into mail from auth.users u where u.id=me and u.email_confirmed_at is not null;
 select m.family_id into fam from public.familio_members m where m.user_id=me for update;
 if fam is null then
  if op='create' and role_name='planen' then
   fam:=gen_random_uuid();
   insert into public.familio_members values(me,fam);
   insert into public.familio_admins values(fam,me);
  elsif op in ('accept','decline') then
   delete from public.familio_invites i where i.id=target::uuid and i.email=mail and i.expires>now()
   returning i.family_id into invite;
   if invite is null then raise exception 'invalid'; end if;
   if op='accept' then
    fam:=invite;
    insert into public.familio_members values(me,fam);
   end if;
  elsif op<>'list' then raise exception 'denied';
  end if;
  if fam is null then
   return jsonb_build_object('create',role_name='planen','incoming',coalesce((
    select jsonb_agg(jsonb_build_object('id',i.id,'email',u.email,'expires',i.expires))
    from public.familio_invites i join public.familio_admins a using(family_id)
    join auth.users u on u.id=a.user_id where i.email=mail and i.expires>now()
   ),'[]'::jsonb));
  end if;
  op:='list';
 end if;
 boss:=role_name='planen' and exists(select from public.familio_admins a where a.family_id=fam and a.user_id=me);
 if op='invite' and boss then
  target:=lower(btrim(target));
  if target !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or target=mail then raise exception 'email'; end if;
  delete from public.familio_invites where family_id=fam and expires<=now();
  insert into public.familio_invites(family_id,email) values(fam,target)
   on conflict(family_id,email) do update set expires=excluded.expires,id=excluded.id;
 elsif op='cancel' and boss then
  delete from public.familio_invites where family_id=fam and id=target::uuid;
 elsif op='remove' and boss and target::uuid<>me then
  delete from public.familio_members where family_id=fam and user_id=target::uuid and user_id<>me;
  if not found then raise exception 'invalid'; end if;
 elsif op<>'list' then raise exception 'denied';
 end if;
 result:=jsonb_build_object('joined',true,'admin',boss,'count',(select count(*) from public.familio_members where family_id=fam));
 if boss then
  result:=result||jsonb_build_object('members',(
   select jsonb_agg(jsonb_build_object('id',m.user_id,'email',u.email,'self',m.user_id=me) order by u.email)
   from public.familio_members m join auth.users u on u.id=m.user_id where m.family_id=fam
  ),'pending',coalesce((
   select jsonb_agg(jsonb_build_object('id',id,'email',email,'expires',expires))
   from public.familio_invites where family_id=fam and expires>now()
  ),'[]'::jsonb));
 end if;
 return result;
end $$;
revoke all on function public.familio_manage(text,text) from public,anon,authenticated;
grant execute on function public.familio_manage(text,text) to authenticated;
commit;
