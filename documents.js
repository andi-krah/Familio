import {tr,locale,onLanguageChange} from './i18n.js?v=381'
const $=id=>document.getElementById(id)
const categories={invoice:'Rechnung',contract:'Vertrag',other:'Sonstiges'}
const types={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'}
function detect(bytes){
 if([37,80,68,70,45].every((v,i)=>bytes[i]===v))return 'application/pdf'
 if([255,216,255].every((v,i)=>bytes[i]===v))return 'image/jpeg'
 if([137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return 'image/png'
}
function button(label,fn){
 const b=document.createElement('button')
 b.textContent=tr(label);b.onclick=fn
 return b
}
export function setupDocuments({navigate,db,uid,writer,check}){
 const dlg=$('documents'),box=$('docRows'),status=$('docStatus'),form=$('docForm')
 const table=()=>db.from('familio_documents')
 let demo=[],rows=[],busy=false,seq=0
 const urls=new Set()
 function clear(){
  urls.forEach(url=>URL.revokeObjectURL(url));urls.clear();box.replaceChildren()
 }
 function draw(){
  clear()
  const term=$('docQuery').value.trim().toLowerCase()
  for(const r of rows){
   const meta=[tr(categories[r.category]),tr(r.family_id?'Gemeinsam':'Privat'),new Date(r.created).toLocaleDateString(locale),Math.ceil(r.bytes/1024)+' KB'].join(' · ')
   if(!(r.title+' '+meta).toLowerCase().includes(term))continue
   const card=document.createElement('article')
   const title=document.createElement('strong'),info=document.createElement('p')
   title.textContent=r.title;info.textContent=meta
   const get=button('Datei laden',async()=>{
    get.disabled=true
    try{
     const data=db?check(await table().select('payload').eq('id',r.id).single()):r
     if(!card.isConnected)return
     const bytes=Uint8Array.from(atob(data.payload),c=>c.charCodeAt(0))
     if(bytes.length!==r.bytes||detect(bytes)!==r.mime)throw Error()
     const file=new File([bytes],r.title.replace(/[^\p{L}\p{N} _-]/gu,'_')+'.'+types[r.mime],{type:r.mime})
     const link=document.createElement('a')
     link.textContent=tr('Herunterladen')
     link.href=URL.createObjectURL(file)
     urls.add(link.href);link.download=file.name
     get.replaceWith(link)
     if(navigator.canShare?.({files:[file]}))link.after(button('Teilen',async()=>{
      try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')status.textContent=tr('Bitte den Download verwenden.')}
     }))
    }catch{get.disabled=false;status.textContent=tr('Datei konnte nicht geladen werden.')}
   })
   card.append(title,info,get)
   if(r.owner_id===uid)card.append(button('Löschen',async()=>{
    if(busy||!confirm(tr('Dokument dauerhaft löschen?')))return
    busy=true
    try{
     if(db)check(await table().delete().eq('id',r.id).eq('owner_id',uid).select('id').single())
     else demo=demo.filter(d=>d.id!==r.id)
     await load()
    }catch{status.textContent=tr('Änderung nicht bestätigt. Bitte aktualisieren.')}
    finally{busy=false}
   }))
   box.append(card)
  }
  if(!box.children.length)box.textContent=tr('Keine passenden Einträge.')
 }
 async function load(){
  const token=++seq
  clear()
  status.textContent=tr('Wird geladen …')
  try{
   const result=[]
   if(db)for(let i=0;;i+=250){
    const page=check(await table().select('id,title,category,mime,bytes,created,owner_id,family_id').order('created',{ascending:false}).order('id').range(i,i+249))
    if(token!==seq)return
    result.push(...page)
    if(page.length<250)break
   }
   if(token!==seq||dlg.hidden)return
   rows=db?result:demo
   status.textContent=db?'':tr('Demo · Änderungen verfallen beim Neuladen.')
   draw()
  }catch{if(token===seq){rows=[];status.textContent=tr('Dokumente nicht verfügbar. Verbindung und SQL-Update 2.1 prüfen.')}}
 }
 $('docScope').disabled=!writer
 $('docFile').onchange=()=>{
  const file=$('docFile').files[0]
  if(file)$('docTitle').value=file.name.replace(/\.[^.]*$/,'').slice(0,100)
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  const file=$('docFile').files[0],title=$('docTitle').value.trim()
  const shared=$('docScope').value==='family'
  if(busy||!file)return
  if(!title||file.size>5242880||!file.size){status.textContent=tr('Dateityp, Größe und Bezeichnung prüfen.');return}
  if(shared&&(!writer||!confirm(tr('Dokument für alle Familienmitglieder freigeben?'))))return
  const category=$('docKind').value
  busy=true;$('docSave').disabled=true
  try{
   const data=new Uint8Array(await file.arrayBuffer())
   const mime=detect(data)
   if(!mime){status.textContent=tr('Dateityp, Größe und Bezeichnung prüfen.');return}
   const group=shared?(db?check(await db.rpc('familio_group_id')):'demo'):null
   if(shared&&!group){status.textContent=tr('Bitte zuerst eine Familie einrichten.');return}
   let binary=''
   for(let i=0;i<data.length;i+=16384)binary+=String.fromCharCode(...data.subarray(i,i+16384))
   const entry={title,category,mime,bytes:file.size,payload:btoa(binary),family_id:group}
   if(db)check(await table().insert(entry).select('id').single())
   else demo.unshift({...entry,id:crypto.randomUUID(),owner_id:uid,created:new Date().toISOString()})
   form.reset();$('docNew').open=false;$('docQuery').value=''
   await load()
  }catch{status.textContent=tr('Änderung nicht bestätigt. Bitte aktualisieren.')}
  finally{busy=false;$('docSave').disabled=false}
 }
 $('docQuery').oninput=draw
 dlg.addEventListener('pageleave',()=>{seq++;rows=[];clear();form.reset();$('docQuery').value='';$('docNew').open=false})
 onLanguageChange(()=>{if(!dlg.hidden)draw()})
 const open=()=>{navigate('documents','goDocs');load()}
 open.search=async()=>{
  const docs=db?[]:demo
  if(db)for(let i=0;;i+=250){
   const page=check(await table().select('id,title,category').order('id').range(i,i+249))
   docs.push(...page)
   if(page.length<250)break
  }
  return docs.map(r=>({title:r.title,detail:tr('Dokumente')+' · '+tr(categories[r.category]),go:()=>{open();$('docQuery').value=r.title;draw()}}))
 }
 return open
}

// Nur eigene Dateien sichern. Fremde Familienfreigaben bleiben außerhalb des Exports.
export async function ownDocuments(db,uid,check){
 const docs=[]
 for(let i=0;;i++){
  const page=check(await db.from('familio_documents').select('id,title,category,bytes,mime,payload')
   .eq('owner_id',uid).order('id').range(i,i))
  if(!page.length)return docs
  docs.push(page[0])
 }
}
export async function recoverDocuments(db,uid,check,copy){
 if(copy?.format!=='Familio-1.2'||copy.documentOwner!==uid||!Array.isArray(copy.documents))throw Error()
 const existing=await ownDocuments(db,uid,check)
 const missing=[]
 for(const d of copy.documents){
  const {title,category,bytes,mime,payload}=d
  if(typeof title!=='string'||!title.trim()||title.length>100||!Object.hasOwn(categories,category)||
     typeof payload!=='string'||payload.length>6990508||!Object.hasOwn(types,mime)||
     !Number.isInteger(bytes)||bytes>5242880||atob(payload).length!==bytes||
     detect(Uint8Array.from(atob(payload.slice(0,16)),c=>c.charCodeAt(0)))!==mime)throw Error()
  if(existing.some(x=>x.id===d.id||x.title===title&&x.category===category&&x.payload===payload))continue
  missing.push({title,category,bytes,mime,payload,family_id:null})
 }
 if(missing.length&&confirm(tr('Fehlende Dokumente privat wiederherstellen?')+' '+missing.length)){
  for(const entry of missing)check(await db.from('familio_documents').insert(entry))
  return missing.length
 }
 return 0
}
