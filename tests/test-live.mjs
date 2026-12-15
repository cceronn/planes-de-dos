import test from 'node:test';
import assert from 'node:assert/strict';
import {RoomLive,invalidate,connect} from '../src/live.mjs';
test('Dos sesiones, invalidación, vencimiento y revocación sin transmitir datos',async()=>{
 const events=[];
 const sockets=['a','b','caducada'].map(token=>({
 deserializeAttachment:()=>({token,expires:token==='caducada'?0:Date.now()+60000}),
 send:value=>events.push([token,value]),close:code=>events.push([token,code])
 }));
 const channel=new RoomLive({getWebSockets:()=>sockets},{});
 const env={LIVE:{idFromName:r=>r,get:id=>({fetch:(url,options)=>{assert.equal(id,'pareja');return channel.fetch(new Request(url,options))}})}};
 await invalidate(env,'pareja','a',false);
 assert.deepEqual(events,[['a','update'],['b','update'],['caducada',1008]]);
 events.length=0;
 await invalidate(env,'pareja','b',true);
 assert.deepEqual(events,[['a','update'],['b',1008],['caducada',1008]]);
 assert.equal((await connect(new Request('https://example.org/api/live',{headers:{Origin:'https://otro.example'}}),env,{},'a')).status,403);
});
