import {notify} from './push.mjs';
import {options} from './public/gestures.js';
export async function signals(db,me,b,fail,ctx,origin){
 const last=me.slot===1?'last1':'last2', now=Date.now();
 const query=(q,...args)=>db.prepare(q).bind(...args);
 const summary=row=>({total:row?.total||0,counts:JSON.parse(row?.counts||'{}'),wait:Math.max(0,(row?.[last]||0)+30000-Date.now())});
 if(!b)return summary(await query('SELECT * FROM signal_counts WHERE room=?',me.room).first());
 const i=b.index;
 if(!Number.isInteger(i)||!options[i])fail(400,'Señal inválida.');
 const partner=await query('SELECT slot FROM accounts WHERE room=? AND slot<>?',me.room,me.slot).first();
 if(!partner)fail(409,'Tu pareja aún no ha activado su cuenta.');
 const path='$.s'+i;
 const row=await query(`INSERT INTO signal_counts(room,total,counts,${last}) VALUES(?,1,json_set('{}',?,1),?)
 ON CONFLICT(room) DO UPDATE SET total=total+1, counts=json_set(counts,?,coalesce(json_extract(counts,?),0)+1),
 ${last}=? WHERE ${last}<=? RETURNING *`,me.room,path,now,path,path,now,now-30000).first();
 if(!row)fail(429,'Espera 30 segundos entre señales.');
 const [, ,verb,body]=options[i];
 const send=(who,event,data)=>notify(db,who,origin,event,data).catch(()=>({accepted:0}));
 if(row.total%100===0){
  const data={title:'💜 Señales de amor',body:'¡Ya se han enviado '+row.total+' señales de amor!',key:'total'};
  ctx.waitUntil(Promise.all([send(me,'milestone',data),send({...me,slot:partner.slot},'milestone',data)]));
 }
 const result=await send(me,'signal',{title:'💜 '+me.name+' '+verb,body,key:i+'-'+now+'-'+partner.slot});
 const issue=result.accepted ? null : result.devices===0 ? 'unregistered'
   : result.errors?.some(code=>code===404||code===410) ? 'expired'
   : result.errors?.some(code=>code===401||code===403) ? 'credentials' : 'rejected';
 return {...summary(row),accepted:!!result.accepted,issue};
}
