import {tr,onLanguageChange} from './i18n.js?v=390'
const $=id=>document.getElementById(id)
const random=()=>crypto.getRandomValues(new Uint8Array(32))
const bytes=b=>Array.from(new Uint8Array(b))
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const hash=data=>crypto.subtle.digest('SHA-256',data)
const encode=s=>new TextEncoder().encode(s)
// WebAuthn liefert ES256 in DER, Web Crypto erwartet zwei 32-Byte-Zahlen.
function signature(buffer){
 const a=new Uint8Array(buffer),out=new Uint8Array(64)
 if(a[0]!==48||a[1]!==a.length-2)throw Error()
 let i=2
 for(const end of [32,64]){
  if(a[i++]!==2)throw Error()
  const len=a[i++]
  if(len<1||len>33||len===33&&a[i]!==0)throw Error()
  const part=a.slice(i,i+len).slice(-32)
  out.set(part,end-part.length);i+=len
 }
 if(i!==a.length)throw Error()
 return out
}
async function verify(record){
 const challenge=random()
 const c=await navigator.credentials.get({publicKey:{challenge,userVerification:'required',
  allowCredentials:[{type:'public-key',id:new Uint8Array(record.id),transports:['internal']}]}})
 const {authenticatorData,clientDataJSON,signature:sig}=c.response
 const client=JSON.parse(new TextDecoder().decode(clientDataJSON))
 const auth=new Uint8Array(authenticatorData)
 if(c.id!==b64(record.id)||client.type!=='webauthn.get'||client.origin!==location.origin||
    client.challenge!==b64(challenge)||client.crossOrigin||(auth[32]&5)!==5||
    b64(auth.slice(0,32))!==b64(await hash(encode(location.hostname))))throw Error()
 const pub=await crypto.subtle.importKey('spki',new Uint8Array(record.pub),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
 const signed=new Uint8Array([...auth,...bytes(await hash(clientDataJSON))])
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,signature(sig),signed))throw Error()
}
export async function gate(uid){
 const key='familio-gate:'+uid,dlg=$('gate22'),button=$('protect')
 const enabled=()=>!!localStorage.getItem(key)
 const label=()=>button.textContent=tr(enabled()?'Gerätesperre ausschalten':'Face ID / Gerätesperre einrichten')
 const fail=()=>tr('Geräteprüfung fehlgeschlagen oder abgebrochen.')
 let busy=false,resolve
 function lock(){
  if(!enabled()||dlg.open)return
  document.body.classList.add('locked22')
  dlg.showModal()
 }
 dlg.oncancel=e=>e.preventDefault()
 $('exit22').onclick=()=>$('logout').click()
 $('unlock22').onclick=async()=>{
  if(busy)return
  busy=true
  try{
   await verify(JSON.parse(localStorage.getItem(key)))
   if(document.hidden)return
   $('gateError').textContent=''
   document.body.classList.remove('locked22');dlg.close();resolve?.()
  }catch{$('gateError').textContent=fail()}finally{busy=false}
 }
 button.hidden=!window.PublicKeyCredential&&!enabled()
 button.onclick=async()=>{
  if(busy)return
  busy=true
  try{
   if(enabled()){
    await verify(JSON.parse(localStorage.getItem(key)));localStorage.removeItem(key)
   }else{
    if(!confirm(tr('Lokale App-Sperre mit Geräteprüfung. Ohne Passkey musst du die Websitedaten einschließlich lokaler Sicherungen löschen. Fortfahren?')))return
    const c=await navigator.credentials.create({publicKey:{challenge:random(),rp:{name:'Familio'},
     user:{id:random(),name:'Familio '+uid.slice(0,6),displayName:'Familio'},
     pubKeyCredParams:[{type:'public-key',alg:-7}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required'}}})
    const record={id:bytes(c.rawId),pub:bytes(c.response.getPublicKey())}
    await verify(record)
    localStorage.setItem(key,JSON.stringify(record))
   }
   label()
  }catch(err){console.warn(err.name);alert(fail())}finally{busy=false}
 }
 label();onLanguageChange(label)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)lock()})
 window.addEventListener('pagehide',lock)
 window.addEventListener('storage',e=>{if(e.key===key)location.reload()})
 if(enabled())await new Promise(r=>{resolve=r;lock()})
}
