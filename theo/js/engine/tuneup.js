// A tune-up is how the app improves without being rebuilt: a small JSON plan, written by Claude after reading
// the answers, or pasted in by a grown-up. It can change what comes first, pause skills, add questions, lessons and whole
// new skills, and suggest essay topics and things to explore. Everything is checked here; anything odd is dropped.
import { SKILLS, TEACH, GEN, STRANDS } from './curriculum.js';
const txt = (v, n = 300) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
const num = (v, lo, hi) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : lo);

export function cleanQuestion(x) {
  const q = txt(x?.q, 400), explain = txt(x?.explain, 500);
  if (!q || !explain) return null;
  if (Array.isArray(x.options)) {
    const options = x.options.slice(0, 4).map((o) => txt(String(o), 120));
    if (options.length < 2 || options.some((o) => !o) || new Set(options).size !== options.length || !Number.isInteger(x.answer) || !options[x.answer]) return null;
    return { kind: 'concept', type: 'choice', q, options, answer: x.answer, explain };
  }
  if (typeof x.answer !== 'number' || !Number.isInteger(x.answer) || x.answer < 0 || x.answer > 9999999) return null;
  return { kind: 'concept', type: 'num', q, answer: x.answer, unit: txt(x.unit, 20), explain };
}
export function cleanPlan(raw) {
  const problems = [], p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
  if (!p) return { plan: null, problems: ['This is not a tune-up.'] };
  const skills = [];
  for (const s of list(p.skills, 12)) {
    const id = txt(s?.id, 40), questions = list(s?.questions, 60).map(cleanQuestion).filter(Boolean);
    if (!/^c_[a-z0-9_]+$/.test(id) || !txt(s.name, 60) || !STRANDS[s.strand] || questions.length < 4) { problems.push(`New skill “${id || '?'}” skipped (needs an id starting with c_, a name, a known strand and at least 4 good questions).`); continue; }
    skills.push({ id, name: txt(s.name, 60), strand: s.strand, kr: txt(s.kr, 40), pre: list(s.pre, 4).filter((x) => SKILLS[x]), lesson: list(s.lesson, 4).map((t) => txt(t)).filter(Boolean), questions });
  }
  const known = (id) => !!SKILLS[id] || skills.some((s) => s.id === id);
  const focus = {}, prior = {}, questions = {}, lessons = {};
  for (const [id, w] of Object.entries(p.focus || {})) known(id) ? (focus[id] = num(w, 0, 1.5)) : problems.push(`Unknown skill “${id}” in focus.`);
  for (const [id, w] of Object.entries(p.prior || {})) SKILLS[id] ? (prior[id] = num(w, 0.05, 0.9)) : problems.push(`Unknown skill “${id}” in prior.`);
  for (const [id, qs] of Object.entries(p.questions || {})) { if (!SKILLS[id]) { problems.push(`Unknown skill “${id}” in questions.`); continue; } const ok = list(qs, 40).map(cleanQuestion).filter(Boolean); if (ok.length < list(qs, 40).length) problems.push(`${list(qs, 40).length - ok.length} question(s) for ${id} were not usable.`); if (ok.length) questions[id] = ok; }
  for (const [id, ls] of Object.entries(p.lessons || {})) if (known(id)) { const ok = list(ls, 4).map((t) => txt(t)).filter(Boolean); if (ok.length) lessons[id] = ok; }
  return { problems, plan: {
    forParent: txt(p.forParent, 2000), forTheo: txt(p.forTheo, 240), focus, prior, questions, lessons, skills,
    hold: list(p.hold, 40).filter(known), explore: list(p.explore, 12).map((t) => txt(t, 60)).filter(Boolean),
    essays: list(p.essays, 10).map((e) => ({ t: txt(e?.t, 100), a: txt(e?.a, 50), b: txt(e?.b, 50) })).filter((e) => e.t && e.a && e.b),
    essayNotes: list(p.essayNotes, 10).map((e) => ({ id: txt(e?.id, 40), good: txt(e?.good, 400), fix: txt(e?.fix, 400) })).filter((e) => e.id && (e.good || e.fix)),
    words: list(p.words, 30).map((w) => ({ word: txt(w?.word, 40), lang: w?.lang === 'ko' ? 'ko' : 'en', ko: txt(w?.ko, 160), en: txt(w?.en, 160), example: txt(w?.example, 200) })).filter((w) => w.word && w.ko && w.en)
  } };
}
// The skill map with anything the tune-up adds
let cache = {};
export function skillsWith(plan) {
  if (!plan?.skills?.length) return SKILLS;
  if (cache.plan === plan) return cache.out;
  const out = { ...SKILLS }; let i = Object.keys(SKILLS).length * 0.3;
  for (const s of plan.skills) out[s.id] = { id: s.id, name: s.name, strand: s.strand, pre: s.pre, kr: s.kr, order: i++, teach: s.lesson.length ? s.id : null, custom: s };
  cache = { plan, out };
  return out;
}
export function makeQuestion(id, plan, asked = {}, rnd = Math.random) {
  const custom = plan?.skills?.find((s) => s.id === id)?.questions || plan?.questions?.[id] || [];
  if (custom.length && (!GEN[id] || rnd() < 0.4)) { // the least-used custom question, with its options reshuffled
    const q = [...custom].sort((a, b) => (asked[a.q] || 0) - (asked[b.q] || 0) || rnd() - 0.5)[0];
    asked[q.q] = (asked[q.q] || 0) + 1;
    if (q.type !== 'choice') return { skill: id, custom: true, ...q };
    const order = q.options.map((_, i) => i).sort(() => rnd() - 0.5);
    return { skill: id, custom: true, ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
  }
  return { skill: id, ...GEN[id].gen() };
}
export function lessonFor(id, plan) {
  const own = plan?.lessons?.[id] || plan?.skills?.find((s) => s.id === id)?.lesson;
  if (own?.length) return own.map((text) => ({ text, pic: () => '' }));
  return TEACH[SKILLS[id]?.teach] || null;
}
// Applied once, when a new tune-up arrives: starting beliefs only touch skills he hasn't answered yet.
export function applyOnce(plan, math) {
  for (const [id, p] of Object.entries(plan.prior)) { const s = (math.skills[id] ||= { p, n: 0, right: 0, run: 0, stab: 1, last: 0, due: 0, taught: false }); if (!s.n) s.p = p; }
}
