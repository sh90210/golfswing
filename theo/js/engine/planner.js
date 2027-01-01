// The planner decides the next question one at a time, after every answer. Nothing is fixed in advance.
//   miss once   → the same idea again with fresh numbers (plus a short lesson if he hasn't had it)
//   miss twice  → step back to the skill underneath, then return
//   miss three  → leave it for another day and give him something he can do
//   right, fast → move on; skills he already has are skipped after a few answers
import { SKILLS, TAGS, schoolTerm } from './curriculum.js';
import { RULES, peek, strength, isMastered, isDue, isOpen, hotTags, pickFacts } from './model.js';

export const SESSION = 10, EXTRA = 4; // comebacks may add up to EXTRA questions, never more

// everything that (directly or not) builds on a skill: a gap under a lot of other skills matters more
const aboveCache = new WeakMap();
function above(skills, id) {
  let map = aboveCache.get(skills);
  if (!map) {
    map = {};
    const add = (base, top) => { for (const p of skills[base]?.pre || []) { (map[p] ||= new Set()).add(top); add(p, top); } };
    for (const k of Object.keys(skills)) add(k, k);
    aboveCache.set(skills, map);
  }
  return [...(map[id] || [])];
}

// plan: optional tune-up from a grown-up or Claude: { focus: {skill: weight}, hold: [skill] }
export function rank(m, { now = Date.now(), skills = SKILLS, plan = {}, grade3Start, strand = null } = {}) {
  const term = schoolTerm(new Date(now), grade3Start), N = Object.keys(skills).length;
  const heat = {};
  for (const [k, t] of Object.entries(m.tags)) for (const r of TAGS[k]?.roots || []) heat[r] = Math.max(heat[r] || 0, t.heat);
  const out = [];
  for (const s of Object.values(skills)) {
    if (plan.hold?.includes(s.id) || (strand && s.strand !== strand)) continue;
    if (!isOpen(m, s.id, skills) || isMastered(m, s.id)) continue;
    const st = peek(m, s.id), why = [];
    let score = 1 - s.order / N;
    const up = above(skills, s.id).filter((k) => !isMastered(m, k)), at = (t) => s.kr?.startsWith(t) || up.some((k) => skills[k].kr?.startsWith(t));
    if (at(term.now)) { score += 0.35; why.push(s.kr?.startsWith(term.now) ? 'school is on this now' : 'needed for what school is on now'); }
    else if (at(term.next)) { score += term.vacation ? 0.35 : 0.1; why.push(s.kr?.startsWith(term.next) ? 'coming up at school' : 'needed for what school does next'); }
    score += Math.min(0.3, up.length * 0.02);
    if (up.length >= 8) why.push(`${up.length} other skills build on it`);
    if (st.n === 0 && st.p >= 0.7) score -= 0.4; // a harder skill already vouched for it
    if (st.n > 0) { score += 0.35; why.push('already started'); }
    if (heat[s.id] >= 1) { score += 0.25 * Math.min(2.5, heat[s.id]); why.push('fixes a repeated mistake'); }
    const f = plan.focus?.[s.id] || 0;
    if (f) { score += f; why.push('chosen in the last tune-up'); }
    if (m.lastStrands?.slice(-2).includes(s.strand) && !strand) score -= 0.3; // keep strands taking turns
    out.push({ id: s.id, strand: s.strand, score, why: why.length ? why : ['next on the path'] });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function startSession(m, opts = {}) {
  const now = opts.now || Date.now();
  const S = { opts, length: opts.length || SESSION, asked: 0, queue: [], results: [], missed: {}, misses: {}, resting: [], focus: [], used: {}, startedAt: now, stars: [] };
  const needsFacts = !opts.skill && (!opts.strand || ['mult', 'div', 'tens'].includes(opts.strand));
  if (needsFacts) S.queue.push({ type: 'facts', facts: pickFacts(m, 5), label: 'Warm-up' });
  refocus(m, S, now);
  return S;
}
function ctx(S, now) { const o = S.opts; return { now, skills: o.skills || SKILLS, plan: o.plan || {}, grade3Start: o.grade3Start, strand: o.strand || null }; }

// up to two focus skills at a time, from different strands
function refocus(m, S, now) {
  const c = ctx(S, now);
  if (S.opts.skill) { S.focus = [{ id: S.opts.skill, why: ['picked by Theo'] }]; return; }
  S.focus = S.focus.filter((f) => !isMastered(m, f.id) && !S.resting.includes(f.id));
  for (const r of rank(m, c)) {
    if (S.focus.length >= 2) break;
    if (S.resting.includes(r.id) || S.focus.some((f) => f.id === r.id || (!c.strand && f.strand === r.strand))) continue;
    S.focus.push(r);
  }
}
const q = (id, label, why) => ({ type: 'q', skill: id, label, why });

export function nextStep(m, S, now = Date.now(), rnd = Math.random) {
  if (S.asked >= S.length + EXTRA) return { type: 'done' };
  if (S.queue.length) return S.queue.shift();
  if (S.asked >= S.length) return { type: 'done' };
  const c = ctx(S, now), ids = Object.keys(c.skills).filter((id) => !c.plan.hold?.includes(id) && !S.resting.includes(id) && (!c.strand || c.skills[id].strand === c.strand));
  refocus(m, S, now);
  const strong = ids.filter((id) => peek(m, id).n > 0 && strength(m, id, now) >= 0.75).sort((a, b) => (S.used[a] || 0) - (S.used[b] || 0) || strength(m, b, now) - strength(m, a, now));
  const last = S.results.slice(-4), struggling = last.length >= 3 && last.filter((r) => r.ok).length <= 1;
  if ((struggling || S.asked === S.length - 1) && strong.length && !S.opts.skill) return q(strong[0], struggling ? 'You’ve got this' : 'Last one', struggling ? 'rebuilding confidence after misses' : 'ending on something he can do');
  const slot = S.asked % 5;
  if (slot === 2 && !S.opts.skill) {
    const hot = hotTags(m).flatMap((t) => TAGS[t].roots.map((r) => [t, r])).find(([, r]) => ids.includes(r) && !(S.used[r] >= 2) && isOpen(m, r, c.skills));
    if (hot) return q(hot[1], 'Fix-it', `repeated mistake: ${TAGS[hot[0]].adult.toLowerCase()}`);
    const due = ids.filter((id) => isDue(m, id, now) && !S.used[id]).sort((a, b) => strength(m, a, now) - strength(m, b, now));
    if (due.length) return q(due[0], 'Remember this?', 'due for review so it sticks');
  }
  if (slot === 4 && !S.opts.skill && !c.strand) { // something of a different kind: a story or a size question
    const mix = ids.filter((id) => ['story', 'sense', 'check'].includes(c.skills[id].strand) && isOpen(m, id, c.skills) && !S.used[id]).sort((a, b) => peek(m, a).n - peek(m, b).n || c.skills[a].order - c.skills[b].order);
    if (mix.length) return q(mix[0], 'Think about it', 'mixing in reasoning and stories');
  }
  const f = S.focus.length > 1 && slot % 2 === 1 ? S.focus[1] : S.focus[0];
  if (f) return q(f.id, peek(m, f.id).n === 0 ? 'New' : 'Training', f.why.join(', '));
  const due = ids.filter((id) => peek(m, id).n > 0).sort((a, b) => peek(m, a).due - peek(m, b).due);
  return due.length ? q(due[Math.floor(rnd() * Math.min(3, due.length))], 'Keep it sharp', 'everything here is mastered; keeping it fresh') : { type: 'done' };
}

// Call after model.answer(). Reacts to the result by queueing what should come next.
export function react(m, S, step, ok, tag, change) {
  const c = ctx(S, Date.now()), id = step.skill;
  S.asked++; S.used[id] = (S.used[id] || 0) + 1;
  S.results.push({ skill: id, ok, tag: tag || null });
  if (change?.newlyMastered) S.stars.push(id);
  if (ok) { S.missed[id] = 0; return; }
  S.misses[id] = (S.misses[id] || 0) + 1;
  const n = S.misses[id] >= 4 ? 3 : (S.missed[id] = (S.missed[id] || 0) + 1), s = c.skills[id];
  const teach = (sid) => ({ type: 'teach', skill: sid });
  const hasCard = (sid) => !!c.skills[sid]?.teach;
  if (n === 1) {
    if (hasCard(id) && !peek(m, id).taught) S.queue.push(teach(id));
    S.queue.push(q(id, 'Comeback', 'same idea, new numbers'));
  } else if (n === 2) {
    const roots = (tag && TAGS[tag]?.roots.filter((r) => r !== id && c.skills[r])) || [];
    const base = (roots.length ? roots : s.pre || []).filter((r) => !S.resting.includes(r)).sort((a, b) => peek(m, a).p - peek(m, b).p)[0];
    if (base) {
      if (hasCard(base)) S.queue.push(teach(base));
      S.queue.push(q(base, 'Step back', `building up to ${s.name}`), q(id, 'Comeback', `back after practising ${c.skills[base].name}`));
    } else {
      if (hasCard(id)) S.queue.push(teach(id));
      S.queue.push(q(id, 'Comeback', 'after seeing the idea again'));
    }
  } else {
    S.resting.push(id);
    S.queue = S.queue.filter((x) => x.skill !== id);
  }
}

// What the grown-ups screen shows as "up next"
export const preview = (m, opts) => rank(m, opts).slice(0, 5);
