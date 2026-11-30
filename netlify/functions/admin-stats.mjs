// GET /api/admin/stats with "Authorization: Bearer <ADMIN_KEY>": games started, unique players, wins and prize entries, per day and in total.
import { json, store } from '../lib/common.mjs';

export default async req => {
  const key = process.env.ADMIN_KEY, auth = req.headers.get('authorization') || '';
  if (!key || auth !== 'Bearer ' + key) return new Response('unauthorised', { status: 401 });
  const s = store(), keys = async prefix => (await s.list({ prefix })).blobs.map(b => b.key);
  const byDay = (list, depth) => list.reduce((m, k) => { const d = k.split('/')[depth]; m[d] = (m[d] || 0) + 1; return m; }, {});
  const [games, players, all, wins, entries, choices] = await Promise.all(['stats/games/', 'stats/players/', 'stats/allplayers/', 'stats/wins/', 'entry/', 'stats/choice/'].map(keys));
  const choice = c => choices.filter(k => k.split('/')[3] === c);   // stats/choice/<day>/<choice>/<run>
  const ent = (await Promise.all(entries.map(k => s.get(k, { type: 'json' })))).filter(Boolean);
  const entDays = ent.reduce((m, e) => { const d = new Date(e.enteredAt).toLocaleDateString('en-CA', { timeZone: 'Australia/Melbourne' }); m[d] = (m[d] || 0) + 1; return m; }, {});
  const g = byDay(games, 2), p = byDay(players, 2), w = byDay(wins, 2), cn = byDay(choice('no'), 2), cs = byDay(choice('skip'), 2), ce = byDay(choice('entered'), 2);
  const days = [...new Set([...Object.keys(g), ...Object.keys(p), ...Object.keys(w), ...Object.keys(entDays)])].sort().reverse()
    .map(d => ({ day: d, games: g[d] || 0, players: p[d] || 0, wins: w[d] || 0, entries: entDays[d] || 0, said: { no: cn[d] || 0, skip: cs[d] || 0, entered: ce[d] || 0 } }));
  return json({ totals: { games: games.length, players: all.length, wins: wins.length, entries: ent.length, optIns: ent.filter(e => e.marketing).length,
    said: { offered: choice('offered').length, no: choice('no').length, skip: choice('skip').length, entered: choice('entered').length } }, days });
};

export const config = { path: '/api/admin/stats', method: 'GET', rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
