// Sends new answers and a backup to the database, and brings back the newest tune-up. Runs quietly; the app never waits for it.
import { DB } from './data/config.js';
import { state, save, unsent, markSent, replaceState } from './store.js';
import { cleanPlan, applyOnce } from './engine/tuneup.js';
const CODE = 'theo-world-code', LOCAL = 'theo-world-db';
const conf = () => { try { return { ...DB, ...JSON.parse(localStorage.getItem(LOCAL) || '{}') }; } catch { return DB; } };
export const getCode = () => localStorage.getItem(CODE) || '';
export const setCode = (c) => { c ? localStorage.setItem(CODE, c.trim()) : localStorage.removeItem(CODE); };
export const configured = () => !!(conf().url && conf().key);
export const ready = () => configured() && !!getCode();
export const last = { at: 0, error: '' };

async function call(body) {
  const c = conf();
  const r = await fetch(`${c.url.replace(/\/$/, '')}/rest/v1/rpc/theo_sync`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: c.key }, body: JSON.stringify({ code: getCode(), ...body }) });
  if (!r.ok) { const t = await r.text(); throw new Error(/unknown family code/.test(t) ? 'The family code isn’t right.' : `The database said no (${r.status}).`); }
  return r.json();
}
export function usePlan(raw, id = 0) {
  const { plan, problems } = cleanPlan(raw);
  if (!plan) return problems;
  applyOnce(plan, state.math);
  state.plan = plan; state.planId = id; state.planNew = !!plan.forTheo;
  state.plansSeen = [...(state.plansSeen || []), { at: Date.now(), id, forParent: plan.forParent }].slice(-20);
  save();
  return problems;
}
let busy = null;
export function sync() {
  if (!ready() || !navigator.onLine) return Promise.resolve(false);
  return (busy ||= (async () => {
    try {
      for (let i = 0; i < 20; i++) {
        const evs = await unsent(400);
        const res = await call({ device: navigator.userAgent.slice(0, 60), events: evs.map(({ unsent: _, ...e }) => e), state: evs.length < 400 ? state : null });
        if (evs.length) await markSent(evs);
        if (res.tuneup && res.tuneup.id !== state.planId) usePlan(res.tuneup.plan, res.tuneup.id);
        if (evs.length < 400) break;
      }
      last.at = Date.now(); last.error = '';
      return true;
    } catch (e) { last.error = e.message || 'No connection'; return false; } finally { busy = null; }
  })());
}
export async function restore() { const r = await call({ restore: true }); if (!r.state) return false; replaceState(r.state); return true; }
let t; export const syncSoon = () => { clearTimeout(t); t = setTimeout(sync, 4000); };
