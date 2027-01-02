import {tr} from './i18n.js?v=390'
const $=id=>document.getElementById(id)
export function setupWidgets({writer}){
 const names={weekAhead:'Nächste sieben Tage',intro:'Begrüßung & Familie',week:'Wochenleiste',familyToday:'Familienhinweise',globalSearch:'Globale Suche',weatherHome:'Wetter',daysHome:'Feiertage & Schulferien',wasteHome:'Müllabfuhr',bridgeHome:'Nächster Brückentag',meterHome:'Letzte Ablesung',docsHome:'Dokumente',babyHome:'Babyplaner'}
 if(writer)names.reviewHome='Monatsrückblick'
 const shortcuts={goWeek:'Wochenübersicht',goVacation:'Urlaubsplaner',goWish:'Wunschlisten',goBoard:'Familienpinnwand',goBirth:'Geburtstage',goAlerts:'Benachrichtigungen',goRecipes:'Rezepte',goEnergy:'Energie & Wasser'}
 if(writer)Object.assign(shortcuts,{goContracts:'Verträge',newReceipt:'Beleg scannen'})
 const welcome=document.querySelector('#start .welcome')
 welcome.id='dash-intro'
 for(const id of Object.keys(names)){
  if(id==='intro')continue
  const wrapper=document.createElement('div')
  wrapper.id='dash-'+id
  if(!['week','familyToday','weekAhead'].includes(id))wrapper.className='extra31'
  wrapper.append($(id))
  if(id==='babyHome'){
   const quick=document.createElement('div')
   quick.id='babyQuick'
   wrapper.append(quick)
  }
  $('dashBlocks').append(wrapper)
 }
 $('homeExtras').remove()
 for(const [id,title] of Object.entries(shortcuts)){
  const wrapper=document.createElement('div'),b=document.createElement('button')
  wrapper.id='dash-'+id;wrapper.className='extra31 link31'
  b.append($(id).querySelector('svg').cloneNode(true),document.createTextNode(tr(title)))
  b.onclick=()=>$(id).click()
  wrapper.append(b)
  $('dashBlocks').append(wrapper)
 }
 return {names:{...names,...shortcuts},translate(){
  for(const [id,title] of Object.entries(shortcuts))$('dash-'+id).querySelector('button').lastChild.textContent=tr(title)
 }}
}
