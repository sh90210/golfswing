import { SPORTS_DATA, SPORTS_APP } from '../data/config.js';
import { state, log, interest } from '../store.js';
import { esc, on, passes, exploreHref, toast } from '../ui.js';
import { tableQuestions } from '../sportsmath.js';
import { runList } from './math.js';
const cache = {};
const get = async (p) => (cache[p] ||= (async () => { const r = await fetch(SPORTS_DATA + p, { cache: 'no-cache' }); if (!r.ok) throw new Error(); return r.json(); })().catch((e) => { delete cache[p]; throw e; }));
const LEAGUES = { pl: 'Premier League', ucl: 'Champions League' };
const team = (t) => `${t.crest && /^https:\/\//.test(t.crest) ? `<img src="${esc(t.crest)}" alt="" width="24" height="24" loading="lazy">` : ''}${esc(t.short || t.name)}`;
const when = (u) => new Date(u).toLocaleString('en-GB', { timeZone: 'Asia/Seoul', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
async function rowsFor() { for (const l of ['pl', 'ucl']) { const t = await get(`${l}/standings.json`).catch(() => []); if (Array.isArray(t) && t.filter((r) => r.played > 0).length >= 4) return { l, t }; } return null; }

export default async function sports(view, parts) {
  if (parts[0] === 'math') {
    view.innerHTML = '<div class="wrap"><p class="soft">Getting the table…</p></div>';
    const r = await rowsFor(), qs = r ? tableQuestions(r.t) : [];
    if (!qs.length) { view.innerHTML = '<div class="wrap empty"><h1>The table isn’t here right now</h1><p>Check the internet and try again. Normal training still works.</p><a class="btn" href="#/math/go">Go to training</a></div>'; return; }
    return runList(view, qs, LEAGUES[r.l]);
  }
  const l = LEAGUES[parts[0]] ? parts[0] : 'pl';
  view.innerHTML = `<div class="wrap"><div class="tabs">${Object.entries(LEAGUES).map(([k, n]) => `<a href="#/sports/${k}" ${k === l ? 'aria-current="page"' : ''}>${n}</a>`).join('')}<a href="${SPORTS_APP}" target="_blank" rel="noopener">Golf, scorers and highlights ↗</a></div><div id="sp"><p class="soft">Loading scores…</p></div></div>`;
  const box = view.querySelector('#sp');
  const [ms, st] = await Promise.all([get(`${l}/matches.json`).catch(() => null), get(`${l}/standings.json`).catch(() => null)]);
  if (!box.isConnected) return;
  const M = Array.isArray(ms) ? ms : [], T = Array.isArray(st) ? st : [];
  if (!M.length && !T.length) { box.innerHTML = `<div class="empty"><h1>No scores yet</h1><p>${ms === null ? 'The scores couldn’t be loaded. Check the internet and try again.' : 'This competition hasn’t sent any results yet.'}</p></div>`; return; }
  const done = M.filter((m) => m.status === 'finished').sort((a, b) => (a.utc < b.utc ? 1 : -1)).slice(0, 8), up = M.filter((m) => m.status === 'upcoming' && Date.parse(m.utc) > Date.now() - 7200000).sort((a, b) => (a.utc < b.utc ? -1 : 1)).slice(0, 6);
  const row = (m, fin) => `<li><small>${when(m.utc)}</small><span class="mt h">${team(m.home)}</span><b>${fin ? `${m.score?.home ?? '–'} : ${m.score?.away ?? '–'}` : 'v'}</b><span class="mt">${team(m.away)}</span></li>`;
  box.innerHTML = `<div class="sp-grid"><section><h1>${LEAGUES[l]}</h1><div class="tblwrap"><table class="tbl"><thead><tr><th>#</th><th class="l">Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th title="Goal difference">GD</th><th>Pts</th></tr></thead><tbody>${T.map((r, i) => `<tr><td>${i + 1}</td><td class="l"><button class="tm" data-t="${esc(r.team.name)}">${team(r.team)}</button></td><td>${r.played}</td><td>${r.won}</td><td>${r.draw}</td><td>${r.lost}</td><td>${r.gd > 0 ? '+' : ''}${r.gd}</td><td><b>${r.pts}</b></td></tr>`).join('')}</tbody></table></div></section>
    <div>${T.length ? '<a class="btn big sunny" href="#/sports/math">Play with these numbers</a>' : ''}${done.length ? `<h2>Results</h2><ul class="ms">${done.map((m) => row(m, 1)).join('')}</ul>` : ''}${up.length ? `<h2>Coming up (Korea time)</h2><ul class="ms">${up.map((m) => row(m, 0)).join('')}</ul>` : ''}</div></div>
    ${passes([{ area: 'explore', href: exploreHref(T[0]?.team.name || 'Premier League'), label: `Explore ${T[0]?.team.short || 'the league'}`, sub: 'Who are they?' }, { area: 'write', href: `#/write/new/${encodeURIComponent(JSON.stringify({ t: 'Who is the best team?', a: T[0]?.team.short || 'the top team', b: T[1]?.team.short || 'another team' }))}`, label: 'Argue who is best', sub: 'Pick a side and prove it' }])}`;
  on(box, '.tm', (b) => { interest(b.dataset.t, 1); location.hash = exploreHref(b.dataset.t); });
  log('sports', 'open', { league: l });
}
