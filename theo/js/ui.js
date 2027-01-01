import { state, addCoins, streak } from './store.js';
import { AREAS, jersey } from './areas.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const on = (el, sel, fn) => $$(sel, el).forEach((n) => n.addEventListener('click', (e) => fn(n, e)));
export const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const isKo = (s) => /[ㄱ-ㆎ가-힣]/.test(s);

let toastT;
export function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }
export function pills() { $('#coins').textContent = state.coins; $('#streak').textContent = streak(); }
export function coin(n, msg) { addCoins(n); pills(); if (msg !== null) toast(msg || `+${n} ⚽`); }

// ---- sounds, made on the spot so there is nothing to download ----
let ac;
const TUNES = { pop: [[520, 0, 0.05]], ok: [[660, 0, 0.09], [880, 0.09, 0.14]], no: [[260, 0, 0.16]], star: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.25]], coin: [[988, 0, 0.07], [1319, 0.07, 0.2]] };
export function sfx(name) {
  if (state.mute) return;
  try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    for (const [f, at, d] of TUNES[name] || []) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.02); }
  } catch { /* no sound is fine */ }
}
export const canSpeak = 'speechSynthesis' in window;
export function speak(text, lang, rate = 0.9) { if (!canSpeak) return null; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = lang === 'ko' ? 'ko-KR' : 'en-US'; u.rate = rate; speechSynthesis.speak(u); return u; }
export const hush = () => { try { speechSynthesis.cancel(); } catch { /* none */ } };

export function confetti(el, n = 22) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const d = document.createElement('i'), a = Math.random() * 6.28, k = 80 + Math.random() * 160;
    d.className = 'conf'; d.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:${Object.values(AREAS)[i % 6].color};--x:${Math.cos(a) * k}px;--y:${Math.sin(a) * k - 60}px`;
    document.body.append(d); setTimeout(() => d.remove(), 1000);
  }
}

// ---- bottom sheet ----
let lastFocus;
export function openSheet(html, label = '') {
  const s = $('#sheet'); lastFocus = document.activeElement;
  s.innerHTML = `<div class="sheet-card" role="dialog" aria-modal="true" aria-label="${esc(label)}"><button class="x" aria-label="Close">✕</button>${html}</div>`;
  s.hidden = false; $('.x', s).onclick = closeSheet; $('.x', s).focus();
  return s;
}
export function closeSheet() { const s = $('#sheet'); if (s.hidden) return; s.hidden = true; s.innerHTML = ''; lastFocus?.focus?.(); }
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

// "Pass it on": where to go next from here. items: [{area, href, label, sub}]
export function passes(items, title = 'Pass it on') {
  const ok = items.filter(Boolean);
  return ok.length ? `<section class="passes"><h2>${esc(title)}</h2><div class="pass-row">${ok.map((p) => `<a class="pass" href="${esc(p.href)}" style="--c:${AREAS[p.area].color}">${jersey(p.area, 52)}<span><b>${esc(p.label)}</b>${p.sub ? `<small>${esc(p.sub)}</small>` : ''}</span></a>`).join('')}</div></section>` : '';
}
export const exploreHref = (q) => `#/explore/${encodeURIComponent(q)}`;
