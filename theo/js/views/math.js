import { state, save, log } from '../store.js';
import { esc, $, $$, on, sfx, coin, confetti, pills, pick, passes, toast, openSheet, closeSheet } from '../ui.js';
import { STRANDS, TAGS } from '../engine/curriculum.js';
import { answer, answerFact, sk, status, isMastered, isOpen, isDue } from '../engine/model.js';
import { startSession, nextStep, react, rank } from '../engine/planner.js';
import { skillsWith, makeQuestion, lessonFor } from '../engine/tuneup.js';
import { isRightQ, mistakeIn, fmt } from '../math/generators-1.js';
import { ballon, celebrate, SHOP_BY_ID, DEFAULT_EQUIPPED } from '../ballon.js';
import { complete } from '../day.js';
import { syncSoon } from '../sync.js';

const PRAISE = ['Nice one!', 'Brilliant!', 'Spot on!', 'Great thinking!', 'You got it!', 'Top bins!', 'What a strike!'];
const ASK = { concept: 'Think', sense: 'Ballpark', word: 'Story', fix: 'Fix it', skill: 'Solve' };
const skills = () => skillsWith(state.plan);
const opts = (x = {}) => ({ plan: state.plan || {}, skills: skills(), grade3Start: state.grade3Start, ...x });
const STATUS = { locked: 'Later', ready: 'Ready to learn', learning: 'Learning', mastered: 'Got it', solid: 'Rock solid', review: 'Quick check due' };

export default function math(view, parts) {
  if (parts[0] === 'go') return session(view, startSession(state.math, opts(parts[1] && STRANDS[parts[1]] ? { strand: parts[1] } : {})));
  if (parts[0] === 'skill' && skills()[parts[1]]) return session(view, startSession(state.math, opts({ skill: parts[1], length: 5 })));
  const SK = skills(), m = state.math, next = rank(m, opts()).slice(0, 2), total = Object.keys(SK).length, have = Object.keys(SK).filter((id) => isMastered(m, id)).length;
  const due = Object.keys(SK).filter((id) => isDue(m, id)).length;
  view.innerHTML = `<div class="wrap">
    <section class="math-hero"><div><p class="eyebrow">About 10 questions, 10 minutes</p><h1>Today’s training</h1>
      <p>${next.length ? `Working on <b>${next.map((n) => esc(SK[n.id].name)).join('</b> and <b>')}</b>${due ? `, plus ${due} quick check${due > 1 ? 's' : ''}` : ''}.` : 'Everything is mastered. Let’s keep it sharp!'} It changes as you answer.</p>
      <a class="btn big light" href="#/math/go">Kick off</a></div>
      <div class="medal"><b>${have}</b><span>of ${total} skills yours</span></div></section>
    <h2>Or choose what to train</h2>
    <div class="strands">${Object.entries(STRANDS).map(([id, s]) => { const ids = Object.keys(SK).filter((k) => SK[k].strand === id), got = ids.filter((k) => isMastered(m, k)).length;
    return `<button class="strand" data-s="${id}"><b>${s.name}</b><small lang="ko">${s.ko}</small><em>${s.sub}</em><span class="dots" role="img" aria-label="${got} of ${ids.length} skills">${ids.map((k) => `<i class="${status(m, k)}"></i>`).join('')}</span></button>`; }).join('')}</div>
  </div>`;
  on(view, '.strand', (b) => {
    const id = b.dataset.s, ids = Object.keys(SK).filter((k) => SK[k].strand === id).sort((a, c) => SK[a].order - SK[c].order);
    openSheet(`<h2>${STRANDS[id].name} <small lang="ko">${STRANDS[id].ko}</small></h2><a class="btn big" href="#/math/go/${id}">Train this</a>
      <ul class="skilllist">${ids.map((k) => { const st = status(m, k), open = isOpen(m, k, SK) || st !== 'locked'; return `<li class="${st}"><i></i>${open ? `<a href="#/math/skill/${k}">${esc(SK[k].name)}</a>` : `<span>${esc(SK[k].name)}</span>`}<small>${STATUS[st]}</small></li>`; }).join('')}</ul>`, STRANDS[id].name);
  });
}

// A fixed list of questions (used for maths from the league table)
export const runList = (view, qs, title) => session(view, { list: qs, title, length: qs.length, asked: 0, results: [], stars: [], opts: {}, queue: [] });

function session(view, S) {
  const m = state.math, SK = skills(), asked = (state.customAsked ||= {});
  let earned = 0, timer = null, keyFn = null, closed = false, step = null;
  const kd = (e) => { if (keyFn && $('#sheet').hidden) { if (/^\d$/.test(e.key)) keyFn(e.key); else if (e.key === 'Backspace') keyFn('del'); else if (e.key === 'Enter') { e.preventDefault(); keyFn('ok'); } } };
  document.addEventListener('keydown', kd);
  document.body.classList.add('board');
  const top = () => `<div class="t-top"><a class="round" href="${S.list ? '#/sports' : '#/math'}" aria-label="Stop training">✕</a><div class="t-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${S.length}" aria-valuenow="${Math.min(S.asked, S.length)}"><i style="width:${Math.min(100, (S.asked / S.length) * 100)}%"></i></div><span class="chip">⚽ <b>${state.coins}</b></span></div>`;
  const earn = (n) => { earned += n; coin(n, null); };
  const mount = (html) => { keyFn = null; clearTimeout(timer); view.innerHTML = `<div class="tactics">${top()}${html}</div>`; window.scrollTo(0, 0); };

  function next() {
    if (closed) return;
    save();
    step = S.list ? (S.asked < S.list.length ? { type: 'q', skill: S.list[S.asked].skill, label: 'Real table', q: S.list[S.asked] } : { type: 'done' }) : nextStep(m, S);
    if (step.type === 'facts') return facts(step);
    if (step.type === 'teach') return teach(step);
    if (step.type === 'done') return finish();
    return question(step);
  }

  function facts(st) {
    let k = 0, v = '', t = performance.now(), lock = false;
    mount(`<div class="t-body keys"><div class="t-q"><p class="eyebrow">Warm-up</p><h1>Five quick facts</h1><div class="t-fact"><span id="fq"></span><span>=</span><div class="field cur" id="ff"></div></div><div class="t-dots">${st.facts.map(() => '<i></i>').join('')}</div></div>${keypad()}</div>`);
    const show = () => { [$('#fq').textContent, $('#ff').textContent, v, t, lock] = [`${st.facts[k][0]} × ${st.facts[k][1]}`, '', '', performance.now(), false]; };
    show();
    pad((key) => {
      if (lock) return;
      if (key === 'del') v = v.slice(0, -1);
      else if (key === 'ok') {
        if (!v) return;
        const [a, b] = st.facts[k], ok = +v === a * b, ms = performance.now() - t; lock = true;
        answerFact(m, a, b, ok, ms); log('math', 'fact', { ok, ms, fact: `${a}x${b}`, given: +v });
        $$('.t-dots i')[k].className = ok ? 'ok' : 'no'; sfx(ok ? 'pop' : 'no');
        if (!ok) { $('#fq').textContent = `${a} × ${b}`; $('#ff').textContent = a * b; $('#ff').classList.add('show'); }
        k++;
        setTimeout(() => { if (closed) return; $('#ff')?.classList.remove('show'); k < st.facts.length ? show() : next(); }, ok ? 180 : 1900);
        return;
      } else if (v.length < 3) v += key;
      $('#ff').textContent = v;
    });
  }

  function teach(st) {
    const pages = lessonFor(st.skill, state.plan);
    if (!pages) { sk(m, st.skill).taught = true; return next(); }
    let p = 0;
    const draw = () => {
      const pg = pages[p], last = p === pages.length - 1;
      mount(`<div class="t-teach"><p class="eyebrow">Let’s look at it · ${esc(SK[st.skill].name)}</p><div class="pt-pic">${pg.pic ? pg.pic() : ''}</div><p class="t-text">${esc(pg.text)}</p>
        <div class="t-row">${p ? '<button class="btn ghost" id="bk">Back</button>' : ''}<button class="btn big light" id="nx">${last ? 'Let’s try it' : 'Next'}</button></div></div>`);
      if (p) $('#bk').onclick = () => { p--; draw(); };
      $('#nx').onclick = () => { sfx('pop'); if (!last) { p++; return draw(); } const t = SK[st.skill].teach; for (const id of Object.keys(SK)) if (SK[id].teach === t) sk(m, id).taught = true; log('math', 'lesson', { skill: st.skill }); next(); };
    };
    draw();
  }

  function question(st) {
    const q = st.q || makeQuestion(st.skill, state.plan, asked), t0 = performance.now();
    let area = '';
    if (q.type === 'choice') area = `<div class="opts ${q.options.some((o) => String(o).length > 22) ? 'one' : ''}">${q.options.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>`;
    else if (q.type === 'num') area = `<div class="entry"><div class="field cur" data-f="0"></div>${q.unit ? `<span>${esc(q.unit)}</span>` : ''}</div>${keypad()}`;
    else if (q.type === 'multi') area = `<div class="multi">${q.fields.map((f, i) => `<button type="button" class="mrow"><span>${esc(f)}</span><div class="field ${i ? '' : 'cur'}" data-f="${i}"></div></button>`).join('')}</div>${keypad()}`;
    else area = `<div class="linebox"><svg viewBox="0 0 1000 130" aria-label="Number line. Tap to place your answer."><line x1="40" y1="60" x2="960" y2="60" stroke="#fff" stroke-width="5"/>${(q.ticks === 0 ? [0, 10] : [...Array(11).keys()]).map((k) => `<line x1="${40 + k * 92}" y1="${k % 5 ? 48 : 40}" x2="${40 + k * 92}" y2="${k % 5 ? 72 : 80}" stroke="#fff" stroke-width="4"/>`).join('')}${(q.labels || [0, q.max / 2, q.max].map(fmt)).map((v, k) => `<text x="${40 + k * 460}" y="116" text-anchor="middle" fill="#FFD86B" font-size="32" font-family="Jua">${esc(v)}</text>`).join('')}<circle id="mk" cx="-50" cy="60" r="17" fill="#FF9AC4"/><circle id="tr" cx="-50" cy="60" r="12" fill="#5ED3C7"/></svg><button class="btn big light" id="lok" disabled>That’s my answer</button></div>`;
    const typed = q.type === 'num' || q.type === 'multi';
    mount(`<div class="t-body ${typed ? 'keys' : ''}"><div class="t-q"><p class="eyebrow">${esc(st.label || 'Training')} · ${esc(SK[q.skill]?.name || '')}</p><h1 class="${q.q.length < 24 ? 'short' : ''}">${esc(q.q)}</h1>${q.note ? `<p class="t-note">${esc(q.note)}</p>` : ''}${q.pic ? `<div class="pt-pic">${q.pic}</div>` : ''}${q.timed ? '<div class="t-timer"><i></i></div>' : ''}</div><div class="t-a">${area}</div></div>`);
    let doneQ = false;
    const submit = (v) => {
      if (doneQ || closed) return;
      doneQ = true; keyFn = null; clearTimeout(timer);
      const ok = isRightQ(q, v), ms = performance.now() - t0, tag = mistakeIn(q, v), ch = answer(m, q, ok, { ms, tag, skills: SK });
      if (S.list) { S.asked++; S.results.push({ skill: q.skill, ok, tag }); if (ch.newlyMastered) S.stars.push(q.skill); } else react(m, S, st, ok, tag, ch);
      log('math', 'answer', { skill: q.skill, ok, ms, tag, q: q.q.slice(0, 240), given: q.type === 'choice' ? q.options[v] : v, right: q.type === 'choice' ? q.options[q.answer] : q.answer, why: st.why, p: +ch.after.toFixed(2), custom: q.custom || undefined });
      if (ok) earn(5);
      feedback(q, ok, v, tag, ch);
    };
    if (q.timed) { const b = $('.t-timer i'); requestAnimationFrame(() => { b.style.transition = `width ${q.timed}s linear`; b.style.width = 0; }); timer = setTimeout(() => submit(null), q.timed * 1000); }
    if (q.type === 'choice') on(view, '.opt', (b) => { b.classList.add('sel'); submit(+b.dataset.i); });
    if (typed) {
      const fs = $$('.field', view), vals = fs.map(() => ''); let cur = 0;
      const paint = () => fs.forEach((f, i) => { f.textContent = vals[i]; f.classList.toggle('cur', i === cur); });
      $$('.mrow', view).forEach((r, i) => { r.onclick = () => { cur = i; paint(); }; });
      pad((k) => {
        if (k === 'del') vals[cur] = vals[cur].slice(0, -1);
        else if (k === 'ok') { if (!vals[cur]) return; if (cur < fs.length - 1) cur++; else { const gap = vals.indexOf(''); if (gap >= 0) cur = gap; else return submit(q.type === 'num' ? +vals[0] : vals.map(Number)); } } else if (vals[cur].length < 7) vals[cur] += k;
        paint();
      });
    }
    if (q.type === 'line') {
      let v = null; const s = $('.linebox svg');
      s.addEventListener('pointerdown', (e) => { if (doneQ) return; const r = s.getBoundingClientRect(), x = Math.max(40, Math.min(960, ((e.clientX - r.left) / r.width) * 1000)); $('#mk').setAttribute('cx', x); v = Math.round(((x - 40) / 920) * q.max); $('#lok').disabled = false; sfx('pop'); });
      $('#lok').onclick = () => { if (v == null) return; $('#tr').setAttribute('cx', 40 + (q.answer / q.max) * 920); submit(v); };
    }
  }

  function feedback(q, ok, v, tag, ch) {
    sfx(ok ? 'ok' : 'no');
    const d = document.createElement('div');
    d.className = `fb ${ok ? 'good' : 'bad'}`; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', ok ? 'Right' : 'Not yet');
    d.innerHTML = `<div class="fb-card"><h2>${ok ? pick(PRAISE) : v == null ? 'Time’s up' : 'Not yet'}</h2>${ok ? `<p class="t-note">+5 ⚽${ch.newlyMastered ? ` · New skill: ${esc(SK[q.skill].name)}!` : ''}</p>` : `${tag && TAGS[tag] ? `<p class="t-note">${esc(TAGS[tag].tip)}</p>` : ''}<p class="ans">Answer: <b>${answerText(q)}</b></p>${q.picAfter ? `<div class="pt-pic">${q.picAfter}</div>` : ''}<p>${esc(q.explain)}</p>`}<button class="btn big light">${ok ? 'Next' : 'Got it'}</button></div>`;
    $('.tactics', view).append(d);
    let gone = false; const go = () => { if (!gone) { gone = true; next(); } };
    const b = $('button', d); b.onclick = go; b.focus({ preventScroll: true });
    if (ok) { confetti($('.fb-card', d), ch.newlyMastered ? 30 : 8); setTimeout(() => { if (d.isConnected) go(); }, ch.newlyMastered ? 2600 : 1300); }
  }

  function finish() {
    const right = S.results.filter((r) => r.ok).length, n = S.results.length, rested = (S.resting || []).filter((id) => SK[id]);
    m.sessions++; if (!S.list) m.lastStrands = [...(m.lastStrands || []), ...new Set(S.results.map((r) => SK[r.skill].strand))].slice(-4);
    earn(20); log('math', 'session', { asked: n, right, stars: S.stars, strand: S.opts.strand || null, skillPicked: S.opts.skill || null, from: S.list ? 'table' : 'training', seconds: S.startedAt ? Math.round((Date.now() - S.startedAt) / 1000) : null });
    document.body.classList.remove('board');
    const nx = rank(m, opts()).find((r) => !(S.resting || []).includes(r.id)), missed = [...new Set(S.results.filter((r) => !r.ok).map((r) => r.skill))].filter((id) => !rested.includes(id) && !S.stars.includes(id));
    view.innerHTML = `<div class="wrap done-page"><div class="done-top"><div id="bb">${ballon({ equipped: { ...DEFAULT_EQUIPPED, ...state.equipped }, size: 150 })}</div><div><h1>Full time! ${right} out of ${n}</h1><p class="plus">+${earned} ⚽</p>
      ${S.stars.length ? `<p>New skills: <b>${S.stars.map((id) => esc(SK[id].name)).join(', ')}</b></p>` : ''}
      ${missed.length ? `<p>You’ll see <b>${missed.slice(0, 2).map((id) => esc(SK[id].name)).join('</b> and <b>')}</b> again soon, so it sticks.</p>` : ''}
      ${rested.length ? `<p><b>${esc(SK[rested[0]].name)}</b> is taking a rest. We’ll build up to it another day.</p>` : ''}
      <div class="t-row"><a class="btn big" href="#/">Done</a><button class="btn ghost" id="again">${S.list ? 'More from the table' : nx ? `Next up: ${esc(SK[nx.id].name)}` : 'Train again'}</button></div></div></div>
      ${passes([{ area: 'sports', href: '#/sports/math', label: 'Use it on the real table', sub: 'Points, goals and gaps' }, { area: 'explore', href: `#/explore/${encodeURIComponent({ frac: 'fraction', shape: 'angle', measure: 'history of clocks', div: 'division' }[SK[S.results[0]?.skill]?.strand] || 'multiplication')}`, label: 'Where is this in real life?', sub: 'See it in the Explorer' }])}</div>`;
    sfx('star'); confetti($('.done-top', view), 26); pills();
    setTimeout(() => celebrate($('#bb .ballon'), SHOP_BY_ID[state.equipped?.celebrate || DEFAULT_EQUIPPED.celebrate].cel), 300);
    $('#again').onclick = () => { if (S.list) location.hash = `#/sports/math/${Date.now()}`; else { cleanup(); session(view, startSession(m, opts(S.opts.strand ? { strand: S.opts.strand } : {}))); } };
    complete(S.list ? 'sports' : 'math'); if (S.list) state.areas.math && (state.areas.math.last = Date.now());
    save(); syncSoon();
  }
  function pad(fn) { keyFn = fn; on(view, '.pad button', (b) => { sfx('pop'); fn(b.dataset.k); }); }
  const cleanup = () => { closed = true; clearTimeout(timer); document.removeEventListener('keydown', kd); document.body.classList.remove('board'); closeSheet(); save(); };
  live = cleanup;
  next();
  return () => live();
}
let live = () => {};
const keypad = () => `<div class="pad">${[7, 8, 9, 4, 5, 6, 1, 2, 3].map((n) => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="del" aria-label="Delete">⌫</button><button data-k="0">0</button><button data-k="ok" class="ok">OK</button></div>`;
function answerText(q) {
  if (q.type === 'choice') return esc(q.options[q.answer]);
  if (q.type === 'multi') return q.fields.map((f, i) => `${esc(f)} ${esc(fmt(q.answer[i]))}`).join(q.fields.some((f) => /=\s*$/.test(f)) ? '<br>' : ', ');
  if (q.ansText) return esc(q.ansText);
  if (q.type === 'line') return q.labels ? 'the green dot' : `${fmt(q.answer)} (the green dot)`;
  return esc(fmt(q.answer)) + (q.unit ? ` ${esc(q.unit)}` : '');
}
