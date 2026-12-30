import assert from 'node:assert/strict'
import {parseCalendar} from '../waste-worker.js'
import {consumption,distinctWaste} from '../collections.js'
const data=parseCalendar(`BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:test
DTSTART;VALUE=DATE:20260601
RRULE:FREQ=WEEKLY;COUNT=4
EXDATE;VALUE=DATE:20260608
SUMMARY:Gelbe Tonne
END:VEVENT
BEGIN:VEVENT
UID:test
RECURRENCE-ID;VALUE=DATE:20260615
DTSTART;VALUE=DATE:20260616
SUMMARY:Gelbe Tonne
END:VEVENT
BEGIN:VEVENT
UID:two
DTSTART:20260601T223000Z
SUMMARY:Altpapier
END:VEVENT
BEGIN:VEVENT
UID:three
STATUS:CANCELLED
DTSTART;VALUE=DATE:20260603
SUMMARY:Restmüll
END:VEVENT
END:VCALENDAR`,'2026-01-01','2026-06-20')
assert.deepEqual(data.map(x=>x.tag),['2026-06-01','2026-06-02','2026-06-16'])
assert.equal(data[1].code,'paper')
assert.equal(distinctWaste(data.slice(0,1),data.concat(data)).length,2)
assert.throws(()=>parseCalendar('Ungültig','2026','2027'))
const points=[10,20,5].map((reading,i)=>({kind:'meter',title:'Haus',code:'power',tag:'2026-01-0'+(i+1),reading,price:0.31}))
const values=consumption(points)
assert.equal(values[0].cost,null)
assert.equal(values[1].cost,3.1)
assert.equal(values[2].used,null)
console.log('ICS-Ausnahmen, Doppeltermine und Zählerwechsel OK')
