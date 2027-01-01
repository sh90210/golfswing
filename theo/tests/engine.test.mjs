import test from 'node:test'; import assert from 'node:assert/strict';
import { SKILLS, SKILL_IDS } from '../js/engine/curriculum.js';
import { newMath, answer, isMastered, strength, status, isOpen, DAY, peek } from '../js/engine/model.js';
import { simulate } from './helpers.mjs';
const num = (skill) => ({ skill, type: 'num' });
const all = new Set(SKILL_IDS), without = (...bad) => { const k = new Set(all); let more = true; bad.forEach((b) => k.delete(b)); while (more) { more = false; for (const id of k) if (SKILLS[id].pre.some((p) => !k.has(p))) { k.delete(id); more = true; } } return k; };
const avg = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1)).reduce((a, b) => a + b, 0) / n;

test('one lucky tap is not mastery; two clean typed answers or three are', () => {
  const m = newMath(); answer(m, { skill: 'angle', type: 'choice', options: [1, 2, 3] }, true); assert.ok(!isMastered(m, 'angle'));
  answer(m, num('tens'), true); assert.ok(!isMastered(m, 'tens')); answer(m, num('tens'), true); assert.ok(isMastered(m, 'tens'));
});
test('strength fades, comes back for review, and lasts longer each time', () => {
  const m = newMath(); let now = 1e12; for (let i = 0; i < 4; i++) answer(m, num('dfact'), true, { now: now += 1000 });
  const s0 = peek(m, 'dfact').stab; assert.equal(status(m, 'dfact', now), 'mastered'); assert.ok(strength(m, 'dfact', now + 30 * DAY) < strength(m, 'dfact', now));
  assert.equal(status(m, 'dfact', now + 3 * DAY), 'review'); answer(m, num('dfact'), true, { now: now + 3 * DAY }); assert.ok(peek(m, 'dfact').stab > s0 * 2);
});
test('getting a hard skill right vouches for what is under it', () => { const m = newMath(); answer(m, num('col22'), true); assert.ok(isOpen(m, 'area22') && peek(m, 'tens').p > 0.5); });
test('a gap in multiplying by tens gets found and gets the practice', () => {
  const r = simulate({ knows: without('tens'), sessions: 6, learnRate: 0, tagFor: (id) => (['tens', 'tt', 'hund'].includes(id) ? 'lostZero' : null) });
  assert.ok(!isMastered(r.m, 'tens')); const c = r.log.flat().filter((x) => x.id === 'tens').length; assert.ok(c >= 8, `only ${c}`);
  assert.ok(!r.log.flat().some((x) => x.id === 'col22'), 'moved on without the foundation');
});
test('a wall does not become a punishment: at most 4 tries of one skill he cannot do per session', () => {
  for (let s = 1; s < 40; s++) for (const d of simulate({ knows: without('x10', 'clock', 'add3'), seed: s, sessions: 5, learnRate: 0 }).log) { const c = {}; d.forEach((x) => { if (!x.ok) c[x.id] = (c[x.id] || 0) + 1; }); assert.ok(Math.max(0, ...Object.values(c)) <= 4, JSON.stringify(d)); }
});
test('a child who already knows it moves fast', () => {
  const got = avg(20, (s) => { const { m } = simulate({ knows: all, seed: s, sessions: 20 }); return SKILL_IDS.filter((id) => isMastered(m, id)).length; }); console.log('  strong child, skills confirmed after 20 sessions:', got.toFixed(1), 'of', SKILL_IDS.length); assert.ok(got > 35);
});
test('sessions land near 70–90% right for a learning child', () => {
  const rate = avg(30, (s) => { const l = simulate({ knows: ['x10', 'dfact', 'add3', 'angle', 'mm', 'fname', 'r10', 'tens', 'mental', 'clock', 'split', 'x21'], seed: s, sessions: 25 }).log.flat(); return l.filter((x) => x.ok).length / l.length; }); console.log('  average success rate:', (rate * 100).toFixed(0) + '%'); assert.ok(rate > 0.62 && rate < 0.92);
});
// Honest note: if children never forgot anything, drilling straight down the list would do about as well.
// They do forget, and then reviewing at the right time is what counts.
test('with real-life forgetting, he keeps more than with random practice or a fixed order', () => {
  const o = { knows: ['x10', 'dfact', 'add3', 'angle', 'mental'], sessions: 60, forget: true }, n = 30;
  const ours = avg(n, (s) => simulate({ ...o, seed: s }).K.size);
  const random = avg(n, (s) => simulate({ ...o, seed: s, choose: (m, r) => SKILL_IDS[Math.floor(r() * SKILL_IDS.length)] }).K.size);
  const fixed = avg(n, (s) => { let i = 0; return simulate({ ...o, seed: s, choose: () => SKILL_IDS[Math.floor(i++ / 5) % SKILL_IDS.length] }).K.size; });
  console.log(`  skills kept after 60 sessions: planner ${ours.toFixed(1)}, random ${random.toFixed(1)}, fixed order ${fixed.toFixed(1)}`); assert.ok(ours > random * 1.1 && ours > fixed * 1.1);
});
test('grade 3 school units all get visited in the first two months', () => {
  const seen = new Set(simulate({ knows: ['x10', 'dfact', 'add3', 'fname'], sessions: 45, learnRate: 0.4, seed: 3 }).log.flat().map((x) => x.id)); const miss = SKILL_IDS.filter((id) => SKILLS[id].kr.startsWith('3-1') && !seen.has(id)); assert.deepEqual(miss, []);
});
