import {specials} from './special.mjs';
export { RoomLive } from './live.mjs';
import { api } from './api.mjs';
import {tick} from './surprises.mjs';
import {celebrate} from './together.mjs';
export default {
 async scheduled(event,env){await Promise.all([specials(env.DB,event.scheduledTime),tick(env.DB),celebrate(env.DB,event.scheduledTime)]);
  await env.DB.prepare("UPDATE roulette SET used='[]',winner=NULL,start=0,rev=rev+1 WHERE start>0 AND start<?").bind(Date.now()-1800000).run()},
 async fetch(request, env, ctx) {
  if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  try { return await api(request, env, ctx); }
  catch (error) { return Response.json({error: error.status ? error.message : 'No se pudo completar la operación.'}, {status: error.status || 500}); }
 }
};
