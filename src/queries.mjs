import { cards } from './surprises.mjs';
export async function query({ env, path, sql, me, reply, req, fail }) {
    const { room, name } = me;
    if (path === 'state') {
        const [members, plans, memories, home] = await env.DB.batch([
            sql('SELECT name FROM accounts WHERE room=?', room),
            sql('SELECT id,title,details,place,lat,lon,day,done,version,author,realized,completion_id,surprise,letter,destiny FROM plans WHERE room=? ORDER BY rowid DESC', room),
            sql(`SELECT m.rowid AS sequence,m.plan_id,m.author,m.felt,m.liked,m.disliked,m.improve,(m.photo IS NOT NULL) AS has_photo,m.revision,((m.photo IS NOT NULL)+(m.photo2 IS NOT NULL)+(m.photo3 IS NOT NULL)) AS photo_count
        FROM memories m JOIN plans p ON p.completion_id=m.completion_id WHERE p.room=? AND p.done=1 ORDER BY m.rowid ASC`, room), sql("SELECT name,lat,lon FROM home_places WHERE room=?", room)
        ]);
        const byPlan = new Map();
        for (const memory of memories.results) {
            if (!byPlan.has(memory.plan_id))
                byPlan.set(memory.plan_id, []);
            byPlan.get(memory.plan_id).push(memory);
        }
        return reply({
            name,
            homePlace: home.results[0] ?? null,
            sessionExpires: me.expires,
            slot: me.slot,
            surprises: await cards(sql, me),
            clock: Date.now(),
            giftSeen: !!me.gift_seen,
            members: members.results.map(a => a.name),
            plans: plans.results.map(plan => ({ ...plan, memories: byPlan.get(plan.id) || [] }))
        });
    }
    if (path === 'memory-photo') {
        const params = new URL(req.url).searchParams;
        const slot = Number(params.get('slot'));
        if (!Number.isInteger(slot) || slot < 0 || slot > 2)
            fail(400, 'Foto inválida.');
        const photo = await sql(`SELECT CASE ? WHEN 0 THEN m.photo WHEN 1 THEN m.photo2 WHEN 2 THEN m.photo3 END AS photo FROM memories m JOIN plans p ON p.completion_id=m.completion_id
     WHERE p.room=? AND p.done=1 AND p.id=? AND m.author=?`, slot, room, params.get('plan'), params.get('author')).first();
        if (!photo?.photo)
            fail(404, 'Foto no disponible.');
        return new Response(Uint8Array.from(atob(photo.photo), char => char.charCodeAt(0)), { headers: {
                'Content-Type': 'image/jpeg',
                'Cache-Control': 'private, no-store',
                'X-Content-Type-Options': 'nosniff'
            } });
    }
}
