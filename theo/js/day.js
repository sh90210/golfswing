// Keeps today's plays, and marks them done when he finishes something in that area.
import { state, save, today, visit } from './store.js';
import { choosePlays } from './engine/today.js';
import { skillsWith } from './engine/tuneup.js';
import { dueWords } from './words.js';
import { coin, sfx, toast } from './ui.js';
export function facts(newStories = 0) {
  const draft = state.essays.find((e) => !e.done), seen = Object.keys(state.topics).map((x) => x.toLowerCase());
  const wish = [...(state.plan?.explore || []), ...Object.values(state.times.ideas).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4).map((i) => i.title)].find((x) => !seen.includes(x.toLowerCase()));
  return { newStories, dueWords: dueWords().length, draft: draft && { id: draft.id, t: draft.t }, exploreIdea: wish, essayIdea: state.plan?.essays?.find((t) => !state.essays.some((e) => e.t === t.t))?.t };
}
export function plays(newStories = 0) {
  const d = today();
  if (state.today?.date !== d || state.today.planId !== state.planId) { state.today = { date: d, planId: state.planId, done: state.today?.date === d ? state.today.done : {}, plays: choosePlays(state, facts(newStories), Date.now(), skillsWith(state.plan)) }; save(); }
  else if (newStories && !state.today.plays.some((p) => p.area === 'times') && !state.today.fixed) { state.today.fixed = true; const last = state.today.plays.findLastIndex((p) => p.area !== 'math' && !state.today.done[p.area]); if (last > 0) state.today.plays[last] = choosePlays(state, facts(newStories)).find((p) => p.area === 'times') || state.today.plays[last]; save(); }
  return state.today;
}
export function complete(area) {
  visit(area);
  const t = plays();
  if (t.done[area]) return;
  t.done[area] = Date.now(); save();
  if (t.plays.every((p) => t.done[p.area]) && !t.bonus) { t.bonus = true; save(); setTimeout(() => { sfx('star'); coin(30, null); toast('Hat-trick! All three plays done. +30 ⚽'); }, 1200); }
}
