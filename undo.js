// "Swing deleted · Undo": a small bar offering to take back what was just done.
// It stays until the person moves on; nothing is on a timer.
(() => {
  'use strict';

  const bar = document.getElementById('undo');
  const label = document.getElementById('undoText');
  let action = null;

  function show(text, fn) {
    action = fn;
    label.textContent = text;
    bar.classList.remove('hidden');
    document.body.classList.add('can-undo');
  }
  function hide() {
    action = null;
    label.textContent = '';
    bar.classList.add('hidden');
    document.body.classList.remove('can-undo');
  }
  document.getElementById('undoBtn').addEventListener('click', () => {
    const fn = action;
    hide();
    if (fn) fn();
  });

  window.GS = window.GS || {};
  window.GS.undo = { show, hide };
})();
