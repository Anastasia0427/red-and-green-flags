/* ============================================================
   red_green.js  —  Task 1: Sort words into Green / Red flags
   ============================================================ */
(() => {
  'use strict';
  const U       = window.Utils;
  const TASK_ID = 'red_green';

  let items      = [];
  let placements = new Map(); // chipId → 'green' | 'red'
  let sm;
  let checked    = false;

  // ── Init (runs once) ────────────────────────────────────
  function init() {
    try {
      const data = U.loadData();
      const task = data.task1_sort;
      U.el('instructions').textContent = task.instructions;
      items = task.items;
      wireOnce();
      renderAll();
    } catch (err) {
      console.error('[red_green] init failed:', err);
      U.setStatus('status-message', 'Error loading data — check the browser console.', 'error');
    }
  }

  // ── Wire buttons + drop zones ONCE ──────────────────────
  function wireOnce() {
    // Drop zones stay in the DOM forever — wire listeners once here
    [
      { id: 'drop-green', cat: 'green' },
      { id: 'drop-red',   cat: 'red'   },
    ].forEach(({ id, cat }) => {
      const zone = U.el(id);
      U.makeDropTarget(zone, chipId => placeChip(chipId, zone, cat));
      zone.addEventListener('click', () => {
        if (!checked && sm.hasSelection) placeChip(sm.selectedId, zone, cat);
      });
    });

    U.el('btn-check').addEventListener('click', checkAnswers);
    U.el('btn-reset').addEventListener('click', reset);
    U.el('btn-next').addEventListener('click', () => U.goToNext(TASK_ID));
    U.initCopyButton('btn-copy', () => {
      const s = U.getAllScores()[TASK_ID] || {};
      return U.buildClipboardText('Task 1 · Green Flag or Red Flag?',
        s.correct ?? 0, s.total ?? items.length, [], s.time ?? null);
    });
  }

  // ── Rebuild chips on each render / reset ─────────────────
  function renderAll() {
    placements = new Map();
    sm         = new U.SelectionManager();
    checked    = false;

    // Clear pool and drop zones (no cloneNode needed —
    // the zone elements stay; only their children change)
    U.el('word-pool').innerHTML  = '';
    U.el('drop-green').innerHTML = '';
    U.el('drop-red').innerHTML   = '';

    // Build shuffled chips
    U.shuffle(items).forEach(item => {
      const chip = U.make('div', 'chip',
        { 'data-id': item.id, 'data-category': item.category },
        item.label);
      U.makeDraggable(chip);
      chip.addEventListener('click', () => onChipClick(chip));
      U.el('word-pool').appendChild(chip);
    });

    U.updateProgress('sorted-count', 'total-count', 0, items.length);
    U.setCheckReady('btn-check', false);
    U.setStatus('status-message', '');
    U.startTimer('timer-display');
    U.el('score-summary').classList.remove('visible');
    U.el('btn-next').style.display = 'none';

  }

  // ── Chip click (click-to-place) ──────────────────────────
  function onChipClick(chip) {
    if (checked || chip.classList.contains('correct')) return;
    const nowSelected = sm.toggle(chip);
    U.setTargetable([U.el('drop-green'), U.el('drop-red')], nowSelected);
  }

  // ── Place chip into a zone ───────────────────────────────
  function placeChip(chipId, zoneEl, category) {
    if (checked) return;
    const chip = document.querySelector(`.chip[data-id="${chipId}"]`);
    if (!chip || chip.classList.contains('correct')) return;

    sm.deselect();
    U.setTargetable([U.el('drop-green'), U.el('drop-red')], false);

    placements.set(chipId, category);
    chip.classList.remove('wrong');
    zoneEl.appendChild(chip);

    const done = placements.size;
    U.updateProgress('sorted-count', 'total-count', done, items.length);
    U.setCheckReady('btn-check', done === items.length);
  }

  // ── Check answers ────────────────────────────────────────
  function checkAnswers() {
    if (placements.size < items.length) return;
    checked = true;

    let correct = 0, wrong = 0;
    placements.forEach((placedCat, chipId) => {
      const chip = document.querySelector(`.chip[data-id="${chipId}"]`);
      const item = items.find(i => i.id === chipId);
      if (!chip || !item) return;
      if (placedCat === item.category) { U.flashCorrect(chip); correct++; }
      else {
        U.flashWrong(chip);
        // re-add .wrong after shake (flashWrong removes it on animationend)
        setTimeout(() => chip.classList.add('wrong'), 400);
        wrong++;
      }
    });

    const total = items.length;
    const allOk = wrong === 0;
    U.setStatus('status-message',
      allOk ? 'All correct! 🎉' : `${wrong} mistake${wrong > 1 ? 's' : ''}. Reset to try again.`,
      allOk ? 'ok' : 'error');

    const elapsed = U.stopTimer();
    U.saveScore(TASK_ID, correct, wrong, total, elapsed);
    U.showScoreSummary({
        summaryId: 'score-summary', headlineId: 'score-headline', rowId: 'score-row',
        correct, wrong, total, taskLabel: 'Task 1 · Green Flag or Red Flag?',
      });
    U.revealNextButton('btn-next');
    U.el('btn-check').disabled = true;

  }

  // ── Reset ────────────────────────────────────────────────
  function reset() {
    U.clearScores();
    renderAll();
  }

  init();
})();
