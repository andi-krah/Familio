import {bridges,monthlyUsage} from '../review.js'
import assert from 'node:assert/strict'
const h=d=>({startDate:d,endDate:d})
const list=bridges(['2026-01-01','2026-05-14','2026-12-25','2027-01-01'].map(h),2026)
assert.deepEqual(list.map(r=>r.start),['2026-01-02','2026-05-15'])
assert.equal(list[1].to,'2026-05-17')
assert.equal(bridges([h('2024-01-02')],2024)[0].from,'2023-12-30')
assert.deepEqual(bridges([h('2026-05-14'),h('2026-05-15')],2026),[])
assert.deepEqual(bridges([],2026),[])
const meter=(tag,reading)=>({kind:'meter',title:'Haus',code:'power',tag,reading})
const rows=[meter('2024-01-31',100),meter('2024-02-29',129),meter('2024-04-30',190)]
const usage=m=>monthlyUsage(rows,'2024-'+m,'2024-05-01')[0]
assert.equal(usage('02').days,29)
assert.equal(usage('02').value,29)
assert.equal(usage('02').estimate,false)
assert.equal(usage('03').value,31)
assert.equal(usage('04').value,30)
assert.equal(usage('04').estimate,true)
assert.equal(monthlyUsage(rows,'2024-03','2024-03-16').length,0)
console.log('Brückentage, Jahreswechsel und Monatswerte OK')
