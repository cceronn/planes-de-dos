self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 const {event,id}=e.data.json();
 const messages={test:'💜 Tu pareja te envió una notificación de prueba. ¡Los avisos llegan a este dispositivo!',create:'Tu amor ha añadido una nueva cita 💜',complete:'¡Otra cita juntos! Hay un recuerdo en el álbum.',memory:'Tu pareja añadió un recuerdo al álbum.'};
 e.waitUntil(self.registration.showNotification('Planes de Dos',{body:messages[event]||'Hay novedades.',icon:'/icon-192.png',data:{id}}));
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 const id=e.notification.data?.id;
 e.waitUntil(self.clients.openWindow(id?'/?cita='+encodeURIComponent(id):'/'));
});
