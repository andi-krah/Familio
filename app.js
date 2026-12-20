import {setup as setupScan, measures} from "./scan.js?v=0710"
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
let loadFood=async()=>{}
function initFood(){
 const slots=['Frühstück','Mittagessen','Abendessen'], icons=['☕','☀️','🌙']
 const units=['Stück','g','kg','ml','Liter','Packung','Dose','Flasche','Becher','Bund','Tüte','EL','TL','Prise']
 const examples=[
 ['Beeren-Porridge',[['Haferflocken',200,'g'],['Milch',600,'ml'],['Beeren',250,'g']],'Haferflocken in der Milch unter Rühren fünf Minuten köcheln. Mit frischen Beeren servieren.'],
 ['Spaghetti Napoli',[['Spaghetti',400,'g'],['Passierte Tomaten',500,'g'],['Zwiebel',1,'Stück'],['Olivenöl',20,'ml']],'Die Zwiebel würfeln und in Öl anschwitzen. Tomaten zugeben und 15 Minuten köcheln lassen. Spaghetti nach Packungsangabe garen und mit der Sauce mischen.'],
 ['Ofengemüse mit Feta',[['Kartoffeln',600,'g'],['Paprika',2,'Stück'],['Feta',200,'g'],['Olivenöl',30,'ml']],'Kartoffeln klein schneiden, mit Öl mischen und bei 200 °C 20 Minuten backen. Paprika und Feta zugeben und weitere 20 Minuten garen.'],
 ['Tomatenbrot',[['Tomaten',4,'Stück'],['Brot',400,'g'],['Olivenöl',20,'ml']],'Brot rösten, Tomaten würfeln, darauf verteilen und mit Öl beträufeln.']
 ].map(([titel,zutaten,anleitung])=>({titel,zutaten,anleitung,portionen:4}))
 const monday=d=>shift(d,-((new Date(d).getUTCDay()+6)%7))
 const short=d=>fmt(new Date(d),{day:'numeric',month:'short'})
 const icon=t=>/porridge|beeren/i.test(t)?'🫐':/spaghetti|pasta/i.test(t)?'🍝':/gemüse/i.test(t)?'🥕':/brot/i.test(t)?'🍅':'🍽️'
 let start=monday(today()), recipes=[], meals=[], ticket=0, currentR,currentM,photo,photoTicket=0,pending=false,ready=demo,book=false
 const dish=m=>recipes.find(r=>r.id===m?.rezept)
 const pieces=r=>r?.einheit==='stueck'
 const qty=(z,m,r)=>Math.max(.001,Math.round(z[1]*1000*m.portionen/r.portionen)/1000)
 const line=(z,m,r)=>qty(z,m,r).toLocaleString('de-DE')+' '+z[2]+' '+z[0]
 const card=(title,desc,face,end,fn,pic)=>{
  const b=element('button','','dish'), label=element('span','')
  label.append(element('small',desc),title)
  const thumb=element(pic?'img':'i',pic?'':face)
  if(pic){thumb.src=pic;thumb.alt='';thumb.loading='lazy'}
  b.append(thumb,label,element('b',end));b.onclick=fn;return b
 }
 function draw(){
  const these=meals.filter(m=>m.tag>=start&&m.tag<=shift(start,6))
  const now=meals.filter(m=>m.tag===today()).sort((a,b)=>slots.indexOf(a.mahlzeit)-slots.indexOf(b.mahlzeit))
  $('menuToday').textContent=now.map(m=>dish(m)?.titel||m.titel).join(' · ')||'Was gibt es heute?'
  $('weekView').hidden=book;$('book').hidden=!book
  $('recipeTab').className=book?'chosen':'';$('weekTab').className=book?'':'chosen'
  $('spanWeek').textContent=short(start)+' – '+short(shift(start,6))
  const todo=these.filter(m=>m.rezept&&!m.uebertragen&&dish(m))
  $('toShop').hidden=!writer;$('toShop').disabled=!ready||!todo.length
  $('toShop').textContent=todo.length?'Zutaten übernehmen · '+todo.length+(todo.length===1?' Rezept':' Rezepte'):'Keine offenen Rezeptzutaten'
  $('toShop').onclick=()=>basket(todo)
  $('daysFood').replaceChildren()
  for(let i=0;i<7;i++){
   const day=shift(start,i), box=element('div','','foodDay panel'+(day===today()?' current':''))
   const h=element('h2',(day===today()?'Heute · ':'')+fmt(new Date(day),{weekday:'long'}))
   h.append(element('span',short(day)));box.append(h)
   slots.forEach((s,j)=>{
    const m=these.find(x=>x.tag===day&&x.mahlzeit===s),r=dish(m)
    const b=card(m?r?.titel||m.titel:s,m?s+' · '+m.portionen+(pieces(m)?' Stück':' Pers.')+(m.uebertragen?' · übertragen':''):'',icons[j],m?'›':writer?'＋':'',()=>meal(m,day,s),r?.bild)
    if(!m)b.classList.add('emptyMeal')
    b.disabled=!ready||(!m&&!writer);box.append(b)
   });$('daysFood').append(box)
  }
  $('myRecipes').replaceChildren()
  const q=$('findFood').value.trim().toLowerCase()
  for(const r of recipes.filter(r=>r.titel.toLowerCase().includes(q)))$('myRecipes').append(card(r.titel,r.portionen+(pieces(r)?' Stück':' Pers.')+' · '+r.zutaten.length+' Zutaten',icon(r.titel),'›',()=>recipe(r),r.bild))
  if(!$('myRecipes').childElementCount)$('myRecipes').append(element('p',q?'Kein Treffer.':'Hier ist Platz für eure Lieblingsgerichte.'))
 }
 loadFood=async()=>{
  if(demo)return draw()
  const t=++ticket, from=start
  try{
   const ids=[],cache=new Map(recipes.map(r=>[r.revision,r]))
   for(let i=0;;i+=500){
    const chunk=check(await db.from('rezepte').select('id,revision').order('id').range(i,i+499))
    ids.push(...chunk);if(chunk.length<500)break
   }
   const missing=ids.filter(x=>!cache.has(x.revision))
   for(let i=0;i<missing.length;i+=15){
    for(const r of check(await db.from('rezepte').select('*').in('id',missing.slice(i,i+15).map(x=>x.id))))cache.set(r.revision,r)
   }
   const rows=check(await db.from('essensplan').select('*').or('and(tag.gte.'+from+',tag.lte.'+shift(from,6)+'),tag.eq.'+today()))
   if(ticket!==t)return
   meals=rows;recipes=ids.map(x=>cache.get(x.revision)).filter(Boolean).sort((a,b)=>a.titel.localeCompare(b.titel,'de'))
   ready=true;$('foodErr').textContent=''
  }catch(e){if(ticket!==t)return;ready=false;$('foodErr').textContent='Küche nicht erreichbar. Verbindung und SQL-Update 06 prüfen.'}
  draw()
 }
 function changeWeek(d){
  start=monday(d);book=false
  if(!demo){ready=false;meals=meals.filter(m=>m.tag===today())}
  draw();loadFood()
 }
 $('foodLink').onclick=()=>{navigate('food');changeWeek(today())}
 $('newMeal').onclick=()=>{$('newMenu').close();navigate('food');changeWeek(today());if(writer)meal(null,today(),'Abendessen')}
 $('thisWeek').onclick=()=>changeWeek(today());$('lastWeek').onclick=()=>changeWeek(shift(start,-7));$('nextWeek').onclick=()=>changeWeek(shift(start,7))
 $('weekTab').onclick=()=>{book=false;draw()};$('recipeTab').onclick=()=>{book=true;draw()};$('findFood').oninput=draw
 async function perform(fn){
  if(pending||!writer)return
  pending=true
  try{await fn()}catch(e){alert(e.code==='23505'?'Diese Mahlzeit ist schon geplant.':e.code==='23503'?'Das Rezept ist noch im Essensplan verknüpft.':e.message||'Verbindung prüfen.');await loadFood()}
  finally{pending=false}
 }
 async function save(isRecipe,prev,data){
  const table=isRecipe?'rezepte':'essensplan'
  if(demo){
   const all=isRecipe?recipes:meals
   if(isRecipe&&prev&&data&&pieces(prev)!==pieces(data)&&meals.some(m=>m.rezept===prev.id))throw Error('Das Rezept ist bereits eingeplant. Bitte als neues Rezept anlegen.')
   if(!data&&isRecipe&&meals.some(m=>m.rezept===prev.id))throw {code:'23503'}
   if(data&&!isRecipe&&meals.some(m=>m.id!==prev?.id&&m.tag===data.tag&&m.mahlzeit===data.mahlzeit))throw {code:'23505'}
   if(!data)all.splice(all.indexOf(prev),1)
   else if(prev)Object.assign(prev,data)
   else all.push({...data,id:crypto.randomUUID()})
  }else{
   const t=db.from(table)
   const op=prev?(data?t.update(data):t.delete()).eq('id',prev.id).eq('revision',prev.revision):t.insert(data)
   if(!check(await op.select('id')).length)throw Error('Eintrag geändert. Bitte neu öffnen.')
  }
  $(isRecipe?'recipeDlg':'mealDlg').close()
  if(!isRecipe&&data)start=monday(data.tag)
  await loadFood()
 }
 // Keep an unrounded basis for each ingredient until that amount is edited.
 const bases=new WeakMap(),count=$('rCount'),scale=$('scaleRecipe')
 let servings=4
 const amounts=()=>$('ingredientRows').querySelectorAll('input[type=number]')
 function anchor(el){
  if(el.valueAsNumber>0)bases.set(el,{n:el.valueAsNumber,portions:servings})
  else bases.delete(el)
 }
 const unit=$('rUnit')
 function updateUnit(){
  const pcs=unit.value==='stueck'
  count.max=pcs?'9999':'24'
  $('rCountLabel').textContent=pcs?'Stückzahl':'Portionen'
  $('rMinus').setAttribute('aria-label',pcs?'Ein Stück weniger':'Eine Portion weniger')
  $('rPlus').setAttribute('aria-label',pcs?'Ein Stück mehr':'Eine Portion mehr')
 }
 unit.onchange=()=>{
  updateUnit()
  scale.checked=false
  if(count.validity.valid)servings=count.valueAsNumber
  amounts().forEach(anchor)
  rescale()
 }
 function rescale(){
  if(!count.validity.valid){
   $('scaleStatus').textContent=count.value===''?'Bitte die Anzahl eingeben.':'Bitte eine ganze Zahl von 1 bis '+count.max+' eingeben.'
   return
  }
  const next=count.valueAsNumber
  if(next!==servings){
   servings=next
   for(const el of amounts()){
    const ref=bases.get(el)
    if(scale.checked&&ref){
     const n=Math.max(.001,Math.round(ref.n*1000*next/ref.portions)/1000)
     el.value=String(n)
    }else anchor(el)
   }
  }
  $('rMinus').disabled=servings<=1||!writer
  $('rPlus').disabled=servings>=+count.max||!writer
  $('scaleStatus').textContent=scale.checked?
   'Mengen für '+servings+(unit.value==='stueck'?' Stück.':servings===1?' Portion.':' Portionen.')+' Speichern ändert das Grundrezept.':
   'Die Zutatenmengen bleiben gleich.'
 }
 count.oninput=count.onchange=rescale
 scale.onchange=()=>{amounts().forEach(anchor);rescale()}
 for(const step of [-1,1])$(step<0?'rMinus':'rPlus').onclick=()=>{
  count.value=Math.max(1,Math.min(+count.max,servings+step));rescale()
 }
 function ingredient(z=['',1,'Stück']){
  const box=element('div',''),label=element('label',''),a=element('input',''),b=element('input',''),u=element('select',''),del=element('button','×')
  a.placeholder='Zutat';a.value=z[0];a.maxLength=90;a.required=true;a.pattern='.*\\S.*'
  b.type='number';b.min='.001';b.max='100000';b.step='.001';b.required=true;b.value=z[1];b.inputMode='decimal'
  anchor(b);b.oninput=()=>anchor(b)
  for(const unit of units)u.add(new Option(unit,unit))
  u.value=z[2];del.type='button';del.onclick=()=>box.remove()
  ;[a,b,u,del].forEach((el,i)=>{el.disabled=!writer;el.setAttribute('aria-label',['Produkt','Menge','Einheit','Zutat entfernen'][i])})
  label.append(a,b,u);box.append(label,del);$('ingredientRows').append(box)
 }
 function showPhoto(data){
  photo=data;$('rPhoto').hidden=!photo;$('noPhoto').hidden=!photo||!writer
  if(photo)$('rPhoto').src=photo;else $('rPhoto').removeAttribute('src')
 }
 function recipe(r){
  $("scanNote").hidden=true
  currentR=r?.id?r:null;photoTicket++;$('saveRecipe').disabled=false
  $('recipeHead').textContent=currentR?'Rezept':'Neues Rezept'
  $('rTitle').value=r?.titel||'';$('rCount').value=r?.portionen||4;$('rSteps').value=r?.anleitung||''
  unit.value=r?.einheit||'portionen';updateUnit()
  servings=count.valueAsNumber;scale.checked=true;rescale()
  $('ingredientRows').replaceChildren();if(r)r.zutaten.forEach(ingredient);else ingredient()
  $('pickPhoto').value='';showPhoto(r?.bild||null)
  $('eraseRecipe').hidden=!currentR||!writer;$('recipeDlg').showModal();$('recipeDlg').scrollTop=0
 }
 $('noPhoto').onclick=()=>{showPhoto(null);$('pickPhoto').value=''}
 $('pickPhoto').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  const t=++photoTicket,src=URL.createObjectURL(file)
  $('saveRecipe').disabled=true
  try{
   const im=new Image();im.src=src;await im.decode();if(photoTicket!==t)return
   const c=document.createElement('canvas')
   for(const size of [720,480,320,220]){
    const f=Math.min(1,size/Math.max(im.width,im.height))
    c.width=Math.max(1,Math.round(im.width*f));c.height=Math.max(1,Math.round(im.height*f))
    c.getContext('2d').drawImage(im,0,0,c.width,c.height)
    const jpg=c.toDataURL('image/jpeg',.76)
    if(jpg.length<140000&&jpg.startsWith('data:image/jpeg'))return showPhoto(jpg)
   }throw Error()
  }catch{alert('Bitte ein anderes Foto wählen.')}finally{URL.revokeObjectURL(src);if(t===photoTicket)$('saveRecipe').disabled=false}
 }
 $('moreFood').onclick=()=>ingredient()
 $("scanStart").hidden=!writer;if(writer)setupScan(recipe)
 $('addRecipe').onclick=()=>recipe()
 $('recipeForm').onsubmit=e=>{
  e.preventDefault()
  rescale()
  const zutaten=[...$('ingredientRows').children].map(row=>{const [a,b,u]=row.querySelectorAll('input,select');return [a.value.trim(),Number(b.value),u.value]})
  if(!zutaten.length||zutaten.length>40||!$('rTitle').value.trim())return alert('Titel und 1 bis 40 Zutaten eintragen.')
  if(!$('saveRecipe').disabled)perform(()=>save(true,currentR,{titel:$('rTitle').value.trim(),einheit:unit.value,portionen:+$('rCount').value,zutaten,anleitung:$('rSteps').value,bild:photo}))
 }
 $('eraseRecipe').onclick=()=>{if(confirm('Rezept löschen?'))perform(()=>save(true,currentR,null))}
 const prompt=$('ideaText'),rawIdea=$('pasteIdea'),status=$('ideaStatus'),choices=$('ideaChoices')
 $('copyIdea').onclick=async()=>{
  try{await navigator.clipboard.writeText(prompt.value);status.textContent='Auftrag kopiert. Ergänze deinen Wunsch in ChatGPT.'}
  catch{prompt.focus();prompt.select();status.textContent='Bitte den markierten Auftrag kopieren.'}
 }
 function parseIdea(block){
  const rows=block.split('\n').map(x=>x.trim()).filter(Boolean)
  const titel=rows.shift()||''
  const header=rows[0]?.match(/^(\d+)\s*\|\s*(Portionen?|Personen?|Stück)\s*\|\s*(\d+)\s*(?:min\.?)?$/i)
  const pcs=header?.[2].toLowerCase()==='stück'
  const portionen=header?Number(header[1]):4
  if(header)rows.shift()
  const idx=rows.findIndex(x=>x.startsWith('#'))
  const steps=idx<0?'':rows.splice(idx).join('\n').slice(1).trim()
  if(!titel||titel.length>90||titel.includes('|')||!steps||steps.includes('|')||!rows.length||rows.length>40||portionen<1||portionen>(pcs?9999:24)||header&&+header[3]<1)throw Error('Titel, Menge, Minuten und Anleitung ab # prüfen.')
  const notes=[]
  const zutaten=rows.map(x=>{
   const [n,u,p,extra]=x.split('|').map(v=>v.trim())
   const key=u?.toLowerCase().replace(/\.$/,'')
   const unit=units.find(v=>measures[v].split(' ').includes(key))
   if(p&&u&&n&&extra===undefined&&!unit){notes.push([n,u,p].join(' '));return null}
   const qty=Number(n.replace(',','.'))
   if(extra!==undefined||!p||p.length>90||!unit||!/^\d+(?:[.,]\d{1,3})?$/.test(n)||qty<=0||qty>100000)throw Error('Zutatenzeile prüfen – '+x.slice(0,80))
   return [p,qty,unit]
  }).filter(Boolean)
  if(!zutaten.length)throw Error('Keine bekannte Einheit. Bitte die Zutaten von Hand prüfen.')
  const time=header?header[3]+' Min.':''
  const anleitung=[time,notes.length?'Zusätzlich (Mengen bleiben fest, separat einkaufen)\n'+notes.join('\n'):'',steps].filter(Boolean).join('\n\n')
  if(anleitung.length>5000)throw Error('Bitte die Anleitung kürzen.')
  return {notes,titel,zutaten,anleitung,portionen,einheit:pcs?'stueck':'portionen',time}
 }
 const must=$('ideaMust'),target=$('ideaServings')
 const norm=s=>s.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').replace(/[^a-z0-9]+/g,' ').trim()
 function matchesIngredient(term,name){
  const key=norm(term),product=norm(name)
  if(!key)return false
  if(/^(haehnchen|huhn|huehnchen|huehnerfleisch|chicken)$/.test(key))
   return /\b(haehnchen|huhn|huehnchen|huehner|chicken)(brust|filet|fleisch|schenkel|keule|fluegel|innenfilet|geschnetzeltes|oberkeule|unterkeule|streifen|brustfilet)?s?\b/.test(product)&&!/(bruehe|fond|gewuerz|aroma|bouillon)/.test(product)
  if(/^kartoffeln?$/.test(key))return /\bkartoffeln?\b/.test(product)&&!/(staerke|mehl|chips)/.test(product)
  return (' '+product+' ').includes(' '+key+' ')||product.split(' ').some(w=>w===key+'n'||w===key+'en'||w+'n'===key||w+'en'===key)
 }
 const strict=$('ideaStrict'),optional=$('ideaOptional')
 const splitFood=s=>s.split(/[,;&+]|\s+(?:mit|und)\s+/i).map(x=>x.trim()).filter(Boolean)
 function allowedFood(term,name){
  const key=norm(term),food=norm(name)
  if(!key||!food)return false
  if(food===key)return true
  if(/^(haehnchen|huhn|huehnchen|huehnerfleisch|chicken)$/.test(key))
   return /^[a-z]+$/.test(food)&&matchesIngredient(term,name)
  if(/^kartoffeln?$/.test(key))return /^(?:(?:vorwiegend )?(?:festkochende|mehligkochende) )?kartoffeln?$/.test(food)
  return [key+'n',key+'en',key+'s'].includes(food)||[food+'n',food+'en',food+'s'].includes(key)
 }
 const basics=$('ideaBasics'), storageKey='familio.recipe.basics.v1'
 try{basics.value=localStorage.getItem(storageKey)??basics.defaultValue}catch{}
 function basicMatches(name){
  const food=norm(name)
  return splitFood(basics.value).some(t=>{
   const key=norm(t)
   if(key==='oel')return /^(?:(?:neutrales|pflanzliches) )?(?:oel|pflanzenoel|speiseoel|bratoel|rapsoel|olivenoel|sonnenblumenoel)$/.test(food)
   if(key==='pfeffer')return /^(?:(?:schwarzer|weisser|gemahlener|frisch gemahlener) )?pfeffer$/.test(food)
   if(key==='salz')return /^(?:salz|meersalz|speisesalz|kochsalz)$/.test(food)
   return allowedFood(t,name)
  })
 }
 function pantryErrors(r,allowed){
  const ok=name=>basicMatches(name)||allowed.some(t=>allowedFood(t,name))
  const extra=r.zutaten.map(z=>z[0]).filter(name=>!ok(name))
  // Check common unlisted additions in instructions as well as structured rows.
  const text=norm(r.anleitung)
  const common='Salz,Pfeffer,Öl,Olivenöl,Rapsöl,Sonnenblumenöl,Wasser,Butter,Milch,Sahne,Zucker,Mehl,Brühe,Gemüsebrühe,Hühnerbrühe,Knoblauch,Lauch,Zwiebeln,Zwiebel,Senf,Honig,Essig,Käse,Zitrone,Zitronensaft,Rosmarin,Petersilie,Thymian,Paprikapulver,Curry,Currypulver,Kokosmilch,Sojasauce,Chili'.split(',')
  for(const name of common){
   if(!(' '+text+' ').includes(' '+norm(name)+' ')||ok(name)||extra.includes(name))continue
   if((name==='Öl'||name==='Brühe')&&r.zutaten.some(z=>norm(z[0]).endsWith(norm(name))&&ok(z[0])))continue
   extra.push(name)
  }
  return [...new Set([...extra,...r.notes.filter(line=>!ok(line.split(" ").slice(2).join(" ")))])]
 }
 function receiveIdeas(value){
  const m=value.match(/^\s*Wunsch\s*\|\s*([^\r\n]+)\r?\n/i)
  if(m){
   const words=['null','ein','zwei','drei','vier','fünf','sechs','sieben','acht','neun','zehn','elf','zwölf']
   const wish=m[1].trim().replace(/[.!?]+$/,'')
   const n=wish.match(/\bfür\s+(\d+|eine?|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf)\s+(?:personen?|portionen?)\b/i)
   if(!target.value)target.value=n?Number(n[1])||words.indexOf(n[1].toLowerCase().replace(/^eine$/,'ein')):''
   const ingredients=wish.replace(n?.[0]||'','').trim().replace(/^(?:bitte\s+)?(?:rezepte?\s+mit|ich habe(?: noch)?)\s+/i,'')
   if(!strict.checked&&!must.value)must.value=/\b(ohne|oder|kein\w*|minuten|schnell|vegetarisch|vegan|wenig|maximal)\b/i.test(ingredients)?'':ingredients.split(/\s+(?:mit|und)\s+|[,;&+]/i).map(x=>x.trim()).filter(Boolean).join(', ')
   $('ideaWish').textContent='Dein Wunsch – '+wish+'. Bitte die Filter prüfen.'
   value=value.slice(m[0].length)
  }else $('ideaWish').textContent=''
  rawIdea.value=value;refreshPantry();if(!value.trim())showIdeas()
 }
 const basePrompt=prompt.value
 function refreshPantry(){
  $('extraFood').hidden=!strict.checked
  const names=splitFood(basics.value).join(', ')
  $('basicNames').textContent=names||'Keine'
  const required=must.value.trim(),extras=optional.value.trim()
  const request=[
   strict.checked?'Nur Genanntes verwenden.':'Freie Auswahl, Extras erlaubt.',
   required&&'Pflichtzutaten – '+required,
   strict.checked&&names&&'Immer da, optional – '+names,
   strict.checked&&extras&&'Heute optional – '+extras,
   target.value&&target.value+' Personen'
  ].filter(Boolean).join('\n')
  prompt.value=basePrompt.slice(basePrompt.indexOf('Alle Pflichtzutaten'))+request
  const link=$('startIdeas')
  const hasFood=!!(required||(strict.checked&&extras))
  link.href='shortcuts://run-shortcut?name=Familio%20Rezeptideen'+(hasFood?'&input=text&text='+encodeURIComponent(request):'')
  $('sendInfo').textContent=hasFood?'Der Kurzbefehl sendet diese Angaben an ChatGPT. Danach hier die Vorschläge einfügen.':'Ohne Zutaten fragt der Kurzbefehl nach deinem Wunsch. Dann gelten die Siri-Standardzutaten.'
  if(rawIdea.value.trim())showIdeas(false)
 }
 $('startIdeas').onclick=e=>{
  refreshPantry()
  if(!target.reportValidity()){e.preventDefault();return}
  if($('startIdeas').href.length>1950){
   e.preventDefault()
   status.textContent='Die Liste ist sehr lang. Bitte kürze sie oder kopiere den Auftrag unten direkt in ChatGPT.'
  }
 }
 for(const field of [must,target,optional,strict])field.oninput=refreshPantry
 basics.oninput=()=>{
  try{localStorage.setItem(storageKey,basics.value)}catch{$('basicInfo').textContent='Speichern nicht möglich. Die Änderung gilt nur bis zum Neuladen.'}
  refreshPantry()
 }
 $('resetBasics').onclick=()=>{basics.value=basics.defaultValue;basics.oninput()}
 refreshPantry()
 function showIdeas(scroll=true){
  choices.replaceChildren()
  const text=rawIdea.value.replace(/\r/g,'').replace(/^```[^\n]*$/gm,'').trim()
  if(!text){status.textContent='Bitte eine Rezeptantwort einfügen.';return}
  const blocks=text.split(/^\s*(?:={3,}|-{3,})\s*$/m).filter(x=>x.trim())
  if(blocks.length>3){status.textContent='Bitte höchstens drei Rezepte einfügen.';return}
  const errors=[]
  const wanted=splitFood(must.value),allowed=[...wanted,...splitFood(optional.value)]
  if(strict.checked&&!allowed.length){status.textContent='Antwort erhalten. Trage oben deine vorhandenen Zutaten ein. Die Prüfung startet automatisch.';return}
  if(!target.validity.valid){status.textContent='Bitte 1 bis 24 Personen eingeben oder das Feld leeren.';return}
  for(const [i,block] of blocks.entries()){
   try{
    const r=parseIdea(block)
    const missing=wanted.filter(t=>!r.zutaten.some(z=>matchesIngredient(t,z[0])))
    if(target.value&&(pieces(r)||!r.time||r.portionen!==Number(target.value)))missing.push(target.value+' Portionen')
    if(missing.length){errors.push(r.titel+' – nicht gefunden: '+missing.join(', ')+'.');continue}
    if(strict.checked){
     const extra=pantryErrors(r,allowed)
     if(extra.length){errors.push(r.titel+' – außerhalb der Liste: '+extra.join(', ')+'.');continue}
    }
    if(r.notes.length)errors.push(r.titel+' – nur in der Anleitung, bitte separat einkaufen und anpassen: '+r.notes.join(', ')+'.')
    const desc=[r.time,r.portionen+(pieces(r)?' Stück':r.portionen===1?' Portion':' Portionen'),r.zutaten.length+' Zutaten'].filter(Boolean).join(' · ')
    choices.append(card(r.titel,desc,icon(r.titel),'›',()=>recipe(r)))
   }catch(e){errors.push('Rezept '+(i+1)+' – '+e.message)}
  }
  status.textContent=[choices.children.length?'Wähle ein Rezept und prüfe die Zutaten.':'Kein passender Vorschlag.',...errors].filter(Boolean).join(' ')
  if(scroll)status.scrollIntoView({block:'nearest'})
 }
 rawIdea.oninput=()=>{choices.replaceChildren();status.textContent=''}
 $('importIdea').onclick=()=>receiveIdeas(rawIdea.value)
 $('readIdea').onclick=async()=>{
  try{
   const value=await navigator.clipboard.readText()
   if(!value.includes('|')||!value.includes('#'))throw Error()
   receiveIdeas(value)
  }catch{ $('manualIdea').open=true;rawIdea.focus();status.textContent='Rezeptantwort bitte unten von Hand einfügen.' }
 }
 $('clearIdea').onclick=()=>{rawIdea.value='';must.value='';target.value='';optional.value='';$('ideaWish').textContent='';rawIdea.oninput();refreshPantry()}
 for(const s of slots)$('mSlot').add(new Option(s,s))
 function previewMeal(){
  const r=recipes.find(x=>x.id===$('mRecipe').value),box=$('mealInfo')
  $('mUnit').textContent=pieces(r)?'Stückzahl':'Portionen'
  $('mCount').max=pieces(r)?'9999':'24'
  $('ownMeal').hidden=!!r;$('mTitle').required=!r;box.replaceChildren()
  if(!r)return
  if(r.bild){const img=element('img','');img.alt='';img.src=r.bild;box.append(img)}
  if($('mCount').validity.valid)box.append(element('p',r.zutaten.map(z=>line(z,{portionen:+$('mCount').value},r)).join('\n')))
  box.append(r.anleitung)
 }
 function meal(m,d,s){
  currentM=m;$('mDay').value=d;$('mSlot').value=s;$('mTitle').value=m?.titel||''
  $('mRecipe').replaceChildren(new Option('Eigenes Gericht',''))
  for(const r of recipes)$('mRecipe').add(new Option(r.titel,r.id))
  $('mRecipe').value=m?.rezept||'';$('mCount').value=m?.portionen||4
  $('eraseMeal').hidden=!m||!writer;$('mNote').textContent=m?.uebertragen?'Bereits übertragen. Änderungen lassen die Einkaufsliste unverändert.':''
  previewMeal();$('mealDlg').showModal();$('mealDlg').scrollTop=0
 }
 $('mCount').oninput=previewMeal;$('mRecipe').onchange=()=>{
  const r=recipes.find(x=>x.id===$('mRecipe').value)
  if(pieces(r)||$('mCount').max==='9999')$('mCount').value=r?.portionen||4
  previewMeal()
 }
 $('mealForm').onsubmit=e=>{
  e.preventDefault()
  const rezept=$('mRecipe').value||null,titel=rezept?recipes.find(r=>r.id===rezept)?.titel:$('mTitle').value.trim()
  if(!titel)return alert('Bitte Gericht wählen oder eintragen.')
  perform(()=>save(false,currentM,{tag:$('mDay').value,mahlzeit:$('mSlot').value,titel,einheit:recipes.find(r=>r.id===rezept)?.einheit||'portionen',portionen:+$('mCount').value,rezept}))
 }
 $('eraseMeal').onclick=()=>{if(confirm('Mahlzeit entfernen? Die Einkaufsliste bleibt unverändert.'))perform(()=>save(false,currentM,null))}
 function basket(todo){
  for(const on of [true,false])$(on?'allFood':'noneFood').onclick=()=>$('checks').querySelectorAll('input').forEach(c=>c.checked=on)
  $('checks').replaceChildren()
  const groups=todo.sort((a,b)=>a.tag.localeCompare(b.tag)||slots.indexOf(a.mahlzeit)-slots.indexOf(b.mahlzeit)).map(m=>{
   const r=dish(m)
   $('checks').append(element('h2',short(m.tag)+' · '+r.titel))
   const inputs=r.zutaten.map(z=>{
    const l=element('label',''),c=element('input','');c.type='checkbox';c.checked=true;l.append(c,line(z,m,r));$('checks').append(l);return c
   })
   return {m,r,inputs}
  })
  $('basketDlg').showModal();$('basketDlg').scrollTop=0
  $('transfer').onclick=()=>perform(async()=>{
   const auswahl=groups.map(({m,r,inputs})=>({id:m.id,plan:m.revision,rezept:r.revision,wahl:inputs.flatMap((c,i)=>c.checked?[i]:[])})).filter(x=>x.wahl.length)
   if(!auswahl.length)return alert('Bitte mindestens eine Zutat auswählen.')
   if(demo){
    const copy=items.map(x=>({...x}))
    for(const a of auswahl){
     const m=meals.find(x=>x.id===a.id),r=dish(m)
     for(const i of a.wahl){
      const z=r.zutaten[i],produkt=z[0],unit=z[2],amount=qty(z,m,r)
      let item=copy.find(x=>!x.erledigt&&x.produkt.toLowerCase()===produkt.toLowerCase())
      if(!item){item={produkt,id:crypto.randomUUID(),erledigt:false,gruppe:'Automatisch'};copy.push(item)}
      const match=(item.menge||'0 '+unit).replace(',','.').match(/^([\d.]+)\s*(.*)$/)
      const base=u=>u==='Liter'?'ml':u==='kg'?'g':u||'Stück'
      const factor=u=>['Liter','kg'].includes(u)?1000:1
      if(!match||base(match[2])!==base(unit))throw Error('Einheiten bei '+produkt+' prüfen.')
      item.menge=(+match[1]*factor(match[2])+amount*factor(unit)).toLocaleString('de-DE',{useGrouping:false})+' '+base(unit)
     }
    }
    items=copy;for(const a of auswahl)meals.find(m=>m.id===a.id).uebertragen=true
   }else check(await db.rpc('plan_einkauf',{auswahl}))
   $('basketDlg').close();await Promise.all([loadItems(),loadFood()]);navigate('shop')
  })
 }
 for(const id of ['newMeal','addRecipe','templates','ideas','saveMeal','saveRecipe','moreFood'])$(id).hidden=!writer
 if(!writer)document.querySelectorAll('#mealForm input,#mealForm select,#recipeForm input,#recipeForm select,#recipeForm textarea').forEach(el=>el.disabled=true)
 $('cookSiri').hidden=demo||!writer
 $('cookUrl').value=url+'/rest/v1/rpc/siri_kueche';$('cookKey').value=key
 for(const flag of [true,false])$(flag?'cookNew':'cookOff').onclick=()=>perform(async()=>{
  if(!confirm('Der bisherige Küchen-Code wird ungültig. Fortfahren?'))return
  const code=check(await db.rpc('kueche_zugang',{aktivieren:flag}))
  $('cookCode').value=code||'';if(!flag)alert('Küchen-Code deaktiviert.')
 })
 for(const r of examples)$('samples').append(card(r.titel,'Vorlage',icon(r.titel),'＋',()=>recipe(r)))
 if(demo){
  recipes=examples.map((r,i)=>({...r,id:String(i)}))
  for(let i=0;i<7;i++)for(let j=0;j<3;j++){
   if((i+j)%4===3)continue
   const r=recipes[[i%2?3:0,i%2?2:1,i%2?1:2][j]]
   meals.push({id:crypto.randomUUID(),tag:shift(start,i),mahlzeit:slots[j],titel:r.titel,rezept:r.id,portionen:4})
  }
 }
}

function navigate(page){
 $('food').hidden=page!=='food'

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
  preparePush().catch(()=>{});db.channel('kalender').on('postgres_changes',{event:'*',schema:'public',table:'termine'},refresh).on('postgres_changes',{event:'*',schema:'public',table:'kalenderpersonen'},refresh).on('postgres_changes',{event:'*',schema:'public',table:'einkauf'},loadItems).on('postgres_changes',{event:'*',schema:'public',table:'aufgaben'},loadTasks).on('postgres_changes',{event:'*',schema:'public',table:'rezepte'},loadFood).on('postgres_changes',{event:'*',schema:'public',table:'essensplan'},loadFood).subscribe()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();loadItems();loadTasks();loadFood()}})
  setInterval(()=>{if(!document.hidden){refresh();loadItems();loadTasks();loadFood()}},60000)
  db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.reload()})
 }
 initFood();initTasks();openStart();render();await Promise.all([refresh(),loadItems(),loadTasks(),loadFood()]);$('note').textContent=$('sync').textContent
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
$('profile').onclose=()=>{$('cookCode').value='';clearTaskCode();forgetCode();$('token').value='';$('secret').hidden=true}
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
