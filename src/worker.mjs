import { maintain } from './maintenance.mjs';
import { specials } from './special.mjs';
import { api } from './api.mjs';
import { tick } from './surprises.mjs';
import { celebrate } from './together.mjs';
export { RoomLive } from './live.mjs';
export default {
  async scheduled(event, env) {
    await Promise.all([maintain(env.DB, event.scheduledTime), specials(env.DB, event.scheduledTime), tick(env.DB), celebrate(env.DB, event.scheduledTime)]);
  },
  async fetch(request, env, ctx) {
    if (!new URL(request.url).pathname.startsWith('/api/'))
      return env.ASSETS.fetch(request);
    try {
      return await api(request, env, ctx);
    }
    catch (error) {
      const id = crypto.randomUUID();
      if (!error.status)
        console.error("Worker", id, error.name);
      return Response.json({ error: error.status ? error.message : 'No se pudo completar la operación.' }, { status: error.status || 500, headers: { 'Cache-Control': 'no-store', 'X-Request-ID': id } });
    }
  }
};
