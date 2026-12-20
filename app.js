import {createClient} from './sdk.js'
import {url,key} from './config.js'
const $=id=>document.getElementById(id)
const configured=/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)&&key.startsWith('sb_publishable_')&&!key.includes('HIER')
const db=configured?createClient(url,key,{auth:{detectSessionInUrl:false,storageKey:'familie-'+url}}):null
const fmt=(date,options)=>new Intl.DateTimeFormat('de-DE',{...options,timeZone:'UTC'}).format(date)
const iso=d=>d.toISOString().slice(0,10)
const shift=(day,n)=>iso(new Date(Date.parse(day)+n*86400000))
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date())
let selected=today(), events=[], demo=false,user,editId,writer,seq=0
function element(tag,text,cls=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=text;return e
}
let people=[],filter='',currentPerson=null,registration,publicKey
const palette=[['#7661dc','Violett'],['#0ca78e','Mint'],['#e66b59','Koralle'],['#357dd3','Blau'],['#dc9a22','Gold'],['#cc5797','Pink'],['#46904a','Grün'],['#73819a','Schiefer']]
const personFor=item=>people.find(p=>p.id===item.person)
const eventColor=item=>personFor(item)?.farbe||'#928eaa'
function circle(color){
 const dot=element('i','','point');dot.style.backgroundColor=color;return dot
}
function memberForm(person){
 currentPerson=person?.id||null
 $('members').replaceChildren()
 for(const p of people){
  const b=element('button',p.name,'chip');b.prepend(circle(p.farbe))
  b.setAttribute('aria-pressed',String(p.id===currentPerson))
  b.onclick=()=>memberForm(p);$('members').append(b)
 }
 const shade=person?.farbe||palette.find(([c])=>!people.some(p=>p.farbe===c))?.[0]||palette[0][0]
 $('first').value=person?.name||''
 $('colors').replaceChildren()
 for(const [color,name] of palette){
  const label=element('label',''),input=document.createElement('input')
  input.type='radio';input.name='farbe';input.value=color;input.required=true
  input.checked=color===shade;input.setAttribute('aria-label',name)
  label.append(input,circle(color));$('colors').append(label)
 }
 $('savePerson').textContent=person?'Änderung speichern':'Person hinzufügen'
 $('deletePerson').hidden=$('resetPerson').hidden=!person
}
$('manage').onclick=()=>{memberForm();$('family').showModal()}
$('resetPerson').onclick=()=>memberForm()
async function changePerson(remove){
 const id=currentPerson
 const value={name:$('first').value.trim(),farbe:$('member').elements.farbe.value}
 if(!remove&&!value.name)return alert('Bitte gib einen Vornamen ein.')
 if(remove&&!confirm('Profil entfernen? Zugeordnete Termine und Aufgaben bleiben für die ganze Familie erhalten.'))return
 $('savePerson').disabled=$('deletePerson').disabled=true
 try{
  if(demo){
   people=people.filter(p=>p.id!==id)
   if(!remove)people.push({...value,id:id||crypto.randomUUID()})
   else [...events,...tasks].forEach(e=>{if(e.person===id)e.person=null})
  }else{
   const table=db.from('kalenderpersonen')
   check(await (remove?table.delete().eq('id',id):id?table.update(value).eq('id',id):table.insert(value)).select().single())
  }
  await refresh();memberForm()
 }catch(e){error(e)}finally{$('savePerson').disabled=$('deletePerson').disabled=false}
}
$('member').onsubmit=e=>{e.preventDefault();changePerson(false)}
$('deletePerson').onclick=()=>changePerson(true)
async function preparePush(){
 if(!('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window))return
 registration=await navigator.serviceWorker.register('./familio-sw.js',{scope:'./'})
}
const pushMessage=text=>{$('pushStatus').textContent=text}
async function pushState(){
 $('enable').hidden=$('disable').hidden=true
 pushMessage('Verfügbarkeit wird geprüft …')
 try{
  if(!registration)await preparePush()
  if(!registration)return pushMessage('Öffne Familio auf dem iPhone über das Symbol auf dem Home-Bildschirm. Dieses Browserfenster unterstützt kein Web Push.')
  const sub=await registration.pushManager.getSubscription()
  $('disable').hidden=!sub
  if(Notification.permission==='denied')return pushMessage('Mitteilungen sind blockiert. Erlaube sie in den Geräteeinstellungen für Familio.')
  const res=await db.rpc('familio_key')
  if(res.error||!res.data)return pushMessage('Push ist im Projekt noch nicht eingerichtet. Siehe Abschnitt 2 der Update-Anleitung.')
  publicKey=res.data
  $('enable').textContent=sub?'Anmeldung erneuern & testen':'Auf diesem Gerät aktivieren'
  $('enable').hidden=false
  pushMessage((sub?'Gerät abonniert. ':'')+'Erinnerungen für Familientermine und Aufgaben, unabhängig vom Filter. Auf dem Sperrbildschirm erscheint ein allgemeiner Hinweis.')
 }catch{pushMessage('Push konnte nicht geladen werden. Öffne Familio über den Home-Bildschirm.')}
}
$('enable').onclick=async()=>{
 $('enable').disabled=true
 try{
  if(await Notification.requestPermission()!=='granted')return pushMessage('Erlaubnis für Mitteilungen fehlt.')
  const reg=await navigator.serviceWorker.ready
  const raw=publicKey.replace(/-/g,'+').replace(/_/g,'/')
  const buf=Uint8Array.from(atob(raw),c=>c.charCodeAt(0))
  const old=await reg.pushManager.getSubscription()
  const sub=old||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:buf})
  try{check(await db.rpc('familio_abo',{daten:sub.toJSON(),aktiv:true}))}
  catch(e){if(!old)await sub.unsubscribe();throw e}
  await pushState();pushMessage('Angemeldet. Eine Testmeldung sollte in ein bis zwei Minuten eintreffen.')
 }catch(e){pushMessage('Anmeldung fehlgeschlagen. '+e.message)}
 finally{$('enable').disabled=false}
}
async function deactivate(){
 const sub=await registration?.pushManager.getSubscription()
 if(!sub)return
 try{check(await db.rpc('familio_abo',{daten:sub.toJSON(),aktiv:false}))}
 finally{await sub.unsubscribe()}
}
$('disable').onclick=async()=>{try{await deactivate();await pushState();pushMessage('Erinnerungen auf diesem Gerät deaktiviert.')}catch(e){pushMessage(e.message)}}

// Startseite und Einkauf
let items=[], itemId=null, view='start', shopTicket=0, shopError='', busy=false
const categories=[
 ['Obst & Gemüse',/apfel|äpfel|banan|tomat|gurke|kartoffel|zwiebel|salat|paprika|beere|birne|karott|möhre|avocado|traube|zitrone|brokkoli/i],
 ['Kühlregal',/milch|jogh?urt|käse|butter|quark|sahne|skyr|eier|wurst|fleisch|lachs|schinken|tofu|mozzarella/i],
 ['Backwaren',/brot|brötchen|toast|kuchen|baguette|croissant/i],
 ['Getränke',/wasser|saft|säfte|limonade|cola|schorle|kaffee|tee\b/i],
 ['Baby',/windel|feuchttücher|baby|fläschchen|schnuller/i],
 ['Haushalt',/seife|zahnpasta|reiniger|waschmittel|papier|tücher|shampoo|spüli|müllbeutel|zahnbürste/i],
 ['Vorrat',/reis|nudel|pasta|mehl|honig|müsli|zucker|öl|salz|haferflocken|linsen|konserve|spaghetti/i],
 ['Sonstiges',/.*/]
]
const category=x=>x.gruppe&&x.gruppe!=='Automatisch'?x.gruppe:categories.find(([,r])=>r.test(x.produkt))[0]
for(const name of ['Automatisch',...categories.map(c=>c[0])])$('group').add(new Option(name,name))
function navigate(page){
 view=page
 for(const [id,btn] of [['start','goStart'],['home','goCal'],['tasks','goTasks'],['shop','goShop']]){
  $(id).hidden=id!==page
  if(page===id)$(btn).setAttribute('aria-current','page')
  else $(btn).removeAttribute('aria-current')
 }
 window.scrollTo(0,0)
}
function jump(d){
 filter='';show(d);navigate('home')
}
$('goStart').onclick=()=>navigate('start')
$('goCal').onclick=()=>navigate('home')
$('openCal').onclick=()=>jump(today())
$('goShop').onclick=$('openShop').onclick=()=>navigate('shop')
let tasks=[], taskMode='open', taskEdit=null, taskBusy=false, taskError='', taskSeq=0
const berlinTime=()=>new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date())
const dueKey=t=>(t.tag||'9999-12-31')+' '+(t.zeit?.slice(0,5)||'23:59')
function taskOptions(select,value){
 select.replaceChildren(new Option('Alle',''),...people.map(p=>new Option(p.name,p.id)))
 if(people.some(p=>p.id===value))select.value=value
}
function taskRow(t,d){
 const row=element('div','','lineItem taskRow'+(t.erledigt?' done':''))
 const tick=element('button',t.erledigt?'✓':'','tick')
 tick.disabled=!writer;tick.setAttribute('aria-label',t.titel+(t.erledigt?' wieder öffnen':' abhaken'))
 tick.setAttribute('aria-pressed',String(t.erledigt));tick.onclick=()=>taskWrite('toggle',t)
 const btn=element(writer?'button':'div','','taskBody'),p=personFor(t)
 const title=element('b',t.titel)
 const meta=element('span','','taskMeta')
 const date=!t.tag?'Ohne Datum':t.tag===d?'Heute':t.tag===shift(d,1)?'Morgen':fmt(new Date(t.tag),{day:'numeric',month:'short',...(d.slice(0,4)!==t.tag.slice(0,4)?{year:'numeric'}:{})})
 meta.append(circle(p?.farbe||'#958fb2'),element('span',(p?.name||'Alle')+' · '+date+(t.zeit?' · '+t.zeit.slice(0,5):'')))
 btn.append(title,meta)
 if(t.prioritaet!=='Normal')btn.append(element('span',t.prioritaet,t.prioritaet==='Hoch'?'urgent':'low'))
 if(t.vorlauf!=null&&!t.erledigt)btn.append(element('span','Erinnerung','notify'))
 if(writer)btn.onclick=()=>taskForm(t)
 row.append(tick,btn);return row
}
function drawTasks(){
 const d=today(), now=d+' '+berlinTime(), late=t=>dueKey(t)<now
 const pri={Hoch:0,Normal:1,Niedrig:2}
 const sorted=tasks.slice().sort((a,b)=>dueKey(a).localeCompare(dueKey(b))||pri[a.prioritaet]-pri[b.prioritaet]||a.titel.localeCompare(b.titel,'de'))
 const open=sorted.filter(t=>!t.erledigt)
 taskOptions($('taskFilter'),$('taskFilter').value)
 const chosen=sorted.filter(t=>!$('taskFilter').value||t.person===$('taskFilter').value)
 const pending=chosen.filter(t=>!t.erledigt)
 $('openCount').textContent=pending.length+' offen'
 $('taskSub').textContent=pending.filter(late).length+' überfällig · '+chosen.filter(t=>t.erledigt).length+' erledigt'
 $('taskState').textContent=taskError
 $('taskList').replaceChildren()
 for(const b of $('taskModes').children){
  b.classList.toggle('chosen',b.dataset.mode===taskMode)
  b.setAttribute('aria-pressed',String(b.dataset.mode===taskMode))
 }
 const groups=taskMode==='done'?[['Erledigt',chosen.filter(t=>t.erledigt).reverse()]]:
 [['Überfällig',pending.filter(t=>late(t)&&(taskMode==='open'||t.tag===d))],['Heute',pending.filter(t=>t.tag===d&&!late(t))]]
 if(taskMode==='open')groups.push(['Demnächst',pending.filter(t=>t.tag>d)],['Ohne Datum',pending.filter(t=>!t.tag)])
 for(const [name,rows] of groups)if(rows.length){
  const box=element('section','','goods'+(name==='Überfällig'?' late':''))
  box.append(element('h3',name+' · '+rows.length),...rows.map(t=>taskRow(t,d)));$('taskList').append(box)
 }
 if(!$('taskList').children.length&&!taskError)$('taskList').append(element('p',taskMode==='done'?'Noch keine erledigten Aufgaben.':'Hier ist gerade nichts zu tun.','empty'))
 $('taskHome').replaceChildren(...open.slice(0,2).map(t=>taskRow(t,d)))
 $('taskLink').textContent='Alle ansehen ('+open.length+') →'
 if(!open.length||taskError)$('taskHome').append(element('p',taskError||'Keine offenen Aufgaben.'))
 if(open.length&&late(open[0]))$('taskHome').prepend(element('strong',open.filter(late).length+' überfällig','urgent'))
}
async function loadTasks(){
 if(demo)return drawTasks()
 const ticket=++taskSeq
 try{
  const fresh=[]
  for(let i=0;;i+=500){
   const rows=check(await db.from('aufgaben').select('*').order('id').range(i,i+499))
   fresh.push(...rows);if(rows.length<500)break
  }
  if(ticket!==taskSeq)return
  tasks=fresh;taskError=''
 }catch{if(ticket!==taskSeq)return;taskError='Aufgaben nicht aktuell. Verbindung und SQL-Update 05 prüfen.'}
 drawTasks()
}
function taskFields(){
 const day=!!$('taskDate').value
 $('taskTime').disabled=!day
 if(!day){$('taskTime').value='';$('taskRepeat').value='0'}
 $('taskLead').disabled=!$('taskTime').value
 if($('taskLead').disabled)$('taskLead').value=''
 $('taskRepeat').disabled=!day||!!taskEdit
 $('taskCount').disabled=$('taskNum').hidden=$('taskRepeat').value==='0'
 $('taskHint').textContent=!day?'Datum optional. Wähle einen Tag für Uhrzeit und Wiederholung.':!$('taskTime').value?'Wähle eine Uhrzeit für eine Erinnerung.':$('taskRepeat').value!=='0'?'Jede Wiederholung wird einzeln gespeichert.':'Änderungen gelten nur für diese Aufgabe.'
}
for(const id of ['taskDate','taskTime','taskRepeat'])$(id).onchange=taskFields
function taskForm(t){
 taskEdit=t||null
 $('taskForm').reset()
 $('taskHeading').textContent=t?'Aufgabe bearbeiten':'Neue Aufgabe'
 $('taskTitle').value=t?.titel||''
 taskOptions($('taskPerson'),t?t.person:$('taskFilter').value)
 $('taskDate').value=t?t.tag||'':today()
 $('taskTime').value=t?.zeit?.slice(0,5)||''
 $('taskLead').value=t?.vorlauf??''
 $('taskPriority').value=t?.prioritaet||'Normal'
 $('taskRemove').hidden=!t;$('taskSeries').hidden=!!t
 taskFields();$('taskDialog').showModal()
}
async function taskWrite(action,t){
 if(taskBusy||!writer)return
 taskBusy=true
 try{
  if(action==='save'){
   const data={titel:$('taskTitle').value.trim(),person:$('taskPerson').value||null,tag:$('taskDate').value||null,zeit:$('taskTime').value||null,prioritaet:$('taskPriority').value,vorlauf:$('taskLead').value===''?null:Number($('taskLead').value)}
   if(!data.titel)return alert('Bitte gib einen Titel ein.')
   const step=Number($('taskRepeat').value)
   const rows=Array.from({length:step?Number($('taskCount').value):1},(_,i)=>({...data,tag:step?shift(data.tag,i*step):data.tag}))
   if(demo){
    if(t)Object.assign(t,data)
    else tasks.push(...rows.map(x=>({...x,id:crypto.randomUUID(),erledigt:false})))
   }else if(t)check(await db.from('aufgaben').update(data).eq('id',t.id).select().single())
   else check(await db.from('aufgaben').insert(rows))
   if(!t){taskMode='open';$('taskFilter').value=''}
  }else if(action==='toggle'){
   if(demo)t.erledigt=!t.erledigt
   else check(await db.from('aufgaben').update({erledigt:!t.erledigt}).eq('id',t.id).eq('erledigt',t.erledigt).select().single())
  }else{
   if(!confirm('Diese Aufgabe für alle löschen?'))return
   if(demo)tasks=tasks.filter(x=>x.id!==t.id)
   else check(await db.from('aufgaben').delete().eq('id',t.id).select().single())
  }
  if(action!=='toggle')$('taskDialog').close()
 }catch(e){alert('Änderung fehlgeschlagen. '+e.message)}
 finally{taskBusy=false;await loadTasks()}
}
$('taskForm').onsubmit=e=>{e.preventDefault();taskWrite('save',taskEdit)}
$('taskRemove').onclick=()=>taskWrite('delete',taskEdit)
$('taskAdd').onclick=()=>taskForm()
$('newTask').onclick=()=>{$('newMenu').close();$('taskFilter').value='';navigate('tasks');taskForm()}
$('taskLink').onclick=()=>{taskMode='open';$('taskFilter').value='';drawTasks();navigate('tasks')}
$('goTasks').onclick=()=>{drawTasks();navigate('tasks')}
$('taskFilter').onchange=drawTasks
for(const b of $('taskModes').children)b.onclick=()=>{taskMode=b.dataset.mode;drawTasks()}
function clearTaskCode(){$('taskCode').value='';$('taskCodeBox').hidden=true}
for(const id of ['taskGenerate','taskRevoke'])$(id).onclick=async()=>{
 if(!confirm('Ein bisheriger Aufgaben-Code wird ungültig. Fortfahren?'))return
 try{
  const code=check(await db.rpc('aufgabe_zugang',{aktivieren:id==='taskGenerate'}))
  clearTaskCode()
  if(code){$('taskCode').value=code;$('taskCodeBox').hidden=false}
  else alert('Aufgaben-Code widerrufen.')
 }catch(e){error(e)}
}
function initTasks(){
 $('taskAdd').hidden=!writer;$('taskSiri').hidden=demo||!writer
 $('taskUrl').value=url+'/rest/v1/rpc/siri_aufgabe';$('taskKey').value=key
 if(demo)tasks=['Altglas wegbringen','Sporttasche packen','Wochenmarkt besuchen','Pflanzen gießen','Bücher zurückgeben','Fotos sortieren'].map((titel,i)=>({id:String(i),titel,person:[null,'3','1','2','3',null][i],tag:i===5?null:shift(today(),[-1,0,1,1,3,0][i]),zeit:[null,null,'09:00','17:00',null,null][i],vorlauf:i===2?15:null,prioritaet:i===0?'Hoch':i===5?'Niedrig':'Normal',erledigt:false}))
}

$('goNew').onclick=()=>$('newMenu').showModal()
$('newEvent').onclick=()=>{
 $('newMenu').close()
 if(view!=='home')jump(today())
 editor()
}
$('newItem').onclick=()=>{$('newMenu').close();navigate('shop');productForm()}
$('detailsBtn').onclick=()=>productForm()
function dashboard(){
 const d=today()
 $('dayStamp').textContent=fmt(new Date(d),{weekday:'long',day:'numeric',month:'long'})+(demo?' · Demo':'')
 $('greet').textContent='Hallo, '+user.name+'!'
 $('week').replaceChildren()
 for(let n=0;n<7;n++){
  const day=shift(d,n),b=element('button','')
  const label=fmt(new Date(day),{weekday:'short'}).replace('.','')
  b.append(element('span',label),element('b',Number(day.slice(-2))))
  if(events.some(e=>e.tag===day))b.classList.add('planned')
  b.setAttribute('aria-label','Kalender öffnen · '+day)
  b.onclick=()=>jump(day);$('week').append(b)
 }
 const daily=events.filter(e=>e.tag===d)
 $('agenda').replaceChildren()
 if(!daily.length)$('agenda').append(element('p','Heute ist noch kein Termin eingetragen.','empty'))
 for(const e of daily.slice(0,3)){
  const b=element('button','','card'),info=element('div','')
  b.style.setProperty('--dot',eventColor(e))
  info.append(element('b',e.titel),element('span',[personFor(e)?.name||'Alle',e.ort||e.art].join(' · ')))
  b.append(element('strong',e.zeit.slice(0,5)),info,element('span','›'))
  b.onclick=()=>jump(d);$('agenda').append(b)
 }
 if(daily.length>3){
  const more=element('button','Weitere Termine ('+(daily.length-3)+')');more.onclick=()=>jump(d);$('agenda').append(more)
 }
 drawItems()
}
function itemRow(x){
 const r=element('div','','lineItem'+(x.erledigt?' done':''))
 const tick=element('button',x.erledigt?'✓':'','tick')
 tick.setAttribute('aria-label',x.produkt+(x.erledigt?' wieder öffnen':' abhaken'))
 tick.setAttribute('aria-pressed',String(x.erledigt))
 tick.disabled=!writer;tick.onclick=()=>saveItem('toggle',x)
 const label=element(writer?'button':'div','','itemName')
 label.append(element('span',x.produkt))
 if(x.menge)label.append(element('em',x.menge))
 if(writer){label.append(element('span','›','arrow'));label.onclick=()=>productForm(x)}
 r.append(tick,label);return r
}
function drawItems(){
 const open=items.filter(x=>!x.erledigt),done=items.filter(x=>x.erledigt)
 $('totals').textContent=shopError?'Liste nicht aktuell':open.length+' offen · '+done.length+' gekauft'
 $('meter').max=items.length||1;$('meter').value=done.length
 $('shortList').replaceChildren(...open.slice(0,3).map(itemRow))
 $('groups').replaceChildren()
 $('shoppingState').textContent=shopError||open.length+' offen · '+done.length+' gekauft'
 if(!open.length){
  const msg=shopError||(done.length?'Alles eingekauft!':'Noch keine Produkte auf der Liste.')
  $('shortList').append(element('p',msg));$('groups').append(element('p',msg,'empty'))
 }
 for(const [name] of categories){
  const rows=open.filter(x=>category(x)===name)
  if(rows.length){
   const box=element('section','','goods')
   box.append(element('h3',name),...rows.map(itemRow));$('groups').append(box)
  }
 }
 $('bought').hidden=!done.length;$('doneTitle').textContent='Gekauft ('+done.length+')'
 $('checked').replaceChildren(...done.map(itemRow))
}
async function loadItems(){
 if(demo)return drawItems()
 const ticket=++shopTicket
 try{
  const fresh=[]
  for(let i=0;;i+=500){
   const page=check(await db.from('einkauf').select('*').order('erstellt').order('id').range(i,i+499))
   fresh.push(...page);if(page.length<500)break
  }
  if(ticket!==shopTicket)return
  items=fresh;shopError=''
 }catch(e){if(ticket!==shopTicket)return;shopError='Einkauf konnte nicht geladen werden. Verbindung und SQL-Update 04 prüfen.'}
 drawItems()
}
function productForm(x){
 itemId=x?.id||null
 $('itemHeading').textContent=x?'Produkt bearbeiten':'Neues Produkt'
 $('productName').value=x?.produkt||$('quickName').value
 $('amount').value=x?.menge||''
 $('group').value=x?.gruppe||'Automatisch'
 $('dropItem').hidden=!x
 $('product').showModal();$('productName').focus()
}
async function saveItem(action,x){
 if(!writer||busy)return false
 busy=true
 try{
  if(action==='clear'){
   const ids=items.filter(i=>i.erledigt).map(i=>i.id)
   if(!ids.length||!confirm('Alle '+ids.length+' angezeigten gekauften Produkte löschen?'))return false
   if(demo)items=items.filter(i=>!i.erledigt)
   else for(let i=0;i<ids.length;i+=75)check(await db.from('einkauf').delete().eq('erledigt',true).in('id',ids.slice(i,i+75)))
  }else{
   const data=action==='toggle'?{erledigt:!x.erledigt}:{produkt:x.produkt,menge:x.menge,gruppe:x.gruppe}
   if(demo){
    const old=items.find(i=>i.id===x.id)
    const next={erledigt:false,...old,...data}
    if(action!=='delete'&&!next.erledigt&&items.some(i=>i.id!==x.id&&!i.erledigt&&i.produkt.toLowerCase()===next.produkt.toLowerCase()))throw {code:'23505'}
    if(action==='delete')items=items.filter(i=>i.id!==x.id)
    else if(old)Object.assign(old,data)
    else items.push({...data,id:crypto.randomUUID(),erledigt:false})
   }else{
    const t=db.from('einkauf')
    let q=action==='delete'?t.delete().eq('id',x.id):x.id?t.update(data).eq('id',x.id):t.insert(data)
    if(action==='toggle')q=q.eq('erledigt',x.erledigt)
    check(await q.select().single())
   }
  }
  await loadItems();return true
 }catch(e){
  alert(e.code==='23505'?'Schon offen. Tippe auf das Produkt, um die Menge zu ändern.':e.code==='PGRST116'?'Die Liste hat sich geändert. Bitte erneut prüfen.':e.message)
  await loadItems();return false
 }finally{busy=false}
}
$('quick').onsubmit=async e=>{
 e.preventDefault();const produkt=$('quickName').value.trim()
 if(produkt&&await saveItem('save',{produkt,menge:'',gruppe:'Automatisch'})&&$('quickName').value.trim()===produkt)$('quickName').value=''
}
$('itemForm').onsubmit=async e=>{
 e.preventDefault();const produkt=$('productName').value.trim()
 if(!produkt)return alert('Bitte gib einen Produktnamen ein.')
 if(await saveItem('save',{id:itemId,produkt,menge:$('amount').value.trim(),gruppe:$('group').value})){
  if(!itemId)$('quickName').value=''
  $('product').close()
 }
}
$('dropItem').onclick=async()=>{if(confirm('Produkt löschen?')&&await saveItem('delete',{id:itemId}))$('product').close()}
$('clearDone').onclick=()=>saveItem('clear')
function forgetCode(){$('shoppingCode').value='';$('codeBox').hidden=true}
for(const btn of ['newCode','removeCode'])$(btn).onclick=async()=>{
 if(!confirm('Der alte Einkaufs-Code wird ungültig. Fortfahren?'))return
 try{
  const code=check(await db.rpc('einkauf_zugang',{aktivieren:btn==='newCode'}))
  forgetCode()
  if(code){$('shoppingCode').value=code;$('codeBox').hidden=false}
  else alert('Einkaufs-Code widerrufen.')
 }catch(e){error(e)}
}
function openStart(){
 for(const id of ['quick','detailsBtn','clearDone','goNew'])$(id).hidden=!writer
 $('shopSiri').hidden=demo||!writer
 $('shoppingUrl').value=url+'/rest/v1/rpc/siri_einkauf'
 $('shoppingApi').value=key
 $('tabs').hidden=false
 if(demo)items=[['Bananen','1 kg'],['Milch','2 Liter'],['Windeln','2 Packungen'],['Brot',''],['Haferflocken','500 g'],['Äpfel','4']].map(([produkt,menge],i)=>({produkt,menge,gruppe:'Automatisch',id:String(i),erledigt:i===5}))
 navigate('start')
}

function show(day){selected=day;render()}
function render(){
 events.sort((a,b)=>(a.tag+a.zeit).localeCompare(b.tag+b.zeit))
 if(filter&&!people.some(p=>p.id===filter))filter=''
 const visible=events.filter(e=>!filter||!e.person||e.person===filter)
 $('filters').replaceChildren()
 for(const p of [{id:'',name:'Alle'},...people]){
  const b=element('button',p.name,'chip')
  if(p.id)b.prepend(circle(p.farbe))
  b.setAttribute('aria-pressed',String(filter===p.id))
  b.onclick=()=>{filter=p.id;render();[...$('filters').children].find(x=>x.getAttribute('aria-pressed')==='true')?.scrollIntoView({block:'nearest',inline:'nearest'})}
  $('filters').append(b)
 }
 dashboard();drawTasks()
 const first=selected.slice(0,7)+'-01', offset=(new Date(first).getUTCDay()+6)%7
 $('month').textContent=fmt(new Date(first),{month:'long',year:'numeric'})
 $('date').textContent=fmt(new Date(selected),{weekday:'short',day:'numeric',month:'short'})
 const grid=$('grid'); grid.replaceChildren(...'Mo Di Mi Do Fr Sa So'.split(' ').map(s=>element('span',s)))
 for(let i=-offset;i<42-offset;i++){
  const d=shift(first,i)
  if(i>=28&&i+offset>=35&&(i+offset)%7===0&&d.slice(0,7)!==first.slice(0,7))break
  const b=element('button',Number(d.slice(-2)),[d===selected?'chosen':'',d===today()?'now':'',d.slice(0,7)!==first.slice(0,7)?'muted':''].join(' '))
  const matches=visible.filter(e=>e.tag===d)
  b.setAttribute('aria-label',d+' · Termine '+matches.length)
  b.setAttribute('aria-pressed',String(d===selected))
  if(matches.length){
   const dots=element('span','','dots')
   for(const color of [...new Set(matches.map(eventColor))].slice(0,3))dots.append(circle(color))
   b.append(dots)
  }
  b.onclick=()=>show(d);grid.append(b)
 }
 for(const id of ['list','future']){
  const future=id==='future',root=$(id);root.replaceChildren()
  const items=future?visible.filter(e=>e.tag>today()).slice(0,5):visible.filter(e=>e.tag===selected)
  if(!items.length)root.append(element('p',future?'Keine weiteren Termine geplant.':'Dieser Tag ist noch frei.','empty'))
  for(const item of items){
   const b=element(writer||future?'button':'div','','card '+item.art)
   b.style.setProperty('--dot',eventColor(item));const details=element('div','')
   details.append(element('b',item.titel),element('span',[personFor(item)?.name||'Alle',item.art,item.ort].filter(Boolean).join(' · ')))
   b.append(element('strong',(future?fmt(new Date(item.tag),{day:'2-digit',month:'2-digit'})+'\n':'')+item.zeit.slice(0,5)),details)
   if(writer||future){b.append(element('span','›'));b.onclick=()=>future?show(item.tag):editor(item)}
   root.append(b)
  }
 }
}
for(const [id,n] of [['prev',-1],['next',1]])$(id).onclick=()=>{
 const d=new Date(selected.slice(0,7)+'-01');d.setUTCMonth(d.getUTCMonth()+n)
 if(d.getUTCFullYear()>=2000&&d.getUTCFullYear()<=2100)show(iso(d))
}
$('today').onclick=()=>show(today())
function check(res){if(res.error)throw res.error;return res.data}
function error(e){alert(e.code==='23505'?'Dieser Termin ist bereits vorhanden. Die Änderung wurde nicht gespeichert.':e.message||'Verbindung fehlgeschlagen.')}
async function refresh(){
 if(demo)return render()
 const ticket=++seq
 try{
  const persons=check(await db.from('kalenderpersonen').select('*').order('name'))
  const result=[]
  for(let i=0;;i+=500){
   const page=check(await db.from('termine').select('*').order('id').range(i,i+499))
   result.push(...page);if(page.length<500)break
  }
  if(ticket!==seq)return
  people=persons;events=result;render()
  $('sync').textContent='Aktualisiert um '+new Date().toLocaleTimeString('de-DE')+' · Zeiten für Berlin'
 }catch(e){$('sync').textContent='Abruf fehlgeschlagen. Ansicht eventuell veraltet. '+e.message}
 $('note').textContent=$('sync').textContent
}
async function start(){
 user=demo?{name:'Alex',rolle:'planen'}:check(await db.rpc('mein_profil'))
 if(!user){await db.auth.signOut({scope:'local'});throw Error('Profil fehlt. Bitte die Freigabe in Supabase prüfen.')}
 writer=user.rolle==='planen'
 $('login').hidden=true;$('home').hidden=$('settings').hidden=false
 $('hello').textContent='Hallo, '+user.name+(demo?' · Demo ohne Speicherung':'')
 $('who').textContent=user.name+' · '+(writer?'Planen':'Lesen')
 $('manage').hidden=!writer;$('push').hidden=demo;$('add').hidden=!writer;$('siri').hidden=demo||!writer
 if(demo){
  people=['Alex','Sam','Mia'].map((name,i)=>({name,id:String(i+1),farbe:palette[i][0]}))
  events=['Gemeinsam frühstücken','Training','Abholen','Spieleabend'].map((titel,i)=>({titel,person:[null,'1','3','2'][i],vorlauf:30,tag:shift(today(),[0,0,2,4][i]),zeit:['09:30','16:00','13:00','18:30'][i],art:['Familie','Freizeit','Betreuung','Familie'][i],id:String(i),ort:''}))
  $('sync').textContent='Demo · Änderungen verfallen beim Neuladen.'
 }else{
  preparePush().catch(()=>{});db.channel('kalender').on('postgres_changes',{event:'*',schema:'public',table:'termine'},refresh).on('postgres_changes',{event:'*',schema:'public',table:'kalenderpersonen'},refresh).on('postgres_changes',{event:'*',schema:'public',table:'einkauf'},loadItems).on('postgres_changes',{event:'*',schema:'public',table:'aufgaben'},loadTasks).subscribe()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();loadItems();loadTasks()}})
  setInterval(()=>{if(!document.hidden){refresh();loadItems();loadTasks()}},60000)
  db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.reload()})
 }
 initTasks();openStart();render();await Promise.all([refresh(),loadItems(),loadTasks()]);$('note').textContent=$('sync').textContent
}
$('demo').onclick=()=>{demo=true;start()}
$('auth').onsubmit=async e=>{
 e.preventDefault();const button=e.submitter;button.disabled=true
 try{check(await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('pass').value}));$('pass').value='';await start()}
 catch(err){$('info').textContent=err.code==='invalid_credentials'?'E-Mail oder Passwort stimmt nicht.':err.message}
 finally{button.disabled=false}
}
$('logout').onclick=async()=>{if(!demo){
 try{await deactivate()}catch{}
 try{check(await db.auth.signOut({scope:'local'}))}catch(e){return error(e)}
 }location.reload()}
$('settings').onclick=()=>{
 $('endpoint').value=url+'/rest/v1/rpc/siri_termin';$('api').value=key
 $('state').textContent=user.aktiv?'Siri-Zugang aktiv.':'Noch kein Siri-Zugang.'
 $('profile').showModal();if(!demo)pushState()
}
$('profile').onclose=()=>{clearTaskCode();forgetCode();$('token').value='';$('secret').hidden=true}
for(const id of ['generate','revoke'])$(id).onclick=async()=>{
 if(!confirm('Der bisherige Siri-Code verliert seine Gültigkeit. Fortfahren?'))return
 try{
  const value=check(await db.rpc('siri_zugang',{aktivieren:id==='generate'}))
  user.aktiv=!!value;$('token').value=value||'';$('secret').hidden=!value
  $('state').textContent=value?'Siri-Zugang aktiv.':'Zugang widerrufen.'
 }catch(e){error(e)}
}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
$('repeat').onchange=()=>{$('number').hidden=$('count').disabled=!Number($('repeat').value)}
function editor(item){
 editId=item?.id;$('event').reset()
 $('heading').textContent=item?'Bearbeiten':'Neuer Termin'
 $('title').value=item?.titel||'';$('day').value=item?.tag||selected;$('time').value=item?.zeit.slice(0,5)||'12:00'
 $('place').value=item?.ort||'';$('kind').value=item?.art||'Familie'
 $('person').replaceChildren(new Option('Ganze Familie',''),...people.map(p=>new Option(p.name,p.id)))
 $('person').value=item?(item.person||''):filter
 $('lead').value=item?String(item.vorlauf??''):'30'
 $('series').hidden=!!item;$('remove').hidden=!item;$('repeat').onchange();$('edit').showModal()
}
$('add').onclick=()=>editor()
$('event').onsubmit=async e=>{
 e.preventDefault()
 const data={person:$('person').value||null,vorlauf:$('lead').value===''?null:Number($('lead').value),titel:$('title').value.trim(),tag:$('day').value,zeit:$('time').value,ort:$('place').value.trim(),art:$('kind').value}
 if(!data.titel)return alert('Bitte gib einen Titel ein.')
 const step=Number($('repeat').value)
 const rows=Array.from({length:step?Number($('count').value):1},(_,i)=>({...data,tag:shift(data.tag,i*step)}))
 e.submitter.disabled=true
 try{
  if(demo){events=events.filter(x=>x.id!==editId);events.push(...rows.map(r=>({...r,id:crypto.randomUUID()})))}
  else if(editId)check(await db.from('termine').update(data).eq('id',editId).select().single())
  else check(await db.from('termine').insert(rows))
  $('edit').close();if(filter&&data.person&&filter!==data.person)filter='';selected=data.tag;await refresh()
 }catch(err){error(err)}finally{e.submitter.disabled=false}
}
$('remove').onclick=async()=>{
 if(!confirm('Diesen einzelnen Termin löschen?'))return
 try{
  if(demo)events=events.filter(x=>x.id!==editId)
  else check(await db.from('termine').delete().eq('id',editId).select().single())
  $('edit').close();await refresh()
 }catch(e){error(e)}
}
if(!db){$('auth').hidden=true;$('info').textContent='Zum Verbinden bitte config.js ausfüllen. Die Demo funktioniert sofort.'}
else try{if(check(await db.auth.getSession()).session)await start()}catch(e){$('info').textContent=e.message}
