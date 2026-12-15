import {setupPush} from './avisos.js?v=3';
import { editablePlace, mapLink, registeredName } from './lugares.js';
import { createPlanMap, setupLocationPicker, setupPhotos } from './cuaderno.js?v=2';

import { createAgenda, showDrivingDistance } from './citas.js';
import { memoryForm, memoryPhoto, memoryDetails, memoryImage } from './recuerdos.js?v=3';

const $=id=>document.getElementById(id), modal=$('modal');
const welcome = $('welcome');
welcome.addEventListener('cancel', event => event.preventDefault());
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state,completed=false,register=false, picker, plansMap, routeRequest;
import { install, chronological } from './libro.js?v=2';
install(()=>state,request);
const agenda = createAgenda(detail);
const photos = setupPhotos();
function error(e){(modal.open?$('modalError'):$('error')).textContent=e.message}
async function request(path,data){
 const r=await fetch('/api/'+path,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});
 const res=await r.json();if(!r.ok)throw Object.assign(new Error(res.error||'No se pudo completar.'),{status:r.status});return res;
}
function mode(){ $('forgot').hidden=true; $('authTitle').textContent=register?'Crear mi cuenta':'Iniciar sesión';$('enter').textContent=register?'Activar mi cuenta':'Entrar';$('switchAuth').textContent=register?'Ya tengo cuenta':'Activar mi cuenta';$('pass').autocomplete=register?'new-password':'current-password';$('codeLabel').hidden=!register;$('code').required=register;}
mode();$('switchAuth').onclick=()=>{register=!register;mode()};
$('authForm').onsubmit=async e=>{e.preventDefault();$('enter').disabled=true;try{await request(register?'register':'login',{name:$('username').value,password:$('pass').value,code:$('code').value});$('pass').value='';$('code').value='';register=false;mode();await refresh()}catch(e){if(!register&&e.status===401)$('forgot').hidden=false;error(e)}finally{$('enter').disabled=false}};
async function refresh(){try{state=await request('state');$('auth').hidden=true;$('board').hidden=false;$('exit').hidden=false;$('error').textContent='';photos.sync();render();showWelcome();setupPush(request);
 const url=new URL(location.href),id=url.searchParams.get('cita');
 if(id&&!welcome.open&&!modal.open&&state.giftSeen){
 url.searchParams.delete('cita');history.replaceState(null,'',url);
 const plan=state.plans.find(p=>p.id===id);if(plan)detail(plan);
 }
 }catch(e){if(e.status===401){state=null;welcome.close();$('auth').hidden=false;$('board').hidden=true;$('exit').hidden=true;photos.sync()}else throw e}}
function showWelcome() {
 if (welcome.open || modal.open) return;
 const pendingMemory = state.plans.find(plan => plan.done && plan.completion_id &&
  !plan.memories.some(memory => memory.author === state.name));
 if (!state.giftSeen) {
  welcome.innerHTML = `
   <img class="gift-photo" src="/fotos/01.jpeg" alt="Una foto de nosotros">
   <h2 id="welcomeTitle">Para ti ♡</h2>
   <p>Amor, te dije que lo iba a hacer. Me demoré, pero lo hice. Quiero que tengamos nuestro rinconcito para guardar las cosas que queremos hacer juntos, sin tener que anotarlas a mano. Te quiero mucho.</p>
   <form><fieldset><legend>¿Me quieres?</legend><div class="actions">
    <button>Sí</button><button class="alt">Sí</button>
   </div></fieldset><p role="alert" data-error></p></form>`;
  bindMemoryForm(welcome, 'gift-seen');
 } else if (pendingMemory) {
  welcome.innerHTML = `
   <h2 id="welcomeTitle">Cuéntame cómo te sentiste</h2>
   <p>Ya hicimos <strong>${esc(pendingMemory.title)}</strong>. Guarda tu recuerdo de ese día.</p>
   ${memoryForm(false)}`;
  bindMemoryForm(welcome, 'memory', pendingMemory);
 } else {
  return;
 }
 welcome.showModal();
}
function bindMemoryForm(dialog, path, plan) {
 const form = dialog.querySelector('form');
 if(path==='complete'){
  const today=new Date(Date.now()-18000000).toISOString().slice(0,10);
  form.insertAdjacentHTML('afterbegin','<label>Fecha de realización<input required type="date" name="realized" max="'+today+'"></label>');
 }
 const errorMessage = form.querySelector('[data-error]');
 form.onsubmit = async event => {
  event.preventDefault();
  const buttons = [...form.querySelectorAll('button')];
  buttons.forEach(button => button.disabled = true);
  errorMessage.textContent = '';
  try {
   const data = Object.fromEntries(new FormData(form));
   if (data.photo?.size) errorMessage.textContent = 'Preparando la foto…';
   const payload = plan ? {...data, id:plan.id, version:plan.version,
    photo:await memoryPhoto(data.photo)} : {};
   errorMessage.textContent = '';
   await request(path, payload);
   if (path === 'complete') completed = true;
   await refresh();
   dialog.close();
   if (state) showWelcome();
  } catch (e) {
   if (dialog.open) {
    if (e.status === 409 && dialog === welcome && plan) {
    try {
     await refresh();
     const current = state?.plans.find(item => item.id === plan.id);
     if (!current?.done || current.completion_id !== plan.completion_id ||
         current.memories.some(memory => memory.author === state.name)) {
      dialog.close();
      if (state) showWelcome();
     } else {
      plan = current;
      errorMessage.textContent = 'El plan se actualizó. Puedes guardar tu respuesta otra vez.';
     }
    } catch (refreshError) {
     errorMessage.textContent = refreshError.message;
    }
   } else {
    errorMessage.textContent = e.message;
   }
   } else {
    error(e);
   }
  } finally {
   buttons.forEach(button => button.disabled = false);
  }
 };
}
function albumCover(plan) {
 const cover = completed && plan.memories.find(memory => memory.has_photo);
 return cover ? memoryImage(plan, cover) : '';
}
function render(){
 plansMap ??= createPlanMap(detail);
 plansMap.update(state.plans);
 agenda.update(state.plans);
 const items=state.plans.filter(p=>!!p.done===completed);if(completed)items.sort(chronological);$('members').textContent=state.members.join(' · ');
 for(const [id,flag,label] of [['pending',false,'Pendientes'],['done',true,'Realizados']]){const el=$(id);el.textContent=label+' ('+state.plans.filter(p=>!!p.done===flag).length+')';el.setAttribute('aria-pressed',completed===flag);el.onclick=()=>{completed=flag;render()}}
 $('list').innerHTML=items.length?items.map(p=>'<button class="card" data-plan="'+esc(p.id)+'"><h3>'+esc(p.title)+'</h3>'+albumCover(p)+'<p>'+esc(p.details.slice(0,85)||(p.place||Number.isFinite(p.lat)?'Ver ubicación':'Lugar por definir'))+'</p></button>').join(''):'<div class="empty"><h3>'+(completed?'Aquí quedarán sus recuerdos':'¿Qué les gustaría hacer juntos?')+'</h3><p>'+(completed?'Marquen un plan como realizado para verlo aquí.':'Guarden su primera idea, incluso si todavía no tiene fecha.')+'</p></div>'}
$('list').onclick=e=>{const id=e.target.closest('[data-plan]')?.dataset.plan;if(id)detail(state.plans.find(p=>p.id===id))};
$('exit').onclick=async()=>{try{await request('logout',{});location.reload()}catch(e){error(e)}};


function show(title,body){routeRequest?.abort();picker?.destroy();picker=null;$('modalTitle').textContent=title;$('content').innerHTML=body;$('modalError').textContent='';if(!modal.open)modal.showModal()}
$('close').onclick=()=>modal.close();
modal.addEventListener('close',()=>{if(!modal.open){routeRequest?.abort();picker?.destroy();picker=null;if(state)showWelcome()}});
function detail(plan) {
 const pinned = Number.isFinite(plan.lat) && Number.isFinite(plan.lon);
 show(plan.title, `
  <dl class="plan-facts">
   <div><dt>Estado</dt><dd>${plan.done ? 'Realizado' : 'Pendiente'}</dd></div>
   <div><dt>Creado por</dt><dd>${esc(plan.author)}</dd></div>
  </dl>
  ${plan.details?.trim() ? '<section class="detail-notes"><h3>Notas</h3><p class="details">' + esc(plan.details) + '</p></section>' : ''}
  <section class="detail-location">
   <h3>Ubicación</h3>
   <p>${esc(editablePlace(plan.place) || (pinned ? 'Punto marcado en el mapa' : 'Lugar por definir'))}</p>
   ${registeredName(plan.place) ? '<small class="place-credit">Nombre de OpenStreetMap</small>' : ''}
   <div class="actions" id="geo">
    <button type="button" class="alt" id="viewPin" ${pinned ? '' : 'disabled'}>Ver pin en el cuaderno</button>
   </div>
   <p class="route-distance" id="distance" role="status"></p>
  </section>
  ${plan.done ? memoryDetails(plan, esc) : ''}
  <div class="actions">
   <button id="toggle">${plan.done ? 'Volver a pendientes' : 'Marcar como realizado'}</button>
   <button class="alt" id="edit">Editar</button>
   <button class="link" id="del">Eliminar</button>
  </div>`);
 if (pinned) {
  $('viewPin').onclick = () => {
   modal.close();
   plansMap.focus(plan);
  };
 }
 const url = mapLink(plan);
 if (url) {
  const mapsLink = document.createElement('a');
  mapsLink.href = url;
  mapsLink.target = '_blank';
  mapsLink.rel = 'noopener noreferrer';
  mapsLink.textContent = 'Abrir mapa';
  $('geo').append(mapsLink);
 }
 routeRequest = new AbortController();
 showDrivingDistance(plan, $('distance'), routeRequest.signal);
 $('edit').onclick = () => editor(plan);
 $('toggle').onclick = () => {
  if (plan.done) return action('toggle', {id:plan.id,version:plan.version});
  show('Guardar nuestro recuerdo', '<p>' + esc(plan.title) + '</p>' + memoryForm(true));
  bindMemoryForm(modal, 'complete', plan);
 };
 $('del').onclick = () => {
  if (confirm('¿Eliminar «' + plan.title + '» del cuaderno de ambos?')) action('delete', plan);
 };
}
async function action(path,data){const controls=Array.from($('content').querySelectorAll('button'));controls.forEach(b=>b.disabled=true);try{await request(path,data);await refresh();modal.close()}catch(e){error(e);refresh().catch(error)}finally{controls.forEach(b=>b.disabled=false)}}
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/peliculas?|cinemas?|cartelera/g,'cine').replace(/viajar|pasear|visitar/g,'viaje').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!['para','con','una','los','las','del','ver','juntos'].includes(w));
let model;const vectors=new Map();
async function vector(s){
 if(!model)model=import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js').then(async m=>{m.env.allowLocalModels=false;return m.pipeline('feature-extraction','Xenova/paraphrase-multilingual-MiniLM-L12-v2',{dtype:'q8',device:'wasm'})});
 if(!vectors.has(s)){const v=await (await model)(s,{pooling:'mean',normalize:true});vectors.set(s,v.data)}return vectors.get(s);
}
function editor(p={},initial={}){const v={...p,...initial};show(p.id?'Editar plan':'Nuevo plan','<form id="planForm"><label>¿Qué quieren hacer?<input required maxlength="120" id="title" placeholder="Ver una película juntos" value="'+esc(v.title)+'"></label><div id="similar"></div><label>Notas<textarea maxlength="3000" id="notes">'+esc(v.details)+'</textarea></label><fieldset class="location-picker"><legend>Lugar</legend><label class="sr-only" for="place">Nombre o dirección</label><input maxlength="200" id="place" value="'+esc(editablePlace(v.place))+'" placeholder="Nombre o dirección y ciudad"><div class="actions location-actions"><button type="button" class="alt" id="lookup">Buscar en el mapa</button><button type="button" class="alt" id="clearPin" hidden>Quitar pin</button></div><p id="results" role="status"></p><div id="matches"></div><small class="place-credit">Búsqueda de lugares en <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></small><div id="pickerMap" class="romantic-map" role="region" aria-label="Mapa para elegir la ubicación"></div><p class="quiet" id="pinHelp">Toca el mapa o arrastra el corazón para ajustar el punto.</p><details><summary>Ingresar coordenadas</summary><div class="split"><label>Latitud<input type="number" step="any" min="-90" max="90" id="lat" value="'+esc(v.lat)+'"></label><label>Longitud<input type="number" step="any" min="-180" max="180" id="lon" value="'+esc(v.lon)+'"></label></div></details></fieldset><button>Guardar plan</button></form>');
 const draft=()=>({title:$('title').value,details:$('notes').value,place:picker?.savedValue() ?? $('place').value,lat:$('lat').value===''?null:Number($('lat').value),lon:$('lon').value===''?null:Number($('lon').value),day:p.day || ''});
 const candidates=state.plans.filter(x=>!x.done&&x.id!==p.id), panel=$('similar');let seq=0;
 function suggest(x){panel.innerHTML='<div class="notice"><p>¿Es la misma salida que <b>'+esc(x.title)+'</b>? Si son dos planes distintos, puedes añadir la película, la fecha o el lugar.</p><button type="button" class="alt" id="inspect">Ver plan</button> <button type="button" class="alt" id="merge">Combinar</button> <button type="button" class="link" id="separate">Mantener separados</button><p hidden class="details" id="peek"></p></div>';
 $('inspect').onclick=()=>{$('peek').hidden=false;$('peek').textContent=[x.details].filter(Boolean).join('\n')||'Sin detalles adicionales.'};$('separate').onclick=()=>{seq++;panel.innerHTML=''};$('merge').onclick=()=>{const d=draft();editor(x,{title:x.title,details:[x.details,d.title!==x.title?d.title:'',d.details].filter(Boolean).join('\n'),place:x.place||d.place,lat:x.lat??d.lat,lon:x.lon??d.lon})}}
 async function compare(){const i=++seq,s=$('title').value.trim();panel.innerHTML='';if(p.id||s.length<3||!candidates.length)return;const words=norm(s),match=candidates.find(x=>{const a=norm(x.title);return a.length&&words.length&&words.filter(w=>a.includes(w)).length/Math.min(words.length,a.length)>=0.65});if(match){suggest(match);return}
 panel.innerHTML='<button type="button" class="link" id="ai">Buscar planes parecidos con IA</button>';$('ai').onclick=async()=>{panel.textContent='Cargando el modelo de IA en este dispositivo…';try{const a=await vector(s);let best,score=.66;for(const x of candidates){if(i!==seq||!panel.isConnected)return;const b=await vector(x.title);const val=a.reduce((n,t,j)=>n+t*b[j],0);if(val>score){score=val;best=x}}if(i===seq&&panel.isConnected){if(best)suggest(best);else panel.textContent='No se encontraron planes similares.'}}catch{if(i===seq)panel.textContent='La IA no está disponible. Puedes guardar el plan.'}}}
 $('title').oninput=compare;
 picker=setupLocationPicker(v.place);
 $('planForm').onsubmit=e=>{e.preventDefault();if(picker?.isSearching()){error(Error('Espera a que termine la búsqueda del lugar.'));return}const d=draft();if((d.lat===null)!==(d.lon===null)){error(Error('Ingresa ambas coordenadas.'));return}action('save',{...d,id:p.id,version:p.version})};}
$('add').onclick=()=>editor();refresh().catch(error);setInterval(()=>{if(state&&!modal.open&&!welcome.open&&!document.hidden)refresh().catch(error)},15000);
