importScripts('./de.js?v=390','./uk.js?v=390')
const CACHE='familio-offline-v390'
const assets=['offline.html','offline-store.js?v=390','de.js?v=390','uk.js?v=390','i18n.js?v=390'].map(path=>new URL(path,self.registration.scope).href)
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await Promise.all(['familio-offline-v1','familio-offline-v150','familio-offline-v151','familio-offline-v160','familio-offline-v161','familio-offline-v170','familio-offline-v171','familio-offline-v172','familio-offline-v180','familio-offline-v190','familio-offline-v200','familio-offline-v210','familio-offline-v220','familio-offline-v300','familio-offline-v310','familio-offline-v320','familio-offline-v321','familio-offline-v322','familio-offline-v330','familio-offline-v340','familio-offline-v341','familio-offline-v342','familio-offline-v343','familio-offline-v350','familio-offline-v351','familio-offline-v360','familio-offline-v370','familio-offline-v371','familio-offline-v380','familio-offline-v381'].map(name=>caches.delete(name)))
 await self.clients.claim()
})()))
const OFFLINE=new URL('offline.html',self.registration.scope).href
self.addEventListener('install',event=>event.waitUntil((async()=>{
 await (await caches.open(CACHE)).addAll(assets.map(url=>new Request(url,{cache:'reload'})))
 await self.skipWaiting()
})()))
// Nur beim Öffnen der App ohne Netz die Offline-Liste zeigen.
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return
 if(assets.includes(event.request.url)){
  event.respondWith(caches.open(CACHE).then(async cache=>await cache.match(event.request)||fetch(event.request)))
  return
 }
 if(event.request.mode!=='navigate')return
 event.respondWith(fetch(event.request).catch(async()=>await (await caches.open(CACHE)).match(OFFLINE)||Response.error()))
})
self.addEventListener('push',event=>{
 let test=false,type
 try{const data=event.data.json();test=data.test===true;type=data.type}catch{}
 event.waitUntil((async()=>{
  const cache=await caches.open('familio-settings')
  const lang=await (await cache.match(new URL('language',self.registration.scope)))?.text()
  const key=type==='birthday'?'Eine Geburtstagserinnerung wartet in Familio.':type==='board'?'Es gibt Neuigkeiten auf der Familienpinnwand.':test?'Erinnerungen sind auf diesem Gerät aktiv.':'Ein Termin oder eine Aufgabe steht an. Öffne Familio für Details.'
  return self.registration.showNotification('Familio',{
  body:(lang==='uk'&&self.familio_uk[key])||self.familio_de[key]||key,
  icon:new URL('familio-192.png',self.registration.scope).href
 })
 })())
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil((async()=>{
  for(const window of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
   if(window.url.startsWith(self.registration.scope))return window.focus()
  }
  return self.clients.openWindow(self.registration.scope)
 })())
})
