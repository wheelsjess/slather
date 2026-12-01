// GET  /api/admin/runs: every leaderboard time with its run evidence and any plausibility flags.
// POST /api/admin/runs { remove: key }: take one time off the leaderboard (terms clause 6.3). Both need "Authorization: Bearer <ADMIN_KEY>".
import { json, store, parseRunKey } from '../lib/common.mjs';

export default async req => {
  const key = process.env.ADMIN_KEY, auth = req.headers.get('authorization') || '';
  if (!key || auth !== 'Bearer ' + key) return new Response('unauthorised', { status: 401 });
  const s = store();
  if (req.method === 'POST') {
    let body = {}; try { body = await req.json(); } catch {}
    const k = String(body.remove || ''), r = parseRunKey(k);
    if (!r) return json({ error: 'bad key' }, 400);
    await s.delete(k);
    const best = await s.get('best/' + r.id, { type: 'json' });   // so their next win can take a place again
    if (best && best.key === k) await s.delete('best/' + r.id);
    return json({ ok: true });
  }
  const { blobs } = await s.list({ prefix: 't/' });
  const runs = await Promise.all(blobs.map(async b => ({ key: b.key, ...parseRunKey(b.key), ...((await s.get(b.key, { type: 'json' })) || {}) })));
  runs.sort((a, b) => a.t - b.t);
  return json({ runs: runs.map(r => ({ key: r.key, i: r.i, t: r.t, at: r.at, ev: r.ev ?? null, flags: r.flags ?? ['no evidence (set before checks began)'] })) });
};

export const config = { path: '/api/admin/runs', method: ['GET', 'POST'] };
