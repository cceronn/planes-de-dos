import { api } from './api.mjs';
import {tick} from './surprises.mjs';
export default {
 async scheduled(event,env){await tick(env.DB)},
 async fetch(request, env, ctx) {
  if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  try { return await api(request, env, ctx); }
  catch (error) { return Response.json({error: error.status ? error.message : 'No se pudo completar la operación.'}, {status: error.status || 500}); }
 }
};
