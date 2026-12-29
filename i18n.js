// Nur statische Texte beim Laden binden. Spätere Benutzereingaben nie durchsuchen.
const bindings=[]
const listeners=[]
const key='familio-language'
const local=(name,fallback)=>{try{return localStorage.getItem(name)||fallback}catch{return fallback}}
const device=/^uk(?:-|$)/i.test(navigator.language)?'uk':'de'
export let locale='de-DE'
export function tr(text){
 if(!text)return text
 const id=text.trim()
 const dict=locale==='uk-UA'&&globalThis.familio_uk||globalThis.familio_de
 if(!Object.hasOwn(globalThis.familio_de,id))return text
 return text.replace(id,()=>dict[id]||globalThis.familio_de[id]||id)
}
export function onLanguageChange(fn){listeners.push(fn)}
function bind(node,prop){
 const source=node[prop]
 if(source&&Object.hasOwn(globalThis.familio_de,source.trim()))
  bindings.push(()=>{node[prop]=tr(source)})
}
const walker=document.createTreeWalker(document,NodeFilter.SHOW_TEXT)
while(walker.nextNode())bind(walker.currentNode,'nodeValue')
for(const el of document.querySelectorAll('[placeholder],[aria-label],[alt],[title]')){
 for(const attr of el.attributes)if(['placeholder','aria-label','alt','title'].includes(attr.name))bind(attr,'value')
}
function apply(language){
 locale=language==='uk'?'uk-UA':'de-DE'
 document.documentElement.lang=locale.slice(0,2)
 for(const update of bindings)update()
 for(const update of listeners)update()
}
apply(local(key,device))

// Ein Cache-Eintrag ohne Benutzerkennung genügt für den Service Worker.
function remember(lang){
 try{localStorage.setItem(key,lang)}catch{}
 if('caches' in window)caches.open('familio-settings').then(cache=>
  cache.put('./language',new Response(lang))).catch(()=>{})
}
export async function setupLanguage(db,uid){
 const select=document.getElementById('language')
 const status=document.getElementById('languageStatus')
 const personal=key+'-'+uid
 const pending=personal+'-pending'
 const table=()=>db.from('familio_language')
 let lang=local(personal,device)
 let failed=false
 if(db&&uid){
  try{
   const {data,error}=await table().select('language').eq('user_id',uid).maybeSingle()
   if(error)throw error
   if(local(pending,'')===lang){
    const result=await table().upsert({user_id:uid,language:lang})
    if(result.error)throw result.error
    try{localStorage.removeItem(pending)}catch{}
   }else if(data)lang=data.language
   else {
    const result=await table().upsert({user_id:uid,language:lang},{onConflict:'user_id',ignoreDuplicates:true})
    if(result.error)throw result.error
   }
  }catch{failed=true}
 }
 function change(value){
  select.value=value
  apply(value)
  try{localStorage.setItem(personal,value)}catch{}
  if(db&&uid)remember(value)
  status.textContent=failed?tr('Nur lokal gespeichert. Verbindung und SQL-Update 1.5 prüfen.'):''
 }
 change(lang)
 select.onchange=async()=>{
  failed=false
  change(select.value)
  if(!db||!uid)return
  select.disabled=true
  try{localStorage.setItem(pending,select.value)}catch{}
  try{
   const {error}=await table().upsert({user_id:uid,language:select.value})
   if(error)throw error
   try{localStorage.removeItem(pending)}catch{}
  }catch{status.textContent=tr('Nur lokal gespeichert. Verbindung und SQL-Update 1.5 prüfen.')}
  finally{select.disabled=false}
 }
}

export function countLabel(n,key){
 const form=new Intl.PluralRules(locale).select(n)
 return n.toLocaleString(locale)+' '+tr(key+'.'+form)
}
