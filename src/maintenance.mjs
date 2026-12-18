import { SIGNAL_RETENTION } from './signals.mjs';
export async function maintain(db, time) {
  const jobs = [];
  if (new Date(time).getUTCMinutes() % 5 === 0)
    jobs.push(db.prepare("UPDATE roulette SET used='[]',winner=NULL,start=0,rev=rev+1 WHERE start>0 AND start<?").bind(time - 1800000));
  if (new Date(time).getUTCHours() === 8 && new Date(time).getUTCMinutes() === 0) {
    jobs.push(db.prepare("DELETE FROM sessions WHERE expires<=?").bind(time), db.prepare("DELETE FROM attempts WHERE key IN (SELECT key FROM attempt_expiry WHERE expires<=?)").bind(Math.floor(time / 1000)), db.prepare('DELETE FROM signal_events WHERE sent_at<=?').bind(time - SIGNAL_RETENTION));
  }
  if (jobs.length)
    await db.batch(jobs);
}
