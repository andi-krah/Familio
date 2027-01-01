import ICAL from './lib/ical-2.2.1.js'
import {binType} from './collections.js?v=342'

export function parseCalendar(text,from,to){
 const calendar=new ICAL.Component(ICAL.parse(text.trim()))
 if(calendar.name!=='vcalendar')throw Error()
 const events=calendar.getAllSubcomponents('vevent')
 const overrides=events.filter(c=>c.hasProperty('recurrence-id')).map(c=>new ICAL.Event(c))
 const rows=[]
 let count=0
 const berlin=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'})
 for(const component of events){
  if(component.hasProperty('recurrence-id')||component.getFirstPropertyValue('status')==='CANCELLED')continue
  const event=new ICAL.Event(component,{exceptions:overrides.filter(o=>o.uid===component.getFirstPropertyValue('uid'))})
  if(!event.startDate)continue
  const iterator=event.iterator()
  for(let next=iterator.next();next;next=iterator.next()){
   if(++count>30000||rows.length>1500)throw Error()
   if(next.toString().slice(0,10)>to)break
   const occurrence=event.getOccurrenceDetails(next)
   if(occurrence.item.component.getFirstPropertyValue('status')==='CANCELLED')continue
   const start=occurrence.startDate
   const tag=start.isDate||start.zone===ICAL.Timezone.localTimezone?start.toString().slice(0,10):berlin.format(start.toJSDate())
   const title=(occurrence.item.summary||'').trim().slice(0,150)
   if(tag>=from&&tag<=to&&title)rows.push({kind:'waste',tag,title,code:binType(title)})
  }
 }
 return rows.sort((a,b)=>a.tag.localeCompare(b.tag))
}
if(typeof self!=='undefined')self.onmessage=({data})=>{
 try{self.postMessage(parseCalendar(...data))}catch{self.postMessage(null)}
}
