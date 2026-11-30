// GET /api/admin/stats with "Authorization: Bearer <ADMIN_KEY>": games started, unique players, wins and prize entries, per day and in total.
import { json, store } from '../lib/common.mjs';

export default async req => {
  const key = process.env.ADMIN_KEY, auth = req.headers.get('authorization') || '';
  if (!key || auth !== 'Bearer ' + key) return new Response('unauthorised', { status: 401 });
  const s = store(), keys = async prefix => (await s.list({ prefix })).blobs.map(b => b.key);
  const byDay = (list, depth) => list.reduce((m, k) => { const d = k.split('/')[depth]; m[d] = (m[d] || 0) + 1; return m; }, {});
  const [games, players, all, wins, entries] = await Promise.all(['stats/games/', 'stats/players/', 'stats/allplayers/', 'stats/wins/', 'entry/'].map(keys));
  const ent = (await Promise.all(entries.map(k => s.get(k, { type: 'json' })))).filter(Boolean);
  const entDays = ent.reduce((m, e) => { const d = new Date(e.enteredAt).toLocaleDateString('en-CA', { timeZone: 'Australia/Melbourne' }); m[d] = (m[d] || 0) + 1; return m; }, {});
  const g = byDay(games, 2), p = byDay(players, 2), w = byDay(wins, 2);
  const days = [...new Set([...Object.keys(g), ...Object.keys(p), ...Object.keys(w), ...Object.keys(entDays)])].sort().reverse()
    .map(d => ({ day: d, games: g[d] || 0, players: p[d] || 0, wins: w[d] || 0, entries: entDays[d] || 0 }));
  return json({ totals: { games: games.length, players: all.length, wins: wins.length, entries: ent.length, optIns: ent.filter(e => e.marketing).length }, days });
};

export const config = { path: '/api/admin/stats', method: 'GET', rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
