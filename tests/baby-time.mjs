import assert from 'node:assert/strict'
import {instant,sleepStats,age,schedule} from '../baby-time.js'
const plan=schedule('2024-01-01')
assert.equal(plan.find(p=>p.key==='U3').from,'2024-01-22')
assert.equal(plan.find(p=>p.key==='U9').to,'2029-04-30')
assert.equal(plan.find(p=>p.key==='U2').to,'2024-01-10')
assert.deepEqual(age('2024-01-31','2024-02-29'),[1,0])
const stats=sleepStats([{kind:'sleep',started:instant('2025-03-29T22:00'),ended:instant('2025-03-30T07:00')}],'2025-03-30',Date.parse('2025-04-01'))
assert.equal(stats.total,6*3600000)
assert.equal(stats.night,5*3600000)
assert.equal(stats.until-stats.from,23*3600000)
assert.deepEqual(stats.segments,[{start:stats.from,end:stats.from+stats.total}])
assert.throws(()=>instant('2025-03-30T02:30'))
console.log('Termine und Sommerzeit OK')
import {monthlyMoments,dateOf,month} from '../baby-time.js'
const anniversaries=monthlyMoments('2023-12-31','2024-04-29')
assert.deepEqual(anniversaries.map(r=>dateOf(r.started)),['2024-01-31','2024-02-29','2024-03-31'])
assert.equal(monthlyMoments('2025-02-03','2025-03-02').length,0)
assert.equal(monthlyMoments('2025-02-03','2025-03-03')[0].months,1)
assert.equal(month('2024-02-29',12),'2025-02-28')
assert.equal(month(dateOf('2025-12-31T23:15:00Z'),12),'2027-01-01')

import {sleepReport} from '../baby-time.js'
const episode=(start,end)=>({kind:'sleep',started:instant(start),ended:end&&instant(end)})
const nights=[
 episode('2026-03-29T05:30'),
 episode('2026-03-28T22:00','2026-03-28T23:30'),
 episode('2026-03-29T03:30','2026-03-29T04:30')
]
const report=sleepReport(nights,'2026-03-28','2026-03-29',7,Date.parse(instant('2026-03-29T06:00')))
assert.equal(report.stats.length,2)
assert.equal(report.count,2)
assert.equal(report.average,2*3600000)
assert.equal(report.stats[1][1].total,90*60000)
assert.equal(sleepReport([], '2026-03-28','2026-03-29',7).average,null)
