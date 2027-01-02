const day=86400000
const berlin=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export const local=d=>berlin.format(new Date(d)).replace(' ','T')
export const dateOf=d=>local(d).slice(0,10)
export const shift=(d,n)=>new Date(Date.parse(d)+n*day).toISOString().slice(0,10)
export function instant(s){
 const utc=Date.parse(s+'Z')
 let t=utc
 for(let i=0;i<2;i++)t+=utc-Date.parse(local(t)+'Z')
 if(local(t)!==s)throw Error('time')
 return new Date(t).toISOString()
}
export function month(d,n){
 const a=new Date(d)
 const last=new Date(Date.UTC(a.getUTCFullYear(),a.getUTCMonth()+n+1,0))
 last.setUTCDate(Math.min(a.getUTCDate(),last.getUTCDate()))
 return last.toISOString().slice(0,10)
}
export function age(b,d){
 let n=(+d.slice(0,4)- +b.slice(0,4))*12+Number(d.slice(5,7))-Number(b.slice(5,7))
 if(month(b,n)>d)n--
 return [n,(Date.parse(d)-Date.parse(month(b,n)))/day]
}
export function schedule(b){
 const checks=[['U1',0,0],['U2',2,9],['U3',21,34]].map(([key,a,z])=>({key,from:shift(b,a),to:shift(b,z)}))
 for(const [key,a,z] of [['U4',3,4],['U5',6,7],['U6',10,12],['U7',21,24],['U7a',34,36],['U8',46,48],['U9',60,64]])
  checks.push({key,from:month(b,a-1),to:shift(month(b,z),-1)})
 const vaccines=[['rota',shift(b,42)],['combo1',month(b,2)],['combo2',month(b,4)],['combo3',month(b,11)],['men',month(b,12)],['mmr',month(b,15)]]
 return [...checks,...vaccines.map(([key,from])=>({key,from,vaccine:true,to:shift(month(from,1),-1)}))].sort((a,b)=>a.from.localeCompare(b.from))
}
// Zeitanteile an Berliner Tagesgrenzen, auch bei Sommerzeitwechsel.
export function sleepStats(rows,d,now=Date.now()){
 const from=Date.parse(instant(d+'T00:00')),to=Math.min(now,Date.parse(instant(shift(d,1)+'T00:00')))
 return dailySleep(sortedSleep(rows),from,to,d,now)
}
function sortedSleep(rows){
 return rows.filter(x=>x.kind==='sleep').map(r=>[Date.parse(r.started),r.ended?Date.parse(r.ended):null]).sort((a,b)=>a[0]-b[0])
}
function dailySleep(intervals,from,to,d,now){
 let total=0,night=0
 const wake=[],segments=[]
 let prev
 for(const [a,endTime] of intervals){
  if(a>=to)break
  const b=endTime??now
  if(prev&&a>=from&&a<to&&a>prev)wake.push(a-prev)
  prev=b
  const start=Math.max(a,from),end=Math.min(b,to)
  if(end<=start)continue
  segments.push({start,end})
  total+=end-start
  night+=Math.max(0,Math.min(end,Date.parse(instant(d+'T06:00')))-start)+Math.max(0,end-Math.max(start,Date.parse(instant(d+'T20:00'))))
 }
 return {total,night,wake,segments,from,until:Date.parse(instant(shift(d,1)+'T00:00'))}
}

// Jede abgeschlossene Wachphase zählt einmal, am Tag des Einschlafens.
export function sleepReport(rows,born,last,count,now=Date.now()){
 const intervals=sortedSleep(rows),stats=[]
 for(let i=count-1;i>=0;i--){
  const d=shift(last,-i)
  if(d<born)continue
  const from=Date.parse(instant(d+'T00:00')),to=Math.min(now,Date.parse(instant(shift(d,1)+'T00:00')))
  stats.push([d,dailySleep(intervals,from,to,d,now)])
 }
 const gaps=stats.flatMap(([,r])=>r.wake)
 return {stats,count:gaps.length,average:gaps.length?gaps.reduce((a,b)=>a+b)/gaps.length:null}
}

// Jeder vollendete Lebensmonat, unabhängig von früheren App-Starts.
export function monthlyMoments(born,through){
 const result=[]
 for(let n=1;;n++){
  const d=month(born,n)
  if(d>through)break
  result.push({kind:'moment',months:n,started:instant(d+'T00:00')})
 }
 return result
}
