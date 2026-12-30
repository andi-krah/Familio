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
for(let i=0;i<2;i++)await db.exec(readFileSync('supabase-1.8.sql','utf8'))
const login=(n,role='planen')=>db.exec(`set role authenticated;set app.uid='${id(n)}';set app.role='${role}'`)
const run=async(op='list',target='')=>(await db.query('select familio_manage($1,$2) x',[op,target])).rows[0].x
await login(1)
assert.ok((await run()).admin)
const invite=(await run('invite','u2@example.org')).pending[0].id
await login(3)
await assert.rejects(run('accept',invite))
assert.deepEqual((await run()).incoming,[])
await run('create')
await assert.rejects(run('remove',id(1)))
await login(2,'lesen')
assert.equal((await run()).incoming.length,1)
assert.equal((await run('accept',invite)).count,2)
await assert.rejects(run('invite','u4@example.org'))
await login(2)
await assert.rejects(run('remove',id(1)))
await assert.rejects(db.query('select * from familio_invites'))
await login(1)
await assert.rejects(run('remove',id(1)))
assert.equal((await run('remove',id(2))).count,1)
const other=(await run('invite','u4@example.org')).pending[0].id
await run('cancel',other)
await login(4)
await assert.rejects(run('accept',other))
await login(2)
await assert.rejects(run('accept',invite))
await login(1)
const expiring=(await run('invite','u4@example.org')).pending[0].id
await db.exec("reset role; update auth.users set email_confirmed_at=null where email='u4@example.org'")
await login(4)
await assert.rejects(run('accept',expiring))
await db.exec("reset role; update auth.users set email_confirmed_at=now(); update familio_invites set expires=now()-interval '1 minute'")
await login(4)
await assert.rejects(run('accept',expiring))
await db.exec('reset role;set role anon')
await assert.rejects(run())
console.log('Familienrechte OK')
await db.close()
