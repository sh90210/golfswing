// What the app can notice about an essay by itself, and the small drills that practise the weakest part.
import { TOPICS } from '../data/essay-topics.js';
export const ESSAY_SKILLS = {
  hook: { name: 'Strong start', tip: 'Start with a question, a picture in the reader’s mind, or a tiny story.' },
  opinion: { name: 'Clear opinion', tip: 'Say which side you pick, with “I think” or “I believe”.' },
  reason: { name: 'Three different reasons', tip: 'Each paragraph needs its own new reason.' },
  explain: { name: 'Explaining why', tip: 'After the reason, say why it matters: “This is because…”' },
  example: { name: 'Real examples', tip: 'Name a real day, place or person: “Last Saturday, at the park…”' },
  close: { name: 'Strong ending', tip: 'Say your side once more, then leave the reader with a last thought.' },
  neat: { name: 'Capitals and full stops', tip: 'Start each sentence with a capital and end it with . ! or ?' }
};
export const LETTERS = { F: ['Fun', '재미'], T: ['Time', '시간'], M: ['Money', '돈'], H: ['Health and learning', '건강과 배움'] };
const words = (s) => String(s || '').toLowerCase().match(/[a-z가-힣0-9']+/g) || [];
const STOP = new Set('a an the is are was it i to and of in on for my me we you that this because so better think at with be can have has do not more than first second finally next last also one reason'.split(' '));
const key = (s) => new Set(words(s).filter((w) => w.length > 2 && !STOP.has(w)));
export const overlap = (a, b) => { const A = key(a), B = key(b); if (!A.size || !B.size) return 0; let n = 0; A.forEach((w) => B.has(w) && n++); return n / Math.min(A.size, B.size); };
export const neat = (s) => { const t = String(s || '').trim(); return !t || (/^["“'‘(]?[A-Z0-9가-힣]/.test(t) && /[.!?…]["”'’)]?$/.test(t)); };
export const wordCount = (e) => words(Object.values(e.parts || {}).join(' ')).length;

// → [{id, ok, tip}] in essay order
export function checkEssay(e) {
  const p = e.parts || {}, R = [1, 2, 3].map((i) => p[`r${i}`]), X = [1, 2, 3].map((i) => p[`x${i}`]), E = [1, 2, 3].map((i) => p[`e${i}`]), out = [];
  const add = (id, ok, tip) => out.push({ id, ok, tip: ok ? '' : tip || ESSAY_SKILLS[id].tip });
  add('hook', words(p.hook).length >= 4 && (/\?|!|…|imagine|picture|close your|once|last|one day|never|every/i.test(p.hook) || words(p.hook).length >= 8));
  add('opinion', words(p.opinion).length >= 5 && /\b(i (think|believe|would|choose|am sure|like|prefer)|in my opinion|for me)\b/i.test(p.opinion));
  const thin = R.findIndex((r) => words(r).length < 4), same = R.every((r) => words(r).length >= 4) && (overlap(R[0], R[1]) > 0.7 || overlap(R[1], R[2]) > 0.7 || overlap(R[0], R[2]) > 0.7);
  add('reason', thin < 0 && !same, thin >= 0 ? `Reason ${thin + 1} needs a full sentence.` : 'Two of your reasons sound the same. Can one be new?');
  const bx = X.findIndex((x, i) => words(x).length < 5 || overlap(x, R[i]) > 0.8);
  add('explain', bx < 0, bx < 0 ? '' : words(X[bx]).length < 5 ? `Paragraph ${bx + 1}: say a little more about why.` : `Paragraph ${bx + 1}: this says the reason again. What does it lead to?`);
  const be = E.findIndex((x) => words(x).length < 7 || !(/\d|last|once|one day|when i|when we|every|yesterday|imagine|picture|if i|if you|for example|for instance|at (my|the|a)|my (mom|dad|friend|family|school|brother|sister|teacher|team)/i.test(x)));
  add('example', be < 0, be < 0 ? '' : `Paragraph ${be + 1}: make the example something the reader can see. When? Where? Who?`);
  add('close', words(p.conc).length >= 5 && words(p.end).length >= 4);
  add('neat', Object.values(p).every(neat));
  return out;
}
export function learn(skills, id, ok, w = 0.35) { const s = (skills[id] ||= { p: 0.5, n: 0 }); s.p += ((ok ? 1 : 0) - s.p) * w; s.n++; return s; }
export const weakest = (skills) => Object.keys(ESSAY_SKILLS).sort((a, b) => (skills[a]?.p ?? 0.5) - (skills[b]?.p ?? 0.5))[0];

// ---- drills, made fresh from the 50-topic bank ----
const pick = (a, r) => a[Math.floor(r() * a.length)];
const shuf = (a, r) => a.map((x) => [r(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const choice = (skill, q, right, wrong, why, r) => { const options = shuf([right, ...wrong], r); return { skill, q, options, answer: options.indexOf(right), why }; };
export function drill(skill, r = Math.random) {
  const t = pick(TOPICS, r), s = pick(t.s, r), [A, B, C] = shuf(s.p, r), other = pick(TOPICS.filter((x) => x !== t), r), O = pick(other.s[0].p, r);
  if (skill === 'explain') return choice('explain', `Reason: “${A[1]}”. Which sentence explains why?`, A[2], [B[2], A[3]], 'The explanation says why the reason matters. A story about one day is the example.', r);
  if (skill === 'reason') return choice('reason', `You want to say ${s.c} ${s.v} better. Which is a strong reason?`, `${A[1][0].toUpperCase()}${A[1].slice(1)}.`, [`${s.c[0].toUpperCase()}${s.c.slice(1)} ${s.v} better because I like it.`, `${s.c[0].toUpperCase()}${s.c.slice(1)} ${s.v} good because ${s.v === 'are' ? 'they are' : 'it is'} good.`], '“I like it” and “it is good” don’t tell the reader why. A strong reason names something real.', r);
  if (skill === 'example') return choice('example', `Reason: “${A[1]}”. Which example fits it and helps you see it?`, A[3], [B[3], 'For example, it is really good and everybody knows it.'], 'A good example matches its own reason and shows a real moment.', r);
  if (skill === 'opinion') return choice('opinion', `Topic: ${t.t}. Which sentence gives a clear opinion?`, `I think ${s.c} ${s.v} better because ${s.why}.`, [`${t.a[0].toUpperCase()}${t.a.slice(1)} and ${t.b} are two different things.`, 'Some people like one, and some people like the other.'], 'An opinion picks one side and says so.', r);
  if (skill === 'hook') return choice('hook', `Topic: ${t.t}. Which first sentence makes you want to read on?`, pick([`If you could only pick one, would you choose ${t.a} or ${t.b}?`, `Imagine you could only have ${t.a} or ${t.b} forever.`], r), ['I am going to write an essay now.', `This is about ${t.a}.`], 'A question or a picture in your mind pulls the reader in.', r);
  if (skill === 'close') return choice('close', `The essay says ${s.c} ${s.v} better. Which ending is strongest?`, `For these reasons, I will always choose ${s.c}!`, ['That is all. The end.', `Maybe ${other.s[0].c} ${other.s[0].v} good too.`], 'End by saying your own side again, with energy.', r);
  const good = A[2], low = good[0].toLowerCase() + good.slice(1);
  return choice('neat', 'Which sentence is written correctly?', good, [low, good.replace(/[.!?]$/, '')], 'A sentence starts with a capital letter and ends with a full stop.', r);
}
