import { onChange, state } from './store.js';
import { importOld } from './import.js';
import { $, pills, toast, hush, closeSheet } from './ui.js';
import { AREAS } from './areas.js';
import { sync, syncSoon } from './sync.js';
import { weekly } from './tuner.js';
import home from './views/home.js';
const load = { math: () => import('./views/math.js'), times: () => import('./views/times.js'), explore: () => import('./views/explore.js'), write: () => import('./views/write.js'), sports: () => import('./views/sports.js'), words: () => import('./views/words.js'), locker: () => import('./views/locker.js'), grownups: () => import('./views/grownups.js') };
const view = $('#view'); let leave = null, turn = 0, grown = false;
async function route() {
  const mine = ++turn, parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } }), name = parts[0] && load[parts[0]] ? parts[0] : '';
  hush(); closeSheet(); try { leave?.(); } catch { /* already gone */ } leave = null;
  if (name === 'grownups' && !grown) { location.hash = '#/'; return; }
  const a = AREAS[name];
  document.body.dataset.area = name || 'home'; document.body.style.setProperty('--area', a?.color || '#1E7A4C'); document.body.style.setProperty('--on-area', a?.ink || '#fff');
  $('meta[name=theme-color]').content = a?.color || '#1E7A4C';
  $('#bar-title').textContent = a?.name || { locker: 'Ballon’s Locker', grownups: 'Grown-ups' }[name] || 'Theo’s World'; document.title = a ? `${a.name} · Theo’s World` : 'Theo’s World';
  view.replaceChildren();
  const slot = document.createElement('div'); view.append(slot); // each page gets its own slot, so a slow page can't draw over a newer one
  try { const fn = name ? (await load[name]()).default : home; if (mine !== turn) return; const out = await fn(slot, parts.slice(1)); if (mine !== turn) { try { out?.(); } catch { /* ignore */ } return; } leave = typeof out === 'function' ? out : null; }
  catch (e) { console.error(e); if (mine === turn) slot.innerHTML = '<div class="wrap empty"><h1>This page tripped over</h1><p>Go back and try again.</p><a class="btn" href="#/">Home</a></div>'; }
  if (!/^(go|skill)$/.test(parts[1] || '')) window.scrollTo(0, 0);
  pills(); view.focus({ preventScroll: true });
}
const g = $('#grown'); let hold;
const open = () => { grown = true; g.classList.remove('on'); location.hash === '#/grownups' ? route() : (location.hash = '#/grownups'); };
g.addEventListener('pointerdown', () => { g.classList.add('on'); hold = setTimeout(open, 2000); });
for (const e of ['pointerup', 'pointerleave', 'pointercancel']) g.addEventListener(e, () => { clearTimeout(hold); g.classList.remove('on'); });
g.addEventListener('contextmenu', (e) => e.preventDefault());
g.addEventListener('click', () => { if (!grown || !location.hash.startsWith('#/grownups')) toast('Grown-ups: hold for two seconds.'); });
g.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.repeat) return; if (e.key === 'Enter') hold = setTimeout(open, 2000); }); g.addEventListener('keyup', () => clearTimeout(hold));
addEventListener('hashchange', () => { if (!location.hash.startsWith('#/grownups')) grown = false; route(); });
document.addEventListener('click', (e) => { const l = e.target.closest('a[href^="#"]'); if (l && l.getAttribute('href') === location.hash) { e.preventDefault(); route(); } }); // same page again: start it fresh
addEventListener('online', sync); addEventListener('pagehide', () => { if (document.visibilityState === 'hidden') sync(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sync(); });
onChange(pills);
const got = await importOld();
if (got.length) setTimeout(() => toast(`Welcome! Brought along: ${got.join(', ')}.`), 600);
await route();
syncSoon(); setTimeout(weekly, 8000);
if ('serviceWorker' in navigator && !/[?&]nosw/.test(location.search)) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.().catch(() => {});
