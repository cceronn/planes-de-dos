import { api } from './api.mjs';
export default {
 async fetch(request, env) {
  if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  try { return await api(request, env); }
  catch (error) { return Response.json({error: error.status ? error.message : 'No se pudo completar la operación.'}, {status: error.status || 500}); }
 }
};
