// Shared helpers for the Sun Fighter functions: signed run tokens, storage, JSON responses.
import { createHmac, createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';

export const store = () => getStore({ name: 'sun-fighter', consistency: 'strong' });

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });

export const MIN_RUN = Number(process.env.MIN_RUN_SECONDS || 20);   // nobody kills the Sun faster than this
export const MAX_AGE = 2 * 60 * 60 * 1000;                          // a run token is good for two hours
// the Competition Period (terms clause 2.1), in AEDT; COMP_OPEN / COMP_CLOSE env vars override it, e.g. to test before launch
export const COMP = { open: Date.parse(process.env.COMP_OPEN || '2026-11-30T00:00:00+11:00'), close: Date.parse(process.env.COMP_CLOSE || '2026-12-20T23:59:59+11:00') };
export const inComp = ms => ms >= COMP.open && ms <= COMP.close;
// stats: one tiny marker blob per event (no read-modify-write counters, so busy moments can't lose counts), keyed by Melbourne date
export const day = (ms = Date.now()) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Australia/Melbourne' });   // YYYY-MM-DD
export const cleanPid = p => /^[a-z0-9-]{8,40}$/i.test(p || '') ? p.toLowerCase() : '';
export async function mark(s, ...keys) { try { await Promise.all(keys.map(k => s.set(k, '1'))); } catch { /* stats never break the game */ } }
// no PO boxes, locked bags or parcel lockers (terms clause 8.3)
export const PO_BOX = /\b(?:p\.?\s*o\.?|g\.?\s*p\.?\s*o\.?|post\s*office)\s*box\b|\b(?:locked|private)\s*bag\b|\bparcel\s*(?:locker|collect)\b/i;

function secret() {
  const s = process.env.RUN_SECRET;
  if (!s || s.length < 16) throw new Error('RUN_SECRET is not set (Site settings > Environment variables)');
  return s;
}
const b64 = s => Buffer.from(s).toString('base64url');
const sign = data => createHmac('sha256', secret()).update(data).digest('base64url');

// "<payload>.<signature>": the server stamps when the fight started, so the client can't claim more time passed than really did
export function makeToken(payload) { const p = b64(JSON.stringify(payload)); return p + '.' + sign(p); }
export function readToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [p, sig] = token.split('.'), want = sign(p);
  if (!sig || sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()); } catch { return null; }
}

export const newId = () => randomUUID();
export const hashEmail = email => createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
export const cleanInitials = i => (String(i || '').toUpperCase().replace(/[^A-Z]/g, '') + 'AAA').slice(0, 3);

// leaderboard rows live in the key itself, so listing the keys is enough to rank: t/<centiseconds, zero-padded>-<initials>-<run id>
export const runKey = (t, i, id) => `t/${String(Math.round(t * 100)).padStart(9, '0')}-${i}-${id}`;
export function parseRunKey(key) {
  const m = /^t\/(\d{9})-([A-Z]{3})-(.+)$/.exec(key);
  return m ? { t: Number(m[1]) / 100, i: m[2], id: m[3] } : null;
}
export async function allRuns(s) {
  const { blobs } = await s.list({ prefix: 't/' });
  return blobs.map(b => parseRunKey(b.key)).filter(Boolean).sort((a, b) => a.t - b.t);
}
