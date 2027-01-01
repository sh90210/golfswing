import { state, save, log } from '../store.js';
import { esc, $, on, sfx, toast, confetti, pills } from '../ui.js';
import { ballon, celebrate, SHOP, SHOP_BY_ID, TABS, DEFAULT_EQUIPPED, CEL_ICON } from '../ballon.js';
const MUST = ['kit', 'hair', 'boots', 'ball', 'celebrate'];
export default function locker(view) {
  state.equipped = { ...DEFAULT_EQUIPPED, ...state.equipped };
  let tab = 'kit', sel = null;
  const own = (it) => it.price === 0 || state.owned.includes(it.id);
  view.innerHTML = `<div class="wrap lk"><div class="lk-stage"><div id="lkb"></div><button class="btn light" id="cel">Celebrate!</button></div><div><h1>Ballon’s Locker</h1><div class="tabs" id="lkt"></div><div class="lk-grid" id="lkg"></div><div class="lk-act" id="lka" aria-live="polite"></div></div></div>`;
  const cheer = () => celebrate($('#lkb .ballon', view), (sel?.slot === 'celebrate' ? sel : SHOP_BY_ID[state.equipped.celebrate]).cel);
  const draw = () => {
    const eq = { ...state.equipped }; if (sel && sel.slot !== 'celebrate') eq[sel.slot] = sel.id;
    $('#lkb', view).innerHTML = ballon({ equipped: eq, size: 210 });
    $('#lkt', view).innerHTML = TABS.map(([k, n]) => `<button data-t="${k}" ${k === tab ? 'aria-current="page"' : ''}>${n}</button>`).join('');
    $('#lkg', view).innerHTML = SHOP.filter((s) => s.slot === tab).map((it) => `<button class="lk-card ${state.equipped[it.slot] === it.id ? 'worn' : ''} ${sel?.id === it.id ? 'sel' : ''}" data-id="${it.id}">${it.slot === 'celebrate' ? `<span class="lk-em">${CEL_ICON[it.cel]}</span>` : ballon({ equipped: { ...DEFAULT_EQUIPPED, [it.slot]: it.id }, size: 66 })}<b>${esc(it.name)}</b><small>${state.equipped[it.slot] === it.id ? 'Wearing' : own(it) ? 'Yours' : `⚽ ${it.price}`}</small></button>`).join('');
    const a = $('#lka', view), worn = sel && state.equipped[sel.slot] === sel.id;
    a.innerHTML = !sel ? '<p class="soft">Tap something to try it on.</p>' : worn ? (MUST.includes(sel.slot) ? '<p class="soft">Ballon is wearing it.</p>' : '<button class="btn ghost" id="off">Take it off</button>') : own(sel) ? '<button class="btn big" id="wear">Wear it</button>' : state.coins >= sel.price ? `<button class="btn big" id="buy">Buy ${esc(sel.name)} for ⚽ ${sel.price}</button>` : `<p class="soft">${sel.price - state.coins} more ⚽ to go.</p>`;
    on(view, '#lkt button', (b) => { tab = b.dataset.t; sel = null; draw(); });
    on(view, '.lk-card', (b) => { sfx('pop'); sel = SHOP_BY_ID[b.dataset.id]; draw(); if (sel.slot === 'celebrate') cheer(); });
    on(a, '#wear', () => { state.equipped[sel.slot] = sel.id; save(); draw(); cheer(); });
    on(a, '#off', () => { delete state.equipped[sel.slot]; sel = null; save(); draw(); });
    on(a, '#buy', () => { if (state.coins < sel.price) return; state.coins -= sel.price; state.owned.push(sel.id); state.equipped[sel.slot] = sel.id; save(); pills(); log('locker', 'buy', { item: sel.id }); sfx('coin'); toast(`${sel.name} is yours!`); draw(); confetti($('#lkb', view)); cheer(); });
  };
  $('#cel', view).onclick = () => { sfx('coin'); cheer(); };
  draw();
}
