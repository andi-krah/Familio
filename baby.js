import {foodPlanner} from './family39.js?v=390'
import {shortcuts,babyOrder} from './personal.js?v=390'
import {tr,onLanguageChange,locale,countLabel} from './i18n.js?v=390'
import {monthlyMoments,age,dateOf,instant,local,month,schedule,shift,sleepReport} from './baby-time.js?v=390'
import {curves} from './baby-who.js?v=390'
const $=id=>document.getElementById(id)
const labels={sleep:'Schlaf',food:'Beikost',growth:'Wachstum',health:'Krankheit & Fieber',medicine:'Medikament',check:'Vorsorge',vaccine:'Impfungen',moment:'Meilenstein',album:'Babyalbum'}
const milestones=['Erstes Lächeln','Erstes Drehen','Erster Zahn','Erstes Wort','Erste Schritte']
const vaccineNames={rota:'Rotaviren ab 6 Wochen',combo1:'Sechsfach, Pneumokokken, MenB · 2 Monate',combo2:'Sechsfach, Pneumokokken, MenB · 4 Monate',combo3:'Sechsfach, Pneumokokken, MMR, Varizellen · 11 Monate',men:'MenB · 12 Monate',mmr:'MMR, Varizellen · 15 Monate'}
const metrics={weight:'Gewicht (kg)',length:'Länge (cm)',head:'Kopfumfang (cm)'}
const fields={title:'Bezeichnung',dose:'Gegebene Menge mit Einheit',reaction:'Verträglichkeit, Reaktion, Allergie',temp:'Temperatur (°C)',visit:'Arztbesuch',...metrics,note:'Notiz'}
function el(tag,text='',cls=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=text;return e
}
function button(text,fn,cls=''){
 const b=el('button',text,cls);b.type='button';b.onclick=fn;return b
}
function icon(kind){
 const paths={
  teeth:'M12 5C8 2 3 3 3 8c0 3 2 4 2 8 0 3 1 5 3 5s1-8 4-8 2 8 4 8 3-2 3-5c0-4 2-5 2-8 0-5-5-6-9-3Zm0 0 2 1',
  ideas:'M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9ZM9 20h6m-5 2h4',
  firsts:'M7 3h10v5a5 5 0 0 1-10 0ZM7 5H3v2a4 4 0 0 0 5 4m9-6h4v2a4 4 0 0 1-5 4m-4 2v7m-5 1h10',
  recap:'M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16M8 17v-2m4 2v-4m4 4v-3',
  profile:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2Z',
  sleep:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',food:'M3 12h18a9 9 0 0 1-18 0ZM11 12l8-9',growth:'M3 20h18M6 17v-4m6 4V9m6 8V4',health:'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0Z',medicine:'M4 13l9-9a5 5 0 0 1 7 7l-9 9a5 5 0 0 1-7-7Zm5-5 7 7',check:'M4 4h16v17H4ZM8 12l3 3 6-7',vaccine:'M8 3h8v4H8ZM7 8h10v13H7Zm2 6h6m-3-3v6',moment:'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z',album:'M3 4h18v16H3ZM3 17l6-6 4 4 3-3 5 5'}
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[kind]);svg.append(path);return svg
}
const duration=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')
const fmt=d=>new Date(d+'T12:00Z').toLocaleDateString(locale,{timeZone:'Europe/Berlin'})
const stamp=d=>fmt(dateOf(d))+' · '+local(d).slice(11)
const num=x=>Number(x).toLocaleString(locale)
const planName=p=>p.vaccine?tr(vaccineNames[p.key]):p.key
export function setupBaby({store39,navigate,backPage,db,uid,writer,check,today,jump,render}){
 const page=$('baby'),body=$('babyBody'),editor=$('babyEdit'),form=$('babyForm'),home=$('babyHome')
 const demo=!db
 let profile=null,rows=[],seq=0,busy=false,failed=false,view='main',day=today(),plans=[],members=[],pdfUrl
 const table=()=>db.from('familio_baby'),log=()=>db.from('familio_baby_log')
 const monthTable=()=>db.from('familio_baby_months')
 let memories=new Map(),futureOpen=false,futureCount=12,monthError=false
 const photoTable=()=>db.from('familio_baby_photos')
 let photos=[],photoError=false,viewer
 const active=()=>rows.find(r=>r.kind==='sleep'&&!r.ended)
 const closed=p=>rows.some(r=>r.payload.plan===p.key)
 const due=d=>plans.filter(p=>p.from===d&&!closed(p)).map(p=>planName(p))
 const badges=d=>profile?[...due(d),...rows.filter(r=>r.payload.next===d).map(r=>r.payload.title)].map(label=>({label:profile.name+' · '+label,color:'#9674cf'})):[]
 async function sync(force=false){
  if(demo){refresh();return}
  const n=++seq
  try{
   // Bei unverändertem Profil das Bild nicht alle 15 Sekunden erneut übertragen.
   if(!force&&!failed&&!monthError&&!photoError&&profile){
    const current=check(await table().select('revision').maybeSingle())
    if(n!==seq||profile?.revision===current?.revision)return
   }
   const p=check(await table().select('*').maybeSingle())
   if(n!==seq)return
   const data=[]
   if(p)for(let i=0;;i+=400){
    const part=check(await log().select('id,baby,kind,author,started,ended,payload'+('avatar' in p?',has_photo':'')).eq('baby',p.id).order('started',{ascending:false}).order('id').range(i,i+399))
    if(n!==seq)return
    data.push(...part);if(part.length<400)break
   }
   const loaded=new Map()
   let unavailable=false
   if(p)try{
    for(let i=0;;i+=250){
     const page=check(await monthTable().select('months,title,note,revision,has_photo').eq('baby',p.id).order('months').range(i,i+249))
     for(const m of page)loaded.set(m.months,m)
     if(page.length<250)break
    }
   }catch{unavailable=true;loaded.clear()}
   if(n!==seq)return
   const extras=[]
   let missing=!!p&&!('avatar' in p)
   if(p&&!missing)try{
    for(let i=0;;i+=250){
     const page=check(await photoTable().select('id,months,log_id').eq('baby',p.id).order('created').order('id').range(i,i+249))
     extras.push(...page)
     if(page.length<250)break
    }
   }catch{missing=true;extras.length=0}
   if(n!==seq)return
   photos=extras;photoError=missing
   memories=loaded;monthError=unavailable
   if(profile&&profile.id!==p?.id)editor.close()
   profile=p;rows=data;failed=false
  }catch{if(n!==seq)return;failed=true;photos=[];memories.clear();profile=null;rows=[];editor.close()}
  refresh()
 }
 function refresh(){
  plans=profile?schedule(profile.born):[]
  updateHome();render()
  if(!page.hidden)draw()
 }
 async function save(fn){
  if(busy)return
  busy=true
  try{await fn();editor.close();await sync(true)}
  catch(e){
   alert(tr(['23505','23P01'].includes(e.code)?'Doppelter Eintrag oder überlappender Schlaf. Bitte prüfen.':'Änderung nicht bestätigt. Bitte aktualisieren.'))
   if(!demo)await sync(true)
  }finally{busy=false}
 }
 async function add(entry){
  if(demo){
   if(rows.some(r=>r.kind===entry.kind&&(entry.kind==='sleep'?Date.parse(r.started)<(entry.ended?Date.parse(entry.ended):Infinity)&&Date.parse(entry.started)<(r.ended?Date.parse(r.ended):Infinity):r.started===entry.started&&r.payload.title===entry.payload.title)))throw {code:'23505'}
   rows.unshift({...entry,id:crypto.randomUUID(),author:uid})
   rows.sort((a,b)=>Date.parse(b.started)-Date.parse(a.started))
  }else check(await log().insert({...entry,baby:profile.id}).select('id').single())
 }
 function start(){
  save(()=>add({started:new Date().toISOString(),kind:'sleep',payload:{}}))
 }
 function stop(r){
  save(async()=>{
   const ended=new Date().toISOString()
   if(demo)r.ended=ended
   else check(await log().update({ended}).eq('id',r.id).is('ended',null).select('id').single())
  })
 }
 function input(label,type='text',value='',required=false,choices=[]){
  const wrap=el('label',tr(label)),i=el(choices.length?'select':'input')
  if(!choices.length)i.type=type
  for(const [key,name] of choices)i.add(new Option(name,key))
  i.required=required;i.value=value
  if(type==='text')i.maxLength=250
  wrap.append(i);form.append(wrap);return i
 }
 function begin(title){
  $('babyHeading').textContent=title;form.replaceChildren()
 }
 function finish(submit){
  const b=el('button',tr('Speichern'),'primary')
  form.append(b);form.onsubmit=e=>{e.preventDefault();submit()}
  editor.showModal();editor.scrollTop=0
 }
 async function settings(){
  const p=profile
  if(!demo){
   try{
    const data=check(await db.rpc('familio_manage',{op:'list',target:''}))
    if(!data.admin||!writer)return alert(tr('Einrichtung nur durch die Familienverwaltung mit Planen.'))
    members=data.members.filter(x=>!x.self)
   }catch{return alert(tr('Bitte zuerst eine Familie einrichten.'))}
  }
  begin(tr('Babyprofil'))
  const name=input('Name','text',p?.name||'',true);name.maxLength=60
  const born=input('Geburtsdatum','date',p?.born||'',true);born.max=today();born.min='2000-01-01'
  const curve=input('WHO-Referenz','',p?.curve||'none',true,[['none','—'],['boys',tr('Jungen')],['girls',tr('Mädchen')]])
  const avatar=input('Profilbild','file')
  avatar.accept='image/*'
  const clear=p?.avatar?input('Profilbild entfernen','checkbox'):null
  let partner,reminder
  if(p){
   form.append(el('p',tr('Das zweite Elternkonto darf alle Babydaten lesen, ergänzen und löschen.')))
   partner=input('Elternfreigabe','',p.partner||'',false,[['',tr('Nur ich')],...members.map(m=>[m.id,m.email])])
   reminder=input('Vitamin D · tägliche Erinnerung in der App','time',p.reminder?.slice(0,5)||'')
  }
  finish(()=>{
   const values={name:name.value.trim(),born:born.value,curve:curve.value}
   if(p&&values.born!==p.born&&!confirm(tr('Geburtsdatum ändern und Zeiträume neu berechnen?')))return
   if(!values.name||rows.some(r=>dateOf(r.started)<values.born))return alert(tr('Bitte Name und Geburtsdatum prüfen.'))
   if(p){
    values.partner=partner.value||null;values.reminder=reminder.value||null
    if(values.partner&&values.partner!==p.partner&&!confirm(tr('Alle Babydaten freigeben? ')+partner.selectedOptions[0].textContent))return
   }
   save(async()=>{
    if(avatar.files[0])values.avatar=await encodePhoto(avatar.files[0],200)
    else if(clear?.checked)values.avatar=null
    if(demo)profile={...p,...values,id:'demo',owner_id:uid}
    else check(await (p?table().update(values).eq('id',p.id).eq('revision',p.revision):table().insert(values)).select('id').single())
   })
  })
 }
 function entry(kind,plan){
  begin(tr(labels[kind]))
  const inputs={}
  const when=input('Datum und Uhrzeit (Berlin)','datetime-local',local(Date.now()),true)
  when.min=profile.born+'T00:00';when.max=local(Date.now())
  let end,file,star,vitamin,choice,next,first
  if(kind==='sleep')end=input('Aufgewacht','datetime-local',when.value,true)
  else if(kind==='growth'){
   for(const k of Object.keys(metrics)){
    inputs[k]=input(metrics[k],'number');inputs[k].step='any';inputs[k].min='0.001'
   }
  }else{
   if(kind==='check')choice=input('Vorsorge','',plan?.key||'U1',true,plans.filter(p=>!p.vaccine).map(p=>[p.key,p.key]))
   if(kind==='medicine'){
    form.append(el('p',tr('Nur bereits gegebene Mittel dokumentieren. Vor jeder Gabe beide Protokolle abgleichen.')))
    vitamin=input('Vitamin D','checkbox')
   }
   if(kind!=='check')inputs.title=input(kind==='food'?'Lebensmittel':kind==='health'?'Symptome':kind==='vaccine'?'Erhaltener Impfstoff':kind==='moment'?'Eigener Meilenstein':'Bezeichnung','text','',kind!=='health')
   if(kind==='food'&&plan){
    when.value=plan.day+when.value.slice(10)
    inputs.title.value=plan.title
   }
   if(kind==='album'&&plan?.day){
    when.value=plan.day+when.value.slice(10)
    inputs.title.value=tr('Lebensmonat')+' '+num(plan.n+1)
   }
   if(kind==='moment'){
    const suggestions=el('datalist')
    suggestions.id='momentIdeas'
    for(const text of milestones)suggestions.append(new Option(tr(text),tr(text)))
    inputs.title.setAttribute('list',suggestions.id)
    inputs.title.placeholder=tr('z. B. Zum ersten Mal im Schwimmbad')
    form.append(suggestions)
    first=input('Als erstes Mal merken','checkbox')
    first.checked=!!plan?.first
    let manual=false
    first.onchange=()=>{manual=true}
    inputs.title.oninput=()=>{
     if(!manual&&!plan?.first)first.checked=looksLikeFirst(inputs.title.value)||milestones.some(t=>tr(t)===inputs.title.value)
    }
   }
   if(kind==='medicine'){
    vitamin.onchange=()=>{inputs.title.value=vitamin.checked?tr('Vitamin D'):''}
    inputs.dose=input(fields.dose,'text','',true)
   }
   if(kind==='food'){inputs.reaction=input(fields.reaction);star=input('Lieblingsgericht','checkbox')}
   if(kind==='health'){
    inputs.temp=input(fields.temp,'number');inputs.temp.step='0.1'
    inputs.visit=input(fields.visit)
   }
   if(kind==='vaccine'||kind==='check'){
    next=input('Nächster Termin laut Praxis','date')
    next.min=today()
   }
   if(['vaccine','moment','album'].includes(kind)){
    file=input(kind==='vaccine'?'Foto vom Impfpass':'Foto','file')
    file.accept='image/*'
   }
  }
  inputs.note=input('Notiz')
  finish(()=>{
   const payload={}
   if(kind==='food'&&plan)payload.foodPlan=plan.id
   for(const [k,i] of Object.entries(inputs))if(i.value.trim())payload[k]=i.type==='number'?i.valueAsNumber:i.value.trim()
   if(kind==='growth'&&!Object.keys(metrics).some(k=>payload[k]))return alert(tr('Messwert fehlt.'))
   if(kind==='check'&&rows.some(r=>r.payload.plan===choice.value))return alert(tr('Eintrag bereits vorhanden. Bitte die Übersicht prüfen.'))
   if(kind==='check')payload.title=payload.plan=choice.value
   if(kind==='moment'&&!payload.title&&payload.milestone==null||kind==='health'&&!payload.title&&!payload.temp&&!payload.visit)return alert(tr('Bitte einen Eintrag ergänzen.'))
   if(first)payload.first=first.checked
   if(star?.checked)payload.star=true
   if(next?.value)payload.next=next.value
   if(vitamin?.checked)payload.vitamin=true
   if(kind==='vaccine'&&plan&&confirm(tr('Für diesen Zeitraum alle Impfungen mit der Praxis geklärt? Nur dann Erinnerung abschließen.')))payload.plan=plan.key
   let started,ended=null
   try{
    started=instant(when.value)
    if(end)ended=instant(end.value)
    if(ended&&(ended<=started||Date.parse(ended)>Date.now())||Date.parse(started)>Date.now())throw Error()
   }catch{return alert(tr('Zeitangaben prüfen.'))}
   if(kind==='medicine'){
    const recent=rows.filter(r=>r.kind===kind&&Math.abs(Date.parse(r.started)-Date.parse(started))<86400000)
    payload.reviewed=recent.length
    if(recent.length&&!confirm(tr('Mögliche Doppelgabe! Bereits dokumentiert innerhalb von 24 Stunden. Eintrag trotzdem speichern?')+'\n'+recent.map(summary).join('\n')))return
   }
   save(async()=>{
    const rec={kind,started,ended,payload}
    if(file?.files[0])rec.photo=await encodePhoto(file.files[0])
    await add(rec)
   })
  })
 }
 async function encodePhoto(file,size=1280){
  let photo
  const img=await createImageBitmap(file)
  const canvas=el('canvas'),s=Math.min(1,size/Math.max(img.width,img.height))
  canvas.width=Math.max(1,Math.round(img.width*s));canvas.height=Math.max(1,Math.round(img.height*s))
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close()
  for(const q of [.8,.6,.4]){
   photo=canvas.toDataURL('image/jpeg',q)
   if(photo.length<950000)break
  }
  if(photo.length>=950000)throw Error()
  return photo
 }
 function editMonth(r){
  const m=r.memory,baby=profile.id
  begin(monthLabel(r))
  const title=input('Bezeichnung','text',m?.title||'')
  const note=input('Notiz','text',m?.note||'')
  const preview=el('img')
  preview.alt=tr('Foto');preview.hidden=true
  form.append(preview)
  const file=input(m?.has_photo?'Foto ersetzen':'Foto hinzufügen','file')
  file.accept='image/*'
  const remove=m?.has_photo?input('Foto entfernen','checkbox'):null
  let old=null,url=null
  if(remove)picture(r).then(src=>{
   old=src
   if(preview.isConnected&&!url&&!remove.checked){preview.src=src;preview.hidden=false}
  }).catch(()=>{if(preview.isConnected)form.append(el('p',tr('Daten nicht verfügbar. Bitte erneut versuchen.')))})
  function show(){
   if(url)URL.revokeObjectURL(url)
   url=file.files[0]?URL.createObjectURL(file.files[0]):null
   preview.hidden=!!remove?.checked||!(url||old)
   if(!preview.hidden)preview.src=url||old
  }
  file.onchange=()=>{if(remove)remove.checked=false;show()}
  if(remove)remove.onchange=()=>{if(remove.checked)file.value='';show()}
  editor.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url)},{once:true})
  finish(()=>save(async()=>{
   const changes={title:title.value.trim(),note:note.value.trim()}
   if(file.files[0])changes.photo=await encodePhoto(file.files[0])
   else if(remove?.checked)changes.photo=null
   if(!m&&!changes.title&&!changes.note&&!changes.photo)return
   if(demo){
    const value={...m,...changes,months:r.months}
    memories.set(r.months,{...value,has_photo:!!value.photo})
   }else{
    const query=m?monthTable().update(changes).eq('baby',baby).eq('months',r.months).eq('revision',m.revision)
     :monthTable().insert({baby,months:r.months,...changes})
    const result=await query.select('revision')
    if(result.error?.code==='23505'||!result.error&&!result.data.length){
     alert(tr('Monat wurde geändert. Bitte erneut öffnen und prüfen.'))
     return
    }
    check(result)
   }
  }))
 }
 function monthLabel(r){
  const unit=tr('Lebensmonat.'+new Intl.PluralRules(locale).select(r.months))
  return fmt(dateOf(r.started))+' · '+num(r.months)+' '+unit
 }
 function futureMonths(){
  const box=el('details','','futureMonths')
  box.append(el('summary',tr('Kommende Monate')))
  const completed=age(profile.born,today())[0]
  const more=button(tr('Weitere 12 Monate'),()=>{futureCount+=12;fill()})
  let count=0
  function fill(){
   more.remove()
   while(count<futureCount){
    const months=completed+(++count)
    box.append(card({kind:'moment',months,started:instant(month(profile.born,months)+'T00:00'),memory:memories.get(months)}))
   }
   box.append(more)
  }
  box.ontoggle=()=>{if(box.isConnected){futureOpen=box.open;if(box.open&&!count)fill()}}
  box.open=futureOpen
  body.append(box)
 }
 function timeline(){
  return [...rows,...monthlyMoments(profile.born,today()).map(r=>({...r,memory:memories.get(r.months)}))].sort((a,b)=>Date.parse(b.started)-Date.parse(a.started))
 }
 function summary(r){
  if(r.months)return [monthLabel(r),r.memory?.title,r.memory?.note].filter(Boolean).join(' · ')
  const p=r.payload
  const parts=[tr(labels[r.kind]),stamp(r.started)]
  if(r.ended)parts.push(stamp(r.ended),duration(Date.parse(r.ended)-Date.parse(r.started)))
  if(p.tooth)return [fmt(dateOf(r.started)),toothName(p.tooth),p.note].filter(Boolean).join(' · ')
  if(p.milestone!=null)parts.push(tr(milestones[p.milestone]))
  for(const [k,label] of Object.entries(fields))if(p[k]!=null)parts.push((k==='title'?'':tr(label)+' · ')+(typeof p[k]==='number'?num(p[k]):p[k]))
  if(p.star)parts.push('★')
  if(p.next)parts.push(tr('Nächster Termin laut Praxis')+' '+fmt(p.next))
  return parts.join(' · ')
 }
 async function picture(r){
  if(r.months){
   if(!r.memory?.has_photo)return null
   return demo?r.memory.photo:check(await monthTable().select('photo').eq('baby',profile.id).eq('months',r.months).eq('revision',r.memory.revision).single()).photo
  }
  return demo?r.photo:check(await log().select('photo').eq('id',r.id).single()).photo
 }
 function frames(r){
  if(!['album','moment'].includes(r.kind))return []
  const primary=r.months?r.memory?.has_photo:r.has_photo||r.photo
  const extra=photos.filter(x=>r.months?x.months===r.months:x.log_id===r.id)
  return [...(primary?[{r}]:[]),...extra.map(file=>({r,file}))]
 }
 async function readFrame({r,file}){
  if(!file)return picture(r)
  return demo?file.photo:check(await photoTable().select('photo').eq('id',file.id).single()).photo
 }
 function gallery(images,compare=false,slides=false){
  const modal=viewer=el('dialog','','babyGallery')
  const heading=el('div','','row')
  heading.append(el('h2',tr(slides?'Monatsdiashow':compare?'Monatsvergleich':'Fotogalerie')),button(tr('Schließen'),()=>modal.close(),'close'))
  modal.append(heading)
  document.body.append(modal)
  let timer
  modal.onclose=()=>{clearTimeout(timer);modal.remove();if(viewer===modal)viewer=null}
  modal.showModal()
  if(!images.length){modal.append(el('p',tr('Noch keine Fotos.')));return}
  const grid=el('div','',compare?'photoPair':'photoSingle')
  modal.append(grid)
  const key=f=>dateOf(f.r.started).slice(0,7)
  const months=[...new Set(images.map(key))]
  function pane(index,side){
   const box=el('section'),photo=el('img'),caption=el('p'),controls=el('div','','albumActions')
   const choose=el('select')
   if(compare){
    choose.setAttribute('aria-label',tr('Monat')+' '+side)
    for(const m of months)choose.add(new Option(new Date(m+'-01T12:00Z').toLocaleDateString(locale,{month:'short',year:'numeric',timeZone:'UTC'}),m))
    choose.value=key(images[index])
    box.append(choose)
   }
   const count=el('span'),remove=button(tr('Foto entfernen'),()=>{
    const file=images[index].file
    if(!file||!confirm(tr('Foto entfernen')+'?'))return
    modal.close()
    save(async()=>{
     if(demo)photos=photos.filter(x=>x.id!==file.id)
     else check(await photoTable().delete().eq('id',file.id).select('id').single())
    })
   })
   const group=()=>compare?images.filter(f=>key(f)===choose.value):images
   function step(delta){
    const list=group()
    show(images.indexOf(list[(list.indexOf(images[index])+delta+list.length)%list.length]))
   }
   const prev=button('‹',()=>step(-1)),next=button('›',()=>step(1))
   prev.setAttribute('aria-label',tr('Vorheriges Foto'));next.setAttribute('aria-label',tr('Nächstes Foto'))
   controls.append(prev,count,next)
   box.append(photo,controls,caption,remove);grid.append(box)
   choose.onchange=()=>show(images.indexOf(group()[0]))
   let start,request=0,playing=slides&&images.length>1
   const play=button('',()=>{
    playing=!playing
    scheduleSlide()
   },'slideToggle')
   function scheduleSlide(){
    clearTimeout(timer)
    play.textContent=tr(playing?'Pause':'Abspielen')
    if(playing&&modal.open)timer=setTimeout(()=>{
     if(document.hidden){playing=false;scheduleSlide()}
     else if(modal.open)step(1)
    },3500)
   }
   if(slides&&images.length>1)controls.after(play)
   photo.ontouchstart=e=>{start=e.touches[0].clientX}
   photo.ontouchend=e=>{
    const distance=e.changedTouches[0].clientX-start
    if(Math.abs(distance)>45)step(distance<0?1:-1)
   }
   if(!compare)modal.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key))step(e.key==='ArrowLeft'?-1:1)
   }
   async function show(i){
    clearTimeout(timer)
    index=i
    const current=++request,frame=images[index],list=group()
    count.textContent=(list.indexOf(frame)+1)+' / '+list.length
    prev.disabled=next.disabled=list.length<2
    caption.textContent=summary(frame.r)
    remove.hidden=slides||compare||!frame.file
    photo.removeAttribute('src');photo.alt=tr('Foto')
    try{
     const src=await readFrame(frame)
     if(current===request&&modal.open)photo.src=src
    }catch{if(current===request)photo.alt=tr('Daten nicht verfügbar. Bitte erneut versuchen.')}
    if(slides&&current===request)scheduleSlide()
   }
   show(index)
  }
  pane(0,1)
  if(compare)pane(months.length>1?images.findIndex(f=>key(f)===months[1]):Math.min(1,images.length-1),2)
 }
 function card(r){
  const item=r.months?button('',()=>editMonth(r),'panel'):el('article','','panel')
  if(r.months){
   item.classList.add('monthMoment')
   item.disabled=monthError
   const heading=el('span','','monthHeading')
   heading.append(icon('moment'),el('strong',monthLabel(r)),el('span','✎'))
   item.append(heading)
   for(const text of [r.memory?.title,r.memory?.note])if(text)item.append(el('span',text,'monthText'))
  }else item.append(el('strong',summary(r)),el('p',r.author===uid?tr('Ich'):tr('Zweites Elternkonto')))
  const images=frames(r)
  if(images.length||r.kind==='vaccine'||photoError&&['moment','album'].includes(r.kind)){
   const img=el('img');img.loading='lazy';img.alt=tr(labels[r.kind])
   item.append(img);img.hidden=true
   const load=async()=>{try{const src=images.length?await readFrame(images[0]):await picture(r);if(src?.startsWith('data:image/jpeg;base64,')&&item.isConnected){img.src=src;img.hidden=false}}catch{}}
   const obs=new IntersectionObserver(entries=>{if(entries[0].isIntersecting){obs.disconnect();load()}})
   obs.observe(item);observers.push(obs)
  }
  if(!photoError&&['moment','album'].includes(r.kind)&&(!r.months||images.length||r.memory)){
   const controls=el('div','','albumActions')
   if(images.length)controls.append(button(tr('Fotos')+' · '+images.length,()=>gallery(images)))
   const pick=el('input');pick.type='file';pick.accept='image/*';pick.multiple=true;pick.hidden=true
   pick.onchange=()=>{
    const files=[...pick.files];pick.value=''
    if(!files.length)return
    if(files.length>5)return alert(tr('Bitte bis zu fünf Fotos auf einmal auswählen.'))
    const baby=profile.id
    save(async()=>{
     const batch=[]
     for(const file of files)batch.push({baby,months:r.months||null,log_id:r.id||null,photo:await encodePhoto(file)})
     if(demo)photos.push(...batch.map(x=>({...x,id:crypto.randomUUID()})))
     else check(await photoTable().insert(batch))
    })
   }
   controls.append(pick,button('＋ '+tr('Fotos'),()=>pick.click()))
   if(r.months){
    const group=document.createDocumentFragment();group.append(item,controls);return group
   }
   item.append(controls)
  }
  if(r.months)return item
  item.append(button(tr('Löschen'),()=>{if(confirm(tr('Eintrag löschen?')))save(async()=>{
   if(demo){rows=rows.filter(x=>x.id!==r.id);photos=photos.filter(x=>x.log_id!==r.id)}
   else check(await log().delete().eq('id',r.id).select('id').single())
  })}))
  return item
 }
 let observers=[]
 function cleanup(){
  viewer?.close();viewer?.remove();viewer=null
  observers.forEach(o=>o.disconnect());observers=[]
  releasePDF()
 }
 function releasePDF(){
  if(pdfUrl)URL.revokeObjectURL(pdfUrl)
  pdfUrl=null
 }
 function exportButton(album,recap){
  const b=button(recap?tr('Monatsrückblick als PDF'):album?tr('Erinnerungsbuch als PDF'):tr('Arztbericht als PDF'),async()=>{
   b.disabled=true
   try{
    const {babyPDF,photoBook}=await import('./pdf/export.js?v=390')
    const lines=[{text:profile.name+' · '+fmt(profile.born)}]
    const selected=recap?.list||(album?timeline():rows).filter(r=>(album?['album','moment']:['health','medicine','vaccine','check','growth']).includes(r.kind))
    if(recap)lines[0].text=profile.name+' · '+recap.title
    for(const r of selected.slice().reverse()){
     if(!b.isConnected)return
     const chapter=new Date(dateOf(r.started)+'T12:00Z').toLocaleDateString(locale,{month:'long',year:'numeric',timeZone:'UTC'})
     const images=album?frames(r):[]
     if(!images.length)lines.push({text:summary(r),chapter})
     for(const frame of images){
      if(!b.isConnected)return
      lines.push({text:frame===images[0]?summary(r):'',chapter,image:await readFrame(frame)})
     }
    }
    if(!b.isConnected)return
    const blob=album?await photoBook(tr(recap?'Monatsrückblick':'Babyalbum'),lines,profile.avatar):await babyPDF(tr('Gesundheit'),lines)
    if(!b.isConnected)return
    const a=el('a',tr('Herunterladen'));a.download=recap?'Familio-'+recap.key+'.pdf':'Familio-Baby.pdf';a.href=pdfUrl=URL.createObjectURL(blob)
    b.replaceWith(a)
   }catch{b.disabled=false;alert(tr('Daten nicht verfügbar. Bitte erneut versuchen.'))}
  })
  return b
 }
 function graph(title,points,refs=[],unit='',container=body,selection){
  const c=el('canvas');c.width=640;c.height=280;c.setAttribute('aria-label',title);c.setAttribute('role','img')
  const g=c.getContext('2d')
  const values=[...points.map(p=>p[1]),...refs.flat()]
  if(!values.length)return
  const min=Math.min(...values),max=Math.max(...values),xmax=Math.max(1,refs.length-1,...points.map(a=>a[0]))
  const x=v=>95+v/xmax*515,y=v=>225-(v-min)/Math.max(.1,max-min)*190
  g.fillStyle=getComputedStyle(body).color;g.font='20px system-ui'
  g.fillText(num(min),3,230);if(max!==min)g.fillText(num(max),3,42)
  g.fillText('0',87,266);g.fillText(num(Math.ceil(xmax)),570,266)
  function line(list,col,dots){
   g.strokeStyle=g.fillStyle=col;g.lineWidth=dots?5:3;g.beginPath()
   for(const [a,b] of list)g.lineTo(x(a),y(b))
   g.stroke()
   if(dots)for(const [a,b] of list){g.beginPath();g.arc(x(a),y(b),6,0,Math.PI*2);g.fill()}
  }
  for(const i of [0,1,2])line(refs.map((r,j)=>[j,r[i]]),i===1?'#9382db':'#be99b5')
  line(points,'#20b995',true)
  container.append(el('h3',title),c)
  if(!points[0]?.[2])return
  const select=el('select','','growthValues')
  select.setAttribute('aria-label',title)
  points.forEach(([,value,date],i)=>select.add(new Option(stamp(date)+' · '+num(value),i)))
  const details=el('output','','growthChange37')
  const prev=button('‹',()=>highlight(select.selectedIndex-1)),next=button('›',()=>highlight(select.selectedIndex+1))
  prev.setAttribute('aria-label',tr('Vorige Messung'))
  next.setAttribute('aria-label',tr('Nächste Messung'))
  const nav=el('div','','growthNav37')
  nav.append(prev,details,next)
  const background=g.getImageData(0,0,c.width,c.height)
  function highlight(i){
   if(!points[i])return
   select.selectedIndex=i
   selection.set(title,i)
   prev.disabled=i===0;next.disabled=i===points.length-1
   const [,value,date]=points[i]
   const [m,d]=age(profile.born,dateOf(date))
   const delta=i?Math.round((value-points[i-1][1])*1000)/1000:0
   details.replaceChildren(el('strong',num(value)+' '+unit),
    el('small',countLabel(m,'Lebensmonat')+' · '+countLabel(d,'Tag')),
    el('small',i?tr('Zur Vormessung')+' '+(delta>0?'+':'')+num(delta)+' '+unit:tr('Erste Messung')))
   g.putImageData(background,0,0)
   g.beginPath();g.arc(x(points[i][0]),y(points[i][1]),13,0,2*Math.PI)
   g.strokeStyle=getComputedStyle(body).color;g.lineWidth=4;g.stroke()
  }
  select.onchange=()=>highlight(select.selectedIndex)
  c.onclick=e=>{
   const rect=c.getBoundingClientRect()
   const distance=([a,b])=>Math.hypot(x(a)-(e.clientX-rect.left)*c.width/rect.width,y(b)-(e.clientY-rect.top)*c.height/rect.height)
   highlight(points.reduce((best,p,i)=>distance(p)<distance(points[best])?i:best,0))
  }
  highlight(selection.get(title)??points.length-1);container.append(select,nav)
 }
 function growth(list){
  body.append(el('p',tr('Alter in Monaten · Messungen in Grün. WHO 0–24 Monate, Median und ±2 SD. Keine Diagnose.')))
  const selection=new Map()
  const plots=el('div','','growthPlots37')
  const reference=el('input');reference.type='checkbox';reference.checked=!!curves[profile.curve]
  if(reference.checked){
   const label=el('label','','familyCheck')
   label.append(reference,tr('WHO-Referenz anzeigen'))
   body.append(label)
  }
  body.append(plots)
  reference.onchange=paint
  paint()
  function paint(){
   plots.replaceChildren()
   for(const [k,name] of Object.entries(metrics)){
    const pts=list.filter(r=>r.payload[k]).reverse().map(r=>{
     const [m,d]=age(profile.born,dateOf(r.started))
     return [m+d/((Date.parse(month(profile.born,m+1))-Date.parse(month(profile.born,m)))/86400000),r.payload[k],r.started]
    })
    graph(tr(name),pts,reference.checked?curves[profile.curve][k]:[],tr(k==='weight'?'kg':'cm'),plots,selection)
   }
  }
 }
 function sleep(){
  const s=active()
  const box=el('div','','babyTimer')
  if(s){
   const value=el('strong','','babyClock')
   box.append(el('span',tr('Schläft seit')+' '+stamp(s.started)),value,button(tr('Schlaf beenden'),()=>stop(s)))
  }else box.append(button(tr('Schlaf starten'),start))
  body.append(box);tick()
 }
 function tick(){
  const s=active()
  if(s)for(const node of document.querySelectorAll('.babyClock'))node.textContent=duration(Math.max(0,Date.now()-Date.parse(s.started)))
 }
 let windowDays=7
 function sleepDay(date,stats){
  const block=el('details','','sleepDay39')
  const head=el('summary')
  head.append(el('strong',fmt(date)+' · '+(stats.total?duration(stats.total):'—')))
  const track=el('div','','track39')
  const position=t=>100*(t-stats.from)/(stats.until-stats.from)+'%'
  const scale=el('div','','scale39')
  for(const time of ['00','06','12','18','24']){
   const tick=el('span',time)
   tick.style.left=position(time==='24'?stats.until:Date.parse(instant(date+'T'+time+':00')))
   scale.append(tick)
  }
  for(const {start,end} of stats.segments){
   const bar=el('span')
   bar.style.left=position(start)
   bar.style.width=position(stats.from+end-start)
   track.append(bar)
   const range=local(start).slice(11)+' – '+(end===stats.until?'24:00':local(end).slice(11))
   block.append(el('p',range+' · '+duration(end-start)))
  }
  if(!stats.segments.length)block.append(el('p',tr('Keine passenden Einträge.')))
  head.append(track,scale);block.prepend(head)
  return block
 }
 function foods(list){
  const plan=el('details','','foodPlan39')
  const content=el('div')
  plan.append(el('summary',tr('Beikostplan')),el('small',tr('Geplante Lebensmittel zählen erst nach dem Erfassen als probiert.')),content)
  body.append(plan)
  plan.ontoggle=()=>{
   if(plan.open&&!content.childElementCount)foodPlanner(content,store39,profile,today,r=>entry('food',r),new Set(list.map(r=>r.payload.foodPlan)))
  }
  const groups=new Map()
  for(const r of list){
   const key=r.payload.title?.trim().toLowerCase()
   if(!key)continue
   if(!groups.has(key))groups.set(key,[])
   groups.get(key).push(r)
  }
  if(!groups.size)return
  const overview=el('div','','foods39')
  overview.append(el('h3',tr('Schon probiert')+' · '+num(groups.size)))
  for(const items of groups.values()){
   const last=items[0],info=el('details')
   const favorite=items.some(r=>r.payload.star)
   info.append(el('summary',(favorite?'★ ':'')+last.payload.title+' · '+num(items.length)+'×'))
   info.append(el('small',tr('Zum ersten Mal')+' · '+fmt(dateOf(items.at(-1).started))))
   for(const r of items)info.append(el('p',[stamp(r.started),r.payload.reaction,r.payload.note].filter(Boolean).join(' · ')))
   overview.append(info)
  }
  body.append(overview)
 }
 function memories39(list){
  const chapters=new Map()
  const count=age(profile.born,today())[0]
  for(let n=0;n<=count;n++)chapters.set(n,[])
  for(const r of list.slice().reverse()){
   const n=r.months||age(profile.born,dateOf(r.started))[0]
   chapters.get(n)?.push(r)
  }
  const book=el('details','','book39'),calendar=el('details','','calendar39')
  const pages=el('div'),grid=el('div','','months39')
  book.append(el('summary',tr('Erinnerungsbuch')),pages)
  calendar.append(el('summary',tr('Fotokalender')),grid)
  body.append(book,calendar)
  const title=n=>tr('Lebensmonat')+' '+num(n+1)
  const images=items=>items.slice().sort((a,b)=>Number(!!b.months)-Number(!!a.months)).flatMap(frames)
  function thumb(target,frame){
   const img=el('img')
   img.alt=summary(frame.r);img.hidden=true
   target.append(img)
   const obs=new IntersectionObserver(async entries=>{
    if(!entries[0].isIntersecting)return
    obs.disconnect()
    try{
     const src=await readFrame(frame)
     if(img.isConnected&&src?.startsWith('data:image/jpeg;base64,')){img.src=src;img.hidden=false}
    }catch{if(img.isConnected)target.append(el('small',tr('Daten nicht verfügbar. Bitte erneut versuchen.')))}
   })
   obs.observe(img.parentElement);observers.push(obs)
  }
  let index=count
  function pageAt(n){
   index=n
   const nav=el('div','','chapterNav39')
   const prev=button('‹',()=>pageAt(index-1)),next=button('›',()=>pageAt(index+1))
   prev.disabled=n===0;next.disabled=n===count
   prev.setAttribute('aria-label',tr('Voriger Monat'));next.setAttribute('aria-label',tr('Nächster Monat'))
   nav.append(prev,el('strong',title(n)),next)
   const start=month(profile.born,n),end=n===count?today():shift(month(profile.born,n+1),-1)
   pages.replaceChildren(nav,el('small',fmt(start)+' – '+fmt(end)))
   for(const r of chapters.get(n)){
    const card=el('div','','memory39')
    card.append(el('strong',summary(r)))
    const photos=frames(r)
    if(photos.length){
     const show=button(tr('Fotos')+' · '+num(photos.length),()=>gallery(photos))
     thumb(show,photos[0]);card.append(show)
    }
    pages.append(card)
   }
   if(!chapters.get(n).length)pages.append(el('p',tr('Keine passenden Einträge.')))
  }
  book.ontoggle=()=>{if(book.open&&!pages.childElementCount)pageAt(index)}
  calendar.ontoggle=()=>{
   if(!calendar.open||grid.childElementCount)return
   for(const [n,items] of chapters){
    const pics=images(items)
    const tile=button('',()=>{pageAt(n);book.open=true;book.scrollIntoView({block:'center'})})
    tile.append(el('strong',title(n)),el('small',fmt(month(profile.born,n))))
    if(pics.length)thumb(tile,pics[0])
    else tile.append(el('span','—'))
    const cell=el('div')
    cell.append(tile)
    cell.append(button(tr('Foto hinzufügen'),()=>entry('album',{day:month(profile.born,n),n})))
    grid.append(cell)
   }
  }
 }
 function report(){
  const period=el('select','','sleepPeriod37')
  period.setAttribute('aria-label',tr('Schlafanalyse'))
  for(const n of [7,14,30])period.add(new Option(countLabel(n,'Tag'),n))
  period.value=windowDays
  period.onchange=()=>{windowDays=Number(period.value);draw();body.querySelector('.sleepPeriod37').focus({preventScroll:true})}
  const {stats,count,average}=sleepReport(rows,profile.born,day,windowDays)
  const panel=el('section','','sleepSummary37')
  panel.append(el('h3',tr('Schlafanalyse')),period)
  if(stats.length)panel.append(el('small',fmt(stats[0][0])+' – '+fmt(day)))
  panel.append(el('span',tr('Ø Wachphase')),el('strong',count?duration(average):'—'),
   el('small',count?tr('Erfasste Wachphasen')+' · '+num(count):tr('Für eine Wachphase sind zwei aufeinanderfolgende Schlafzeiten nötig.')))
  body.append(panel)
  const tracked=stats.filter(([,r])=>r.total)
  if(tracked.length)body.append(el('p',tr('Ø Schlaf an erfassten Tagen')+' · '+duration(tracked.reduce((n,[,r])=>n+r.total,0)/tracked.length)))
  body.append(el('p',tr('Nacht 20–6 Uhr · Wachphasen zwischen Einträgen. Lücken können die Werte verfälschen.')))
  body.append(el('h3',tr('Schlaf im Tagesverlauf')),el('small',tr('Farbige Abschnitte zeigen Schlaf. Tippe auf einen Tag für die Uhrzeiten.')))
  for(const [d,r] of stats.slice().reverse()){
   const details=sleepDay(d,r)
   body.append(details)
   const label=el('label',fmt(d)+' · '+(r.total?duration(r.total):'—'))
   const bar=el('progress');bar.value=r.total
   bar.max=r.until-r.from
   label.append(bar);details.append(label)
   if(r.total)details.append(el('small',tr('Tag')+' '+duration(r.total-r.night)+' · '+tr('Nacht')+' '+duration(r.night)+(r.wake.length?' · '+tr('Wach')+' '+r.wake.map(duration).join(', '):'')))
  }
 }
 function calendar(vaccine){
  const source=el('a',vaccine?'STIKO 2026 ↗':'G-BA ↗')
  source.href=vaccine?'https://www.rki.de/impfkalender':'https://www.g-ba.de/richtlinien/15/'
  source.target='_blank';source.rel='noopener noreferrer'
  body.append(source)
  if(vaccine)body.append(el('p',tr('Orientierung für reif geborene Babys, kein individueller Impfplan. RSV-Schutz vor der ersten Saison, Rotavirus-Folgetermine, Frühgeburt und Nachholimpfungen mit der Praxis klären.')))
  for(const p of plans.filter(p=>!!p.vaccine===vaccine)){
   const card=el('article','','panel')
   card.append(el('strong',planName(p)),el('p',fmt(p.from)+(vaccine||p.from===p.to?'':' – '+fmt(p.to))))
   card.append(button(tr('Zum Kalender'),()=>jump(p.from)))
   card.append(closed(p)?el('span',' ✓'):button(tr('Eintragen'),()=>entry(view,p)))
   body.append(card)
  }
 }
 function reminders(){
  const now=today(),soon=shift(now,7),out=[]
  for(const p of plans)if(!closed(p)&&p.from<=soon&&p.to>=now)out.push(planName(p)+' · '+fmt(p.from))
  for(const r of rows)if(r.payload.next>=now&&r.payload.next<=soon)out.push(r.payload.title+' · '+fmt(r.payload.next))
  if(profile.reminder&&local(Date.now()).slice(11)>=profile.reminder.slice(0,5)&&!rows.some(r=>r.payload.vitamin&&dateOf(r.started)===now))
   out.push(tr('Vitamin D · Protokoll prüfen'))
  return out
 }
 function portrait(){
  const img=el('img','','babyPortrait');img.alt=profile.name;img.src=profile.avatar
  return img
 }
 function updateHome(){
  home.hidden=!profile;home.replaceChildren()
  $('babyQuick').replaceChildren()
  if(!profile)return
  if(profile.avatar)home.append(portrait())
  home.append(el('strong',profile.name))
  const last=rows.find(r=>r.kind==='food')
  if(last)home.append(el('small',tr(labels.food)+' · '+stamp(last.started)))
  if(active())home.append(icon('sleep'),el('span','','babyClock'))
  else home.append(el('span',tr('Babyplaner')+' ›'))
  for(const k of quickKeys){
   const b=button('',()=>{open(k);if(k!=='sleep')entry(k)})
   b.append(icon(k));b.setAttribute('aria-label',tr(labels[k]));$('babyQuick').append(b)
  }
  if(reminders().length)home.append(el('small','● '+reminders().length))
  tick()
 }
 const extras={teeth:'Zahnkalender',ideas:'Entwicklungsideen',firsts:'Erste Male',recap:'Monatsrückblick'}
 const toothTypes=['Mittlerer Schneidezahn','Seitlicher Schneidezahn','Eckzahn','Erster Backenzahn','Zweiter Backenzahn']
 const jaw=n=>n<70?'Oberkiefer':'Unterkiefer'
 const side=n=>n<60||n>80?'Rechts':'Links'
 const toothName=n=>[jaw(n),side(n),toothTypes[n%10-1]].map(trKey=>tr(trKey)).join(' · ')
 const teethRows=()=>rows.filter(r=>r.kind==='moment'&&r.payload.tooth)
 function newTooth(n){
  begin(toothName(n))
  const date=input('Datum','date',today(),true)
  date.min=profile.born;date.max=today()
  const note=input('Notiz'),file=input('Foto','file')
  file.accept='image/*'
  finish(()=>{
   if(teethRows().some(r=>r.payload.tooth===n))return alert(tr('Eintrag bereits vorhanden. Bitte die Übersicht prüfen.'))
   const rec={kind:'moment',started:instant(date.value+'T00:00'),payload:{tooth:n,title:'FDI '+n,note:note.value.trim()}}
   save(async()=>{
    if(file.files[0])rec.photo=await encodePhoto(file.files[0])
    await add(rec)
   })
  })
 }
 function teeth(){
  const records=teethRows(),seen=new Set(records.map(r=>r.payload.tooth))
  body.append(el('strong',seen.size+' / 20 · '+tr('Milchzähne')),el('small',tr('Seiten aus Sicht des Kindes. Tippe auf einen Zahn, um das Datum einzutragen oder anzusehen.')))
  const grid=el('div','','toothGrid'),detail=el('div','','toothDetail')
  const buttons=[]
  // FDI-Nummern, von vorne gesehen. Die Schneidezähne treffen sich in der Mitte.
  for(const [right,left] of [[50,60],[80,70]]){
   grid.append(el('strong',tr(jaw(right))))
   for(const base of [right,left]){
    const half=el('div','',right===50?'upperTeeth':'lowerTeeth')
    const sideLabel=el('small',tr(side(base)))
    sideLabel.style.gridRow=right===50?'3':'2'
    half.append(sideLabel)
    for(const i of [1,2,3,4,5]){
     const n=base+i,items=records.filter(r=>r.payload.tooth===n)
     const b=button(seen.has(n)?'✓':String(i),()=>{
      if(!items.length)return newTooth(n)
      for(const other of buttons)other.setAttribute('aria-pressed',String(other===b))
      detail.replaceChildren(...items.map(card))
      detail.scrollIntoView({block:'nearest'})
     },items.length?'toothDone':'')
     b.style.gridColumn=String(Math.max(1,4-i))
     b.style.gridRow=String(right===50?Math.max(1,i-1):Math.min(4,6-i))
     b.dataset.tooth=n;b.setAttribute('aria-label',toothName(n)+(items.length?' · '+fmt(dateOf(items[0].started)):''))
     buttons.push(b);half.append(b)
    }
    grid.append(half)
   }
  }
  body.append(grid,detail)
  for(const [i,name] of toothTypes.entries())body.append(el('small',(i+1)+' · '+tr(name)))
 }
 function ideas(){
  const m=age(profile.born,today())[0]
  const groups=[
   [0,'Sprich leise mit deinem Baby und lass ihm Zeit, mit Blicken oder Lauten zu antworten.','Bewege dein Gesicht langsam von einer Seite zur anderen und beobachte den Blick deines Babys.'],
   [3,'Zeige ein weiches Stoffbuch und benenne die Bilder.','Ahme einen Laut deines Babys nach und warte auf seine Antwort.'],
   [6,'Spielt Kuckuck. Verstecke dein Gesicht kurz hinter deinen Händen.','Rolle einen großen weichen Ball langsam zum Kind.'],
   [9,'Stapelt gemeinsam große, leichte Becher und lasst sie umfallen.','Winkt euch zu und probiert andere einfache Gesten aus.'],
   [12,'Schaut ein Bilderbuch an und sucht zusammen vertraute Tiere.','Singt ein Lied und klatscht gemeinsam im Takt.'],
   [18,'Lasst ein Kuscheltier beim Spielen schlafen gehen.','Sortiert gemeinsam große, bunte Bausteine nach Farben.'],
   [24,'Erfindet zu einem Bild eine kurze Geschichte.','Spielt abwechselnd ein Tier vor und ratet, welches es ist.']
  ]
  const [,...tips]=groups.filter(([start])=>start<=m).at(-1)||groups[0]
  body.append(el('strong',num(m)+' '+tr('Lebensmonat.'+new Intl.PluralRules(locale).select(m))),
   el('small',tr('Spielideen für eure gemeinsame Zeit. Bleib dabei und orientiere dich am Interesse deines Kindes.')))
  for(const tip of tips)body.append(el('p',tr(tip),'dayExtra'))
  body.append(button('＋ '+tr('Meilenstein'),()=>entry('moment')))
 }
 function looksLikeFirst(title){
  return /(?:^|\s)(?:erst(?:e[rsnm]?|mals)|вперше|уперше|перш[аеиіу])(?=\s|$|[.,!])/iu.test(title||'')
 }
 function firsts(){
  const list=rows.filter(r=>r.kind==='moment').reverse()
  const firstTooth=list.find(r=>r.payload.tooth)
  const selected=list.filter(r=>r.payload.tooth?r===firstTooth:
   r.payload.first??(r.payload.milestone!=null||looksLikeFirst(r.payload.title)))
  body.append(el('small',tr('Vom ersten Mal bis heute. Markiere besondere Momente beim Speichern.')),
   button('＋ '+tr('Erste Male'),()=>entry('moment', {first:true}),'primary'))
  for(const r of selected)body.append(card(r))
  if(!selected.length)body.append(el('p',tr('Keine passenden Einträge.')))
 }
 function recap(){
  const select=el('select','','recapMonth'),result=el('div','','recapResult')
  select.setAttribute('aria-label',tr('Monat'))
  for(let d=today().slice(0,7)+'-01';d.slice(0,7)>=profile.born.slice(0,7);d=month(d,-1)){
   select.add(new Option(new Date(d+'T12:00Z').toLocaleDateString(locale,{month:'long',year:'numeric',timeZone:'UTC'}),d.slice(0,7)))
  }
  body.append(select,el('small',tr('Enthält Meilensteine, Albumfotos und Wachstumsmessungen.')),result)
  select.onchange=()=>{
   releasePDF()
   const list=timeline().filter(r=>['growth','moment','album'].includes(r.kind)&&dateOf(r.started).startsWith(select.value))
   result.replaceChildren()
   if(!list.length){result.append(el('p',tr('Keine passenden Einträge.')));return}
   for(const kind of ['moment','album','growth'])result.append(el('p',tr(labels[kind])+' · '+list.filter(r=>r.kind===kind).length))
   result.append(exportButton(true,{list,title:select.selectedOptions[0].textContent,key:select.value}))
  }
  select.onchange()
 }
 function open(key='main'){
  view=key
  if(page.hidden)day=today()
  navigate('baby')
  draw()
 }
 let renderedDay
 function draw(){
  renderedDay=today()
  cleanup();body.replaceChildren()
  $('babyTitle').textContent=profile?.name||tr('Babyplaner')
  for(const name of document.querySelectorAll('.babyName'))name.textContent=$('babyTitle').textContent
  $('babyBack').hidden=false
  $('goNew').hidden=!profile||!menuKeys.some(k=>Object.hasOwn(labels,k))
  if(failed){body.append(el('p',tr('Daten nicht verfügbar. Bitte erneut versuchen.')),button(tr('Aktualisieren'),()=>sync(true)));return}
  if(!profile){
   body.append(el('p',tr('Erstelle ein Profil oder bitte um Elternfreigabe. Nur freigegebene Elternkonten haben Zugriff.')))
   if(writer)body.append(button(tr('Babyprofil'),settings,'primary'))
   body.append(button(tr('Aktualisieren'),()=>sync(true)));return
  }
  if(demo)body.append(el('small',tr('Demo · Änderungen verfallen beim Neuladen.')))
  if(Object.hasOwn(extras,view)){
   body.append(el('h3',tr(extras[view])))
   if(view==='recap'&&(monthError||photoError))return body.append(el('p',tr('Daten nicht verfügbar. Bitte erneut versuchen.')))
   return ({teeth,ideas,firsts,recap})[view]()
  }
  const blocks=new Map()
  let offset=body.childElementCount
  function block(key){
   blocks.set(key,[...body.children].slice(offset))
   offset=body.childElementCount
  }
  if(view==='main'){
   if(!dashKeys.includes('week'))day=today()
   if(profile.avatar)body.append(portrait())
   const [m,d]=age(profile.born,today())
   body.append(el('p',countLabel(m,'Lebensmonat')+' · '+countLabel(d,'Tag')))
   block('age')
   if(!monthError&&!photoError){
    const past=timeline().filter(r=>month(dateOf(r.started),12)===today()).flatMap(frames)
    if(past.length)body.append(button(tr('Heute vor einem Jahr')+' · '+past.length,()=>gallery(past),'yearAgo'))
   }
   block('past')
   const strip=el('div','','babyWeek')
   for(let i=6;i>=0;i--){
    const date=shift(today(),-i)
    const b=button(new Date(date).toLocaleDateString(locale,{weekday:'short',timeZone:'UTC'})+'\n'+Number(date.slice(8)),()=>{day=date;draw()})
    b.disabled=date<profile.born;b.setAttribute('aria-pressed',String(day===date));strip.append(b)
   }
   body.append(strip);block('week')
   sleep();block('sleep')
   const totals=sleepReport(rows,profile.born,day,1).stats[0]
   if(totals)body.append(sleepDay(...totals))
   block('graph')
   const recent=rows.find(r=>r.kind==='food'&&dateOf(r.started)<=day)
   if(recent)body.append(button(tr('Letzte Beikost')+' · '+recent.payload.title+' · '+stamp(recent.started),()=>open('food'),'dayExtra'))
   block('food')
   for(const text of reminders())body.append(el('p',text,'dayExtra'))
   block('reminders')
   const tiles=el('div','','tileGrid')
   const menu={...labels,...extras}
   if(profile.owner_id===uid)menu.profile='Babyprofil'
   for(const key of menuKeys){
    if(!Object.hasOwn(menu,key))continue
    const name=menu[key]
    const b=button('',key==='profile'?settings:()=>open(key))
    b.dataset.babyView=key
    b.append(icon(key),el('span',tr(name)))
    tiles.append(b)
   }
   if(tiles.childElementCount)body.append(tiles)
   body.append(button(tr('Baby-Menü anpassen'),()=>{
    $('settings').click()
    $('order38').open=true
   },'editBabyMenu'))
   block('menu')
   body.append(el('h3',tr('Tagesverlauf')+' · '+fmt(day)))
  }else{
   body.append(el('h3',tr(labels[view])),button('＋ '+tr(labels[view]),()=>entry(view),'primary'))
  }
  const list=timeline().filter(r=>view==='main'?dateOf(r.started)===day:r.kind===view||view==='album'&&r.kind==='moment')
  if(view==='sleep'){sleep();report()}
  if(view==='food')foods(list)
  if(view==='medicine')body.append(el('p',tr('Bei unklarer oder möglicher Doppelgabe sofort ärztlichen Rat einholen. Die App prüft keine Dosierung.')))
  if(view==='growth')growth(list)
  if(view==='health'){
   body.append(exportButton(false))
   const temps=list.filter(r=>r.payload.temp).reverse()
   if(temps.length)graph(tr('Temperatur nach Messung (°C)'),temps.map((r,i)=>[i+1,r.payload.temp]))
  }
  if(monthError&&['moment','album'].includes(view))body.append(el('p',tr('Monatsfotos nicht verfügbar. Verbindung und SQL-Update 3.2.2 prüfen.')))
  if(view==='moment')futureMonths()
  if(photoError&&['album','moment'].includes(view))body.append(el('p',tr('Fotos nicht verfügbar. Verbindung und SQL-Update 3.3 prüfen.')))
  if(view==='album'&&!monthError&&!photoError){
   memories39(list)
   const all=list.flatMap(frames)
   const slides=list.filter(r=>r.months).reverse().flatMap(frames)
   if(slides.length)body.append(button(tr('Monatsdiashow'),()=>gallery(slides,false,true),'slideOpen'))
   body.append(button(tr('Fotogalerie')+' · '+all.length,()=>gallery(all),'galleryOpen'),
    button(tr('Monatsvergleich'),()=>gallery(all,true),'compareOpen'),exportButton(true))
  }
  if(['check','vaccine'].includes(view))calendar(view==='vaccine')
  let last=''
  for(const r of list){
   if(view==='album'){
    const m=dateOf(r.started).slice(0,7)
    if(last!==m)body.append(el('h3',new Date(m+'-01').toLocaleDateString(locale,{month:'long',year:'numeric',timeZone:'UTC'})))
    last=m
   }
   body.append(card(r))
  }
  if(!list.length)body.append(el('p',tr('Keine passenden Einträge.')))
  if(view==='main'){
   block('log')
   const demoNote=demo?body.firstElementChild:null
   const edit=button(tr('Baby-Dashboard anpassen'),()=>{
    $('settings').click();$('babyLayout39').open=true
   },'editBabyMenu dashboardEdit39')
   body.replaceChildren(...(demoNote?[demoNote]:[]),...dashKeys.flatMap(k=>blocks.get(k)||[]),edit)
  }
 }
 let quickKeys=[],menuKeys=[],dashKeys=[]
 babyOrder(uid,{age:'Alter und Profilbild',past:'Heute vor einem Jahr',week:'Wochenleiste',sleep:'Schlaf-Timer',graph:'Schlaf im Tagesverlauf',food:'Letzte Beikost',reminders:'Erinnerungen',menu:'Baby-Menü',log:'Tagesverlauf'},keys=>{
  dashKeys=keys
  if(!page.hidden&&view==='main')draw()
 },true)
 shortcuts(uid,$('babySlots38'),()=>Object.fromEntries(Object.entries(labels).map(([k,v])=>[k,tr(v)])),['food','sleep','growth'],keys=>{
  quickKeys=keys;updateHome()
 })
 const moveMenu=babyOrder(uid,{...labels,...extras,profile:'Babyprofil'},keys=>{
  menuKeys=keys
  if(!page.hidden){
   $('goNew').hidden=!profile||!keys.some(k=>Object.hasOwn(labels,k))
   if(view==='main')draw()
  }
 })
 $('babyBack').onclick=()=>view==='main'||!profile?backPage():open()
 function addMenu(){
  if(!profile||page.hidden)return
  const grid=$('babyTiles');grid.replaceChildren()
  for(const k of menuKeys.filter(key=>Object.hasOwn(labels,key))){
   const b=button(tr(labels[k]),()=>{$('babyMenu').close();entry(k)})
   b.prepend(icon(k));grid.append(b)
  }
  $('babyMenu').showModal()
 }
 home.onclick=()=>open()
 function leave(){cleanup();body.replaceChildren()}
 editor.onclose=()=>{form.replaceChildren();form.onsubmit=null}
 onLanguageChange(()=>{updateHome();if(!page.hidden)draw()})
 setInterval(()=>{if(!document.hidden)tick()},1000)
 if(!demo){
  db.channel('baby-profile').on('postgres_changes',{event:'UPDATE',schema:'public',table:'familio_baby'},()=>sync()).subscribe()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
  setInterval(()=>{if(!document.hidden)sync()},15000)
  sync(true)
 }
 setInterval(()=>{if(profile&&!document.hidden){updateHome();if(!page.hidden&&(view==='main'||today()!==renderedDay)&&!editor.open)draw()}},60000)
 return {open:()=>open(),badges,leave,add:addMenu,moveMenu}
}
