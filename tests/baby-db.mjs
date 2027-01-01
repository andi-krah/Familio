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
const insertMonth=`insert into familio_baby_months(baby,months,photo) values('${baby}',3,'data:image/jpeg;base64,abc')`
await db.exec(insertMonth)
const readMonth=async()=> (await db.query('select * from familio_baby_months')).rows
const original=(await readMonth())[0]
await assert.rejects(db.exec(insertMonth))
const start=`insert into familio_baby_log(baby,kind,started) values('${baby}','sleep','2024-01-01 10:00Z')`
await db.exec(start)
await assert.rejects(db.exec(`update familio_baby set partner='${id(3)}'`))
await login(2)
assert.equal((await rows()).length,0)
await assert.rejects(db.exec(start.replace('10:00','12:00')))
await login(1)
await db.exec(`update familio_baby set partner='${id(2)}'`)
await login(2)
assert.equal((await readMonth())[0].photo,original.photo)
await db.exec("update familio_baby_months set note='Text'")
assert.notEqual((await readMonth())[0].revision,original.revision)
assert.equal((await readMonth())[0].photo,original.photo)
await db.exec(`update familio_baby_months set photo=null where revision='${original.revision}'`)
assert((await readMonth())[0].has_photo)
await login(2)
assert.equal((await rows()).length,1)
await assert.rejects(db.exec(start.replace('10:00','12:00')))
await db.exec("update familio_baby_log set ended='2024-01-01 11:00Z'")
await assert.rejects(db.exec(start.replace('10:00','10:30')))
await db.exec(start.replace('10:00','12:00'))
for(const n of [3,4]){
 await login(n);assert.equal((await readMonth()).length,0);await assert.rejects(db.exec(insertMonth.replace(',3,',',7,')));assert.equal((await rows()).length,0)
 await db.exec('delete from familio_baby_log')
}
await login(1)
assert.equal((await rows()).length,2)
const dose=`insert into familio_baby_log(baby,kind,started,payload) values('${baby}','medicine','2024-01-03 10:00Z','{"reviewed":0}')`
await db.exec(dose)
await assert.rejects(db.exec(dose.replace('10:00','11:00')))
await db.exec(dose.replace('10:00','11:00').replace('":0','":1'))
const photo='data:image/jpeg;base64,abc'
await db.exec(`update familio_baby set avatar='${photo}'`)
const getProfile=async()=> (await db.query('select * from familio_baby')).rows[0]
const getPhotos=async()=> (await db.query('select * from familio_baby_photos')).rows
const revision=(await getProfile()).revision
const extra=`insert into familio_baby_photos(baby,months,photo) values('${baby}',3,'${photo}')`
await login(2)
await db.exec(extra)
assert.notEqual((await getProfile()).revision,revision)
await db.exec('update familio_baby set avatar=null')
assert.equal((await getProfile()).avatar,photo)
const attach=kind=>db.exec(`insert into familio_baby_photos(baby,log_id,photo) select baby,id,'${photo}' from familio_baby_log where kind='${kind}'`)
await assert.rejects(attach('sleep'))
await db.exec(`insert into familio_baby_log(baby,kind,started,photo) values('${baby}','moment','2024-01-03 10:00Z','${photo}')`)
assert((await rows()).some(r=>r.has_photo))
await attach('moment')
assert.equal((await getPhotos()).length,2)
await db.exec("delete from familio_baby_log where kind='moment'")
assert.equal((await getPhotos()).length,1)
for(const n of [3,4]){
 await login(n)
 assert.equal((await getPhotos()).length,0)
 await assert.rejects(db.exec(extra))
 await db.exec('delete from familio_baby_photos')
}
await login(1)
assert.equal((await getPhotos()).length,1)
await db.exec('update familio_baby set partner=null')
await login(2)
assert.equal((await rows()).length,0)
console.log('Elternrechte, Widerruf, Timer und Überlappungen OK')

assert.equal((await readMonth()).length,0)

assert.equal((await getPhotos()).length,0)
await assert.rejects(db.exec(extra))
console.log('Fotorechte und Profilbild OK')
