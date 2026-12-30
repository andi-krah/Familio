export function binType(name){
 if(/bio|grün|kompost|garten/i.test(name))return 'bio'
 if(/papier|blau|pappe|\bppk\b/i.test(name))return 'paper'
 if(/gelb|wertstoff|leichtverpackung|\blvp\b/i.test(name))return 'yellow'
 if(/rest|hausmüll|grau|schwarz/i.test(name))return 'rest'
 return 'other'
}

export function consumption(rows){
 const last=new Map()
 return rows.filter(r=>r.kind==='meter').sort((a,b)=>a.tag.localeCompare(b.tag)).map(row=>{
  const key=row.code+'|'+row.title.trim().toLowerCase()
  const before=last.get(key)
  last.set(key,row)
  const used=before?Math.round((row.reading-before.reading)*1000)/1000:null
  return {row,before,used,cost:used!=null&&used>=0&&row.price!=null?used*row.price:null}
 }).reverse()
}

export const wasteKey=r=>[r.tag,r.code,r.title.trim().toLowerCase()].join('|')
export function distinctWaste(existing,incoming){
 const seen=new Set(existing.filter(r=>r.kind==='waste').map(wasteKey))
 return incoming.filter(r=>{
  if(seen.has(wasteKey(r)))return false
  seen.add(wasteKey(r))
  return true
 })
}
