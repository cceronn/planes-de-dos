import { storePhoto } from './photo-storage.mjs';

export async function saveMemory(db, room, name, body, complete, fail, info = {}, bucket = null) {
    const fields = ['felt', 'liked', 'disliked', 'improve'].map(key => {
        const value = body[key] ?? '';
        // A merged answer can include both legacy 2000-character fields and their separator.
        const limit = key === 'felt' && !body.liked ? 4002 : 2000;
        if (typeof value !== 'string' || value.length > limit) {
            fail(400, `La respuesta admite hasta ${limit} caracteres.`);
        }
        return value.trim();
    });
    let photos = body.photos ?? (body.photo ? [body.photo] : []);
    if (!Array.isArray(photos) || photos.length > 3)
        fail(400, 'Máximo tres fotos por persona.');
    const revision = body.revision ?? -1;
    if (!Number.isSafeInteger(revision) || revision < -1)
        fail(400, 'Versión inválida.');
    if (!fields[0])
        fail(400, 'Escribe cómo te sentiste y qué te gustó.');
    if (complete && !photos[0])
        fail(400, 'Sube una foto para guardar el recuerdo.');
    if (photos.reduce((n, p) => n + (typeof p === 'string' ? p.length : 0), 0) > 1930000)
        fail(400, "Reduce el tamaño de las fotos.");
    for (const photo of photos) {
        if (!complete && photo && typeof photo === 'object' && Number.isInteger(photo.existingSlot) && photo.existingSlot >= 0 && photo.existingSlot <= 2)
            continue;
        if (photo && typeof photo === 'object' && typeof photo.uploadId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(photo.uploadId))
            continue;
        if ((typeof photo !== 'string' || photo.length > 700000 ||
            !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(photo) || photo.length % 4 !== 0)) {
            fail(400, 'La foto debe ser una imagen JPEG de máximo 525 KB.');
        }
    }
    const { id, version } = body;
    if (typeof id !== 'string' || !Number.isInteger(version))
        fail(400, 'Plan inválido.');
    // Keep existing photos by slot without transferring their bytes through the browser.
    let previous;
    if (photos.some(p => typeof p === 'object' && 'existingSlot' in p)) {
        previous = await db.prepare('SELECT m.photo,m.photo2,m.photo3,m.revision FROM memories m JOIN plans p ON m.completion_id=p.completion_id WHERE p.id=? AND p.room=? AND m.author=?')
            .bind(id, room, name).first();
        if (!previous || previous.revision !== revision)
            fail(409, 'El recuerdo cambió. Vuelve a abrirlo.');
    }
    photos = await Promise.all(photos.map(async p => {
        if (typeof p === 'string')
            return storePhoto(bucket, p);
        if ('existingSlot' in p) {
            const value = previous[['photo', 'photo2', 'photo3'][p.existingSlot]];
            if (!value)
                fail(409, 'Una foto ya no está disponible. Vuelve a abrir el recuerdo.');
            return value;
        }
        const upload = await db.prepare('SELECT id FROM photo_uploads WHERE id=? AND room=? AND author=?')
            .bind(p.uploadId, room, name).first();
        if (!upload)
            fail(400, 'La foto subida no está disponible.');
        return 'r2:' + upload.id;
    }));
    const [photo = null, second = null, third = null] = photos;
    if (complete) {
        const day = body.realized;
        const today = new Date(Date.now() - 18000000).toISOString().slice(0, 10);
        if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) ||
            new Date(day).toISOString().slice(0, 10) !== day || day > today)
            fail(400, 'Revisa la fecha de realización.');
        const completion = crypto.randomUUID();
        const results = await db.batch([
            db.prepare('UPDATE plans SET realized=?,done=1, version=version+1, completion_id=? WHERE id=? AND room=? AND version=? AND done=0')
                .bind(day, completion, id, room, version),
            db.prepare(`INSERT INTO memories(completion_id,plan_id,author,felt,liked,disliked,improve,photo,photo2,photo3)
        SELECT completion_id,id,?,?,?,?,?,?,?,? FROM plans WHERE id=? AND room=? AND completion_id=?`)
                .bind(name, ...fields, photo, second, third, id, room, completion),
            db.prepare("SELECT count(*) n FROM plans WHERE room=? AND done=1").bind(room)
        ]);
        info.count = results[2].results[0].n;
        return !!results[0].meta.changes;
    }
    const [before, result, after] = await db.batch([
        db.prepare('SELECT photo,photo2,photo3 FROM memories m JOIN plans p ON m.completion_id=p.completion_id WHERE p.id=? AND p.room=? AND m.author=?').bind(id, room, name),
        db.prepare(`INSERT INTO memories(completion_id,plan_id,author,felt,liked,disliked,improve,photo,photo2,photo3)
    SELECT completion_id,id,?,?,?,?,?,?,?,? FROM plans WHERE id=? AND room=? AND version=? AND done=1
    AND completion_id IS NOT NULL
    ON CONFLICT(completion_id,author) DO UPDATE SET felt=excluded.felt,liked=excluded.liked,disliked=excluded.disliked,improve=excluded.improve,photo=excluded.photo,photo2=excluded.photo2,photo3=excluded.photo3,revision=memories.revision+1 WHERE memories.revision=?`)
            .bind(name, ...fields, photo, second, third, id, room, version, revision),
        db.prepare("SELECT p.completion_id cid,count(*) n FROM plans p JOIN memories m ON p.completion_id=m.completion_id WHERE p.id=? AND p.room=? AND trim(m.felt)<>'' GROUP BY p.completion_id").bind(id, room)
    ]);
    const old = before.results[0];
    info.photo = photos.some(p => !Object.values(old || {}).includes(p));
    if (!old && after.results[0]?.n === 2)
        info.pair = after.results[0].cid;
    return !!result.meta.changes;
}
