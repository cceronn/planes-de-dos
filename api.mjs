const enc = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), n=>n.toString(16).padStart(2,'0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(24)));
async function hash(s){return hex(await crypto.subtle.digest('SHA-256',enc.encode(s)))}
async function password(p,salt){
 const key=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256));
}
function fail(status,message){throw Object.assign(new Error(message),{status})}
export async function api(req,env){
 const path=new URL(req.url).pathname.slice(5), now=Date.now();
 const sql=(q,...v)=>env.DB.prepare(q).bind(...v);
 const reply=(data,cookie)=>Response.json(data,{headers:{'Cache-Control':'no-store',...(cookie?{'Set-Cookie':cookie}:{})}});
 const post=req.method==='POST';
 if(!post && req.method!=='GET')fail(405,'Método inválido.');
 if(post && (req.headers.get('Origin')!==new URL(req.url).origin || !req.headers.get('Content-Type')?.startsWith('application/json')))fail(403,'Solicitud inválida.');
 let b={};if(post){const raw=await req.text();if(raw.length>16000)fail(413,'Texto demasiado largo.');try{b=JSON.parse(raw)}catch{fail(400,'Datos inválidos.')}if(!b||typeof b!=='object')fail(400,'Datos inválidos.')}
 if(post && ['login','register'].includes(path)){
  const name=String(b.name??'').trim().normalize('NFC'), p=String(b.password??'');
  if(!name || !p)fail(400,'Escribe tu usuario y contraseña.');
  const key=await hash((req.headers.get('CF-Connecting-IP')||'local')+':'+Math.floor(now/600000));
  const tries=await sql('INSERT INTO attempts VALUES(?,1) ON CONFLICT(key) DO UPDATE SET n=n+1 RETURNING n',key).first();
  if(tries.n>45)fail(429,'Espera diez minutos antes de intentar de nuevo.');
  const acct=await sql('SELECT * FROM accounts WHERE name=?',name).first();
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
  return reply({ok:true},'plan_session='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000');
 }
 const token=await hash((req.headers.get('Cookie')||'').match(/(?:^|; )plan_session=([a-f0-9]+)/)?.[1]||'');
 const me=await sql('SELECT a.* FROM sessions s JOIN accounts a ON a.name=s.name WHERE token=? AND expires>?',token,now).first();
 if(!me)fail(401,'Ingresa a tu cuenta.');
 const {room,name}=me;
 if(!post && path==='state')return reply({name,members:(await sql('SELECT name FROM accounts WHERE room=?',room).all()).results.map(a=>a.name),plans:(await sql('SELECT id,title,details,place,lat,lon,day,done,version,author FROM plans WHERE room=? ORDER BY rowid DESC',room).all()).results});
 if(!post)fail(405,'Método inválido.');
 if(path==='logout'){await sql('DELETE FROM sessions WHERE token=?',token).run();return reply({ok:true},'plan_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0')}

 if(path==='save'){
  const field=(k,max)=>{const v=String(b[k]??'').trim();if(v.length>max)fail(400,'Un campo supera el límite.');return v};
  const title=field('title',120), details=field('details',3000), place=field('place',200), day=field('day',10);
  let {lat=null,lon=null}=b;
  if(!title || (day&&!/^\d{4}-\d{2}-\d{2}$/.test(day)) || (lat!==null||lon!==null)&&(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180))fail(400,'Revisa el título, la fecha y las coordenadas.');
  const data=[title,details,place,lat,lon,day];
  if(!b.id){await sql('INSERT INTO plans(id,room,title,details,place,lat,lon,day,author) VALUES(?,?,?,?,?,?,?,?,?)',random(),room,...data,name).run();return reply({ok:true})}
  const r=await sql('UPDATE plans SET title=?,details=?,place=?,lat=?,lon=?,day=?,version=version+1 WHERE id=? AND room=? AND version=?',...data,b.id,room,b.version).run();if(r.meta.changes)return reply({ok:true});
 }else if(path==='delete'||path==='toggle'){
  const q=path==='delete'?'DELETE FROM plans':'UPDATE plans SET done=1-done,version=version+1';
  const r=await sql(q+' WHERE id=? AND room=? AND version=?',b.id,room,b.version).run();if(r.meta.changes)return reply({ok:true});
 }else fail(404,'Ruta desconocida.');
 fail(409,'El plan cambió. Cierra la ficha y vuelve a abrirla.');
}
