/* ============================================================
   match_examples.js  -  Task 3: Match expressions with examples
   Depends on: utils.js, expressions.json
   ============================================================ */
(() => {
  'use strict';
  const U       = window.Utils;
  const TASK_ID = 'match_examples';

  let items      = [];
  let placements = new Map(); // slotId -> chipId
  let chipSlots  = new Map(); // chipId -> slotId (reverse)
  let sm;
  let allSlots   = [];
  let checked    = false;

  // -- Init ----------------------------------------------------
  function init() {
    try {
      const data = U.loadData();
      const task = data.task3_examples;
      U.el('instructions').textContent = task.instructions;
      items = task.items;
      wireButtons();
      renderAll();
    } catch (err) {
      console.error('[match_examples] init failed:', err);
      U.setStatus('status-message', 'Error loading data - check the browser console.', 'error');
    }
  }

  // -- Wire persistent buttons (once) --------------------------
  function wireButtons() {
    U.el('btn-check').addEventListener('click', checkAnswers);
    U.el('btn-reset').addEventListener('click', reset);
    U.el('btn-finish').addEventListener('click', finish);
    U.initCopyButton('btn-copy', buildFullClipboard);
  }

  // -- Build / rebuild ------------------------------------------
  function renderAll() {
    placements = new Map();
    chipSlots  = new Map();
    sm         = new U.SelectionManager();
    allSlots   = [];
    checked    = false;

    const colExpr     = U.el('col-expressions');
    const colExamples = U.el('col-examples');

    colExpr.querySelectorAll('.expr-chip').forEach(n => n.remove());
    colExamples.querySelectorAll('.example-card').forEach(n => n.remove());

    // Left: expression chips (shuffled)
    U.shuffle([...items]).forEach(item => {
      const chip = U.make('div', 'chip expr-chip', { 'data-id': item.id }, item.expression);
      U.makeDraggable(chip);
      chip.addEventListener('click', () => onChipClick(chip));
      colExpr.appendChild(chip);
    });

    // Right: example cards (shuffled)
    U.shuffle([...items]).forEach(item => {
      const card = U.make('div', 'example-card', { 'data-id': item.id });

      const slot = U.make('div', 'example-slot drop-zone',
        { 'data-id': item.id, 'data-placeholder': 'drop expression here' });

      const text = U.make('p', 'example-text');
      // wrap quoted speech in <em> — use straight quotes from JSON
      text.innerHTML = item.example.replace(/"([^"]*)"/g, '\u201c<em>$1</em>\u201d');

      card.appendChild(slot);
      card.appendChild(text);

      U.makeDropTarget(slot, chipId => placeChip(chipId, slot));
      slot.addEventListener('click', () => {
        if (!checked && sm.hasSelection) placeChip(sm.selectedId, slot);
      });

      colExamples.appendChild(card);
      allSlots.push(slot);
    });

    U.updateProgress('matched-count', 'total-count', 0, items.length);
    updateLiveScore(null, items.length);
    U.setCheckReady('btn-check', false);
    U.setStatus('status-message', '');
    U.startTimer('timer-display');
    U.el('score-summary').classList.remove('visible');
    U.el('btn-finish').style.display = 'none';

  }

  // -- Chip click -----------------------------------------------
  function onChipClick(chip) {
    if (checked || chip.classList.contains('matched')) return;
    const nowSelected = sm.toggle(chip);
    const freeSlots = allSlots.filter(s => !placements.has(s.dataset.id));
    U.setTargetable(freeSlots, nowSelected);
  }

  // -- Place chip onto a slot (drag OR click) -------------------
  function placeChip(chipId, slotEl) {
    if (checked) return;
    const chip = U.el('col-expressions').querySelector('.expr-chip[data-id="' + chipId + '"]');
    if (!chip || chip.classList.contains('correct')) return;

    const slotId = slotEl.dataset.id;

    // Free old slot if this chip was already placed somewhere else
    if (chipSlots.has(chipId)) {
      const oldSlotId = chipSlots.get(chipId);
      placements.delete(oldSlotId);
      const oldSlot = allSlots.find(s => s.dataset.id === oldSlotId);
      if (oldSlot) {
        oldSlot.textContent = '';
        oldSlot.classList.remove('filled', 'correct', 'wrong');
      }
    }

    // Free old chip if the target slot was already occupied
    if (placements.has(slotId)) {
      const oldChipId = placements.get(slotId);
      chipSlots.delete(oldChipId);
      const oldChip = U.el('col-expressions')
        .querySelector('.expr-chip[data-id="' + oldChipId + '"]');
      if (oldChip) oldChip.classList.remove('matched', 'correct', 'wrong');
    }

    // Register new placement
    placements.set(slotId, chipId);
    chipSlots.set(chipId, slotId);

    chip.classList.add('matched');
    chip.classList.remove('wrong', 'selected');

    const item = items.find(i => i.id === chipId);
    slotEl.textContent = item ? item.expression : chipId;
    slotEl.classList.add('filled');
    slotEl.classList.remove('wrong', 'correct', 'over', 'targetable');

    sm.deselect();
    U.setTargetable(allSlots, false);

    const done = placements.size;
    U.updateProgress('matched-count', 'total-count', done, items.length);
    U.setCheckReady('btn-check', done === items.length);
    U.setStatus('status-message', '');
  }

  // -- Live score pill ------------------------------------------
  function updateLiveScore(correct, total) {
    const pill = U.el('score-live');
    if (!pill) return;
    pill.textContent = (correct === null) ? '--' : (correct + '/' + total);
  }

  // -- Check answers --------------------------------------------
  function checkAnswers() {
    if (placements.size < items.length) return;
    checked = true;

    let correct = 0, wrong = 0;
    const rows = [];

    placements.forEach((chipId, slotId) => {
      const slot = allSlots.find(s => s.dataset.id === slotId);
      const card = slot ? slot.closest('.example-card') : null;
      const item = items.find(i => i.id === slotId);
      const isOk = (chipId === slotId);

      if (isOk) { if (card) U.flashCorrect(card); correct++; }
      else       { if (card) U.flashWrong(card);  wrong++;   }

      rows.push({ expr: item ? item.expression : slotId, correct: isOk });
    });

    const total = items.length;
    const allOk = wrong === 0;

    updateLiveScore(correct, total);

    U.setStatus('status-message',
      allOk
        ? 'All matched! Press "Finish" to see your full results.'
        : (wrong + ' mistake' + (wrong > 1 ? 's' : '') + '. Reset to try again.'),
      allOk ? 'ok' : 'error');

    const elapsed = U.stopTimer();
    U.saveScore(TASK_ID, correct, wrong, total, elapsed);

    U.showScoreSummary({
      summaryId:  'score-summary',
      headlineId: 'score-headline',
      rowId:      'score-row',
      detailId:   'score-detail',
      correct, wrong, total,
      taskLabel:  'Task 3',
      detailRows: rows,
    });

    // Always reveal Finish (student can proceed regardless of score)
    U.revealNextButton('btn-finish');

    // Mark step 3 as done in the nav immediately
    const activeStep = document.querySelector('.task-nav-step.active');
    if (activeStep) {
      const dot = activeStep.querySelector('.step-dot');
      if (dot) dot.textContent = '\u2713';
      activeStep.classList.replace('active', 'done');
      activeStep.removeAttribute('aria-current');
    }

    U.el('btn-check').disabled = true;
  }

  // -- Finish: overall summary ----------------------------------
  function finish() {
    const scores   = U.getAllScores();
    const allTasks = [
      { id: 'red_green',      label: 'Task 1: Green Flag or Red Flag?', total: 14 },
      { id: 'match_halves',   label: 'Task 2: Match the Halves',        total: 20 },
      { id: 'match_examples', label: 'Task 3: Match with Examples',     total: 15 },
    ];

    let overallCorrect = 0, overallTotal = 0;
    const rowLines = allTasks.map(t => {
      const s = scores[t.id];
      if (s) { overallCorrect += s.correct; overallTotal += s.total; }
      const dot = s ? (s.pct === 100 ? '[100%]' : '[' + s.pct + '%]') : '[n/a]';
      const val = s
        ? (s.correct + '/' + s.total + ' (' + s.pct + '%)')
        : 'not completed';
      return dot + ' ' + t.label + ': ' + val;
    });

    const ovPct    = overallTotal > 0
      ? Math.round((overallCorrect / overallTotal) * 100) : 0;
    const summary  = 'All tasks complete! Overall: '
      + overallCorrect + '/' + overallTotal + ' (' + ovPct + '%)';

    const headline = U.el('score-headline');
    if (headline) headline.textContent = summary;

    const row = U.el('score-row');
    if (row) row.innerHTML = rowLines
      .map(r => '<div style="font-size:0.78rem;margin-bottom:2px">'
               + r.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</div>')
      .join('');

    U.setStatus('status-message', summary, 'ok');

  }

  // -- Clipboard text (Task 3 detail + all tasks) ---------------
  function buildFullClipboard() {
    const scores = U.getAllScores();
    const t3     = scores[TASK_ID] || {};
    const rows   = [];

    placements.forEach((chipId, slotId) => {
      const item = items.find(i => i.id === slotId);
      rows.push({ expr: item ? item.expression : slotId, correct: chipId === slotId });
    });

    const t3Time = t3.time != null ? t3.time : null;
    let text = U.buildClipboardText(
      'Task 3: Match with Examples',
      t3.correct != null ? t3.correct : 0,
      t3.total   != null ? t3.total   : items.length,
      rows, t3Time
    );

    const t1 = scores['red_green'];
    const t2 = scores['match_halves'];
    if (t1 || t2) {
      text += '\n\n-- Previous tasks --\n';
      if (t1) {
        const t1time = t1.time != null ? '  |  Time: ' + U.formatTime(t1.time) : '';
        text += 'Task 1: ' + t1.correct + '/' + t1.total + ' (' + t1.pct + '%)' + t1time + '\n';
      }
      if (t2) {
        const t2time = t2.time != null ? '  |  Time: ' + U.formatTime(t2.time) : '';
        text += 'Task 2: ' + t2.correct + '/' + t2.total + ' (' + t2.pct + '%)' + t2time + '\n';
      }
    }

    return text.trim();
  }

  // ── Reset ----------------------------------------------------
  function reset() {
    renderAll();
  }

  init();
})();
