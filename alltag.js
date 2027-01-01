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
