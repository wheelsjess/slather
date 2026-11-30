// POST /api/stats/choice { choice, run }: 'offered' when a winner sees the prize question, then what they did: 'no' (not in Australia), 'skip' (said yes, then
// skipped the form) or 'entered'. Anonymous: only the choice is stored, one per winning run.
import { json, store, day, mark, newId } from '../lib/common.mjs';

export default async req => {
  let body = {}; try { body = await req.json(); } catch {}
  if (!['offered', 'no', 'skip', 'entered'].includes(body.choice)) return json({ error: 'bad choice' }, 400);
  const run = /^[a-z0-9-]{8,40}$/i.test(body.run || '') ? body.run : newId();
  await mark(store(), `stats/choice/${day()}/${body.choice}/${run}`);
  return json({ ok: true });
};

export const config = { path: '/api/stats/choice', method: 'POST', rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
