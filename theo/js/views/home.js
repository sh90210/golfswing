import { state, save } from '../store.js';
import { AREAS, jersey } from '../areas.js';
import { esc, $, sfx, confetti } from '../ui.js';
import { ballon, celebrate, SHOP_BY_ID, DEFAULT_EQUIPPED } from '../ballon.js';
import { plays } from '../day.js';
import { freshStories } from '../times-data.js';

export default function home(view) {
  const draw = (fresh) => {
    const t = plays(fresh), done = t.plays.filter((p) => t.done[p.area]).length, tall = matchMedia('(max-width: 760px)').matches ? 1 : 0;
    const num = Object.fromEntries(t.plays.map((p, i) => [p.area, i + 1]));
    const pts = t.plays.map((p) => AREAS[p.area].at[tall]);
    const line = [[50, tall ? 52 : 50], ...pts].map(([x, y]) => `${x},${y}`).join(' ');
    const h = new Date().getHours(), hi = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    view.innerHTML = `<div class="home">
      <section class="pitch" aria-label="Choose where to go">
        <svg class="lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3">${tall
    ? '<path vector-effect="non-scaling-stroke" d="M3 2H97V98H3ZM3 52H97M30 2V11H70V2M30 98V89H70V98"/><ellipse vector-effect="non-scaling-stroke" cx="50" cy="52" rx="22" ry="14"/>'
    : '<path vector-effect="non-scaling-stroke" d="M2 3H98V97H2ZM50 3V97M2 30H10V70H2M98 30H90V70H98"/><ellipse vector-effect="non-scaling-stroke" cx="50" cy="50" rx="13" ry="24"/>'}</g>
          <polyline class="passline" vector-effect="non-scaling-stroke" points="${line}"/></svg>
        ${Object.entries(AREAS).map(([id, a]) => `<a class="player ${num[id] ? 'on' : ''} ${t.done[id] && num[id] ? 'done' : ''}" href="${a.href}" style="left:${a.at[tall][0]}%;top:${a.at[tall][1]}%;--c:${a.color}">
          ${jersey(id, 104)}${num[id] ? `<span class="num">${t.done[id] ? '✓' : num[id]}</span>` : ''}<span class="tagname">${a.name}<small lang="ko">${a.ko}</small></span></a>`).join('')}
        <button class="captain" type="button" aria-label="Ballon celebrates">${ballon({ equipped: { ...DEFAULT_EQUIPPED, ...state.equipped }, size: tall ? 84 : 118 })}</button>
      </section>
      <aside class="plan">
        <h1>${hi}, Theo!</h1>
        ${state.planNew && state.plan?.forTheo ? `<p class="coachnote"><b>From your coach</b>${esc(state.plan.forTheo)}<button type="button" class="btn small" id="gotit">Got it</button></p>` : ''}
        <h2>${done === t.plays.length ? 'All three plays done!' : 'Today’s three plays'}</h2>
        <ol class="plays">${t.plays.map((p, i) => `<li><a href="${p.href}" class="${t.done[p.area] ? 'done' : ''}" style="--c:${AREAS[p.area].color};--ci:${AREAS[p.area].ink || '#fff'}"><span class="num">${t.done[p.area] ? '✓' : i + 1}</span><span><small>${AREAS[p.area].name}</small><b>${esc(p.label)}</b><em>${esc(p.why)}</em></span></a></li>`).join('')}</ol>
        <p class="soft">${done === t.plays.length ? 'Tomorrow brings new ones. Play anything you like now.' : 'Or tap any shirt and go your own way.'}</p>
      </aside></div>`;
    const cap = $('.captain', view);
    cap.onclick = () => { sfx('coin'); celebrate($('.ballon', cap), SHOP_BY_ID[state.equipped?.celebrate || DEFAULT_EQUIPPED.celebrate].cel); confetti(cap, 10); };
    const g = $('#gotit', view); if (g) g.onclick = () => { state.planNew = false; save(); g.parentElement.remove(); };
  };
  draw(0);
  let alive = true;
  freshStories().then((n) => { if (alive && n) draw(n); }).catch(() => {});
  const mq = matchMedia('(max-width: 760px)'), re = () => draw(0);
  mq.addEventListener('change', re);
  return () => { alive = false; mq.removeEventListener('change', re); };
}
