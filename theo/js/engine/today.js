// "Today's three plays": a small balanced plan, chosen each day and kept steady until tomorrow.
import { rank } from './planner.js';
import { hotTags, isDue } from './model.js';
import { SKILLS } from './curriculum.js';
const DAY = 86400000;
// facts: {newStories, dueWords, draft, exploreIdea, essayIdea, match}
export function choosePlays(state, facts = {}, now = Date.now(), skills = SKILLS) {
  const idle = (a) => { const l = state.areas[a]?.last; return l ? Math.min(6, (now - l) / DAY) : 3; };
  const top = rank(state.math, { now, skills, plan: state.plan || {}, grade3Start: state.grade3Start })[0];
  const due = Object.keys(skills).filter((id) => isDue(state.math, id, now)).length, hot = hotTags(state.math).length;
  const c = [];
  const s = top && skills[top.id];
  c.push({ area: 'math', href: '#/math/go', score: 2 + idle('math') * 0.1, label: s ? s.name : 'Keep it sharp', why: hot ? 'Let’s fix one tricky thing for good' : due >= 3 ? `${due} skills are ready for a quick check` : s && state.math.skills[s.id]?.n ? 'You’ve already started this one' : top?.why?.includes('coming up at school') || top?.why?.includes('needed for what school does next') ? 'Get ready for what school does next' : 'A new one for you' });
  if (facts.newStories) c.push({ area: 'times', href: '#/times', score: 1.5 + idle('times') * 0.12, label: 'Today’s paper', why: `${facts.newStories} new ${facts.newStories === 1 ? 'story' : 'stories'} to read` });
  if (facts.dueWords >= 3) c.push({ area: 'words', href: '#/words/go', score: 1 + Math.min(0.6, facts.dueWords * 0.05) + idle('words') * 0.1, label: 'Word workout', why: `${facts.dueWords} words want to be remembered` });
  c.push({ area: 'write', href: facts.draft ? `#/write/essay/${facts.draft.id}` : '#/write', score: (facts.draft ? 1.3 : 0.7) + idle('write') * 0.16, label: facts.draft ? 'Finish your essay' : facts.essayIdea || 'Write your opinion', why: facts.draft ? facts.draft.t : 'You pick the side, you make the case' });
  c.push({ area: 'explore', href: facts.exploreIdea ? `#/explore/${encodeURIComponent(facts.exploreIdea)}` : '#/explore', score: 0.8 + idle('explore') * 0.13, label: facts.exploreIdea || 'Explore anything', why: facts.exploreIdea ? 'Something you might love' : 'Type any word and see what happens' });
  c.push({ area: 'sports', href: '#/sports/math', score: 0.55 + idle('sports') * 0.1, label: 'Table maths', why: 'Real points from the real table' });
  return c.sort((a, b) => b.score - a.score).slice(0, 3).map(({ score, ...p }) => p);
}
