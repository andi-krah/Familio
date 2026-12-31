import {tr,locale,onLanguageChange} from './i18n.js?v=310'
const $=id=>document.getElementById(id)
export function setupMembers(db){
 const panel=$('familyAccess'),list=$('memberList'),status=$('memberStatus'),form=$('inviteForm')
 let busy=false,state
 const demo={joined:true,admin:true,count:1,members:[{email:'alex@example.org',self:true}],pending:[]}
 function button(parent,title,op,id='',warning=''){
  const b=document.createElement('button')
  b.type='button'
  b.textContent=tr(title)
  b.onclick=()=>{if(!warning||confirm(tr(warning)))run(op,id)}
  parent.append(b)
 }
 function display(){
  list.replaceChildren()
  form.hidden=!state.admin
  status.textContent=(db?'':tr('Demo · Änderungen verfallen beim Neuladen.')+' ')+(state.joined?
   tr('Mitglieder')+' · '+state.count:tr('Noch keiner Familie zugeordnet.'))
  function card(person){
   const el=document.createElement('article')
   el.textContent=person.email+(person.expires?' · '+tr('Gültig bis')+' '+new Date(person.expires).toLocaleDateString(locale):'')
   list.append(el)
   return el
  }
  for(const person of state.members||[]){
   const el=card(person)
   if(!person.self)button(el,'Mitglied entfernen','remove',person.id,'Zugang zu Pinnwand und Geburtstagen sowie persönliche Familienhinweise entfernen? Andere App-Rechte bleiben bestehen.')
  }
  for(const person of state.pending||[]){
   const el=card(person)
   if(db){
    const link=document.createElement('a')
    link.textContent=tr('Einladung per E-Mail teilen')
    link.href='mailto:'+encodeURIComponent(person.email)+'?subject=Familio&body='+encodeURIComponent(tr('Öffne nach der Anmeldung Einstellungen → Familienverwaltung und nimm die Einladung an.')+' '+location.origin+location.pathname)
    el.append(link)
   }
   button(el,'Einladung zurückziehen','cancel',person.id)
  }
  for(const person of state.incoming||[]){
   const el=card(person)
   button(el,'Einladung annehmen','accept',person.id,'Dieser Familie beitreten und deine E-Mail-Adresse der Familienverwaltung anzeigen?')
   button(el,'Ablehnen','decline',person.id)
  }
  if(state.create)button(list,'Familie gründen','create','','Neue Familie gründen? Du kannst nur einer Familie angehören.')
 }
 async function run(op='list',target=''){
  if(busy)return
  busy=true
  status.textContent=tr('Wird geladen …')
  try{
   if(db){
    const {data,error}=await db.rpc('familio_manage',{op,target})
    if(error)throw error
    state=data
   }else{
    if(op==='invite')demo.pending.push({email:target,id:crypto.randomUUID(),expires:Date.now()+604800000})
    if(op==='cancel')demo.pending=demo.pending.filter(p=>p.id!==target)
    state=demo
   }
   if(op==='invite')form.reset()
   if(op==='accept'||op==='create')return location.reload()
   display()
  }catch{
   list.replaceChildren()
   state=null
   form.hidden=true
   status.textContent=tr('Familienverwaltung nicht verfügbar. Freigabe, Einladung und SQL-Update 1.8 prüfen.')
  }finally{busy=false}
 }
 panel.ontoggle=()=>{if(panel.open)run()}
 $('memberRefresh').onclick=()=>run()
 form.onsubmit=e=>{e.preventDefault();run('invite',$('inviteEmail').value.trim())}
 onLanguageChange(()=>{if(state)display()})
}
