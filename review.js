import {consumption} from './collections.js?v=371'
const day=86400000
const move=(d,n)=>new Date(Date.parse(d)+n*day).toISOString().slice(0,10)

// Einzelne Arbeitstage zwischen einem Feiertag und einem weiteren freien Tag.
export function bridges(publicDays,year){
 const free=new Set()
 for(const h of publicDays){
  for(let d=h.startDate;d<=h.endDate&&d<=(year+1)+'-01-08';d=move(d,1))free.add(d)
 }
 const off=d=>free.has(d)||[0,6].includes(new Date(d).getUTCDay())
 const result=[]
 for(let d=year+'-01-01';d<=year+'-12-31';d=move(d,1)){
  if(off(d)||!off(move(d,-1))||!off(move(d,1)))continue
  let start=d,end=d
  while(off(move(start,-1)))start=move(start,-1)
  while(off(move(end,1)))end=move(end,1)
  result.push({start:d,end:d,from:start,to:end,icon:'🌉',title:'Brückentag'})
 }
 return result
}

// Ablesungen gelten zum Tagesende. Nur tatsächlich abgedeckte Zeiträume zählen.
export function monthlyUsage(rows,month,through){
 const first=Date.parse(month+'-01')
 const end=Math.min(Date.parse(through)+day,Date.UTC(+month.slice(0,4),+month.slice(5),1))
 const stats=new Map()
 for(const {row,before,used} of consumption(rows)){
  if(!before||row.tag>through)continue
  const a=Date.parse(before.tag)+day,b=Date.parse(row.tag)+day
  const span=Math.min(end,b)-Math.max(first,a)
  if(span<=0||b<=a)continue
  const key=row.code+'|'+row.title.trim().toLowerCase()
  if(!stats.has(key))stats.set(key,{name:row.title,code:row.code,value:0,days:0,total:(end-first)/day,estimate:false})
  const entry=stats.get(key)
  if(used<0){entry.reset=true;continue}
  entry.value+=used*span/(b-a)
  entry.days+=span/day
  if(span!==b-a)entry.estimate=true
 }
 return Array.from(stats.values())
}
