// Only invalidation events travel here. State is always read through the signed-in API.
export class RoomLive {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
  async fetch(request) {
    if (request.method === 'POST') {
      const source = request.headers.get('X-Source');
      for (const socket of this.ctx.getWebSockets()) {
        try {
          const session = socket.deserializeAttachment();
          if (session.token === source && request.headers.has('X-Revoke'))
            socket.close(1008, 'Session ended');
          else if (session.expires <= Date.now())
            socket.close(1008, 'Expired');
          else
            socket.send('update');
        }
        catch {
          socket.close(1011);
        }
      }
      return new Response(null, { status: 204 });
    }
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response(null, { status: 426 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ token: request.headers.get('X-Source'), expires: Number(request.headers.get('X-Expiry')) });
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  webSocketMessage(socket) {
    socket.close(1008, 'Read only');
  }
  webSocketClose(socket, code) {
    socket.close(code === 1000 ? 1000 : 1001);
  }
  webSocketError(socket) {
    socket.close(1011);
  }
}
export function connect(req, env, me, token) {
  if (req.headers.get('Origin') !== new URL(req.url).origin)
    return new Response(null, { status: 403 });
  if (!env.LIVE)
    return new Response(null, { status: 503 });
  const room = env.LIVE.get(env.LIVE.idFromName(me.room));
  return room.fetch('https://room/connect', { headers: {
      Upgrade: req.headers.get('Upgrade') || '',
      'X-Source': token,
      'X-Expiry': String(me.expires)
    } });
}
export async function invalidate(env, room, token, revoke) {
  if (!env.LIVE)
    return;
  const channel = env.LIVE.get(env.LIVE.idFromName(room));
  await channel.fetch('https://room/update', { method: 'POST', headers: { 'X-Source': token, ...(revoke ? { 'X-Revoke': '1' } : {}) } });
}
