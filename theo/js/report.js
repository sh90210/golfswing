// Turns what happened into words: a summary for the grown-ups screen and a full report a tune-up can be written from.
import { SKILLS, STRANDS, TAGS, schoolTerm } from './engine/curriculum.js';
import { status, strength, hotTags, isMastered } from './engine/model.js';
import { rank } from './engine/planner.js';
import { skillsWith } from './engine/tuneup.js';
import { ESSAY_SKILLS } from './engine/essay.js';
const DAY = 86400000;
const AREA = { math: 'Math', times: 'Theo Times', explore: 'Explorer', write: 'Essay Lab', sports: 'Score Hub', words: 'Word Vault' };
export function week(events, now = Date.now(), days = 7) {
  const ev = events.filter((e) => e.at > now - days * DAY), ans = ev.filter((e) => e.area === 'math' && e.kind === 'answer'), words = ev.filter((e) => e.area === 'words' && e.kind === 'answer');
  const when = new Set(ev.map((e) => new Date(e.at).toDateString()));
  const wrong = {}; ans.filter((e) => e.tag).forEach((e) => { wrong[e.tag] = (wrong[e.tag] || 0) + 1; });
  return { days: when.size, math: ans.length, mathRight: ans.filter((e) => e.ok).length, stories: ev.filter((e) => e.kind === 'story').length, essays: ev.filter((e) => e.kind === 'essay').length, searches: ev.filter((e) => e.kind === 'search').map((e) => e.data.title || e.data.topic), words: words.length, wordsRight: words.filter((e) => e.ok).length, stars: [...new Set(ev.filter((e) => e.kind === 'session').flatMap((e) => e.data.stars || []))], wrong: Object.entries(wrong).sort((a, b) => b[1] - a[1]), ev };
}
export function buildReport(state, events, now = Date.now()) {
  const SK = skillsWith(state.plan), m = state.math, w = week(events, now, 14), term = schoolTerm(new Date(now), state.grade3Start), pc = (x) => `${Math.round(x * 100)}%`, L = [];
  L.push(`# Theo's World report, ${new Date(now).toISOString().slice(0, 10)}`, `School: now ${term.now}, next ${term.next}${term.vacation ? ' (vacation)' : ''}.`, '');
  L.push('## Last 14 days', `Active days ${w.days}. Math ${w.mathRight}/${w.math} right. Stories ${w.stories}. Essays ${w.essays}. Words ${w.wordsRight}/${w.words}. Searches: ${[...new Set(w.searches)].slice(0, 20).join(', ') || 'none'}.`, '');
  L.push('## Math skills (id | name | strand | school unit | status | belief | strength now | right/answered)');
  for (const s of Object.values(SK)) { const k = m.skills[s.id]; L.push(`${s.id} | ${s.name} | ${s.strand} | ${s.kr || '-'} | ${s.custom ? (isMastered(m, s.id) ? 'mastered' : k?.n ? 'learning' : 'new') : status(m, s.id, now)} | ${k ? pc(k.p) : '-'} | ${k ? pc(strength(m, s.id, now)) : '-'} | ${k ? `${k.right}/${k.n}` : '0/0'}`); }
  L.push('', '## Repeated mistakes', ...(hotTags(m).map((t) => `- ${t}: ${TAGS[t].adult} (${m.tags[t].n} times; fixed by ${TAGS[t].roots.join(', ')})`)), hotTags(m).length ? '' : 'None right now.', '');
  const miss = w.ev.filter((e) => e.area === 'math' && e.kind === 'answer' && !e.ok).slice(-40);
  L.push('## Recent wrong answers (skill | question | he said | right answer | likely cause)', ...miss.map((e) => `${e.skill} | ${e.data.q} | ${JSON.stringify(e.data.given)} | ${JSON.stringify(e.data.right)} | ${e.tag || '?'}`), miss.length ? '' : 'None.', '');
  const slow = Object.entries(m.facts).filter(([, f]) => f.miss > 0.5 || f.ms > 6000).map(([k, f]) => `${k} (${(f.ms / 1000).toFixed(1)} s${f.miss > 0.5 ? ', missed' : ''})`);
  L.push('## Times tables still slow or missed', slow.slice(0, 15).join(', ') || 'None.', '');
  L.push('## What the planner would do next', ...rank(m, { now, skills: SK, plan: state.plan || {}, grade3Start: state.grade3Start }).slice(0, 5).map((r) => `- ${r.id}: ${r.why.join(', ')}`), '');
  L.push('## Reading', ...['en', 'ko'].map((l) => `${l}: ${state.read[l].n} stories, ${pc(state.read[l].p)} right first time`), ...w.ev.filter((e) => e.kind === 'felt').map((e) => `- ${e.data.section} (${e.data.lang}): ${e.data.felt}`), '');
  L.push('## Words he keeps missing', Object.values(state.words).filter((x) => x.miss > 1 || (x.miss && x.box < 2)).slice(0, 20).map((x) => `${x.word} (${x.lang})`).join(', ') || 'None.', '');
  L.push('## Interests (searches, sections, teams)', Object.entries(state.topics).sort((a, b) => b[1].n - a[1].n).slice(0, 25).map(([k, v]) => `${k} ×${v.n}`).join(', ') || 'Not enough yet.', '');
  L.push('## Writing muscles', Object.entries(ESSAY_SKILLS).map(([k, s]) => `${s.name}: ${state.essaySkills[k] ? pc(state.essaySkills[k].p) : '-'}`).join(', '), '');
  for (const e of state.essays.filter((x) => x.done).slice(-2)) L.push(`### Essay ${e.id}: ${e.t} (his side: ${e.side})`, ...Object.entries(e.parts).map(([k, v]) => `${k}: ${v}`), '');
  L.push('## Tune-up in use', state.plan ? JSON.stringify({ focus: state.plan.focus, hold: state.plan.hold, newSkills: state.plan.skills.map((s) => s.id), questionsFor: Object.keys(state.plan.questions), forParent: state.plan.forParent }) : 'None yet.');
  return L.join('\n');
}
export { AREA, STRANDS };
