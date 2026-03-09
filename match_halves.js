/* ============================================================
   match_halves.js  —  Task 2: Match the expression halves
   Depends on: utils.js, expressions.json
   ============================================================ */
(() => {
  'use strict';
  const U       = window.Utils;
  const TASK_ID  = 'match_halves';

  let items      = [];          // all 20 items
  let placements = new Map();   // slotId → chipId  (what chip is in each slot)
  let chipSlots  = new Map();   // chipId → slotId  (reverse: where each chip went)
  let sm;
  let allSlots   = [];
  let checked    = false;

  // ── Init ────────────────────────────────────────────────
  function init() {
    try {
      const data = U.loadData();
      const task = data.task2_halves;
      U.el('instructions').textContent = task.instructions;
      items = task.items;

      wireButtons();
      renderAll();
    } catch (err) {
      console.error('[match_halves] init failed:', err);
      U.setStatus('status-message', 'Error loading data — check the browser console.', 'error');
    }
  }

  // ── Wire persistent buttons ──────────────────────────────
  function wireButtons() {
    U.el('btn-check').addEventListener('click', checkAnswers);
    U.el('btn-reset').addEventListener('click', reset);
    U.el('btn-next').addEventListener('click', () => U.goToNext(TASK_ID));

    U.initCopyButton('btn-copy', () => {
      const s = U.getAllScores()[TASK_ID] || {};
      return U.buildClipboardText(
        'Task 2 · Match the Expression Halves',
        s.correct ?? 0, s.total ?? items.length, [], s.time ?? null
      );
    });
  }

  // ── Build / rebuild ──────────────────────────────────────
  function renderAll() {
    placements = new Map();
    chipSlots  = new Map();
    sm         = new U.SelectionManager();
    allSlots   = [];
    checked    = false;

    const colLeft  = U.el('col-left');
    const colRight = U.el('col-right');

    // Clear previous chips and slots (keep .col-header)
    colLeft.querySelectorAll('.half-chip').forEach(n => n.remove());
    colRight.querySelectorAll('.half-slot').forEach(n => n.remove());

    // Shuffle independently so columns are never aligned
    U.shuffle([...items]).forEach(item => {
      const chip = U.make('div', 'chip half-chip', { 'data-id': item.id }, item.part1);
      U.makeDraggable(chip);
      chip.addEventListener('click', () => onChipClick(chip));
      colLeft.appendChild(chip);
    });

    U.shuffle([...items]).forEach(item => {
      const slot = U.make('div', 'half-slot', { 'data-id': item.id, tabindex: '0' });

      const label = U.make('span', 'matched-label'); // shows matched part1
      const text  = U.make('span', 'slot-text', {}, item.part2);
      slot.appendChild(label);
      slot.appendChild(text);

      U.makeDropTarget(slot, chipId => placeChip(chipId, slot));
      slot.addEventListener('click', () => {
        if (!checked && sm.hasSelection) placeChip(sm.selectedId, slot);
      });

      colRight.appendChild(slot);
      allSlots.push(slot);
    });

    U.updateProgress('matched-count', 'total-count', 0, items.length);
    U.setCheckReady('btn-check', false);
    U.setStatus('status-message', '');
    U.startTimer('timer-display');
    U.el('score-summary').classList.remove('visible');
    U.el('btn-next').style.display = 'none';

  }

  // ── Chip click ───────────────────────────────────────────
  function onChipClick(chip) {
    if (checked || chip.classList.contains('matched')) return;
    const nowSelected = sm.toggle(chip);
    // Highlight only unoccupied slots
    const freeSlots = allSlots.filter(s => !placements.has(s.dataset.id));
    U.setTargetable(freeSlots, nowSelected);
  }

  // ── Place chip onto a slot (drag OR click) ───────────────
  function placeChip(chipId, slotEl) {
    if (checked) return;
    const chip   = colLeft().querySelector(`.half-chip[data-id="${chipId}"]`);
    if (!chip || chip.classList.contains('correct')) return;

    const slotId = slotEl.dataset.id;

    // If this chip is already elsewhere, free that old slot
    if (chipSlots.has(chipId)) {
      const oldSlotId = chipSlots.get(chipId);
      placements.delete(oldSlotId);
      const oldSlot = colRight().querySelector(`.half-slot[data-id="${oldSlotId}"]`);
      if (oldSlot) {
        const oldLabel = oldSlot.querySelector('.matched-label');
        const oldText  = oldSlot.querySelector('.slot-text');
        if (oldLabel) oldLabel.textContent = '';
        if (oldText) {
          const itemForSlot = items.find(i => i.id === oldSlotId);
          oldText.textContent = itemForSlot ? itemForSlot.part2 : '';
        }
        oldSlot.classList.remove('filled', 'correct', 'wrong');
      }
    }

    // If target slot is already occupied, free that old chip
    if (placements.has(slotId)) {
      const oldChipId = placements.get(slotId);
      chipSlots.delete(oldChipId);
      const oldChip = colLeft().querySelector(`.half-chip[data-id="${oldChipId}"]`);
      if (oldChip) oldChip.classList.remove('matched', 'correct', 'wrong');
    }

    // Register new placement
    placements.set(slotId, chipId);
    chipSlots.set(chipId, slotId);

    chip.classList.add('matched');
    chip.classList.remove('wrong', 'selected');

    const labelEl  = slotEl.querySelector('.matched-label');
    const textEl   = slotEl.querySelector('.slot-text');
    const chipItem = items.find(i => i.id === chipId);   // the dragged chip
    const slotItem = items.find(i => i.id === slotId);   // the card the chip landed on

    // Show what the student actually built: chip's beginning + card's ending
    if (chipItem && slotItem && textEl)
      textEl.textContent = chipItem.part1 + ' ' + slotItem.part2;
    if (labelEl) labelEl.textContent = '';

    slotEl.classList.add('filled');
    slotEl.classList.remove('wrong', 'correct', 'over');

    sm.deselect();
    U.setTargetable(allSlots, false);

    const done = placements.size;
    U.updateProgress('matched-count', 'total-count', done, items.length);
    U.setCheckReady('btn-check', done === items.length);
    U.setStatus('status-message', '');
  }

  function colLeft()  { return U.el('col-left');  }
  function colRight() { return U.el('col-right'); }

  // ── Check answers ────────────────────────────────────────
  function checkAnswers() {
    if (placements.size < items.length) return;
    checked = true;

    let correct = 0, wrong = 0;

    placements.forEach((chipId, slotId) => {
      const slot = colRight().querySelector(`.half-slot[data-id="${slotId}"]`);
      const item = items.find(i => i.id === slotId);
      const isOk = chipId === slotId;

      if (isOk) { U.flashCorrect(slot); correct++; }
      else       { U.flashWrong(slot);  wrong++;   }
    });

    const total = items.length;
    const allOk = wrong === 0;

    U.setStatus('status-message',
      allOk
        ? 'Perfect match! 🎉'
        : `${wrong} wrong pair${wrong > 1 ? 's' : ''}. Reset to try again.`,
      allOk ? 'ok' : 'error');

    const elapsed = U.stopTimer();
    U.saveScore(TASK_ID, correct, wrong, total, elapsed);

    U.showScoreSummary({
        summaryId: 'score-summary', headlineId: 'score-headline', rowId: 'score-row',
        correct, wrong, total,
        taskLabel: 'Task 2 · Match the Expression Halves',
      });
    U.revealNextButton('btn-next');
    U.el('btn-check').disabled = true;
  }

  // ── Reset ────────────────────────────────────────────────
  function reset() {
    renderAll();
  }

  init();
})();
