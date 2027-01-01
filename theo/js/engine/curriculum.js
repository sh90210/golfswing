// The skill map: every math skill, what it builds on, and where it sits in Korean school.
// `path` order is the order the planner prefers when everything else is equal. It follows the learning path
// in an order that builds: understand tens → estimate → break apart → check → divide → fractions.
import { SKILLS as GEN12, TEACH as TEACH12 } from '../math/generators-1.js';
import { SKILLS3, TEACH3 } from '../math/generators-3.js';

export const GEN = { ...GEN12, ...SKILLS3 };
export const TEACH = { ...TEACH12, ...TEACH3 };

export const STRANDS = {
  tens: { name: 'Power of Ten', ko: '자릿값', sub: 'Why the zeros are there' },
  sense: { name: 'Ballpark', ko: '어림하기', sub: 'How big should it be?' },
  addsub: { name: 'Plus and Minus', ko: '덧셈과 뺄셈', sub: 'In your head and on paper' },
  mult: { name: 'Break It Apart', ko: '곱셈', sub: 'Big multiplication, made of small ones' },
  check: { name: 'Check Like a Pro', ko: '검산', sub: 'Catch your own slips' },
  div: { name: 'Divide and Conquer', ko: '나눗셈', sub: 'Sharing, leftovers, big division' },
  frac: { name: 'Parts of a Whole', ko: '분수와 소수', sub: 'Fractions and decimals' },
  shape: { name: 'Shapes', ko: '도형', sub: 'Angles, squares, circles' },
  measure: { name: 'Measure It', ko: '시간·길이·무게', sub: 'Clocks, rulers, scales' },
  story: { name: 'Stories and Graphs', ko: '문장제와 자료', sub: 'Draw it, then solve it' }
};

// id: [strand, prerequisites, Korean unit]
const MAP = {
  x10: ['tens', [], '4-1'], tens: ['tens', ['x10'], '3-1 · 4 곱셈'], hund: ['tens', ['tens'], '3-2 · 1 곱셈'], tt: ['tens', ['tens'], '3-2 · 1 곱셈'], pattern: ['tens', ['tt'], ''], zfix: ['tens', ['tt'], ''],
  r10: ['sense', [], '4-2'], r100: ['sense', ['r10'], '4-2'], est: ['sense', ['r10', 'tt'], ''], reason: ['sense', ['est'], ''], digits: ['sense', ['est'], ''], line: ['sense', ['est'], ''], unitsense: ['measure', [], '3-2 · 5 들이와 무게'],
  mental: ['addsub', [], ''], add3: ['addsub', [], '3-1 · 1 덧셈과 뺄셈'], sub3: ['addsub', ['add3'], '3-1 · 1 덧셈과 뺄셈'], missing: ['addsub', ['add3', 'sub3'], '3-1 · 1 덧셈과 뺄셈'],
  split: ['mult', ['tens'], '3-1 · 4 곱셈'], x21: ['mult', ['split'], '3-1 · 4 곱셈'], area22: ['mult', ['tt', 'split'], '3-2 · 1 곱셈'], miscon: ['mult', ['area22'], ''], col22: ['mult', ['area22'], '3-2 · 1 곱셈'], col32: ['mult', ['col22', 'hund'], '4-1 · 곱셈과 나눗셈'],
  lastd: ['check', ['x21'], ''], judge: ['check', ['lastd', 'reason'], ''], estsolve: ['check', ['est', 'col22'], ''], keep: ['check', ['lastd'], ''],
  dfact: ['div', [], '3-1 · 3 나눗셈'], rem: ['div', ['dfact'], '3-2 · 2 나눗셈'], remstory: ['div', ['rem'], '3-2 · 2 나눗셈'], dtens: ['div', ['dfact', 'x10'], '3-2 · 2 나눗셈'], dsplit: ['div', ['dtens'], '3-2 · 2 나눗셈'], d21: ['div', ['dsplit'], '3-2 · 2 나눗셈'], dcheck: ['div', ['d21'], '3-2 · 2 나눗셈'], pq: ['div', ['d21'], '4-1 · 곱셈과 나눗셈'], d31: ['div', ['d21'], '3-2 · 2 나눗셈'], d32: ['div', ['pq'], '4-1 · 곱셈과 나눗셈'],
  fname: ['frac', [], '3-1 · 6 분수와 소수'], funit: ['frac', ['fname'], '3-1 · 6 분수와 소수'], fsame: ['frac', ['fname'], '3-1 · 6 분수와 소수'], fline: ['frac', ['fname'], ''], dec: ['frac', ['fname'], '3-1 · 6 분수와 소수'], deccmp: ['frac', ['dec'], '3-1 · 6 분수와 소수'], fof: ['frac', ['fname', 'dfact'], '3-2 · 4 분수'], mixed: ['frac', ['fname'], '3-2 · 4 분수'], fequiv: ['frac', ['fsame'], '5-1'],
  lines: ['shape', [], '3-1 · 2 평면도형'], angle: ['shape', [], '3-1 · 2 평면도형'], shapes: ['shape', ['angle'], '3-1 · 2 평면도형'], circle: ['shape', [], '3-2 · 3 원'], perim: ['shape', ['shapes'], '5-1'],
  clock: ['measure', [], '3-1 · 5 길이와 시간'], mm: ['measure', [], '3-1 · 5 길이와 시간'], km: ['measure', ['mm'], '3-1 · 5 길이와 시간'], minsec: ['measure', ['clock'], '3-1 · 5 길이와 시간'], addtime: ['measure', ['clock'], '3-1 · 5 길이와 시간'], elapsed: ['measure', ['addtime'], '3-1 · 5 길이와 시간'], vol: ['measure', [], '3-2 · 5 들이와 무게'], weight: ['measure', [], '3-2 · 5 들이와 무게'],
  scomp: ['story', ['add3'], ''], stimes: ['story', ['x21'], ''], pict: ['story', [], '3-2 · 6 자료의 정리'], stwo: ['story', ['scomp', 'stimes'], '']
};
const PATH = ['x10', 'tens', 'add3', 'tt', 'clock', 'r10', 'mental', 'dfact', 'pattern', 'sub3', 'angle', 'zfix', 'est', 'fname', 'mm', 'lines', 'reason', 'hund', 'split', 'shapes', 'r100', 'addtime', 'funit', 'x21', 'scomp', 'minsec', 'dec', 'line', 'km', 'digits', 'area22', 'fsame', 'elapsed', 'stimes', 'miscon', 'deccmp', 'missing', 'col22', 'lastd', 'rem', 'unitsense', 'keep', 'judge', 'circle', 'remstory', 'dtens', 'estsolve', 'pict', 'dsplit', 'fline', 'vol', 'd21', 'fof', 'weight', 'stwo', 'mixed', 'dcheck', 'd31', 'col32', 'pq', 'fequiv', 'perim', 'd32'];

export const SKILLS = Object.fromEntries(PATH.map((id, i) => [id, { id, name: GEN[id].name, strand: MAP[id][0], pre: MAP[id][1], kr: MAP[id][2], order: i, teach: GEN[id].teach }]));
export const SKILL_IDS = PATH;
if (PATH.length !== Object.keys(MAP).length) throw new Error('curriculum: PATH and MAP disagree');

// What a wrong answer usually means: a message for Theo, a plain explanation for grown-ups,
// and the skills that fix the cause (often an earlier skill than the one he missed).
const T = (tip, adult, roots) => ({ tip, adult, roots });
export const TAGS = {
  lostZero: T('Looks like a zero went missing. Count the tens and hundreds!', 'Drops a zero when multiplying by tens', ['tens', 'tt']),
  lostZeros: T('Two zeros went missing. Tens × tens makes hundreds!', 'Drops two zeros when multiplying tens by tens', ['tt']),
  extraZero: T('One zero too many. Check what each number really is.', 'Adds an extra zero', ['x10', 'tens']),
  tensVsNumber: T('Close! The question asks how many tens, not the whole number.', 'Mixes up “how many tens” with the number itself', ['tens']),
  wrongWay: T('÷ 10 makes a number smaller, not bigger.', 'Moves digits the wrong way for ÷ 10', ['x10']),
  partMissing: T('You only counted one part. Add both parts together!', 'Forgets to add one of the parts', ['split']),
  carry: T('So close! Check your carrying.', 'Drops a carry in multiplication', ['x21']),
  wholeNotPart: T('Multiply the part, not the whole number. Each box is one small multiplication.', 'Uses the whole number inside one box of the area model', ['area22']),
  rowZero: T('The second row is × tens, so it must end in 0!', 'Forgets that the second row stands for tens', ['tt', 'area22']),
  qIsMultiple: T('The answer is how many groups, not how many you used up.', 'Writes the amount used instead of the number of groups', ['rem']),
  noRoundUp: T('The leftover kids need a car too!', 'Ignores leftovers that still matter in the story', ['remstory']),
  roundedUp: T('Only full boxes count. The leftovers can’t fill one.', 'Counts a group that isn’t full', ['remstory']),
  onlyUnit: T('That’s one group. How many groups does the fraction ask for?', 'Finds 1/4 of a set when asked for 3/4', ['fof']),
  carryAdd: T('A place went over 10. Did you send the 1 along?', 'Drops a carry in addition', ['add3']),
  flipped: T('You flipped a digit around. Open a bundle of ten instead.', 'Subtracts the smaller digit from the bigger one, whichever is on top', ['sub3']),
  borrow: T('You opened a bundle, so that place has one less now.', 'Borrows but doesn’t reduce the next place', ['sub3']),
  turnedShape: T('Turn your head! Turning a shape doesn’t change its corners.', 'Thinks a turned shape is a different shape', ['angle']),
  radDia: T('Radius is halfway. Diameter is all the way across.', 'Mixes up radius and diameter', ['circle']),
  halfway: T('That’s only half the way around. Walk past every side.', 'Adds two sides of a rectangle instead of four', ['perim']),
  areaNot: T('You multiplied. The way around is adding the sides.', 'Mixes up area and perimeter', ['perim']),
  unitMix: T('Change the units first, then add.', 'Adds numbers with different units', ['mm']),
  zeroHolder: T('Keep three places. Put a 0 where there is nothing.', 'Loses the place-holding zero (2 km 30 m → 230 m)', ['km']),
  unitSense: T('Picture the real thing. How big is it?', 'Picks a unit without picturing the real size', ['unitsense']),
  nextHour: T('The short hand hasn’t reached that number yet.', 'Reads the next hour when the minute hand is past 6', ['clock']),
  minuteNumber: T('Each big number on the clock is 5 minutes.', 'Reads the clock number instead of the minutes', ['clock']),
  base60: T('An hour has 60 minutes, not 100!', 'Treats time like ordinary base-ten numbers', ['addtime', 'minsec']),
  hourCarry: T('The minutes are right. Did you move to the next hour?', 'Forgets to carry into the hour', ['addtime']),
  tailFirst: T('Look at the whole number first, then the tenths.', 'Compares only the digits after the point', ['deccmp']),
  wholeForgot: T('Each whole is made of pieces too. Turn it into pieces first.', 'Adds the whole number to the top', ['mixed']),
  countIcons: T('Check the key! A big picture is worth 10.', 'Counts pictures instead of reading the key', ['pict']),
  wordTrap: T('Draw two bars. Who has the longer one?', 'Adds or subtracts because of the word “more” or “fewer”', ['scomp']),
  wrongOp: T('Read it again. What is happening in the story?', 'Picks the wrong operation', ['scomp', 'stimes']),
  notFinished: T('Good first step! Now read the question again.', 'Stops after the first step of a two-step problem', ['stwo']),
  skippedStep: T('You bought more than one. Find the whole cost first.', 'Skips the first step', ['stwo'])
};

// Korean school year starts in March. Before Theo starts grade 3, "upcoming" is 3-1.
export function schoolTerm(date, grade3Start = 2027) {
  const y = date.getFullYear(), m = date.getMonth() + 1;
  const sy = m <= 2 ? y - 1 : y, grade = 3 + (sy - grade3Start), sem = m <= 2 || m >= 9 || (m === 8 && date.getDate() > 20) ? 2 : 1;
  const next = m <= 2 ? `${grade + 1}-1` : sem === 1 ? `${grade}-2` : `${grade + 1}-1`;
  return { now: `${grade}-${sem}`, next, vacation: m <= 2 };
}
