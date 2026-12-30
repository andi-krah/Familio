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
for(let n=0;n<2;n++)await db.exec(readFileSync('supabase-2.0.sql','utf8'))
for(let n=0;n<2;n++)await db.exec(readFileSync('supabase-2.2.sql','utf8'))
await db.exec(`insert into familio_members values('${id(2)}','${id(7)}'),('${id(3)}','${id(8)}')`)
const login=(n,role='planen')=>db.exec(`set role authenticated;set app.uid='${id(n)}';set app.role='${role}'`)
const read=async()=> (await db.query("select * from familio_household order by title")).rows
await login(1)
await db.exec("insert into familio_household(kind,title,family_id) values ('wish','privat',null); insert into familio_household(kind,title) values ('wish','Familie')")
await db.exec("update familio_household set product_url='https://example.org',picture='data:image/jpeg;base64,abc' where kind='wish'")
await db.exec("insert into familio_household(kind,title,tag,code,reading) values ('meter','Haus','2026-03-01','power',100)")
assert.equal((await read()).length,3)
await login(2,'lesen')
assert.equal((await read()).length,2)
await assert.rejects(db.exec("insert into familio_household(kind,title) values('wish','geteilt')"))
await db.exec("insert into familio_household(kind,title,family_id) values('wish','geheim',null)")
await login(2)
assert.equal((await read()).length,3)
await assert.rejects(db.exec("update familio_household set family_id=null"))
await login(3)
assert.equal((await read()).length,0)
await assert.rejects(db.exec(`insert into familio_household(kind,title,family_id) values('wish','falsch','${id(7)}')`))
await db.exec('delete from familio_household')
await login(1)
assert.equal((await read()).length,3)
await db.exec('reset role; set role anon')
await assert.rejects(read())
console.log('Privatsphäre und Haushaltsrechte OK')
await db.close()
