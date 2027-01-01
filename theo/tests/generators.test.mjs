import test from 'node:test'; import assert from 'node:assert/strict';
import { GEN, TEACH, SKILL_IDS, TAGS, SKILLS } from '../js/engine/curriculum.js';
import { isRightQ, mistakeIn } from '../js/math/generators-1.js';
import { rng } from './helpers.mjs';
test('every generator makes valid questions, 1500 times each', () => {
  const real = Math.random; Math.random = rng(7);
  try { for (const id of SKILL_IDS) for (let i = 0; i < 1500; i++) {
    const q = GEN[id].gen(), at = `${id}: ${q.q}`;
    assert.ok(['choice', 'num', 'multi', 'line'].includes(q.type), at);
    assert.ok(q.explain && !/undefined|NaN|Infinity/.test(JSON.stringify(q)), at);
    assert.ok(isRightQ(q, q.type === 'line' ? q.answer : q.answer), at);
    if (q.type === 'choice') { assert.ok(q.options.length >= 2 && new Set(q.options).size === q.options.length, at + q.options); }
    else for (const a of [q.answer].flat()) assert.ok(Number.isInteger(a) && a >= 0 && a < 1e7, `${at} -> ${a}`);
    if (q.type === 'multi') assert.equal(q.fields.length, q.answer.length, at);
    const mm = q.type === 'num' && q.q.replace(/,/g, '').match(/^(\d+) ([×÷+−]) (\d+) = \?$/);
    if (mm) { const [a, o, b] = [+mm[1], mm[2], +mm[3]]; assert.equal(q.answer, { '×': a * b, '÷': a / b, '+': a + b, '−': a - b }[o], at); }
    if (q.tag) for (let k = 0; k < 3; k++) { const v = q.type === 'multi' ? q.answer.map(() => Math.floor(Math.random() * 99)) : Math.floor(Math.random() * 999); const t = q.tag(v); assert.ok(t == null || TAGS[t], `${at} tag ${t}`); }
    assert.equal(mistakeIn(q, q.answer), null, at);
  } } finally { Math.random = real; }
});
test('lessons exist, and every mistake points at real skills', () => {
  for (const s of Object.values(SKILLS)) if (s.teach) for (const p of TEACH[s.teach]) assert.ok(p.text && p.pic(), s.id);
  for (const [k, t] of Object.entries(TAGS)) for (const r of t.roots) assert.ok(SKILLS[r], `${k} -> ${r}`);
});
