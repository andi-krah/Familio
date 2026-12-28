importScripts('./de.js?v=150','./uk.js?v=150')
const CACHE='familio-offline-v150'
const assets=['offline.html','de.js?v=150','uk.js?v=150','i18n.js?v=150'].map(path=>new URL(path,self.registration.scope).href)
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await caches.delete('familio-offline-v1')
 await self.clients.claim()
})()))
const OFFLINE=new URL('offline.html',self.registration.scope).href
self.addEventListener('install',event=>event.waitUntil((async()=>{
 await (await caches.open(CACHE)).addAll(assets.map(url=>new Request(url,{cache:'reload'})))
 await self.skipWaiting()
})()))
// Nur beim Öffnen der App ohne Netz die Offline-Liste zeigen.
self.addEventListener('fetch',event=>{
 if(assets.includes(event.request.url)){
  event.respondWith(caches.open(CACHE).then(async cache=>await cache.match(event.request)||fetch(event.request)))
  return
 }
 if(event.request.mode!=='navigate')return
 event.respondWith(fetch(event.request).catch(async()=>await (await caches.open(CACHE)).match(OFFLINE)||Response.error()))
})
self.addEventListener('push',event=>{
 let test=false
 try{test=event.data.json().test===true}catch{}
 event.waitUntil((async()=>{
  const cache=await caches.open('familio-settings')
  const lang=await (await cache.match(new URL('language',self.registration.scope)))?.text()
  const key=test?'Erinnerungen sind auf diesem Gerät aktiv.':'Ein Termin oder eine Aufgabe steht an. Öffne Familio für Details.'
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
