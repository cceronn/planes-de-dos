let started=false;
const el=id=>document.getElementById(id);
const registration='serviceWorker' in navigator?navigator.serviceWorker.register('/sw.js').catch(()=>null):null;
export async function setupPush(request){
 if(started)return;
 started=true;
 const btn=el('enablePush'),status=el('pushStatus');
 const test=el('tryPush'),report=el('testStatus');
 test.onclick=async()=>{
  test.disabled=true;
  report.textContent='Enviando a tu pareja…';
  try{
   const result=await request('push',{action:'test'});
   const {devices,accepted,errors}=result;
   if(devices===0)report.textContent='Tu pareja no tiene dispositivos activos. Pídele que abra la app con su cuenta y active los avisos.';
   else if(accepted>0)report.textContent='El servicio aceptó la prueba para '+accepted+' de '+devices+' dispositivos de tu pareja. Confirmen si apareció en su pantalla.';
   else if(errors?.length)report.textContent=errors.every(code=>[404,410].includes(code))?'La suscripción de tu pareja venció. Pídele que vuelva a activar los avisos.':'Falló el envío ('+errors.join(', ')+'). El servidor no pudo completar la prueba. Conserva este código para el diagnóstico.';
   else report.textContent='El servidor aún no tiene la versión de prueba cruzada.';
  }catch(e){report.textContent=e.message}
  finally{test.disabled=false}
 };
 const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 if(standalone)el('how').hidden=true;
 if(!registration||!('PushManager' in window)||!('Notification' in window)){
 status.textContent='Abre la app desde la pantalla de inicio. En iPhone necesitas iOS 16.4 o posterior.';return;
 }
 let sub,active=false;
 const call=action=>request('push',{action,subscription:sub});
 function display(on){
 active=on;btn.disabled=false;btn.textContent=on?'Desactivar avisos':'Activar avisos';
 status.textContent=on?'Avisos activos en este dispositivo.':'Avisos desactivados en este dispositivo.';
 }
 try{
 if(!await registration)throw Error('Recarga la página para instalar los avisos.');
 const manager=(await navigator.serviceWorker.ready).pushManager;
 sub=await manager.getSubscription();
 display(sub&& (await call('status')).active);
 btn.onclick=async()=>{
 btn.disabled=true;
 try{
 if(active){await call('off');display(false);await sub.unsubscribe();sub=null;return}
 if(await Notification.requestPermission()!=='granted')throw Error('Permite las notificaciones de Planes de Dos en los ajustes del dispositivo.');
 const {key}=await call('key');
 const applicationServerKey=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 if(sub&&String(new Uint8Array(sub.options.applicationServerKey))!==String(applicationServerKey)){await sub.unsubscribe();sub=null}
 sub=sub||await manager.subscribe({userVisibleOnly:true,applicationServerKey});
 await call('on');display(true);
 }catch(e){status.textContent=e.message}finally{btn.disabled=false}
 };

 }catch(e){status.textContent=e.message;started=false}
}
