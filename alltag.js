import Fuse from './lib/fuse/fuse.basic.min.mjs'

// Die angezeigten Namen und ihre gespeicherten Werte bleiben unverändert.
export function searchMatches(list,term,label){
 const q=term.trim().toLowerCase()
 if(!q)return list
 const direct=list.filter(x=>label(x).toLowerCase().includes(q))
 if(direct.length||q.length<5)return direct
 const index=new Fuse(list.map(label),{threshold:0.3,ignoreLocation:true,ignoreDiacritics:true})
 return index.search(q).map(hit=>list[hit.refIndex])
}

export function coincides(a,b){
 if(a.person&&b.person&&a.person!==b.person)return false
 if(a.tag>(b.bis||b.tag)||b.tag>(a.bis||a.tag))return false
 // Für Einzeltermine ist nur der Beginn bekannt.
 return !!(a.ganztags||b.ganztags||a.bis||b.bis||a.zeit.slice(0,5)===b.zeit.slice(0,5))
}

// Termine auf den sichtbaren Zeitraum begrenzen, dann einmal je Tag zuordnen.
export function calendarDays(events,start,length,shift){
 const days=new Map(Array.from({length},(_,i)=>[shift(start,i),[]]))
 const last=shift(start,length-1)
 for(const event of events){
  if(event.tag>last)break
  const end=event.bis||event.tag
  if(end<start)continue
  for(let day=event.tag<start?start:event.tag;day<=last&&day<=end;day=shift(day,1))days.get(day).push(event)
 }
 return days
}

export function droppedTables(previous,data){
 return Object.keys(data).filter(key=>{
  const before=previous?.[key]?.length,after=data[key].length
  return before>0&&(after===0||before>=10&&after*2<=before)
 })
}
