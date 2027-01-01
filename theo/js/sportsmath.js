// Maths made from the real league table. Each question feeds the same skill map as normal training.
const pickN = (a, n, rnd) => a.map((x) => [rnd(), x]).sort((x, y) => x[0] - y[0]).slice(0, n).map((x) => x[1]);
const nm = (r) => r.team.short || r.team.name;
export function tableQuestions(rows, n = 5, rnd = Math.random) {
  const ok = rows.filter((r) => r.played > 0), out = [];
  if (ok.length < 4) return out;
  const two = () => pickN(ok, 2, rnd);
  const make = [
    () => { const r = pickN(ok.filter((x) => x.won > 0 && x.draw > 0), 1, rnd)[0]; return r && { skill: 'stwo', q: `A win is 3 points and a draw is 1 point. ${nm(r)} have ${r.won} wins and ${r.draw} draws. How many points is that?`, answer: r.won * 3 + r.draw, unit: 'points', explain: `${r.won} × 3 = ${r.won * 3}, then + ${r.draw} = ${r.won * 3 + r.draw}.`, tag: (v) => (v === r.won * 3 ? 'notFinished' : v === r.won + r.draw ? 'skippedStep' : null) }; },
    () => { const [a, b] = two().sort((x, y) => y.pts - x.pts); return a.pts !== b.pts && { skill: 'scomp', q: `${nm(a)} have ${a.pts} points. ${nm(b)} have ${b.pts}. How many more points do ${nm(a)} have?`, answer: a.pts - b.pts, unit: 'points', explain: `${a.pts} − ${b.pts} = ${a.pts - b.pts}.`, tag: (v) => (v === a.pts + b.pts ? 'wordTrap' : null) }; },
    () => { const r = pickN(ok.filter((x) => x.gf > x.ga), 1, rnd)[0]; return r && { skill: 'mental', q: `${nm(r)} scored ${r.gf} goals and let in ${r.ga}. What is their goal difference?`, answer: r.gf - r.ga, explain: `Goal difference is goals scored − goals let in: ${r.gf} − ${r.ga} = ${r.gf - r.ga}.` }; },
    () => { const r = pickN(ok.filter((x) => x.won > 1), 1, rnd)[0]; return r && { skill: 'stimes', q: `${nm(r)} won ${r.won} games. Each win gives 3 points. How many points came from wins?`, answer: r.won * 3, unit: 'points', explain: `${r.won} groups of 3 is ${r.won * 3}.`, tag: (v) => (v === r.won + 3 ? 'wrongOp' : null) }; },
    () => { const [a, b] = two(); return { skill: 'mental', q: `${nm(a)} scored ${a.gf} goals and ${nm(b)} scored ${b.gf}. How many goals is that together?`, answer: a.gf + b.gf, unit: 'goals', explain: `${a.gf} + ${b.gf} = ${a.gf + b.gf}.` }; },
    () => { const r = pickN(ok, 1, rnd)[0], g = Math.round(r.gf / 10) * 10, o = [g, g + 20, Math.max(0, g - 20)]; return new Set(o).size === 3 && Math.abs(r.gf - g) < 5 && { skill: 'r10', type: 'choice', q: `${nm(r)} scored ${r.gf} goals. About how many is that, to the nearest ten?`, options: o.map(String), answer: 0, explain: `${r.gf} is closest to ${g}.` }; },
    () => { const [a, b] = two().sort((x, y) => y.pts - x.pts), d = a.pts - b.pts, w = Math.ceil(d / 3); return d > 3 && d < 28 && d % 3 && { skill: 'remstory', q: `${nm(b)} are ${d} points behind ${nm(a)}. A win is 3 points. If ${nm(a)} get no more points, how many wins do ${nm(b)} need to catch them or go past?`, answer: w, unit: 'wins', explain: `${d} ÷ 3 = ${Math.floor(d / 3)} with ${d % 3} left over. Those last points need one more win: ${w}.`, tag: (v) => (v === w - 1 ? 'noRoundUp' : null) }; }
  ];
  let i = Math.floor(rnd() * make.length);
  for (let tries = 0; out.length < n && tries < 60; tries++) {
    const q = make[i++ % make.length]();
    if (!q || out.some((x) => x.q === q.q)) continue;
    if (q.type === 'choice') { const o = pickN(q.options.map((_, k) => k), 3, rnd); out.push({ kind: 'word', ...q, options: o.map((k) => q.options[k]), answer: o.indexOf(0) }); } else out.push({ kind: 'word', type: 'num', ...q });
  }
  return out;
}
