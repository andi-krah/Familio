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
for(let i=0;i<2;i++)await db.exec(readFileSync('supabase-1.6.sql','utf8'))
for(const i of [1,2,3])await db.exec(`insert into auth.users values('${id(i)}');insert into familio_members values('${id(i)}','${id(i===3?5:4)}')`)
const login=(i,role)=>db.exec(`set role authenticated;set app.uid='${id(i)}';set app.role='${role}'`)
const read=async s=>(await db.query(s)).rows
await login(1,'planen')
await db.exec(`insert into familio_alerts(user_id) values('${id(1)}');select familio_device('{"endpoint":"test","keys":{"auth":"x","p256dh":"y"}}',true)`)
await db.exec("insert into familio_posts(kind,body) values('note','Test')")
await db.exec("update familio_posts set body='Neu',kind='note'")
await assert.rejects(read('select * from familio_due()'))
await login(2,'lesen')
assert.equal((await read('select * from familio_posts')).length,1)
assert.equal((await read('select * from familio_alerts')).length,0)
await assert.rejects(read("insert into familio_posts(kind,body) values('note','X')"))
assert.equal((await read("delete from familio_posts returning id")).length,0)
await login(3,'planen')
assert.equal((await read('select * from familio_posts')).length,0)
await db.exec('set role service_role')
assert.ok((await read('select * from familio_due()'))[0].board)
await db.exec("update familio_devices set last_board=now() where endpoint='test'")
assert.equal((await read('select * from familio_due()')).length,0)
await login(1,'planen')
await db.exec("insert into familio_posts(kind,body,born) values('birthday','Anna','2000-02-29')")
await assert.rejects(read("insert into familio_posts(kind,body,born) values('birthday','Test',current_date+2)"))
await db.exec("update familio_alerts set board=false; insert into familio_posts(kind,body) values('note','Noch eine Notiz')")
await db.exec('set role service_role')
assert.ok((await read('select * from familio_due()')).every(row=>row.board===null))
await db.exec('set role anon')
await assert.rejects(read('select * from familio_posts'))
await assert.rejects(read('select * from familio_devices'))
await db.close()
console.log('SQL OK')
