// Live swing detector. Fed a few body positions a second, it says when a golf swing
// has just happened. No camera or browser code in here, so it can be tested on its own.
//
// A swing is: hands together and low → hands up high → hands drop fast → hands up again.
// All distances are in torso lengths, so it doesn't matter how far away the golfer stands.
(() => {
  'use strict';

  const R = {
    keep: 5,            // seconds of positions to remember
    follow: 0.45,       // hands must rise this much after impact
    followTime: 1.2,    // ...within this many seconds
    drop: 0.65,         // hands must drop this much from the top
    dropTime: 0.8,      // ...within this many seconds
    dropSpeed: 1.8,     // fastest part of the drop, torso lengths per second
    topBelowShoulder: 0.35, // hands at the top must be at least this close to shoulder height
    backTime: 2.8,      // hands were low and together at most this long before the top
    backRise: 0.6,
    together: 0.5,      // widest gap between the wrists that still counts as holding a club
    cooldown: 1.5,
  };

  const seen = (p, min = 0.3) => !!p && (p.visibility === undefined || p.visibility > min);

  // Turn MediaPipe landmarks (0..1) into the few numbers the detector needs.
  // aspect = picture width / height, so that x and y are in the same units.
  function measure(lm, aspect, t) {
    if (!lm) return null;
    const P = (i) => ({ x: lm[i].x * aspect, y: lm[i].y });
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const wrists = [15, 16].filter((i) => seen(lm[i]));
    if (!wrists.length || !lm[11] || !lm[12] || !lm[23] || !lm[24]) return null;
    const sh = mid(P(11), P(12)), hip = mid(P(23), P(24));
    let S = Math.hypot(sh.x - hip.x, sh.y - hip.y);
    const ankles = [27, 28].filter((i) => seen(lm[i], 0.5));
    // Bent over at address the torso looks short; a share of full height is steadier.
    if (ankles.length && seen(lm[0])) S = Math.max(S, 0.28 * (Math.max(...ankles.map((i) => lm[i].y)) - lm[0].y));
    if (!(S > 0.03)) return null;
    const hy = wrists.reduce((s, i) => s + lm[i].y, 0) / wrists.length;
    const gap = wrists.length === 2 ? Math.hypot((lm[15].x - lm[16].x) * aspect, lm[15].y - lm[16].y) : null;
    const wholeBody = ankles.length > 0 && ankles.every((i) => lm[i].y < 1) && lm[0].y > 0;
    return { t, hy, S, shY: sh.y, gap, wholeBody };
  }

  function create() {
    let pts = [];
    let quietUntil = -Infinity;

    // Returns { impact, top } (seconds) on the sample that completes a swing, otherwise null.
    function push(p) {
      if (!p) return null;
      pts.push(p);
      while (pts.length && p.t - pts[0].t > R.keep) pts.shift();
      if (p.t < quietUntil) return null;
      const S = p.S;

      // Impact: the hands' lowest point in the last moment.
      let j = -1;
      for (let i = pts.length - 2; i >= 0 && p.t - pts[i].t <= R.followTime; i--) if (j < 0 || pts[i].hy > pts[j].hy) j = i;
      if (j < 1 || pts[j].hy - p.hy < R.follow * S) return null;

      // Top of the backswing: the hands' highest point just before that.
      let k = -1;
      for (let i = j - 1; i >= 0 && pts[j].t - pts[i].t <= R.dropTime; i--) if (k < 0 || pts[i].hy < pts[k].hy) k = i;
      if (k < 1) return null;
      const top = pts[k];
      if (pts[j].hy - top.hy < R.drop * S) return null;
      if (top.hy > top.shY + R.topBelowShoulder * S) return null;

      let fastest = 0;
      for (let i = k + 1; i <= j; i++) fastest = Math.max(fastest, (pts[i].hy - pts[i - 1].hy) / S / Math.max(0.01, pts[i].t - pts[i - 1].t));
      if (fastest < R.dropSpeed) return null;

      // Before the top, the hands were down and holding a club.
      let address = false;
      for (let i = k - 1; i >= 0 && top.t - pts[i].t <= R.backTime; i--) {
        if (pts[i].hy - top.hy >= R.backRise * S && pts[i].gap !== null && pts[i].gap <= R.together * S) { address = true; break; }
      }
      if (!address) return null;

      quietUntil = p.t + R.cooldown;
      const hit = { impact: pts[j].t, top: top.t };
      pts = [p];
      return hit;
    }

    return { push, reset() { pts = []; quietUntil = -Infinity; } };
  }

  const api = { create, measure, rules: R };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { window.GS = window.GS || {}; window.GS.detector = api; }
})();
