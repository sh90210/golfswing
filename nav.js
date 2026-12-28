// Makes the phone's Back button step back inside the app (close the player, the gallery,
// settings, or stop recording) instead of leaving it.
// Every opened screen adds one step to the browser's history; Back removes it again.
(() => {
  'use strict';

  const open = [];            // [{ name, close }], oldest first
  let settling = Promise.resolve(), settled = () => {};

  try { history.replaceState({ depth: 0 }, ''); } catch (_) {}

  window.addEventListener('popstate', (e) => {
    const depth = (e.state && e.state.depth) || 0;
    while (open.length > depth) shut(open.pop());
    if (depth > open.length) history.go(open.length - depth); // "forward" to a closed screen: go back
    settled();
  });

  // Everything behind the open screen is switched off for the keyboard and screen readers.
  const el = (id) => document.getElementById(id);
  function guard() {
    const names = open.map((o) => o.name);
    el('stage').inert = names.includes('gallery') || names.includes('settings');
    el('gallery').inert = names.includes('player');
  }
  function shut(screen) {
    guard();
    screen.close();
    if (screen.from && screen.from.isConnected) screen.from.focus({ preventScroll: true });
  }

  function push(name, close) {
    const isScreen = name !== 'session'; // recording stays on the camera screen
    open.push({ name, close, from: isScreen ? document.activeElement : null });
    guard();
    if (isScreen) { const first = el(name).querySelector('button'); if (first) first.focus({ preventScroll: true }); }
    history.pushState({ depth: open.length }, '');
  }

  // An on-screen back button does exactly what the phone's does.
  function back() { if (open.length) history.back(); }

  // The screen was already closed some other way: just take its step out of the history.
  function drop(name) {
    if (!open.length || open[open.length - 1].name !== name) return;
    open.pop();
    guard();
    settling = new Promise((resolve) => { settled = resolve; setTimeout(resolve, 500); });
    history.back();
  }

  window.GS = window.GS || {};
  window.GS.nav = { push, back, drop, get ready() { return settling; }, get depth() { return open.length; } };
})();
