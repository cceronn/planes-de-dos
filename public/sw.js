self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 const {event,id,sender}=e.data.json();
 if(event==='together'){e.waitUntil(self.registration.showNotification(id.title,{body:id.body,icon:'/icon-192.png',tag:id.title,data:{}}));return}
 if(event==='signal'||event==='milestone'){
  e.waitUntil(self.registration.showNotification(id.title,{body:id.body,icon:'/icon-192.png',data:{signal:id.key}}));
  return;
 }
 const love=sender||'Tu amor';const messages={
 destiny:'🎡 El destino ha elegido una cita para ustedes.',
 wrapped:'🎁 Tu amor ha preparado una sorpresa para ti.',
 tomorrow:'💜 En 24 horas podrás abrir tu sorpresa.',
 ready:'🎉 ¡Llegó el momento! Ya puedes abrir tu sorpresa.',
 opened:'💌 Tu amor acaba de abrir tu sorpresa.',
 moved:'🕰️ Cambió la hora de revelación de tu sorpresa.',
 canceled:'Se canceló una sorpresa pendiente.',
 create:love+' soñó otra cita contigo 💜',complete:love+' guardó otro momento juntos en el álbum 💜',memory:love+' añadió un recuerdo de ustedes dos 💜'};
 e.waitUntil(self.registration.showNotification('Planes de Dos',{body:messages[event]||'Hay novedades.',icon:'/icon-192.png',data:{id}}));
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 if(e.notification.data?.signal){
  e.waitUntil(self.clients.openWindow('/#signal='+e.notification.data.signal));
  return;
 }
 const id=e.notification.data?.id;
 e.waitUntil(self.clients.openWindow(id?'/?cita='+encodeURIComponent(id):'/'));
});

