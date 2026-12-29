// Der aktive Verweis gilt nur für diese Installation. Alte Tabs dürfen ihn nicht überschreiben.
const active='familio-offline-owner:'+new URL('.',import.meta.url).pathname
function read(key){
 try{
  const rows=JSON.parse(localStorage.getItem(key))
  return Array.isArray(rows)?rows:[]
 }catch{return []}
}
export function current(){
 try{return localStorage.getItem(active)}catch{return null}
}
export function activate(uid,writer){
 if(!uid)return null
 const owner=active+':'+uid
 try{
  localStorage.setItem(owner+':write',writer?'1':'0')
  localStorage.setItem(active,owner)
  return owner
 }catch{return null}
}
export function disconnect(owner){
 if(!owner||current()!==owner)return
 try{
  localStorage.removeItem(active)
  localStorage.removeItem(owner+':list')
  localStorage.removeItem(owner+':write')
 }catch{}
}
export function snapshot(owner){
 if(!owner||owner!==current())return {items:[],ticks:[],writer:false}
 return {items:read(owner+':list'),ticks:read(owner+':ticks'),writer:localStorage.getItem(owner+':write')==='1'}
}
export function toggle(owner,id,checked){
 const state=snapshot(owner)
 if(!state.writer)return false
 const ticks=new Set(state.ticks)
 if(checked)ticks.add(id)
 else ticks.delete(id)
 try{localStorage.setItem(owner+':ticks',JSON.stringify([...ticks]));return true}
 catch{return false}
}
export async function sync(owner,list,write){
 if(!owner||owner!==current())return
 const {writer,ticks}=snapshot(owner)
 if(writer&&ticks.length){
  const valid=new Set(list.map(x=>x.id))
  const ids=ticks.filter(id=>valid.has(id))
  for(let i=0;i<ids.length;i+=75){
   if(current()!==owner)return
   await write(ids.slice(i,i+75))
  }
  if(current()!==owner)return
  const done=new Set(ticks)
  for(const x of list)if(done.has(x.id))x.erledigt=true
  localStorage.setItem(owner+':ticks',JSON.stringify(read(owner+':ticks').filter(id=>!done.has(id))))
 }
 const data=JSON.stringify(list.filter(x=>!x.erledigt).map(({id,produkt,menge})=>({id,produkt,menge})))
 if(localStorage.getItem(owner+':list')!==data)localStorage.setItem(owner+':list',data)
}
export function watch(owner,fn){
 addEventListener('storage',event=>{
  if(event.key===active||event.key===owner+':write'||event.key===owner+':ticks'||event.key===owner+':list'||event.key===null)fn()
 })
}
