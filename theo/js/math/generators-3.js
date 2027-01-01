// Question generators, part 3: the rest of Korean grade 3 (2022 curriculum) that the first app didn't cover:
// 3-digit + and −, shapes, time, length, decimals, circles, volume, weight, graphs, and story problems.
// Same shape as parts 1 and 2. A teach card is shown only after a first miss ("try first, then compare").
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const fmt = (n) => Number(n).toLocaleString('en');
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
function choice(base, right, wrongs) {
  const options = shuffle([right, ...new Set(wrongs.filter((w) => w !== right))]);
  return { ...base, type: 'choice', options, answer: options.indexOf(right) };
}
const digit = (n, i) => Math.floor(n / 10 ** i) % 10;
const svg = (w, h, body, scale = 1) => `<svg viewBox="0 0 ${w} ${h}" width="${w * scale}" class="pt-pic">${body}</svg>`;
const KIDS = ['Minjun', 'Seoah', 'Jiho', 'Hana', 'Leo', 'Yuna'];

// ---------- pictures ----------
export function clock(h, m, s = null, size = 190) {
  const hand = (deg, len, w, c) => `<line x1="100" y1="100" x2="${100 + len * Math.sin(deg * Math.PI / 180)}" y2="${100 - len * Math.cos(deg * Math.PI / 180)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const nums = Array.from({ length: 12 }, (_, i) => { const a = (i + 1) * 30 * Math.PI / 180; return `<text x="${100 + 72 * Math.sin(a)}" y="${107 - 72 * Math.cos(a)}" text-anchor="middle" font-size="19" fill="#14213D" font-family="Jua">${i + 1}</text>`; }).join('');
  const ticks = Array.from({ length: 60 }, (_, i) => { const a = i * 6 * Math.PI / 180, r = i % 5 ? 89 : 86; return `<line x1="${100 + r * Math.sin(a)}" y1="${100 - r * Math.cos(a)}" x2="${100 + 93 * Math.sin(a)}" y2="${100 - 93 * Math.cos(a)}" stroke="#14213D" stroke-width="${i % 5 ? 1 : 2.5}"/>`; }).join('');
  return `<svg viewBox="0 0 200 200" width="${size}" class="pt-pic"><circle cx="100" cy="100" r="96" fill="#fff" stroke="#FFD86B" stroke-width="5"/>${ticks}${nums}${hand((h % 12) * 30 + m / 2, 44, 8, '#14213D')}${hand(m * 6 + (s || 0) / 10, 68, 5, '#2F6BFF')}${s == null ? '' : hand(s * 6, 78, 2.5, '#E2231A')}<circle cx="100" cy="100" r="5" fill="#14213D"/></svg>`;
}
const poly = (pts, fill = '#9EC5FF') => `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" fill="${fill}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>`;
function angle(deg, rot) {
  const P = (a, l) => [110 + l * Math.cos(a * Math.PI / 180), 110 - l * Math.sin(a * Math.PI / 180)];
  const [a, b] = [P(rot, 90), P(rot + deg, 90)];
  return svg(220, 220, `<path d="M${a[0]} ${a[1]} L110 110 L${b[0]} ${b[1]}" fill="none" stroke="#FFD86B" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`);
}
function ruler(mm) {
  const W = 620, x = (v) => 20 + v * 5.6;
  let t = '';
  for (let v = 0; v <= 104; v++) t += `<line x1="${x(v)}" x2="${x(v)}" y1="60" y2="${v % 10 === 0 ? 92 : v % 5 === 0 ? 82 : 74}" stroke="#14213D" stroke-width="${v % 10 === 0 ? 2.5 : 1.2}"/>` + (v % 10 === 0 ? `<text x="${x(v)}" y="114" text-anchor="middle" font-size="19" font-family="Jua" fill="#14213D">${v / 10}</text>` : '');
  return svg(W, 126, `<rect x="8" y="60" width="${W - 16}" height="62" rx="6" fill="#FFE9A8"/>${t}<rect x="${x(0)}" y="26" width="${mm * 5.6}" height="24" rx="5" fill="#FF9AC4"/>`);
}
function circlePic(r, label) {
  return svg(220, 220, `<circle cx="110" cy="110" r="92" fill="rgba(158,197,255,.25)" stroke="#9EC5FF" stroke-width="5"/><circle cx="110" cy="110" r="5" fill="#fff"/><line x1="${label === 'd' ? 18 : 110}" y1="110" x2="202" y2="110" stroke="#FFD86B" stroke-width="5"/><text x="${label === 'd' ? 110 : 156}" y="98" text-anchor="middle" font-size="22" font-family="Jua" fill="#FFD86B">${label === 'd' ? 2 * r : r} cm</text>`);
}
function tenths(n) {
  const whole = Math.floor(n / 10), rest = n % 10, bars = whole + (rest ? 1 : 0);
  let b = '';
  for (let k = 0; k < bars; k++) for (let i = 0; i < 10; i++) b += `<rect x="${4 + i * 30}" y="${4 + k * 46}" width="30" height="38" fill="${k * 10 + i < n ? '#5ED3C7' : 'rgba(255,255,255,.1)'}" stroke="#fff" stroke-width="2"/>`;
  return svg(308, bars * 46 + 4, b);
}
// picture graph: rows of { label, big, small } where big = 10, small = 1
function pictograph(rows, icon) {
  const h = 46;
  return svg(460, rows.length * h + 46, rows.map((r, i) => `<text x="6" y="${i * h + 32}" font-size="20" font-family="Jua" fill="#FFD86B">${r.label}</text>` +
    Array.from({ length: r.big }, (_, k) => `<text x="${118 + k * 40}" y="${i * h + 36}" font-size="32">${icon}</text>`).join('') +
    Array.from({ length: r.small }, (_, k) => `<text x="${124 + r.big * 40 + k * 21}" y="${i * h + 34}" font-size="16">${icon}</text>`).join('')).join('') +
    `<text x="6" y="${rows.length * h + 34}" font-size="17" font-family="Jua" fill="#fff"><tspan font-size="26">${icon}</tspan> = 10   <tspan font-size="15">${icon}</tspan> = 1</text>`);
}
// bar model: list of rows, each a list of {w (units), t (label), c}
export function bars(rows, unit = 44) {
  const col = ['#FFD86B', '#9EC5FF', '#FF9AC4', '#5ED3C7'];
  const W = Math.max(...rows.map((r) => r.bars.reduce((s, b) => s + b.w, 0))) * unit + 130;
  return svg(W, rows.length * 62 + 6, rows.map((r, i) => {
    let x = 110;
    return `<text x="4" y="${i * 62 + 36}" font-size="19" font-family="Jua" fill="#fff">${r.label}</text>` + r.bars.map((b, k) => { const s = `<rect x="${x}" y="${i * 62 + 6}" width="${b.w * unit}" height="46" rx="6" fill="${b.c || col[i % 4]}" stroke="#14213D" stroke-width="2"/><text x="${x + b.w * unit / 2}" y="${i * 62 + 36}" text-anchor="middle" font-size="20" font-family="Jua" fill="#14213D">${b.t}</text>`; x += b.w * unit; return s; }).join('');
  }).join(''));
}
const hm = (t) => `${Math.floor(t / 60) % 12 || 12}:${String(t % 60).padStart(2, '0')}`;

export const SKILLS3 = {
  // ===== 3-digit + and − (3-1 unit 1) =====
  add3: { name: '3-digit addition', teach: 'add3', gen() {
    let a, b;
    do { a = R(125, 795); b = R(117, 695); } while ((a % 10) + (b % 10) < 10 && digit(a, 1) + digit(b, 1) < 10);
    const ans = a + b;
    const noCarry = ((digit(a, 2) + digit(b, 2)) % 10 + (a + b >= 1000 ? 10 : 0)) * 100 + ((digit(a, 1) + digit(b, 1)) % 10) * 10 + (a + b) % 10;
    return { kind: 'skill', type: 'num', q: `${a} + ${b} = ?`, note: `Ballpark first: about ${fmt(Math.round(a / 100) * 100 + Math.round(b / 100) * 100)}.`, answer: ans, explain: `Hundreds ${Math.floor(a / 100) * 100 + Math.floor(b / 100) * 100}, tens ${(digit(a, 1) + digit(b, 1)) * 10}, ones ${(a % 10) + (b % 10)}. Together: ${fmt(ans)}.`, tag: (v) => (v === noCarry || v === ans - 10 || v === ans - 100 || v === ans - 110 ? 'carryAdd' : null) };
  } },
  sub3: { name: '3-digit subtraction', teach: 'sub3', gen() {
    let a, b;
    do { a = R(312, 942); b = R(125, a - 60); } while (a % 10 >= b % 10 && digit(a, 1) >= digit(b, 1));
    const ans = a - b, flip = [2, 1, 0].reduce((s, i) => s + Math.abs(digit(a, i) - digit(b, i)) * 10 ** i, 0);
    return { kind: 'skill', type: 'num', q: `${a} − ${b} = ?`, note: 'Check with adding when you finish.', answer: ans, explain: `${a} − ${b} = ${ans}. Check: ${ans} + ${b} = ${a}.`, tag: (v) => (v === flip ? 'flipped' : v === ans + 10 || v === ans + 100 || v === ans + 110 ? 'borrow' : null) };
  } },
  missing: { name: 'Missing digit puzzle', teach: null, gen() {
    const a = R(124, 489), b = R(113, 489), s = a + b, i = pick([0, 1, 2]), sa = String(a).split(''), want = +sa[i];
    sa[i] = '□';
    return { kind: 'concept', type: 'num', q: `${sa.join('')} + ${b} = ${s}. What digit is hiding in □?`, answer: want, explain: `Work backwards: ${s} − ${b} = ${a}, so □ is ${want}.` };
  } },
  // ===== Shapes (3-1 unit 2, 3-2 unit 3) =====
  angle: { name: 'Right angles', teach: 'angle', gen() {
    const right = Math.random() < 0.5, deg = right ? 90 : pick([35, 50, 62, 118, 130, 145]), rot = pick([0, 20, 45, 70, 110, 200]);
    return choice({ kind: 'concept', q: 'Is this a right angle (직각)?', pic: angle(deg, rot), explain: right ? 'Yes. The corner of a sheet of paper fits exactly, even though it is turned.' : `No. It is ${deg < 90 ? 'narrower' : 'wider'} than the corner of a sheet of paper.`, tag: () => (right ? 'turnedShape' : null) },
      right ? 'Yes, it’s a right angle' : deg < 90 ? 'No, it’s narrower' : 'No, it’s wider', ['Yes, it’s a right angle', 'No, it’s narrower', 'No, it’s wider']);
  } },
  lines: { name: 'Segments, rays and lines', teach: 'lines', gen() {
    const k = pick(['seg', 'ray', 'line']), L = k === 'line', Ry = k !== 'seg';
    const pic = svg(420, 90, `<line x1="${L ? 30 : 90}" y1="45" x2="${Ry ? 390 : 330}" y2="45" stroke="#FFD86B" stroke-width="5"/>${Ry ? '<path d="M390 45l-16-9v18z" fill="#FFD86B"/>' : ''}${L ? '<path d="M30 45l16-9v18z" fill="#FFD86B"/>' : ''}<circle cx="90" cy="45" r="8" fill="#FF9AC4"/><circle cx="330" cy="45" r="8" fill="#FF9AC4"/><text x="90" y="24" font-size="20" text-anchor="middle" fill="#fff" font-family="Jua">A</text><text x="330" y="24" font-size="20" text-anchor="middle" fill="#fff" font-family="Jua">B</text>`);
    const N = { seg: 'Line segment (선분)', ray: 'Ray (반직선)', line: 'Line (직선)' };
    return choice({ kind: 'concept', q: 'What is this called?', pic, explain: { seg: 'It stops at both points, so it is a line segment (선분).', ray: 'It starts at A and keeps going past B, so it is a ray (반직선).', line: 'It keeps going both ways, so it is a line (직선).' }[k] }, N[k], Object.values(N));
  } },
  shapes: { name: 'Triangles, rectangles, squares', teach: 'shapes', gen() {
    const S = {
      rt: ['Right triangle (직각삼각형)', poly([[50, 170], [50, 40], [200, 170]]), 'It has three sides and one right angle.'],
      tri: ['Just a triangle, no right angle', poly([[30, 170], [125, 50], [215, 170]]), 'It has three sides, but none of its corners is a right angle.'],
      rect: ['Rectangle (직사각형), not a square', poly([[25, 60], [225, 60], [225, 160], [25, 160]]), 'Four right angles, but the sides aren’t all the same length.'],
      sq: ['Square (정사각형)', `<g transform="rotate(${pick([0, 0, 45])} 125 110)">${poly([[65, 50], [185, 50], [185, 170], [65, 170]])}</g>`, 'Four right angles and four equal sides. Turning it doesn’t change that.'],
      para: ['Four sides, no right angles', poly([[70, 55], [235, 55], [180, 160], [15, 160]]), 'It has four sides, but no right angles, so it is not a rectangle.']
    };
    const k = pick(Object.keys(S));
    return choice({ kind: 'concept', q: 'Which name fits this shape best?', pic: svg(250, 220, S[k][1]), explain: S[k][2], tag: () => (k === 'sq' ? 'turnedShape' : null) }, S[k][0], shuffle(Object.keys(S).filter((x) => x !== k)).slice(0, 3).map((x) => S[x][0]));
  } },
  circle: { name: 'Circles: radius and diameter', teach: 'circle', gen() {
    const r = R(2, 15), f = pick(['d', 'r', 'chain']);
    if (f === 'd') return { kind: 'skill', type: 'num', q: `The radius (반지름) is ${r} cm. How long is the diameter (지름)?`, pic: circlePic(r, 'r'), unit: 'cm', answer: 2 * r, explain: `The diameter goes all the way across: 2 radiuses. ${r} × 2 = ${2 * r} cm.`, tag: (v) => (v === r ? 'radDia' : v * 2 === r ? 'radDia' : null) };
    if (f === 'r') return { kind: 'skill', type: 'num', q: `The diameter (지름) is ${2 * r} cm. How long is the radius (반지름)?`, pic: circlePic(r, 'd'), unit: 'cm', answer: r, explain: `The radius is half of the diameter: ${2 * r} ÷ 2 = ${r} cm.`, tag: (v) => (v === 4 * r || v === 2 * r ? 'radDia' : null) };
    const n = R(3, 5);
    return { kind: 'concept', type: 'num', q: `${n} balls sit in a row, touching. Each ball has a radius of ${r} cm. How long is the row?`, unit: 'cm', answer: 2 * r * n, explain: `One ball is ${2 * r} cm wide (2 × ${r}). ${n} balls: ${2 * r} × ${n} = ${2 * r * n} cm.`, tag: (v) => (v === r * n ? 'radDia' : null) };
  } },
  perim: { name: 'Distance around a shape', teach: null, gen() {
    const w = R(5, 24), h = R(3, 15), sq = Math.random() < 0.3;
    if (sq) return { kind: 'skill', type: 'num', q: `A square has sides of ${w} cm. How far is it all the way around?`, unit: 'cm', answer: 4 * w, explain: `Four equal sides: ${w} × 4 = ${4 * w} cm.`, tag: (v) => (v === 2 * w ? 'halfway' : null) };
    return { kind: 'skill', type: 'num', q: `A rectangle is ${w} cm long and ${h} cm wide. How far is it all the way around?`, unit: 'cm', answer: 2 * (w + h), explain: `${w} + ${h} + ${w} + ${h} = ${2 * (w + h)} cm.`, tag: (v) => (v === w + h ? 'halfway' : v === w * h ? 'areaNot' : null) };
  } },
  // ===== Length and time (3-1 unit 5) =====
  mm: { name: 'Millimetres and centimetres', teach: 'mm', gen() {
    const c = R(2, 9), m = R(1, 9), t = c * 10 + m, f = pick(['read', 'to', 'from']);
    if (f === 'read') return { kind: 'skill', type: 'num', q: 'How long is the pink strip?', pic: ruler(t), unit: 'mm', answer: t, explain: `${c} cm is ${c * 10} mm, and ${m} more little lines: ${t} mm.`, tag: (v) => (v === c || v === c + m ? 'unitMix' : null) };
    if (f === 'to') return { kind: 'skill', type: 'num', q: `${c} cm ${m} mm = ? mm`, unit: 'mm', answer: t, explain: `1 cm = 10 mm, so ${c} cm = ${c * 10} mm. Add ${m}: ${t} mm.`, tag: (v) => (v === c + m || v === c * 100 + m ? 'unitMix' : null) };
    return { kind: 'skill', type: 'multi', q: `${t} mm = ? cm ? mm`, fields: ['cm', 'mm'], answer: [c, m], explain: `${t} mm = ${c * 10} mm + ${m} mm = ${c} cm ${m} mm.` };
  } },
  km: { name: 'Kilometres and metres', teach: 'km', gen() {
    const k = R(1, 9), m = pick([R(1, 9) * 100, R(1, 9) * 10, R(1, 9) * 100 + R(1, 9) * 10, R(1, 9)]), t = k * 1000 + m;
    if (Math.random() < 0.5) return { kind: 'skill', type: 'num', q: `${k} km ${m} m = ? m`, unit: 'm', answer: t, explain: `1 km = 1,000 m, so ${k} km = ${fmt(k * 1000)} m. Add ${m}: ${fmt(t)} m.`, tag: (v) => (v !== t && String(v).startsWith(String(k)) ? 'zeroHolder' : v === k + m ? 'unitMix' : null) };
    return { kind: 'skill', type: 'multi', q: `${fmt(t)} m = ? km ? m`, fields: ['km', 'm'], answer: [k, m], explain: `${fmt(t)} m = ${fmt(k * 1000)} m + ${m} m = ${k} km ${m} m.`, tag: (v) => (v[0] === k && v[1] !== m ? 'zeroHolder' : null) };
  } },
  unitsense: { name: 'Which unit fits?', teach: null, gen() {
    const [t, r, w] = pick([['the thickness of a coin', '2 mm', ['2 cm', '2 m']], ['the height of a door', '2 m', ['2 cm', '2 km']], ['the distance from Seoul to Busan', 'about 325 km', ['about 325 m', 'about 325 cm']], ['the length of a pencil', '18 cm', ['18 mm', '18 m']], ['how much a can of cola holds', '250 mL', ['250 L', '25 L']], ['how much a bathtub holds', '200 L', ['200 mL', '20 mL']], ['the weight of a soccer ball', '430 g', ['430 kg', '43 kg']], ['the weight of a 3rd grader', '28 kg', ['28 g', '28 t']], ['the weight of a tennis ball', '58 g', ['58 kg', '5 kg']], ['the length of a soccer pitch', '105 m', ['105 cm', '105 km']], ['the weight of an elephant', '5 t', ['5 kg', '5 g']], ['the time to brush your teeth', '3 minutes', ['3 seconds', '3 hours']]]);
    return choice({ kind: 'sense', q: `What is a sensible size for ${t}?`, explain: `${r.replace(/^./, (c) => c.toUpperCase())} makes sense. Picture the real thing before you pick a unit.`, tag: () => 'unitSense' }, r, w);
  } },
  clock: { name: 'Read the clock', teach: 'clock', gen() {
    const h = R(1, 12), m = R(1, 11) * 5 + pick([0, 0, 1, 2, 3, -1]), sec = Math.random() < 0.4 ? R(1, 11) * 5 : null, hN = h === 12 ? 1 : h + 1;
    if (sec != null) return { kind: 'skill', type: 'multi', q: 'What time is it? The thin red hand shows seconds (초).', pic: clock(h, m, sec), fields: ['hours', 'minutes', 'seconds'], answer: [h, m, sec], explain: `${h} hours, ${m} minutes, ${sec} seconds.`, tag: (v) => (v[0] === hN && m > 30 ? 'nextHour' : v[1] * 5 === m ? 'minuteNumber' : null) };
    return { kind: 'skill', type: 'multi', q: 'What time is it?', pic: clock(h, m), fields: ['hours', 'minutes'], answer: [h, m], explain: `The short hand is ${m > 30 ? `almost at ${hN}, but not there yet, so it is still ${h}` : `just past ${h}`}. The long hand shows ${m} minutes: ${h}:${String(m).padStart(2, '0')}.`, tag: (v) => (v[0] === hN && m > 30 ? 'nextHour' : v[1] * 5 === m ? 'minuteNumber' : null) };
  } },
  addtime: { name: 'Adding time', teach: 'addtime', gen() {
    const t = R(1, 10) * 60 + R(3, 11) * 5, d = pick([25, 35, 40, 45, 50, 55]) + (Math.random() < 0.4 ? 60 : 0), e = t + d;
    const what = pick(['A soccer practice', 'A movie', 'A train ride', 'A swimming lesson']);
    const dur = d >= 60 ? `1 hour ${d - 60} minutes` : `${d} minutes`;
    return { kind: 'skill', type: 'multi', q: `${what} starts at ${hm(t)} and takes ${dur}. When does it end?`, fields: ['hours', 'minutes'], answer: [Math.floor(e / 60) % 12 || 12, e % 60], picAfter: clock(Math.floor(e / 60), e % 60, null, 150), explain: `${hm(t)} plus ${dur} is ${hm(e)}. Every 60 minutes makes a new hour.`, tag: (v) => (v[1] >= 60 || v[1] === (t % 60 + d % 60) % 100 && t % 60 + d % 60 >= 60 ? 'base60' : v[1] === e % 60 && v[0] !== (Math.floor(e / 60) % 12 || 12) ? 'hourCarry' : null) };
  } },
  elapsed: { name: 'How long did it take?', teach: 'elapsed', gen() {
    const t = R(1, 9) * 60 + R(4, 11) * 5, d = R(5, 20) * 5, e = t + d;
    return { kind: 'skill', type: 'num', q: `A game started at ${hm(t)} and finished at ${hm(e)}. How many minutes did it last?`, unit: 'minutes', answer: d, explain: `Count up: ${hm(t)} to ${hm(Math.ceil((t + 1) / 60) * 60)} is ${Math.ceil((t + 1) / 60) * 60 - t} minutes${e > Math.ceil((t + 1) / 60) * 60 ? `, then ${e - Math.ceil((t + 1) / 60) * 60} more` : ''}. That makes ${d} minutes.`, tag: (v) => (v === (Math.floor(e / 60) * 100 + e % 60) - (Math.floor(t / 60) * 100 + t % 60) && v !== d ? 'base60' : null) };
  } },
  minsec: { name: 'Minutes and seconds', teach: 'minsec', gen() {
    const m = R(1, 5), s = R(1, 11) * 5, t = m * 60 + s;
    if (Math.random() < 0.5) return { kind: 'skill', type: 'num', q: `${m} minute${m > 1 ? 's' : ''} ${s} seconds = ? seconds`, unit: 'seconds', answer: t, explain: `1 minute = 60 seconds. ${m} × 60 = ${m * 60}, plus ${s} = ${t} seconds.`, tag: (v) => (v === m * 100 + s ? 'base60' : null) };
    return { kind: 'skill', type: 'multi', q: `${t} seconds = ? minutes ? seconds`, fields: ['minutes', 'seconds'], answer: [m, s], explain: `Take out 60s: ${m} × 60 = ${m * 60}. ${t} − ${m * 60} = ${s}. So ${m} min ${s} s.`, tag: (v) => (v[0] * 100 + v[1] === t ? 'base60' : null) };
  } },
  // ===== Decimals (3-1 unit 6) =====
  dec: { name: 'Tenths as decimals', teach: 'dec', gen() {
    const n = pick([R(1, 9), R(11, 29)]), f = pick(['name', 'len', 'count']), ans = (n / 10).toFixed(1);
    if (f === 'name') return choice({ kind: 'concept', q: 'Each full bar is 1. How much is colored?', pic: tenths(n), explain: `${n} tenths are colored. ${n} tenths = ${ans}.` }, ans, [(n / 100).toFixed(2), String(n), ((n + 10) / 10).toFixed(1)]);
    if (f === 'len') return choice({ kind: 'concept', q: `${Math.floor(n / 10) ? `${Math.floor(n / 10)} cm ` : ''}${n % 10} mm is how many cm?`, explain: `1 mm = 0.1 cm, so ${n} mm = ${ans} cm.` }, `${ans} cm`, [`${n} cm`, `${(n / 100).toFixed(2)} cm`, `${((n + 10) / 10).toFixed(1)} cm`]);
    return { kind: 'concept', type: 'num', q: `${ans} is how many 0.1s?`, pic: tenths(n), answer: n, explain: `0.1 is one tenth. ${ans} is ${n} tenths.` };
  } },
  deccmp: { name: 'Comparing decimals', teach: 'deccmp', gen() {
    let a = R(3, 49), b; do { b = R(3, 49); } while (a === b);
    if (Math.random() < 0.5) { a = R(1, 2) * 10 + R(6, 9); b = (Math.floor(a / 10) + 1) * 10 + R(1, 4); }
    const F = (n) => (n / 10).toFixed(1), big = Math.max(a, b), small = Math.min(a, b);
    return choice({ kind: 'concept', q: `Which is bigger: ${F(a)} or ${F(b)}?`, picAfter: tenths(big), explain: `${F(big)} is ${big} tenths and ${F(small)} is ${small} tenths, so ${F(big)} is bigger.`, tag: () => (big % 10 < small % 10 ? 'tailFirst' : null) }, F(big), [F(small), 'They are the same']);
  } },
  mixed: { name: 'Fractions bigger than 1', teach: 'mixed', gen() {
    const d = R(2, 8), w = R(1, 3), n = R(1, d - 1), top = w * d + n;
    if (Math.random() < 0.5) return { kind: 'skill', type: 'multi', q: `Write ${top}/${d} as a mixed number (대분수).`, fields: ['whole', 'top', 'bottom'], answer: [w, n, d], explain: `${d}/${d} makes 1 whole. ${top} ÷ ${d} = ${w} remainder ${n}, so ${w} and ${n}/${d}.` };
    return { kind: 'skill', type: 'num', q: `${w} and ${n}/${d} = ?/${d}. What is the top number?`, answer: top, explain: `Each whole is ${d}/${d}. ${w} × ${d} = ${w * d}, plus ${n} = ${top}. So ${top}/${d} (가분수).`, tag: (v) => (v === w + n || v === w * 10 + n ? 'wholeForgot' : null) };
  } },
  // ===== Volume and weight (3-2 unit 5) =====
  vol: { name: 'Litres and millilitres', teach: 'vol', gen() {
    const l = R(1, 6), m = pick([R(1, 9) * 100, R(1, 9) * 10, R(1, 9) * 100 + 50]), t = l * 1000 + m;
    if (Math.random() < 0.6) return { kind: 'skill', type: 'num', q: `${l} L ${m} mL = ? mL`, unit: 'mL', answer: t, explain: `1 L = 1,000 mL. ${fmt(l * 1000)} + ${m} = ${fmt(t)} mL.`, tag: (v) => (v !== t && String(v).startsWith(String(l)) ? 'zeroHolder' : null) };
    const a = R(2, 8) * 100, b = R(2, 8) * 100 + 50;
    return { kind: 'skill', type: 'num', q: `You pour ${a} mL of juice and ${b} mL of water into a jug. How many mL are in the jug?`, unit: 'mL', answer: a + b, explain: `${a} + ${b} = ${fmt(a + b)} mL.` };
  } },
  weight: { name: 'Kilograms and grams', teach: 'weight', gen() {
    const k = R(1, 8), g = pick([R(1, 9) * 100, R(1, 9) * 10, R(1, 9) * 100 + 50]), t = k * 1000 + g;
    if (Math.random() < 0.6) return { kind: 'skill', type: 'num', q: `${k} kg ${g} g = ? g`, unit: 'g', answer: t, explain: `1 kg = 1,000 g. ${fmt(k * 1000)} + ${g} = ${fmt(t)} g.`, tag: (v) => (v !== t && String(v).startsWith(String(k)) ? 'zeroHolder' : null) };
    const bag = R(2, 6) * 100, tot = bag + R(4, 12) * 100;
    return { kind: 'concept', type: 'num', q: `A basket with apples weighs ${fmt(tot)} g. The empty basket weighs ${bag} g. How much do the apples weigh?`, unit: 'g', answer: tot - bag, explain: `Take away the basket: ${fmt(tot)} − ${bag} = ${fmt(tot - bag)} g.`, tag: (v) => (v === tot + bag ? 'wrongOp' : null) };
  } },
  // ===== Data (3-2 unit 6) =====
  pict: { name: 'Picture graphs', teach: 'pict', gen() {
    const icon = pick(['⚽', '🍎', '📚', '🐟']), names = shuffle(KIDS).slice(0, 3);
    const rows = names.map((label) => ({ label, big: R(1, 4), small: R(1, 6) })), val = (r) => r.big * 10 + r.small, r = pick(rows);
    if (Math.random() < 0.5) return { kind: 'skill', type: 'num', q: `How many does ${r.label} have?`, pic: pictograph(rows, icon), answer: val(r), explain: `${r.big} big pictures = ${r.big * 10}, and ${r.small} small ones = ${r.small}. Total ${val(r)}.`, tag: (v) => (v === r.big + r.small ? 'countIcons' : null) };
    const sorted = [...rows].sort((a, b) => val(b) - val(a)), diff = val(sorted[0]) - val(sorted[2]);
    return { kind: 'concept', type: 'num', q: 'How many more does the person with the most have than the person with the fewest?', pic: pictograph(rows, icon), answer: diff, explain: `Most: ${sorted[0].label}, ${val(sorted[0])}. Fewest: ${sorted[2].label}, ${val(sorted[2])}. ${val(sorted[0])} − ${val(sorted[2])} = ${diff}.`, tag: (v) => (v === val(sorted[0]) ? 'notFinished' : null) };
  } },
  // ===== Stories =====
  scomp: { name: 'Stories: how many more?', teach: 'scomp', gen() {
    const [A, B] = shuffle(KIDS), a = R(190, 480), d = R(25, 160), more = Math.random() < 0.5;
    const pic = bars([{ label: A, bars: [{ w: 5, t: fmt(a) }] }, { label: B, bars: more ? [{ w: 5, t: '', c: '#9EC5FF' }, { w: 2, t: `+${d}`, c: '#FF9AC4' }] : [{ w: 3.5, t: '?', c: '#9EC5FF' }] }]);
    return { kind: 'concept', type: 'num', q: `${A} scored ${a} points. ${A} scored ${d} ${more ? 'fewer' : 'more'} than ${B}. How many points did ${B} score?`, answer: more ? a + d : a - d, picAfter: pic, explain: `Draw it: ${B}'s bar is ${more ? 'longer' : 'shorter'}. ${a} ${more ? '+' : '−'} ${d} = ${more ? a + d : a - d}.`, tag: (v) => (v === (more ? a - d : a + d) ? 'wordTrap' : null) };
  } },
  stimes: { name: 'Stories: times as many', teach: 'stimes', gen() {
    const [A, B] = shuffle(KIDS), n = R(3, 6), a = R(12, 45), f = pick(['x', 'tot']);
    const pic = bars([{ label: A, bars: [{ w: 1.6, t: a }] }, { label: B, bars: Array.from({ length: n }, () => ({ w: 1.6, t: a })) }], 40);
    if (f === 'x') return { kind: 'concept', type: 'num', q: `${A} has ${a} soccer cards. ${B} has ${n} times as many. How many cards does ${B} have?`, answer: a * n, picAfter: pic, explain: `${B} has ${n} bars of ${a}: ${a} × ${n} = ${a * n}.`, tag: (v) => (v === a + n ? 'wrongOp' : null) };
    return { kind: 'concept', type: 'num', q: `${A} has ${a} soccer cards. ${B} has ${n} times as many. How many cards do they have together?`, answer: a * (n + 1), picAfter: pic, explain: `Count the bars: 1 + ${n} = ${n + 1} bars of ${a}. ${a} × ${n + 1} = ${a * (n + 1)}.`, tag: (v) => (v === a * n ? 'notFinished' : null) };
  } },
  stwo: { name: 'Two-step stories', teach: 'stwo', gen() {
    const f = pick(['money', 'left', 'share']);
    if (f === 'money') { const n = R(2, 5), p = R(6, 14) * 100, pay = Math.ceil((n * p + 1) / 5000) * 5000; return { kind: 'concept', type: 'num', q: `A snack costs ${fmt(p)} won. You buy ${n} and pay with ${fmt(pay)} won. How much change do you get?`, unit: 'won', answer: pay - n * p, explain: `Cost: ${fmt(p)} × ${n} = ${fmt(n * p)}. Change: ${fmt(pay)} − ${fmt(n * p)} = ${fmt(pay - n * p)} won.`, tag: (v) => (v === n * p ? 'notFinished' : v === pay - p ? 'skippedStep' : null) }; }
    if (f === 'left') { const r = R(4, 9), c = R(12, 24), g = R(11, r * c - 20); return { kind: 'concept', type: 'num', q: `A stand has ${r} rows of ${c} seats. ${g} fans are already sitting. How many seats are empty?`, unit: 'seats', answer: r * c - g, explain: `All seats: ${r} × ${c} = ${r * c}. Empty: ${r * c} − ${g} = ${r * c - g}.`, tag: (v) => (v === r * c ? 'notFinished' : null) }; }
    const k = R(3, 6), e = R(4, 9), x = R(3, 8), t = k * e + x;
    return { kind: 'concept', type: 'num', q: `You have ${t} stickers. You keep ${x} and share the rest equally with ${k} friends. How many does each friend get?`, answer: e, explain: `To share: ${t} − ${x} = ${k * e}. Each friend: ${k * e} ÷ ${k} = ${e}.`, tag: (v) => (v === k * e ? 'notFinished' : null) };
  } }
};

const eq = (s) => () => `<div class="big-eq">${s}</div>`;
export const TEACH3 = {
  add3: [{ text: 'Add ones, tens, then hundreds. When a place reaches 10, send 1 to the next place.', pic: eq('  275<br>+ 148<br>ones 13 → write 3, carry 1<br>= 423') }],
  sub3: [{ text: 'If the top digit is too small, open a bundle: 1 ten becomes 10 ones, 1 hundred becomes 10 tens.', pic: eq('523 − 178<br>= 4 hundreds, 11 tens, 13 ones<br>− 178 = 345') }, { text: 'Never flip the digits around. Check by adding back.', pic: eq('345 + 178 = 523 ✅') }],
  angle: [{ text: 'A right angle (직각) is a perfect square corner, like the corner of a sheet of paper. Turning it doesn’t change it.', pic: () => angle(90, 25) }],
  lines: [{ text: 'A segment (선분) stops at both ends. A ray (반직선) starts at one point and keeps going. A line (직선) keeps going both ways.', pic: eq('A ●——● B 선분<br>A ●——●→ 반직선<br>←●——●→ 직선') }],
  shapes: [{ text: 'Look at the corners first, then the sides. Four right angles make a rectangle (직사각형). If all four sides are equal too, it is a square (정사각형).', pic: () => svg(420, 150, `${poly([[10, 30], [210, 30], [210, 120], [10, 120]])}${poly([[290, 30], [380, 30], [380, 120], [290, 120]], '#FF9AC4')}`) }],
  circle: [{ text: 'The radius (반지름) goes from the centre to the edge. The diameter (지름) goes all the way across through the centre, so it is 2 radiuses.', pic: () => `<div class="row">${circlePic(5, 'r')}${circlePic(5, 'd')}</div>` }],
  mm: [{ text: '1 cm is cut into 10 little parts. Each one is 1 mm. So 1 cm = 10 mm.', pic: () => ruler(34) }, { text: 'This strip is 3 cm and 4 mm: 30 + 4 = 34 mm.', pic: eq('3 cm 4 mm = 34 mm') }],
  km: [{ text: '1 km = 1,000 m, about a 15-minute walk. Keep three places for the metres, even if some are 0.', pic: eq('2 km 300 m = 2,300 m<br>2 km 30 m = 2,030 m<br>2 km 3 m = 2,003 m') }],
  clock: [{ text: 'The short hand shows the hour. If it hasn’t reached the next number, that hour hasn’t started yet.', pic: () => clock(3, 50) }, { text: 'The long hand: each big number is 5 minutes. At 10 it is 50 minutes. So this clock says 3:50, not 4:50.', pic: eq('10 × 5 = 50 minutes<br>3:50') }],
  addtime: [{ text: 'An hour has 60 minutes, not 100. Jump to the next hour first, then add what is left.', pic: eq('2:45 + 30 minutes<br>2:45 → 3:00 (15)<br>3:00 → 3:15 (15 more)') }],
  elapsed: [{ text: 'Count up to the next hour, then keep going. Don’t subtract like normal numbers, because an hour is 60 minutes.', pic: eq('2:40 → 3:00 is 20<br>3:00 → 3:25 is 25<br>45 minutes') }],
  minsec: [{ text: '1 minute = 60 seconds. So 2 minutes is 120 seconds, not 200.', pic: eq('2 min 15 s<br>= 60 + 60 + 15<br>= 135 s') }],
  dec: [{ text: 'Cut 1 into 10 equal parts. Each part is one tenth, written 0.1 (영 점 일).', pic: () => tenths(3) }, { text: '3 parts is 0.3. One full bar and 3 parts is 13 tenths, or 1.3.', pic: () => tenths(13) }],
  deccmp: [{ text: 'Compare the whole number first, then the tenths. 2.1 is bigger than 1.9, because 2 wholes beat 1 whole.', pic: eq('1.9 = 19 tenths<br>2.1 = 21 tenths') }],
  mixed: [{ text: 'When the top is bigger than the bottom, there is at least one whole inside. 7/4 = 4/4 + 3/4 = 1 and 3/4.', pic: eq('7/4 = 4/4 + 3/4<br>= 1 and 3/4') }],
  vol: [{ text: '1 L = 1,000 mL. A big milk carton is 1 L. Keep three places for the mL.', pic: eq('1 L 50 mL = 1,050 mL<br>1 L 500 mL = 1,500 mL') }],
  weight: [{ text: '1 kg = 1,000 g. A bag of sugar is about 1 kg. Keep three places for the grams.', pic: eq('3 kg 80 g = 3,080 g<br>3 kg 800 g = 3,800 g') }],
  pict: [{ text: 'Read the key first! Here a big picture means 10 and a small one means 1.', pic: () => pictograph([{ label: 'Hana', big: 2, small: 3 }], '⚽') }, { text: '2 big + 3 small = 20 + 3 = 23, not 5.', pic: eq('2 × 10 + 3 = 23') }],
  scomp: [{ text: 'Don’t trust the words “more” or “fewer” alone. Draw two bars and ask: whose bar is longer?', pic: () => bars([{ label: 'Leo', bars: [{ w: 5, t: '200' }] }, { label: 'Yuna', bars: [{ w: 5, t: '', c: '#9EC5FF' }, { w: 2, t: '+50', c: '#FF9AC4' }] }]) }, { text: '“Leo has 50 fewer than Yuna” means Yuna has MORE: 200 + 50 = 250.', pic: eq('200 + 50 = 250') }],
  stimes: [{ text: '“3 times as many” means 3 bars of the same size.', pic: () => bars([{ label: 'Jiho', bars: [{ w: 1.6, t: '12' }] }, { label: 'Hana', bars: [1, 2, 3].map(() => ({ w: 1.6, t: '12' })) }]) }],
  stwo: [{ text: 'Some stories need two steps. Ask: what do I need to know first? Then read the question again before you answer.', pic: eq('1. Find the total<br>2. Answer the question<br>3. Read it again ✅') }]
};
