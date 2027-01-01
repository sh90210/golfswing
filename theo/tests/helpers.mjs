import { SKILLS, GEN } from '../js/engine/curriculum.js';
import { newMath, answer, sk, DAY } from '../js/engine/model.js';
import { startSession, nextStep, react } from '../js/engine/planner.js';
export function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// A pretend child: `knows` is the set of skills really mastered; tags are the mistakes made on unknown ones.
export function simulate({ knows, seed = 1, sessions = 20, tagFor = () => null, learnRate = 0.3, opts = {}, start = Date.UTC(2027, 0, 4), choose = null, forget = false }) {
  // forget: unused skills fade with a half-life of 10 days, which doubles each time one is recalled after a real gap
  const mem = new Map([...knows].map((k) => [k, { half: 40, last: start }]));
  const rnd = rng(seed), K = new Set(knows), m = newMath(), log = [];
  let now = start;
  for (let d = 0; d < sessions; d++, now += DAY) {
    const S = startSession(m, { ...opts, now });
    if (forget) for (const [k, v] of mem) { const gap = (now - v.last) / DAY; if (gap >= 1 && rnd() > Math.pow(0.5, 1 / v.half)) { mem.delete(k); K.delete(k); } }
    const daily = []; let guard = 0;
    for (;;) {
      if (++guard > 60) throw new Error('session never ends');
      let st = nextStep(m, S, now, rnd);
      if (st.type === 'done') break;
      if (st.type === 'facts') continue;
      if (st.type === 'teach') { sk(m, st.skill).taught = true; continue; }
      if (choose) st = { ...st, skill: choose(m, rnd) };
      const id = st.skill, q = { skill: id, ...GEN[id].gen() };
      const guess = q.type === 'choice' ? 1 / q.options.length : 0.04;
      const ok = rnd() < (K.has(id) ? 0.93 : guess);
      const tag = ok ? null : tagFor(id, K);
      const ch = answer(m, q, ok, { now, tag });
      react(m, S, st, ok, tag, ch);
      if (!K.has(id) && SKILLS[id].pre.every((p) => K.has(p)) && rnd() < learnRate) { K.add(id); mem.set(id, { half: 10, last: now }); }
      else if (K.has(id)) { const v = mem.get(id) || { half: 10, last: now }; if ((now - v.last) / DAY >= 1) v.half *= 2; v.last = now; mem.set(id, v); }
      daily.push({ id, ok, label: st.label });
      now += 20000;
    }
    m.sessions++; m.lastStrands.push(...S.focus.map((f) => f.strand)); log.push(daily);
  }
  return { m, K, log };
}
