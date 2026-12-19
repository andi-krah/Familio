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
function show(day){selected=day;render()}
function render(){
 events.sort((a,b)=>(a.tag+a.zeit).localeCompare(b.tag+b.zeit))
 const first=selected.slice(0,7)+'-01', offset=(new Date(first).getUTCDay()+6)%7
 $('month').textContent=fmt(new Date(first),{month:'long',year:'numeric'})
 $('date').textContent=fmt(new Date(selected),{weekday:'short',day:'numeric',month:'short'})
 const grid=$('grid'); grid.replaceChildren(...'Mo Di Mi Do Fr Sa So'.split(' ').map(s=>element('span',s)))
 for(let i=-offset;i<42-offset;i++){
  const d=shift(first,i)
  if(i>=28&&i+offset>=35&&(i+offset)%7===0&&d.slice(0,7)!==first.slice(0,7))break
  const b=element('button',Number(d.slice(-2)),[d===selected?'chosen':'',d===today()?'now':'',d.slice(0,7)!==first.slice(0,7)?'muted':''].join(' '))
  const matches=events.filter(e=>e.tag===d)
  b.setAttribute('aria-label',d+' · Termine '+matches.length)
  b.setAttribute('aria-pressed',String(d===selected))
  if(matches.length)b.append(element('i','','dot '+matches[0].art))
  b.onclick=()=>show(d);grid.append(b)
 }
 for(const id of ['list','future']){
  const future=id==='future',root=$(id);root.replaceChildren()
  const items=future?events.filter(e=>e.tag>today()).slice(0,5):events.filter(e=>e.tag===selected)
  if(!items.length)root.append(element('p',future?'Keine weiteren Termine geplant.':'Dieser Tag ist noch frei.','empty'))
  for(const item of items){
   const b=element(writer||future?'button':'div','','card '+item.art)
   const details=element('div','')
   details.append(element('b',item.titel),element('span',[item.art,item.ort].filter(Boolean).join(' · ')))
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
  const result=[]
  for(let i=0;;i+=500){
   const page=check(await db.from('termine').select('*').order('id').range(i,i+499))
   result.push(...page);if(page.length<500)break
  }
  if(ticket!==seq)return
  events=result;render()
  $('sync').textContent='Aktualisiert um '+new Date().toLocaleTimeString('de-DE')+' · Zeiten für Berlin'
 }catch(e){$('sync').textContent='Abruf fehlgeschlagen. Ansicht eventuell veraltet. '+e.message}
}
async function start(){
 user=demo?{name:'Alex',rolle:'planen'}:check(await db.rpc('mein_profil'))
 if(!user){await db.auth.signOut({scope:'local'});throw Error('Profil fehlt. Bitte die Freigabe in Supabase prüfen.')}
 writer=user.rolle==='planen'
 $('login').hidden=true;$('home').hidden=$('settings').hidden=false
 $('hello').textContent='Hallo, '+user.name+(demo?' · Demo ohne Speicherung':'')
 $('who').textContent=user.name+' · '+(writer?'Planen':'Lesen')
 $('add').hidden=!writer;$('siri').hidden=demo||!writer
 if(demo){
  events=['Gemeinsam frühstücken','Training','Abholen','Spieleabend'].map((titel,i)=>({titel,tag:shift(today(),[0,0,2,4][i]),zeit:['09:30','16:00','13:00','18:30'][i],art:['Familie','Freizeit','Betreuung','Familie'][i],id:String(i),ort:''}))
  $('sync').textContent='Demo · Änderungen verfallen beim Neuladen.'
 }else{
  db.channel('kalender').on('postgres_changes',{event:'*',schema:'public',table:'termine'},refresh).subscribe()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
  setInterval(()=>{if(!document.hidden)refresh()},60000)
  db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.reload()})
 }
 render();await refresh()
}
$('demo').onclick=()=>{demo=true;start()}
$('auth').onsubmit=async e=>{
 e.preventDefault();const button=e.submitter;button.disabled=true
 try{check(await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('pass').value}));$('pass').value='';await start()}
 catch(err){$('info').textContent=err.code==='invalid_credentials'?'E-Mail oder Passwort stimmt nicht.':err.message}
 finally{button.disabled=false}
}
$('logout').onclick=async()=>{if(!demo)check(await db.auth.signOut({scope:'local'}));location.reload()}
$('settings').onclick=()=>{
 $('endpoint').value=url+'/rest/v1/rpc/siri_termin';$('api').value=key
 $('state').textContent=user.aktiv?'Siri-Zugang aktiv.':'Noch kein Siri-Zugang.'
 $('profile').showModal()
}
$('profile').onclose=()=>{$('token').value='';$('secret').hidden=true}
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
 $('series').hidden=!!item;$('remove').hidden=!item;$('repeat').onchange();$('edit').showModal()
}
$('add').onclick=()=>editor()
$('event').onsubmit=async e=>{
 e.preventDefault()
 const data={titel:$('title').value.trim(),tag:$('day').value,zeit:$('time').value,ort:$('place').value.trim(),art:$('kind').value}
 if(!data.titel)return alert('Bitte gib einen Titel ein.')
 const step=Number($('repeat').value)
 const rows=Array.from({length:step?Number($('count').value):1},(_,i)=>({...data,tag:shift(data.tag,i*step)}))
 e.submitter.disabled=true
 try{
  if(demo){events=events.filter(x=>x.id!==editId);events.push(...rows.map(r=>({...r,id:crypto.randomUUID()})))}
  else if(editId)check(await db.from('termine').update(data).eq('id',editId).select().single())
  else check(await db.from('termine').insert(rows))
  $('edit').close();selected=data.tag;await refresh()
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
