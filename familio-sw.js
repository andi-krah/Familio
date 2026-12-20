self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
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
