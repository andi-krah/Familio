const OFFLINE=new URL('offline.html',self.registration.scope).href
self.addEventListener('install',event=>event.waitUntil((async()=>{
 await (await caches.open('familio-offline-v1')).add(new Request(OFFLINE,{cache:'reload'}))
 await self.skipWaiting()
})()))
// Nur beim Öffnen der App ohne Netz die Offline-Liste zeigen.
self.addEventListener('fetch',event=>{
 if(event.request.mode!=='navigate')return
 event.respondWith(fetch(event.request).catch(async()=>await caches.match(OFFLINE)||Response.error()))
})
self.addEventListener('push',event=>{
 let test=false
 try{test=event.data.json().test===true}catch{}
 event.waitUntil(self.registration.showNotification('Familio',{
  body:test?'Erinnerungen sind auf diesem Gerät aktiv.':'Ein Termin oder eine Aufgabe steht an. Öffne Familio für Details.',
  icon:new URL('familio-192.png',self.registration.scope).href
 }))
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
