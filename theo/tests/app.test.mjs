import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { cleanPlan, skillsWith, makeQuestion, applyOnce, lessonFor } = await import('../js/engine/tuneup.js');
const { newMath, isMastered } = await import('../js/engine/model.js');
const { choosePlays } = await import('../js/engine/today.js');
const { checkEssay, drill, ESSAY_SKILLS } = await import('../js/engine/essay.js');
const { TOPICS } = await import('../js/data/essay-topics.js');
const { convertMath } = await import('../js/import.js');
const { tableQuestions } = await import('../js/sportsmath.js');
const { mistakeIn, isRightQ } = await import('../js/math/generators-1.js');
const { rank } = await import('../js/engine/planner.js');
const Q = (n) => ({ q: `What is ${n} + 1?`, answer: n + 1, explain: 'One more.' });

test('tune-up: bad parts are dropped, good parts work', () => {
  assert.equal(cleanPlan('hello').plan, null); assert.equal(cleanPlan(null).plan, null);
  const { plan, problems } = cleanPlan({ forParent: 'x', focus: { tt: 99, zzz: 1 }, hold: ['col32', 'zzz'], questions: { tt: [Q(1), { q: 'no answer' }, { q: 'a', options: ['1', '1'], answer: 0, explain: 'x' }, { q: 'a', options: ['1', '2'], answer: 5, explain: 'x' }, { q: 'a', answer: 1.5, explain: 'x' }] }, skills: [{ id: 'tt', name: 'x', strand: 'tens', questions: [Q(1), Q(2), Q(3), Q(4)] }, { id: 'c_ok', name: 'OK', strand: 'tens', pre: ['x10', 'nope'], lesson: ['a'], questions: [Q(1), Q(2), Q(3), Q(4)] }] });
  assert.deepEqual(plan.focus, { tt: 1.5 }); assert.deepEqual(plan.hold, ['col32']); assert.equal(plan.questions.tt.length, 1); assert.deepEqual(plan.skills.map((s) => s.id), ['c_ok']); assert.ok(problems.length >= 3);
  const SK = skillsWith(plan), q = makeQuestion('c_ok', plan); assert.ok(SK.c_ok && SK.tt); assert.equal(q.skill, 'c_ok'); assert.ok(isRightQ(q, q.answer)); assert.equal(lessonFor('c_ok', plan)[0].text, 'a');
  const m = newMath(); applyOnce({ prior: { tt: 0.2, x10: 0.9 } }, m); assert.equal(m.skills.tt.p, 0.2); m.skills.tt.n = 3; applyOnce({ prior: { tt: 0.9 } }, m); assert.equal(m.skills.tt.p, 0.2, 'never overrides real answers');
  assert.ok(rank(m, { skills: SK, plan: { focus: { c_ok: 1.5 } } }).slice(0, 2).some((r) => r.id === 'c_ok'), 'focus moves a skill up');
});
test('every custom question keeps its right answer after shuffling', () => {
  const plan = cleanPlan({ skills: [{ id: 'c_x', name: 'X', strand: 'tens', questions: [1, 2, 3, 4].map((n) => ({ q: 'pick right ' + n, options: ['right', 'b', 'c'], answer: 0, explain: 'x' })) }] }).plan;
  for (let i = 0; i < 200; i++) { const q = makeQuestion('c_x', plan); assert.equal(q.options[q.answer], 'right'); }
});
test('today: three different plays, math included, neglected areas come back', () => {
  const now = Date.now(), base = { math: newMath(), areas: {}, grade3Start: 2027 };
  const p = choosePlays(base, { newStories: 4 }, now); assert.equal(new Set(p.map((x) => x.area)).size, 3); assert.ok(p.some((x) => x.area === 'math')); assert.ok(p.some((x) => x.area === 'times'));
  const fresh = Object.fromEntries(['math', 'times', 'explore', 'sports', 'words'].map((a) => [a, { n: 1, last: now }]));
  assert.ok(choosePlays({ ...base, areas: { ...fresh, write: { n: 1, last: now - 9 * 864e5 } } }, { newStories: 1 }, now).some((x) => x.area === 'write'));
});
test('essay checks accept the model essays and catch weak ones', () => {
  const C = (s) => s[0].toUpperCase() + s.slice(1); let hit = 0, all = 0;
  for (const t of TOPICS) for (const s of t.s) { const parts = { hook: `Have you ever thought about ${t.a}?`, sides: 'People disagree.', opinion: `I think ${s.c} ${s.v} better because ${s.why}.`, conc: `In conclusion, ${s.c} ${s.v} the best choice.`, end: 'I hope you try it too!' }; s.p.forEach((p, i) => { parts[`r${i + 1}`] = `${C(p[1])}.`; parts[`x${i + 1}`] = p[2]; parts[`e${i + 1}`] = p[3]; }); const c = checkEssay({ parts }); all += c.length; hit += c.filter((x) => x.ok).length; }
  assert.ok(hit / all > 0.9, `model essays pass ${(hit / all * 100).toFixed(0)}%`);
  assert.ok(checkEssay({ parts: { hook: 'hi', opinion: 'good', r1: 'fun', r2: 'fun', r3: 'fun' } }).filter((x) => x.ok).length === 0);
  for (const k of Object.keys(ESSAY_SKILLS)) for (let i = 0; i < 60; i++) { const d = drill(k); assert.equal(new Set(d.options).size, 3, `${k}: ${d.options}`); assert.ok(d.answer >= 0); }
});
test('old progress converts sensibly', () => {
  const m = convertMath({ skills: { x10: { score: 90, seen: 8, right: 7, last: Date.now() }, tt: { score: 20, seen: 4, right: 1 }, gone: { score: 5, seen: 1 } }, facts: { '3x4': { n: 2, miss: 0, ms: 2000 } } }, newMath());
  assert.ok(isMastered(m, 'x10')); assert.ok(m.skills.tt.p < 0.45); assert.ok(!m.skills.gone); assert.equal(m.facts['3x4'].ms, 2000);
});
test('table maths is right and tagged sensibly', () => {
  for (let k = 0; k < 300; k++) { const rows = Array.from({ length: 20 }, (_, i) => { const w = Math.floor(Math.random() * 15), d = Math.floor(Math.random() * 10), l = 5, gf = Math.floor(Math.random() * 60), ga = Math.floor(Math.random() * 60); return { team: { name: 'T' + i }, played: w + d + l, won: w, draw: d, lost: l, gf, ga, gd: gf - ga, pts: w * 3 + d }; }); for (const q of tableQuestions(rows)) { assert.ok(q.type === 'choice' ? q.options[q.answer] : Number.isInteger(q.answer) && q.answer >= 0, q.q); assert.equal(mistakeIn(q, q.answer), null); } }
});
test('the offline list names every app file', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), js = readdirSync(new URL('../js', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\\/g, '/').slice(0, -3));
  for (const f of js) assert.ok(sw.includes(`'${f}'`), `${f} missing from sw.js`);
});
