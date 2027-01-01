import {tr,locale,onLanguageChange} from './i18n.js?v=380'
import {consumption,distinctWaste} from './collections.js?v=380'
import {setupRegion} from './region.js?v=380'
import Fuse from './lib/fuse-7.5.0.js'
const $=id=>document.getElementById(id)
const titles={waste:'Müllabfuhr',meter:'Energie & Wasser',wish:'Wunschlisten'}
const types={power:'Strom',water:'Wasser',gas:'Gas',rest:'Restmüll',paper:'Papier',bio:'Biomüll',yellow:'Gelbe Tonne',other:'Sonstiges'}
const bins={rest:'⚫',paper:'🔵',bio:'🟤',yellow:'🟡',other:'♻️'}
const unit=code=>code==='power'?'kWh':'m³'
const number=n=>Number(n).toLocaleString(locale,{maximumFractionDigits:4})
const euros=n=>Number(n).toLocaleString(locale,{style:'currency',currency:'EUR'})
const date=d=>new Date(d+'T12:00Z').toLocaleDateString(locale,{timeZone:'Europe/Berlin'})
const node=(tag,text,cls='')=>{
 const el=document.createElement(tag)
 el.textContent=text;el.className=cls
 return el
}
const button=(text,action)=>{
 const b=node('button',text)
 b.type='button';b.onclick=action
 return b
}
export function setupHousehold(options){
 const {db,uid,writer,today,shift,render,jump,selected,check,remind,searchRows,financeRows}=options
 const region=setupRegion({...options,date,node,button})
 const dialog=$('houseDlg'),edit=$('houseEdit'),status=$('houseStatus')
 let rows=[],kind='wish',current=null,ticket=0,busy=false,loaded=false
 const canChange=r=>writer||r.kind==='wish'&&!r.family_id
 const waste=()=>rows.filter(r=>r.kind==='waste').sort((a,b)=>a.tag.localeCompare(b.tag))
 function badges(d){
  return [...region.dates(d).map(h=>({label:h.icon+' '+tr(h.title),color:h.icon==='🎒'?'#9b82df':'#38b691'})),
   ...rows.filter(r=>r.kind==='waste'&&r.tag===d).map(r=>({label:bins[r.code]+' '+r.title,color:{paper:'#518dea',rest:'#848594',yellow:'#dfad25',bio:'#af7847',other:'#3a9477'}[r.code]}))]
 }
 function home(){
  const day=today()
  const next=waste().filter(r=>r.tag>=day)
  const box=$('wasteHome')
  box.hidden=!next.length
  if(next.length)box.textContent=next.filter(r=>r.tag===next[0].tag).map(r=>bins[r.code]+' '+r.title).join(' · ')+' · '+date(next[0].tag)
  const bridge=region.nextBridge()
  $('bridgeHome').hidden=!bridge
  if(bridge){
   $('bridgeHome').textContent='🌉 '+tr('Nächster Brückentag')+' · '+date(bridge.start)
   $('bridgeHome').onclick=()=>jump(bridge.start)
  }
  const latest=rows.filter(r=>r.kind==='meter').sort((a,b)=>b.tag.localeCompare(a.tag))[0]
  $('meterHome').hidden=!latest
  if(latest)$('meterHome').textContent=tr('Letzte Ablesung')+' · '+latest.title+' · '+number(latest.reading)+' '+unit(latest.code)+' · '+date(latest.tag)
  const upcoming=region.dates(today())
  $('daysHome').textContent=upcoming.map(h=>h.icon+' '+tr(h.title)).join(' · ')
  $('daysHome').hidden=!upcoming.length
 }
 $('meterHome').onclick=()=>open('meter')
 $('daysHome').onclick=()=>jump(today())
 $('wasteHome').onclick=()=>open('waste')
 function draw(){
  home()
  if(dialog.hidden)return
  $('houseTitle').textContent=tr(titles[kind])
  $('wasteTools').hidden=kind!=='waste'||!writer
  $('meterHelp').hidden=kind!=='meter'
  $('wishHelp').hidden=kind!=='wish'
  $('houseAdd').hidden=!writer&&kind!=='wish'
  const box=$('houseRows')
  box.replaceChildren()
  function card(row,info,more=''){
   const el=node('article','')
   el.id='house-'+row.id
   el.append(node('strong',row.title),node('p',info))
   if(more)el.append(node('p',more))
   if(row.kind==='wish'){
    if(row.picture?.startsWith('data:image/jpeg;base64,')){
     const img=new Image()
     img.alt=row.title;img.src=row.picture;img.style.cssText='max-width:100%;max-height:160px;border-radius:16px'
     el.append(img)
    }
    if(row.product_url?.startsWith('https://')){
     const link=node('a',tr('Produkt ansehen'))
     link.href=row.product_url;link.target='_blank';link.rel='noopener noreferrer'
     el.append(link)
    }
   }
   if(row.note)el.append(node('small',row.note))
   if(canChange(row)){
    if(kind==='wish')el.append(button(tr(row.done?'Wieder öffnen':'Als erfüllt markieren'),()=>write({done:!row.done},row)))
    if(kind==='waste'&&row.tag>today())el.append(button(tr('Vorabend erinnern'),()=>remind(row)))
    el.append(button(tr('Bearbeiten'),()=>form(row)))
   }
   box.append(el)
  }
  if(kind==='meter')for(const {row:r,before,used,cost} of consumption(rows)){
   const u=unit(r.code)
   const info=[tr(types[r.code]),date(r.tag),number(r.reading)+' '+u].join(' · ')
   card(r,info,!before?tr('Erste Ablesung'):used<0?tr('Zählerstand kleiner als zuvor. Bitte prüfen.'):
    tr('Verbrauch seit')+' '+date(before.tag)+' · '+number(used)+' '+u+(cost==null?'':' · ≈ '+euros(cost)))
  }
  if(kind==='wish')for(const r of rows.filter(r=>r.kind==='wish').sort((a,b)=>Number(a.done)-Number(b.done))){
   card(r,[tr(r.family_id?'Gemeinsam':'Privat'),r.price!=null?euros(r.price):'',r.done?'✓ '+tr('Erfüllt'):''].filter(Boolean).join(' · '))
  }
  if(kind==='waste'){
   const now=today()
   for(const r of waste().filter(r=>r.tag>=now))card(r,bins[r.code]+' '+tr(types[r.code])+' · '+date(r.tag))
  }
  if(loaded&&!box.children.length)box.append(node('p',tr('Keine passenden Einträge.')))
 }
 async function load(){
  const seq=++ticket
  try{
   if(db){
    const data=[]
    for(let i=0;;i+=500){
     const page=check(await db.from('familio_household').select('*').order('id').range(i,i+499))
     if(seq!==ticket)return
     data.push(...page)
     if(page.length<500)break
    }
    rows=data
   }
   loaded=true;status.textContent=''
  }catch{
   if(seq!==ticket)return
   rows=[];loaded=false;status.textContent=tr('Daten nicht verfügbar. Verbindung und SQL-Update 2.0 prüfen.')
  }
  draw();render()
 }
 async function write(values,row=null){
  if(busy)return
  busy=true
  const error=edit.open?$('edit20Error'):status
  error.textContent=''
  try{
   if(db){
    if(!row&&values.kind==='wish'&&values.family_id!==null){
     values.family_id=check(await db.rpc('familio_group_id'))
     if(!values.family_id)throw Error()
    }
    const table=db.from('familio_household')
    const action=row?(values?table.update(values):table.delete()).eq('id',row.id).eq('revision',row.revision):table.insert(values)
    if(!check(await action.select('id')).length)throw Error()
   }else if(row){
    if(values)Object.assign(row,values)
    else rows=rows.filter(r=>r!==row)
   }else{
    for(const entry of [].concat(values))rows.push({id:crypto.randomUUID(),family_id:'demo',...entry})
   }
   if(edit.open)edit.close()
   await load()
   return true
  }catch(e){error.textContent=e.code==='23505'?tr('Eintrag bereits vorhanden. Bitte die Übersicht prüfen.'):tr('Änderung nicht bestätigt. Familie und Berechtigungen prüfen oder aktualisieren.')}
  finally{busy=false}
 }
 function form(row){
  current=row||null
  $('wishMedia').hidden=kind!=='wish'
  $('wishURL').value=row?.product_url||''
  $('wishFile').value=''
  $('wishRemove').checked=false
  $('edit20Error').textContent=''
  $('edit20Title').textContent=tr(titles[kind])
  $('houseNameLabel').textContent=tr(kind==='meter'?'Zählername':'Bezeichnung')
  $('scopeLabel').hidden=kind!=='wish'
  $('houseScope').value=row?.family_id?'family':'private'
  $('houseScope').disabled=!!row||!writer
  $('houseName').value=row?.title||''
  $('houseNote').value=row?.note||''
  $('houseDayLabel').hidden=$('houseDay').disabled=$('codeLabel').hidden=kind==='wish'
  $('houseDay').required=kind!=='wish'
  $('houseDay').value=row?.tag||today()
  $('houseCode').replaceChildren(...(kind==='meter'?['power','water','gas']:Object.keys(bins)).map(k=>new Option(tr(types[k]),k)))
  if(row?.code)$('houseCode').value=row.code
  $('readingLabel').hidden=kind!=='meter'
  $('houseReading').value=row?.reading??''
  $('unitPriceLabel').hidden=kind==='waste'
  $('housePrice').value=row?.price??''
  $('houseCode').onchange=()=>{
   $('priceLabel20').textContent=kind==='wish'?tr('Preis in €'):tr('Preis in €')+' / '+unit($('houseCode').value)
  }
  $('houseCode').onchange()
  $('houseDelete').hidden=!row
  edit.showModal()
  edit.scrollTop=0
 }
 $('houseForm').onsubmit=async e=>{
  e.preventDefault()
  const data={title:$('houseName').value.trim(),note:$('houseNote').value.trim()}
  if(!current){
   data.kind=kind
   if(kind==='wish'&&$('houseScope').value==='private')data.family_id=null
  }
  if(kind==='wish'){
   data.product_url=$('wishURL').value.trim()||null
   if($('wishRemove').checked)data.picture=null
   const file=$('wishFile').files[0]
   if(file){
    const target=current
    try{
     const img=await createImageBitmap(file)
     if(!edit.open||kind!=='wish'||target!==current){img.close();return}
     const canvas=document.createElement('canvas'),s=Math.min(1,360/Math.max(img.width,img.height))
     canvas.width=Math.max(1,Math.round(img.width*s));canvas.height=Math.max(1,Math.round(img.height*s))
     canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close()
     data.picture=canvas.toDataURL('image/jpeg',.72)
     if(data.picture.length>180000)throw Error()
    }catch{$('edit20Error').textContent=tr('Bild nicht lesbar.');return}
   }
  }
  if(kind!=='wish'){data.tag=$('houseDay').value;data.code=$('houseCode').value}
  const price=$('housePrice').value.trim(),reading=$('houseReading').value.trim()
  if(!data.title||price&&!/^\d{1,6}([.,]\d{1,4})?$/.test(price)||kind==='meter'&&!/^\d{1,12}([.,]\d{1,3})?$/.test(reading)){
   $('edit20Error').textContent=tr('Bitte Bezeichnung und Zahlen prüfen.');return
  }
  if(kind!=='waste')data.price=price?Number(price.replace(',','.')):null
  if(kind==='meter')data.reading=Number(reading.replace(',','.'))
  write(data,current)
 }
 $('houseDelete').onclick=()=>{if(current&&confirm(tr('Eintrag löschen?')))write(null,current)}
 $('houseAdd').onclick=()=>form()
 $('houseReload').onclick=load
 async function open(key,id){
  kind=key
  options.navigate('houseDlg',{waste:'goWaste',meter:'goEnergy',wish:'goWish'}[key]);dialog.scrollTop=0
  draw();await load()
  if(id)$('house-'+id)?.scrollIntoView({block:'center'})
 }
 let worker,timeout
 const preview=$('wastePreview'),save=$('wasteSave')
 function clearPreview(){
  worker?.terminate();clearTimeout(timeout)
  preview.replaceChildren();save.hidden=true
  $('wasteFile').value=''
 }
 dialog.addEventListener('pageleave',clearPreview)
 $('wasteFile').onchange=async e=>{
  const file=e.target.files[0]
  clearPreview()
  if(!file)return
  const fail=()=>{clearPreview();preview.textContent=tr('ICS-Datei nicht lesbar oder zu groß.')}
  if(file.size>3000000)return fail()
  preview.textContent=tr('Wird geladen …')
  try{
   worker=new Worker(new URL('./waste-worker.js?v=380',import.meta.url),{type:'module'})
   const job=worker
   timeout=setTimeout(fail,15000)
   worker.onerror=fail
   worker.onmessage=({data})=>{
    if(!data)return fail()
    clearPreview()
    const fresh=distinctWaste(rows,data)
    if(!fresh.length){preview.textContent=tr('Keine neuen Termine.');return}
    const all=node('input','');all.type='checkbox';all.checked=true
    const label=node('label',tr('Alle auswählen'));label.prepend(all);preview.append(label)
    const inputs=fresh.map(r=>{
     const box=node('input','');box.type='checkbox';box.checked=true
     const item=node('label',bins[r.code]+' '+date(r.tag)+' · '+r.title)
     item.prepend(box);preview.append(item)
     return box
    })
    all.onchange=()=>inputs.forEach(i=>i.checked=all.checked)
    save.hidden=false
    save.onclick=async()=>{
     const chosen=distinctWaste(rows,fresh.filter((_,i)=>inputs[i].checked))
     if(chosen.length&&await write(chosen))clearPreview()
    }
   }
   const end=new Date(today());end.setUTCMonth(end.getUTCMonth()+18)
   const text=await file.text()
   if(worker===job)job.postMessage([text,today(),end.toISOString().slice(0,10)])
  }catch{fail()}
 }
 const lookup=$('lookupDlg'),q=$('lookupQ'),results=$('lookupResults')
 let index=null,searchTicket=0
 function find(){
  results.replaceChildren()
  const term=q.value.trim()
  if(!term||!index)return
  const hits=index.search(term,{limit:40})
  if(!hits.length)results.textContent=tr('Kein Treffer.')
  for(const {item} of hits)results.append(button(item.title+' · '+item.detail,()=>{
   options.backPage();item.go()
  }))
 }
 async function search(){
  const token=++searchTicket
  q.value='';results.replaceChildren();index=null
  options.navigate('lookupDlg','goSearch');q.focus()
  $('lookupStatus').textContent=tr('Wird geladen …')
  const data=searchRows()
  await load()
  if(searchTicket!==token)return
  for(const r of rows.filter(r=>r.kind!=='waste'||r.tag>=today()))data.push({title:r.title,detail:tr(titles[r.kind])+(r.tag?' · '+date(r.tag):''),extra:r.note,go:()=>open(r.kind,r.id)})
  let missing=!loaded
  try{data.push(...await options.documents())}catch{missing=true}
  try{data.push(...await options.foodSearch())}catch{missing=true}
  if(writer)try{data.push(...await financeRows())}catch{missing=true}
  if(searchTicket!==token)return
  index=new Fuse(data,{keys:['title','detail','extra'],threshold:.32,ignoreLocation:true})
  $('lookupStatus').textContent=missing?tr('Einige Bereiche sind nicht verfügbar.'):tr('Durchsucht deine zugänglichen Einträge.')
  find()
 }
 q.oninput=find
 lookup.addEventListener('pageleave',()=>{searchTicket++;index=null;results.replaceChildren();q.value=''})
 $('globalSearch').onclick=search
 onLanguageChange(draw)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!edit.open&&lookup.hidden)load()})
 load()
 return {open,region,search,badges,home,refresh:load,meters:()=>loaded?rows.filter(r=>r.kind==='meter'):null,alerts:()=>{
  const tomorrow=shift(today(),1)
  return waste().filter(r=>r.tag===tomorrow).map(r=>tr('Abholung morgen')+' · '+r.title)
 }}
}
