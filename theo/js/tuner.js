// The loop on the tablet itself: once a week (if switched on) it reads the report, asks Claude for a tune-up,
// and keeps it waiting for a grown-up's OK. With "use without asking" on, it is applied straight away.
import { state, save, allEvents } from './store.js';
import { buildReport } from './report.js';
import { writeTuneup, hasKey } from './coach.js';
import { cleanPlan } from './engine/tuneup.js';
import { usePlan } from './sync.js';
const WEEK = 7 * 86400000;
export async function draftTuneup() {
  const guide = await (await fetch('docs/TUNEUP.md')).text(), report = buildReport(state, await allEvents());
  const raw = await writeTuneup(report, guide), { plan, problems } = cleanPlan(raw);
  if (!plan || (!Object.keys(plan.focus).length && !Object.keys(plan.questions).length && !plan.skills.length)) throw new Error('The tune-up came back empty. Try again.');
  state.draftPlan = { at: Date.now(), raw, problems }; state.lastTune = Date.now(); state.lastTuneAnswers = state.math.answered; save();
  return state.draftPlan;
}
export function applyDraft() { const d = state.draftPlan; if (!d) return; usePlan(d.raw, `tablet-${d.at}`); state.draftPlan = null; save(); }
let busy = false;
export async function weekly() {
  const s = state.settings || {};
  if (!s.weekly || !hasKey() || busy || !navigator.onLine || state.draftPlan || Date.now() - (state.lastTune || state.createdAt) < WEEK || state.math.answered - (state.lastTuneAnswers || 0) < 30) return;
  busy = true;
  try { await draftTuneup(); if (s.auto) applyDraft(); } catch { state.lastTune = Date.now() - WEEK + 86400000; save(); /* try again tomorrow */ } finally { busy = false; }
}
