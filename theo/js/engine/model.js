// The learner model. For each skill it keeps an estimate (0–1) of how likely Theo really has it,
// and how long it should stick. Pure functions on plain data, so it can be tested and simulated.
import { SKILLS, TAGS } from './curriculum.js';

export const DAY = 86400000;
export const RULES = {
  prior: 0.3,        // belief before any evidence
  mastered: 0.85,
  ready: 0.62,       // a skill opens when everything it builds on is at least this strong
  learn: 0.10,       // what one practised question teaches
  slip: 0.10,        // chance of a careless miss on something he knows
  evidence: 0.5,     // how far one answer moves the estimate
  firstEvidence: 0.85, // the very first right answer counts for more, so known skills are skipped quickly
  hotTag: 1.5        // the same kind of mistake this "warm" triggers a fix-it question
};

export const newMath = () => ({ skills: {}, tags: {}, facts: {}, sessions: 0, answered: 0, lastStrands: [] });
export const sk = (m, id) => (m.skills[id] ||= { p: RULES.prior, n: 0, right: 0, run: 0, stab: 1, last: 0, due: 0, taught: false });
export const peek = (m, id) => m.skills[id] || { p: RULES.prior, n: 0, right: 0, run: 0, stab: 1, last: 0, due: 0, taught: false };

// strength right now: fades slowly when a skill isn't used, slower each time it is remembered
export function strength(m, id, now = Date.now()) {
  const s = peek(m, id);
  if (!s.last) return s.p;
  const days = Math.max(0, now - s.last) / DAY;
  return s.p * (0.6 + 0.4 * Math.pow(0.5, days / (s.stab * 4)));
}
export const isMastered = (m, id) => { const s = peek(m, id); return s.p >= RULES.mastered && (s.right >= 3 || (s.right === 2 && s.n === 2 && s.typed === 2)); }; // three right, or two clean typed answers
export const isDue = (m, id, now = Date.now()) => { const s = peek(m, id); return s.n > 0 && s.p >= 0.7 && s.due > 0 && s.due <= now; };
export function status(m, id, now = Date.now()) {
  const s = peek(m, id);
  if (isMastered(m, id)) return isDue(m, id, now) ? 'review' : s.stab >= 6 ? 'solid' : 'mastered';
  return s.n ? 'learning' : isOpen(m, id) ? 'ready' : 'locked';
}
export const isOpen = (m, id, skills = SKILLS) => (skills[id]?.pre || []).every((p) => peek(m, p).p >= RULES.ready);

function guessRate(q) {
  if (q.type === 'choice') return 1 / Math.max(2, q.options?.length || 3);
  if (q.type === 'line') return 0.2;
  return 0.04;
}

// Update after one answer. Returns what changed so the app (and the report) can say why.
export function answer(m, q, ok, { ms = 0, tag = null, now = Date.now(), skills = SKILLS } = {}) {
  const s = sk(m, q.skill), before = s.p, wasMastered = isMastered(m, q.skill);
  const p = strength(m, q.skill, now), g = guessRate(q), sl = RULES.slip;
  const post = ok ? (p * (1 - sl)) / (p * (1 - sl) + (1 - p) * g) : (p * sl) / (p * sl + (1 - p) * (1 - g));
  const w = ok && s.n === 0 ? RULES.firstEvidence : RULES.evidence;
  let next = p + (post - p) * w;
  next += (1 - next) * (ok ? RULES.learn : RULES.learn * 0.4);
  s.p = Math.min(0.99, Math.max(0.03, next));
  // memory: a right answer after a real gap makes it last longer; a miss brings it back soon
  const gap = s.last ? (now - s.last) / DAY : 0;
  if (ok && q.type !== 'choice' && q.type !== 'line') s.typed = (s.typed || 0) + 1;
  if (ok) { s.right++; s.run = Math.max(1, s.run + 1); if (s.p >= 0.7 && gap >= s.stab * 0.6) s.stab = Math.min(90, s.stab * 2.3); }
  else { s.run = Math.min(-1, s.run - 1); s.stab = Math.max(1, s.stab * 0.4); }
  s.n++; s.last = now; s.due = now + s.stab * DAY;
  m.answered++;
  // evidence travels: getting a harder skill right says something about what it is built on
  if (ok) lift(m, q.skill, 1, skills);
  // kinds of mistakes
  if (!ok && tag && TAGS[tag]) { const t = (m.tags[tag] ||= { heat: 0, n: 0, last: 0 }); t.heat = Math.min(5, t.heat + 1); t.n++; t.last = now; }
  if (ok) for (const [k, t] of Object.entries(m.tags)) if (TAGS[k]?.roots.includes(q.skill)) t.heat *= 0.6;
  return { skill: q.skill, before, after: s.p, newlyMastered: !wasMastered && isMastered(m, q.skill) };
}
function lift(m, id, depth, skills) {
  if (depth > 3) return;
  for (const pre of skills[id]?.pre || []) {
    const s = sk(m, pre), floor = s.n === 0 ? 0.72 - 0.04 * depth : 0;
    s.p = Math.min(0.97, Math.max(s.p, floor, s.n && s.p < 0.9 ? s.p + 0.03 : 0));
    lift(m, pre, depth + 1, skills);
  }
}
export const hotTags = (m) => Object.entries(m.tags).filter(([k, t]) => TAGS[k] && t.heat >= RULES.hotTag).sort((a, b) => b[1].heat - a[1].heat).map(([k]) => k);

// ---- times tables: accuracy and speed per fact ----
const FACTS = [];
for (let a = 2; a <= 9; a++) for (let b = a; b <= 9; b++) FACTS.push([a, b]);
const fk = (a, b) => `${Math.min(a, b)}x${Math.max(a, b)}`;
export function factWeight(m, a, b) {
  const r = m.facts[fk(a, b)], hard = a >= 6 && b >= 6 ? 1.5 : a === 2 ? 0.3 : 1;
  return r ? 0.15 + r.miss * 2.5 + Math.max(0, (r.ms - 3000) / 2000) : hard;
}
export function pickFacts(m, n = 5, rnd = Math.random) {
  const pool = [...FACTS], out = [];
  while (out.length < n) {
    const tot = pool.reduce((s, f) => s + factWeight(m, ...f), 0);
    let x = rnd() * tot, i = pool.findIndex((f) => (x -= factWeight(m, ...f)) <= 0);
    if (i < 0) i = 0;
    const [a, b] = pool.splice(i, 1)[0];
    out.push(rnd() < 0.5 ? [a, b] : [b, a]);
  }
  return out;
}
export function answerFact(m, a, b, ok, ms) {
  const r = (m.facts[fk(a, b)] ||= { n: 0, miss: 0, ms: 0 });
  r.n++; r.miss = ok ? r.miss * 0.6 : Math.min(4, r.miss + 1);
  const t = Math.min(ms, 20000); r.ms = r.ms ? Math.round(r.ms * 0.6 + t * 0.4) : t;
}
export const factsFluent = (m) => FACTS.filter(([a, b]) => { const r = m.facts[fk(a, b)]; return r && r.miss < 0.5 && r.ms <= 3500; }).length;
export const FACT_COUNT = FACTS.length;
