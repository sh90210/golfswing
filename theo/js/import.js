// Brings over what Theo already did in the separate apps. They share this web address, so their saved data is readable here.
// Nothing in the old apps is changed.
import { state, save } from './store.js';
import { SKILLS } from './engine/curriculum.js';
import { DEFAULT_EQUIPPED } from './ballon.js';

// Opening a database that doesn't exist would create an empty one and break the old app, so look first.
async function readLearning() {
  try {
    if (!indexedDB.databases) return null;
    if (!(await indexedDB.databases()).some((d) => d.name === 'learning-theo-tay')) return null;
    const db = await new Promise((res, rej) => { const r = indexedDB.open('learning-theo-tay'); r.onupgradeneeded = () => r.transaction.abort(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const get = (k) => new Promise((res) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
    const out = { profile: await get('theo:profile'), math: await get('theo:math') };
    db.close();
    return out;
  } catch { return null; }
}
// old score 0–100 → belief; a few days' wait before the first review
export function convertMath(old, math, now = Date.now()) {
  for (const [id, o] of Object.entries(old?.skills || {})) {
    if (!SKILLS[id] || !o.seen || math.skills[id]?.n) continue;
    const p = Math.min(0.93, Math.max(0.1, 0.2 + 0.0082 * (o.score || 0))), last = o.last || now;
    math.skills[id] = { p, n: o.seen, right: o.right || 0, run: 0, stab: p > 0.8 ? 4 : 1, last, due: last + (p > 0.8 ? 4 : 1) * 86400000, taught: !!o.taught };
  }
  for (const [k, r] of Object.entries(old?.facts || {})) math.facts[k] ||= { n: r.n || 1, miss: Math.min(3, r.miss || 0), ms: r.ms || 0 };
  return math;
}
export async function importOld() {
  const got = [];
  if (!state.imported.learning) {
    const L = await readLearning();
    if (L?.profile) { state.coins += L.profile.coins || 0; state.owned = L.profile.owned || []; state.equipped = { ...DEFAULT_EQUIPPED, ...L.profile.equipped }; got.push('Ballon and his coins'); }
    if (L?.math && Object.keys(L.math.skills || {}).length) { convertMath(L.math, state.math); got.push('math progress'); }
    if (L) state.imported.learning = Date.now();
  }
  if (!state.imported.times) {
    try {
      const t = JSON.parse(localStorage.getItem('theo-times-v1') || 'null');
      if (t) {
        for (const k of ['stories', 'ideas', 'think', 'bonus']) state.times[k] = { ...(t[k] || {}), ...state.times[k] };
        state.times.hidden = [...new Set([...(t.hidden || []), ...state.times.hidden])];
        state.coins += t.coins || 0; state.days = [...new Set([...(t.playDays || []), ...state.days])].sort();
        state.imported.times = Date.now(); got.push('Theo Times');
      }
    } catch { /* unreadable: leave it */ }
  }
  if (!state.imported.explorer) {
    try { const r = JSON.parse(localStorage.getItem('te-recent') || '[]'); if (r.length) { r.forEach((q) => { state.topics[q] ||= { n: 1, last: Date.now() }; }); state.imported.explorer = Date.now(); got.push('Explorer searches'); } } catch { /* skip */ }
  }
  save();
  return got;
}
