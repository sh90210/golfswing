// Tempo beeper: a quiet "get set" tick, then three tones.
//   BACK = start the club back, DOWN = start down, HIT = impact.
// Full swings use a 3:1 rhythm (back : down), short shots 2:1.
(() => {
  'use strict';

  // Seconds for [back, down]. The usual names count video frames at 30 a second (27/9 = 0.9 s back, 0.3 s down).
  const SPEEDS = {
    full: { smooth: [27, 9], medium: [24, 8], quick: [21, 7], fast: [18, 6] },
    short: { smooth: [20, 10], medium: [18, 9], quick: [16, 8], fast: [14, 7] },
  };
  const LEAD = 1;             // seconds from the tick to BACK

  function times(kind, speed) {
    const set = SPEEDS[kind] || SPEEDS.full;
    const [b, d] = set[speed] || set.medium;
    return { back: b / 30, down: d / 30, ratio: b / d };
  }

  function tone(ctx, out, at, freq, length, volume) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'triangle';    // carries better outdoors than a pure tone
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  // opts: { kind, speed, pause (seconds between rounds), rounds (default: until stopped), delay }
  // onBeat('set' | 'back' | 'down' | 'hit' | 'rest') runs as each sound is heard.
  // Returns a stop function.
  function play(ctx, opts, onBeat = () => {}) {
    const t = times(opts.kind, opts.speed);
    const out = ctx.createGain();
    out.connect(ctx.destination);
    let timers = [], stopped = false, round = 0;
    // The audio clock keeps exact time; screen changes follow it.
    const when = (at, fn) => timers.push(setTimeout(() => { if (!stopped) fn(); },
      Math.max(0, (at - ctx.currentTime + (ctx.outputLatency || 0)) * 1000)));

    const run = (from) => {
      if (stopped) return;
      timers = [];
      const back = from + LEAD, down = back + t.back, hit = down + t.down;
      tone(ctx, out, from, 440, 0.07, 0.25);
      tone(ctx, out, back, 660, 0.12, 0.8);
      tone(ctx, out, down, 880, 0.12, 0.8);
      tone(ctx, out, hit, 1320, 0.22, 0.9);
      when(from, () => onBeat('set'));
      when(back, () => onBeat('back'));
      when(down, () => onBeat('down'));
      when(hit, () => onBeat('hit'));
      when(hit + 0.6, () => onBeat('rest'));
      round++;
      if (!opts.rounds || round < opts.rounds) {
        const next = hit + Math.max(1, opts.pause);
        when(next - 0.2, () => run(Math.max(next, ctx.currentTime + 0.05)));
      }
    };
    run(ctx.currentTime + 0.05 + (opts.delay || 0));

    return () => {
      if (stopped) return;
      stopped = true;
      timers.forEach(clearTimeout);
      out.disconnect();       // silences anything already lined up
    };
  }

  window.GS = window.GS || {};
  window.GS.beeper = { play, times, SPEEDS };
})();
