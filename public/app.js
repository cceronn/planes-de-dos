import { createPlanMap, setupLocationPicker, setupPhotos } from './cuaderno.js';

const $=id=>document.getElementById(id), modal=$('modal');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state,completed=false,register=false, picker, plansMap;
const photos = setupPhotos();
function error(e){(modal.open?$('modalError'):$('error')).textContent=e.message}
async function request(path,data){
 const r=await fetch('/api/'+path,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});
 const res=await r.json();if(!r.ok)throw Object.assign(new Error(res.error||'No se pudo completar.'),{status:r.status});return res;
}
function mode(){ $('authTitle').textContent=register?'Crear mi cuenta':'Iniciar sesión';$('enter').textContent=register?'Activar mi cuenta':'Entrar';$('switchAuth').textContent=register?'Ya tengo cuenta':'Activar mi cuenta';$('pass').autocomplete=register?'new-password':'current-password';$('codeLabel').hidden=!register;$('code').required=register;}
mode();$('switchAuth').onclick=()=>{register=!register;mode()};
$('authForm').onsubmit=async e=>{e.preventDefault();$('enter').disabled=true;try{await request(register?'register':'login',{name:$('username').value,password:$('pass').value,code:$('code').value});$('pass').value='';$('code').value='';register=false;mode();await refresh()}catch(e){error(e)}finally{$('enter').disabled=false}};
async function refresh(){try{state=await request('state');$('auth').hidden=true;$('board').hidden=false;$('exit').hidden=false;$('error').textContent='';photos.sync();render()}catch(e){if(e.status===401){state=null;$('auth').hidden=false;$('board').hidden=true;$('exit').hidden=true;photos.sync()}else throw e}}
function render(){
 plansMap ??= createPlanMap(detail);
 plansMap.update(state.plans);
 const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Bogota'}).format(new Date());
 const next = state.plans.filter(plan => !plan.done && plan.day >= today && Number.isFinite(Date.parse(plan.day)))
   .sort((left, right) => left.day.localeCompare(right.day))[0];
 $('nextDate').textContent = next
   ? new Intl.DateTimeFormat('es-CO', {dateStyle:'long', timeZone:'UTC'}).format(new Date(next.day + 'T00:00:00Z')) + ' · ' + next.title
   : 'Cuando le pongan fecha a un plan, aquí aparecerá su próxima salida.';
 $('nextOpen').hidden = !next;
 $('nextOpen').onclick = next ? () => detail(next) : null;
 const items=state.plans.filter(p=>!!p.done===completed);$('members').textContent=state.members.join(' · ');
 for(const [id,flag,label] of [['pending',false,'Pendientes'],['done',true,'Realizados']]){const el=$(id);el.textContent=label+' ('+state.plans.filter(p=>!!p.done===flag).length+')';el.setAttribute('aria-pressed',completed===flag);el.onclick=()=>{completed=flag;render()}}
 $('list').innerHTML=items.length?items.map(p=>'<button class="card" data-plan="'+esc(p.id)+'"><small>'+esc(p.day||'Sin fecha')+'</small><h3>'+esc(p.title)+'</h3><p>'+esc(p.place||p.details.slice(0,85)||'Lugar por definir')+'</p></button>').join(''):'<div class="empty"><h3>'+(completed?'Aquí quedarán sus recuerdos':'¿Qué les gustaría hacer juntos?')+'</h3><p>'+(completed?'Marquen un plan como realizado para verlo aquí.':'Guarden su primera idea, incluso si todavía no tiene fecha.')+'</p></div>'}
$('list').onclick=e=>{const id=e.target.closest('[data-plan]')?.dataset.plan;if(id)detail(state.plans.find(p=>p.id===id))};
$('exit').onclick=async()=>{try{await request('logout',{});location.reload()}catch(e){error(e)}};


function show(title,body){picker?.destroy();picker=null;$('modalTitle').textContent=title;$('content').innerHTML=body;$('modalError').textContent='';if(!modal.open)modal.showModal()}
$('close').onclick=()=>modal.close();
modal.addEventListener('close',()=>{if(!modal.open){picker?.destroy();picker=null}});
function detail(p){show(p.title,'<p class="muted">'+esc(p.day||'Sin fecha')+' · '+(p.done?'Realizado':'Pendiente')+' · '+esc(p.author)+'</p><p class="details">'+esc(p.details||'Sin notas todavía.')+'</p><p>'+esc(p.place||'Lugar por definir')+'</p><div class="actions" id="geo"></div><p id="distance"></p><div class="actions"><button id="toggle">'+(p.done?'Volver a pendientes':'Marcar realizado')+'</button><button class="alt" id="edit">Editar</button><button class="link" id="del">Eliminar</button></div>');
 if(!p.done && Number.isFinite(p.lat) && Number.isFinite(p.lon)){
  const button=document.createElement('button');
  button.className='alt';
  button.textContent='Ver pin en el cuaderno';
  button.onclick=()=>{modal.close();plansMap.focus(p.id)};
  $('geo').append(button);
 }
 if(p.place||p.lat!==null){const a=document.createElement('a');a.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.lat===null?p.place:p.lat+','+p.lon);a.target='_blank';a.rel='noopener';a.textContent='Abrir mapa';$('geo').append(a)}
 if(p.lat!==null){const b=document.createElement('button');b.className='alt';b.textContent='Distancia desde mí';$('geo').append(b);b.onclick=()=>{const out=$('distance');out.textContent='Buscando tu ubicación…';if(!navigator.geolocation){out.textContent='Este navegador no ofrece ubicación.';return}navigator.geolocation.getCurrentPosition(({coords:c})=>{const rad=Math.PI/180,h=Math.sin((p.lat-c.latitude)*rad/2)**2+Math.cos(c.latitude*rad)*Math.cos(p.lat*rad)*Math.sin((p.lon-c.longitude)*rad/2)**2;out.textContent=(12742*Math.asin(Math.min(1,Math.sqrt(h)))).toLocaleString('es-CO',{maximumFractionDigits:1})+' km en línea recta.'},()=>out.textContent='Revisa el permiso de ubicación del navegador e inténtalo de nuevo.',{timeout:12000})}}
 $('edit').onclick=()=>editor(p);$('toggle').onclick=()=>action('toggle',p);$('del').onclick=()=>{if(confirm('¿Eliminar «'+p.title+'» del cuaderno de ambos?'))action('delete',p)}}
async function action(path,data){const controls=Array.from($('content').querySelectorAll('button'));controls.forEach(b=>b.disabled=true);try{await request(path,data);await refresh();modal.close()}catch(e){error(e);refresh().catch(error)}finally{controls.forEach(b=>b.disabled=false)}}
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/peliculas?|cinemas?|cartelera/g,'cine').replace(/viajar|pasear|visitar/g,'viaje').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!['para','con','una','los','las','del','ver','juntos'].includes(w));
let model;const vectors=new Map();
async function vector(s){
 if(!model)model=import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js').then(async m=>{m.env.allowLocalModels=false;return m.pipeline('feature-extraction','Xenova/paraphrase-multilingual-MiniLM-L12-v2',{dtype:'q8',device:'wasm'})});
 if(!vectors.has(s)){const v=await (await model)(s,{pooling:'mean',normalize:true});vectors.set(s,v.data)}return vectors.get(s);
}
function editor(p={},initial={}){const v={...p,...initial};show(p.id?'Editar plan':'Nuevo plan','<form id="planForm"><label>¿Qué quieren hacer?<input required maxlength="120" id="title" placeholder="Ver una película juntos" value="'+esc(v.title)+'"></label><div id="similar"></div><label>Notas<textarea maxlength="3000" id="notes">'+esc(v.details)+'</textarea></label><fieldset class="location-picker"><legend>Lugar</legend><label class="sr-only" for="place">Nombre o dirección</label><input maxlength="200" id="place" value="'+esc(v.place)+'" placeholder="Nombre o dirección y ciudad"><div class="actions location-actions"><button type="button" class="alt" id="lookup">Buscar en el mapa</button><button type="button" class="alt" id="clearPin" hidden>Quitar pin</button></div><p id="results" role="status"></p><div id="matches"></div><div id="pickerMap" class="romantic-map" role="region" aria-label="Mapa para elegir la ubicación"></div><p class="quiet" id="pinHelp">Toca el mapa o arrastra el corazón para ajustar el punto.</p><details><summary>Ingresar coordenadas</summary><div class="split"><label>Latitud<input type="number" step="any" min="-90" max="90" id="lat" value="'+esc(v.lat)+'"></label><label>Longitud<input type="number" step="any" min="-180" max="180" id="lon" value="'+esc(v.lon)+'"></label></div></details></fieldset><label>Fecha opcional<input type="date" id="day" value="'+esc(v.day)+'"></label><button>Guardar plan</button></form>');
 const draft=()=>({title:$('title').value,details:$('notes').value,place:$('place').value,lat:$('lat').value===''?null:Number($('lat').value),lon:$('lon').value===''?null:Number($('lon').value),day:$('day').value});
 const candidates=state.plans.filter(x=>!x.done&&x.id!==p.id), panel=$('similar');let seq=0;
 function suggest(x){panel.innerHTML='<div class="notice"><p>¿Es la misma salida que <b>'+esc(x.title)+'</b>? Si son dos planes distintos, puedes añadir la película, la fecha o el lugar.</p><button type="button" class="alt" id="inspect">Ver plan</button> <button type="button" class="alt" id="merge">Combinar</button> <button type="button" class="link" id="separate">Mantener separados</button><p hidden class="details" id="peek"></p></div>';
 $('inspect').onclick=()=>{$('peek').hidden=false;$('peek').textContent=[x.day,x.place,x.details].filter(Boolean).join('\n')||'Sin detalles adicionales.'};$('separate').onclick=()=>{seq++;panel.innerHTML=''};$('merge').onclick=()=>{const d=draft();editor(x,{title:x.title,details:[x.details,d.title!==x.title?d.title:'',d.details,d.place&&x.place&&d.place!==x.place?d.place:'',d.day&&x.day&&d.day!==x.day?d.day:''].filter(Boolean).join('\n'),place:x.place||d.place,lat:x.lat??d.lat,lon:x.lon??d.lon,day:x.day||d.day})}}
 async function compare(){const i=++seq,s=$('title').value.trim();panel.innerHTML='';if(p.id||s.length<3||!candidates.length)return;const words=norm(s),match=candidates.find(x=>{const a=norm(x.title);return a.length&&words.length&&words.filter(w=>a.includes(w)).length/Math.min(words.length,a.length)>=0.65});if(match){suggest(match);return}
 panel.innerHTML='<button type="button" class="link" id="ai">Buscar planes parecidos con IA</button>';$('ai').onclick=async()=>{panel.textContent='Cargando el modelo de IA en este dispositivo…';try{const a=await vector(s);let best,score=.66;for(const x of candidates){if(i!==seq||!panel.isConnected)return;const b=await vector(x.title);const val=a.reduce((n,t,j)=>n+t*b[j],0);if(val>score){score=val;best=x}}if(i===seq&&panel.isConnected){if(best)suggest(best);else panel.textContent='No se encontraron planes similares.'}}catch{if(i===seq)panel.textContent='La IA no está disponible. Puedes guardar el plan.'}}}
 $('title').oninput=compare;
 picker=setupLocationPicker();
 $('planForm').onsubmit=e=>{e.preventDefault();if(picker?.isSearching()){error(Error('Espera a que termine la búsqueda del lugar.'));return}const d=draft();if((d.lat===null)!==(d.lon===null)){error(Error('Ingresa ambas coordenadas.'));return}action('save',{...d,id:p.id,version:p.version})};}
$('add').onclick=()=>editor();refresh().catch(error);setInterval(()=>{if(state&&!modal.open&&!document.hidden)refresh().catch(error)},15000);
