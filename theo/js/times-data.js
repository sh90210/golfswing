// Loads the Theo Times straight from its own app, so the nightly paper keeps working as it does now.
import { TIMES_DATA } from './data/config.js';
import { state } from './store.js';
let index; const editions = new Map();
const get = async (p) => { const r = await fetch(TIMES_DATA + p, { cache: 'no-cache' }); if (!r.ok) throw new Error('missing'); return r.json(); };
export async function getIndex() { if (!index) { index = await get('index.json'); index.editions.sort((a, b) => (a.date < b.date ? 1 : -1)); } return index; }
export async function getEdition(d) { if (!/^\d{4}-\d\d-\d\d$/.test(d)) throw new Error('bad date'); if (!editions.has(d)) editions.set(d, await get(`editions/${d}.json`)); return editions.get(d); }
export const visible = (e) => e.stories.filter((s) => !state.times.hidden.includes(`${e.date}/${s.id}`));
export const story = (d, id) => (state.times.stories[`${d}/${id}`] ||= { quiz: {}, quizDone: false, right: 0, act: false });
export async function freshStories() { const i = await getIndex(), d = i.editions[0]?.date; if (!d) return 0; const e = await getEdition(d); return visible(e).filter((s) => !state.times.stories[`${d}/${s.id}`]?.quizDone).length; }
