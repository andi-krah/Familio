// Mit @electric-sql/pglite in einer leeren lokalen Datenbank ausführen.
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const id=n=>'00000000-0000-0000-0000-00000000000'+n
await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid')::uuid $$;
grant usage on schema auth to authenticated;
create function public.mein_profil() returns jsonb language sql stable as $$ select jsonb_build_object('rolle',current_setting('app.role')) $$;
`)
await db.exec(readFileSync('supabase-1.6.sql','utf8'))
await db.exec('alter table auth.users add column email text,add column email_confirmed_at timestamptz')
for(const n of [1,2,3,4])await db.exec(`insert into auth.users values('${id(n)}','u${n}@example.org',now())`)
await db.exec(`insert into familio_members values('${id(1)}','${id(7)}')`)
await db.exec(readFileSync('supabase-1.8.sql','utf8'))
for(let i=0;i<2;i++)await db.exec(readFileSync('supabase-3.0.sql','utf8'))
await db.exec(`insert into familio_members values('${id(2)}','${id(7)}'),('${id(3)}','${id(8)}'),('${id(4)}','${id(7)}')`)
for(let i=0;i<2;i++)await db.exec(readFileSync('supabase-3.2.2.sql','utf8'))
for(let i=0;i<2;i++)await db.exec(readFileSync('supabase-3.3.sql','utf8'))
const login=n=>db.exec(`set role authenticated;set app.uid='${id(n)}';set app.role='planen'`)
const rows=async()=> (await db.query('select * from familio_baby_log')).rows
const profile="insert into familio_baby(name,born,curve) values('Test','2023-01-01','none')"
await login(2)
await assert.rejects(db.exec(profile))
await login(1)
await db.exec(profile)
const baby=(await db.query('select id from familio_baby')).rows[0].id
await db.exec('reset role')
for(let i=0;i<2;i++)await db.exec(readFileSync('supabase-3.9.sql','utf8'))
await login(1)
await db.exec("insert into familio_trips(title,starts,ends,budget) values('A','2027-01-01','2027-01-10',20000)")
const trip=(await db.query('select id from familio_trips')).rows[0].id
const meal="insert into familio_food_plan(baby,day,title) values('"+baby+"','2027-01-02','A')"
await db.exec(meal)
const pack="insert into familio_trip_items(trip,title) values('"+trip+"','B')"
await db.exec(pack)
const counts=async()=>Promise.all(['trips','trip_items','food_plan'].map(async name=>(await db.query('select id from familio_'+name)).rows.length))
await login(2)
assert.deepEqual(await counts(),[1,1,0])
await assert.rejects(db.exec(meal.replace("'A'","'B'")))
await db.exec('update familio_trip_items set packed=true')
await login(1)
assert.ok((await db.query('select packed from familio_trip_items')).rows[0].packed)
await db.exec("update familio_baby set partner='"+id(2)+"'")
await login(2)
assert.deepEqual(await counts(),[1,1,1])
await db.exec("set app.role='lesen'")
await assert.rejects(db.exec(pack))
await db.exec('delete from familio_trips')
assert.deepEqual(await counts(),[1,1,1])
await login(3)
assert.deepEqual(await counts(),[0,0,0])
await assert.rejects(db.exec(pack))
await login(1)
await db.exec('update familio_baby set partner=null; delete from familio_trips')
await login(2)
assert.deepEqual(await counts(),[0,0,0])
console.log('Reisen, Familiengrenzen, Elternfreigabe und Entzug OK')
