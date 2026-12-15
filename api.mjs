import {afterMemory} from './special.mjs';
import {connect,invalidate} from './live.mjs';
import {roulette} from './roulette.mjs';
import {cards,change} from './surprises.mjs';
import {manage,notify} from './push.mjs';
import { saveMemory } from './memories.mjs';

const enc = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), n=>n.toString(16).padStart(2,'0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(24)));
async function hash(s){return hex(await crypto.subtle.digest('SHA-256',enc.encode(s)))}
async function password(p,salt){
 const key=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256));
}
function fail(status,message){throw Object.assign(new Error(message),{status})}
export async function api(req,env,ctx){
 const path=new URL(req.url).pathname.slice(5), now=Date.now();
 const sql=(q,...v)=>env.DB.prepare(q).bind(...v);
 let onChange;
 const reply=(data,cookie)=>{onChange?.();return Response.json(data,{headers:{'Cache-Control':'no-store',...(cookie?{'Set-Cookie':cookie}:{})}});
 };
 const post=req.method==='POST';
 if(!post && req.method!=='GET')fail(405,'Método inválido.');
 if(post && (req.headers.get('Origin')!==new URL(req.url).origin || !req.headers.get('Content-Type')?.startsWith('application/json')))fail(403,'Solicitud inválida.');
 let b={};if(post){const raw=await req.text();const limit=['complete','memory'].includes(path)?2160000:16000;if(raw.length>limit)fail(413,'La solicitud supera el tamaño permitido.');try{b=JSON.parse(raw)}catch{fail(400,'Datos inválidos.')}if(!b||typeof b!=='object')fail(400,'Datos inválidos.')}
 if(post && ['login','register','recover'].includes(path)){
  const name=String(b.name??'').trim().normalize('NFC'), p=String(b.password??'');
  if(!name || !p)fail(400,'Escribe tu usuario y contraseña.');
  const key=await hash((req.headers.get('CF-Connecting-IP')||'local')+':'+Math.floor(now/600000));
  const tries=await sql('INSERT INTO attempts VALUES(?,1) ON CONFLICT(key) DO UPDATE SET n=n+1 RETURNING n',key).first();
  if(tries.n>45)fail(429,'Espera diez minutos antes de intentar de nuevo.');
  const acct=await sql('SELECT * FROM accounts WHERE name=?',name).first();
  if(path==='recover'){
   if(p.trim().length<8||p.length>128)fail(400,'Usa entre 8 y 128 caracteres.');
   const codes=[env.ACTIVACION_1,env.ACTIVACION_2];
   if(!acct||!codes[acct.slot-1]||codes[0]===codes[1]||typeof b.code!=='string'||b.code.trim()!==codes[acct.slot-1])
    fail(403,'Revisa el usuario y su código privado de activación.');
   const salt=random(),digest=await password(p,salt);
   const [updated]=await env.DB.batch([
    sql('UPDATE accounts SET salt=?,digest=? WHERE name=? AND slot=? AND digest=?',salt,digest,name,acct.slot,acct.digest),
    sql('DELETE FROM sessions WHERE name=? AND EXISTS(SELECT 1 FROM accounts WHERE name=? AND digest=?)',name,name,digest)
   ]);
   if(!updated.meta.changes)fail(409,'La cuenta cambió. Inténtalo de nuevo.');
   return reply({ok:true});
  }
  if(path==='register'){
   const codes=[env.ACTIVACION_1,env.ACTIVACION_2];
   if(codes.some(code=>!code)||codes[0]===codes[1])fail(503,'Falta configurar los dos códigos privados.');
   const slot=codes.indexOf(b.code)+1;
   if(!slot)fail(403,'Código de activación inválido.');
   const salt=random(), digest=await password(p,salt);
   const created=await sql('INSERT OR IGNORE INTO accounts(name,salt,digest,room,slot) VALUES(?,?,?,?,?)',name,salt,digest,'pareja',slot).run();
   if(!created.meta.changes)fail(409,'El usuario ya existe o ese código ya fue usado.');
  }else if(!acct || await password(p,acct.salt)!==acct.digest)fail(401,'Revisa tu usuario y contraseña.');
  const token=random();await sql('INSERT INTO sessions VALUES(?,?,?)',await hash(token),name,now+2592000000).run();
  const response=reply({ok:true},'plan_session='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000');
  return response;
 }
 const token=await hash((req.headers.get('Cookie')||'').match(/(?:^|; )plan_session=([a-f0-9]+)/)?.[1]||'');
 const me=await sql('SELECT a.*,s.expires FROM sessions s JOIN accounts a ON a.name=s.name WHERE token=? AND expires>?',token,now).first();
 if(!me)fail(401,'Ingresa a tu cuenta.');
 const {room,name}=me;
 if(!post && path==='live')return connect(req,env,me,token);
 if(post && path!=='push')onChange=()=>ctx.waitUntil(invalidate(env,room,token,path==='logout').catch(()=>console.warn('Live unavailable')));
 if(path==='signals')return reply(await signals(env.DB,me,post?b:null,fail,ctx,new URL(req.url).origin));
 if(path==='roulette')return reply(await roulette(sql,me,post?b:null,fail,ctx,env.DB,new URL(req.url).origin));
 if(!post && path==='state'){
  const [members, plans, memories] = await env.DB.batch([
   sql('SELECT name FROM accounts WHERE room=?',room),
   sql('SELECT id,title,details,place,lat,lon,day,done,version,author,realized,completion_id,surprise,letter,destiny FROM plans WHERE room=? ORDER BY rowid DESC',room),
   sql(`SELECT m.rowid AS sequence,m.plan_id,m.author,m.felt,m.liked,m.disliked,m.improve,(m.photo IS NOT NULL) AS has_photo,m.revision,((m.photo IS NOT NULL)+(m.photo2 IS NOT NULL)+(m.photo3 IS NOT NULL)) AS photo_count
        FROM memories m JOIN plans p ON p.completion_id=m.completion_id WHERE p.room=? AND p.done=1 ORDER BY m.rowid ASC`,room)
  ]);
  const byPlan = new Map();
  for(const memory of memories.results){
   if(!byPlan.has(memory.plan_id))byPlan.set(memory.plan_id,[]);
   byPlan.get(memory.plan_id).push(memory);
  }
  return reply({name,homePlace:{name:'Casa de Carlos',lat:5.0314052,lon:-75.4756438},sessionExpires:me.expires,slot:me.slot,surprises:await cards(sql,me),clock:Date.now(),giftSeen:!!me.gift_seen,members:members.results.map(a=>a.name),
   plans:plans.results.map(plan=>({...plan,memories:byPlan.get(plan.id) || []}))});
 }
 if(!post && path==='memory-photo'){
  const params=new URL(req.url).searchParams;
  const photo=await sql(`SELECT CASE ? WHEN 0 THEN m.photo WHEN 1 THEN m.photo2 WHEN 2 THEN m.photo3 END AS photo FROM memories m JOIN plans p ON p.completion_id=m.completion_id
     WHERE p.room=? AND p.done=1 AND p.id=? AND m.author=?`,Number(params.get('slot')),room,params.get('plan'),params.get('author')).first();
  if(!photo?.photo)fail(404,'Foto no disponible.');
  return new Response(Uint8Array.from(atob(photo.photo),char=>char.charCodeAt(0)),{headers:{
   'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
  }});
 }
 if(!post)fail(405,'Método inválido.');
 if(path==='rename'){
  const {current,next}=b;
  const username=typeof next==='string'?next.trim().normalize('NFC'):'';
  if(typeof current!=='string'||!username||username.length>50||username===name||/[\x00-\x1f]/.test(username))
   fail(400,'Elige otro usuario de hasta 50 caracteres.');
  const tries=await sql('INSERT INTO attempts VALUES(?,1) ON CONFLICT(key) DO UPDATE SET n=n+1 RETURNING n','change:'+name+':'+Math.floor(now/600000)).first();
  if(tries.n>10)fail(429,'Espera diez minutos para volver a intentarlo.');
  if(await password(current,me.salt)!==me.digest)fail(400,'Contraseña actual incorrecta.');
  const updated=await sql('UPDATE accounts SET name=? WHERE name=? AND digest=? AND NOT EXISTS(SELECT 1 FROM accounts WHERE name=?)',username,name,me.digest,username).run();
  if(!updated.meta.changes)fail(409,'Ese usuario ya existe o la cuenta cambió.');
  return reply({ok:true});
 }
 if(path==='logout'){await sql('DELETE FROM sessions WHERE token=?',token).run();return reply({ok:true},'plan_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0')}
 if(path==='gift-seen'){
  await sql('UPDATE accounts SET gift_seen=1 WHERE name=?',name).run();
  return reply({ok:true});
 }

 if(path==='surprise')return reply(await change(env.DB,sql,me,b,new URL(req.url).origin,fail,ctx));
 if(path==='push')return reply(await manage(env.DB,token,b,new URL(req.url).origin,fail));
 const success=(id=b.id)=>{
  const event=path==='save'&&!b.id?'create':path;
  if(['create','complete','memory','save'].includes(event)){
   ctx.waitUntil(notify(env.DB,me,new URL(req.url).origin,event,id).catch(()=>console.warn('No se pudo notificar')));
  }
  return reply({ok:true});
 };
 if(path==='save'){
  const field=(k,max)=>{const v=String(b[k]??'').trim();if(v.length>max)fail(400,'Un campo supera el límite.');return v};
  const title=field('title',120), details=field('details',4500), place=field('place',200), day=field('day',10);
  let {lat=null,lon=null}=b;
  if(!title || (day&&!/^\d{4}-\d{2}-\d{2}$/.test(day)) || (lat!==null||lon!==null)&&(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180))fail(400,'Revisa el título, la fecha y las coordenadas.');
  const data=[title,details,place,lat,lon,day];
  if(!b.id){const id=random();await sql('INSERT INTO plans(id,room,title,details,place,lat,lon,day,author) VALUES(?,?,?,?,?,?,?,?,?)',id,room,...data,name).run();return success(id)}
  const unchanged=await sql('SELECT 1 FROM plans WHERE id=? AND room=? AND version=? AND title=? AND details=? AND place=? AND lat IS ? AND lon IS ? AND day=?',b.id,room,b.version,...data).first();
  if(unchanged)return reply({ok:true});
  const r=await sql('UPDATE plans SET title=?,details=?,place=?,lat=?,lon=?,day=?,version=version+1 WHERE id=? AND room=? AND version=?',...data,b.id,room,b.version).run();if(r.meta.changes)return success();
 }else if(path==='complete'||path==='memory'){
  const info={};
  if(await saveMemory(env.DB,room,name,b,path==='complete',fail,info)){
   ctx.waitUntil(afterMemory(env.DB,me,b.id,info));
   return success();
  }
 }else if(path==='delete'||path==='toggle'){
  const q=path==='delete'?'DELETE FROM plans':'UPDATE plans SET done=0,destiny=0,completion_id=NULL,version=version+1';
  if(path==='toggle'){
   const r=await sql(q+' WHERE id=? AND room=? AND version=? AND done=1',b.id,room,b.version).run();
   if(r.meta.changes)return success();
   fail(409,'El plan cambió. Cierra la ficha y vuelve a abrirla.');
  }
  const r=await sql(q+' WHERE id=? AND room=? AND version=?',b.id,room,b.version).run();if(r.meta.changes)return success();
 }else fail(404,'Ruta desconocida.');
 fail(409,'El plan cambió. Cierra la ficha y vuelve a abrirla.');
}

import {signals} from './signals.mjs';
