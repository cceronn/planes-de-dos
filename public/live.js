// WebSocket messages invalidate state. Never replay a failed write automatically.
export function liveSync(refresh, signedIn) {
  const badge=document.createElement('div');
  badge.setAttribute('role','status');
  badge.style.cssText='position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);left:50%;transform:translateX(-50%);z-index:9999;background:#512b81;color:white;padding:8px 16px;border-radius:20px;text-align:center;font-size:14px;width:max-content;max-width:92vw;pointer-events:none';
  badge.hidden=true;
  document.body.append(badge);
  let socket, retry, delay=1000, pending=false, running=false, debounce, missed=false;
  function message(text){badge.hidden=!text;badge.textContent=text}
  function stop(){
    clearTimeout(retry);retry=null;
    const previous=socket;socket=null;
    previous?.close();
  }
  function reconnect(){
    if(!retry && signedIn() && !document.hidden && navigator.onLine){
      retry=setTimeout(()=>{retry=null;connect()},delay);
      delay=Math.min(delay*2,60000);
    }
  }
  function connect(){
    if(!navigator.onLine || document.hidden || !signedIn() || socket || retry)return;
    try{
      const ws=socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/live');
      ws.onopen=()=>{if(socket===ws){delay=1000;queue()}};
      ws.onmessage=e=>{if(socket===ws && e.data==='update')queue()};
      ws.onclose=()=>{if(socket===ws){socket=null;reconnect()}};
      ws.onerror=()=>ws.close();
    }catch{socket=null;reconnect()}
  }
  function queue(){
    pending=true;
    clearTimeout(debounce);
    debounce=setTimeout(load,120);
  }
  async function load(){
    if(running||document.hidden||!navigator.onLine||document.querySelector('dialog[open]'))return;
    pending=false;running=true;
    try{await refresh()}
    catch{missed=true;message('No se pudo actualizar. Reintentando…')}
    finally{running=false;if(pending)queue()}
  }
  function resume(){
    if(!navigator.onLine){
      stop();missed=true;message('Sin conexión · Los cambios necesitan internet');return;
    }
    if(document.hidden){stop();return}
    connect();
    if(signedIn()||missed)queue();
  }
  document.addEventListener('close',()=>{if(pending)queue()},true);
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('online',resume);
  window.addEventListener('offline',resume);
  window.addEventListener('pageshow',resume);
  window.addEventListener('pagehide',stop);
  let last=0;
  setInterval(()=>{
    if((signedIn()||missed)&&!document.hidden&&navigator.onLine &&
       (socket?.readyState!==1 || Date.now()-last>=60000))queue();
  },15000);
  if(!navigator.onLine)resume();
  return ()=>{
    last=Date.now();missed=false;message('');
    if(signedIn())connect();else stop();
  };
}
