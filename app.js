import {familyStore} from './family39.js?v=390'
import {shortcuts} from './personal.js?v=390'
import {setupGestures} from './gestures.js?v=390'
import {searchMatches,coincides,calendarDays,droppedTables} from './alltag.js?v=390'
import {monthlyUsage} from './review.js?v=390'
import {setupWidgets} from './widgets.js?v=390'
import {setupDocuments,ownDocuments,recoverDocuments} from './documents.js?v=390'
import {plans} from './plans.js?v=390'
import {gate} from './gate.js?v=390'
import {setupBaby} from './baby.js?v=390'
let baby
let openReview,openDocuments,planning,payments=async()=>[]
import {setupHousehold} from './household.js?v=390'
let household,foodSearch=()=>[],financeSearch=async()=>[]
import {receipts,logbook,prices,latestByStore,thresholds,keyFor} from './insights.js?v=390'
import {setupMembers} from './members.js?v=390'
let budgetWarnings=[]
import {periods,report,deadlineState,previousPeriod} from './reports.js?v=390'
import {parseReceipt,enhanceReceipt,suggestCategory,allocation} from './receipt.js?v=390'
let deadlineCount=0
import {setupFamily} from './family.js?v=390'
let familyHub
import * as offline from './offline-store.js?v=390'
import {tr,countLabel,locale,setupLanguage,onLanguageChange} from './i18n.js?v=390'
import {setup as setupScan, recognizePage, receiptLines} from "./scan.js?v=390"
import {createClient} from './sdk.js'
import {url,key} from './config.js'
let offlineOwner
const $=id=>document.getElementById(id)
const configured=/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)&&key.startsWith('sb_publishable_')&&!key.includes('HIER')
const db=configured?createClient(url,key,{auth:{detectSessionInUrl:false,storageKey:'familie-'+url}}):null
const formats=new Map()
onLanguageChange(()=>formats.clear())
function fmt(date,options){
 const key=JSON.stringify(options)
 if(!formats.has(key))formats.set(key,new Intl.DateTimeFormat(locale,{...options,timeZone:'UTC'}))
 return formats.get(key).format(date)
}
const iso=d=>d.toISOString().slice(0,10)
const shift=(day,n)=>iso(new Date(Date.parse(day)+n*86400000))
const berlinDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'})
const today=()=>berlinDate.format(new Date())
let selected=today(), events=[], demo=false,user,editId,editRev,writer,seq=0
// Nur unveränderte Beispieldaten lokalisieren, niemals frei eingegebene Texte.
const demoFields=new Map()
function registerExamples(rows,fields){
 for(const row of rows){
  const source=Object.fromEntries(fields.map(field=>[field,row[field]]))
  demoFields.set(row,()=>{for(const field of fields)row[field]=tr(source[field])})
  demoFields.get(row)()
 }
}
onLanguageChange(()=>{for(const update of demoFields.values())update()})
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
  input.checked=color===shade;input.setAttribute('aria-label',tr(name))
  label.append(input,circle(color));$('colors').append(label)
 }
 $('savePerson').textContent=person?tr('Änderung speichern'):tr('Person hinzufügen')
 $('deletePerson').hidden=$('resetPerson').hidden=!person
}
$('manage').onclick=()=>{memberForm();$('family').showModal()}
$('resetPerson').onclick=()=>memberForm()
async function changePerson(remove){
 const id=currentPerson
 const value={name:$('first').value.trim(),farbe:$('member').elements.farbe.value}
 if(!remove&&!value.name)return alert(tr('Bitte gib einen Vornamen ein.'))
 if(remove&&!confirm(tr('Profil entfernen? Zugeordnete Termine und Aufgaben bleiben für die ganze Familie erhalten.')))return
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
 if(!('serviceWorker' in navigator))return
 registration=await navigator.serviceWorker.register('./familio-sw.js',{scope:'./',updateViaCache:'none'})
}
const pushMessage=text=>{$('pushStatus').textContent=text}
async function pushState(){
 $('enable').hidden=$('disable').hidden=true
 pushMessage(tr('Verfügbarkeit wird geprüft …'))
 try{
  if(!registration)await preparePush()
  if(!registration?.pushManager||!('Notification' in window))return pushMessage(tr('Öffne Familio auf dem iPhone über das Symbol auf dem Home-Bildschirm. Dieses Browserfenster unterstützt kein Web Push.'))
  const sub=await registration.pushManager.getSubscription()
  familyHub?.device(sub)
  $('disable').hidden=!sub
  if(Notification.permission==='denied')return pushMessage(tr('Mitteilungen sind blockiert. Erlaube sie in den Geräteeinstellungen für Familio.'))
  const res=await db.rpc('familio_key')
  if(res.error||!res.data)return pushMessage(tr('Push ist im Projekt noch nicht eingerichtet. Siehe Abschnitt 2 der Update-Anleitung.'))
  publicKey=res.data
  $('enable').textContent=sub?tr('Anmeldung erneuern & testen'):tr('Auf diesem Gerät aktivieren')
  $('enable').hidden=false
  pushMessage((sub?tr('Gerät abonniert. '):'')+tr('Erinnerungen für Familientermine und Aufgaben, unabhängig vom Filter. Auf dem Sperrbildschirm erscheint ein allgemeiner Hinweis.'))
 }catch{pushMessage(tr('Push konnte nicht geladen werden. Öffne Familio über den Home-Bildschirm.'))}
}
$('enable').onclick=async()=>{
 $('enable').disabled=true
 try{
  if(await Notification.requestPermission()!=='granted')return pushMessage(tr('Erlaubnis für Mitteilungen fehlt.'))
  const reg=await navigator.serviceWorker.ready
  const raw=publicKey.replace(/-/g,'+').replace(/_/g,'/')
  const buf=Uint8Array.from(atob(raw),c=>c.charCodeAt(0))
  const old=await reg.pushManager.getSubscription()
  const sub=old||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:buf})
  try{check(await db.rpc('familio_abo',{daten:sub.toJSON(),aktiv:true}))}
  catch(e){if(!old)await sub.unsubscribe();throw e}
  await pushState();pushMessage(tr('Angemeldet. Eine Testmeldung sollte in ein bis zwei Minuten eintreffen.'))
 }catch(e){pushMessage(tr('Anmeldung fehlgeschlagen. ')+message(e))}
 finally{$('enable').disabled=false}
}
async function deactivate(){
 const sub=await registration?.pushManager.getSubscription()
 if(!sub)return
 try{await familyHub?.forget(sub);check(await db.rpc('familio_abo',{daten:sub.toJSON(),aktiv:false}))}
 finally{await sub.unsubscribe()}
}
$('disable').onclick=async()=>{try{await deactivate();await pushState();pushMessage(tr('Erinnerungen auf diesem Gerät deaktiviert.'))}catch(e){pushMessage(message(e))}}

// Startseite und Einkauf
let items=[], itemId=null, itemRev=null, view='start', shopTicket=0, shopError='', busy=false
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
// Zusammengesetzte Wörter, die sonst in der falschen Gruppe landen, zuerst prüfen.
const special=[
 ['Getränke',/saft\b|säfte|schorle|limonade|eistee|bier\b|\bwein\b|rotwein|weißwein/i],
 ['Vorrat',/tomatenmark|passierte|keks|chips|schokolade|marmelade/i],
 ['Haushalt',/spülmaschine|klopapier|toilettenpapier/i]
]
const category=x=>x.gruppe&&x.gruppe!=='Automatisch'?x.gruppe:(special.find(([,r])=>r.test(x.produkt))||categories.find(([,r])=>r.test(x.produkt)))[0]
function groupLabels(){
 $('group').replaceChildren(...['Automatisch',...categories.map(c=>c[0])].map(name=>new Option(tr(name),name)))
}
onLanguageChange(groupLabels)
groupLabels()
let loadFood=async()=>{}
function initFood(){
 const slots=['Frühstück','Mittagessen','Abendessen'], icons=['☕','☀️','🌙']
 const units=['Stück','g','kg','ml','Liter','Packung','Dose','Flasche','Becher','Bund','Tüte','EL','TL','Prise']
 const examples=()=>[
 ['Beeren-Porridge',[['Haferflocken',200,'g'],['Milch',600,'ml'],['Beeren',250,'g']],'Haferflocken in der Milch unter Rühren fünf Minuten köcheln. Mit frischen Beeren servieren.'],
 ['Spaghetti Napoli',[['Spaghetti',400,'g'],['Passierte Tomaten',500,'g'],['Zwiebel',1,'Stück'],['Olivenöl',20,'ml']],'Die Zwiebel würfeln und in Öl anschwitzen. Tomaten zugeben und 15 Minuten köcheln lassen. Spaghetti nach Packungsangabe garen und mit der Sauce mischen.'],
 ['Ofengemüse mit Feta',[['Kartoffeln',600,'g'],['Paprika',2,'Stück'],['Feta',200,'g'],['Olivenöl',30,'ml']],'Kartoffeln klein schneiden, mit Öl mischen und bei 200 °C 20 Minuten backen. Paprika und Feta zugeben und weitere 20 Minuten garen.'],
 ['Tomatenbrot',[['Tomaten',4,'Stück'],['Brot',400,'g'],['Olivenöl',20,'ml']],'Brot rösten, Tomaten würfeln, darauf verteilen und mit Öl beträufeln.']
 ].map(([titel,zutaten,anleitung])=>({titel:tr(titel),zutaten:zutaten.map(([name,n,u])=>[tr(name),n,u]),anleitung:tr(anleitung),portionen:4}))
 const monday=d=>shift(d,-((new Date(d).getUTCDay()+6)%7))
 const short=d=>fmt(new Date(d),{day:'numeric',month:'short'})
 const icon=t=>/porridge|beeren/i.test(t)?'🫐':/spaghetti|pasta/i.test(t)?'🍝':/gemüse/i.test(t)?'🥕':/brot/i.test(t)?'🍅':'🍽️'
 let start=monday(today()), recipes=[], meals=[], ticket=0, currentR,currentM,photo,photoTicket=0,pending=false,ready=demo,book=false
 const dish=m=>recipes.find(r=>r.id===m?.rezept)
 const pieces=r=>r?.einheit==='stueck'
 const qty=(z,m,r)=>Math.max(.001,Math.round(z[1]*1000*m.portionen/r.portionen)/1000)
 const line=(z,m,r)=>qty(z,m,r).toLocaleString(locale)+' '+tr(z[2])+' '+z[0]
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
  $('menuToday').textContent=now.map(m=>dish(m)?.titel||m.titel).join(' · ')||tr('Was gibt es heute?')
  $('weekView').hidden=book;$('book').hidden=!book
  $('recipeTab').className=book?'chosen':'';markNav();$('weekTab').className=book?'':'chosen'
  $('spanWeek').textContent=short(start)+' – '+short(shift(start,6))
  const todo=these.filter(m=>m.rezept&&!m.uebertragen&&dish(m))
  $('toShop').hidden=!writer;$('toShop').disabled=!ready||!todo.length
  $('toShop').textContent=todo.length?tr('Zutaten übernehmen · ')+countLabel(todo.length,'Rezept'):tr('Keine offenen Rezeptzutaten')
  $('toShop').onclick=()=>basket(todo)
  $('daysFood').replaceChildren()
  for(let i=0;i<7;i++){
   const day=shift(start,i), box=element('div','','foodDay panel'+(day===today()?' current':''))
   const h=element('h2',(day===today()?tr('Heute · '):'')+fmt(new Date(day),{weekday:'long'}))
   h.append(element('span',short(day)));box.append(h)
   slots.forEach((s,j)=>{
    const m=these.find(x=>x.tag===day&&x.mahlzeit===s),r=dish(m)
    const b=card(m?r?.titel||m.titel:tr(s),m?tr(s)+' · '+m.portionen+(pieces(m)?tr(' Stück'):tr(' Pers.'))+(m.uebertragen?tr(' · übertragen'):''):'',icons[j],m?'›':writer?'＋':'',()=>meal(m,day,s),r?.bild)
    if(!m)b.classList.add('emptyMeal')
    b.disabled=!ready||(!m&&!writer);box.append(b)
   });$('daysFood').append(box)
  }
  $('myRecipes').replaceChildren()
  const q=$('findFood').value.trim().toLowerCase()
  for(const r of recipes.filter(r=>r.titel.toLowerCase().includes(q)))$('myRecipes').append(card(r.titel,r.portionen+(pieces(r)?tr(' Stück'):tr(' Pers.'))+' · '+r.zutaten.length+tr(' Zutaten'),icon(r.titel),'›',()=>recipe(r),r.bild))
  if(!$('myRecipes').childElementCount)$('myRecipes').append(element('p',q?tr('Kein Treffer.'):tr('Hier ist Platz für eure Lieblingsgerichte.')))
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
   meals=rows;recipes=ids.map(x=>cache.get(x.revision)).filter(Boolean).sort((a,b)=>a.titel.localeCompare(b.titel,locale))
   ready=true;$('foodErr').textContent=''
  }catch(e){if(ticket!==t)return;ready=false;$('foodErr').textContent=tr('Küche nicht erreichbar. Verbindung und SQL-Update 06 prüfen.')}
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
  try{await fn()}catch(e){alert(e.code==='23505'?tr('Diese Mahlzeit ist schon geplant.'):e.code==='23503'?tr('Das Rezept ist noch im Essensplan verknüpft.'):message(e)||tr('Verbindung prüfen.'));await loadFood()}
  finally{pending=false}
 }
 async function save(isRecipe,prev,data,shopping=null){
  let saved
  const table=isRecipe?'rezepte':'essensplan'
  if(demo){
   const all=isRecipe?recipes:meals
   if(isRecipe&&prev&&data&&pieces(prev)!==pieces(data)&&meals.some(m=>m.rezept===prev.id))throw new DisplayError(tr('Das Rezept ist bereits eingeplant. Bitte als neues Rezept anlegen.'))
   if(!data&&isRecipe&&meals.some(m=>m.rezept===prev.id))throw {code:'23503'}
   if(data&&!isRecipe&&meals.some(m=>m.id!==prev?.id&&m.tag===data.tag&&m.mahlzeit===data.mahlzeit))throw {code:'23505'}
   if(!data)all.splice(all.indexOf(prev),1)
   else if(prev){demoFields.delete(prev);Object.assign(prev,data)}
   else {
    saved={...data,id:crypto.randomUUID()}
    all.push(saved)
   }
  }else{
   const t=db.from(table)
   const op=prev?(data?t.update(data):t.delete()).eq('id',prev.id).eq('revision',prev.revision):t.insert(data)
   saved=check(await op.select('id,revision'))[0]
   if(!saved)throw new DisplayError(tr('Eintrag geändert. Bitte neu öffnen.'))
  }
  $(isRecipe?'recipeDlg':'mealDlg').close()
  if(!isRecipe&&data)start=monday(data.tag)
  if(shopping){
   $('recipeDlg').close()
   book=false
   if(shopping.wahl.length){
    try{
     await transferFood([{id:saved.id,plan:saved.revision,rezept:shopping.revision,wahl:shopping.wahl}])
    }catch(error){
     alert(tr('Mahlzeit gespeichert. Einkaufsliste im Wochenplan prüfen und bei Bedarf über „Zutaten übernehmen“ erneut versuchen. ')+message(error))
    }
    await loadItems()
   }
  }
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
  $('rCountLabel').textContent=pcs?tr('Stückzahl'):tr('Portionen')
  $('rMinus').setAttribute('aria-label',pcs?tr('Ein Stück weniger'):tr('Eine Portion weniger'))
  $('rPlus').setAttribute('aria-label',pcs?tr('Ein Stück mehr'):tr('Eine Portion mehr'))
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
   $('scaleStatus').textContent=count.value===''?tr('Bitte die Anzahl eingeben.'):tr('Bitte eine ganze Zahl von 1 bis ')+count.max+tr(' eingeben.')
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
   tr('Mengen für ')+servings+(unit.value==='stueck'?tr(' Stück.'):servings===1?tr(' Portion.'):tr(' Portionen.'))+tr(' Speichern ändert das Grundrezept.'):
   tr('Die Zutatenmengen bleiben gleich.')
 }
 count.oninput=count.onchange=rescale
 scale.onchange=()=>{amounts().forEach(anchor);rescale()}
 for(const step of [-1,1])$(step<0?'rMinus':'rPlus').onclick=()=>{
  count.value=Math.max(1,Math.min(+count.max,servings+step));rescale()
 }
 function ingredient(z=['',1,'Stück']){
  const box=element('div',''),label=element('label',''),a=element('input',''),b=element('input',''),u=element('select',''),del=element('button','×')
  a.placeholder=tr('Zutat');a.value=z[0];a.maxLength=90;a.required=true;a.pattern='.*\\S.*'
  b.type='number';b.min='.001';b.max='100000';b.step='.001';b.required=true;b.value=z[1];b.inputMode='decimal'
  anchor(b);b.oninput=()=>anchor(b)
  for(const unit of units)u.add(new Option(tr(unit),unit))
  u.value=z[2];del.type='button';del.onclick=()=>box.remove()
  ;[a,b,u,del].forEach((el,i)=>{el.disabled=!writer;el.setAttribute('aria-label',[tr('Produkt'),tr('Menge'),tr('Einheit'),tr('Zutat entfernen')][i])})
  label.append(a,b,u);box.append(label,del);$('ingredientRows').append(box)
 }
 function showPhoto(data){
  photo=data;$('rPhoto').hidden=!photo;$('noPhoto').hidden=!photo||!writer
  if(photo)$('rPhoto').src=photo;else $('rPhoto').removeAttribute('src')
 }
 foodSearch=async()=>{
  const all=demo?meals:[]
  if(!demo)for(let i=0;;i+=500){
   const page=check(await db.from('essensplan').select('id,titel,tag').order('id').range(i,i+499))
   all.push(...page)
   if(page.length<500)break
  }
  return [
  ...recipes.map(r=>({title:r.titel,detail:tr('Rezept'),extra:r.zutaten.map(z=>z[0]).join(' '),go:()=>recipe(r)})),
  ...all.map(m=>({title:m.titel,detail:tr('Mahlzeit')+' · '+m.tag,go:()=>{$('foodLink').click();changeWeek(m.tag)}}))
  ]
 }
 function recipe(r){
  $("scanNote").hidden=true
  currentR=r?.id?r:null;photoTicket++;$('saveRecipe').disabled=false
  $('planRecipe').hidden=!currentR||!writer
  $('planRecipe').disabled=false
  $('planRecipe').textContent=tr('In den Wochenplan')
  $('recipeHead').textContent=currentR?tr('Rezept'):tr('Neues Rezept')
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
  }catch{alert(tr('Bitte ein anderes Foto wählen.'))}finally{URL.revokeObjectURL(src);if(t===photoTicket)$('saveRecipe').disabled=false}
 }
 $('moreFood').onclick=()=>ingredient()
 $("scanStart").hidden=!writer;if(writer)setupScan(recipe)
 $('addRecipe').onclick=()=>recipe()
 $('recipeForm').onsubmit=e=>{
  e.preventDefault()
  rescale()
  const zutaten=[...$('ingredientRows').children].map(row=>{const [a,b,u]=row.querySelectorAll('input,select');return [a.value.trim(),Number(b.value),u.value]})
  if(!zutaten.length||zutaten.length>40||!$('rTitle').value.trim())return alert(tr('Titel und 1 bis 40 Zutaten eintragen.'))
  if(!$('saveRecipe').disabled)perform(()=>save(true,currentR,{titel:$('rTitle').value.trim(),einheit:unit.value,portionen:+$('rCount').value,zutaten,anleitung:$('rSteps').value,bild:photo}))
 }
 $('eraseRecipe').onclick=()=>{if(confirm(tr('Rezept löschen?')))perform(()=>save(true,currentR,null))}
 for(const s of slots)$('mSlot').add(new Option(tr(s),s))
 let directRecipe=null
 function markEdited(){
  $('planRecipe').disabled=true
  $('planRecipe').textContent=tr('Vor dem Einplanen Änderungen speichern')
 }
 $('recipeForm').oninput=markEdited
 $('recipeForm').addEventListener('click',e=>{
  if(e.target.matches('#moreFood,#noPhoto,#rPlus,#rMinus,#ingredientRows button'))markEdited()
 })
 $('planRecipe').onclick=()=>{
  const day=start<=today()&&today()<=shift(start,6)?today():start
  const slot=['Abendessen','Mittagessen','Frühstück'].find(s=>!meals.some(m=>m.tag===day&&m.mahlzeit===s))
  meal(null,day,slot||'Abendessen',currentR)
 }
 const selectedFood=()=>Array.from($('planChecks').querySelectorAll('input:checked'),c=>Number(c.value))
 function updateSelection(){
  const n=selectedFood().length
  $('toggleFood').textContent=n===directRecipe.zutaten.length?tr('Alle abwählen'):tr('Alle wählen')
  $('selectionNote').textContent=n?n+tr(' von ')+directRecipe.zutaten.length+tr(' ausgewählt. Danach gilt die Mahlzeit als übertragen.'):tr('Nur die Mahlzeit wird geplant. Wähle aus, was du einkaufen möchtest.')
  $('saveMeal').textContent=n?tr('Einplanen und Einkauf ergänzen'):tr('Einplanen')
 }
 $('planChecks').onchange=updateSelection
 $('toggleFood').onclick=()=>{
  const select=selectedFood().length!==directRecipe.zutaten.length
  for(const c of $('planChecks').querySelectorAll('input'))c.checked=select
  updateSelection()
 }
 function previewMeal(){
  const r=directRecipe||recipes.find(x=>x.id===$('mRecipe').value),box=$('mealInfo')
  $('mUnit').textContent=pieces(r)?tr('Stückzahl'):tr('Portionen')
  $('mCount').max=pieces(r)?'9999':'24'
  $('ownMeal').hidden=!!r;$('mTitle').required=!r;box.replaceChildren()
  if(!r)return
  if(directRecipe){
   const selected=selectedFood()
   $('planChecks').replaceChildren()
   r.zutaten.forEach((z,i)=>{
    const label=element('label',''),input=element('input','')
    input.type='checkbox'
    input.value=i
    input.checked=selected.includes(i)
    label.append(input,$('mCount').validity.valid?line(z,{portionen:+$('mCount').value},r):z[0])
    $('planChecks').append(label)
   })
   updateSelection()
   return
  }
  if(r.bild){const img=element('img','');img.alt='';img.src=r.bild;box.append(img)}
  if($('mCount').validity.valid)box.append(element('p',r.zutaten.map(z=>line(z,{portionen:+$('mCount').value},r)).join('\n')))
  box.append(r.anleitung)
 }
 function meal(m,d,s,source=null){
  directRecipe=source
  $('planShop').hidden=!source
  $('planChecks').replaceChildren()
  $('mRecipe').disabled=!!source||!writer
  $('saveMeal').textContent=tr('Plan speichern')
  currentM=m;$('mDay').value=d;$('mSlot').value=s;$('mTitle').value=m?.titel||''
  $('mRecipe').replaceChildren(new Option(tr('Eigenes Gericht'),''))
  for(const r of source?[source]:recipes)$('mRecipe').add(new Option(r.titel,r.id))
  $('mRecipe').value=source?.id||m?.rezept||'';$('mCount').value=source?.portionen||m?.portionen||4
  $('eraseMeal').hidden=!m||!writer;$('mNote').textContent=m?.uebertragen?tr('Bereits übertragen. Änderungen lassen die Einkaufsliste unverändert.'):''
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
  if(!titel)return alert(tr('Bitte Gericht wählen oder eintragen.'))
  if(directRecipe&&dish({rezept})?.revision!==directRecipe.revision)return alert(tr('Rezept geändert. Bitte erneut öffnen.'))
  const shopping=directRecipe?{revision:directRecipe.revision,wahl:selectedFood()}:null
  perform(()=>save(false,currentM,{tag:$('mDay').value,mahlzeit:$('mSlot').value,titel,einheit:recipes.find(r=>r.id===rezept)?.einheit||'portionen',portionen:+$('mCount').value,rezept},shopping))
 }
 $('eraseMeal').onclick=()=>{if(confirm(tr('Mahlzeit entfernen? Die Einkaufsliste bleibt unverändert.')))perform(()=>save(false,currentM,null))}
 async function transferFood(auswahl){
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
      if(!match||base(match[2])!==base(unit))throw new DisplayError(tr('Einheiten bei ')+produkt+tr(' prüfen.'))
      item.menge=(+match[1]*factor(match[2])+amount*factor(unit)).toLocaleString('de-DE',{useGrouping:false})+' '+base(unit)
     }
    }
    items=copy;for(const a of auswahl)meals.find(m=>m.id===a.id).uebertragen=true
   }else check(await db.rpc('plan_einkauf',{auswahl}))
 }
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
   if(!auswahl.length)return alert(tr('Bitte mindestens eine Zutat auswählen.'))
   await transferFood(auswahl)
   $('basketDlg').close();await Promise.all([loadItems(),loadFood()]);navigate('shop')
  })
 }
 for(const id of ['newMeal','addRecipe','templates','saveMeal','saveRecipe','moreFood'])$(id).hidden=!writer
 if(!writer)document.querySelectorAll('#mealForm input,#mealForm select,#recipeForm input,#recipeForm select,#recipeForm textarea').forEach(el=>el.disabled=true)
 $('cookSiri').hidden=demo||!writer
 $('cookUrl').value=url+'/rest/v1/rpc/siri_kueche';$('cookKey').value=key
 for(const flag of [true,false])$(flag?'cookNew':'cookOff').onclick=()=>perform(async()=>{
  if(!confirm(tr('Der bisherige Küchen-Code wird ungültig. Fortfahren?')))return
  const code=check(await db.rpc('kueche_zugang',{aktivieren:flag}))
  $('cookCode').value=code||'';if(!flag)alert(tr('Küchen-Code deaktiviert.'))
 })
 function templates(){
  $('samples').replaceChildren(...examples().map(r=>card(r.titel,tr('Vorlage'),icon(r.titel),'＋',()=>recipe(r))))
 }
 templates()
 onLanguageChange(()=>{
  for(const opt of $('mSlot').options)opt.textContent=tr(opt.value)
  templates()
  draw()
 })
 if(demo){
  recipes=examples().map((r,i)=>({...r,id:String(i)}))
  recipes.forEach((row,i)=>demoFields.set(row,()=>Object.assign(row,examples()[i])))
  for(let i=0;i<7;i++)for(let j=0;j<3;j++){
   if((i+j)%4===3)continue
   const r=recipes[[i%2?3:0,i%2?2:1,i%2?1:2][j]]
   meals.push({id:crypto.randomUUID(),tag:shift(start,i),mahlzeit:slots[j],titel:r.titel,rezept:r.id,portionen:4})
  }
 }
}

let refreshCashHome
const extraPages=[...document.querySelectorAll('[data-page38]')]
let activeExtra='',returning=false
const trail=[]
function currentTab(){
 return activeExtra||{start:'goStart',home:'goCal',tasks:'goTasks',shop:'goShop',food:$('recipeTab').classList.contains('chosen')?'goRecipes':'goFood',money:'goMoney',baby:'goBaby'}[view]
}
function backPage(){
 const previous=trail.pop()
 returning=true
 try{ $(previous?.tab||'goStart').click() }finally{returning=false}
 if(previous)window.scrollTo(0,previous.scroll)
}
for(const button of document.querySelectorAll('.back38'))button.onclick=backPage
function navigate(page,tab=''){
 const previous=currentTab()
 if(page==='start')trail.length=0
 else if(view!=='moreMenu'&&!returning&&(view!==page||activeExtra!==tab)&&previous){
  trail.push({tab:previous,scroll:window.scrollY})
  if(trail.length>24)trail.shift()
 }
 for(const section of extraPages){
  if(!section.hidden&&(section.id!==page||activeExtra!==tab)){
   section.dispatchEvent(new Event('pageleave'))
  }
  section.hidden=section.id!==page
 }
 activeExtra=tab
 if(view==='baby'&&page!=='baby')baby.leave()
 $('baby').hidden=page!=='baby'
 if(page!=='baby')$('goNew').hidden=!writer
 $('money').hidden=page!=='money'
 $('money').classList.toggle('contracts38',tab==='goContracts')
 if(tab==='goContracts')$('contracts').open=true
 $('tabs').hidden=false
 $('food').hidden=page!=='food'

 view=page
 if(page==='start')refreshCashHome?.()
 for(const [id,btn] of [['start','goStart'],['home','goCal'],['tasks','goTasks'],['shop','goShop']]){
  $(id).hidden=id!==page
  if(page===id)$(btn).setAttribute('aria-current','page')
  else $(btn).removeAttribute('aria-current')
 }
 markNav()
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
 select.replaceChildren(new Option(tr('Alle'),''),...people.map(p=>new Option(p.name,p.id)))
 if(people.some(p=>p.id===value))select.value=value
}
function taskRow(t,d){
 const row=element('div','','lineItem taskRow'+(t.erledigt?' done':''))
 const tick=element('button',t.erledigt?'✓':'','tick')
 tick.disabled=!writer;tick.setAttribute('aria-label',t.titel+(t.erledigt?tr(' wieder öffnen'):tr(' abhaken')))
 tick.setAttribute('aria-pressed',String(t.erledigt));tick.onclick=()=>taskWrite('toggle',t)
 const btn=element(writer?'button':'div','','taskBody'),p=personFor(t)
 const title=element('b',t.titel)
 const meta=element('span','','taskMeta')
 const date=!t.tag?tr('Ohne Datum'):t.tag===d?tr('Heute'):t.tag===shift(d,1)?tr('Morgen'):fmt(new Date(t.tag),{day:'numeric',month:'short',...(d.slice(0,4)!==t.tag.slice(0,4)?{year:'numeric'}:{})})
 meta.append(circle(p?.farbe||'#958fb2'),element('span',(p?.name||tr('Alle'))+' · '+date+(t.zeit?' · '+t.zeit.slice(0,5):'')))
 btn.append(title,meta)
 if(t.prioritaet!=='Normal')btn.append(element('span',tr(t.prioritaet),t.prioritaet==='Hoch'?'urgent':'low'))
 if(t.vorlauf!=null&&!t.erledigt)btn.append(element('span',tr('Erinnerung'),'notify'))
 if(writer)btn.onclick=()=>taskForm(t)
 row.append(tick,btn);return row
}
function drawTasks(){
 familyHub?.drawAlerts()
 const d=today(), now=d+' '+berlinTime(), late=t=>dueKey(t)<now
 const pri={Hoch:0,Normal:1,Niedrig:2}
 const sorted=tasks.slice().sort((a,b)=>dueKey(a).localeCompare(dueKey(b))||pri[a.prioritaet]-pri[b.prioritaet]||a.titel.localeCompare(b.titel,locale))
 const open=sorted.filter(t=>!t.erledigt)
 navCount('goTasks',taskError?0:open.length)
 taskOptions($('taskFilter'),$('taskFilter').value)
 const chosen=sorted.filter(t=>!$('taskFilter').value||t.person===$('taskFilter').value)
 const pending=chosen.filter(t=>!t.erledigt)
 $('openCount').textContent=pending.length+tr(' offen')
 $('taskSub').textContent=pending.filter(late).length+tr(' überfällig · ')+chosen.filter(t=>t.erledigt).length+tr(' erledigt')
 $('taskState').textContent=tr(taskError)
 $('taskList').replaceChildren()
 for(const b of $('taskModes').children){
  b.classList.toggle('chosen',b.dataset.mode===taskMode)
  b.setAttribute('aria-pressed',String(b.dataset.mode===taskMode))
 }
 const groups=taskMode==='done'?[[tr('Erledigt'),chosen.filter(t=>t.erledigt).reverse()]]:
 [[tr('Überfällig'),pending.filter(t=>late(t)&&(taskMode==='open'||t.tag===d))],[tr('Heute'),pending.filter(t=>t.tag===d&&!late(t))]]
 if(taskMode==='open')groups.push([tr('Demnächst'),pending.filter(t=>t.tag>d)],[tr('Ohne Datum'),pending.filter(t=>!t.tag)])
 for(const [name,rows] of groups)if(rows.length){
  const box=element('section','','goods'+(name===tr('Überfällig')?' late':''))
  box.append(element('h3',name+' · '+rows.length),...rows.map(t=>taskRow(t,d)));$('taskList').append(box)
 }
 if(!$('taskList').children.length&&!taskError)$('taskList').append(element('p',taskMode==='done'?tr('Noch keine erledigten Aufgaben.'):tr('Hier ist gerade nichts zu tun.'),'empty'))
 summary31('tasks',tr(taskError)||open.length+tr(' offen'),open[0]?.titel)
 $('taskHome').replaceChildren(...open.slice(0,2).map(t=>taskRow(t,d)))
 $('taskLink').textContent=tr('Alle ansehen (')+open.length+') →'
 if(!open.length||taskError)$('taskHome').append(element('p',tr(taskError)||tr('Keine offenen Aufgaben.')))
 if(open.length&&late(open[0]))$('taskHome').prepend(element('strong',open.filter(late).length+tr(' überfällig'),'urgent'))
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
 $('taskHint').textContent=!day?tr('Datum optional. Wähle einen Tag für Uhrzeit und Wiederholung.'):!$('taskTime').value?tr('Wähle eine Uhrzeit für eine Erinnerung.'):$('taskRepeat').value!=='0'?tr('Jede Wiederholung wird einzeln gespeichert.'):tr('Änderungen gelten nur für diese Aufgabe.')
}
for(const id of ['taskDate','taskTime','taskRepeat'])$(id).onchange=taskFields
function taskForm(t){
 taskEdit=t||null
 $('taskForm').reset()
 $('taskHeading').textContent=t?tr('Aufgabe bearbeiten'):tr('Neue Aufgabe')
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
   if(!data.titel)return alert(tr('Bitte gib einen Titel ein.'))
   const step=Number($('taskRepeat').value)
   const rows=Array.from({length:step?Number($('taskCount').value):1},(_,i)=>({...data,tag:step?shift(data.tag,i*step):data.tag}))
   if(demo){
    if(t){demoFields.delete(t);Object.assign(t,data)}
    else tasks.push(...rows.map(x=>({...x,id:crypto.randomUUID(),erledigt:false})))
   }else if(t)check(await db.from('aufgaben').update(data).eq('id',t.id).eq('revision',t.revision).select().single())
   else check(await db.from('aufgaben').insert(rows))
   if(!t){taskMode='open';$('taskFilter').value=''}
  }else if(action==='toggle'){
   if(demo)t.erledigt=!t.erledigt
   else check(await db.from('aufgaben').update({erledigt:!t.erledigt}).eq('id',t.id).eq('erledigt',t.erledigt).select().single())
  }else{
   if(!confirm(tr('Diese Aufgabe für alle löschen?')))return
   if(demo)tasks=tasks.filter(x=>x.id!==t.id)
   else check(await db.from('aufgaben').delete().eq('id',t.id).eq('revision',t.revision).select().single())
  }
  if(action!=='toggle')$('taskDialog').close()
 }catch(e){alert(e.code==='PGRST116'?tr('Die Aufgabe wurde inzwischen geändert oder gelöscht. Bitte schließe das Fenster und öffne sie neu.'):tr('Änderung fehlgeschlagen. ')+message(e))}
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
 if(!confirm(tr('Ein bisheriger Aufgaben-Code wird ungültig. Fortfahren?')))return
 try{
  const code=check(await db.rpc('aufgabe_zugang',{aktivieren:id==='taskGenerate'}))
  clearTaskCode()
  if(code){$('taskCode').value=code;$('taskCodeBox').hidden=false}
  else alert(tr('Aufgaben-Code widerrufen.'))
 }catch(e){error(e)}
}
function initTasks(){
 $('taskAdd').hidden=!writer;$('taskSiri').hidden=demo||!writer
 $('taskUrl').value=url+'/rest/v1/rpc/siri_aufgabe';$('taskKey').value=key
 if(demo)tasks=['Altglas wegbringen','Sporttasche packen','Wochenmarkt besuchen','Pflanzen gießen','Bücher zurückgeben','Fotos sortieren'].map((titel,i)=>({id:String(i),titel,person:[null,'3','1','2','3',null][i],tag:i===5?null:shift(today(),[-1,0,1,1,3,0][i]),zeit:[null,null,'09:00','17:00',null,null][i],vorlauf:i===2?15:null,prioritaet:i===0?'Hoch':i===5?'Niedrig':'Normal',erledigt:false}))
}

$('goNew').onclick=()=>{
 if(view==='baby')return baby.add()
 const order={home:['newEvent','newTask'],tasks:['newTask','newEvent'],shop:['newItem','newReceipt'],
  money:['newMoney','newReceipt'],food:$('book').hidden?['newMeal','newDish']:['newDish','newMeal']}
 const priority=$('smartPlus').checked?order[view]||[]:[]
 const grid=$('newMenu').querySelector('.tileGrid')
 const buttons=[...grid.children]
 const first=buttons.filter(b=>priority.includes(b.id)&&!b.hidden&&!b.classList.contains('omit22'))
 if(first.length){
  grid.prepend(...first)
  $('newMenu').addEventListener('close',()=>grid.append(...buttons),{once:true})
 }
 $('newMenu').showModal()
}
$('newEvent').onclick=()=>{
 $('newMenu').close()
 if(view!=='home')jump(today())
 editor()
}
$('newItem').onclick=()=>{$('newMenu').close();navigate('shop');productForm()}
$('detailsBtn').onclick=()=>productForm()
function dashboard(){
 const d=today()
 $('dayStamp').textContent=fmt(new Date(d),{weekday:'long',day:'numeric',month:'long'})+(demo?tr(' · Demo'):'')
 $('greet').textContent=tr('Hallo, ')+user.name+'!'
 $('week').replaceChildren()
 for(let n=0;n<7;n++){
  const day=shift(d,n),b=element('button','')
  const label=fmt(new Date(day),{weekday:'short'}).replace('.','')
  b.append(element('span',label),element('b',Number(day.slice(-2))))
  if(events.some(e=>onDay(e,day)))b.classList.add('planned')
  b.setAttribute('aria-label',tr('Kalender öffnen · ')+day)
  b.onclick=()=>jump(day);$('week').append(b)
 }
 const week=calendarDays(events,d,7,shift)
 const upcoming=$('weekAhead')
 upcoming.replaceChildren(element('h2',tr('Nächste sieben Tage')))
 for(let n=0;n<7;n++){
  const day=shift(d,n)
  const entries=week.get(day)
  if(!entries.length)continue
  const b=element('button','','aheadDay')
  const label=fmt(new Date(day),{weekday:'short',day:'numeric',month:'numeric'})
  b.append(element('strong',label),element('span',entries.slice(0,3).map(e=>(e.ganztags?'':e.zeit.slice(0,5)+' · ')+e.titel).join('\n')+(entries.length>3?'\n＋ '+(entries.length-3):'')),element('b','›'))
  b.onclick=()=>jump(day)
  upcoming.append(b)
 }
 if(upcoming.children.length===1)upcoming.append(element('p',tr('Keine Termine in den nächsten sieben Tagen.')))
 const daily=week.get(d)
 $('agendaCount').textContent=' · '+daily.length
 summary31('calendar',countLabel(daily.length,'Termin'),daily[0]?.titel)
 $('agenda').replaceChildren()
 if(!daily.length)$('agenda').append(element('p',tr('Heute ist noch kein Termin eingetragen.'),'empty'))
 for(const e of daily.slice(0,3)){
  const b=element('button','','card'),info=element('div','')
  b.style.setProperty('--dot',eventColor(e))
  info.append(element('b',e.titel),element('span',[personFor(e)?.name||tr('Alle'),e.ort||tr(e.art),range(e)].filter(Boolean).join(' · ')))
  b.append(element('strong',e.ganztags?tr('ganztags'):e.zeit.slice(0,5)),info,element('span','›'))
  b.onclick=()=>jump(d);$('agenda').append(b)
 }
 if(daily.length>3){
  const more=element('button',tr('Weitere Termine (')+(daily.length-3)+')');more.onclick=()=>jump(d);$('agenda').append(more)
 }
 drawItems()
}
function itemRow(x){
 const r=element('div','','lineItem'+(x.erledigt?' done':''))
 const tick=element('button',x.erledigt?'✓':'','tick')
 tick.setAttribute('aria-label',x.produkt+(x.erledigt?tr(' wieder öffnen'):tr(' abhaken')))
 tick.setAttribute('aria-pressed',String(x.erledigt))
 tick.disabled=!writer;tick.onclick=()=>saveItem('toggle',x)
 const label=element(writer?'button':'div','','itemName')
 label.append(element('span',x.produkt))
 if(x.menge)label.append(element('em',x.menge))
 if(writer){label.append(element('span','›','arrow'));label.onclick=()=>productForm(x)}
 r.append(tick,label);return r
}
function suggestItems(){
 const box=$('similarItems'),field=$('quickName')
 const q=field.value.trim()
 box.replaceChildren();box.hidden=true
 if(!writer||q.length<2||shopError)return
 const found=searchMatches(items.filter(i=>!i.erledigt),q,x=>x.produkt)
 if(!found.length)return
 box.hidden=false
 box.append(element('small',tr('Schon auf der Liste · zum Bearbeiten antippen')))
 for(const x of found.slice(0,4)){
  const b=element('button',[x.produkt,x.menge].filter(Boolean).join(' · '))
  b.onclick=()=>productForm(x)
  box.append(b)
 }
}
$('quickName').oninput=suggestItems
function drawItems(){
 suggestItems()
 const open=items.filter(x=>!x.erledigt),done=items.filter(x=>x.erledigt)
 navCount('goShop',shopError?0:open.length)
 $('totals').textContent=shopError?tr('Liste nicht aktuell'):open.length+tr(' offen · ')+done.length+tr(' gekauft')
 summary31('shopping',$('totals').textContent,open[0]?.produkt)
 $('meter').max=items.length||1;$('meter').value=done.length
 $('shortList').replaceChildren(...open.slice(0,3).map(itemRow))
 $('groups').replaceChildren()
 $('shoppingState').textContent=tr(shopError)||open.length+tr(' offen · ')+done.length+tr(' gekauft')
 if(!open.length){
  const msg=tr(shopError)||(done.length?tr('Alles eingekauft!'):tr('Noch keine Produkte auf der Liste.'))
  $('shortList').append(element('p',msg));$('groups').append(element('p',msg,'empty'))
 }
 const grouped=new Map(categories.map(([name])=>[name,[]]))
 for(const x of open)(grouped.get(category(x))||grouped.get('Sonstiges')).push(x)
 for(const [name,rows] of grouped){
  if(rows.length){
   const box=element('section','','goods')
   box.append(element('h3',tr(name)),...rows.map(itemRow));$('groups').append(box)
  }
 }
 $('bought').hidden=!done.length;$('doneTitle').textContent=tr('Gekauft (')+done.length+')'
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
  await syncOffline(fresh)
  if(ticket!==shopTicket)return
  items=fresh;shopError=''
 }catch(e){if(ticket!==shopTicket)return;shopError='Einkauf konnte nicht geladen werden. Verbindung und SQL-Update 04 prüfen.'}
 drawItems()
}
// Offline gesetzte Haken übertragen und die offene Liste für später merken.
async function syncOffline(list){
 if(!offlineOwner)return
 try{
  await offline.sync(offlineOwner,list,async ids=>{
   check(await db.from('einkauf').update({erledigt:true}).in('id',ids).eq('erledigt',false))
  })
  $('offlineWarning').hidden=true
 }catch{
  $('offlineWarning').hidden=false
  $('offlineWarning').textContent=tr('Offline-Liste nicht synchronisiert. Verbindung und Gerätespeicher prüfen. Websitedaten behalten.')
 }
}
function productForm(x){
 itemId=x?.id||null
 itemRev=x?.revision
 $('itemHeading').textContent=x?tr('Produkt bearbeiten'):tr('Neues Produkt')
 $('productName').value=x?.produkt||$('quickName').value
 $('itemAmount').value=x?.menge||''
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
   if(!ids.length||!confirm(tr('Gekaufte Produkte löschen? Anzahl: {n}').replace('{n}',ids.length)))return false
   if(demo)items=items.filter(i=>!i.erledigt)
   else for(let i=0;i<ids.length;i+=75)check(await db.from('einkauf').delete().eq('erledigt',true).in('id',ids.slice(i,i+75)))
  }else{
   const data=action==='toggle'?{erledigt:!x.erledigt}:{produkt:x.produkt,menge:x.menge,gruppe:x.gruppe}
   if(demo){
    const old=items.find(i=>i.id===x.id)
    const next={erledigt:false,...old,...data}
    if(action!=='delete'&&!next.erledigt&&items.some(i=>i.id!==x.id&&!i.erledigt&&i.produkt.toLowerCase()===next.produkt.toLowerCase()))throw {code:'23505'}
    if(action==='delete')items=items.filter(i=>i.id!==x.id)
    else if(old){if(action!=='toggle')demoFields.delete(old);Object.assign(old,data)}
    else items.push({...data,id:crypto.randomUUID(),erledigt:false})
   }else{
    const t=db.from('einkauf')
    let q=action==='delete'?t.delete().eq('id',x.id):x.id?t.update(data).eq('id',x.id):t.insert(data)
    if(action!=='toggle'&&x.id)q=q.eq('revision',x.revision)
    if(action==='toggle')q=q.eq('erledigt',x.erledigt)
    check(await q.select().single())
   }
  }
  await loadItems();return true
 }catch(e){
  alert(e.code==='23505'?tr('Schon offen. Tippe auf das Produkt, um die Menge zu ändern.'):e.code==='PGRST116'?tr('Die Liste hat sich geändert. Bitte erneut prüfen.'):message(e))
  await loadItems();return false
 }finally{busy=false}
}
$('quick').onsubmit=async e=>{
 e.preventDefault();const produkt=$('quickName').value.trim()
 if(produkt&&await saveItem('save',{produkt,menge:'',gruppe:'Automatisch'})&&$('quickName').value.trim()===produkt){$('quickName').value='';suggestItems()}
}
$('itemForm').onsubmit=async e=>{
 e.preventDefault();const produkt=$('productName').value.trim()
 if(!produkt)return alert(tr('Bitte gib einen Produktnamen ein.'))
 if(await saveItem('save',{id:itemId,revision:itemRev,produkt,menge:$('itemAmount').value.trim(),gruppe:$('group').value})){
  if(!itemId){$('quickName').value='';suggestItems()}
  $('product').close()
 }
}
$('dropItem').onclick=async()=>{if(confirm(tr('Produkt löschen?'))&&await saveItem('delete',{id:itemId,revision:itemRev}))$('product').close()}
$('clearDone').onclick=()=>saveItem('clear')
function forgetCode(){$('shoppingCode').value='';$('codeBox').hidden=true}
for(const btn of ['newCode','removeCode'])$(btn).onclick=async()=>{
 if(!confirm(tr('Der alte Einkaufs-Code wird ungültig. Fortfahren?')))return
 try{
  const code=check(await db.rpc('einkauf_zugang',{aktivieren:btn==='newCode'}))
  forgetCode()
  if(code){$('shoppingCode').value=code;$('codeBox').hidden=false}
  else alert(tr('Einkaufs-Code widerrufen.'))
 }catch(e){error(e)}
}
function summary31(key,text,detail){
 const b=$('mini-'+key)
 b.querySelector('span').textContent=text
 b.querySelector('small').textContent=detail||''
}
function setupDashboard(account){
 const widgets=setupWidgets({writer})
 const names={...widgets.names,calendar:'Heute',finance:'Finanzen',shopping:'Einkaufsliste',meals:'Essensplan',tasks:'Aufgaben'}
 if(!writer)delete names.finance
 const keys=Object.keys(names)
 const storage=account?'familio-home-v1:'+url+':'+account:null
 const standard=['intro','week','globalSearch','weatherHome','daysHome','wasteHome','bridgeHome','babyHome','familyToday','calendar','finance','shopping','meals','tasks']
 const clean=(items,allowed=keys)=>Array.isArray(items)?[...new Set(items.filter(k=>allowed.includes(k)))]:[]
 function restore(v={}){
  const legacy=Array.isArray(v.order)&&!v.deck
  const head=['intro','week','globalSearch']
  const order=legacy?[...head,...clean(v.cards),...standard.slice(3,8),...v.order,...standard.slice(9)]:clean(v.deck||standard)
  const show=legacy?[...head,...clean(v.enabled||standard.slice(3,8)),...standard.slice(9)]:clean(v.visible||standard)
  const visible=clean(show).filter(k=>!legacy||!clean(v.off).includes(k))
  return {deck:clean([...order,...keys]),off:keys.filter(k=>!visible.includes(k)||legacy&&k==='week'&&v.week===false),
   compact:v.compact===true,greet:v.greet!==false,date:v.date!==false,icons:v.icons!==false,
   custom:/^#[0-9a-f]{6}$/i.test(v.custom)?v.custom:'#7151ce',
   tone:['sea','berry','forest','apricot','custom'].includes(v.tone)?v.tone:'default',space:['tight','wide'].includes(v.space)?v.space:'normal',
   half:clean(v.half),brief:clean(v.brief),colors:Object.fromEntries(keys.filter(k=>['mint','lilac','peach'].includes(v.colors?.[k])).map(k=>[k,v.colors[k]]))}
 }
 function snapshot(){return {...layout,visible:keys.filter(k=>!layout.off.includes(k))}}
 let layout=restore(),presets=[]
 try{
  layout=restore(JSON.parse(localStorage.getItem(storage))||{})
  const data=JSON.parse(localStorage.getItem(storage+':presets'))
  if(Array.isArray(data))presets=data.filter(p=>typeof p?.name==='string'&&p.layout)
 }catch{}
 const group=k=>$('dash-'+k)
 const list=$('layoutList')
 const links={meals:'foodLink',finance:'moneyLink',calendar:'openCal',tasks:'taskLink',shopping:'openShop'}
 for(const k of ['calendar','shopping','tasks'])$('mini-'+k).onclick=()=>$(links[k]).click()
 function display(){
  widgets.translate()
  $('dayStamp').hidden=!layout.date
  $('showDate').checked=layout.date
  document.querySelector('#start .shortcuts').hidden=!layout.icons
  $('showFamily').checked=layout.icons
  $('start').classList.toggle('compactHome',layout.compact)
  document.documentElement.dataset.tone=layout.tone
  document.documentElement.style.setProperty('--personal38',layout.custom)
  $('color38').value=layout.custom
  $('custom38').setAttribute('aria-pressed',String(layout.tone==='custom'))
  for(const b of $('accents').children)b.setAttribute('aria-pressed',String(b.dataset.tone===layout.tone))
  $('showGreeting').checked=layout.greet
  $('greet').hidden=!layout.greet
  $('homeSpace').value=$('dashBlocks').dataset.space=layout.space
  $('week').hidden=layout.off.includes('week')
  for(const [id,value] of [['compactMode',true],['fullMode',false]])$(id).setAttribute('aria-pressed',String(layout.compact===value))
  for(const k of layout.deck){
   const section=group(k)
   section.hidden=layout.off.includes(k)||k==='intro'&&!layout.date&&!layout.greet&&!layout.icons
   const half=layout.half.includes(k)
   section.classList.toggle('half36',half)
   section.classList.toggle('brief31',half||layout.brief.includes(k))
   section.dataset.color=layout.colors[k]||''
   $('dashBlocks').append(section)
  }
 }
 function commit(){
  const wasOff=group('finance').hidden
  display()
  if(wasOff!==group('finance').hidden&&view==='start')refreshCashHome?.()
  try{
   if(!storage)throw Error()
   localStorage.setItem(storage,JSON.stringify(snapshot()))
   $('layoutStatus').textContent=tr('Auf diesem Gerät gespeichert.')
  }catch{$('layoutStatus').textContent=tr('Nur für diese Sitzung übernommen.')}
 }
 setupGestures($('dashBlocks'),(card,target,after)=>{
  const key=card.id.slice(5),anchor=target.id.slice(5)
  if(!layout.deck.includes(key)||!layout.deck.includes(anchor))return
  const rest=layout.deck.filter(k=>k!==key)
  rest.splice(rest.indexOf(anchor)+Number(after),0,key)
  layout.deck=rest
  commit();controls()
 },(from,to,grid)=>baby?.moveMenu(from,to,grid))
 function reorder(){
  layout.deck=[...Array.from(list.children,node=>node.dataset.block),...layout.off]
  for(const [i,row] of Array.from(list.children).entries()){
   row.querySelector('.moveUp').disabled=i===0
   row.querySelector('.moveDown').disabled=i===list.children.length-1
  }
  commit()
 }
 let mode='selected'
 function changeMode(next){
  mode=next
  for(const b of $('homeModes').children)b.setAttribute('aria-pressed',String(b.dataset.show===mode))
  $('cardPane').hidden=!['selected','add'].includes(mode)
  $('designPane').hidden=mode!=='design'
  $('templatePane').hidden=mode!=='templates'
  $('cardHelp').hidden=mode!=='selected'
  $('cardQuery').hidden=mode!=='add'
  $('cardQuery').value=''
  controls()
 }
 for(const b of $('homeModes').children)b.onclick=()=>changeMode(b.dataset.show)
 $('layoutSettings').addEventListener('toggle',()=>{if($('layoutSettings').open)changeMode('selected')})
 $('cardQuery').oninput=controls
 function controls(){
  list.replaceChildren()
  const adding=mode==='add'
  const q=$('cardQuery').value.trim().toLocaleLowerCase(locale)
  const candidates=layout.deck.filter(k=>layout.off.includes(k)===adding)
  const shown=adding?searchMatches(candidates,q,k=>tr(names[k])):candidates
  $('cardEmpty').hidden=shown.length>0
  $('cardEmpty').textContent=tr(adding?'Keine passenden Einträge.':'Noch keine Karten ausgewählt.')
  list.classList.toggle('adding32',adding)
  shown.forEach((k,i)=>{
   const row=element('div','','layoutRow')
   row.dataset.block=k

   const handle=element('span','⠿','dragHome')
   handle.setAttribute('aria-hidden','true')
   const toggle=element('button',tr(names[k]),'showBlock')
   toggle.id=k+'Switch'
   toggle.setAttribute('aria-label',tr(adding?'Hinzufügen':'Entfernen')+' · '+tr(names[k]))
   toggle.onclick=()=>{
    if(adding){
     layout.off=layout.off.filter(x=>x!==k)
     layout.deck=[...layout.deck.filter(x=>x!==k),k]
    }else layout.off.push(k)
    commit();controls()
    if($('layoutStatus').textContent===tr('Auf diesem Gerät gespeichert.'))$('layoutStatus').textContent=tr(names[k])+' · '+tr(adding?'Hinzugefügt':'Entfernt')
   }
   if(adding){row.append(toggle);list.append(row);return}
   row.append(handle,toggle)
   const arrows=element('div','','arrow32')
   for(const up of [true,false]){
    const button=element('button',up?'↑':'↓',up?'moveUp':'moveDown')
    button.setAttribute('aria-label',tr(names[k])+(up?tr(' nach oben'):tr(' nach unten')))
    button.disabled=up?i===0:i===shown.length-1
    button.onclick=()=>{
     const other=up?row.previousElementSibling:row.nextElementSibling
     if(!other)return
     if(up)other.before(row)
     else other.after(row)
     reorder()
     ;(button.disabled?toggle:button).focus({preventScroll:true})
    }
    arrows.append(button)
   }
   const style=element('button','⋯','style31')
   style.setAttribute('aria-label',tr('Darstellung')+' · '+tr(names[k]))
   style.setAttribute('aria-expanded','false')
   const options=element('div','','cardOptions')
   options.hidden=true
   style.onclick=()=>{
    options.hidden=!options.hidden
    style.setAttribute('aria-expanded',String(!options.hidden))
   }
   const mini=['shopping','tasks','calendar'].includes(k)
   let size
   if(mini){
    size=element('button',tr(layout.brief.includes(k)?'Kompakt':'Ausführlich'))
    size.onclick=()=>{
     layout.brief=layout.brief.includes(k)?layout.brief.filter(id=>id!==k):[...layout.brief,k]
     size.textContent=tr(layout.brief.includes(k)?'Kompakt':'Ausführlich')
     commit()
    }
    options.append(size)
   }
   const color=document.createElement('select')
   color.setAttribute('aria-label',tr('Kartenfarbe'))
   for(const [id,title] of Object.entries({'':'Standard',mint:'Minze',lilac:'Lavendel',peach:'Aprikose'}))color.add(new Option(tr(title),id))
   color.value=layout.colors[k]||''
   color.onchange=()=>{layout.colors[k]=color.value;commit()}
   options.append(color)
   if(mini||group(k).classList.contains('link31')||['globalSearch','docsHome','weatherHome','daysHome','bridgeHome','wasteHome','meterHome','reviewHome'].includes(k)){
    const width=element('select','','width36')
    width.setAttribute('aria-label',tr('Kartenbreite'))
    width.add(new Option(tr('Ganze Breite'),'wide'))
    width.add(new Option(tr('Halbe Breite'),'half'))
    width.value=layout.half.includes(k)?'half':'wide'
    const updateSize=()=>{if(size){size.disabled=width.value==='half';size.textContent=tr(size.disabled||layout.brief.includes(k)?'Kompakt':'Ausführlich')}}
    updateSize()
    width.onchange=()=>{
     layout.half=layout.half.filter(id=>id!==k)
     if(width.value==='half')layout.half.push(k)
     updateSize();commit()
    }
    options.append(width)
   }
   options.append(arrows);row.append(style,options)
   handle.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    list.setPointerCapture(e.pointerId)
    row.classList.add('moving')
    const original=[...list.children]
    list.onpointermove=event=>{
     if(event.pointerId!==e.pointerId)return
     const y=event.clientY
     const bounds=$('profile').getBoundingClientRect()
     if(y<bounds.top+44)$('profile').scrollTop-=14
     if(y>bounds.bottom-44)$('profile').scrollTop+=14
     const before=Array.from(list.children).find(el=>{
      const r=el.getBoundingClientRect()
      return el!==row&&y<r.top+r.height/2
     })
     if(row.nextElementSibling!==(before||null))list.insertBefore(row,before||null)
    }
    list.onpointerup=list.onpointercancel=list.onlostpointercapture=event=>{
     if(event.pointerId!==e.pointerId)return
     list.onpointermove=list.onpointerup=list.onpointercancel=list.onlostpointercapture=null
     row.classList.remove('moving')
     if(event.type==='pointerup')reorder()
     else list.replaceChildren(...original)
    }
   }
   list.append(row)
  })
 }
 $('custom38').onclick=$('color38').onchange=()=>{
  layout.custom=$('color38').value;layout.tone='custom';commit()
 }
 for(const b of $('accents').children)b.onclick=()=>{layout.tone=b.dataset.tone;commit()}
 $('showGreeting').onchange=()=>{layout.greet=$('showGreeting').checked;commit()}
 $('homeSpace').onchange=()=>{layout.space=$('homeSpace').value;commit()}
 $('fullMode').onclick=()=>{layout.compact=false;commit()}
 $('compactMode').onclick=()=>{layout.compact=true;commit()}
 $('showDate').onchange=()=>{layout.date=$('showDate').checked;commit()}
 $('showFamily').onchange=()=>{layout.icons=$('showFamily').checked;commit()}
 function refreshPresets(index=0){
  const select=$('savedLayouts')
  select.replaceChildren(...presets.map((p,i)=>new Option(p.name,i)))
  select.selectedIndex=index
  $('presetActions').hidden=!presets.length
 }
 function storePresets(next,index){
  try{
   localStorage.setItem(storage+':presets',JSON.stringify(next))
   presets=next;refreshPresets(index);$('layoutStatus').textContent=tr('Auf diesem Gerät gespeichert.')
  }catch{$('layoutStatus').textContent=tr('Einstellung konnte nicht gespeichert werden.')}
 }
 $('saveLayout').onclick=()=>{
  const name=$('layoutName').value.trim()
  if(!name)return $('layoutName').focus()
  const next=presets.filter(p=>p.name!==name)
  if(next.length<presets.length&&!confirm(tr('Vorlage ersetzen?')))return
  next.push({name,layout:structuredClone(snapshot())})
  storePresets(next,next.length-1)
  $('layoutName').value=''
 }
 $('useLayout').onclick=()=>{layout=restore(presets[$('savedLayouts').selectedIndex].layout);controls();commit()}
 $('deleteLayout').onclick=()=>{
  if(confirm(tr('Vorlage löschen?')))storePresets(presets.filter((_,i)=>i!==$('savedLayouts').selectedIndex),0)
 }
 refreshPresets()
 $('layoutReset').onclick=()=>{layout=restore();controls();commit()}
 $('layoutDone').onclick=()=>{$('profile').close();navigate('start')}
 display()
 changeMode('selected')
 onLanguageChange(()=>{display();controls()})
}

function openStart(){
 for(const hint of document.querySelectorAll('.swipeHint37'))hint.hidden=!writer
 for(const id of ['quick','detailsBtn','clearDone','goNew'])$(id).hidden=!writer
 $('shopSiri').hidden=demo||!writer
 $('shoppingUrl').value=url+'/rest/v1/rpc/siri_einkauf'
 $('shoppingApi').value=key
 if(demo)items=[['Bananen','1 kg'],['Milch','2 Liter'],['Windeln','2 Packungen'],['Brot',''],['Haferflocken','500 g'],['Äpfel','4']].map(([produkt,menge],i)=>({produkt,menge,gruppe:'Automatisch',id:String(i),erledigt:i===5}))
 if(demo){
  for(const x of items)x.gruppe=category(x)
  registerExamples(items,['produkt','menge'])
 }
 navigate('start')
}

function show(day){selected=day;render()}
const lastDay=e=>e.bis||e.tag
const onDay=(e,d)=>e.tag<=d&&d<=lastDay(e)
const range=e=>e.bis?tr('bis ')+fmt(new Date(e.bis),{day:'2-digit',month:'2-digit'}):''
// Suche in Titel, Ort und Person: kommende Termine zuerst, dann vergangene.
function drawSearch(){
 const q=$('search').value.trim().toLowerCase(),box=$('hits')
 box.replaceChildren()
 if(q.length<2)return
 const found=searchMatches(events,q,e=>[e.titel,e.ort,personFor(e)?.name].join(' '))
 const now=today(),next=found.filter(e=>lastDay(e)>=now),past=found.filter(e=>lastDay(e)<now).reverse()
 for(const e of [...next,...past].slice(0,20)){
  const b=element('button','','card'),info=element('div','')
  b.style.setProperty('--dot',eventColor(e))
  info.append(element('b',e.titel),element('span',[personFor(e)?.name||tr('Alle'),e.ort,range(e)].filter(Boolean).join(' · ')))
  b.append(element('strong',fmt(new Date(e.tag),{day:'2-digit',month:'2-digit',year:'2-digit'})),info)
  b.onclick=()=>{$('search').value='';filter='';show(e.tag)}
  box.append(b)
 }
 if(!found.length)box.append(element('p',tr('Kein Termin gefunden.'),'empty'))
 else if(found.length>20)box.append(element('p',tr('Weitere Treffer: Bitte genauer suchen.'),'empty'))
}
$('search').oninput=drawSearch
let weekMode=false
function weekly(visible){
 const root=$('weekTimeline')
 root.replaceChildren()
 root.hidden=!weekMode
 $('monthPanel').hidden=weekMode
 $('calendarMonth').setAttribute('aria-pressed',String(!weekMode))
 $('calendarWeek').setAttribute('aria-pressed',String(weekMode))
 if(!weekMode)return
 const monday=shift(selected,-((new Date(selected).getUTCDay()+6)%7))
 const header=element('div','','row')
 for(const n of [-7,0,7]){
  const b=element('button',n<0?'‹':n>0?'›':tr('Heute'))
  const target=n?shift(selected,n):today()
  b.disabled=target<'2000-01-01'||target>'2100-12-31'
  b.setAttribute('aria-label',tr(n<0?'Vorige Woche':n?'Nächste Woche':'Heute'))
  b.onclick=()=>show(target)
  header.append(b)
 }
 root.append(header)
 for(const [day,list] of calendarDays(visible,monday,7,shift)){
  const section=element('section','','timelineDay')
  const heading=element('button',fmt(new Date(day),{weekday:'long',day:'numeric',month:'short',year:'numeric'}))
  heading.disabled=day<'2000-01-01'||day>'2100-12-31'
  heading.setAttribute('aria-pressed',String(selected===day))
  heading.onclick=()=>{show(day);$('date').scrollIntoView({block:'start'})}
  section.append(heading)
  const birthdays=familyHub?.occurrences(day)||[]
  if(birthdays.length)section.append(...familyHub.dayCards(day))
  const extras=[...(household?.badges(day)||[]),...(baby?.badges(day)||[])]
  for(const item of extras)section.append(element('p',item.label,'dayExtra'))
  const time=e=>e.ganztags||e.tag<day?'':e.zeit.slice(0,5)
  for(const e of list.sort((a,b)=>time(a).localeCompare(time(b)))){
   const row=element('button','','timelineEvent')
   row.style.setProperty('--dot',eventColor(e))
   const text=element('span',e.titel)
   text.append(element('small',[personFor(e)?.name||tr('Alle'),e.ort,range(e)].filter(Boolean).join(' · ')))
   row.append(element('strong',time(e)||tr(e.ganztags?'ganztags':'Fortsetzung')),text)
   row.onclick=()=>writer?editor(e):heading.click()
   section.append(row)
  }
  root.append(section)
 }
}
$('calendarWeek').onclick=()=>{weekMode=true;render()}
$('calendarMonth').onclick=()=>{weekMode=false;render()}
function render(){
 const order=e=>e.tag+(e.ganztags?'00:00':e.zeit)
 events.sort((a,b)=>order(a).localeCompare(order(b)))
 if(filter&&!people.some(p=>p.id===filter))filter=''
 const visible=events.filter(e=>!filter||!e.person||e.person===filter)
 $('filters').replaceChildren()
 for(const p of [{id:'',name:tr('Alle')},...people]){
  const b=element('button',p.name,'chip')
  if(p.id)b.prepend(circle(p.farbe))
  b.setAttribute('aria-pressed',String(filter===p.id))
  b.onclick=()=>{filter=p.id;render();[...$('filters').children].find(x=>x.getAttribute('aria-pressed')==='true')?.scrollIntoView({block:'nearest',inline:'nearest'})}
  $('filters').append(b)
 }
 dashboard();drawTasks();drawSearch()
 household?.home()
 household?.region.ensure(selected.slice(0,4))
 household?.region.ensure(today().slice(0,4))
 const first=selected.slice(0,7)+'-01', offset=(new Date(first).getUTCDay()+6)%7
 $('month').textContent=fmt(new Date(first),{month:'long',year:'numeric'})
 $('date').textContent=fmt(new Date(selected),{weekday:'short',day:'numeric',month:'short'})
 weekly(visible)
 const monthDays=calendarDays(visible,shift(first,-offset),42,shift)
 const grid=$('grid'); grid.replaceChildren(...tr('Mo Di Mi Do Fr Sa So').split(' ').map(s=>element('span',s)))
 for(let i=-offset;i<42-offset;i++){
  const d=shift(first,i)
  if(i>=28&&i+offset>=35&&(i+offset)%7===0&&d.slice(0,7)!==first.slice(0,7))break
  const b=element('button',Number(d.slice(-2)),[d===selected?'chosen':'',d===today()?'now':'',d.slice(0,7)!==first.slice(0,7)?'muted':''].join(' '))
  const matches=monthDays.get(d)
  b.setAttribute('aria-label',d+tr(' · Termine ')+matches.length)
  b.setAttribute('aria-pressed',String(d===selected))
  const extra=[...(household?.badges(d)||[]),...(baby?.badges(d)||[])]
  if(extra.length)b.setAttribute('aria-label',b.getAttribute('aria-label')+' · '+extra.map(e=>e.label).join(' · '))
  if(extra.length||matches.length||familyHub?.occurrences(d).length){
   const dots=element('span','','dots')
   if(familyHub?.occurrences(d).length)dots.append(circle('#db7397'))
   for(const entry of extra.slice(0,2-dots.childElementCount))dots.append(circle(entry.color))
   for(const color of [...new Set(matches.map(eventColor))].slice(0,3-dots.childElementCount))dots.append(circle(color))
   b.append(dots)
  }
  b.onclick=()=>show(d);grid.append(b)
 }
 for(const id of ['list','future']){
  const future=id==='future',root=$(id);root.replaceChildren()
  const items=future?visible.filter(e=>e.tag>today()).slice(0,5):visible.filter(e=>onDay(e,selected))
  if(!future&&household){
   const forecast=household.region.weather(selected)
   if(forecast)root.append(element('p',forecast,'dayExtra'))
   for(const e of [...household.badges(selected),...(baby?.badges(selected)||[])])root.append(element('p',e.label,'dayExtra'))
  }
  if(!future&&familyHub)root.append(...familyHub.dayCards(selected))
  if(!items.length&&!root.childElementCount)root.append(element('p',future?tr('Keine weiteren Termine geplant.'):tr('Dieser Tag ist noch frei.'),'empty'))
  for(const item of items){
   const b=element(writer||future?'button':'div','','card '+item.art)
   b.style.setProperty('--dot',eventColor(item));const details=element('div','')
   details.append(element('b',item.titel),element('span',[personFor(item)?.name||tr('Alle'),tr(item.art),item.ort,range(item)].filter(Boolean).join(' · ')))
   b.append(element('strong',(future?fmt(new Date(item.tag),{day:'2-digit',month:'2-digit'})+'\n':'')+(item.ganztags?tr('ganztags'):item.zeit.slice(0,5))),details)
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
class DisplayError extends Error {}
function message(e){
 return e instanceof DisplayError?e.message:tr('Vorgang fehlgeschlagen. Prüfe Verbindung, Freigabe und Gerätespeicher und versuche es erneut.')
}
function check(res){if(res.error)throw res.error;return res.data}
function error(e){alert(e.code==='23505'?tr('Dieser Termin ist bereits vorhanden. Die Änderung wurde nicht gespeichert.'):message(e)||tr('Verbindung fehlgeschlagen.'))}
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
  $('sync').textContent=tr('Aktualisiert um ')+new Date().toLocaleTimeString(locale)+tr(' · Zeiten für Berlin')
 }catch(e){$('sync').textContent=tr('Abruf fehlgeschlagen. Ansicht eventuell veraltet. ')+message(e)}
 $('note').textContent=$('sync').textContent
}
async function start(){
 user=demo?{name:'Alex',rolle:'planen'}:check(await db.rpc('mein_profil'))
 if(!user){await db.auth.signOut({scope:'local'});throw new DisplayError(tr('Profil fehlt. Bitte die Freigabe in Supabase prüfen.'))}
 writer=user.rolle==='planen'
 const sessionId=demo?'demo':(await db.auth.getSession()).data.session?.user.id
 if(!demo){
  offlineOwner=offline.activate(sessionId,writer)
  if(!offlineOwner){
   $('offlineWarning').hidden=false
   $('offlineWarning').textContent=tr('Offline-Liste nicht synchronisiert. Verbindung und Gerätespeicher prüfen. Websitedaten behalten.')
  }
 }
 await setupLanguage(demo?null:db,sessionId)
 if(!demo)await gate(sessionId)
 $('login').hidden=true
 $('settings').hidden=false
 openStart()
 openDocuments=setupDocuments({navigate,db:demo?null:db,uid:sessionId,writer,check})
 $('docsHome').onclick=openDocuments
 setupPreferences()
 setupNav(sessionId)
 setupDashboard(sessionId)
 if(writer&&!demo&&sessionId)setupBackups(sessionId)
 $('hello').textContent=tr('Hallo, ')+user.name+(demo?tr(' · Demo ohne Speicherung'):'')
 $('who').textContent=user.name+' · '+(writer?tr('Planen'):tr('Lesen'))
 $('manage').hidden=!writer;$('push').hidden=demo;$('add').hidden=!writer;$('siri').hidden=demo||!writer
 $('calAbo').hidden=demo
 if(demo){
  people=['Alex','Sam','Mia'].map((name,i)=>({name,id:String(i+1),farbe:palette[i][0]}))
  events=['Gemeinsam frühstücken','Training','Abholen','Spieleabend'].map((titel,i)=>({titel,person:[null,'1','3','2'][i],vorlauf:30,tag:shift(today(),[0,0,2,4][i]),zeit:['09:30','16:00','13:00','18:30'][i],art:['Familie','Freizeit','Betreuung','Familie'][i],id:String(i),ort:''}))
  registerExamples(events,['titel'])
  $('sync').textContent=tr('Demo · Änderungen verfallen beim Neuladen.')
 }else{
  preparePush().catch(()=>{});db.channel('kalender').on('postgres_changes',{event:'*',schema:'public',table:'termine'},refresh).on('postgres_changes',{event:'*',schema:'public',table:'kalenderpersonen'},refresh).on('postgres_changes',{event:'*',schema:'public',table:'einkauf'},loadItems).on('postgres_changes',{event:'*',schema:'public',table:'aufgaben'},loadTasks).on('postgres_changes',{event:'*',schema:'public',table:'rezepte'},loadFood).on('postgres_changes',{event:'*',schema:'public',table:'essensplan'},loadFood).subscribe()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();loadItems();loadTasks();loadFood()}})
  setInterval(()=>{if(!document.hidden){refresh();loadItems();loadTasks();loadFood()}},60000)
  db.auth.onAuthStateChange((event,session)=>{
   if(event==='SIGNED_OUT'||session?.user.id!==sessionId){offline.disconnect(offlineOwner);location.reload()}
  })
 }
 let readMoneyLink
 if(writer){
  try{
   readMoneyLink=initFinance(sessionId)
  }catch(error){
   console.error(error)
   $('cashHome').hidden=false
   $('cashPrivacy').hidden=$('cashAdd').hidden=true
   $('cashFigures').textContent=tr('Finanzen nicht verfügbar.')
   $('moneyLink').hidden=false
   $('moneyLink').onclick=()=>alert(tr('Finanzen konnten nicht starten. Bitte Familio neu laden und die Versionen von index.html und app.js prüfen.'))
  }
 }
 initFood();initTasks()
 familyHub=setupFamily({navigate,backPage,db:demo?null:db,uid:sessionId,writer,today,shift,render,getEvents:()=>events,getTasks:()=>tasks,openContracts,getWaste:()=>household?.alerts()||[],getBudgets:()=>budgetWarnings,getDeadlines:()=>deadlineCount})
 household=setupHousehold({navigate,backPage,
  db:demo?null:db,uid:sessionId,writer,today,shift,render,jump,selected:()=>selected,check,
  documents:()=>openDocuments.search(),foodSearch:()=>foodSearch(),financeRows:()=>financeSearch(),
  remind:r=>{
   const tag=shift(r.tag,-1),titel=(tr('Müllabfuhr')+' · '+r.title).slice(0,120)
   if(tasks.some(t=>t.tag===tag&&t.titel===titel))return alert(tr('Eintrag bereits vorhanden. Bitte die Übersicht prüfen.'))
   taskForm()
   $('taskTitle').value=titel
   $('taskDate').value=tag
   $('taskPerson').value=''
   $('taskTime').value=tag===today()&&berlinTime()>='18:00'?'':'18:00'
   $('taskLead').value=$('taskTime').value?'0':''
   taskFields()
  },
  searchRows:()=>[
   ...events.map(e=>({title:e.titel,detail:tr('Termin')+' · '+e.tag,extra:[e.ort,personFor(e)?.name].join(' '),go:()=>jump(e.tag)})),
   ...tasks.map(t=>({title:t.titel,detail:tr('Aufgabe')+' '+(t.tag||''),go:()=>writer?taskForm(t):$('goTasks').click()})),
   ...items.map(i=>({title:i.produkt,detail:tr('Einkaufsliste'),extra:i.gruppe,go:()=>writer?productForm(i):$('goShop').click()})),
   ...familyHub.searchRows()
  ]
 })
 const store39=familyStore(demo?null:db,check)
 baby=setupBaby({store39,navigate,backPage,db:demo?null:db,uid:sessionId,writer,check,today,jump,render})
 const familyReady=familyHub.load()
 planning=plans({store39,navigate,uid:sessionId,writer,today,shift,region:household.region,jump,entries:async days=>{
  const result={}
  for(const d of days)result[d]=[
   ...events.filter(e=>onDay(e,d)).map(e=>'📅 '+(e.ganztags?'':e.zeit.slice(0,5)+' ')+e.titel),
   ...tasks.filter(t=>!t.erledigt&&t.tag===d).map(t=>'☐ '+t.titel),
   ...familyHub.occurrences(d).map(r=>'🎂 '+r.body)]
  try{if(writer)for(const r of await payments(days))result[r.date].push('💶 '+r.titel+($('cashFigures').hidden?'':' · '+r.amount))}
  catch{result.partial=true}
  return result
 }})
 $('dashPrefs38').hidden=!writer
 if(writer){
  const targets=[...document.querySelectorAll('#newMenu .tileGrid button:not([hidden])')]
  shortcuts(sessionId,$('homeSlots38'),()=>Object.fromEntries(targets.map(b=>[b.id,b.textContent.trim()])),[],keys=>{
   const strip=$('quick38')
   strip.hidden=!keys.length
   strip.replaceChildren()
   for(const id of keys){
    const source=$(id)
    const b=element('button',source.textContent.trim())
    b.prepend(source.querySelector('svg').cloneNode(true))
    b.onclick=()=>source.click()
    strip.append(b)
   }
  })
 }
 setupMembers(demo?null:db)
 if(demo)registerExamples(tasks,['titel'])
 render()
 onLanguageChange(()=>{
  $('hello').textContent=tr('Hallo, ')+user.name+(demo?tr(' · Demo ohne Speicherung'):'')
  $('who').textContent=user.name+' · '+(writer?tr('Planen'):tr('Lesen'))
  $('state').textContent=user.aktiv?tr('Siri-Zugang aktiv.'):tr('Noch kein Siri-Zugang.')
  if(demo)$('sync').textContent=tr('Demo · Änderungen verfallen beim Neuladen.')
  else {pushState();refresh()}
  $('note').textContent=$('sync').textContent
  render()
  drawItems()
 })
 readMoneyLink?.()
 await Promise.all([refresh(),loadItems(),loadTasks(),loadFood(),familyReady]);planning.auto();$('note').textContent=$('sync').textContent
}
$('demo').onclick=()=>{demo=true;start()}
$('auth').onsubmit=async e=>{
 e.preventDefault();const button=e.submitter;button.disabled=true
 try{check(await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('pass').value}));$('pass').value='';await start()}
 catch(err){$('info').textContent=err.code==='invalid_credentials'?tr('E-Mail oder Passwort stimmt nicht.'):message(err)}
 finally{button.disabled=false}
}
$('logout').onclick=async()=>{if(!demo){
 try{await deactivate()}catch{}
 try{check(await db.auth.signOut({scope:'local'}))}catch(e){return error(e)}
 offline.disconnect(offlineOwner)
 }location.reload()}
$('settings').onclick=()=>{
 $('endpoint').value=url+'/rest/v1/rpc/siri_termin';$('api').value=key
 $('state').textContent=user.aktiv?tr('Siri-Zugang aktiv.'):tr('Noch kein Siri-Zugang.')
 $('profile').showModal();if(!demo)pushState()
}
$('profile').onclose=()=>{$('aboUrl').value='';$('aboBox').hidden=true;$('cookCode').value='';clearTaskCode();forgetCode();$('token').value='';$('secret').hidden=true}
for(const id of ['aboNew','aboOff'])$(id).onclick=async()=>{
 if(!confirm(tr('Ein bisheriger Abo-Link wird ungültig. Fortfahren?')))return
 try{
  const code=check(await db.rpc('kalender_abo',{aktivieren:id==='aboNew'}))
  $('aboBox').hidden=!code
  $('aboUrl').value=code?url+'/functions/v1/kalender?code='+code:''
  if(!code)alert(tr('Abo-Link widerrufen.'))
 }catch(e){error(e)}
}
for(const id of ['generate','revoke'])$(id).onclick=async()=>{
 if(!confirm(tr('Der bisherige Siri-Code verliert seine Gültigkeit. Fortfahren?')))return
 try{
  const value=check(await db.rpc('siri_zugang',{aktivieren:id==='generate'}))
  user.aktiv=!!value;$('token').value=value||'';$('secret').hidden=!value
  $('state').textContent=value?tr('Siri-Zugang aktiv.'):tr('Zugang widerrufen.')
 }catch(e){error(e)}
}
// Eingaben nur im Speicher beobachten. Erfolgreiches Speichern schließt direkt.
function guardForms(){
 const icons={edit:'newEvent',taskDialog:'newTask',product:'newItem',moneyDlg:'newMoney',mealDlg:'newMeal',recipeDlg:'newDish'}
 for(const [id,source] of Object.entries(icons)){
  const icon=$(source).querySelector('svg').cloneNode(true)
  icon.setAttribute('class','formIcon36')
  icon.setAttribute('aria-hidden','true')
  $(id).querySelector('h2').before(icon)
 }
 const pending=new Set()
 const question=()=>confirm(tr('Ungespeicherte Änderungen verwerfen?'))
 const leave=e=>{if([...pending].some(d=>d.open)){e.preventDefault();e.returnValue=true}}
 for(const id of ['edit','taskDialog','product','moneyDlg','bankDialog','mealDlg','recipeDlg','babyEdit','familyEditor','houseEdit']){
  const dialog=$(id)
  const changed=()=>{
   if(!dialog.open)return
   pending.add(dialog)
   window.addEventListener('beforeunload',leave)
  }
  dialog.addEventListener('input',changed)
  dialog.addEventListener('change',changed)
  dialog.addEventListener('click',e=>{
   if(e.target.closest('.close')&&pending.has(dialog)&&!question()){
    e.preventDefault();e.stopImmediatePropagation()
   }
  },true)
  dialog.addEventListener('cancel',e=>{if(pending.has(dialog)&&!question())e.preventDefault()})
  dialog.addEventListener('close',()=>{
   pending.delete(dialog)
   if(!pending.size)window.removeEventListener('beforeunload',leave)
  })
 }
}
guardForms()
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
$('repeat').onchange=()=>{
 const v=$('repeat').value
 $('number').hidden=$('count').disabled=v==='0'
 $('count').value=v==='year'?20:v==='month'?12:4
}
// Monatlich oder jährlich; gibt es den Tag nicht (31., 29.02.), zählt der Monatsletzte.
function repeatDay(day,step,i){
 if(step!=='month'&&step!=='year')return shift(day,i*Number(step))
 const [y,m,d]=day.split('-').map(Number),month=m-1+i*(step==='year'?12:1)
 const last=new Date(Date.UTC(y,month+1,0)).getUTCDate()
 return iso(new Date(Date.UTC(y,month,Math.min(d,last))))
}
function editor(item){
 editId=item?.id;editRev=item?.revision;$('event').reset()
 $('heading').textContent=item?tr('Bearbeiten'):tr('Neuer Termin')
 $('title').value=item?.titel||'';$('day').value=item?.tag||selected;$('time').value=item?.zeit.slice(0,5)||'12:00'
 $('allDay').checked=!!item?.ganztags;toggleAllDay()
 $('until').value=item?.bis||''
 $('place').value=item?.ort||'';$('eventKind').value=item?.art||'Familie'
 $('person').replaceChildren(new Option(tr('Ganze Familie'),''),...people.map(p=>new Option(p.name,p.id)))
 $('person').value=item?(item.person||''):filter
 $('lead').value=item?String(item.vorlauf??''):'30'
 $('series').hidden=!!item;$('remove').hidden=!item;$('repeat').onchange();previewConflicts();$('edit').showModal()
}
$('add').onclick=()=>editor()
function toggleAllDay(){
 $('time').disabled=$('timeLabel').hidden=$('allDay').checked
}
$('allDay').onchange=toggleAllDay
async function termError(e){
 if(e.code!=='PGRST116')return error(e)
 await refresh()
 alert(tr('Dieser Termin wurde inzwischen geändert oder gelöscht. Deine Aktion wurde nicht gespeichert. Bitte schließe das Fenster und öffne den Termin neu.'))
}
function eventSeries(data){
 const step=$('repeat').value
 return Array.from({length:step!=='0'?Number($('count').value):1},(_,i)=>{
  const tag=repeatDay(data.tag,step,i)
  return {...data,tag,bis:data.bis&&shift(tag,(Date.parse(data.bis)-Date.parse(data.tag))/86400000)}
 })
}
function previewConflicts(){
 const box=$('calendarConflicts')
 box.hidden=true;box.replaceChildren()
 const tag=$('day').value,bis=$('until').value
 if(!tag||!$('day').validity.valid||bis&&bis<tag||!$('count').validity.valid)return
 const series=eventSeries({tag,bis:bis>tag?bis:null,person:$('person').value,zeit:$('time').value,ganztags:$('allDay').checked})
 const conflicts=events.filter(x=>x.id!==editId&&series.some(r=>coincides(r,x)))
 if(!conflicts.length)return
 box.hidden=false
 box.append(element('strong',tr('Mögliche Überschneidungen')+' · '+conflicts.length))
 for(const x of conflicts.slice(0,3)){
  box.append(element('p',[fmt(new Date(x.tag),{dateStyle:'short'}),x.ganztags?tr('ganztags'):x.zeit.slice(0,5),x.titel].join(' · ')))
 }
}
$('event').addEventListener('input',previewConflicts)
$('event').addEventListener('change',previewConflicts)
$('event').onsubmit=async e=>{
 e.preventDefault()
 const data={person:$('person').value||null,vorlauf:$('lead').value===''?null:Number($('lead').value),titel:$('title').value.trim(),tag:$('day').value,zeit:$('allDay').checked?'09:00':$('time').value,ganztags:$('allDay').checked,bis:$('until').value>$('day').value?$('until').value:null,ort:$('place').value.trim(),art:$('eventKind').value}
 if(!data.titel)return alert(tr('Bitte gib einen Titel ein.'))
 if($('until').value&&$('until').value<data.tag)return alert(tr('Das Enddatum liegt vor dem Beginn.'))
 const rows=eventSeries(data)
 e.submitter.disabled=true
 try{
  if(demo){events=events.filter(x=>x.id!==editId);events.push(...rows.map(r=>({...r,id:crypto.randomUUID()})))}
  else if(editId)check(await db.from('termine').update(data).eq('id',editId).eq('revision',editRev).select().single())
  else check(await db.from('termine').insert(rows))
  $('edit').close();if(filter&&data.person&&filter!==data.person)filter='';selected=data.tag;await refresh()
 }catch(err){await termError(err)}finally{e.submitter.disabled=false}
}
$('remove').onclick=async()=>{
 if(!confirm(tr('Diesen einzelnen Termin löschen?')))return
 try{
  if(demo)events=events.filter(x=>x.id!==editId)
  else check(await db.from('termine').delete().eq('id',editId).eq('revision',editRev).select().single())
  $('edit').close();await refresh()
 }catch(e){await termError(e)}
}
if(!db){$('auth').hidden=true;$('info').textContent=tr('Zum Verbinden bitte config.js ausfüllen. Die Demo funktioniert sofort.')}
else try{if(check(await db.auth.getSession()).session)await start()}catch(e){$('info').textContent=message(e)}

function moneyDraft(sentence){
 const amounts=[...sentence.matchAll(/(?<![\d.,-])(\d{1,3}(?:\.\d{3})+|\d{1,7})(?:[,.](\d{1,2}))?\s*(?:€|Euro\b)(?:\s*(?:und\s+)?(\d{1,2})\s*Cent\b|\s+(\d{2})(?![\d.,]|\s*(?:€|%|(?:Euro|Liter|Stück|g|kg|ml|l)(?![\p{L}]))))?/giu)]
 let amount=''
 let title=sentence
 if(amounts.length===1){
  const [whole,units,decimal,spoken,bare]=amounts[0]
  const cents=spoken||bare
  if(!(decimal&&cents)){
   amount=units.replaceAll('.','')+','+(decimal?decimal.padEnd(2,'0'):(cents||'0').padStart(2,'0'))
   title=title.replace(whole,' ')
  }
 }
 const income=/\b(einnahme|gehalt|lohn|kindergeld|elterngeld|erstattung|gutschrift|erhalten|eingenommen|bekommen)\b/i.test(sentence)
 const categories=[
  ['Gehalt',/\b(gehalt|lohn)\b/i],
  ['Familie',/\b(kindergeld|elterngeld)\b/i],
  ['Lebensmittel',/\b(lidl|aldi|edeka|rewe|netto|penny|kaufland|lebensmittel|marktkauf|famila)\b/i],
  ['Mobilität',/\b(tanken|getankt|tankstelle|benzin|diesel|aral|shell|krimphoff|bus|bahn)\b/i],
  ['Drogerie',/\b(dm|rossmann|drogerie)\b/i],
  ['Wohnen',/\b(miete|strom|heizung)\b/i]
 ]
 const category=categories.find(([,pattern])=>pattern.test(sentence))?.[0]||'Sonstiges'
 const day=shift(today(),/\bvorgestern\b/i.test(sentence)?-2:/\bgestern\b/i.test(sentence)?-1:0)
 title=title.replace(/\b(heute|gestern|vorgestern|ausgabe|einnahme|ausgegeben|bezahlt|erhalten|eingenommen|bekommen|ich|habe)\b/gi,' ')
  .replace(/\s+/g,' ').replace(/^[ :,-]*(?:(?:bei|für|von|im|an) )?/i,'').replace(/[ .,!?:-]+$/,'')
 return {title,amount,day,category,kind:income?'Einnahme':'Ausgabe'}
}

function initFinance(uid){
 const monthOf=day=>day.slice(0,7)
 const monthIndex=day=>Number(day.slice(0,4))*12+Number(day.slice(5,7))-1
 const monthName=month=>fmt(new Date(month+'-01'),{month:'long',year:'numeric'})
 const formatMoney=()=>new Intl.NumberFormat(locale,{style:'currency',currency:'EUR'})
 let currency=formatMoney()
 onLanguageChange(()=>{currency=formatMoney()})
 const euro=cent=>currency.format(cent/100)
 const categories=['Lebensmittel','Wohnen','Mobilität','Freizeit','Familie','Versicherung','Gehalt','Urlaub','Sonstiges','Drogerie']
 const categoryLabel=value=>categories.includes(value)?tr(value):value
 const categoryValue=value=>categories.find(key=>tr(key)===value)||value
 const group=row=>row.kategorie.trim().toLowerCase()
 const intervals={7:'wöchentlich',1:'monatlich',3:'vierteljährlich',12:'jährlich'}
 let month=monthOf(today()),rows=[],editing=null,busy=false,request=0,draftId
 const samples=[]
 const dialog=$('moneyDlg')
 const kind=$('kind')
 const repeat=$('repeatMoney')
 let contractsReady=true
 const columns='id,gemeinsam,art,titel,kategorie,cent,tag,intervall,ende,revision,pausen,konto_id,bon_artikel,mit_foto,vertragspartner,kundennummer,kuendigen_bis'
 function occurrence(row,target){
  const delta=monthIndex(target)-monthIndex(row.tag)
  if(delta<0||delta>0&&(!row.intervall||delta%row.intervall))return null
  const last=new Date(Date.UTC(+target.slice(0,4),+target.slice(5),0)).getUTCDate()
  const day=target+'-'+String(Math.min(last,+row.tag.slice(8))).padStart(2,'0')
  return row.ende&&day>row.ende?null:day
 }
 const paused=(row,date)=>row.pausen?.some(p=>p.von<=date&&(!p.bis||date<=p.bis))
 function dates(row,target){
  const first=target+'-01'
  if(monthOf(row.tag)>target||row.ende&&row.ende<first)return []
  if(row.intervall!==7){
   const date=occurrence(row,target)
   return date&&!paused(row,date)?[date]:[]
  }
  const offset=Math.max(0,Math.ceil((Date.parse(first)-Date.parse(row.tag))/604800000))
  const result=[]
  for(let d=shift(row.tag,7*offset);monthOf(d)===target&&(!row.ende||d<=row.ende);d=shift(d,7)){
   if(!paused(row,d))result.push(d)
  }
  return result
 }
 function forMonth(target,source=rows){
  const list=[]
  for(const row of source){
   if(row.art==='Sparziel')continue
   for(const date of dates(row,target))list.push({...row,date})
  }
  return list.sort((a,b)=>a.date.localeCompare(b.date))
 }
 function savings(goal){
  let total=0
  for(const row of rows){
   if(row.art!=='Rücklage'||group(row)!==group(goal))continue
   const end=Math.min(monthIndex(month),monthIndex(row.ende||month))
   for(let i=monthIndex(row.tag);i<=end;i+=row.intervall===7?1:row.intervall||1){
    const target=new Date(Date.UTC(Math.floor(i/12),i%12,1)).toISOString().slice(0,7)
    for(const day of dates(row,target))if(day>=goal.tag)total+=row.cent
    if(!row.intervall)break
   }
  }
  return total
 }
 function updateDeadlines(source){
  const now=today()
  deadlineCount=source.filter(row=>{
   const days=deadlineState(row,now)
   return days!==null&&days>=0&&days<=30
  }).length
  familyHub?.drawAlerts()
 }
 async function loadDeadlineCount(){
  if(demo)return updateDeadlines(samples)
  if(!contractsReady)return
  const now=today()
  const {count,error}=await db.from('finanzen').select('id',{head:true,count:'exact'})
   .eq('gemeinsam',true).eq('art','Fixkosten').gt('intervall',0).not('vertragspartner','is',null)
   .gte('kuendigen_bis',now).lte('kuendigen_bis',shift(now,30)).or('ende.is.null,ende.gte.'+now)
  if(!error){deadlineCount=count;familyHub?.drawAlerts()}
 }
 const reportRange=$('reportRange')
 let reportMonth=month
 function moveReport(step){
  const range=reportRange.value
  const delta=step*(range==='year'?12:Number(range))
  const index=Math.max(2000*12,Math.min(2100*12+11,monthIndex(reportMonth)+delta))
  reportMonth=iso(new Date(Date.UTC(Math.floor(index/12),index%12,1))).slice(0,7)
  drawReport()
 }
 let pdfUrl='',pdfFile
 const pdfDialog=$('pdfDialog')
 pdfDialog.onclose=()=>{
  URL.revokeObjectURL(pdfUrl)
  pdfUrl=''
  pdfFile=null
  $('pdfDownload').removeAttribute('href')
 }
 $('pdfShare').onclick=async()=>{
  try{await navigator.share({files:[pdfFile]})}
  catch(e){if(e.name!=='AbortError')$('pdfHint').textContent=tr('Bitte nutze den PDF-Download.')}
 }
 async function exportReport(single){
  const button=$(single?'pdfMonth':'pdfPeriod')
  if(!writer||view!=='money'||$('moneyContent').hidden||pdfDialog.open)return
  const keys=single?[month]:periods(reportMonth,reportRange.value)
  const {months,totals}=report(keys,rows,dates)
  const title=tr(single?'Monatsabrechnung':reportRange.value==='year'?'Jahresübersicht':'Finanzbericht')
  const period=single?monthName(month):$('reportPeriod').textContent
  const sections=[]
  const list=keys.flatMap(key=>forMonth(key).filter(r=>r.gemeinsam===true))
  if(!single)sections.push({
   name:tr('Finanzentwicklung'),labels:['Monat','Einnahmen','Ausgaben','Rücklagen','Saldo'].map(tr),
   widths:[121,98,98,98,98],rows:months.map(m=>[monthName(m.key),...[m.income,m.expenses,m.saved,m.net].map(euro)])
  })
  const names=new Map([...rows.map(r=>r.kategorie),...categories].map(k=>[k.trim().toLowerCase(),categoryLabel(k)]))
  sections.push({name:tr('Ausgaben nach Kategorie'),labels:[tr('Kategorie'),tr('Betrag')],widths:[360,153],
   rows:[...expenses(list)].sort((a,b)=>b[1]-a[1]).map(([k,value])=>[names.get(k)||k,euro(value)])})
  if(single)sections.push({
   name:tr('Buchungen'),labels:['Datum','Bezeichnung','Kategorie','Art','Betrag'].map(tr),widths:[77,143,102,83,108],
   rows:list.filter(r=>['Einnahme','Ausgabe','Fixkosten','Rücklage'].includes(r.art)).map(r=>[
    fmt(new Date(r.date),{dateStyle:'short'}),r.titel,allocation(r.bon_artikel,r.cent)?tr('Aufgeteilt'):categoryLabel(r.kategorie),tr(r.art),euro(r.cent)])
  })
  const lang=locale
  const filename='Familio-'+keys[0]+(single?'':'_'+keys.at(-1))+'.pdf'
  const original=button.textContent
  button.disabled=true
  button.textContent=tr('PDF wird erstellt …')
  try{
   const {financePDF}=await import('./pdf/export.js?v=390')
   const blob=await financePDF({title,period,totals,sections,tr,euro,stamp:fmt(new Date(),{dateStyle:'long'})})
   if(view!=='money'||document.querySelector('dialog[open]')||lang!==locale)return
   pdfFile=new File([blob],filename,{type:'application/pdf'})
   pdfUrl=URL.createObjectURL(blob)
   $('pdfDownload').href=pdfUrl
   $('pdfDownload').download=filename
   $('pdfShare').hidden=!navigator.canShare?.({files:[pdfFile]})
   $('pdfTitle').textContent=title+' · '+period
   $('pdfHint').textContent=tr('Die PDF enthält gemeinsame Finanzdaten. Prüfe vor dem Teilen den Empfänger.')
   pdfDialog.showModal()
  }catch{alert(tr('PDF konnte nicht erstellt werden. Prüfe die Verbindung und versuche es erneut.'))}
  finally{button.disabled=false;button.textContent=lang===locale?original:tr(single?'Monatsabrechnung als PDF':'Bericht als PDF')}
 }
 $('pdfMonth').onclick=()=>exportReport(true)
 $('pdfPeriod').onclick=()=>exportReport(false)
 function drawReport(){
  const keys=periods(reportMonth,reportRange.value)
  const {months,totals}=report(keys,rows,dates)
  $('reportPeriod').textContent=reportRange.value==='year'?reportMonth.slice(0,4):monthName(keys[0])+' – '+monthName(keys.at(-1))
  $('reportPrev').disabled=keys[0]==='2000-01'
  $('reportNext').disabled=keys.at(-1)==='2100-12'
  $('reportTotals').replaceChildren(line(tr('Einnahmen'),euro(totals.income)),line(tr('Ausgaben'),euro(totals.expenses)),
   line(tr('Rücklagen'),euro(totals.saved)),line(tr('Saldo'),euro(totals.net)))
  const prior=previousPeriod(keys)
  $('priorReport').hidden=!prior.length
  const comparison=$('priorTotals')
  comparison.replaceChildren()
  if(prior.length){
   const before=report(prior,rows,dates).totals
   comparison.append(element('p',monthName(prior[0])+' – '+monthName(prior.at(-1))))
   for(const [key,name] of Object.entries({income:'Einnahmen',expenses:'Ausgaben',saved:'Rücklagen',net:'Saldo'})){
    const delta=totals[key]-before[key]
    comparison.append(line(tr(name),(delta>0?'+':'')+euro(delta),tr('Zuvor')+' '+euro(before[key])))
   }
  }
  const peak=Math.max(1,...months.flatMap(m=>[m.income,m.expenses]))
  const box=$('reportRows')
  box.replaceChildren()
  for(const m of months){
   const b=element('button','','periodRow')
   b.setAttribute('aria-pressed',String(m.key===month))
   b.append(element('strong',monthName(m.key)),element('b',euro(m.net),m.net<0?'negative':''))
   for(const field of ['income','expenses']){
    const track=element('span','','reportTrack'),bar=element('i','',field)
    bar.style.width=100*m[field]/peak+'%'
    track.append(bar)
    b.append(track,element('span',euro(m[field])))
   }
   if(m.saved)b.append(element('small',tr('Rücklagen')),element('small',euro(m.saved)))
   b.setAttribute('aria-label',[monthName(m.key),tr('Einnahmen'),euro(m.income),tr('Ausgaben'),euro(m.expenses),tr('Rücklagen'),euro(m.saved),tr('Saldo'),euro(m.net)].join(' '))
   b.onclick=()=>{ $('report').open=false;showMonth(m.key);$('balance').scrollIntoView({block:'start'}) }
   box.append(b)
  }
 }
 $('reportPrev').onclick=()=>moveReport(-1)
 $('reportNext').onclick=()=>moveReport(1)
 reportRange.onchange=()=>{reportMonth=month;drawReport()}
 $('report').ontoggle=()=>{if($('report').open){reportMonth=month;drawReport()}}
 const shortDate=d=>fmt(new Date(d),{dateStyle:'short'})
 $('newContract').onclick=()=>{
  $('newSeries').click()
  $('moneyHeading').textContent=tr('Neuer Vertrag')
  $('provider').required=true
  $('provider').placeholder=tr('Anbieter eingeben')
  options()
 }
 function drawContracts(){
  $('contractMissing').hidden=contractsReady
  $('contracts').hidden=!contractsReady
  if(!contractsReady)return
  const now=today(),limit=shift(now,30)
  updateDeadlines(rows)
  const list=$('contractList'),past=$('contractPast')
  list.replaceChildren()
  past.replaceChildren()
  let cost=0,urgent=0,count=0
  for(const r of rows.filter(r=>r.vertragspartner&&r.intervall&&r.art==='Fixkosten')
   .sort((a,b)=>(a.kuendigen_bis||'z').localeCompare(b.kuendigen_bis||'z')||a.titel.localeCompare(b.titel,locale))){
   const ended=r.ende&&r.ende<now,d=r.kuendigen_bis
   const status=ended?tr('Beendet'):r.tag>now?tr('Geplant'):paused(r,now)?tr('Pausiert'):tr('Aktiv')
   cost+=dates(r,month).length*r.cent
   if(!ended){
    count++

    if(d&&d<=limit)urgent++
   }
   const note=[r.vertragspartner,tr(intervals[r.intervall]),status,r.ende&&tr('bis ')+shortDate(r.ende)]
   if(d&&!ended)note.push((d<now?tr('Frist verstrichen am '):tr('Kündigen bis '))+shortDate(d))
   const item=line(r.titel,euro(r.cent),note.filter(Boolean).join(' · '),r)
   if(!ended&&d&&d<=limit)item.classList.add('dueContract')
   ;(ended?past:list).append(item)
   const days=deadlineState(r,now)
   if(days!==null&&days>=0){
    const reminder=element('button',tr('Erinnerungsaufgabe anlegen'),'deadlineButton')
    reminder.onclick=()=>{
     taskForm()
     $('taskTitle').value=tr('Kündigungsfrist prüfen')+' · '+shortDate(d)
     $('taskPerson').value=''
     const target=shift(d,-Number($('noticeDays').value))
     $('taskDate').value=target<today()?today():target
     const time=berlinTime()
     $('taskTime').value=$('taskDate').value===today()&&time>='09:00'?'':'09:00'
     $('taskLead').value=$('taskTime').value?'0':''
     taskFields()
     if(!$('taskTime').value)$('taskTime').focus()
    }
    list.append(reminder)
   }
  }
  past.hidden=false
  $('contractArchive').hidden=!past.childElementCount
  $('contracts').querySelector('summary').textContent=tr('Verträge & Abos')+(urgent?' · '+tr('Fristen prüfen')+' ('+urgent+')':'')
  $('contractSum').textContent=count+ tr(' laufend oder geplant · ')+monthName(month)+tr(' gesamt ')+euro(cost)
 }
 function drawSeries(list){
  drawContracts()
  const current=today()
  const active=$('seriesList'),past=$('pastSeries')
  active.replaceChildren()
  past.replaceChildren()
  const sums=$('seriesTotals')
  sums.replaceChildren(element('p',monthName(month)))
  for(const label of ['Einnahme','Fixkosten','Ausgabe','Rücklage']){
   const total=list.filter(r=>r.intervall&&r.art===label).reduce((n,r)=>n+r.cent,0)
   if(total)sums.append(line(({Einnahme:tr('Einnahmen'),Ausgabe:tr('Ausgaben'),Rücklage:tr('Rücklagen')})[label]||tr(label),euro(total)))
  }
  if(sums.childElementCount===1)sums.append(element('p',tr('Keine wiederkehrenden Zahlungen in diesem Monat.')))
  for(const row of rows.filter(r=>r.intervall).sort((a,b)=>a.titel.localeCompare(b.titel,locale))){
   const ended=row.ende&&row.ende<current
   const status=ended?tr('Beendet'):paused(row,current)?tr('Pausiert'):row.tag>current?tr('Geplant'):tr('Aktiv')
   const note=[status,tr(row.art),tr(intervals[row.intervall]),tr('ab ')+shortDate(row.tag),row.ende?tr('bis ')+shortDate(row.ende):'',dates(row,month).length+tr(' × im ')+monthName(month)]
   const target=ended?past:active
   target.append(line(row.titel,euro(row.cent),note.filter(Boolean).join(' · '),row))
  }
  $('seriesArchive').hidden=!past.childElementCount
 }
 function addPause(von=today(),bis=''){
  const box=element('div','','pauseRow')
  for(const [text,value] of [[tr('Ab'),von],[tr('Bis einschließlich (optional)'),bis]]){
   const label=element('label',text),input=document.createElement('input')
   input.type='date'
   input.min='2000-01-01'
   input.max='2100-12-31'
   input.required=text===tr('Ab')
   input.value=value||''
   label.append(input)
   box.append(label)
  }
  const remove=element('button',tr('Pause entfernen'))
  remove.type='button'
  remove.onclick=()=>box.remove()
  const resume=element('button',tr('Heute fortsetzen'))
  resume.type='button'
  const [start,end]=box.querySelectorAll('input')
  const sync=()=>{
   end.min=start.value||'2000-01-01'
   resume.hidden=!start.value||start.value>today()||!!end.value&&end.value<today()
  }
  start.onchange=end.onchange=sync
  resume.onclick=()=>{
   if(start.value===today())box.remove()
   else{end.value=shift(today(),-1);sync()}
  }
  sync()
  box.append(resume,remove)
  $('pauseRows').append(box)
 }
 $('pauseAdd').onclick=()=>addPause()
 $('endSeries').onclick=()=>{$('moneyEnd').value=today();options()}
 $('newSeries').onclick=()=>{open();kind.value='Fixkosten';kind.onchange()}
 function line(title,amount,note='',row=null){
  const el=element(row?'button':'div','','moneyLine')
  const label=element('span',title)
  if(note)label.append(element('small',note))
  el.append(label,element('b',amount))
  if(row)el.onclick=()=>open(row)
  return el
 }
 function drawInsights(){
  const bons=receipts(rows)
  const date=r=>fmt(new Date(r.tag),{dateStyle:'medium'})
  const literPrice=n=>new Intl.NumberFormat(locale,{minimumFractionDigits:3,maximumFractionDigits:3}).format(n)+tr(' €/Liter')
  const number=n=>new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(n)
  function show(id,items){
   $(id).replaceChildren(...(items.length?items:[element('p',tr('Keine passenden Einträge.'))]))
  }
  function search(id,values){
   const q=keyFor($(id).value)
   return !q||keyFor(values.join(' ')).includes(q)
  }
  function archive(){
   const list=bons.filter(r=>search('findReceipt',[r.titel,r.tag,date(r),shortDate(r.tag),euro(r.cent),...(r.bon_artikel||[]).map(i=>i.name)]))
   show('archive',list.map(r=>line(r.titel,euro(r.cent),date(r)+(r.mit_foto?' · '+tr('Foto'):''),r)))
  }
  let priceGroups
  function compare(){
   priceGroups??=prices(bons)
   const groups=priceGroups.filter(g=>search('findPrice',[g.name]))
   show('prices',groups.map(g=>{
    const box=document.createElement('details')
    const cost=n=>g.fuel?literPrice(n):euro(n)
    const best=g.offers.reduce((a,b)=>a.price<=b.price?a:b)
    box.append(element('summary',g.name+' · '+tr('Günstigster Preis')+' '+cost(best.price)+' · '+best.row.titel))
    const stores=latestByStore(g.offers)
    if(stores.length>1){
     box.append(element('h3',tr('Letzter Preis je Händler')))
     for(const {row,price} of stores){
      const diff=price-stores[0].price
      box.append(line(row.titel,cost(price),date(row)+' · '+(diff?'+'+cost(diff):tr('Günstigster Preis')),row))
     }
     box.append(element('h3',tr('Alle erfassten Preise')))
    }
    for(const {row,price} of g.offers)box.append(line(row.titel,cost(price),date(row),row))
    return box
   }))
  }
  function tanks(){
   const list=logbook(bons).filter(e=>search('findVehicle',[e.vehicle||'']))
   const total=list.reduce((n,e)=>n+e.item.cent,0)
   const lines=list.map(e=>{
    const info=[date(e.row),e.vehicle,e.km!=null?number(e.km)+' km':'',number(e.liters)+' l',literPrice(e.price),
     e.invalid?tr('Kilometerstand prüfen'):e.rate?number(e.rate)+' l/100 km':e.full===false?tr('Teilfüllung'):e.full?tr('Vollgetankt'):tr('Füllstand unbekannt')]
    return line(e.row.titel,euro(e.item.cent),info.filter(Boolean).join(' · '),e.row)
   })
   if(lines.length)lines.unshift(line(tr('Kraftstoffkosten'),euro(total),tr('Alle Monate')))
   show('fuelLog',lines)
  }
  for(const [panel,input,fn] of [['archivePanel','findReceipt',archive],['pricePanel','findPrice',compare],['fuelPanel','findVehicle',tanks]]){
   $(input).oninput=fn
   $(panel).ontoggle=()=>{if($(panel).open)fn()}
   if($(panel).open)fn()
  }
  const months=periods(month,'6').slice(-4)
  const maps=months.map(m=>expenses(forMonth(m)))
  const current=maps.pop()
  const labels=new Map([...categories,...rows.map(r=>r.kategorie)].map(k=>[k.trim().toLowerCase(),categoryLabel(k)]))
  const comparisons=[...new Set([current,...maps].flatMap(m=>[...m.keys()]))].map(k=>{
   const value=current.get(k)||0
   const avg=Math.round(maps.reduce((s,m)=>s+(m.get(k)||0),0)/3)
   return {name:labels.get(k)||k,value,avg,delta:value-avg}
  }).sort((a,b)=>b.delta-a.delta)
  const enough=maps.length===3&&maps.every(m=>m.size)
  if(!enough)return show('trends',[element('p',tr('Für den Vergleich fehlen Ausgaben in den drei Vormonaten.'))])
  const result=comparisons.map(c=>line(c.name,(c.delta>0?'+':'')+euro(c.delta),euro(c.value)+' · Ø '+euro(c.avg)))
  const top=comparisons.find(c=>c.delta>0)
  if(top)result.unshift(element('p',tr('Bei Rückkehr zum bisherigen Durchschnitt könntest du sparen')+' · '+top.name+' · '+euro(top.delta),'planWarning'))
  show('trends',result)
 }
 function warnings(list){
  return thresholds(list,expenses(list)).map(({row,level,value})=>
   tr('Budget')+' · '+row.titel+' · '+level+' % '+tr('erreicht')+' · '+euro(value)+' / '+euro(row.cent))
 }
 const deviceButton=$('budgetDevice')
 const deviceKey='familio-budget-'+uid
 const notified=new Set()
 let notify=false
 try{notify=localStorage.getItem(deviceKey)==='1'}catch{}
 function deviceLabel(){
  deviceButton.textContent=tr(notify?'Budgethinweise auf diesem Gerät ausschalten':'Budgethinweise auf diesem Gerät einschalten')
 }
 deviceButton.hidden=demo
 deviceLabel()
 onLanguageChange(deviceLabel)
 deviceButton.onclick=async()=>{
  deviceButton.disabled=true
  try{
   if(!notify){
    if(!('Notification' in window)||!('serviceWorker' in navigator)||await Notification.requestPermission()!=='granted')throw Error()
    if(!registration)await preparePush()
   }
   localStorage.setItem(deviceKey,notify?'0':'1')
   notify=!notify
   deviceLabel()
   if(notify)currentWarnings(rows)
  }catch{alert(tr('Mitteilungen nicht verfügbar. Bitte Geräteberechtigungen prüfen.'))}
  finally{deviceButton.disabled=false}
 }
 async function deviceWarnings(list,day){
  if(!notify||demo||!registration||!('Notification' in window)||Notification.permission!=='granted')return
  const key=deviceKey+'-sent'
  for(const {row,level} of thresholds(list,expenses(list))){
   const id=row.id+'-'+monthOf(day)
   try{
    const seen=JSON.parse(localStorage.getItem(key)||'{}')
    const tag=id+'-'+level
    if(notified.has(tag)||seen[id]>=level)continue
    notified.add(tag)
    try{
     await registration.showNotification('Familio',{body:tr('Budget')+' · '+level+' % '+tr('erreicht'),tag:'budget-'+id})
     const latest=JSON.parse(localStorage.getItem(key)||'{}')
     const keep=Object.entries(latest).filter(([k])=>k.endsWith(monthOf(day)))
     localStorage.setItem(key,JSON.stringify({...Object.fromEntries(keep),[id]:Math.max(latest[id]||0,level)}))
    }catch{notified.delete(tag)}
   }catch{return}
  }
 }
 function currentWarnings(source){
  const day=today()
  const list=forMonth(monthOf(day),source).filter(r=>r.date<=day)
  budgetWarnings=figures.hidden||$('dash-finance').hidden?
   thresholds(list,expenses(list)).map(({level})=>tr('Budget')+' · '+level+' % '+tr('erreicht')):warnings(list)
  deviceWarnings(list,day)
  familyHub?.drawAlerts()
 }
 function expenses(list){
  const totals=new Map()
  for(const r of list){
   if(r.art!=='Ausgabe'&&r.art!=='Fixkosten')continue
   const parts=allocation(r.bon_artikel,r.cent)
   if(!parts)totals.set(group(r),(totals.get(group(r))||0)+r.cent)
   else for(const [category,cent] of parts){
    const key=group({kategorie:category})
    totals.set(key,(totals.get(key)||0)+cent)
   }
  }
  return totals
 }
 function summaryOf(list){
  const sum=type=>list.reduce((n,r)=>n+(r.art===type?r.cent:0),0)
  const income=sum('Einnahme'),fixed=sum('Fixkosten'),variable=sum('Ausgabe'),saved=sum('Rücklage')
  const remaining=income-fixed-variable-saved
  return {income,fixed,variable,saved,remaining}
 }
 function dailyLimit(remaining,left){return Math.floor(Math.max(0,remaining)/left)}
 const lastMonth=()=>monthOf(shift(monthOf(today())+'-01',-1))
 let reviewKey=lastMonth(),reviewSource=[],reviewTicket=0
 const reviewDialog=$('reviewDlg')
 function reviewCard(source){
  const key=lastMonth()
  const box=$('reviewHome')
  box.hidden=false
  box.replaceChildren(element('strong',tr('Monatsrückblick')+' · '+monthName(key)))
  if(!source||figures.hidden||$('dash-finance').hidden)return
  const {remaining}=summaryOf(forMonth(key,source))
  box.append(element('small',tr('Saldo')+' · '+euro(remaining)))
 }
 function drawReview(){
  const key=reviewKey
  const day=today()
  $('reviewMonth').textContent=monthName(key)
  $('reviewBack').disabled=key<='2000-01'
  $('reviewNext').disabled=key>=monthOf(day)
  const entries=m=>forMonth(m,reviewSource).filter(r=>r.date<=day&&r.gemeinsam===true)
  const list=entries(key)
  const {income,variable,fixed,saved,remaining}=summaryOf(list)
  const surplus=income-fixed-variable
  const box=$('reviewData')
  const hero=element('article','','reviewHero')
  hero.append(element('div',tr('Überschuss vor Rücklagen')),element('strong',euro(surplus)))
  if(income>0)hero.append(element('p',tr('Sparquote')+' · '+new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:1}).format(surplus/income)))
  box.replaceChildren(hero,element('p',tr('Gemeinsame Buchungen bis heute. Die Sparquote zeigt den Anteil der Einnahmen nach Abzug der Ausgaben.')))
  box.append(line(tr('Einnahmen'),euro(income)),line(tr('Ausgaben inkl. Fixkosten'),euro(fixed+variable)),line(tr('Rücklagen'),euro(saved)),line(tr('Saldo'),euro(remaining)))
  const previous=monthOf(shift(key+'-01',-1))
  const prior=entries(previous).filter(r=>key!==monthOf(day)||r.date.slice(8)<=day.slice(8))
  if(prior.some(r=>['Fixkosten','Ausgabe'].includes(r.art))){
   const last=summaryOf(prior)
   const delta=variable+fixed-last.fixed-last.variable
   box.append(line(tr('Ausgabenänderung'),(delta>0?'+':'')+euro(delta),key===monthOf(day)?tr('Gleicher Zeitraum im Vormonat'):monthName(previous)))
  }
  const names=new Map([...list.map(r=>r.kategorie),...categories].map(k=>[k.trim().toLowerCase(),categoryLabel(k)]))
  const top=[...expenses(list)].sort((a,b)=>b[1]-a[1]).slice(0,3)
  if(top.length)box.append(element('h3',tr('Größte Ausgabenkategorien')))
  for(const [k,v] of top)box.append(line(names.get(k)||k,euro(v)))
  box.append(element('h3',tr('Energie & Wasser')))
  const meters=household.meters()
  const usage=monthlyUsage(meters||[],key,day)
  if(!usage.length)box.append(element('p',tr(meters?'Keine vergleichbaren Ablesungen.':'Zählerdaten nicht verfügbar.')))
  for(const u of usage){
   const label=tr({power:'Strom',water:'Wasser',gas:'Gas'}[u.code])
   const value=(u.estimate?'≈ ':'')+u.value.toLocaleString(locale,{maximumFractionDigits:3})+(u.code==='power'?' kWh':' m³')
   box.append(line(u.name,u.days?value:'–',[label,u.days+' / '+u.total+' '+tr('Tage'),u.reset?tr('Zählerstand prüfen'):''].filter(Boolean).join(' · ')))
  }
  if(usage.length)box.append(element('p',tr('Nur Tage zwischen Ablesungen zählen. ≈ bedeutet anteilig nach Tagen geschätzt.')))
 }
 openReview=async(key=lastMonth())=>{
  const token=++reviewTicket
  reviewKey=key>monthOf(today())?monthOf(today()):key
  $('reviewBack').disabled=$('reviewNext').disabled=true
  $('reviewMonth').textContent=monthName(reviewKey)
  $('reviewData').textContent=tr('Wird geladen …')
  navigate('reviewDlg','goReview')
  reviewDialog.scrollTop=0
  try{
   const [source]=await Promise.all([fetchRows(()=>token!==reviewTicket),household.refresh()])
   if(token!==reviewTicket||reviewDialog.hidden)return
   reviewSource=source
   drawReview()
  }catch{if(token===reviewTicket)$('reviewData').textContent=tr('Daten nicht verfügbar. Bitte erneut versuchen.')}
 }
 reviewDialog.addEventListener('pageleave',()=>{reviewTicket++;reviewSource=[];$('reviewData').replaceChildren()})
 $('reviewHome').onclick=()=>openReview()
 $('reviewSelected').onclick=()=>openReview(month)
 $('reviewBack').onclick=()=>{reviewKey=monthOf(shift(reviewKey+'-01',-1));drawReview()}
 $('reviewNext').onclick=()=>{reviewKey=monthOf(shift(reviewKey+'-01',32));drawReview()}
 function homeFigures(source){
  const day=today(),target=monthOf(day)
  const list=forMonth(target,source)
  const {income,fixed,variable,saved,remaining}=summaryOf(list)
  const spent=fixed+variable+saved
  const days=new Date(Date.UTC(+target.slice(0,4),+target.slice(5),0)).getUTCDate()-Number(day.slice(8))+1
  const box=$('cashFigures')
  box.replaceChildren(element('div',monthName(target)+tr(' · inkl. geplanter Buchungen'),'cashPeriod'))
  if(!list.some(r=>r.art!=='Budget')){
   box.append(element('p',tr('Noch keine Buchungen in diesem Monat.')))
   return
  }
  const main=element('div','','cashMain')
  const field=(title,value)=>{
   const item=element('div',title)
   item.append(element('strong',euro(value)))
   return item
  }
  main.append(field(tr('Monatssaldo'),remaining),field(tr('Pro Tag übrig'),dailyLimit(remaining,days)))
  main.classList.toggle('deficit',remaining<0)
  box.append(main)
  if(income){
   const bar=element('progress','')
   bar.value=Math.min(1,spent/income)
   bar.setAttribute('aria-label',tr('Anteil der Einnahmen für Ausgaben und Rücklagen'))
   box.append(bar)
  }
  box.append(line(tr('Einnahmen'),euro(income)),line(tr('Ausgaben inkl. Fixkosten'),euro(fixed+variable)))
  if(saved)box.append(line(tr('Rücklagen'),euro(saved)))
  if(remaining<0)box.append(element('p',tr('Zum Monatsende fehlen ')+euro(-remaining)+'.','cashAlert'))
 }
 function drawForecast(list,remaining,totals){
  const box=$('forecast')
  const now=today()
  const past=month<monthOf(now)
  const current=month===monthOf(now)
  const days=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate()
  const left=past?0:days-(current?Number(now.slice(8))-1:0)
  const future=list.filter(r=>r.date>now&&r.art!=='Budget')
  const upcoming=type=>future.reduce((sum,r)=>sum+(r.art===type?r.cent:0),0)
  const fixed=upcoming('Fixkosten'),income=upcoming('Einnahme')
  const out=upcoming('Ausgabe'),saved=upcoming('Rücklage')
  box.replaceChildren(element('h2',past?tr('Monatsergebnis'):tr('Finanzprognose')))
  const warn=message=>box.append(element('p',message,'planWarning'))
  if(remaining<0)warn((past?tr('Fehlbetrag im Monat'):tr('Geplanter Fehlbetrag zum Monatsende'))+' · '+euro(-remaining))
  for(const r of list.filter(r=>r.art==='Budget')){
   const over=(totals.get(group(r))||0)-r.cent
   if(over>0)warn(categoryLabel(r.kategorie)+' · '+euro(over)+tr(' über Budget'))
  }
  if(past){
   box.append(line(tr('Monatsergebnis'),euro(remaining),monthName(month)))
   return
  }
  const daily=dailyLimit(remaining,left)
  const hero=element('div','','planHero')
  hero.append(element('div',tr('Tagesbudget')),element('strong',euro(daily)),
   element('div',countLabel(left,'Tag')+(current?tr(' inkl. heute'):tr(' im Monat'))))
  box.append(hero)
  if(current)box.append(line(tr('Saldo bis heute'),euro(remaining-income+fixed+out+saved)))
  box.append(line(tr('Geplante Einnahmen'),euro(income)),line(tr('Anstehende Fixkosten'),euro(-fixed)))
  if(out)box.append(line(tr('Weitere Ausgaben'),euro(-out)))
  if(saved)box.append(line(tr('Rücklagen'),euro(-saved)))
  box.append(line(tr('Zum Monatsende'),euro(remaining)))
  box.append(element('p',tr('Der positive Monatssaldo wird auf die verbleibenden Tage verteilt. Grundlage sind alle erfassten Buchungen nach Datum, ohne Kontostand oder Übertrag.')))
  if(future.length){
   const details=element('details','')
   details.append(element('summary',(current?tr('Ab morgen'):tr('Im Monat'))+tr(' geplant (')+future.length+')'))
   for(const r of future)details.append(line(r.titel,euro(r.art==='Einnahme'?r.cent:-r.cent),shortDate(r.date)+' · '+tr(r.art),r))
   box.append(details)
  }
  const scenario=element('details','')
  const label=element('label',tr('Zusätzlich pro Tag in €'))
  const input=document.createElement('input')
  input.inputMode='decimal'
  input.placeholder='0,00'
  input.maxLength=10
  const output=element('div','','scenarioResult')
  output.setAttribute('aria-live','polite')
  input.oninput=()=>{
   const value=input.value.trim()||'0'
   if(!/^\d{1,7}([.,]\d{0,2})?$/.test(value)){
    output.replaceChildren(element('p',tr('Bitte einen Betrag wie 12,50 eingeben.')))
    return
   }
   const extra=Math.round(Number(value.replace(',','.'))*100)*left
   const result=remaining-extra
   output.replaceChildren(line(tr('Zusätzliche Ausgaben'),euro(extra)),line(tr('Neuer Monatssaldo'),euro(result)))
   if(result<0)output.append(element('p',tr('Es fehlen ')+euro(-result)+'.','planWarning'))
  }
  input.oninput()
  label.append(input)
  scenario.append(element('summary',tr('Was bleibt, wenn …?')),element('p',tr('Teste weitere Ausgaben für die verbleibenden Tage. Die Rechnung wird nicht gespeichert.')),label,output)
  box.append(scenario)
 }
 let accounts=[],moves=[],bankEdit,bankId,moving
 const bank=$('bankDialog')
 const accountName=id=>accounts.find(a=>a.id===id)?.titel||tr('Ohne Konto')
 const affects=art=>['Fixkosten','Ausgabe','Einnahme'].includes(art)
 function accountSelect(el,id,optional=false){
  el.replaceChildren(...accounts.map(a=>new Option(a.titel,a.id)))
  if(optional)el.prepend(new Option(tr('Ohne Konto'),''))
  el.value=id||''
 }
 async function bankRows(table){
  const all=[]
  for(let n=0;;n+=500){
   const part=check(await db.from(table).select('*').order('id').range(n,n+499))
   all.push(...part)
   if(part.length<500)return [...new Map(all.map(x=>[x.id,x])).values()]
  }
 }
 function balanceAt(a,until){
  if(until<a.tag)return null
  let value=a.cent
  for(const m of moves){
   if(m.tag>=a.tag&&m.tag<=until)value+=m.von===a.id?-m.cent:m.nach===a.id?m.cent:0
  }
  for(const r of rows){
   if(r.konto_id!==a.id||!affects(r.art)||r.tag>until||r.ende&&r.ende<a.tag)continue
   const first=Math.max(monthIndex(a.tag),monthIndex(r.tag))
   const last=Math.min(monthIndex(until),monthIndex(r.ende||until))
   const signed=r.art==='Einnahme'?r.cent:-r.cent
   if(!r.intervall){if(r.tag>=a.tag)value+=signed;continue}
   for(let i=first;i<=last;i++){
    const target=new Date(Date.UTC(Math.floor(i/12),i%12,1)).toISOString().slice(0,7)
    for(const d of dates(r,target))if(d>=a.tag&&d<=until)value+=signed
   }
  }
  return value
 }
 function drawAccounts(list){
  const now=today()
  const end=iso(new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)))
  const box=$('accountList')
  box.replaceChildren()
  $('createTransfer').hidden=accounts.length<2
  const history=moves.filter(m=>monthOf(m.tag)===month).sort((a,b)=>a.tag.localeCompare(b.tag))
  $('transferHistory').hidden=!history.length
  $('transfers').replaceChildren(...history.map(m=>{
   const button=line(accountName(m.von)+' → '+accountName(m.nach),euro(m.cent),shortDate(m.tag),m)
   button.onclick=()=>bankOpen(true,m)
   return button
  }))
  if(!accounts.length){
   $('accountNote').textContent=tr('Lege ein Girokonto, Bargeld oder ein Sparkonto mit Anfangsstand an.')
   return
  }
  const pair=(current,projected)=>{
   const el=element('div','','accountPair')
   for(const [label,value] of [[tr('Heute'),current],[shortDate(end)+(end>now?tr(' · Plan'):''),projected]]){
    const part=element('div',label)
    part.append(element('b',value===null?'–':euro(value),value<0?'negative':''))
    el.append(part)
   }
   return el
  }
  let total=null,planned=null
  for(const a of accounts){
   const current=balanceAt(a,now),projected=balanceAt(a,end)
   if(current!==null)total=(total??0)+current
   if(projected!==null)planned=(planned??0)+projected
   const button=element('button',a.titel,'moneyLine')
   button.append(element('small',tr(a.typ)+tr(' · ab ')+shortDate(a.tag)),pair(current,projected))
   button.onclick=()=>bankOpen(false,a)
   box.append(button)
  }
  if(accounts.length>1)box.prepend(element('strong',tr('Alle Konten')),pair(total,planned))
  const ignored=list.filter(r=>affects(r.art)&&!accounts.some(a=>a.id===r.konto_id&&r.date>=a.tag)).length
  $('accountNote').textContent=tr('Berechnet aus Anfangsstand und zugeordneten Buchungen. Kein Bankabgleich.')+(ignored?tr(' Im gewählten Monat ohne Kontowirkung (fehlende Zuordnung oder vor Startdatum) · ')+ignored:'')
 }
 function bankOpen(transfer,row=null){
  moving=transfer
  bankEdit=row
  bankId=row?.id||crypto.randomUUID()
  $('bankHeading').textContent=(moving?tr('Umbuchung'):tr('Konto'))+(row?tr(' ändern'):tr(' anlegen'))
  $('bankFields').hidden=moving
  $('moveFields').hidden=!moving
  $('bankName').required=!moving
  $('bankName').value=row?.titel||''
  $('bankKind').value=row?.typ||'Girokonto'
  $('bankDateLabel').textContent=moving?tr('Datum'):tr('Startdatum')
  $('bankAmountLabel').textContent=moving?tr('Betrag in €'):tr('Anfangsstand in € (auch negativ)')
  $('bankDate').value=row?.tag||(moving&&month!==monthOf(today())?month+'-01':today())
  $('bankDate').disabled=!!row&&!moving
  $('bankAmount').value=row?(row.cent/100).toFixed(2).replace('.',','):''
  $('bankAmount').inputMode=moving?'decimal':'text'
  $('bankRemove').hidden=!row
  $('bankError').textContent=''
  accountSelect($('moveFrom'),row?.von||accounts[0]?.id)
  accountSelect($('moveTo'),row?.nach||accounts[1]?.id)
  bank.showModal()
  bank.scrollTop=0
 }
 $('createAccount').onclick=()=>bankOpen(false)
 $('createTransfer').onclick=()=>bankOpen(true)
 $('bankForm').onsubmit=e=>{e.preventDefault();bankSave(false)}
 $('bankRemove').onclick=()=>bankSave(true)
 bank.oncancel=e=>{if(busy)e.preventDefault()}
 async function bankSave(remove){
  if(busy)return
  const fail=text=>{$('bankError').textContent=text}
  const amount=$('bankAmount').value.trim(),tag=$('bankDate').value
  const cent=Math.round(Number(amount.replace(',','.'))*100)
  const data=moving?{von:$('moveFrom').value,nach:$('moveTo').value,tag,cent}:
   {titel:$('bankName').value.trim(),typ:$('bankKind').value,cent}
  if(!moving&&!bankEdit)data.tag=tag
  if(remove){
   if(!bankEdit)return
   if(!moving&&(rows.some(r=>r.konto_id===bankId)||moves.some(m=>m.von===bankId||m.nach===bankId)))return fail(tr('Dieses Konto wird noch für Buchungen oder Umbuchungen verwendet.'))
   if(!confirm(moving?tr('Umbuchung auf beiden Konten entfernen?'):tr('Konto mit Anfangsstand löschen?')))return
  }else{
   if(!/^-?\d{1,7}([.,]\d{1,2})?$/.test(amount)||moving&&cent<=0)return fail(tr('Bitte einen gültigen Betrag eingeben.'))
   if(!moving&&!data.titel)return fail(tr('Bitte einen Namen eingeben.'))
   if(!moving&&accounts.some(a=>a.id!==bankId&&a.titel.toLowerCase()===data.titel.toLowerCase()))return fail(tr('Dieser Kontoname ist bereits vergeben.'))
   if(moving&&data.von===data.nach)return fail(tr('Bitte zwei verschiedene Konten wählen.'))
   if(moving&&[data.von,data.nach].some(id=>!accounts.some(a=>a.id===id&&a.tag<=tag)))return fail(tr('Beide Konten müssen am Buchungstag bestehen.'))
  }
  busy=true
  const buttons=[...bank.querySelectorAll('button')]
  buttons.forEach(b=>b.disabled=true)
  try{
   const entry={...data,id:bankId}
   if(demo){
    const collection=moving?moves:accounts
    if(remove)collection.splice(collection.findIndex(x=>x.id===bankId),1)
    else if(bankEdit)Object.assign(bankEdit,data)
    else collection.push(entry)
   }else{
    const table=db.from(moving?'familio_umbuchungen':'familio_konten')
    const action=bankEdit?(remove?table.delete():table.update(data)).eq('id',bankId).eq('revision',bankEdit.revision):table.insert(entry)
    if(!check(await action.select('id')).length)throw Error('changed')
   }
   bank.close()
   if(moving&&!remove)month=monthOf(tag)
   await load()
  }catch(e){
   fail(e.code==='23505'?tr('Eintrag bereits vorhanden.'):tr('Änderung nicht bestätigt. Bitte schließen und die Finanzen aktualisieren.'))
  }finally{busy=false;buttons.forEach(b=>b.disabled=false)}
 }
 function draw(){
  const list=forMonth(month)
  $('reviewSelected').hidden=month>monthOf(today())
  drawInsights()
  currentWarnings(rows)
  $('budgetAlerts').replaceChildren(...warnings(list.filter(r=>r.date<=today())).map(t=>element('p',t,'planWarning')))
  drawAccounts(list)
  drawSeries(list)
  if($('report').open){reportMonth=month;drawReport()}
  const {income,fixed,variable,saved,remaining}=summaryOf(list)
  $('balance').replaceChildren(element('div',tr('Monatssaldo')),element('strong',euro(remaining)),
   line(tr('Einnahmen'),euro(income)),line(tr('Fixkosten'),euro(fixed)),line(tr('Ausgaben'),euro(variable)),
   line(tr('Rücklagen'),euro(saved)),element('p',tr('Inklusive geplanter Buchungen bis Monatsende.')))
  const totals=expenses(list)
  drawForecast(list,remaining,totals)
  const limits=$('limits')
  limits.replaceChildren()
  const goals=rows.filter(r=>r.art==='Sparziel'&&monthOf(r.tag)<=month)
  $('goalList').replaceChildren()
  $('goalCount').textContent=' · '+goals.length
  if(!goals.length)$('goalList').append(element('p',tr('Noch keine Sparziele für diesen Monat.')))
  for(const r of list.filter(r=>r.art==='Budget').concat(goals)){
   const value=r.art==='Budget'?totals.get(group(r))||0:savings(r)
   const label=line(r.titel,euro(value)+' / '+euro(r.cent),tr(r.art)+' · '+categoryLabel(r.kategorie),r)
   const bar=element('progress','')
   bar.max=r.cent
   bar.value=value
   bar.setAttribute('aria-label',r.titel)
   label.firstChild.append(bar)
   if(value>r.cent&&r.art==='Budget')label.firstChild.append(element('small',euro(value-r.cent)+tr(' über Budget')))
   if(r.art==='Sparziel'){
    const box=element('div','','goalCard')
    const pct=new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:1,roundingMode:'floor'}).format(value/r.cent)
    const remaining=Math.max(0,r.cent-value)
    const status=remaining?tr('Noch {amount}').replace('{amount}',euro(remaining)):tr('Ziel erreicht')
    const add=element('button',tr('+ Rücklage'),'goalDeposit')
    add.onclick=()=>{
     open()
     kind.value='Rücklage'
     kind.onchange()
     $('category').value=categoryLabel(r.kategorie)
     $('moneyTitle').value=r.titel
     if($('moneyDay').value<r.tag)$('moneyDay').value=r.tag
     $('amount').focus()
    }
    box.append(label,element('strong',pct+' · '+status),add)
    $('goalList').append(box)
   }else limits.append(label)
  }
  const entries=$('entries')
  entries.replaceChildren()
  for(const r of list){
   if(r.art==='Budget')continue
   const info=[fmt(new Date(r.date),{day:'2-digit',month:'2-digit'}),tr(r.art),allocation(r.bon_artikel,r.cent)?tr('Aufgeteilt'):categoryLabel(r.kategorie),r.bon_artikel?tr('Beleg'):null,affects(r.art)&&accounts.length?accountName(r.konto_id):null,tr(intervals[r.intervall])]
   entries.append(line(r.titel,euro(r.art==='Einnahme'?r.cent:-r.cent),info.filter(Boolean).join(' · '),r))
  }
  if(!entries.childElementCount)entries.append(element('p',tr('Für diesen Monat gibt es noch keine Buchungen.')))
  const previous=expenses(forMonth(monthOf(shift(month+'-01',-1))))
  const names=new Map(rows.map(r=>[group(r),categoryLabel(r.kategorie)]))
  for(const name of categories)names.set(name.toLowerCase(),categoryLabel(name))
  drawStats(totals,previous,names)
 }
 function drawStats(totals,previous,names){
  const box=$('breakdown')
  box.replaceChildren()
  const sum=map=>Array.from(map.values()).reduce((a,b)=>a+b,0)
  const total=sum(totals)
  const last=sum(previous)
  const period=monthName(month)
  const before=monthName(monthOf(shift(month+'-01',-1)))
  const keys=Array.from(new Set([...totals.keys(),...previous.keys()]))
  keys.sort((a,b)=>(totals.get(b)||0)-(totals.get(a)||0)||(previous.get(b)||0)-(previous.get(a)||0))
  const colors=['#9174ed','#20b69d','#ee9256','#548ce0','#dc6395','#a5b74d','#bd794b','#55baca']
  const percent=new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:1})
  const color=i=>colors[i]||'hsl('+Math.round(i*137.5%360)+' 60% 55%)'
  box.append(element('h2',tr('Ausgaben im ')+period),element('p',tr('Fixkosten und variable Ausgaben bis Monatsende')))
  if(total){
   const ring=element('div','','expenseRing')
   ring.setAttribute('aria-hidden','true')
   const stops=[]
   let start=0
   const legend=element('div','','expenseLegend')
   keys.forEach((key,i)=>{
    const value=totals.get(key)
    if(!value)return
    const end=start+100*value/total
    stops.push(color(i)+' '+start+'% '+end+'%')
    start=end
    const share=value/total
    const label=line(names.get(key),euro(value),share<0.0005?'< 0,1 %':percent.format(share))
    label.prepend(circle(color(i)))
    legend.append(label)
   })
   ring.style.background='conic-gradient('+stops.join(',')+')'
   ring.append(element('b',euro(total)))
   box.append(ring,legend)
  }else{
   box.append(element('p',tr('Für diesen Monat sind noch keine Ausgaben eingetragen.')))
   if(!last)return
  }
  box.append(element('h2',tr('Monatsvergleich')))
  const difference=total-last
  const change=difference===0?tr('Gleiche Ausgaben wie im Vormonat'):euro(Math.abs(difference))+(difference>0?tr(' mehr'):tr(' weniger'))+tr(' als im Vormonat')
  box.append(element('p',change,'expenseChange'))
  function pair(title,current,prior,max){
   const section=element('div','','expensePair')
   section.append(element('b',title))
   for(const [label,value,cls] of [[period,current,'currentBar'],[before,prior,'priorBar']]){
    const track=element('div','','expenseTrack')
    const bar=element('div','',cls)
    bar.style.width=100*value/max+'%'
    track.append(bar)
    section.append(line(label,euro(value)),track)
   }
   box.append(section)
  }
  pair(tr('Insgesamt'),total,last,Math.max(total,last))
  const maximum=keys.reduce((max,key)=>Math.max(max,totals.get(key)||0,previous.get(key)||0),0)
  for(const key of keys)pair(names.get(key),totals.get(key)||0,previous.get(key)||0,maximum)
 }
 function showMonth(value){
  month=value
  $('monthNow').textContent=monthName(month)
  $('prevMonth').disabled=month==='2000-01'
  $('nextMonth').disabled=month==='2100-12'
  draw()
 }
 async function fetchRows(cancelled){
   const data=[]
   if(demo)data.push(...samples)
   else{
    for(let offset=0;;offset+=500){
     const page=fields=>db.from('finanzen').select(fields).eq('gemeinsam',true).order('id').range(offset,offset+499)
     let response=await page(contractsReady?columns:columns.split(',vertragspartner')[0])
     if(contractsReady&&offset===0&&response.error?.code==='42703'&&/vertragspartner|kundennummer|kuendigen_bis/i.test(response.error.message)){
      response=await page(columns.split(',vertragspartner')[0])
      if(!response.error)contractsReady=false
     }
     const result=check(response)
     if(cancelled())return
     data.push(...result)
     if(result.length<500)break
    }
   }
   if(cancelled())return
   return [...new Map(data.map(r=>[r.id,r])).values()]
 }
 payments=async days=>{
  const data=(await fetchRows(()=>false)).filter(r=>r.gemeinsam===true)
  return [...new Set(days.map(monthOf))].flatMap(m=>forMonth(m,data))
   .filter(r=>days.includes(r.date)&&r.art!=='Budget')
   .map(r=>({...r,amount:euro(r.art==='Einnahme'?r.cent:-r.cent)}))
 }
 financeSearch=async()=>{
  const data=await fetchRows(()=>false)
  return data.filter(r=>r.gemeinsam===true).map(r=>({
   title:r.titel,detail:tr('Finanzen')+' · '+r.tag+' · '+euro(r.cent),
   extra:[categoryLabel(r.kategorie),r.vertragspartner,...(r.bon_artikel||[]).map(i=>i.name)].join(' '),
   go:async()=>{
    month=monthOf(r.tag);navigate('money');await load()
    const hit=rows.find(x=>x.id===r.id)
    if(view==='money'&&hit&&!$('moneyContent').hidden)open(hit)
   }
  }))
 }
 let homeTicket=0
 const figures=$('cashFigures')
 const privacyKey='familio-hide-cash'
 try{figures.hidden=localStorage.getItem(privacyKey)==='1'}catch{}
 refreshCashHome=async()=>{
  const token=++homeTicket
  reviewCard()
  $('cashPrivacy').textContent=figures.hidden?tr('Anzeigen'):tr('Ausblenden')
  if(figures.hidden||$('dash-finance').hidden){figures.replaceChildren()
   try{
    const source=await fetchRows(()=>token!==homeTicket||view!=='start')
    if(source){currentWarnings(source);updateDeadlines(source)}
   }catch{await loadDeadlineCount()}
   return}
  if(!figures.childElementCount)figures.append(element('p',tr('Finanzen werden geladen …')))
  const stale=()=>token!==homeTicket||view!=='start'||figures.hidden||$('dash-finance').hidden
  try{
   const source=await fetchRows(stale)
   if(!stale()&&source){currentWarnings(source);reviewCard(source);homeFigures(source);updateDeadlines(source)}
  }catch{
   if(!stale())figures.replaceChildren(element('p',tr('Beträge nicht verfügbar. Öffne Finanzen zum erneuten Laden.')))
  }
 }
 $('cashPrivacy').onclick=()=>{
  figures.hidden=!figures.hidden
  try{localStorage.setItem(privacyKey,figures.hidden?'1':'0')}catch{}
  refreshCashHome()
 }
 async function load(){
  const ticket=++request
  $('moneyError').textContent=tr('Buchungen werden geladen …')
  $('moneyContent').hidden=true
  try{
   const [result,bankData,transferData]=await Promise.all([fetchRows(()=>ticket!==request),
    demo?accounts:bankRows('familio_konten'),demo?moves:bankRows('familio_umbuchungen')])
   if(ticket!==request||!result)return
   accounts=bankData
   moves=transferData
   rows=result
   showMonth(month)
   $('moneyError').textContent=''
   $('moneyContent').hidden=false
  }catch{
   if(ticket===request)$('moneyError').textContent=tr('Finanzen konnten nicht geladen werden. Bitte Verbindung und SQL-Updates für Konten, Belege und Verträge prüfen. Öffne die Haushaltskasse erneut.')
  }
 }
 function options(){
  $('kontoLabel').hidden=!affects(kind.value)||!accounts.length
  repeat.querySelector('[value="7"]').disabled=kind.value==='Budget'
  if(kind.value==='Budget'&&repeat.value==='7')repeat.value='1'
  $('repeatLabel').hidden=kind.value==='Sparziel'
  if(kind.value==='Sparziel')repeat.value='0'
  $('endLabel').hidden=repeat.value==='0'
  $('moneyEnd').disabled=$('endLabel').hidden
  $('contractFields').hidden=$('contractFields').disabled=!contractsReady||kind.value!=='Fixkosten'||repeat.value==='0'
  $('pauseBox').hidden=repeat.value==='0'
  $('pauseRows').querySelectorAll('input').forEach(el=>el.disabled=$('pauseBox').hidden)
  $('endSeries').hidden=!editing?.intervall||$('moneyDay').value>today()||!!$('moneyEnd').value&&$('moneyEnd').value<=today()
  $('moneyEnd').min=$('moneyDay').value
  $('kindHint').textContent=({
   Budget:tr('Vergleicht das Limit mit allen Ausgaben und Fixkosten dieser Kategorie im jeweiligen Monat.'),
   Sparziel:tr('Zählt Rücklagen derselben Kategorie ab diesem Datum bis zum angezeigten Monatsende. Verwende pro Ziel eine eigene Kategorie.'),
   Rücklage:tr('Reserviert Geld im Monat und zählt für das Sparziel. Für eine Kontobewegung zusätzlich „Geld umbuchen“ verwenden.')
  })[kind.value]||''
  $('seriesNote').textContent=editing?.intervall?tr('Ändern und Löschen betrifft die ganze Serie. Über das Enddatum kannst du künftige Wiederholungen stoppen.'):''
 }
 let scanPhoto='',savedBon,bonToken=0
 const bonList=$('bonList')
 function fuelChoices(){
  const previous=$('fuelItem').selectedOptions[0]?.box
  const options=[new Option(tr('Keine Tankposition'),'')]
  for(const box of bonList.children){
   const option=new Option(box.firstChild.value||tr('Artikel'),String(options.length))
   option.box=box
   options.push(option)
  }
  $('fuelItem').replaceChildren(...options)
  const index=options.findIndex(o=>o.box&&(o.box===previous||!previous&&o.box.fuel))
  if(index>0)$('fuelItem').selectedIndex=index
 }
 function fillFuel(){
  const item=Array.from(bonList.children).find(b=>b.fuel)
  const f=item?.fuel
  $('carName').value=f?.vehicle||''
  $('carLiters').value=String(f?.liters??'').replace('.',',')
  $('carPrice').value=String(f?.price??'').replace('.',',')
  $('carKm').value=f?.km??''
  $('carFull').value=f?.full==null?'':f.full?'yes':'no'
  $('fuelFields').open=false
  $('fuelItem').replaceChildren()
  fuelChoices()
 }
 function saveFuel(items){
  const index=$('fuelItem').selectedIndex-1
  const old=items.findIndex(i=>i.fuel)
  if(index<0){
   if(old>=0){
    if(!confirm(tr('Tankdaten entfernen?')))return false
    delete items[old].fuel
   }else if($('carLiters').value||$('carPrice').value||$('carKm').value){
    alert(tr('Bitte eine Tankposition wählen.'))
    return false
   }
   return true
  }
  const decimal=id=>/^\d{1,5}([.,]\d{1,3})?$/.test($(id).value.trim())?Number($(id).value.replace(',','.')):0
  const liters=decimal('carLiters')
  const price=$('carPrice').value?decimal('carPrice'):Math.round(items[index].cent*10/liters)/1000
  const km=$('carKm').value.trim(),full=$('carFull').value
  if(!liters||!price||items[index].cent<=0||!/^\d{0,8}$/.test(km)||full==='yes'&&!km||kind.value!=='Ausgabe'||+repeat.value){
   $('fuelFields').open=true
   alert(tr('Tankdaten prüfen. Eine einmalige Ausgabe, Liter und bei Volltankung der Kilometerstand sind erforderlich.'))
   return false
  }
  if(old>=0)delete items[old].fuel
  items[index].fuel={liters,price,vehicle:$('carName').value.trim(),km:km?Number(km):null,full:full?full==='yes':null}
  return true
 }
 $('newFuel').onclick=()=>{
  open()
  $('category').value=categoryLabel('Mobilität')
  setBon(null,{items:[{name:tr('Kraftstoff'),cent:null,category:'Mobilität'}],amount:''})
  $('fuelItem').selectedIndex=1
  $('fuelFields').open=true
  $('moneyTitle').focus()
 }
 $('amount').addEventListener('input',()=>{
  if(!savedBon&&!scanPhoto&&$('fuelItem').value&&bonList.children.length===1){
   bonList.firstChild.querySelectorAll('input')[1].value=$('amount').value
   checkBon()
  }
 })
 function bonRow(name='',cent=null,category='',fuel=null){
  if(bonList.childElementCount>=200)return alert(tr('Maximal 200 Artikel pro Beleg.'))
  const box=element('div','','bonItem')
  const field=(title,value)=>{
   const input=document.createElement('input')
   input.type='text'
   input.placeholder=title
   input.setAttribute('aria-label',title)
   input.value=value
   input.required=true
   box.append(input)
   return input
  }
  field(tr('Artikel'),name).maxLength=100
  const price=field(tr('Preis in €'),cent===null?'':(cent/100).toFixed(2).replace('.',','))
  price.maxLength=11
  const del=element('button','×')
  del.type='button'
  del.setAttribute('aria-label',tr('Artikel entfernen'))
  del.onclick=()=>{const selected=$('fuelItem').selectedOptions[0]?.box===box
   box.remove()
   if(selected)fillFuel()
   else fuelChoices()
   checkBon()}
  const select=document.createElement('select')
  select.setAttribute('aria-label',tr('Artikelkategorie'))
  for(const key of categories)if(key!=='Gehalt')select.add(new Option(categoryLabel(key),key))
  const suggest=()=>suggestCategory(label.value,categoryValue($('category').value.trim()))
  const label=box.firstChild
  const assign=value=>{
   if(!Array.from(select.options).some(o=>o.value===value))select.add(new Option(categoryLabel(value),value))
   select.value=value
  }
  assign(category||suggest())
  let manual=!!category
  select.onchange=()=>{manual=true;checkBon()}
  label.oninput=()=>{
   if(!manual)assign(suggest())
   const option=Array.from($('fuelItem').options).find(o=>o.box===box)
   if(option)option.text=label.value
  }
  box.fuel=fuel
  box.append(del,select)
  bonList.append(box)
 }
 function readBon(){
  return Array.from(bonList.children,box=>{
   const [label,price]=box.querySelectorAll('input')
   const raw=price.value.trim()
   const meta=box.fuel?{fuel:box.fuel}:{}
   if($('splitBon').checked)meta.category=box.querySelector('select').value
   return {...meta,name:label.value.trim(),cent:/^-?\d{1,7}([.,]\d{1,2})?$/.test(raw)?Math.round(Number(raw.replace(',','.'))*100):NaN}
  })
 }
 function checkBon(){
  if($('bonPanel').hidden)return
  const allowed=['Ausgabe','Fixkosten'].includes(kind.value)
  $('splitLabel').hidden=!allowed
  if(!allowed)$('splitBon').checked=false
  bonList.classList.toggle('split',$('splitBon').checked)
  const items=readBon()
  const fuel=items.find(i=>i.fuel)?.fuel
  const decimal=(n,d)=>new Intl.NumberFormat(locale,{minimumFractionDigits:d,maximumFractionDigits:3}).format(n)
  $('fuelInfo').textContent=fuel?decimal(fuel.liters,2)+tr(' Liter · ')+decimal(fuel.price,3)+tr(' €/Liter'):''
  const sum=items.reduce((s,i)=>s+i.cent,0)
  const total=Math.round(Number($('amount').value.replace(',','.'))*100)
  $('bonCount').textContent=items.length+tr(' Artikel · bearbeiten')
  const parts=allocation(items,total)
  $('splitInfo').textContent=!$('splitBon').checked?'':parts?
   Array.from(parts,([key,value])=>categoryLabel(key)+' '+euro(value)).join(' · '):tr('Preise und Rabatte prüfen oder Aufteilung ausschalten.')
  const difference=total-sum
  const note=$('bonSum')
  note.classList.toggle('warning',!items.length||!Number.isFinite(difference)||difference!==0)
  note.textContent=!items.length?tr('Keine Artikel erfasst. Du kannst sie ergänzen oder nur den Gesamtbetrag buchen.'):
   !Number.isFinite(difference)?tr('Bitte Preise und Betrag prüfen.'):tr('Artikelsumme ')+euro(sum)+(difference?tr(' · Abweichung ')+euro(Math.abs(difference)):tr(' · stimmt mit dem Betrag überein'))
  const use=$('useBonSum')
  use.hidden=!allowed||!difference||!Number.isSafeInteger(sum)||sum<=0||sum>999999999||items.some(x=>!x.name)
  use.textContent=use.hidden?'':tr('Artikelsumme übernehmen')+' · '+euro(sum)
  use.onclick=()=>{
   $('amount').value=(sum/100).toFixed(2).replace('.',',')
   $('amount').dispatchEvent(new Event('input',{bubbles:true}))
  }
  const day=$('moneyDay').value
  const found=day&&total>0&&forMonth(monthOf(day)).find(r=>r.id!==draftId&&r.date===day&&r.cent===total&&['Ausgabe','Fixkosten'].includes(r.art))
  $('bonDupe').textContent=found?tr('Möglicher Doppelbeleg · ')+found.titel+tr(' wurde am ')+shortDate(day)+tr(' mit ')+euro(total)+tr(' erfasst.'):''
 }
 function setBon(row,scan){
  bonToken++
  savedBon=row
  scanPhoto=scan?.photo||''
  const enabled=!!(scan||row?.bon_artikel||row?.mit_foto)
  $('bonPanel').hidden=!enabled
  $('bonPreview').open=false
  $('bonPreview').hidden=$('bonConsent').hidden=!(scanPhoto||row?.mit_foto)
  $('keepBon').checked=!!row?.mit_foto
  $('bonStatus').textContent=''
  $('bonImage').removeAttribute('src')
  if(scanPhoto)$('bonImage').src=scanPhoto
  bonList.replaceChildren()
  $('bonLines').open=false
  const items=scan?.items||row?.bon_artikel||[]
  const fuelItem=items.find(i=>/liter|super e10|diesel/i.test(i.name))
  for(const item of items)bonRow(item.name,item.cent,item.category,item.fuel||(item===fuelItem?scan?.fuel:null))
  const suggested=scan&&allocation(items.map((item,i)=>({
   ...item,category:bonList.children[i].querySelector('select').value
  })),Math.round(Number(scan.amount.replace(',','.'))*100))
  $('splitBon').checked=!!(row?.bon_artikel?.some(i=>i.category)||suggested?.size>1)
  if(suggested?.size===1)$('category').value=categoryLabel(suggested.keys().next().value)
  if(suggested?.size>1&&!$('category').value)$('category').value=categoryLabel('Sonstiges')
  $('bonLines').open=!!scan&&!!items.length
  fillFuel()
  if(enabled)checkBon()
 }
 $('bonPreview').ontoggle=async()=>{
  const row=savedBon,token=bonToken
  if(!$('bonPreview').open||!row?.mit_foto||$('bonImage').hasAttribute('src'))return
  $('bonStatus').textContent=tr('Foto wird geladen …')
  try{
   const src=demo?row.bon_foto:check(await db.from('finanzen').select('bon_foto').eq('id',row.id).eq('revision',row.revision).single()).bon_foto
   if(token!==bonToken)return
   if(!src?.startsWith('data:image/jpeg;base64,'))throw Error()
   $('bonImage').src=src
   $('bonStatus').textContent=''
  }catch{if(token===bonToken)$('bonStatus').textContent=tr('Foto konnte nicht geladen werden. Bitte aktualisieren.')}
 }
 $('splitBon').onchange=()=>{
  if($('splitBon').checked)$('bonLines').open=true
  checkBon()
 }
 $('bonAdd').onclick=()=>{bonRow();fuelChoices();checkBon();bonList.lastElementChild?.firstChild.focus()}
 for(const id of ['bonList','moneyDay','amount'])$(id).addEventListener('input',checkBon)
 dialog.addEventListener('close',()=>{if(!dialog.open)setBon(null,null)})
 function open(row=null){
  $('accessNote').textContent=tr('Alle mit der Rolle „Planen“ können diesen Eintrag sehen und bearbeiten.')
  $('receiptReview').hidden=true
  $('receiptReview').open=false
  $('receiptText').textContent=''
  $('voiceReview').hidden=true
  $('voiceReview').textContent=''
  editing=row
  draftId=row?.id||crypto.randomUUID()
  $('moneyHeading').textContent=row?tr('Eintrag ändern'):tr('Neuer Eintrag')
  accountSelect($('entryAccount'),row?.konto_id,true)
  kind.value=row?.art||'Ausgabe'
  $('moneyTitle').value=row?.titel||''
  $('amount').value=row?(row.cent/100).toFixed(2).replace('.',','):''
  $('category').value=categoryLabel(row?.kategorie||'')
  $('categories').replaceChildren(...[...new Set([...categories,...rows.map(r=>r.kategorie)].map(categoryLabel))].map(name=>new Option(name,name)))
  $('moneyDay').value=row?.tag||(month===monthOf(today())?today():month+'-01')
  repeat.value=row?.intervall||0
  $('provider').required=false
  kind.disabled=repeat.disabled=false
  $('provider').placeholder=tr('Optional bei normalen Fixkosten')
  $('provider').value=row?.vertragspartner||''
  $('clientNo').value=row?.kundennummer||''
  $('deadline').value=row?.kuendigen_bis||''
  $('moneyEnd').value=row?.ende||''
  $('pauseRows').replaceChildren()
  for(const pause of row?.pausen||[])addPause(pause.von,pause.bis)
  setBon(row,null)
  $('deleteMoney').hidden=!row
  options()
  dialog.showModal()
  dialog.scrollTop=0
 }
 async function save(remove){
  if(busy)return
  const row=editing
  const amount=$('amount').value.trim()
  const data={art:kind.value,titel:$('moneyTitle').value.trim(),kategorie:row&&categoryLabel(row.kategorie)===$('category').value.trim()?row.kategorie:categoryValue($('category').value.trim()),
   cent:Math.round(Number(amount.replace(',','.'))*100),tag:$('moneyDay').value,
   intervall:+repeat.value,ende:repeat.value==='0'?null:$('moneyEnd').value||null}
  if(!remove&&contractsReady){
   const allowed=data.art==='Fixkosten'&&data.intervall
   data.vertragspartner=allowed&&$('provider').value.trim()||null
   data.kundennummer=data.vertragspartner&&$('clientNo').value.trim()||null
   data.kuendigen_bis=data.vertragspartner&&$('deadline').value||null
   if($('provider').required&&!allowed)return alert(tr('Für einen Vertrag bitte wiederkehrende Fixkosten wählen.'))
   if(allowed&&!data.vertragspartner&&($('provider').required||$('deadline').value||$('clientNo').value.trim()))return alert(tr('Bitte den Anbieter eintragen.'))
   if(row?.vertragspartner&&!data.vertragspartner&&!confirm(tr('Vertragsdaten aus dieser Serie entfernen?')))return
  }
  data.konto_id=affects(data.art)?$('entryAccount').value||null:null
  if(!remove&&data.konto_id&&!data.intervall&&accounts.find(a=>a.id===data.konto_id).tag>data.tag)return alert(tr('Dieses Konto beginnt erst nach dem Buchungsdatum.'))
  data.pausen=data.intervall?Array.from($('pauseRows').children,box=>{
   const [start,end]=box.querySelectorAll('input')
   return {von:start.value,bis:end.value||null}
  }):[]
  if(!remove&&data.intervall&&rows.some(r=>r.id!==draftId&&['art','tag','cent','intervall'].every(k=>r[k]===data[k])&&group(r)===group(data)&&r.titel.trim().toLowerCase()===data.titel.toLowerCase()))return alert(tr('Diese Serie existiert bereits.'))
  if(remove){
   if(!row||!confirm(row.intervall?tr('Die gesamte Serie löschen?'):tr('Eintrag löschen?')))return
  }else{
   if(!data.titel||!data.kategorie)return alert(tr('Bitte Bezeichnung und Kategorie eingeben.'))
   if(!/^\d{1,7}([.,]\d{1,2})?$/.test(amount)||data.cent<1)return alert(tr('Bitte einen positiven Betrag eingeben, z. B. 35,90.'))
  }
  if(!remove&&!$('bonPanel').hidden){
   checkBon()
   const items=readBon()
   if(items.some(i=>!i.name||!Number.isFinite(i.cent)))return alert(tr('Bitte die Artikelnamen und Preise prüfen.'))
   if($('splitBon').checked&&!allocation(items,data.cent))return alert(tr('Preise und Rabatte prüfen oder Aufteilung ausschalten.'))
   if($('bonDupe').textContent&&!confirm($('bonDupe').textContent+tr(' Trotzdem speichern?')))return
   if(items.length&&items.reduce((n,i)=>n+i.cent,0)!==data.cent&&!confirm(tr('Die Artikelsumme weicht ab. Trotzdem den eingegebenen Gesamtbetrag buchen?')))return
   if(!saveFuel(items))return
   data.bon_artikel=items
   if(!$('keepBon').checked)data.bon_foto=null
   else if(scanPhoto)data.bon_foto=scanPhoto
   if(demo)data.mit_foto=$('keepBon').checked
  }
  busy=true
  $('saveMoney').disabled=$('deleteMoney').disabled=dialog.querySelector('.close').disabled=true
  try{
   const entry={...data,id:draftId,gemeinsam:true}
   if(demo){
    if(remove)samples.splice(samples.findIndex(r=>r.id===row.id),1)
    else if(row)Object.assign(samples.find(r=>r.id===row.id),data)
    else samples.push(entry)
   }else{
    const table=db.from('finanzen')
    const action=row?(remove?table.delete():table.update(data)).eq('gemeinsam',true).eq('id',row.id).eq('revision',row.revision):table.insert(entry)
    if(!check(await action.select('id')).length)throw Error('changed')
   }
   dialog.close()
   if(!remove&&data.tag!==row?.tag)month=monthOf(data.tag)
   await load()
  }catch(e){
   alert(e.code==='23505'?tr('Eintrag bereits vorhanden. Bitte die Übersicht prüfen.'):e.message==='changed'?tr('Eintrag wurde geändert. Bitte erneut öffnen.'):tr('Speicherung unklar. Bitte Einträge aktualisieren und prüfen.'))
   await load()
  }finally{
   busy=false
   $('saveMoney').disabled=$('deleteMoney').disabled=dialog.querySelector('.close').disabled=false
  }
 }
 dialog.oncancel=e=>{if(busy)e.preventDefault()}
 $('moneyForm').onsubmit=e=>{e.preventDefault();save(false)}
 $('deleteMoney').onclick=()=>save(true)
 repeat.onchange=$('moneyDay').onchange=$('moneyEnd').onchange=options
 kind.onchange=()=>{
  checkBon()
  if(!editing)repeat.value=['Fixkosten','Budget'].includes(kind.value)?'1':'0'
  options()
 }
 const prefix='#kasse='
 $('moneySiri').hidden=false
 $('voiceUrl').value=location.origin+location.pathname+prefix
 $('copyVoice').onclick=async()=>{
  try{
   await navigator.clipboard.writeText($('voiceUrl').value)
   $('copyVoice').textContent=tr('Kopiert')
  }catch{
   $('voiceUrl').select()
   $('copyVoice').textContent=tr('Markierten Linkanfang kopieren')
  }
 }
 function reviewSentence(sentence){
  const draft=moneyDraft(sentence)
  open()
  $('moneyHeading').textContent=tr('Buchung prüfen')
  $('voiceReview').hidden=false
  $('voiceReview').textContent='„'+sentence+'“'
  $('moneyTitle').value=draft.title
  $('amount').value=draft.amount
  $('moneyDay').value=draft.day
  $('category').value=categoryLabel(draft.category)
  kind.value=draft.kind
  options()
  if(!draft.amount)$('accessNote').textContent=tr('Bitte den Betrag für die gemeinsame Haushaltskasse ergänzen.')
 }
 $('profile').addEventListener('close',()=>{
  $('copyVoice').textContent=tr('Linkanfang kopieren')
  $('spokenMoney').value=''
 })
 $('voiceForm').onsubmit=e=>{
  e.preventDefault()
  const sentence=$('spokenMoney').value.trim()
  if(!sentence)return
  $('profile').close()
  openMoneyDraft(sentence)
 }
 async function readMoneyLink(){
  if(!location.hash.startsWith(prefix))return
  const raw=location.hash.slice(prefix.length)
  history.replaceState(null,'',location.pathname+location.search)
  let sentence
  try{sentence=decodeURIComponent(raw.replaceAll('+',' ')).trim()}
  catch{return alert(tr('Bitte die URL-Codierung im Kurzbefehl prüfen.'))}
  if(!sentence||sentence.length>250)return alert(tr('Bitte eine kurze Buchung mit Betrag und Euro diktieren.'))
  if(document.querySelector('dialog[open]'))return alert(tr('Schließe zuerst das offene Fenster und starte den Kurzbefehl erneut.'))
  await openMoneyDraft(sentence)
 }
 async function openMoneyDraft(sentence){
  month=monthOf(today())
  navigate('money')
  await load()
  if(view==='money'&&!$('moneyContent').hidden&&!document.querySelector('dialog[open]'))reviewSentence(sentence)
 }
 window.addEventListener('hashchange',readMoneyLink)
 setupReceipt(result=>{
  open()
  $('moneyHeading').textContent=tr('Ausgabe prüfen')
  $('receiptReview').hidden=false
  $('receiptText').textContent=result.text
  $('moneyTitle').value=result.title
  $('amount').value=result.amount
  $('moneyDay').value=result.date
  $('category').value=categoryLabel(result.category)
  setBon(null,result)
  options()
  $('accessNote').textContent=tr('Prüfe die erkannten Angaben und ergänze leere Felder. Speichern übernimmt die Ausgabe in die gemeinsame Haushaltskasse.')
 })
 $('moneyLink').hidden=$('newMoney').hidden=false
 $('moneyLink').onclick=target=>{
  month=monthOf(today())
  navigate('money',target==='goContracts'?'goContracts':'')
  return load()
 }
 $('shopPrices').hidden=false
 $('shopPrices').onclick=async()=>{
  const text=$('quickName').value.trim()
  await $('moneyLink').onclick()
  if(view!=='money'||$('moneyContent').hidden)return
  $('findPrice').value=text
  $('pricePanel').open=true
  $('findPrice').dispatchEvent(new Event('input'))
  $('pricePanel').scrollIntoView({block:'start'})
 }
 $('newReceipt').hidden=false
 $('newReceipt').onclick=async()=>{
  $('newMenu').close()
  await $('moneyLink').onclick()
  if(view==='money'&&!$('moneyContent').hidden&&!document.querySelector('dialog[open]'))$('receiptStart').click()
 }
 $('cashAdd').onclick=$('newMoney').onclick=async()=>{
  if($('newMenu').open)$('newMenu').close()
  month=monthOf(today())
  navigate('money')
  await load()
  if(view==='money'&&!$('moneyContent').hidden)open()
 }
 $('prevMonth').onclick=()=>showMonth(monthOf(shift(month+'-01',-1)))
 $('nextMonth').onclick=()=>showMonth(monthOf(shift(month+'-01',32)))
 $('monthNow').onclick=()=>showMonth(monthOf(today()))
 $('addMoney').onclick=()=>open()
 $('newGoal').onclick=()=>{open();kind.value='Sparziel';kind.onchange()}
 $('reloadMoney').onclick=load
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&view==='money'&&!dialog.open&&!bank.open)load()
 })
 onLanguageChange(()=>{
  if(view==='money')showMonth(month)
  if(view==='start')refreshCashHome()
 })
 $('cashHome').hidden=false
 if(!location.hash.startsWith(prefix))refreshCashHome()
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&view==='start')refreshCashHome()
 })
 return readMoneyLink
}

function bonPhoto(canvas){
 const small=document.createElement('canvas')
 for(const [size,q] of [[1900,.82],[1550,.70],[1100,.60],[750,.5]]){
  const scale=Math.min(1,size/Math.max(canvas.width,canvas.height))
  small.width=Math.max(1,Math.round(canvas.width*scale))
  small.height=Math.max(1,Math.round(canvas.height*scale))
  small.getContext('2d').drawImage(canvas,0,0,small.width,small.height)
  const src=small.toDataURL('image/jpeg',q)
  if(src.startsWith('data:image/jpeg;base64,')&&src.length<=900000)return src
 }
 return ''
}
function setupReceipt(review){
 const dlg=$('receiptDlg')
 const status=$('receiptStatus')
 let active
 $('receiptStart').onclick=()=>{
  status.textContent=''
  dlg.showModal()
 }
 dlg.onclose=()=>active?.abort()
 $('moneyDlg').addEventListener('close',()=>{$('receiptText').textContent=''})
 for(const [button,input] of [['takeReceipt','receiptCamera'],['pickReceipt','receiptFile']]){
  $(button).onclick=()=>$(input).click()
  $(input).onchange=async()=>{
   const file=$(input).files[0]
   $(input).value=''
   if(!file)return
   active?.abort()
   const controller=new AbortController()
   active=controller
   const url=URL.createObjectURL(file)
   status.textContent=tr('Foto wird geladen …')
   try{
    const img=new Image()
    img.src=url
    await img.decode()
    if(controller.signal.aborted)return
    const scale=Math.min(1,2200/Math.max(img.naturalWidth,img.naturalHeight))
    const canvas=document.createElement('canvas')
    canvas.width=Math.round(img.naturalWidth*scale)
    canvas.height=Math.round(img.naturalHeight*scale)
    const ctx=canvas.getContext('2d',{alpha:false})
    ctx.fillStyle='white'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    status.textContent=tr('Texterkennung wird geladen …')
    const items=await recognizePage(canvas,controller.signal,()=>{status.textContent=tr('Kassenbon wird gelesen …')}).catch(err=>{
     if(err.message==='OCR'&&!controller.signal.aborted)return []
     throw err
    })
    if(controller.signal.aborted||!dlg.open)return
    let result=parseReceipt(receiptLines(items))
    if(!result.amount||!result.date){
     status.textContent=tr('Kontrast wird verbessert …')
     try{
      const retry=await recognizePage(enhanceReceipt(canvas),controller.signal,()=>{})
      const second=parseReceipt(receiptLines(retry))
      if(result.amount&&(second.conflict||(second.amount&&second.amount!==result.amount)))result.amount=''
      else if(!result.amount&&!result.conflict&&second.amount)result.amount=second.amount
      if(!result.fuel)result.fuel=second.fuel
      if(!result.date)result.date=second.date
      if(!result.title)result.title=second.title
      if(!result.category)result.category=second.category
      if(!result.items.length)result.items=second.items
      result.text+='\n\n'+second.text
     }catch{}
     if(controller.signal.aborted||!dlg.open)return
    }
    if(!result.date&&!result.amount){
     status.textContent=tr('Kein Datum oder Endbetrag erkannt. Fotografiere den unteren Bonabschnitt erneut oder erfasse die Ausgabe von Hand.')
     return
    }
    result.photo=bonPhoto(canvas)
    dlg.close()
    review(result)
   }catch{
    if(!controller.signal.aborted)status.textContent=tr('Scan fehlgeschlagen. Prüfe das Foto und die Verbindung zum Laden der Texterkennung.')
   }finally{
    URL.revokeObjectURL(url)
    if(active===controller)active=null
   }
  }
 }
}

function setupBackups(uid){
 const scope='familio-backup-v1:'+url+':'+uid
 const auto=$('backupAuto'),now=$('backupNow'),choice=$('backupChoice'),download=$('backupExport'),clear=$('backupDelete'),status=$('backupStatus')
 $('backups').hidden=false
 let busy=false,store
 const sources={
  kalenderpersonen:'*',termine:'*',aufgaben:'*',einkauf:'*',
  rezepte:'id,titel,portionen,einheit,zutaten,anleitung,revision',essensplan:'*',
  familio_konten:'*',familio_umbuchungen:'*',
  finanzen:'id,gemeinsam,art,titel,kategorie,cent,tag,intervall,ende,revision,pausen,konto_id,bon_artikel'
 }
 async function verify(){
  if((await db.auth.getSession()).data.session?.user.id!==uid||check(await db.rpc('mein_profil'))?.rolle!=='planen')throw new DisplayError(tr('Profil'))
 }
 const info=$('restoreInfo'),apply=$('restoreApply'),file=$('restoreFile')
 const names=['Kalenderprofile','Termine','Aufgaben','Einkauf','Rezepte','Essensplan','Konten','Umbuchungen','Buchungen']
 let pending
 function resetPreview(){
  pending=null
  apply.hidden=true
  info.textContent=''
 }
 choice.onchange=file.onchange=resetPreview
 $('profile').addEventListener('close',()=>{resetPreview();file.value=''})
 async function restoreRpc(payload,apply_changes){
  await verify()
  return check(await db.rpc('familio_restore_v13',{payload,apply_changes}))
 }
 function preview(local){
  run(async()=>{
   resetPreview()
   info.textContent=tr('Prüfe Sicherung …')
   let snapshot
   try{
    snapshot=local?await transaction('readonly',s=>s.get(choice.value)):JSON.parse(await file.files[0].text())
    if(snapshot.format!=='Familio-1.2'||!Number.isFinite(Date.parse(snapshot.created)))throw Error()
    for(const t of Object.keys(sources)){
     const a=snapshot.data[t]
     if(!Array.isArray(a)||a.some(r=>typeof r?.id!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(r.id)))throw Error()
    }
   }catch{info.textContent=tr('Bitte einen gültigen Familio-Export ab Version 1.2 auswählen.');return}
   try{
    const ids=await restoreRpc(snapshot.data,false)
    const additions={}
    let count=0
    const lines=Object.keys(sources).map((t,i)=>{
     const missing=new Set(ids[t])
     additions[t]=snapshot.data[t].filter(r=>missing.has(r.id.toLowerCase()))
     count+=additions[t].length
     return tr(names[i])+' · '+additions[t].length+tr(' von ')+snapshot.data[t].length
    })
    info.textContent=tr('Stand vom ')+new Date(snapshot.created).toLocaleString(locale)+'\n'+(count?tr('Fehlende Einträge\n')+lines.join('\n'):tr('Alle IDs sind bereits vorhanden.'))
    if(count&&$('profile').open){
     pending=additions
     apply.textContent=tr('Fehlende Einträge ergänzen')+' ('+count+')'
     apply.hidden=false
    }
   }catch(e){info.textContent=e.code==='PGRST202'?tr('Bitte zuerst das SQL-Update 1.3 ausführen.'):tr('Prüfung fehlgeschlagen. Datei, SQL-Update und Verbindung prüfen.')}
  })
 }
 $('restoreLocal').onclick=()=>preview(true)
 $('restoreCheck').onclick=()=>preview(false)
 apply.onclick=()=>run(async()=>{
  if(!pending||!confirm(tr('Fehlende Einträge für die ganze Familie ergänzen? Dies kann Salden, Termine und Erinnerungen verändern.')))return
  const payload=pending
  resetPreview()
  info.textContent=tr('Wiederherstellung läuft …')
  try{
   const result=await restoreRpc(payload,true)
   alert(tr('Ergänzte Einträge: {n}. Familio lädt neu.').replace('{n}',Object.values(result).reduce((n,a)=>n+a.length,0)))
   location.reload()
  }catch(e){
   info.textContent=e.code==='23505'?tr('Namens- oder Terminkonflikt. Die Datenbank hat den gesamten Import zurückgesetzt.'):tr('Import nicht bestätigt. Bitte erneut prüfen, bevor du es wieder versuchst.')
  }
 })
 function transaction(mode,action){
  return new Promise((resolve,reject)=>{
   const tx=store.transaction('copies',mode)
   tx.onabort=()=>reject(tx.error)
   const result=action(tx.objectStore('copies'))
   tx.oncomplete=()=>resolve(result?.result)
  })
 }
 async function list(){
  resetPreview()
  const keys=await transaction('readonly',s=>s.getAllKeys())
  choice.replaceChildren(...keys.reverse().map(k=>new Option(new Date(k).toLocaleString(locale,{timeZone:'Europe/Berlin'}),k)))
  if(!keys.length)choice.add(new Option(tr('Noch keine Sicherung'),''))
 }
 async function run(task){
  if(busy)return
  busy=true
  const controls=[includeDocs,$('recoverDocs'),$('importDocs'),auto,now,file,apply,$('restoreCheck'),$('restoreLocal'),download,clear,choice]
  for(const el of controls)el.disabled=true
  try{
   if(!store){
    store=await new Promise((resolve,reject)=>{
     const req=indexedDB.open(scope,1)
     req.onupgradeneeded=()=>req.result.createObjectStore('copies')
     req.onsuccess=()=>resolve(req.result)
     req.onerror=()=>reject(req.error)
    })
    await list()
   }
   await task()
  }catch{
   status.textContent=tr('Vorgang fehlgeschlagen. Prüfe Verbindung, Freigabe und Gerätespeicher und versuche es erneut.')
  }finally{
   busy=false
   for(const el of controls)el.disabled=false
   $('restoreLocal').disabled=choice.disabled=download.disabled=clear.disabled=!choice.value
  }
 }
 const includeDocs=$('includeDocs')
 try{includeDocs.checked=localStorage.getItem(scope+':docs')==='1'}catch{includeDocs.checked=false}
 includeDocs.onchange=()=>{
  try{localStorage.setItem(scope+':docs',Number(includeDocs.checked))}
  catch{includeDocs.checked=!includeDocs.checked;status.textContent=tr('Einstellung konnte nicht gespeichert werden.')}
 }
 function recover(local){
  run(async()=>{
   await verify()
   const copy=local?await transaction('readonly',s=>s.get(choice.value)):JSON.parse(await file.files[0].text())
   if(!copy?.documents||copy.documentOwner!==uid){status.textContent=tr('Keine Dokumentensicherung für dieses Konto.');return}
   const count=await recoverDocuments(db,uid,check,copy)
   status.textContent=tr('Privat wiederhergestellt')+' · '+count
  })
 }
 $('recoverDocs').onclick=()=>recover(true)
 $('importDocs').onclick=()=>recover(false)
 async function save(automatic=false){
  status.textContent=tr('Sicherung läuft …')
  await verify()
  const data={}
  for(const [table,fields] of Object.entries(sources)){
   let cols=table==='finanzen'?fields+',vertragspartner,kundennummer,kuendigen_bis':fields
   const rows=data[table]=[]
   for(;;){
    let q=db.from(table).select(cols)
    if(table==='finanzen')q=q.eq('gemeinsam',true)
    const result=await q.order('id').range(rows.length,rows.length+499)
    if(table==='finanzen'&&cols!==fields&&!rows.length&&result.error?.code==='42703'&&/vertragspartner/.test(result.error.message)){
     cols=fields
     continue
    }
    const page=check(result)
    rows.push(...page)
    if(page.length<500)break
   }
  }
  await verify()
  const keys=await transaction('readonly',s=>s.getAllKeys())
  const previous=keys.length?await transaction('readonly',s=>s.get(keys.at(-1))):null
  const drops=droppedTables(previous?.data,data)
  const warning=$('backupWarning')
  warning.hidden=!drops.length
  if(drops.length){
   const counts=drops.map(k=>tr(names[Object.keys(sources).indexOf(k)])+' '+previous.data[k].length+' → '+data[k].length)
   warning.textContent=tr('Weniger Einträge als in der letzten Sicherung. Bitte prüfen.')+' '+counts.join(' · ')
   if(automatic||!confirm(warning.textContent+' '+tr('Trotzdem sichern?'))){
    status.textContent=tr('Sicherung pausiert. Alte Stände bleiben erhalten.')
    return
   }
  }
  const stamp=new Date().toISOString()
  const snapshot={format:'Familio-1.2',created:stamp,data}
  if(includeDocs.checked){
   snapshot.documentOwner=uid
   snapshot.documents=await ownDocuments(db,uid,check)
   await verify()
  }
  await transaction('readwrite',s=>{
   s.put(snapshot,stamp)
   const keys=s.getAllKeys()
   keys.onsuccess=()=>keys.result.slice(0,-7).forEach(k=>s.delete(k))
  })
  await list()
  status.textContent=tr('Gesichert · ')+countLabel(Object.values(data).reduce((n,a)=>n+a.length,0),'Eintrag')
 }
 function daily(){
  if(document.hidden||!auto.checked||busy)return
  run(async()=>{
   await list()
   if(!choice.value||new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date(choice.value))!==today())await save(true)
  })
 }
 now.onclick=()=>run(save)
 download.onclick=()=>run(async()=>{
  await verify()
  const copy=await transaction('readonly',s=>s.get(choice.value))
  if(!copy)throw new DisplayError(tr('Stand fehlt'))
  const link=document.createElement('a')
  link.download='Familio-'+copy.created.replace(/:/g,'-')+'.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(copy,null,2)],{type:'application/json'}))
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  status.textContent=tr('Download angefordert. Prüfe die Datei in deinen Downloads.')
 })
 clear.onclick=()=>{
  if(confirm(tr('Alle lokalen Sicherungen dieses Profils auf diesem Gerät löschen und die Automatik ausschalten? Die Daten in Familio bleiben erhalten.')))run(async()=>{
   localStorage.removeItem(scope)
   localStorage.removeItem(scope+":docs");includeDocs.checked=false
   auto.checked=false
   await transaction('readwrite',s=>s.clear())
   await list()
   $('backupWarning').hidden=true
   status.textContent=tr('Lokale Sicherungen gelöscht.')
  })
 }
 auto.onchange=()=>{
  try{localStorage.setItem(scope,auto.checked?'1':'0')}
  catch{auto.checked=!auto.checked;status.textContent=tr('Einstellung konnte nicht gespeichert werden.');return}
  status.textContent=auto.checked?tr('Automatik aktiviert.'):tr('Automatik ausgeschaltet.')
  daily()
 }
 try{auto.checked=localStorage.getItem(scope)==='1'}catch{}
 $('backups').ontoggle=()=>{if($('backups').open)run(list)}
 document.addEventListener('visibilitychange',daily)
 setInterval(daily,3600000)
 daily()
}

function navCount(id,n){
 const b=$(id)
 b.dataset.count=n?String(Math.min(n,99))+(n>99?'+':''):''
 b.setAttribute('aria-label',b.textContent.trim()+(n?', '+n+tr(' offen'):''))
}
function markNav(){
 const key=currentTab()
 for(const b of $('tabs').children)b.removeAttribute('aria-current')
 if(key)$($(key).hidden?'goMore':key).setAttribute('aria-current','page')
}
function openContracts(){
 return $('moneyLink').onclick('goContracts')
}
function setupNav(uid){
 const key='familio-nav-v1:'+url+':'+uid
 const defaults=['goCal','goTasks','goShop']
 const ids=[...defaults,'goFood','goRecipes',...(writer?['goMoney']:[])]
 const menu=$('moreGrid'),query=$('menuQuery')
 const extras={}
 function destination(id,icon,label,short,action){
  const b=element('button','')
  b.id=id;b.hidden=true;b.onclick=action
  b.append($(icon).querySelector('svg').cloneNode(true))
  $('goMore').before(b)
  extras[id]={label,short}
  ids.push(id)
 }
 destination('goBaby','babyIcon','Babyplaner','Baby',()=>baby.open())
 destination('goWeek','goCal','Wochenübersicht','Woche',()=>planning.week())
 destination('goVacation','weatherIcon','Urlaubsplaner','Urlaub',()=>planning.vacation())
 destination('goRegion','weatherIcon','Wetter & Ferien','Wetter',()=>household.region.open())
 destination('goWaste','binIcon','Müllabfuhr','Müll',()=>household.open('waste'))
 destination('goEnergy','meterIcon','Energie & Wasser','Energie',()=>household.open('meter'))
 destination('goWish','wishIcon','Wunschlisten','Wünsche',()=>household.open('wish'))
 destination('goSearch','search20Icon','Globale Suche','Suche',()=>household.search())
 destination('goDocs','docIcon','Dokumente','Dateien',()=>openDocuments())
 destination('goBoard','boardShortcut','Familienpinnwand','Pinnwand',()=>$('boardShortcut').click())
 destination('goBirth','birthdayShortcut','Geburtstage','Geburtstage',()=>$('birthdayShortcut').click())
 destination('goAlerts','alertShortcut','Benachrichtigungen','Hinweise',()=>$('alertShortcut').click())
 if(writer){
  destination('goContracts','contractIcon','Verträge','Verträge',openContracts)
  destination('goReview','reviewIcon','Monatsrückblick','Monat',()=>openReview?.())
 }
 const label=id=>extras[id]?tr(extras[id].label):$(id).textContent.trim()
 function read(suffix,fallback){
  try{
   const v=JSON.parse(localStorage.getItem(key+suffix))
   if(Array.isArray(v))return [...new Set(v.filter(x=>ids.includes(x)))]
  }catch{}
  return fallback
 }
 let active=[...new Set([...read('',[]),...defaults])].slice(0,3)
 let order=[...new Set([...read(':order',[]),...ids])]
 let pinned=read(':pins',[])
 $('goFood').onclick=()=>$('foodLink').click()
 $('goRecipes').onclick=()=>{$('foodLink').click();$('recipeTab').click()}
 $('goMoney').onclick=()=>$('moneyLink').click()
 $('goMore').onclick=()=>{
  query.value='';drawMenu();navigate('moreMenu','goMore')
 }
 $('newDish').onclick=()=>{$('newMenu').close();$('goRecipes').click();$('addRecipe').click()}
 function settings(id){
  $('settings').click()
  $(id).open=true
  $(id).scrollIntoView({block:'start'})
 }
 function drawMenu(){
  menu.replaceChildren()
  const term=query.value.trim().toLocaleLowerCase(locale)
  const names=[...order.map(id=>label(id)),tr('Einstellungen'),tr('Menü anpassen'),tr('Startseite anpassen')]
  const results=new Set(searchMatches(names,term,x=>x))
  const matches=text=>results.has(text)
  function tile(id,text,action){
   if(!matches(text))return
   const b=element('button','')
   b.append($(id).querySelector('svg').cloneNode(true),text)
   b.onclick=action
   menu.append(b)
  }
  for(const fav of [true,false]){
   const group=order.filter(id=>pinned.includes(id)===fav&&(!active.includes(id)||term||fav)&&matches(label(id)))
   if(!group.length)continue
   if(!term&&pinned.length)menu.append(element('h3',tr(fav?'Favoriten':'Weitere Bereiche')))
   for(const id of group)tile(id,label(id),()=>$(id).click())
  }
  tile('settings',tr('Einstellungen'),()=>$('settings').click())
  if(term)tile('navIcon',tr('Menü anpassen'),()=>settings('navPrefs'))
  tile('navIcon',tr('Startseite anpassen'),()=>settings('layoutSettings'))
  if(!menu.children.length){
   const reset=element('button',tr('Suche zurücksetzen'))
   reset.onclick=()=>{query.value='';drawMenu();query.focus()}
   menu.append(element('p',tr('Keine passenden Einträge.')),reset)
  }
 }
 query.oninput=()=>{drawMenu();menu.scrollTop=0}
 query.onkeydown=e=>{
  if(e.isComposing)return
  const hits=menu.querySelectorAll('button')
  if(e.key==='Enter'&&query.value.trim()&&hits.length===1){
   e.preventDefault();hits[0].click()
  }else if(e.key==='ArrowDown'&&hits.length){
   e.preventDefault();hits[0].focus()
  }
 }
 $('manageMenu').append($('navIcon').querySelector('svg').cloneNode(true))
 $('manageMenu').onclick=()=>settings('navPrefs')
 onLanguageChange(renderNav)
 function renderNav(){
  for(const [id,item] of Object.entries(extras)){
   const b=$(id)
   b.replaceChildren(b.firstElementChild,tr(item.short))
   b.setAttribute('aria-label',tr(item.label))
  }
  for(const id of [...ids,'goMoney'])$(id).hidden=!active.includes(id)
  $('goMore').before(...active.map($))
  markNav();drawMenu()
  const slots=$('navSlots')
  slots.replaceChildren()
  active.forEach((value,i)=>{
   const wrap=element('label',tr('Platz ')+(i+1)),select=document.createElement('select')
   for(const id of ids)select.add(new Option(label(id),id))
   select.value=value
   select.onchange=()=>{
    const j=active.indexOf(select.value)
    if(j>=0)active[j]=value
    active[i]=select.value
    saveNav()
    slots.querySelectorAll('select')[i].focus()
   }
   wrap.append(select);slots.append(wrap)
  })
  const prefs=$('menuOrder')
  prefs.replaceChildren()
  order.forEach((id,i)=>{
   const row=element('div','','layoutRow')
   const toggle=element('button',label(id),'showBlock')
   toggle.disabled=!prefs.classList.contains('pins32')
   toggle.setAttribute('aria-pressed',String(pinned.includes(id)))
   toggle.onclick=()=>{
    pinned=pinned.includes(id)?pinned.filter(x=>x!==id):[...pinned,id]
    saveNav();prefs.children[i].firstChild.focus({preventScroll:true})
   }
   row.append(toggle)
   for(const step of [-1,1]){
    const b=element('button',step<0?'↑':'↓')
    b.disabled=!order[i+step]
    b.setAttribute('aria-label',label(id)+tr(step<0?' nach oben':' nach unten'))
    b.onclick=()=>{
     order.splice(i,1);order.splice(i+step,0,id)
     saveNav();prefs.children[i+step].querySelector('button:not(:disabled)').focus()
    }
    row.append(b)
   }
   prefs.append(row)
  })
 }
 function saveNav(){
  renderNav()
  try{
   for(const [suffix,items] of [['',active],[':order',order],[':pins',pinned]])localStorage.setItem(key+suffix,JSON.stringify(items))
   $('navMsg').textContent=tr('Auf diesem Gerät gespeichert.')
  }catch{$('navMsg').textContent=tr('Nur für diese Sitzung geändert.')}
 }
 $('navDefault').onclick=()=>{active=defaults.slice();order=ids.slice();pinned=[];saveNav()}
 renderNav()
}

// Unterseiten verwenden dieselben Formulare und Berechtigungen wie bisher.
function setupPreferences(){
 const dialog=$('profile'),back=$('prefBack'),heading=$('prefHeading')
 $('alertSettings').append($('push'))
 $('siri32').append($('siri'))
 const pages=[]
 for(const [title,ids] of [
  ['Personalisierung',['layoutSettings','navPrefs','actions38','babyLayout39','order38','extras22']],
  ['Konto & Familie',['languageSettings','familyAccess','alertSettings','security32']],
  ['Daten & Verbindungen',['backups','calAbo','siri32','releaseInfo']]
 ]){
  const group=element('section','','prefGroup')
  const h=element('h3',tr(title))
  onLanguageChange(()=>h.textContent=tr(title))
  group.append(h)
  for(const id of ids){
   const page=$(id)
   page.classList.add('prefPage')
   pages.push(page)
   group.append(page)
   page.addEventListener('toggle',()=>{
    if(page.open&&dialog.open)show(page)
   })
  }
  $('logout').before(group)
 }
 let current=null,scroll=0
 function show(page){
  if(page===current)return
  if(!current)scroll=dialog.scrollTop
  const previous=current
  current=page
  dialog.classList.toggle('inside32',!!page)
  for(const item of pages){
   item.parentElement.classList.toggle('live32',item.parentElement.contains(page))
   item.classList.toggle('live32',item===page)
   if(item!==page)item.open=false
  }
  back.hidden=!page
  heading.textContent=page?page.querySelector('summary').textContent:tr('Einstellungen')
  dialog.scrollTop=page?0:scroll
  if(dialog.open)(page?back:previous?.querySelector('summary'))?.focus({preventScroll:true})
 }
 back.onclick=()=>show(null)
 dialog.addEventListener('cancel',e=>{if(current){e.preventDefault();show(null)}})
 dialog.addEventListener('close',()=>{show(null);dialog.scrollTop=0})
 onLanguageChange(()=>{heading.textContent=current?current.querySelector('summary').textContent:tr('Einstellungen')})
 function mode(i){
  $('slotPane').hidden=i!==0
  $('menuOrder').hidden=i===0
  $('menuOrder').classList.toggle('pins32',i===1)
  for(const b of $('menuOrder').querySelectorAll('.showBlock'))b.disabled=i===2
  Array.from($('navModes').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
 }
 Array.from($('navModes').children).forEach((b,i)=>b.onclick=()=>mode(i))
 mode(0)
 $('navPrefs').addEventListener('toggle',()=>{if($('navPrefs').open)mode(0)})
}
