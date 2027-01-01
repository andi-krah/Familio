import assert from 'node:assert/strict'
import {searchMatches,coincides} from '../alltag.js'
import {previousPeriod,periods} from '../reports.js'
import {parseReceipt} from '../receipt.js'
for(const [q,target] of [['Finazen','Finanzen'],['Каледар','Календар'],['Milhcprodukte','Milchprodukte']]){
 assert.deepEqual(searchMatches(['Auto',target],q,x=>x),[target])
}
assert.deepEqual(searchMatches(['Milch','Milchreis','Milich'],'milch',x=>x),['Milch','Milchreis'])
const a={tag:'2027-01-03',person:'1',zeit:'09:30:00'}
assert(coincides(a,{...a,zeit:'09:30'}))
assert(!coincides(a,{...a,person:'2'}))
assert(!coincides(a,{...a,zeit:'10:00'}))
assert(coincides(a,{tag:'2027-01-02',bis:'2027-01-03',ganztags:true}))
assert.deepEqual(previousPeriod(periods('2027-02','3')),['2026-09','2026-10','2026-11'])
assert.deepEqual(previousPeriod(periods('2027-01','year')),periods('2026-01','year'))
assert.deepEqual(previousPeriod(periods('2000-02','3')),[])
for(const label of ['S U M M E','G E S A M T Brutto']){
 const r=parseReceipt(['REWE','Brot 2,35',label+' 2,35 EUR'])
 assert.equal(r.amount,'2,35')
 assert.equal(r.items.length,1)
}
console.log('Suche, Konflikte, Vergleich und Bonerkennung OK')
