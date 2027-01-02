import {tr,locale,onLanguageChange} from './i18n.js?v=381'
const $=id=>document.getElementById(id)
const node=(tag,text,cls='')=>{
 const el=document.createElement(tag)
 el.textContent=text
 el.className=cls
 return el
}
const action=(text,fn)=>{
 const b=node('button',text)
 b.type='button'
 b.onclick=fn
 return b
}
export function anniversary(born,year){
 const md=born.slice(5)
 const leap=year%4===0&&(year%100!==0||year%400===0)
 return year+'-'+(md==='02-29'&&!leap?'02-28':md)
}
export function nextBirthday(born,day){
 const year=Number(day.slice(0,4))
 const date=anniversary(born,year)
 return date>=day?date:anniversary(born,year+1)
}
export function setupFamily({navigate,backPage,db,uid,writer,today,shift,render,getEvents,getTasks,openContracts,getWaste,getBudgets,getDeadlines}){
 const demo=!db
 let rows=[],ready=demo,editing=null,kind='note',ticket=0,busy=false
 let prefs={lead:1,board:true,agenda:true,seen:null}
 const dialog=$('familyEditor')
 const hub=$('familyHub')
 const sections={board:'Familienpinnwand',birthday:'Geburtstage',alert:'Benachrichtigungen'}
 let panel='board',counts={}
 function updateHub(){
  for(const [key,label] of Object.entries(sections)){
   const button=$(key+'Shortcut')
   const count=counts[key]||0
   const text=tr(label)+(count?' · '+count:'')
   button.setAttribute('aria-label',text)
   button.title=tr(label)
   button.classList.toggle('hasNotice',count>0)
   $(key+'Panel').hidden=panel!==key
   if(panel===key)$('hubTitle').textContent=tr(label)
  }
  $('markBoard').hidden=panel==='birthday'||!counts.board
 }
 function openHub(key){
  panel=key
  updateHub()
  navigate('familyHub',{board:'goBoard',birthday:'goBirth',alert:'goAlerts'}[key])
  hub.scrollTop=0
 }
 for(const key of Object.keys(sections))$(key+'Shortcut').onclick=()=>openHub(key)
 $('alertOptions').onclick=()=>{
  backPage()
  $('settings').click()
  $('alertSettings').open=true
  $('alertSettings').scrollIntoView({block:'start'})
 }
 function todayRow(key,text){
  const button=action('',()=>openHub(key))
  button.className='todayRow '+key
  const icon=$(key+'Shortcut').querySelector('svg').cloneNode(true)
  button.append(icon,node('span',text),node('span','›','arrow'))
  return button
 }
 const date=d=>new Date(d).toLocaleDateString(locale,{dateStyle:'medium',timeZone:'UTC'})
 const checked=res=>{if(res.error)throw res.error;return res.data}
 const table=()=>db.from('familio_posts')
 const prefTable=()=>db.from('familio_alerts')
 const error=()=>tr('Familienbereich nicht verfügbar. Verbindung und Einrichtung für Version 1.6 prüfen.')
 const birthdays=()=>rows.filter(r=>r.kind==='birthday')
 const title=(r,day)=>'🎂 '+r.body+' · '+tr('Alter beim Geburtstag: {n}').replace('{n}',Number(day.slice(0,4))-Number(r.born.slice(0,4)))
 const occurrences=day=>birthdays().filter(r=>r.born<=day&&anniversary(r.born,Number(day.slice(0,4)))===day)
 function edit(type,row=null){
  kind=type;editing=row
  const birthday=kind==='birthday'
  $('familyHeading').textContent=tr(birthday?'Geburtstag':'Pinnwandeintrag')
  $('birthFields').hidden=!birthday
  $('postFields').hidden=birthday
  $('birthName').required=$('birthDate').required=birthday
  $('postBody').required=!birthday
  $('birthDate').max=today()
  $('birthDate').value=row?.born||''
  $('birthName').value=birthday?row?.body||'':''
  $('postBody').value=birthday?'':row?.body||''
  $('postPinned').checked=!!row?.pinned
  $('familyDelete').hidden=!row
  $('familyError').textContent=''
  dialog.showModal()
 }
 async function save(remove){
  if(!writer||!ready||busy)return
  const birthday=kind==='birthday'
  const body=$(birthday?'birthName':'postBody').value.trim()
  if(remove&&!confirm(tr('Diesen Eintrag für die Familie löschen?')))return
  if(!remove&&!body){$('familyError').textContent=tr('Bitte Text eingeben.');return}
  const data={kind,body,born:birthday?$('birthDate').value:null,pinned:!birthday&&$('postPinned').checked}
  busy=true
  $('familySave').disabled=$('familyDelete').disabled=true
  try{
   if(demo){
    if(remove)rows=rows.filter(r=>r!==editing)
    else if(editing)Object.assign(editing,data)
    else rows.unshift({...data,id:crypto.randomUUID(),created:new Date().toISOString()})
   }else{
    const query=editing?(remove?table().delete():table().update(data)).eq('id',editing.id).eq('revision',editing.revision):table().insert(data)
    checked(await query.select('id').single())
   }
   dialog.close()
   await load()
  }catch(e){$('familyError').textContent=e.code==='PGRST116'?tr('Eintrag geändert. Bitte neu öffnen.'):error()}
  finally{busy=false;controls();$('familySave').disabled=$('familyDelete').disabled=false}
 }
 $('familyForm').onsubmit=e=>{e.preventDefault();save(false)}
 $('familyDelete').onclick=()=>save(true)
 $('addBirthday').onclick=()=>edit('birthday')
 $('addPost').onclick=()=>edit('note')
 function card(row,heading,detail){
  const box=node('article','','familyCard')
  box.append(node('b',heading),node('p',detail))
  if(writer&&ready)box.append(action(tr('Bearbeiten'),()=>edit(row.kind,row)))
  return box
 }
 function draw(){
  const now=today()
  const dates=birthdays().map(r=>[r,nextBirthday(r.born,now)]).sort((a,b)=>a[1].localeCompare(b[1]))
  const posts=rows.filter(r=>r.kind==='note').sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.created.localeCompare(a.created))
  $('familyStatus').textContent=ready?'':error()
  $('addBirthday').hidden=$('addPost').hidden=!writer||!ready
  $('familyPrefs').disabled=!ready||busy
  $('birthdays').replaceChildren(...dates.map(([r,d])=>card(r,title(r,d),date(d))))
  $('boardPosts').replaceChildren(...posts.map(r=>card(r,(r.pinned?'📌 ':'')+new Date(r.created).toLocaleString(locale,{dateStyle:'medium',timeStyle:'short'}),r.body)))
  if(!dates.length&&ready)$('birthdays').textContent=tr('Noch keine Geburtstage.')
  if(!posts.length&&ready)$('boardPosts').textContent=tr('Die Pinnwand ist noch leer.')
  drawAlerts()
 }
 function drawAlerts(){
  const now=today(),alerts=[]
  if(prefs.lead>=0)for(const r of birthdays()){
   const d=nextBirthday(r.born,now)
   if(d<=shift(now,prefs.lead))alerts.push(title(r,d)+' · '+date(d))
  }
  const unread=rows.filter(r=>r.kind==='note'&&(!prefs.seen||r.created>prefs.seen))
  if(prefs.board&&unread.length)alerts.push(tr('Neue Pinnwandeinträge: {n}').replace('{n}',unread.length))
  if(prefs.agenda){
   const count=getEvents().filter(e=>e.tag<=now&&(e.bis||e.tag)>=now).length
   const tasks=getTasks().filter(t=>!t.erledigt&&t.tag&&t.tag<=now).length
   if(count)alerts.push(tr('Termine heute: {n}').replace('{n}',count))
   if(tasks)alerts.push(tr('Fällige Aufgaben: {n}').replace('{n}',tasks))
  }
  alerts.push(...getWaste())
  const budgets=writer?getBudgets():[]
  const firstBudget=alerts.length
  alerts.push(...budgets)
  const deadlines=getDeadlines()
  if(deadlines)alerts.push(tr('Kündigungsfristen in den nächsten 30 Tagen: {n}').replace('{n}',deadlines))
  counts={board:prefs.board?unread.length:0,birthday:prefs.lead<0?0:birthdays().filter(r=>nextBirthday(r.born,now)<=shift(now,prefs.lead)).length,alert:alerts.length}
  updateHub()
  const todayRows=[]
  if(prefs.lead>=0)for(const r of occurrences(now)){
   const age=Number(now.slice(0,4))-Number(r.born.slice(0,4))
   const text=tr(age?'{name} wird heute {n}!':'Heute hat {name} Geburtstag!').replace('{n}',age).replace('{name}',()=>r.body)
   todayRows.push(todayRow('birthday',text))
  }
  if(counts.board)todayRows.push(todayRow('board',counts.board===1?tr('Neue Familiennachricht'):tr('Neue Pinnwandeinträge: {n}').replace('{n}',counts.board)))
  $('familyToday').replaceChildren(...todayRows)
  $('alertList').replaceChildren(...alerts.map(a=>node('li',a)))
  if(budgets.length){
   const button=action(tr('Finanzanalysen'),async()=>{
    await $('moneyLink').onclick()
    $('analysisPanel').open=true
    $('budgetAlerts').scrollIntoView({block:'center'})
   })
   $('alertList').children[firstBudget+budgets.length-1].append(document.createElement('br'),button)
  }
  if(deadlines){
   const button=action(tr('Verträge & Abos'),()=>{openContracts()})
   $('alertList').lastElementChild.append(document.createElement('br'),button)
  }
  if(!alerts.length)$('alertList').append(node('li',tr('Keine aktuellen Hinweise.')))
 }
 async function preferences(changes){
  if(busy||!ready)return
  busy=true
  $('familyPrefs').disabled=true
  try{
   const next={...prefs,...changes}
   if(!demo)checked(await prefTable().upsert({user_id:uid,...next}))
   prefs=next
   $('prefStatus').textContent=tr('Gespeichert.')
  }catch{$('prefStatus').textContent=tr('Einstellung konnte nicht gespeichert werden.');$('familyStatus').textContent=error()}
  finally{busy=false;controls();drawAlerts()}
 }
 function controls(){
  $('familyPrefs').disabled=!ready||busy
  $('birthdayLead').value=String(prefs.lead)
  $('boardNotice').checked=prefs.board
  $('agendaNotice').checked=prefs.agenda
 }
 $('birthdayLead').onchange=e=>preferences({lead:Number(e.target.value)})
 $('boardNotice').onchange=e=>preferences({board:e.target.checked})
 $('agendaNotice').onchange=e=>preferences({agenda:e.target.checked})
 $('markBoard').onclick=()=>preferences({seen:rows.filter(r=>r.kind==='note').map(r=>r.created).sort().at(-1)})
 async function load(){
  const seq=++ticket
  try{
   if(!demo){
    if(!checked(await db.rpc('familio_group_id')))throw Error()
    const data=[]
    for(let i=0;;i+=250){
     const page=checked(await table().select('*').order('id').range(i,i+249))
     data.push(...page)
     if(page.length<250)break
    }
    const p=checked(await prefTable().select('lead,board,agenda,seen').eq('user_id',uid).maybeSingle())
    if(seq!==ticket)return
    rows=data
    if(p&&!busy)prefs=p
   }
   ready=true
  }catch{if(seq!==ticket)return;ready=false;rows=[]}
  controls();draw();render()
 }
 let subscription=null,enabled=false
 function deviceLabel(){
  $('extraToggle').textContent=tr(enabled?'Zusatzversand ausschalten':'Zusatzversand einschalten')
 }
 async function forget(sub){
  try{await db.rpc('familio_device',{daten:sub.toJSON(),aktiv:false})}catch{}
 }
 async function device(sub){
  subscription=sub
  $('extraPush').hidden=demo
  $('extraToggle').disabled=true
  enabled=false
  deviceLabel()
  $('extraStatus').textContent=''
  if(!sub)return
  try{
   const active=checked(await db.rpc('familio_device',{daten:sub.toJSON(),aktiv:null}))
   if(subscription!==sub)return
   enabled=active
   deviceLabel()
   $('extraToggle').disabled=false
  }catch{$('extraStatus').textContent=error()}
 }
 $('extraToggle').onclick=async()=>{
  if(!subscription)return
  $('extraToggle').disabled=true
  try{
   const next=checked(await db.rpc('familio_device',{daten:subscription.toJSON(),aktiv:!enabled}))
   if(next===enabled)throw Error()
   enabled=next
   deviceLabel()
   $('extraStatus').textContent=tr('Gespeichert.')
  }catch{$('extraStatus').textContent=error()}
  finally{$('extraToggle').disabled=false}
 }
 onLanguageChange(()=>{$('prefStatus').textContent='';deviceLabel();draw()})
 if(!demo){
  setInterval(()=>{if(!document.hidden)load()},60000)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()})
 }
 $('familyReload').onclick=load
 const searchRows=()=>rows.map(r=>({title:r.body,detail:tr(r.kind==='note'?'Familienpinnwand':'Geburtstage'),go:()=>openHub(r.kind==='note'?'board':'birthday')}))
 return {device,forget,load,drawAlerts,occurrences,searchRows,dayCards:day=>occurrences(day).map(r=>card(r,title(r,day),date(day)))}
}
