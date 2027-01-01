// Everything lives on the tablet first and works offline: `state` in localStorage, the full answer log in IndexedDB.
// sync.js copies both to the database when one is set up.
import { newMath } from './engine/model.js';
const KEY = 'theo-world-v1';
const blank = () => ({
  v: 1, createdAt: Date.now(), coins: 0, owned: [], equipped: null, days: [], grade3Start: 2027,
  math: newMath(), read: { en: { n: 0, p: 0.6 }, ko: { n: 0, p: 0.6 } }, words: {}, topics: {},
  times: { stories: {}, ideas: {}, think: {}, hidden: [], bonus: {} },
  essays: [], essaySkills: {}, areas: {}, plan: null, planId: 0, plansSeen: [], imported: {}
});
export let state = load();
function load() { try { return { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return blank(); } }
const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full: the answer log is still kept */ } listeners.forEach((f) => f()); }
export function replaceState(next) { state = { ...blank(), ...next }; save(); }
export const wipe = () => replaceState({});

export function today(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function streak() {
  const days = new Set(state.days), d = new Date();
  if (!days.has(today(d))) d.setDate(d.getDate() - 1); // yesterday still counts until he plays today
  let n = 0; while (days.has(today(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function addCoins(n) { state.coins += n; save(); }
export function visit(area) { const a = (state.areas[area] ||= { n: 0, last: 0 }); a.n++; a.last = Date.now(); const t = today(); if (!state.days.includes(t)) state.days = [...state.days, t].slice(-500); save(); }
export function interest(topic, w = 1) { const k = String(topic || '').trim().slice(0, 60); if (!k) return; const t = (state.topics[k] ||= { n: 0, last: 0 }); t.n += w; t.last = Date.now(); const all = Object.entries(state.topics); if (all.length > 200) { all.sort((a, b) => a[1].last - b[1].last); delete state.topics[all[0][0]]; } save(); }

// ---- the answer log ----
let dbp;
function db() {
  return (dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('theo-world', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('events', { keyPath: 'id' }).createIndex('unsent', 'unsent');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
}
const run = (mode, fn) => db().then((d) => new Promise((res, rej) => { const t = d.transaction('events', mode), r = fn(t.objectStore('events')); t.oncomplete = () => res(r?.result); t.onerror = () => rej(t.error); }));
let seq = 0;
export function log(area, kind, { skill = null, ok = null, ms = null, tag = null, ...data } = {}) {
  const e = { id: `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`, at: Date.now(), area, kind, skill, ok, ms: ms == null ? null : Math.round(ms), tag, data, unsent: 1 };
  run('readwrite', (s) => s.put(e)).catch(() => {});
  return e;
}
export const allEvents = () => run('readonly', (s) => s.getAll()).then((a) => (a || []).sort((x, y) => x.at - y.at)).catch(() => []);
export const unsent = (n = 400) => run('readonly', (s) => s.index('unsent').getAll(1, n)).catch(() => []);
export const markSent = (evs) => run('readwrite', (s) => { evs.forEach((e) => { const x = { ...e }; delete x.unsent; s.put(x); }); });
export const clearEvents = () => run('readwrite', (s) => s.clear()).catch(() => {});
