// Run without --apply for a count only. Remote writes require both flags.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, readFile, writeFile, unlink, rmdir } from 'node:fs/promises';
import { randomUUID, createHash } from 'node:crypto';
import path from 'node:path';

const runFile = promisify(execFile);
const args = new Set(process.argv.slice(2));
if ([...args].some(a => !['--remote', '--local', '--apply'].includes(a)) || args.has('--remote') && args.has('--local'))
  throw Error('Usa --local o --remote, y añade --apply para modificar datos.');
const target = args.has('--remote') ? '--remote' : '--local';
const wrangler = 'node_modules/wrangler/bin/wrangler.js';
const bucket = 'planes-de-dos-fotos';
async function run(params) {
  try {
    const local = target === '--local' && process.env.PHOTO_MIGRATION_LOCAL_DIR
      ? ['--persist-to', process.env.PHOTO_MIGRATION_LOCAL_DIR] : [];
    return (await runFile(process.execPath, [wrangler, ...params, ...local], { maxBuffer: 12 * 1024 * 1024, windowsHide: true })).stdout;
  }
  catch {
    throw Error('Falló Wrangler. Revisa la cuenta, los permisos y la conexión. No se muestran datos privados.');
  }
}
// R2 operations use a fresh object key per photo. Repeating a transfer to the
// same key with the same bytes is safe if a network response was lost.
async function transfer(params, destination) {
  for (let attempt = 0; ; attempt++) {
    try {
      if (destination)
        await unlink(destination).catch(() => {});
      return await run(params);
    }
    catch {
      if (attempt === 4)
        throw Error('No se pudo transferir la foto a R2 tras cinco intentos. Puedes volver a ejecutar la migración.');
      console.warn(`Transferencia interrumpida. Reintento ${attempt + 1} de 4.`);
      await new Promise(resolve => setTimeout(resolve, 2000 * 2 ** attempt));
    }
  }
}
async function query(sql) {
  // All queries here are SELECTs or guarded updates from legacy data to a
  // unique reference. Repeating an update after a lost response cannot
  // overwrite a newer revision or apply the update twice.
  let output;
  for (let attempt = 0; ; attempt++) {
    try {
      output = await run(['d1', 'execute', 'DB', target, '--json', '--command', sql]);
      break;
    }
    catch {
      if (attempt === 4)
        throw Error('D1 no respondió tras cinco intentos. Revisa la conexión y vuelve a ejecutar el conteo.');
      console.warn(`D1 interrumpido. Reintento ${attempt + 1} de 4.`);
      await new Promise(resolve => setTimeout(resolve, 2000 * 2 ** attempt));
    }
  }
  const result = JSON.parse(output);
  if (!result[0]?.success)
    throw Error('La consulta no terminó correctamente.');
  return result[0];
}
const columns = ['photo', 'photo2', 'photo3'];
const predicate = columns.map(c => `${c} LIKE '/9j/%'`).join(' OR ');
const count = (await query(`SELECT ${columns.map(c => `sum(CASE WHEN ${c} LIKE '/9j/%' THEN 1 ELSE 0 END)`).join('+')} AS n FROM memories`)).results[0].n || 0;
console.log(`Fotos antiguas detectadas (${target}): ${count}.`);
if (args.has('--apply') && count) {
  await mkdir('.wrangler', { recursive: true });
  const dir = await mkdtemp(path.resolve('.wrangler/photo-migration-'));
  const original = path.join(dir, 'original.jpg'), check = path.join(dir, 'check.jpg');
  const digest = bytes => createHash('sha256').update(bytes).digest('hex');
  let cursor = 0, migrated = 0, skipped = 0;
  try {
    while (true) {
      const rows = (await query(`SELECT rowid AS id,revision,completion_id FROM memories WHERE rowid>${cursor} AND (${predicate}) ORDER BY rowid LIMIT 25`)).results;
      if (!rows.length)
        break;
      for (const row of rows) {
        cursor = row.id;
        if (!Number.isSafeInteger(row.id) || !Number.isSafeInteger(row.revision) || typeof row.completion_id !== 'string')
          throw Error('Identificador de recuerdo inválido.');
        for (const column of columns) {
          const value = (await query(`SELECT ${column} AS photo FROM memories WHERE rowid=${row.id} AND revision=${row.revision}`)).results[0]?.photo;
          if (typeof value !== 'string' || !value.startsWith('/9j/'))
            continue;
          const bytes = Buffer.from(value, 'base64');
          if (bytes.toString('base64') !== value)
            throw Error('Una foto tiene una codificación inesperada.');
          const id = randomUUID(), object = `${bucket}/memories/${id}`;
          await writeFile(original, bytes, { mode: 0o600 });
          await transfer(['r2', 'object', 'put', object, target, '--file', original, '--content-type', 'image/jpeg']);
          await transfer(['r2', 'object', 'get', object, target, '--file', check], check);
          if (digest(bytes) !== digest(await readFile(check)))
            throw Error('La verificación de una foto falló.');
          const completion = Buffer.from(row.completion_id).toString('hex');
          const result = await query(`UPDATE memories SET ${column}='r2:${id}' WHERE rowid=${row.id} AND revision=${row.revision} AND completion_id=CAST(X'${completion}' AS TEXT) AND ${column} LIKE '/9j/%' RETURNING rowid AS id`);
          if (result.results.length === 1)
            migrated++;
          else
            skipped++;
        }
      }
    }
    console.log(`Migradas: ${migrated}. Omitidas por cambios concurrentes: ${skipped}.`);
  }
  finally {
    for (const file of [original, check])
      await unlink(file).catch(() => {});
    await rmdir(dir);
  }
}
