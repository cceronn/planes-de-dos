let started=false;
const el=id=>document.getElementById(id);
const registration='serviceWorker' in navigator?navigator.serviceWorker.register('/sw.js').catch(()=>null):null;
export async function setupPush(request){
 if(started)return;
 started=true;
 const btn=el('enablePush'),status=el('pushStatus');
 const standalone=matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||document.referrer.startsWith('android-app://')||navigator.standalone;
 if(standalone)el('how').hidden=true;
 if(!registration||!('PushManager' in window)||!('Notification' in window)){
 status.textContent='Abre la app desde la pantalla de inicio. En iPhone necesitas iOS 16.4 o posterior.';return;
 }
 let sub,active=false;
 const call=action=>request('push',{action,subscription:sub});
 function display(on){
 active=on;btn.disabled=false;btn.textContent=on?'Desactivar avisos':'Activar avisos';
 status.textContent=on?'Este dispositivo está registrado para recibir avisos.':
 Notification.permission==='denied'?'Los avisos están bloqueados. Revisa el permiso del sitio y de la app.':'Activa los avisos para vincular este dispositivo.';
 }
 try{
 if(!await registration)throw Error('Recarga la página para instalar los avisos.');
 const manager=(await navigator.serviceWorker.ready).pushManager;
 sub=await manager.getSubscription();
 const enabled=sub && Notification.permission==='granted' && (await call('status')).active &&
    btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')===(await call('key')).key;
 display(enabled);
 if(sub && !enabled && Notification.permission==='granted')status.textContent='Vuelve a activar los avisos para esta sesión.';
 btn.onclick=async()=>{
 btn.disabled=true;
 try{
 if(active){await call('off');display(false);await sub.unsubscribe();sub=null;return}
 if(await Notification.requestPermission()!=='granted')throw Error('Permite las notificaciones de Planes de Dos en los ajustes del dispositivo.');
 const {key}=await call('key');
 const applicationServerKey=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 if(sub&&String(new Uint8Array(sub.options.applicationServerKey))!==String(applicationServerKey)){await sub.unsubscribe();sub=null}
 sub=sub||await manager.subscribe({userVisibleOnly:true,applicationServerKey});
 await call('on');
 if(!(await call('status')).active)throw Error('El servidor no confirmó el registro. Vuelve a activar los avisos.');
 display(true);
 }catch(e){status.textContent=e.message}finally{btn.disabled=false}
 };

 }catch(e){status.textContent=e.message;started=false}
}
