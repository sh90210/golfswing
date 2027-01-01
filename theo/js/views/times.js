import { state, save, log, interest, today } from '../store.js';
import { esc, $, $$, on, toast, coin, sfx, speak, hush, canSpeak, shuffle, openSheet, passes, exploreHref, confetti } from '../ui.js';
import { getIndex, getEdition, visible, story } from '../times-data.js';
import { keep, dueWords } from '../words.js';
import { complete } from '../day.js';
import { syncSoon } from '../sync.js';

const COLORS = { nature: '#1f7d48', 자연: '#1f7d48', animals: '#1f7d48', 동물: '#1f7d48', science: '#1f5fc9', 과학: '#1f5fc9', space: '#283593', 우주: '#283593', earth: '#8a5a2b', 지구: '#8a5a2b', weather: '#0c7c7c', 날씨: '#0c7c7c', world: '#b83f0c', 세계: '#b83f0c', korea: '#b3245a', 한국: '#b3245a', 사회: '#b3245a', culture: '#7a4cc2', 문화: '#7a4cc2', money: '#8f5d12', 경제: '#8f5d12', tech: '#495057', 기술: '#495057', sports: '#c9321f', 스포츠: '#c9321f', health: '#2b7a38', 건강: '#2b7a38' };
const color = (s) => COLORS[String(s || '').toLowerCase()] || '#1f5fc9';
const T = {
  en: { quiz: 'Quick quiz', think: 'What do you think?', idea: 'Big Idea', read: 'Read to me', stop: 'Stop', hint: 'Tap a blue word to keep it in your Word Vault.', min: 'min read', from: 'From', ph: 'Write your answer…', saved: 'Saved', tru: 'True', fals: 'False', next: 'Next story', back: 'Front page', how: 'How was this story?', easy: 'Too easy', right: 'Just right', hard: 'Too hard', more: 'More like this', thanks: 'Thanks! That helps pick better stories.' },
  ko: { quiz: '퀴즈', think: '생각해 보기', idea: '큰 생각', read: '읽어 줘', stop: '멈춤', hint: '파란 단어를 누르면 단어 금고에 들어가요.', min: '분 읽기', from: '출처', ph: '생각을 적어 보세요…', saved: '저장됨', tru: '맞아요', fals: '아니에요', next: '다음 기사', back: '첫 화면', how: '이 기사 어땠어요?', easy: '쉬웠어요', right: '딱 좋아요', hard: '어려웠어요', more: '이런 기사 더!', thanks: '고마워요! 더 좋은 기사를 고르는 데 도움이 돼요.' }
};
function rich(s, words = {}) {
  return esc(s).replace(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/g, (_, w, k) => { const key = k && words[k] ? k : w; return `<button class="w0" ${words[key] ? `data-k="${esc(key)}"` : `data-g="${esc(k || '')}"`}>${w}</button>`; }).replace(/(<button class="w0"[^>]*>[^<]{1,24}<\/button>)([.,!?;:)”’…]+)/g, '<span class="nb">$1$2</span>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
}
const plain = (s) => String(s ?? '').replace(/\[\[([^|\]]+)\|[^\]]+\]\]/g, '$1').replace(/\[\[|\]\]|\*\*/g, '');
const dateLine = (d) => { const x = new Date(d + 'T12:00:00+09:00'), o = { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }; return `${x.toLocaleDateString('en-US', o)} · ${x.toLocaleDateString('ko-KR', o)}`; };
const tabs = (cur) => `<nav class="tabs">${[['', 'Today', '오늘'], ['past', 'Past papers', '지난 신문'], ['ideas', 'Big Ideas', '큰 생각']].map(([k, n, ko]) => `<a href="#/times${k ? '/' + k : ''}" ${cur === k ? 'aria-current="page"' : ''}>${n} <small lang="ko">${ko}</small></a>`).join('')}</nav>`;

export default async function times(view, parts) {
  view.innerHTML = '<div class="wrap"><p class="soft">Opening the paper…</p></div>';
  try {
    if (parts[0] === 'story') return await storyPage(view, parts[1], parts[2]);
    if (parts[0] === 'ideas') return ideas(view);
    if (parts[0] === 'past') return await past(view);
    return await front(view, parts[0] === 'paper' ? parts[1] : null);
  } catch { view.innerHTML = `<div class="wrap empty">${tabs('')}<h1>The paper didn’t arrive</h1><p>Check the internet and try again. <span lang="ko">신문을 불러오지 못했어요.</span></p></div>`; }
}
async function front(view, date) {
  const idx = await getIndex(); if (!idx.editions.length) throw 0;
  const d = date || idx.editions[0].date, e = await getEdition(d), list = visible(e);
  view.innerHTML = `<div class="wrap">${tabs(date ? 'past' : '')}<p class="eyebrow">${esc(dateLine(d))}</p><h1>The Theo Times</h1>
    <div class="cards">${list.map((s) => { const p = state.times.stories[`${d}/${s.id}`]; return `<a class="scard" href="#/times/story/${d}/${encodeURIComponent(s.id)}" lang="${s.lang}" style="--c:${color(s.section)}"><div class="band" aria-hidden="true">${esc(s.emoji || '📰')}</div><div class="in"><p class="eyebrow">${esc(s.section)} · ${s.lang === 'ko' ? '한국어' : 'English'}${p?.quizDone ? ' · ✓' : ''}</p><h2>${esc(s.title)}</h2><p>${esc(s.teaser || '')}</p></div></a>`; }).join('')}</div>
    <div class="two">${e.word ? `<section class="wotd"><p class="eyebrow">Word of the day</p><h2>${esc(e.word.word)}</h2><p class="soft">${esc([e.word.say, e.word.other].filter(Boolean).join(' · '))}</p><p>${esc(e.word.meaning)}</p><p><i>${esc(e.word.example || '')}</i></p></section>` : ''}${e.fact ? `<section class="fact" lang="${e.fact.lang === 'ko' ? 'ko' : 'en'}"><h2>${esc(e.fact.title || 'Did you know?')}</h2><p>${esc(e.fact.text)}</p></section>` : ''}</div></div>`;
}
async function past(view) { const idx = await getIndex(); view.innerHTML = `<div class="wrap">${tabs('past')}<h1>Past papers</h1><ul class="rows">${idx.editions.slice(0, 40).map((x) => `<li><a href="#/times/paper/${esc(x.date)}"><small>${esc(dateLine(x.date))}</small><b>${esc(x.headline || '')}</b></a></li>`).join('')}</ul></div>`; }
function ideas(view) {
  const all = Object.entries(state.times.ideas).sort((a, b) => (a[1].date < b[1].date ? 1 : -1));
  view.innerHTML = `<div class="wrap">${tabs('ideas')}<h1>Big Ideas</h1><p class="soft">${all.length ? `${all.length} collected so far.` : 'Finish a story’s quiz to collect its Big Idea.'}</p><div class="rows">${all.map(([id, x]) => `<details lang="${x.lang}" data-id="${esc(id)}"><summary>${esc(x.title)}</summary>${(x.text || []).map((p) => `<p>${rich(p, x.words)}</p>`).join('')}<a class="btn small" href="${exploreHref(x.title)}">${x.lang === 'ko' ? '더 탐험하기' : 'Explore this'}</a></details>`).join('')}</div></div>`;
  $$('details', view).forEach((d) => { const x = state.times.ideas[d.dataset.id]; on(d, '.w0', (b) => wordSheet(b, x.words || {}, x.lang)); });
}
function wordSheet(b, words, lang, st) {
  const w = words[b.dataset.k], shown = b.textContent, name = w?.word || b.dataset.k || shown;
  const fresh = w && keep(w, lang);
  log('times', 'word', { word: name, lang, story: st });
  const s = openSheet(`<h2 lang="${lang}">${esc(name)}</h2>${w?.say ? `<p class="soft">${esc(w.say)}</p>` : ''}${canSpeak ? '<button class="btn ghost small" id="say">Hear it</button>' : ''}
    ${w ? `<dl class="defs"><dt>한국어</dt><dd lang="ko">${esc(w.ko)}</dd><dt>English</dt><dd>${esc(w.en)}</dd>${w.example ? `<dt>Example</dt><dd><i lang="${lang}">${esc(w.example)}</i></dd>` : ''}</dl>` : `<p lang="${lang === 'ko' ? 'en' : 'ko'}">${esc(b.dataset.g)}</p>`}
    <p class="kept">${fresh ? 'Kept in your Word Vault. It will come back to play.' : w ? 'Already in your Word Vault.' : ''}</p><a class="btn small" href="${exploreHref(name)}">Explore this word</a>`, name);
  const q = $('#say', s); if (q) q.onclick = () => speak(name, lang, 0.8);
}
async function storyPage(view, d, id) {
  const e = await getEdition(d), list = visible(e), s = list.find((x) => x.id === id);
  if (!s) { location.hash = '#/times'; return; }
  const t = T[s.lang] || T.en, p = story(d, id), nx = list[list.indexOf(s) + 1], t0 = Date.now(), key = `${d}/${id}`;
  view.innerHTML = `<article class="wrap story" lang="${s.lang === 'ko' ? 'ko' : 'en'}" style="--c:${color(s.section)}"><a class="backl" href="#/times">← ${t.back}</a>
    <p class="eyebrow">${esc(s.section)}${s.place ? ` · ${esc(s.place)}` : ''} · ${esc(s.minutes || 3)}${s.lang === 'ko' ? '' : ' '}${t.min}</p><h1>${esc(s.title)}</h1>
    <div class="heroband" aria-hidden="true">${esc(s.emoji || '📰')}${s.emoji2 ? ` ${esc(s.emoji2)}` : ''}</div>
    <div class="t-row left">${canSpeak ? `<button class="btn ghost small" id="read">${t.read}</button>` : ''}<span class="soft">${t.hint}</span></div>
    <div class="body">${s.paragraphs.map((x) => `<p>${rich(x, s.words)}</p>`).join('')}</div>
    ${s.idea ? `<section class="idea"><p class="eyebrow">${t.idea}</p><h2>${esc(s.idea.title)}</h2>${(s.idea.text || []).map((x) => `<p>${rich(x, s.words)}</p>`).join('')}<div id="act"></div></section>` : ''}
    <section class="quiz"><h2>${t.quiz}</h2>${s.quiz.map((q, i) => `<div class="q" data-i="${i}"><p>${i + 1}. ${esc(q.q)}</p><div class="qopts">${q.options.map((o, k) => `<button class="qo" data-k="${k}">${esc(o)}</button>`).join('')}</div>${q.why ? `<p class="why">${esc(q.why)}</p>` : ''}</div>`).join('')}</section>
    <div id="after"></div>
    ${s.think ? `<section class="think"><h2>${t.think}</h2><p>${esc(s.think)}</p><textarea id="think" rows="4" aria-label="${t.think}" placeholder="${t.ph}">${esc(state.times.think[key] || '')}</textarea><p class="soft" id="saved" aria-live="polite"></p></section>` : ''}
    ${s.sources?.length ? `<p class="soft">${t.from}: ${s.sources.map((x) => (/^https:\/\//.test(x.url || '') ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name))).join(', ')}</p>` : ''}
    ${nx ? `<a class="btn" href="#/times/story/${d}/${encodeURIComponent(nx.id)}">${t.next}: ${esc(nx.title)}</a>` : ''}</article>`;
  on(view, '.w0', (b) => wordSheet(b, s.words || {}, s.lang, key));
  const rd = $('#read', view); let talking = false;
  if (rd) rd.onclick = () => { if (talking) { hush(); talking = false; rd.textContent = t.read; return; } const u = speak([s.title, ...s.paragraphs].map(plain).join('\n'), s.lang); talking = true; rd.textContent = t.stop; u.onend = () => { talking = false; rd.textContent = t.read; }; log('times', 'listen', { story: key }); };

  const after = () => {
    const ko = s.lang === 'ko', box = $('#after', view); if (!box) return;
    box.innerHTML = `${p.felt ? '' : `<section class="felt"><h2>${t.how}</h2><div class="qopts">${[['easy', t.easy], ['right', t.right], ['hard', t.hard]].map(([k, n]) => `<button class="qo" data-f="${k}">${n}</button>`).join('')}<button class="qo" data-f="more">♥ ${t.more}</button></div></section>`}
      ${passes([s.idea && { area: 'explore', href: exploreHref(s.idea.title), label: s.idea.title, sub: ko ? '더 깊이 탐험하기' : 'Explore the Big Idea' },
    s.think && { area: 'write', href: `#/write/new/${encodeURIComponent(JSON.stringify({ t: s.think, from: key }))}`, label: ko ? '내 생각을 글로 쓰기' : 'Turn your opinion into an essay', sub: ko ? '이유 세 가지와 함께' : 'With three good reasons' },
    /^(sports|스포츠)$/i.test(s.section) ? { area: 'sports', href: '#/sports/math', label: ko ? '진짜 순위표로 수학 하기' : 'Play with the real table', sub: ko ? '승점과 골' : 'Points and goals' } : { area: 'words', href: '#/words/go', label: ko ? '단어 연습' : 'Practise your words', sub: `${dueWords().length} ${ko ? '개 준비됨' : 'ready'}` }], ko ? '이어서 해 보기' : 'Pass it on')}`;
    on(box, '[data-f]', (b) => { const f = b.dataset.f; if (f === 'more') { interest(s.section, 2); b.classList.add('right'); b.disabled = true; } else { p.felt = f; const r = (state.read[s.lang] ||= { n: 0, p: 0.6 }); r.p = Math.max(0.05, Math.min(0.98, r.p + (f === 'easy' ? 0.06 : f === 'hard' ? -0.08 : 0))); $$('[data-f]', box).forEach((x) => { if (x.dataset.f !== 'more') x.disabled = true; }); b.classList.add('right'); } save(); log('times', 'felt', { story: key, felt: f, section: s.section, lang: s.lang }); toast(t.thanks); });
  };
  const finish = () => {
    if (p.quizDone || !s.quiz.every((_, i) => p.quiz[i]?.done)) return;
    p.quizDone = true;
    const r = (state.read[s.lang] ||= { n: 0, p: 0.6 }); r.n++; r.p += (p.right / s.quiz.length - r.p) * 0.25; // share right first time, recent stories count more
    if (s.idea?.id && !state.times.ideas[s.idea.id]) {
      const used = {}; (s.idea.text || []).join(' ').replace(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/g, (_, w, k) => { const x = k && s.words?.[k] ? k : w; if (s.words?.[x]) used[x] = s.words[x]; });
      state.times.ideas[s.idea.id] = { title: s.idea.title, text: s.idea.text, date: d, storyId: id, lang: s.lang, words: used };
      toast(s.lang === 'ko' ? `큰 생각을 모았어요: ${s.idea.title}` : `New Big Idea: ${s.idea.title}`);
    }
    if (list.every((x) => state.times.stories[`${d}/${x.id}`]?.quizDone) && !state.times.bonus[`paper-${d}`]) { state.times.bonus[`paper-${d}`] = true; setTimeout(() => coin(10, 'Whole paper done! +10 ⚽'), 1500); }
    log('times', 'story', { story: key, lang: s.lang, section: s.section, right: p.right, of: s.quiz.length, ok: p.right === s.quiz.length, ms: Date.now() - t0 });
    interest(s.section, 1); sfx('star'); complete('times'); save(); after(); syncSoon();
  };
  $$('.q', view).forEach((el) => {
    const i = +el.dataset.i, q = s.quiz[i], btn = $$('.qo', el);
    if (p.quiz[i]?.done) { el.classList.add('done'); btn[q.answer].classList.add('right'); }
    btn.forEach((b) => { b.onclick = () => {
      const c = (p.quiz[i] ||= { done: false, miss: false }); if (c.done) return;
      if (+b.dataset.k === q.answer) { b.classList.add('right'); el.classList.add('done'); c.done = true; if (!c.miss) { p.right++; sfx('coin'); coin(3); confetti(b, 6); } else sfx('ok'); log('times', 'quiz', { story: key, ok: !c.miss, q: q.q, lang: s.lang }); save(); finish(); }
      else { b.classList.add('wrong'); b.disabled = true; c.miss = true; sfx('no'); save(); }
    }; });
  });
  const ta = $('#think', view); let tm, logged = false;
  if (ta) { ta.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { state.times.think[key] = ta.value; save(); $('#saved', view) && ($('#saved', view).textContent = ta.value ? t.saved : ''); }, 500); }; ta.onchange = () => { state.times.think[key] = ta.value; save(); if (ta.value.trim().length > 10 && !logged) { logged = true; log('times', 'think', { story: key, lang: s.lang, words: ta.value.trim().split(/\s+/).length, text: ta.value.slice(0, 600) }); } }; }
  const act = $('#act', view);
  if (act && s.idea?.activity) activity(act, s.idea.activity, t, p, () => { if (!p.act) { p.act = true; save(); coin(3); } });
  if (p.quizDone) after();
  return () => { hush(); clearTimeout(tm); if (ta) { state.times.think[key] = ta.value; save(); } };
}
function activity(el, a, t, p, done) {
  if (a.type === 'order') {
    const ord = p.act ? a.items.map((_, i) => i) : shuffle(a.items.map((_, i) => i)); let n = 0;
    el.innerHTML = `<p><b>${esc(a.prompt)}</b></p><div class="ord">${ord.map((i) => `<button class="qo ${p.act ? 'right' : ''}" data-i="${i}">${p.act ? `${i + 1}. ` : ''}${esc(a.items[i])}</button>`).join('')}</div><p class="msg" aria-live="polite">${p.act ? esc(a.done || '✓') : ''}</p>`;
    if (!p.act) on(el, '.qo', (b) => { if (b.classList.contains('right')) return; if (+b.dataset.i === n) { b.classList.add('right'); b.textContent = `${n + 1}. ${a.items[n]}`; sfx('pop'); if (++n === a.items.length) { $('.msg', el).textContent = a.done || '🎉'; done(); } } else { b.classList.add('wrong'); setTimeout(() => b.classList.remove('wrong'), 600); } });
    return;
  }
  const tf = a.type === 'truefalse', ch = tf ? [t.tru, t.fals] : a.choices, ans = (it) => (tf ? (it.answer ? t.tru : t.fals) : it.answer); let n = 0;
  el.innerHTML = `<p><b>${esc(a.prompt)}</b></p>${a.items.map((it, i) => `<div class="srt ${p.act ? 'done' : ''}" data-i="${i}"><p>${esc(it.text)}</p><div class="qopts">${ch.map((c) => `<button class="qo ${p.act && c === ans(it) ? 'right' : ''}">${esc(c)}</button>`).join('')}</div>${it.why ? `<p class="why">${esc(it.why)}</p>` : ''}</div>`).join('')}<p class="msg" aria-live="polite">${p.act ? esc(a.done || '✓') : ''}</p>`;
  $$('.srt', el).forEach((r) => on(r, '.qo', (b) => { if (r.classList.contains('done')) return; if (b.textContent === ans(a.items[+r.dataset.i])) { b.classList.add('right'); r.classList.add('done'); sfx('pop'); if (++n === a.items.length) { $('.msg', el).textContent = a.done || '🎉'; done(); } } else { b.classList.add('wrong'); sfx('no'); } }));
}
