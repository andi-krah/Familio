// Service-Worker-Ereignisse ohne Versand an echte Geräte prüfen.
const {readFileSync}=require('node:fs')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const handlers={}
let lang,notification
const context=vm.createContext({
 URL,
 registration:{scope:'https://example.org/Familio/',showNotification:(_,data)=>{notification=data}},
 caches:{open:async()=>({match:async()=>({text:async()=>lang})})},
 addEventListener:(name,fn)=>{handlers[name]=fn},
 importScripts:(...paths)=>paths.forEach(path=>run(path.split('?')[0]))
})
context.self=context
function run(path){vm.runInContext(readFileSync(path,'utf8'),context)}
run('familio-sw.js')
assert.deepEqual(Object.keys(context.familio_de).sort(),Object.keys(context.familio_uk).sort())
async function check(){
 for(lang of ['de','uk',undefined]){
  for(const [type,key] of [['birthday','Eine Geburtstagserinnerung wartet in Familio.'],['board','Es gibt Neuigkeiten auf der Familienpinnwand.']]){
   let result
   handlers.push({data:{json:()=>({type})},waitUntil:promise=>{result=promise}})
   await result
   assert.equal(notification.body,lang==='uk'?context.familio_uk[key]:key)
  }
  for(const test of [true,false]){
   let result
   handlers.push({data:{json:()=>({test})},waitUntil:promise=>{result=promise}})
   await result
   const prefix=lang==='uk'?(test?'Нагадування':'Наближається'):(test?'Erinnerungen':'Ein Termin')
   assert.ok(notification.body.startsWith(prefix))
  }
 }
}
check().catch(error=>{console.error(error);process.exitCode=1})
