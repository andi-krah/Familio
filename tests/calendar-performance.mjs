import {calendarDays} from '../alltag.js'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'

const shift=(day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10)
const events=Array.from({length:10000},(_,i)=>({tag:shift('2025-01-01',Math.floor(i/10))}))
const start='2026-05-01'
const days=Array.from({length:42},(_,i)=>shift(start,i))
const filter=()=>days.map(d=>events.filter(e=>e.tag<=d&&d<=(e.bis||e.tag)))
const grouped=()=>[...calendarDays(events,start,42,shift).values()]
assert.deepEqual(grouped(),filter())
function median(fn){
 const samples=Array.from({length:21},()=>{
  const t=performance.now()
  fn()
  return performance.now()-t
 })
 return samples.sort((a,b)=>a-b)[10].toFixed(2)
}
console.log('10.000 Termine, 42 Tage, Median in ms',median(filter),median(grouped))
