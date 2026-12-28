// Works out when the swing started, reached the top and hit the ball, from the hands alone.
// Positions arrive only ~15-30 times a second, so moments are read from the shape of the
// movement between frames rather than from the nearest frame.
(() => {
  'use strict';

  // pts: [{ t, hx, hy, S }] in time order (S = torso length, same units as hx/hy).
  function measure(pts) {
    if (!pts || pts.length < 8) return null;
    const S = [...pts.map((p) => p.S)].sort((a, b) => a - b)[pts.length >> 1];
    if (!S) return null;
    // Light smoothing: a 3-point median removes single bad readings and keeps timing.
    const med = (a, b, c) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
    const P = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      return { t: p.t, x: med(a.hx, p.hx, b.hx) / S, y: med(a.hy, p.hy, b.hy) / S };
    });

    // The downswing is the fastest sustained drop of the hands.
    let iFast = -1, best = 0;
    for (let i = 0; i < P.length; i++) {
      let j = i;
      while (j < P.length - 1 && P[j].t - P[i].t < 0.12) j++;
      const v = (P[j].y - P[i].y) / Math.max(0.05, P[j].t - P[i].t);
      if (v > best) { best = v; iFast = i; }
    }
    if (iFast < 0 || best < 0.8) return null;

    let iTop = iFast;
    for (let i = iFast; i >= 0 && P[iFast].t - P[i].t <= 1; i--) if (P[i].y < P[iTop].y) iTop = i;
    let iLow = iFast;
    for (let i = iFast; i < P.length && P[i].t - P[iFast].t <= 0.5; i++) if (P[i].y > P[iLow].y) iLow = i;
    if (iLow <= iTop) return null;

    // First time after index `from` (moving by `dir`) that f(point) passes `level`, read between frames.
    const cross = (from, dir, f, level) => {
      for (let i = from + dir; i >= 0 && i < P.length; i += dir) {
        const b = f(P[i]);
        if (b >= level) {
          const a = f(P[i - dir]);
          const u = b === a ? 1 : (level - a) / (b - a);
          return P[i - dir].t + (P[i].t - P[i - dir].t) * Math.min(1, Math.max(0, u));
        }
      }
      return null;
    };
    // Something speeding up from rest covers 4x the distance in 2x the time, so two
    // readings are enough to find the moment it left.
    const NEAR = 0.07, FAR = 0.28;

    const drop = (p) => p.y - P[iTop].y;
    const d1 = cross(iTop, 1, drop, NEAR), d2 = cross(iTop, 1, drop, FAR);
    if (d1 === null || d2 === null) return null;
    const top = Math.max(P[iTop].t - 0.03, 2 * d1 - d2);

    // Impact: halfway between the hands passing the same height on the way in and out.
    const rise = (p) => P[iLow].y - p.y;
    const a = cross(iLow, -1, rise, 0.15), b = cross(iLow, 1, rise, 0.15);
    const impact = a !== null && b !== null && b - a < 0.35 ? (a + b) / 2 : P[iLow].t;

    // Address: where the hands rested before they went up.
    let iAddr = iTop;
    for (let i = iTop; i >= 0 && P[iTop].t - P[i].t <= 2.2; i--) if (P[i].y > P[iAddr].y) iAddr = i;
    if (P[iAddr].y - P[iTop].y < 0.4) return null;
    const rest = P[iAddr];
    const away = (p) => Math.hypot(p.x - rest.x, p.y - rest.y);
    // Walk back from the top to the last moment the hands were still at rest.
    let iRest = iAddr;
    for (let i = iTop; i >= iAddr; i--) if (away(P[i]) < NEAR) { iRest = i; break; }
    const s1 = cross(iRest, 1, away, NEAR), s2 = cross(iRest, 1, away, FAR);
    if (s1 === null || s2 === null) return null;
    const start = Math.max(P[0].t, 2 * s1 - s2);

    // Finish: hands highest after impact.
    let iEnd = iLow;
    for (let i = iLow; i < P.length && P[i].t - impact <= 1.2; i++) if (P[i].y < P[iEnd].y) iEnd = i;

    const back = top - start, down = impact - top;
    if (back < 0.35 || back > 2.2 || down < 0.12 || down > 0.7) return null;
    const r = (n) => Math.round(n * 1000) / 1000;
    return { start: r(start), top: r(top), impact: r(impact), finish: r(Math.max(P[iEnd].t, impact + 0.1)), back: r(back), down: r(down), ratio: Math.round((back / down) * 10) / 10 };
  }

  const api = { measure };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { window.GS = window.GS || {}; window.GS.timing = api; }
})();
