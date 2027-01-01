import { state, save, log } from '../store.js';
import { esc, $, $$, on, sfx, coin, confetti, toast, passes, exploreHref, pick, shuffle } from '../ui.js';
import { TOPICS, STARTERS } from '../data/essay-topics.js';
import { ESSAY_SKILLS, LETTERS, checkEssay, learn, weakest, drill, wordCount, neat } from '../engine/essay.js';
import { essayCoach, hasKey } from '../coach.js';
import { complete } from '../day.js';
import { syncSoon } from '../sync.js';
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const skillBars = () => `<ul class="eskills">${Object.entries(ESSAY_SKILLS).map(([k, s]) => { const v = state.essaySkills[k]; return `<li><span>${s.name}</span><i><b style="width:${Math.round((v?.p ?? 0) * 100)}%"></b></i></li>`; }).join('')}</ul>`;

export default function write(view, parts) {
  if (parts[0] === 'new') { let t = {}; try { t = JSON.parse(parts[1]); } catch { /* ignore */ } return t.t ? side(view, { t: String(t.t).slice(0, 300), a: String(t.a || '').slice(0, 60), b: String(t.b || '').slice(0, 60), from: t.from }) : home(view); }
  if (parts[0] === 'topic' && TOPICS[+parts[1]]) return side(view, { ...TOPICS[+parts[1]], bank: +parts[1] });
  if (parts[0] === 'essay') { const e = state.essays.find((x) => x.id === parts[1]); if (e) return e.done ? read(view, e) : editor(view, e); }
  if (parts[0] === 'gym') return gym(view, ESSAY_SKILLS[parts[1]] ? parts[1] : null);
  return home(view);
}
function home(view) {
  const done = new Set(state.essays.map((e) => e.t)), draft = state.essays.find((e) => !e.done), w = weakest(state.essaySkills);
  const fromCoach = (state.plan?.essays || []).filter((t) => !done.has(t.t)).slice(0, 3).map((t) => ({ ...t, href: `#/write/new/${encodeURIComponent(JSON.stringify(t))}`, tag: 'Picked for you' }));
  const bank = shuffle(TOPICS.map((t, i) => ({ ...t, href: `#/write/topic/${i}` })).filter((t) => !done.has(t.t))).slice(0, 6 - fromCoach.length);
  const finished = state.essays.filter((e) => e.done);
  view.innerHTML = `<div class="wrap"><section class="write-hero"><div><h1>Essay Lab</h1><p>Pick a side. Find three reasons. Make them believe you.</p>${draft ? `<a class="btn big light" href="#/write/essay/${draft.id}">Finish “${esc(draft.t)}”</a>` : ''}</div></section>
    <h2>Which would you argue?</h2><div class="topics">${[...fromCoach, ...bank].map((t) => `<a class="topic" href="${t.href}">${t.tag ? `<small>${t.tag}</small>` : ''}<b>${esc(t.t)}</b></a>`).join('')}</div>
    <div class="t-row left"><button class="btn ghost small" id="mix">Show me others</button><button class="btn ghost small" id="own">My own topic</button></div>
    <div class="two"><section><h2>Reason Gym</h2><p>Three quick questions. Today: <b>${ESSAY_SKILLS[w].name}</b>.</p><a class="btn" href="#/write/gym">Warm up</a></section><section><h2>Your writing muscles</h2>${skillBars()}</section></div>
    ${finished.length ? `<h2>Your essays</h2><ul class="rows">${finished.slice().reverse().map((e) => `<li><a href="#/write/essay/${e.id}"><small>${new Date(e.done).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })} · ${wordCount(e)} words</small><b>${esc(e.t)}</b></a></li>`).join('')}</ul>` : ''}</div>`;
  $('#mix', view).onclick = () => home(view); $('#own', view).onclick = () => side(view, { t: '', a: '', b: '' });
}
function side(view, t) {
  const open = !t.a || !t.b;
  view.innerHTML = `<div class="wrap"><a class="backl" href="#/write">← Essay Lab</a><h1>${t.t ? esc(t.t) : 'What do you want to argue about?'}</h1>
    ${open ? `<form id="sf" class="stack">${t.t ? '' : '<label>Your question<input name="t" maxlength="120" required placeholder="Should homework be shorter?"></label>'}<label>Your answer, in a few words<input name="side" maxlength="80" required placeholder="shorter homework"></label><label>What might someone else say? <small>(you can skip this)</small><input name="other" maxlength="80" placeholder="longer homework"></label><button class="btn big">Start</button></form>`
    : `<p>Which side can you find three good reasons for?</p><div class="sides"><button data-s="a">${esc(cap(t.a))}</button><span>or</span><button data-s="b">${esc(cap(t.b))}</button></div>`}</div>`;
  const go = (sd, other, title) => { const e = { id: Date.now().toString(36), t: title || t.t, side: sd, other, bank: t.bank, from: t.from, plan: {}, picks: [], parts: {}, step: 'plan', started: Date.now(), ms: 0 }; state.essays.push(e); state.essays = state.essays.slice(-120); save(); log('write', 'start', { topic: e.t, side: sd }); location.hash = `#/write/essay/${e.id}`; };
  on(view, '[data-s]', (b) => { sfx('pop'); go(b.dataset.s === 'a' ? t.a : t.b, b.dataset.s === 'a' ? t.b : t.a); });
  const f = $('#sf', view); if (f) f.onsubmit = (ev) => { ev.preventDefault(); const d = new FormData(f); go(d.get('side').trim(), (d.get('other') || '').trim(), (d.get('t') || '').trim()); };
}
const LAYOUT = [
  ['Introduction', [['hook', 'Hook', 'Make them want to read.'], ['sides', 'Two sides', 'Some people think this, others think that.'], ['opinion', 'Your opinion', 'Which side are you on?']]],
  ...[1, 2, 3].map((i) => [`Reason ${i}`, [[`r${i}`, 'Reason', 'What is good about your side?'], [`x${i}`, 'Explain', 'Why does that matter?'], [`e${i}`, 'Example', 'When did you see it? Where? Who?']]]),
  ['Conclusion', [['conc', 'Say it again', 'Your side and your reasons, in one go.'], ['end', 'Last thought', 'Leave them thinking.']]]
];
function starters(k, e) {
  const S = STARTERS, n = +k[1] - 1, fill = (s) => s.replaceAll('{A}', e.side).replaceAll('{B}', e.other || 'something else').replaceAll('{C}', e.side).replaceAll('{O}', e.other || 'the other side').replace(/\{R(\d)\}/g, (_, i) => (e.parts[`r${i}`] || '…').replace(/^(first|second|finally|next|last)[^,]*,\s*/i, '').replace(/[.!?]$/, ''));
  const l = k === 'hook' ? S.HOOKS.flatMap((h) => h[1]) : k === 'sides' ? S.SIDES : k === 'opinion' ? S.OPIN : k[0] === 'r' ? S.ORD.map((o) => o[n]) : k[0] === 'x' ? S.EXPL : k === 'end' ? S.ENDS : k === 'conc' ? S.CONC : S.EXAM.flatMap((h) => h[1]);
  return shuffle((e.other ? l : l.filter((s) => !/\{[BO]\}/.test(s))).map(fill).map(cap)).slice(0, 3);
}
function editor(view, e) {
  let t0 = Date.now(), tick;
  const keepTime = () => { e.ms += Math.min(Date.now() - t0, 600000); t0 = Date.now(); save(); };
  const plan = () => {
    const w = weakest(state.essaySkills);
    view.innerHTML = `<div class="wrap">${steps('plan')}<h1>${esc(e.t)}</h1><p>You say: <b>${esc(e.side)}</b>. What’s good about it? Two or three words each. Some boxes can stay empty.</p>
      <div class="ftmh">${Object.entries(LETTERS).map(([k, [n, ko]]) => `<label class="${e.picks.includes(k) ? 'on' : ''}"><span><b>${k}</b> ${n} <small lang="ko">${ko}</small></span><input data-k="${k}" maxlength="90" value="${esc(e.plan[k] || '')}"><button type="button" class="star" data-k="${k}" aria-pressed="${e.picks.includes(k)}">Use this</button></label>`).join('')}</div>
      <p class="tipline"><b>Today’s aim: ${ESSAY_SKILLS[w].name}.</b> ${ESSAY_SKILLS[w].tip}</p>
      ${e.bank != null ? '<button class="btn ghost small" id="peek">I’m stuck. Show one idea</button>' : ''} <button class="btn big" id="go">Write it</button></div>`;
    const ok = () => { $('#go', view).disabled = e.picks.length < 3; $('#go', view).textContent = e.picks.length < 3 ? `Choose ${3 - e.picks.length} more idea${e.picks.length === 2 ? '' : 's'}` : 'Write it'; };
    $$('.ftmh input', view).forEach((i) => { i.oninput = () => { e.plan[i.dataset.k] = i.value; if (i.value.trim().length > 2 && !e.picks.includes(i.dataset.k) && e.picks.length < 3) toggle(i.dataset.k, true); save(); }; });
    const toggle = (k, onn) => { e.picks = onn ? [...e.picks, k] : e.picks.filter((x) => x !== k); const l = $(`.star[data-k="${k}"]`, view); l.setAttribute('aria-pressed', onn); l.parentElement.classList.toggle('on', onn); ok(); save(); };
    on(view, '.star', (b) => { const k = b.dataset.k, has = e.picks.includes(k); if (!has && e.picks.length >= 3) return toast('Three is enough. Take one away first.'); if (!has && !(e.plan[k] || '').trim()) return toast('Write a few words first.'); toggle(k, !has); });
    const pk = $('#peek', view); if (pk) pk.onclick = () => { const s = TOPICS[e.bank].s.find((x) => x.c === e.side || TOPICS[e.bank].a === e.side === (x === TOPICS[e.bank].s[0])) || TOPICS[e.bank].s[0], i = [0, 1, 2, 3].find((n) => !(e.plan['FTMH'[n]] || '').trim() && !s.plan[n].startsWith('-')); if (i == null) return toast('You have them all!'); const k = 'FTMH'[i], inp = $(`input[data-k="${k}"]`, view); inp.value = s.plan[i]; inp.oninput(); e.hints = (e.hints || 0) + 1; save(); };
    $('#go', view).onclick = () => { e.step = 'write'; keepTime(); draft(); };
    ok(); window.scrollTo(0, 0);
  };
  const draft = (jump) => {
    view.innerHTML = `<div class="wrap">${steps('write')}<div class="wr-top"><h1>${esc(e.t)}</h1><button class="btn ghost small" id="clock">${e.timed ? '' : 'Play the 15-minute clock'}</button></div>
      ${LAYOUT.map(([title, rows], li) => { const n = li >= 1 && li <= 3 ? e.picks[li - 1] : null; return `<section class="para"><h2>${title}${n ? ` <small>${LETTERS[n][0]}: ${esc(e.plan[n] || '')}</small>` : ''}</h2>${rows.map(([k, n2, hint]) => `<div class="line"><label for="p-${k}">${n2} <small>${hint}</small></label><textarea id="p-${k}" data-k="${k}" rows="2">${esc(e.parts[k] || '')}</textarea><div class="sts">${starters(k, e).map((s) => `<button type="button" data-k="${k}">${esc(s)}</button>`).join('')}</div></div>`).join('')}</section>`; }).join('')}
      <div class="t-row left"><button class="btn ghost" id="back">Back to ideas</button><button class="btn big" id="chk">Check my essay</button></div></div>`;
    let tm; $$('textarea', view).forEach((a) => { const grow = () => { a.style.height = 'auto'; a.style.height = `${a.scrollHeight + 4}px`; }; grow(); a.oninput = () => { e.parts[a.dataset.k] = a.value; grow(); clearTimeout(tm); tm = setTimeout(save, 400); }; });
    on(view, '.sts button', (b) => { const a = $(`#p-${b.dataset.k}`, view), s = b.textContent.replace(/\s*…$/, ' '); a.value = a.value.trim() ? `${a.value.trim()} ${s}` : s; a.oninput(); a.focus(); });
    $('#back', view).onclick = () => { e.step = 'plan'; plan(); };
    $('#chk', view).onclick = () => { keepTime(); e.step = 'check'; check(); };
    const ck = $('#clock', view), run = () => { clearInterval(tick); tick = setInterval(() => { if (!ck.isConnected) return clearInterval(tick); const left = Math.max(0, 900 - (Date.now() - e.timed) / 1000), d = 900 - left, ph = d < 120 ? 'Ideas' : d < 240 ? 'Introduction' : d < 690 ? `Reason ${Math.min(3, 1 + Math.floor((d - 240) / 150))}` : d < 780 ? 'Conclusion' : 'Check'; ck.textContent = left ? `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} · ${ph}` : 'Time! Finish your sentence.'; }, 500); };
    ck.onclick = () => { if (e.timed) { e.timed = 0; clearInterval(tick); ck.textContent = 'Play the 15-minute clock'; } else { e.timed = Date.now(); run(); } save(); }; if (e.timed) run();
    if (jump) { const a = $(`#p-${jump}`, view); a?.scrollIntoView({ block: 'center' }); a?.focus(); } else window.scrollTo(0, 0);
  };
  const check = () => {
    clearInterval(tick);
    const c = checkEssay(e), good = c.filter((x) => x.ok).length, FIRST = { hook: 'hook', opinion: 'opinion', reason: 'r1', explain: 'x1', example: 'e1', close: 'conc', neat: Object.keys(e.parts).find((k) => !neat(e.parts[k])) || 'hook' };
    view.innerHTML = `<div class="wrap">${steps('check')}<h1>${good === c.length ? 'Every box ticked!' : `${good} of ${c.length} looking strong`}</h1><p>Read it out loud once. Your ears catch what your eyes miss.</p>
      <ul class="checks">${c.map((x) => { const n = /(?:Paragraph|Reason) (\d)/.exec(x.tip)?.[1], k = n ? FIRST[x.id][0] + n : FIRST[x.id]; return `<li class="${x.ok ? 'ok' : ''}"><b>${ESSAY_SKILLS[x.id].name}</b>${x.ok ? '' : `<span>${esc(x.tip)}</span><button class="btn ghost small" data-j="${k}">Fix it</button>`}</li>`; }).join('')}</ul>
      ${hasKey() ? '<div id="co"><button class="btn ghost" id="coach">Ask the coach for one tip</button></div>' : ''}
      <article class="paper">${full(e)}</article><div class="t-row left"><button class="btn ghost" id="ed">Keep writing</button><button class="btn big" id="fin" ${wordCount(e) < 30 ? 'disabled' : ''}>${wordCount(e) < 30 ? 'Write a bit more first' : 'I’m done'}</button></div></div>`;
    window.scrollTo(0, 0);
    on(view, '[data-j]', (b) => draft(b.dataset.j)); $('#ed', view).onclick = () => { e.step = 'write'; draft(); };
    const cb = $('#coach', view); if (cb) cb.onclick = async () => { cb.disabled = true; cb.textContent = 'Reading your essay…'; try { const r = await essayCoach(e, ESSAY_SKILLS[weakest(state.essaySkills)].name); e.coach = r; save(); log('write', 'coach', { topic: e.t, ...r }); const co = $('#co', view); if (co) { co.innerHTML = coachHtml(r) + '<button class="btn ghost small" id="cj">Work on it</button>'; $('#cj', co).onclick = () => draft(r.where); } } catch (x) { cb.disabled = false; cb.textContent = `${x.message} Try again?`; } };
    $('#fin', view).onclick = () => {
      e.done = Date.now(); e.checks = Object.fromEntries(c.map((x) => [x.id, x.ok])); c.forEach((x) => learn(state.essaySkills, x.id, x.ok)); keepTime();
      log('write', 'essay', { topic: e.t, side: e.side, words: wordCount(e), seconds: Math.round(e.ms / 1000), checks: e.checks, hints: e.hints || 0, id: e.id, text: e.parts });
      const pay = 20 + good * 5; coin(pay, `Essay finished! +${pay} ⚽`); sfx('star'); complete('write'); syncSoon(); read(view, e); confetti($('.paper', view), 30);
    };
  };
  const steps = (cur) => `<ol class="steps3">${[['plan', 'Ideas'], ['write', 'Write'], ['check', 'Check']].map(([k, n]) => `<li ${k === cur ? 'aria-current="step"' : ''}>${n}</li>`).join('')}</ol>`;
  ({ plan, write: () => draft(), check }[e.step] || plan)();
  return () => { clearInterval(tick); keepTime(); };
}
const coachHtml = (r) => `<div class="coachbox"><p><b>What works</b> ${esc(r.good)}</p><p><b>One step up</b> ${esc(r.fix)}</p></div>`;
const full = (e) => LAYOUT.map(([, rows]) => `<p>${esc(rows.map(([k]) => (e.parts[k] || '').trim()).filter(Boolean).join(' '))}</p>`).join('');
function read(view, e) {
  const note = state.plan?.essayNotes?.find((n) => n.id === e.id) || e.coach;
  view.innerHTML = `<div class="wrap"><a class="backl" href="#/write">← Essay Lab</a><article class="paper"><h1>${esc(e.t)}</h1>${full(e)}</article>${note ? coachHtml(note) : ''}
    <h2>Your writing muscles</h2>${skillBars()}
    ${passes([e.from && { area: 'times', href: `#/times/story/${e.from}`, label: 'Back to the story', sub: 'Where this idea began' }, { area: 'explore', href: exploreHref(e.side), label: `Explore ${e.side}`, sub: 'Find a fact for next time' }, { area: 'write', href: `#/write/gym/${weakest(state.essaySkills)}`, label: 'Reason Gym', sub: ESSAY_SKILLS[weakest(state.essaySkills)].name }])}</div>`;
  window.scrollTo(0, 0);
}
function gym(view, picked) {
  const sk = picked || weakest(state.essaySkills), others = Object.keys(ESSAY_SKILLS).filter((k) => k !== sk), list = [drill(sk), drill(pick(others)), drill(sk)]; let i = 0, right = 0;
  const show = () => {
    if (i >= list.length) { coin(8, null); complete('write'); log('write', 'gym', { right, of: list.length, focus: sk }); syncSoon(); view.innerHTML = `<div class="wrap done-page"><h1>${right} out of ${list.length}</h1><p>${ESSAY_SKILLS[sk].tip}</p><div class="t-row left"><a class="btn big" href="#/write">Now write one</a><button class="btn ghost" id="ag">Three more</button></div></div>`; $('#ag', view).onclick = () => gym(view); return; }
    const q = list[i];
    view.innerHTML = `<div class="wrap wq"><div class="t-top"><a class="round dark" href="#/write" aria-label="Stop">✕</a><div class="t-bar dark"><i style="width:${(i / list.length) * 100}%"></i></div></div><p class="eyebrow">${ESSAY_SKILLS[q.skill].name}</p><h1 class="long">${esc(q.q)}</h1><div class="opts one lightopts">${q.options.map((o, k) => `<button class="opt" data-k="${k}">${esc(o)}</button>`).join('')}</div><div id="wf" aria-live="polite"></div></div>`;
    let done; on(view, '.opt', (b) => { if (done) return; done = true; const ok = +b.dataset.k === q.answer; b.classList.add(ok ? 'right' : 'wrong'); $$('.opt', view)[q.answer].classList.add('right'); sfx(ok ? 'ok' : 'no'); if (ok) right++; learn(state.essaySkills, q.skill, ok, 0.15); save(); log('write', 'drill', { skill: q.skill, ok, q: q.q.slice(0, 200) }); $('#wf', view).innerHTML = `<p class="ex">${esc(q.why)}</p><button class="btn big" id="nx">Next</button>`; $('#nx', view).onclick = () => { i++; show(); }; $('#nx', view).focus({ preventScroll: true }); });
  };
  show();
}
