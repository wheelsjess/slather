// POST /api/run/start { player }: called when a fight begins; hands back a signed token stamped with the server's clock,
// and records a "game started" (and "player seen") marker for the admin stats.
import { json, makeToken, newId, store, day, cleanPid, mark } from '../lib/common.mjs';

export default async req => {
  let body = {}; try { body = await req.json(); } catch {}
  const id = newId(), d = day(), pid = cleanPid(body.player), s = store();
  await mark(s, `stats/games/${d}/${id}`, ...(pid ? [`stats/players/${d}/${pid}`, `stats/allplayers/${pid}`] : []));
  return json({ token: makeToken({ id, start: Date.now() }) });
};

export const config = { path: '/api/run/start', method: 'POST', rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
