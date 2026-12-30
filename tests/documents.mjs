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
await db.exec(`insert into familio_members values('${id(2)}','${id(7)}'),('${id(3)}','${id(8)}')`)
const login=(n,role='planen')=>db.exec(`set role authenticated;set app.uid='${id(n)}';set app.role='${role}'`)
for(let n=0;n<2;n++)await db.exec(readFileSync('supabase-2.1.sql','utf8'))
const list=async()=> (await db.query('select * from familio_documents')).rows
const insert=family=>db.exec(`insert into familio_documents(title,category,mime,bytes,payload,family_id)
 values('Test','invoice','application/pdf',5,'JVBERi0=',${family?"'"+id(family)+"'":'null'})`)
await login(1)
await insert(null)
await insert(7)
assert.equal((await list()).length,2)
await assert.rejects(insert(8))
await login(2,'lesen')
assert.equal((await list()).length,1)
await assert.rejects(insert(7))
await insert(null)
await login(2)
await db.exec('delete from familio_documents')
assert.equal((await list()).length,1)
await assert.rejects(db.exec("update familio_documents set family_id=null"))
await login(3)
assert.equal((await list()).length,0)
await assert.rejects(insert(7))
await login(1)
await db.exec('delete from familio_documents')
assert.equal((await list()).length,0)
await db.exec('reset role; set role anon')
await assert.rejects(list())
console.log('Dokumentrechte OK')
await db.close()
