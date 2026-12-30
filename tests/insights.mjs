import assert from 'node:assert/strict'
import {logbook,receipts,prices,thresholds} from '../insights.js'
const rows=[0,1,2,3,4].map(n=>({id:n,art:'Ausgabe',gemeinsam:n!==4,tag:'2026-03-0'+(n+1),
 bon_artikel:[{name:'Super E10 · 20 Liter',cent:3400,fuel:{vehicle:n===1?'B':'A',full:n!==2,liters:20,km:100+n*200,price:1.7}}]}))
const bons=receipts(rows)
assert.equal(bons.length,4)
assert.equal(logbook(bons)[0].rate,100*40/600)
assert.equal(prices(bons)[0].offers.length,4)
rows[3].bon_artikel[0].fuel.km=10
assert.ok(logbook(bons)[0].invalid)
for(const [spent,expected] of [[7999,0],[8000,80],[9999,80],[10000,100],[12000,100]]){
 const alert=thresholds([{art:'Budget',cent:10000,kategorie:'Auto'}],new Map([['auto',spent]]))
 assert.equal(alert[0]?.level||0,expected)
}
console.log('Tankbuch, Preisvergleich, Budgets und private Belege OK')
