export const keyFor=value=>value.trim().toLowerCase().replace(/\s+/g,' ')

export function thresholds(list,spent){
 return list.filter(r=>r.art==='Budget'&&r.cent>0).flatMap(r=>{
  const value=spent.get(r.kategorie.trim().toLowerCase())||0
  const level=value>=r.cent?100:value*5>=r.cent*4?80:0
  return level?[{row:r,level,value}]:[]
 })
}

export function receipts(rows){
 return rows.filter(r=>r.gemeinsam===true&&(r.bon_artikel||r.mit_foto))
  .sort((a,b)=>b.tag.localeCompare(a.tag))
}

export function prices(bons){
 const groups=new Map()
 for(const row of bons){
  if(row.art!=='Ausgabe'||row.intervall)continue
  for(const item of row.bon_artikel||[]){
   if(item.cent<=0)continue
   const fuel=item.fuel?.price>0
   const name=fuel?item.name.split(' · ')[0]:item.name
   const key=(fuel?'L:':'P:')+keyFor(name)
   if(!groups.has(key))groups.set(key,{name,fuel,offers:[]})
   groups.get(key).offers.push({row,price:fuel?item.fuel.price:item.cent})
  }
 }
 return [...groups.values()].filter(g=>new Set(g.offers.map(o=>o.row.id)).size>1)
}

// Teilfüllungen nach dem ersten Volltanken zählen bis zur nächsten Vollfüllung.
export function logbook(bons){
 const vehicles=new Map(),entries=[]
 for(const row of bons){
  if(row.art!=='Ausgabe'||row.intervall)continue
  for(const item of row.bon_artikel||[]){
   const f=item.fuel
   if(f?.liters>0)entries.push({row,item,...f})
  }
 }
 entries.sort((a,b)=>a.row.tag.localeCompare(b.row.tag)||(a.km||0)-(b.km||0))
 for(const e of entries){
  const key=keyFor(e.vehicle||'')
  const state=vehicles.get(key)||{liters:0}
  vehicles.set(key,state)
  if(e.km!=null&&state.last!=null&&e.km<=state.last){
   e.invalid=true
   state.start=null
  }
  if(e.km!=null)state.last=e.km
  state.liters+=e.liters
  if(e.full===false)continue
  if(e.full&&state.start!=null&&e.km>state.start)e.rate=100*state.liters/(e.km-state.start)
  state.start=e.full&&!e.invalid?e.km:null
  state.liters=0
 }
 return entries.reverse()
}

// Pro Händler zählt der jüngste Einkauf. Bei gleichem Datum den
// niedrigeren Positionspreis zeigen. Preiseinheiten bleiben getrennt.
export function latestByStore(offers){
 const stores=new Map()
 for(const offer of offers){
  const key=keyFor(offer.row.titel||'')
  if(!key||offer.row.gemeinsam!==true)continue
  const old=stores.get(key)
  if(!old||offer.row.tag>old.row.tag||offer.row.tag===old.row.tag&&offer.price<old.price)stores.set(key,offer)
 }
 return [...stores.values()].sort((a,b)=>a.price-b.price)
}
