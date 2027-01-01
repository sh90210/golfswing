// Word Vault: words he taps in the Theo Times come back a few days later, in both languages.
import { state, save } from './store.js';
const GAPS = [0, 1, 3, 7, 16, 35, 90];
const DAY = 86400000;
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
export function keep(w, lang) {
  if (!w?.word || !w.ko || !w.en) return false;
  const k = `${lang}:${w.word}`;
  if (state.words[k]) return false;
  state.words[k] = { word: w.word, lang, ko: w.ko, en: w.en, example: w.example || '', say: w.say || '', box: 0, due: Date.now(), added: Date.now(), n: 0, miss: 0 };
  save(); return true;
}
export const allWords = () => Object.entries(state.words).map(([k, w]) => ({ k, ...w }));
export const dueWords = (now = Date.now()) => allWords().filter((w) => w.due <= now).sort((a, b) => a.due - b.due);
export const wordLevel = (w) => (w.box >= 4 ? 'known' : w.box >= 2 ? 'growing' : 'new');
export function grade(k, ok, now = Date.now()) { const w = state.words[k]; if (!w) return; w.n++; if (!ok) w.miss++; w.box = ok ? Math.min(GAPS.length - 1, w.box + 1) : Math.max(0, Math.min(1, w.box - 1)); w.due = now + GAPS[w.box] * DAY; save(); }
const gloss = (s) => String(s).replace(/^[^:]{1,40}:\s*/, '') || s; // "종: 생김새가…" → the meaning only, so the answer isn't given away
export function wordQuestion(w) {
  const pool = allWords().filter((x) => x.k !== w.k), same = pool.filter((x) => x.lang === w.lang);
  const blank = w.example && w.example.toLowerCase().includes(w.word.toLowerCase());
  if (w.box >= 2 && blank && same.length >= 2) {
    const i = w.example.toLowerCase().indexOf(w.word.toLowerCase());
    return build('Which word fits?', `${w.example.slice(0, i)}_____${w.example.slice(i + w.word.length)}`, w.word, shuffle(same).slice(0, 2).map((x) => x.word));
  }
  const cross = w.box % 2 === 0 ? 'ko' : 'en';
  const others = shuffle([...same, ...pool]).filter((x, i, a) => a.indexOf(x) === i && x[cross] !== w[cross]).slice(0, 2).map((x) => gloss(x[cross]));
  return build(w.lang === 'ko' ? '무슨 뜻일까요?' : 'What does it mean?', w.word, gloss(w[cross]), others.length === 2 ? others : [...others, ...(cross === 'ko' ? ['아주 작은 물고기', '비가 오는 날'] : ['A very small fish', 'A rainy day'])].slice(0, 2));
}
function build(ask, show, right, wrong) { const options = shuffle([right, ...wrong]); return { ask, show, options, answer: options.indexOf(right) }; }
