// Swing lines for a saved swing filmed down the line: a circle around the head, a line
// along the back and an upright line touching the butt. They're placed from how the golfer
// stands at address, then stay still while the swing plays. Any of them can be dragged.
// All positions are in the video's own pixels.
(() => {
  'use strict';

  const seen = (p) => p && (p.visibility === undefined || p.visibility > 0.3);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  // ---------- Where the lines go ----------
  // body: { landmarks (0..1), mask: { data, width, height } or null }. Returns null if it can't tell.
  function place(body, W, H) {
    const P = body.landmarks.map((p) => ({ x: p.x * W, y: p.y * H, visibility: p.visibility }));
    if (![11, 12, 23, 24].every((i) => P[i])) return null;
    const neck = mid(P[11], P[12]), hip = mid(P[23], P[24]);
    const torso = Math.hypot(neck.x - hip.x, neck.y - hip.y);
    if (torso < H * 0.04) return null;
    const ears = mid(P[7], P[8]);
    const dx = neck.x - hip.x, dy = neck.y - hip.y;
    const feet = [27, 28].map((i) => P[i]).filter(seen);

    // The hands hang on the ball's side, so the butt is on the other.
    const hands = [15, 16].map((i) => P[i]).filter(seen);
    const reach = (hands.length ? hands.reduce((s, p) => s + p.x, 0) / hands.length : neck.x) - hip.x;
    const side = (Math.abs(reach) > torso * 0.1 ? reach : dx) >= 0 ? -1 : 1;

    return {
      w: W, h: H,
      head: { x: ears.x, y: ears.y, r: torso * 0.28 },
      back: { x1: hip.x - dx * 0.3, y1: hip.y - dy * 0.3, x2: neck.x + dx * 0.7, y2: neck.y + dy * 0.7 },
      butt: {
        x: edge(body.mask, hip, side, torso, W, H),
        y1: hip.y - torso * 0.75,
        y2: feet.length ? Math.max(...feet.map((p) => p.y)) : Math.min(H, hip.y + torso * 1.7),
      },
      // Shoulders wide across the picture: filmed from the front, where these lines mean little.
      faceOn: Math.abs(P[11].x - P[12].x) > torso * 0.6,
    };
  }

  // The body's outer edge around the hips. Walks outwards from the hip joint, so something
  // standing behind the golfer isn't mistaken for them.
  function edge(mask, hip, side, torso, W, H) {
    const guess = hip.x + side * torso * 0.3;
    if (!mask) return guess;
    const sx = mask.width / W, sy = mask.height / H;
    const found = [];
    for (let y = hip.y - torso * 0.25; y <= hip.y + torso * 0.3; y += Math.max(1, torso * 0.03)) {
      const row = Math.round(y * sy);
      if (row < 0 || row >= mask.height) continue;
      let col = Math.round(hip.x * sx);
      const limit = col + side * Math.round(torso * 0.7 * sx);
      if (!(mask.data[row * mask.width + col] > 0.5)) continue;
      while (col !== limit && col >= 0 && col < mask.width && mask.data[row * mask.width + col] > 0.5) col += side;
      if (col !== limit) found.push(col / sx);
    }
    if (found.length < 4) return guess;
    found.sort((a, b) => (b - a) * side); // furthest out first
    return found[Math.floor(found.length * 0.1)];
  }

  // Couldn't find the golfer: put them somewhere sensible to drag from.
  function standard(W, H) {
    const u = Math.min(W, H);
    return {
      w: W, h: H, faceOn: false,
      head: { x: W * 0.55, y: H * 0.32, r: u * 0.09 },
      back: { x1: W * 0.36, y1: H * 0.58, x2: W * 0.62, y2: H * 0.26 },
      butt: { x: W * 0.32, y1: H * 0.36, y2: H * 0.78 },
    };
  }

  // ---------- Drawing and dragging ----------
  const NS = 'http://www.w3.org/2000/svg';
  const KINDS = ['head', 'back', 'butt'];
  const LABEL = { head: 'Head circle', back: 'Back line', butt: 'Butt line', hip: 'Lower end of back line', neck: 'Upper end of back line' };

  // onMoved(lines): after a drag. onGrab(): a drag began. onTap(): touched but not dragged.
  function create(svg, { onMoved, onGrab, onTap }) {
    let lines = null;
    const make = (tag, cls, part) => {
      const e = document.createElementNS(NS, tag);
      e.setAttribute('class', cls);
      e.setAttribute('vector-effect', 'non-scaling-stroke');
      if (part) {
        e.dataset.part = part;
        e.setAttribute('tabindex', '0');
        e.setAttribute('role', 'button');
        e.setAttribute('aria-label', `${LABEL[part]}. Drag, or use the arrow keys, to move it`);
      }
      return e;
    };
    const el = {};
    KINDS.forEach((k) => {
      const g = document.createElementNS(NS, 'g');
      const tag = k === 'head' ? 'circle' : 'path';
      const hit = make(tag, 'hit', k), shade = make(tag, 'shade'), line = make(tag, 'line');
      g.setAttribute('class', `l-${k}`);
      g.append(shade, line, hit);
      el[k] = { g, shapes: [hit, shade, line] };
      svg.append(g);
    });
    // Round handles at both ends of the back line, to change its angle.
    ['hip', 'neck'].forEach((k) => {
      const dot = make('path', 'dot'), hit = make('path', 'hit', k);
      el.back.g.append(dot, hit);
      el[k] = [dot, hit];
    });

    function draw() {
      svg.classList.toggle('hidden', !lines);
      if (!lines) return;
      const { head, back, butt } = lines;
      svg.setAttribute('viewBox', `0 0 ${lines.w} ${lines.h}`);
      el.head.shapes.forEach((s) => { s.setAttribute('cx', head.x); s.setAttribute('cy', head.y); s.setAttribute('r', head.r); });
      el.back.shapes.forEach((s) => s.setAttribute('d', `M${back.x1} ${back.y1}L${back.x2} ${back.y2}`));
      el.butt.shapes.forEach((s) => s.setAttribute('d', `M${butt.x} ${butt.y1}V${butt.y2}`));
      el.hip.forEach((s) => s.setAttribute('d', `M${back.x1} ${back.y1}h.01`));
      el.neck.forEach((s) => s.setAttribute('d', `M${back.x2} ${back.y2}h.01`));
    }

    // Move one part by dx, dy from where it was, keeping it on the picture.
    function moved(from, part, dx, dy) {
      const next = structuredClone(from);
      const X = (v) => Math.min(from.w, Math.max(0, v)), Y = (v) => Math.min(from.h, Math.max(0, v));
      if (part === 'head') { next.head.x = X(from.head.x + dx); next.head.y = Y(from.head.y + dy); }
      if (part === 'butt') next.butt.x = X(from.butt.x + dx);
      if (part === 'hip') { next.back.x1 = X(from.back.x1 + dx); next.back.y1 = Y(from.back.y1 + dy); }
      if (part === 'neck') { next.back.x2 = X(from.back.x2 + dx); next.back.y2 = Y(from.back.y2 + dy); }
      if (part === 'back') {
        const b = from.back;
        const cx = Math.min(from.w - Math.max(b.x1, b.x2), Math.max(-Math.min(b.x1, b.x2), dx));
        const cy = Math.min(from.h - Math.max(b.y1, b.y2), Math.max(-Math.min(b.y1, b.y2), dy));
        next.back = { x1: b.x1 + cx, y1: b.y1 + cy, x2: b.x2 + cx, y2: b.y2 + cy };
      }
      next.moved = true;
      return next;
    }

    let drag = null; // { id, part, from, start, x, y, going }
    const point = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    svg.addEventListener('pointerdown', (e) => {
      const part = e.target.dataset && e.target.dataset.part;
      if (!part || drag || !lines) return;
      drag = { id: e.pointerId, part, from: lines, start: point(e), x: e.clientX, y: e.clientY, going: false };
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.going) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
        drag.going = true;
        onGrab();
      }
      const p = point(e);
      lines = moved(drag.from, drag.part, p.x - drag.start.x, p.y - drag.start.y);
      draw();
    });
    svg.addEventListener('pointerup', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { going } = drag;
      drag = null;
      if (going) onMoved(lines); else onTap();
    });
    svg.addEventListener('pointercancel', () => {
      if (drag) { lines = drag.from; drag = null; draw(); }
    });
    svg.addEventListener('keydown', (e) => {
      const part = e.target.dataset && e.target.dataset.part;
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!part || !dir || !lines) return;
      e.preventDefault();
      const step = lines.w * 0.005;
      const flip = svg.getScreenCTM().a < 0 ? -1 : 1; // mirrored picture
      lines = moved(lines, part, dir[0] * step * flip, dir[1] * step);
      draw();
      onMoved(lines);
    });

    return {
      show(next) { drag = null; lines = next; draw(); },
      only(shown) { KINDS.forEach((k) => el[k].g.classList.toggle('hidden', !shown[k])); },
    };
  }

  window.GS = window.GS || {};
  window.GS.lines = { place, standard, create };
})();
