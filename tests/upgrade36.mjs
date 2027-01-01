import assert from 'node:assert/strict'
import {calendarDays,droppedTables} from '../alltag.js'
import {latestByStore} from '../insights.js'
const shift=(day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10)
const events=[{tag:'2023-12-25',bis:'2024-01-03'},{tag:'2024-01-05'},{tag:'2024-01-06',bis:'2024-01-10'},{tag:'2024-01-08'}]
const days=calendarDays(events,'2024-01-01',7,shift)
assert.deepEqual([...days.values()].map(l=>l.length),[1,1,1,0,1,1,1])
const before={a:Array(10),b:Array(2),c:Array(20),d:Array(9)}
assert.deepEqual(droppedTables(before,{a:Array(5),b:[],c:Array(11),d:Array(1)}),['a','b'])
assert.deepEqual(droppedTables(null,{a:[]}),[])
const offer=(titel,tag,price,gemeinsam=true)=>({row:{titel,tag,gemeinsam},price})
assert.deepEqual(latestByStore([offer('Supermarkt','2026-03-01',90),offer(' SUPERMarkt ','2026-04-01',130),
 offer('Markt','2026-02-01',120),offer('Privat','2026-03-01',20,false)]).map(o=>o.price),[120,130])
console.log('Wochenwechsel, Sicherungsprüfung, Händlerpreise OK')
