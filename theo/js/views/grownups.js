import { state, save, allEvents, clearEvents, replaceState, wipe, log } from '../store.js';
import { esc, $, $$, on, toast } from '../ui.js';
import { STRANDS, TAGS, schoolTerm } from '../engine/curriculum.js';
import { status, hotTags, isMastered, peek } from '../engine/model.js';
import { preview } from '../engine/planner.js';
import { skillsWith, cleanPlan } from '../engine/tuneup.js';
import { week, buildReport, AREA } from '../report.js';
import { ESSAY_SKILLS, wordCount } from '../engine/essay.js';
import { getCfg, setCfg, hasKey, MODELS } from '../coach.js';
import { clearSearches } from './explore.js';
import { draftTuneup, applyDraft } from '../tuner.js';
import * as net from '../sync.js';
const TABS = { '': 'This week', skills: 'Math map', tuneup: 'Tune-up', writing: 'Writing', settings: 'Settings' };
const ST = { locked: 'Later', ready: 'Ready', learning: 'Learning', mastered: 'Has it', solid: 'Solid', review: 'Review due' };
const date = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default async function grownups(view, parts) {
  const tab = TABS[parts[0]] ? parts[0] : '', SK = skillsWith(state.plan), m = state.math;
  const shell = (html) => { view.innerHTML = `<div class="wrap gu"><h1>Grown-ups <small lang="ko">어른용</small></h1><nav class="tabs">${Object.entries(TABS).map(([k, n]) => `<a href="#/grownups${k ? '/' + k : ''}" ${k === tab ? 'aria-current="page"' : ''}>${n}${k === 'tuneup' && state.draftPlan ? ' •' : ''}</a>`).join('')}</nav>${html}</div>`; };
  if (tab === 'skills') {
    const term = schoolTerm(new Date(), state.grade3Start), units = [...new Set(Object.values(SK).map((s) => s.kr).filter(Boolean))].sort();
    shell(`<p>How sure the app is that each skill has stuck. School now: ${term.now}${term.vacation ? ` (vacation), next ${term.next}` : ''}.</p>
      <p class="legend">${Object.entries(ST).map(([k, n]) => `<span><i class="${k}"></i>${n}</span>`).join('')}</p>
      ${Object.entries(STRANDS).map(([id, s]) => `<section><h2>${s.name} <small lang="ko">${s.ko}</small></h2><div class="tblwrap"><table class="gt"><thead><tr><th>Skill</th><th>School unit</th><th>Status</th><th>Sure</th><th>Right</th></tr></thead><tbody>${Object.values(SK).filter((k) => k.strand === id).map((k) => { const p = peek(m, k.id), st = k.custom ? (isMastered(m, k.id) ? 'mastered' : p.n ? 'learning' : 'ready') : status(m, k.id); return `<tr><td>${esc(k.name)}${k.custom ? ' <small>(added)</small>' : ''}</td><td lang="ko">${esc(k.kr || '–')}</td><td><i class="dot ${st}"></i>${ST[st]}</td><td>${p.n || p.p > 0.3 ? `${Math.round(p.p * 100)}%` : '–'}</td><td>${p.n ? `${p.right}/${p.n}` : '–'}</td></tr>`; }).join('')}</tbody></table></div></section>`).join('')}
      <h2>By school unit</h2><div class="tblwrap"><table class="gt"><tbody>${units.map((u) => { const l = Object.values(SK).filter((s) => s.kr === u); return `<tr><td lang="ko">${esc(u)}</td><td>${l.filter((s) => isMastered(m, s.id)).length} of ${l.length} skills</td></tr>`; }).join('')}</tbody></table></div>`);
    return;
  }
  if (tab === 'writing') {
    const l = state.essays.filter((e) => e.done).reverse();
    shell(`<ul class="eskills">${Object.entries(ESSAY_SKILLS).map(([k, s]) => `<li><span>${s.name}</span><i><b style="width:${Math.round((state.essaySkills[k]?.p ?? 0) * 100)}%"></b></i></li>`).join('')}</ul><p class="soft">Simple checks made by the app (length, “because”, a real time or place). They show practice habits, not a grade.</p>
      ${l.length ? l.map((e) => `<details><summary>${esc(e.t)} <small>${date(e.done)}, ${wordCount(e)} words, ${Math.max(1, Math.round(e.ms / 60000))} min</small></summary>${Object.values(e.parts).map((p) => `<p>${esc(p)}</p>`).join('')}</details>`).join('') : '<p>No finished essays yet.</p>'}
      <h2>What he thinks about the news</h2>${Object.entries(state.times.think).filter(([, t]) => t).slice(-15).reverse().map(([k, t]) => `<p><small>${esc(k)}</small><br>${esc(t)}</p>`).join('') || '<p>Nothing written yet.</p>'}`);
    return;
  }
  if (tab === 'tuneup') return tuneup(view, shell, SK);
  if (tab === 'settings') return settings(view, shell);
  const ev = await allEvents(), w = week(ev), hot = hotTags(m);
  const cnt = (a) => w.ev.filter((e) => e.area === a && ['session', 'story', 'essay', 'search', 'gym'].includes(e.kind)).length;
  shell(`${state.draftPlan ? '<p class="banner">A new tune-up is waiting for your OK. <a href="#/grownups/tuneup">Look at it</a></p>' : ''}
    <div class="stats">${[[w.days, 'active days'], [w.math ? `${Math.round((w.mathRight / w.math) * 100)}%` : '–', `of ${w.math} math questions right`], [w.stories, 'stories finished'], [w.essays, 'essays'], [w.words, 'word checks']].map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</div>
    <p class="soft">About three in four right is the aim: hard enough to learn, easy enough to enjoy.</p>
    <div class="two"><section><h2>New this week</h2>${w.stars.length ? `<ul>${w.stars.map((id) => `<li>${esc(SK[id]?.name || id)}</li>`).join('')}</ul>` : '<p>No new skills confirmed yet.</p>'}
      <h2>Coming next in math</h2><ul>${preview(m, { plan: state.plan || {}, skills: SK, grade3Start: state.grade3Start }).slice(0, 4).map((r) => `<li><b>${esc(SK[r.id].name)}</b><br><small>${esc(r.why.join(', '))}</small></li>`).join('')}</ul></section>
      <section><h2>Mistakes that repeat</h2>${hot.length ? `<ul>${hot.map((t) => `<li><b>${esc(TAGS[t].adult)}</b><br><small>${m.tags[t].n} times. The app is going back to ${TAGS[t].roots.map((r) => esc(SK[r]?.name || r)).join(' and ')}.</small></li>`).join('')}</ul>` : '<p>None right now.</p>'}
      <h2>Curious about</h2><p>${[...new Set(w.searches)].slice(0, 12).map(esc).join(', ') || 'No searches this week.'}</p>
      <h2>Where he spent his time</h2><ul>${Object.entries(AREA).map(([k, n]) => `<li>${n}: ${cnt(k)}</li>`).join('')}</ul></section></div>`);
}

function planText(p, SK) {
  const nm = (id) => esc(SK[id]?.name || p.skills.find((s) => s.id === id)?.name || id), li = (t, x) => (x.length ? `<li><b>${t}:</b> ${x.join(', ')}</li>` : '');
  return `${p.forParent ? `<p>${esc(p.forParent)}</p>` : ''}<ul>${li('Comes first', Object.entries(p.focus).sort((a, b) => b[1] - a[1]).map(([k]) => nm(k)))}${li('On hold', p.hold.map(nm))}${li('New skills', p.skills.map((s) => `${esc(s.name)} (${s.questions.length} questions)`))}${li('New questions', Object.entries(p.questions).map(([k, q]) => `${nm(k)} (${q.length})`))}${li('New lessons', Object.keys(p.lessons).map(nm))}${li('Essay topics', p.essays.map((e) => esc(e.t)))}${li('To explore', p.explore.map(esc))}${li('Words', p.words.map((x) => esc(x.word)))}${p.forTheo ? `<li><b>Message for Theo:</b> ${esc(p.forTheo)}</li>` : ''}</ul>`;
}
const allQ = (p) => [...Object.values(p.questions).flat(), ...p.skills.flatMap((s) => s.questions)];
function tuneup(view, shell, SK) {
  const d = state.draftPlan, dp = d && cleanPlan(d.raw), s = (state.settings ||= {});
  shell(`<p>The app already adapts after every answer. A tune-up goes further: Claude reads the last two weeks and changes what comes first, writes new questions and lessons for what he finds hard, and picks essays and ideas he’ll like.</p>
    ${d ? `<section class="box"><h2>Waiting for your OK</h2>${planText(dp.plan, SK)}<details><summary>Read all ${allQ(dp.plan).length} new questions</summary><ol>${allQ(dp.plan).map((q) => `<li>${esc(q.q)} <b>→ ${esc(q.type === 'choice' ? q.options[q.answer] : q.answer)}</b></li>`).join('')}</ol></details>${dp.problems.length ? `<p class="soft">${dp.problems.length} part(s) didn’t pass the checks and will be left out.</p>` : ''}<div class="t-row left"><button class="btn big" id="use">Use it</button><button class="btn ghost" id="bin">Throw away</button></div></section>` : ''}
    <section class="box"><h2>In use now</h2>${state.plan ? planText(state.plan, SK) + '<button class="btn ghost small" id="stop">Stop using it</button>' : '<p>None yet. The built-in curriculum is running.</p>'}</section>
    <section class="box"><h2>Get a new one</h2>${hasKey() ? `<button class="btn" id="mk">Ask Claude now</button><p class="soft">Sends the report below to Claude with your key. Usually takes a minute or two.</p>
      <label class="sw"><input type="checkbox" id="wk" ${s.weekly ? 'checked' : ''}> Prepare one every week</label><label class="sw"><input type="checkbox" id="au" ${s.auto ? 'checked' : ''}> Use it without asking me</label>` : '<p>Add your Claude key in <a href="#/grownups/settings">Settings</a> to do this with one tap. Or do it by hand:</p>'}
      <details ${hasKey() ? '' : 'open'}><summary>By hand</summary><ol><li><button class="btn small" id="cp">Copy report</button> and paste it into any Claude chat.</li><li>Copy the answer and paste it here:</li></ol><textarea id="pa" rows="5" aria-label="Paste a tune-up"></textarea><button class="btn" id="chk">Check it</button></details></section>
    ${state.plansSeen?.length ? `<h2>Earlier tune-ups</h2><ul>${state.plansSeen.slice().reverse().map((p) => `<li><small>${date(p.at)}</small> ${esc((p.forParent || '').slice(0, 220))}</li>`).join('')}</ul>` : ''}`);
  const again = () => tuneup(view, shell, skillsWith(state.plan)), onn = (id, f) => { const x = $(id, view); if (x) x.onclick = () => f(x); };
  onn('#use', () => { applyDraft(); toast('In use from the next question.'); again(); });
  onn('#bin', () => { state.draftPlan = null; save(); again(); });
  onn('#stop', () => { state.plan = null; save(); again(); });
  onn('#mk', async (b) => { b.disabled = true; b.textContent = 'Claude is reading the report…'; try { await draftTuneup(); if (view.isConnected && location.hash.startsWith('#/grownups/tuneup')) again(); } catch (e) { b.disabled = false; b.textContent = 'Ask Claude now'; toast(e.message); } });
  for (const [id, k] of [['#wk', 'weekly'], ['#au', 'auto']]) { const x = $(id, view); if (x) x.onchange = () => { s[k] = x.checked; save(); }; }
  onn('#cp', async () => { const g = await (await fetch('docs/TUNEUP.md')).text(), t = `${g}\n\n---\n\n${buildReport(state, await allEvents())}`; try { await navigator.clipboard.writeText(t); toast('Copied.'); } catch { const a = $('#pa', view); a.value = t; a.select(); toast('Copy the text in the box.'); } });
  onn('#chk', () => { const t = $('#pa', view).value, a = t.indexOf('{'), b = t.lastIndexOf('}'); let raw; try { raw = JSON.parse(t.slice(a, b + 1)); } catch { return toast('That isn’t a complete tune-up. Copy the whole answer.'); } const r = cleanPlan(raw); if (!r.plan) return toast(r.problems[0]); state.draftPlan = { at: Date.now(), raw, problems: r.problems }; save(); again(); window.scrollTo(0, 0); });
}

function settings(view, shell) {
  const c = getCfg();
  shell(`<section class="box"><h2>Claude key</h2><p class="soft">Used for Explorer searches, essay tips and tune-ups. Stays on this tablet and is never sent to the database.</p><label>Key<input type="password" id="ck" autocomplete="off" value="${esc(c.key)}" placeholder="sk-ant-…"></label><label>Model<select id="cm">${(MODELS.some(([k]) => k === c.model) ? MODELS : [[c.model, c.model], ...MODELS]).map(([k, n]) => `<option value="${esc(k)}" ${k === c.model ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label><button class="btn" id="cs">Save</button></section>
    <section class="box"><h2>Database</h2>${net.configured() ? `<p>${net.getCode() ? (net.last.error ? `Not saved yet: ${esc(net.last.error)}` : net.last.at ? 'Saved just now.' : 'Ready.') : 'Type the family code to switch on saving.'}</p><label>Family code<input id="fc" type="password" autocomplete="off" value="${esc(net.getCode())}"></label><div class="t-row left"><button class="btn" id="fs">Save and sync</button><button class="btn ghost" id="fr">Bring progress to this device</button></div>` : '<p>Not set up yet. Everything is kept on this tablet only, so make a backup now and then.</p>'}</section>
    <section class="box"><h2>School</h2><label>Starts 3rd grade in March<input id="g3" type="number" min="2025" max="2035" value="${state.grade3Start}"></label></section>
    <section class="box"><h2>Sound</h2><label class="sw"><input type="checkbox" id="mu" ${state.mute ? '' : 'checked'}> Play sounds</label></section>
    <section class="box"><h2>Backup</h2><div class="t-row left"><button class="btn" id="dl">Download a backup</button><label class="btn ghost">Open a backup<input type="file" id="up" accept="application/json" hidden></label></div><p class="soft">The Claude key and family code are not in the file.</p></section>
    <section class="box"><h2>Start over</h2><div class="t-row left"><button class="btn ghost" id="cl">Clear saved searches</button><button class="btn ghost danger" id="wp">Erase all progress here</button></div></section>`);
  const v = (i) => $(i, view);
  v('#cs').onclick = () => { setCfg({ key: v('#ck').value.trim(), model: v('#cm').value }); toast('Saved on this tablet.'); };
  v('#g3').onchange = (e) => { const y = +e.target.value; if (y >= 2025 && y <= 2035) { state.grade3Start = y; save(); } };
  v('#mu').onchange = (e) => { state.mute = !e.target.checked; save(); };
  if (v('#fs')) { v('#fs').onclick = async () => { net.setCode(v('#fc').value); toast((await net.sync()) ? 'Saved.' : net.last.error || 'No connection.'); settings(view, shell); }; v('#fr').onclick = async () => { net.setCode(v('#fc').value); if (!confirm('Replace everything on this device with the saved progress?')) return; try { toast((await net.restore()) ? 'Progress is here.' : 'Nothing saved yet.'); } catch (e) { toast(e.message); } }; }
  v('#dl').onclick = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'theos-world', at: new Date().toISOString(), state, events: await allEvents() })], { type: 'application/json' })); a.download = `theo-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  v('#up').onchange = async (e) => { try { const j = JSON.parse(await e.target.files[0].text()); if (j.app !== 'theos-world' || !j.state?.math) throw 0; if (confirm('Replace the progress on this device with this backup?')) { replaceState(j.state); toast('Backup opened.'); } } catch { toast('That file isn’t a backup from this app.'); } };
  v('#cl').onclick = () => { clearSearches(); toast('Saved searches cleared.'); };
  v('#wp').onclick = async () => { if (prompt('This erases Theo’s progress on this device. Type ERASE to go on.') === 'ERASE') { const keep = { ...state.imported }; wipe(); state.imported = keep; save(); await clearEvents(); toast('Erased.'); } };
}
