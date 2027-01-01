import { state, save, log } from '../store.js';
import { esc, $, on, sfx, coin, confetti, passes, exploreHref, speak, canSpeak, isKo, openSheet } from '../ui.js';
import { allWords, dueWords, wordLevel, wordQuestion, grade, keep } from '../words.js';
import { complete } from '../day.js';
import { syncSoon } from '../sync.js';
const LV = { new: ['Just met', '새 단어'], growing: ['Getting stronger', '자라는 중'], known: ['Known well', '잘 아는 단어'] };
export default function words(view, parts) {
  for (const w of state.plan?.words || []) keep(w, w.lang); // words suggested in a tune-up
  const all = allWords(), due = dueWords();
  if (parts[0] === 'go' && all.length >= 3) return practise(view, (due.length >= 3 ? due : all.sort((a, b) => a.due - b.due)).slice(0, 8));
  view.innerHTML = `<div class="wrap"><section class="word-hero"><div><h1>Word Vault</h1><p>${all.length ? `${all.length} words in two languages. ${due.length ? `<b>${due.length}</b> are ready to come back.` : 'None are due right now.'}` : 'Every word you tap in the Theo Times lands here, then comes back a few days later so you keep it.'}</p>
    ${all.length >= 3 ? '<a class="btn big light" href="#/words/go">Start a word workout</a>' : `<a class="btn big light" href="#/times">Find words in the paper</a>`}</div></section>
    ${Object.entries(LV).map(([k, [n, ko]]) => { const ws = all.filter((w) => wordLevel(w) === k); return ws.length ? `<h2>${n} <small lang="ko">${ko}</small></h2><div class="wchips">${ws.map((w) => `<button class="wchip ${k}" data-k="${esc(w.k)}" lang="${w.lang}">${esc(w.word)}</button>`).join('')}</div>` : ''; }).join('')}</div>`;
  on(view, '.wchip', (b) => { const w = state.words[b.dataset.k], s = openSheet(`<h2 lang="${w.lang}">${esc(w.word)}</h2>${canSpeak ? '<button class="btn ghost small" id="say">Hear it</button>' : ''}<dl class="defs"><dt>한국어</dt><dd lang="ko">${esc(w.ko)}</dd><dt>English</dt><dd>${esc(w.en)}</dd>${w.example ? `<dt>Example</dt><dd><i>${esc(w.example)}</i></dd>` : ''}</dl><a class="btn small" href="${exploreHref(w.word)}">Explore this word</a>`, w.word); const q = $('#say', s); if (q) q.onclick = () => speak(w.word, w.lang, 0.8); });
}
function practise(view, list) {
  let i = 0, right = 0, t;
  const show = () => {
    if (i >= list.length) return end();
    const w = list[i], q = wordQuestion(w), t0 = performance.now();
    view.innerHTML = `<div class="wrap wq"><div class="t-top"><a class="round dark" href="#/words" aria-label="Stop">✕</a><div class="t-bar dark"><i style="width:${(i / list.length) * 100}%"></i></div></div><p class="eyebrow" ${isKo(q.ask) ? 'lang="ko"' : ''}>${q.ask}</p><h1 class="${q.show.length > 24 ? 'long' : ''}" lang="${w.lang}">${esc(q.show)}</h1><div class="opts one lightopts">${q.options.map((o, k) => `<button class="opt" data-k="${k}" ${isKo(o) ? 'lang="ko"' : ''}>${esc(o)}</button>`).join('')}</div><div id="wf" aria-live="polite"></div></div>`;
    let done = false;
    on(view, '.opt', (b) => {
      if (done) return; done = true; const ok = +b.dataset.k === q.answer;
      b.classList.add(ok ? 'right' : 'wrong'); if (!ok) view.querySelectorAll('.opt')[q.answer].classList.add('right');
      sfx(ok ? 'ok' : 'no'); grade(w.k, ok); log('words', 'answer', { ok, ms: performance.now() - t0, word: w.word, lang: w.lang, box: state.words[w.k].box }); if (ok) { right++; coin(2, null); confetti(b, 6); }
      $('#wf', view).innerHTML = `${w.example ? `<p class="ex" lang="${w.lang}">${esc(w.example)}</p>` : ''}<button class="btn big" id="nx">Next</button>`; $('#nx', view).focus({ preventScroll: true });
      $('#nx', view).onclick = () => { clearTimeout(t); i++; show(); }; if (ok) t = setTimeout(() => { i++; show(); }, 1700);
    });
  };
  const end = () => { log('words', 'session', { right, of: list.length }); complete('words'); sfx('star'); coin(5, null); syncSoon(); view.innerHTML = `<div class="wrap done-page"><h1>${right} out of ${list.length} words</h1><p>${right === list.length ? 'All of them! They’ll wait longer before coming back.' : 'The tricky ones come back tomorrow.'}</p><a class="btn big" href="#/">Done</a>${passes([{ area: 'explore', href: exploreHref(list[0].word), label: `Explore “${list[0].word}”`, sub: 'See the whole story' }, { area: 'times', href: '#/times', label: 'Find more words', sub: 'In the Theo Times' }])}</div>`; };
  show();
  return () => clearTimeout(t);
}
