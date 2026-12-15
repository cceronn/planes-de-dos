export async function saveMemory(db, room, name, body, complete, fail) {
  const fields = ['felt', 'liked', 'disliked', 'improve'].map(key => {
    const value = body[key] ?? '';
    if (typeof value !== 'string' || value.length > 2000) {
      fail(400, 'Cada respuesta admite hasta 2000 caracteres.');
    }
    return value.trim();
  });
  const photos=body.photos ?? (body.photo ? [body.photo] : []);
  if(!Array.isArray(photos)||photos.length>3) fail(400,'Máximo tres fotos por persona.');
  const [photo=null,second=null,third=null]=photos;
  const revision=body.revision ?? -1;
  if(!Number.isSafeInteger(revision)||revision< -1) fail(400,'Versión inválida.');
  if (!fields[0]) fail(400, 'Escribe cómo te sentiste.');
  if (complete && fields.slice(1).some(value => !value)) {
    fail(400, 'Completa las cuatro respuestas para guardar el recuerdo.');
  }
  if (complete && !photo) fail(400, 'Sube una foto para guardar el recuerdo.');
  if (photos.reduce((n,p)=>n+(p?.length||0),0)>1930000) fail(400,"Reduce el tamaño de las fotos.");
  for (const photo of photos) if ((typeof photo !== 'string' || photo.length > 700000 ||
      !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(photo) || photo.length % 4 !== 0)) {
    fail(400, 'La foto debe ser una imagen JPEG de máximo 525 KB.');
  }
  const { id, version } = body;
  if (typeof id !== 'string' || !Number.isInteger(version)) fail(400, 'Plan inválido.');
  if (complete) {
    const day=body.realized;
    const today=new Date(Date.now()-18000000).toISOString().slice(0,10);
    if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||
       new Date(day).toISOString().slice(0,10)!==day||day>today) fail(400,'Revisa la fecha de realización.');
    const completion = crypto.randomUUID();
    const results = await db.batch([
      db.prepare('UPDATE plans SET realized=?,done=1, version=version+1, completion_id=? WHERE id=? AND room=? AND version=? AND done=0')
        .bind(day, completion, id, room, version),
      db.prepare(`INSERT INTO memories(completion_id,plan_id,author,felt,liked,disliked,improve,photo,photo2,photo3)
        SELECT completion_id,id,?,?,?,?,?,?,?,? FROM plans WHERE id=? AND room=? AND completion_id=?`)
        .bind(name, ...fields, photo, second, third, id, room, completion)
    ]);
    return !!results[0].meta.changes;
  }
  const result = await db.prepare(`INSERT INTO memories(completion_id,plan_id,author,felt,liked,disliked,improve,photo,photo2,photo3)
    SELECT completion_id,id,?,?,?,?,?,?,?,? FROM plans WHERE id=? AND room=? AND version=? AND done=1
    AND completion_id IS NOT NULL
    ON CONFLICT(completion_id,author) DO UPDATE SET felt=excluded.felt,liked=excluded.liked,disliked=excluded.disliked,improve=excluded.improve,photo=excluded.photo,photo2=excluded.photo2,photo3=excluded.photo3,revision=memories.revision+1 WHERE memories.revision=?`)
    .bind(name, ...fields, photo, second, third, id, room, version, revision).run();
  return !!result.meta.changes;
}
