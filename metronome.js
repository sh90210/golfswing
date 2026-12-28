// A plain metronome: the same click, evenly spaced, until it's switched off.
(() => {
  'use strict';

  const AHEAD = 0.12;   // clicks are lined up this far ahead on the audio clock, so they never drift

  // getBpm is read before every click, so speed changes apply straight away.
  function start(ctx, getBpm, onClick = () => {}) {
    const out = ctx.createGain();
    out.connect(ctx.destination);
    let next = ctx.currentTime + 0.05, last = -Infinity, stopped = false;

    const click = (at) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1800, at);
      osc.frequency.exponentialRampToValueAtTime(900, at + 0.03);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.9, at + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
      osc.connect(gain).connect(out);
      osc.start(at);
      osc.stop(at + 0.08);
      setTimeout(() => { if (!stopped) onClick(); }, Math.max(0, (at - ctx.currentTime + (ctx.outputLatency || 0)) * 1000));
    };
    const tick = () => {
      const gap = 60 / getBpm();
      // Sped up from a very slow beat? Don't wait out the old, longer gap.
      if (next - last > gap) next = Math.max(ctx.currentTime + 0.02, last + gap);
      // The phone was busy and we fell behind: carry on from now instead of rushing to catch up.
      if (next < ctx.currentTime - 0.02) next = ctx.currentTime + 0.02;
      while (next < ctx.currentTime + AHEAD) { click(next); last = next; next += gap; }
    };
    tick();
    const timer = setInterval(tick, 25);
    return () => { stopped = true; clearInterval(timer); out.disconnect(); };
  }

  window.GS = window.GS || {};
  window.GS.metronome = { start };
})();
