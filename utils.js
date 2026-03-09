/* ============================================================
   utils.js  —  shared helpers for all three tasks
   Exposes a single global: window.Utils
   ============================================================ */

window.Utils = (() => {

  /* ── 1. Data loading ─────────────────────────────────────── */

  function loadData() {
    if (!window.EXPRESSIONS_DATA) {
      throw new Error(
        'EXPRESSIONS_DATA not found. Make sure data.js is in the same folder and loads before utils.js.'
      );
    }
    return window.EXPRESSIONS_DATA;
  }


  /* ── 2. Array helpers ────────────────────────────────────── */

  /** Fisher-Yates shuffle — returns a new shuffled array */
  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }


  /* ── 3. DOM helpers ──────────────────────────────────────── */

  /** Shorthand for document.getElementById */
  const el = id => document.getElementById(id);

  /**
   * Create an element with optional classes, attributes, and text.
   * @param {string} tag
   * @param {string|string[]} [cls]
   * @param {Object}          [attrs]  — e.g. { 'data-id': 'e01', draggable: true }
   * @param {string}          [text]
   */
  function make(tag, cls = '', attrs = {}, text = '') {
    const node = document.createElement(tag);
    if (cls) {
      const classes = Array.isArray(cls) ? cls : cls.split(' ').filter(Boolean);
      node.classList.add(...classes);
    }
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    if (text) node.textContent = text;
    return node;
  }


  /* ── 4. Drag-and-drop wiring ─────────────────────────────── */

  /** Internal: id of chip currently being dragged */
  let _draggedId = null;

  /**
   * Make an element draggable.
   * @param {HTMLElement} chipEl   — the chip
   * @param {Function}    [onEnd]  — called with chipEl when drag ends
   */
  function makeDraggable(chipEl, onEnd) {
    chipEl.setAttribute('draggable', 'true');

    chipEl.addEventListener('dragstart', e => {
      _draggedId = chipEl.dataset.id;
      e.dataTransfer.setData('text/plain', _draggedId);
      e.dataTransfer.effectAllowed = 'move';
      // slight delay so the ghost image renders before we add class
      requestAnimationFrame(() => chipEl.classList.add('dragging'));
    });

    chipEl.addEventListener('dragend', () => {
      chipEl.classList.remove('dragging');
      _draggedId = null;
      if (onEnd) onEnd(chipEl);
    });
  }

  /**
   * Make an element a drop target.
   * @param {HTMLElement} zoneEl
   * @param {Function}    onDrop  — called with (chipId, zoneEl)
   */
  function makeDropTarget(zoneEl, onDrop) {
    zoneEl.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      zoneEl.classList.add('over');
    });

    zoneEl.addEventListener('dragleave', e => {
      // only remove .over when leaving the zone itself, not a child
      if (!zoneEl.contains(e.relatedTarget)) {
        zoneEl.classList.remove('over');
      }
    });

    zoneEl.addEventListener('drop', e => {
      e.preventDefault();
      zoneEl.classList.remove('over');
      const id = e.dataTransfer.getData('text/plain') || _draggedId;
      if (id) onDrop(id, zoneEl);
    });
  }


  /* ── 5. Click-to-place selection manager ─────────────────── */

  class SelectionManager {
    constructor() {
      this._chip = null;
    }

    /** Select a chip (deselects any previous one) */
    select(chipEl) {
      if (this._chip && this._chip !== chipEl) {
        this._chip.classList.remove('selected');
      }
      this._chip = chipEl;
      chipEl.classList.add('selected');
    }

    /** Deselect the current chip */
    deselect() {
      if (this._chip) this._chip.classList.remove('selected');
      this._chip = null;
    }

    /** Toggle: if same chip clicked twice, deselect */
    toggle(chipEl) {
      if (this._chip === chipEl) {
        this.deselect();
        return false;   // now deselected
      }
      this.select(chipEl);
      return true;      // now selected
    }

    get selected()   { return this._chip; }
    get selectedId() { return this._chip ? this._chip.dataset.id : null; }
    get hasSelection() { return this._chip !== null; }
  }


  /* ── 6. Targetable highlight helpers ────────────────────── */

  /**
   * Add or remove .targetable on a list of elements.
   * @param {NodeList|Array} elements
   * @param {boolean}        on
   */
  function setTargetable(elements, on) {
    elements.forEach(el => el.classList.toggle('targetable', on));
  }


  /* ── 7. Feedback animations ──────────────────────────────── */

  /** Flash correct: add .correct + .pop-in */
  function flashCorrect(el) {
    el.classList.remove('wrong');
    el.classList.add('correct', 'pop-in');
    el.addEventListener('animationend', () => el.classList.remove('pop-in'), { once: true });
  }

  /** Flash wrong: add .wrong (shake is in CSS), auto-remove after animation */
  function flashWrong(el) {
    el.classList.remove('wrong');
    void el.offsetWidth;               // reflow to restart animation
    el.classList.add('wrong');
    el.addEventListener('animationend', () => el.classList.remove('wrong'), { once: true });
  }


  /* ── 8. Progress counter ─────────────────────────────────── */

  /**
   * Update the "X / Y" status pills.
   * @param {string} doneId   — id of the <span> showing done count
   * @param {string} totalId  — id of the <span> showing total count
   * @param {number} done
   * @param {number} total
   */
  function updateProgress(doneId, totalId, done, total) {
    const dEl = el(doneId);
    const tEl = el(totalId);
    if (dEl) dEl.textContent = done;
    if (tEl) tEl.textContent = total;
  }

  /**
   * Enable/disable the Check button based on whether all items are placed.
   * @param {string}  btnId
   * @param {boolean} ready
   */
  function setCheckReady(btnId, ready) {
    const btn = el(btnId);
    if (btn) btn.disabled = !ready;
  }


  /* ── 9. Status message ───────────────────────────────────── */

  /**
   * Set the status message text and style.
   * @param {string} msgId  — element id
   * @param {string} text
   * @param {'ok'|'error'|''} type
   */
  function setStatus(msgId, text, type = '') {
    const m = el(msgId);
    if (!m) return;
    m.textContent = text;
    m.classList.remove('ok', 'error');
    if (type) m.classList.add(type);
  }


  /* ── 10. Score summary ───────────────────────────────────── */

  /**
   * Populate and reveal the .score-summary block.
   * @param {Object} opts
   *   summaryId   {string}   — id of .score-summary element
   *   headlineId  {string}   — id of .score-headline element
   *   rowId       {string}   — id of .score-row element
   *   detailId    {string}   — id of .score-detail element (Task 3 only, optional)
   *   correct     {number}
   *   wrong       {number}
   *   total       {number}
   *   detailRows  {Array}    — [{expr, correct: bool}] (optional)
   *   taskLabel   {string}   — e.g. 'Task 1'
   */
  function showScoreSummary({ summaryId, headlineId, rowId, detailId,
                               correct, wrong, total, detailRows, taskLabel }) {
    const pct   = Math.round((correct / total) * 100);
    const emoji = pct === 100 ? '🎉' : pct >= 70 ? '👍' : '💪';

    const headline = el(headlineId);
    if (headline) {
      headline.textContent = `${emoji} ${taskLabel}: ${pct}% (${correct}/${total})`;
    }

    const row = el(rowId);
    if (row) {
      row.innerHTML = `
        <span class="score-tag total">Total: ${total}</span>
        <span class="score-tag correct">✓ Correct: ${correct}</span>
        ${wrong > 0 ? `<span class="score-tag wrong">✗ Wrong: ${wrong}</span>` : ''}
      `;
    }

    if (detailId && detailRows && detailRows.length) {
      const det = el(detailId);
      if (det) {
        det.innerHTML = detailRows.map(r => `
          <div class="score-detail-row ${r.correct ? 'correct' : 'wrong'}">
            <span class="detail-icon">${r.correct ? '✓' : '✗'}</span>
            <span class="detail-expr">${r.expr}</span>
          </div>
        `).join('');
      }
    }

    const summary = el(summaryId);
    if (summary) summary.classList.add('visible');
  }


  /* ── 11. Copy-for-teacher button ─────────────────────────── */

  /**
   * Wire up a copy-to-clipboard button.
   * @param {string}   btnId
   * @param {Function} getTextFn  — called at click time, returns plain-text string
   */
  function initCopyButton(btnId, getTextFn) {
    const btn = el(btnId);
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const text = getTextFn();
      try {
        await navigator.clipboard.writeText(text);
        const orig = btn.textContent;
        btn.textContent = 'Copied! ✓';
        setTimeout(() => (btn.textContent = orig), 2000);
      } catch {
        // fallback for older browsers
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity  = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        btn.textContent = 'Copied! ✓';
        setTimeout(() => (btn.textContent = 'Copy result for teacher'), 2000);
      }
    });
  }


  /* ── 12. LocalStorage score persistence ─────────────────── */

  const SCORE_KEY = 'relEnglish_scores';

  /** Save a task score so the final report spans all three tasks. */
  function saveScore(taskId, correct, wrong, total, timeSecs) {
    const all = getAllScores();
    all[taskId] = {
      correct,
      wrong,
      total,
      pct:  Math.round((correct / total) * 100),
      time: (timeSecs != null) ? timeSecs : getElapsedTime(),
    };
    localStorage.setItem(SCORE_KEY, JSON.stringify(all));
  }

  /** Retrieve all saved scores. */
  function getAllScores() {
    try {
      return JSON.parse(localStorage.getItem(SCORE_KEY)) || {};
    } catch {
      return {};
    }
  }

  /** Clear all saved scores (e.g. on Reset in Task 1). */
  function clearScores() {
    localStorage.removeItem(SCORE_KEY);
  }


  /* ── 13. Build teacher clipboard text ────────────────────── */

  /**
   * Build a plain-text result string for the teacher clipboard.
   * @param {string}  taskLabel   — e.g. 'Task 1 · Green Flag or Red Flag?'
   * @param {number}  correct
   * @param {number}  total
   * @param {Array}   [rows]      — [{expr, correct: bool}]
   */
  function buildClipboardText(taskLabel, correct, total, rows = [], timeSecs) {
    const pct  = Math.round((correct / total) * 100);
    const date = new Date().toLocaleDateString('en-GB',
      { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = (timeSecs != null) ? formatTime(timeSecs) : null;
    let out = '[' + date + '] Relationship English \u2014 ' + taskLabel + '\n';
    out    += 'Score: ' + correct + '/' + total + ' (' + pct + '%)';
    if (timeStr) out += '  |  Time: ' + timeStr;
    out    += '\n';
    if (rows.length) {
      out += '\nDetails:\n';
      rows.forEach(r => {
        out += '  ' + (r.correct ? '\u2713' : '\u2717') + '  ' + r.expr + '\n';
      });
    }
    return out.trim();
  }


  /* ── 14. Task navigation ─────────────────────────────────── */

  const NEXT_TASK = {
    red_green:      'match_halves.html',
    match_halves:   'match_examples.html',
    match_examples: null,   // last task — no redirect
  };

  /** Navigate to the next task page. */
  function goToNext(currentTaskId) {
    const next = NEXT_TASK[currentTaskId];
    if (next) window.location.href = next;
  }

  /** Show the "Next task" / "Finish" button. */
  function revealNextButton(btnId) {
    const btn = el(btnId);
    if (btn) btn.style.display = 'inline-flex';
  }


  /* ── Public API ──────────────────────────────────────────── */
  // ================================================================
  // Timer
  // ================================================================
  let _timerInterval = null;
  let _timerStart    = null;
  let _timerElapsed  = 0;

  function formatTime(secs) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function startTimer(displayId) {
    stopTimer();
    _timerStart   = Date.now();
    _timerElapsed = 0;
    const displayEl = document.getElementById(displayId);
    if (displayEl) displayEl.textContent = '0:00';
    _timerInterval = setInterval(() => {
      const secs = Math.floor((Date.now() - _timerStart) / 1000);
      if (displayEl) displayEl.textContent = formatTime(secs);
    }, 1000);
  }

  function stopTimer() {
    if (_timerInterval) { clearInterval(_timerInterval); _timerInterval = null; }
    if (_timerStart)    { _timerElapsed = Math.floor((Date.now() - _timerStart) / 1000);
                          _timerStart = null; }
    return _timerElapsed;
  }

  function getElapsedTime() {
    return _timerStart
      ? Math.floor((Date.now() - _timerStart) / 1000)
      : _timerElapsed;
  }


  return {
    // data
    loadData,

    // array
    shuffle,

    // DOM
    el,
    make,

    // drag-and-drop
    makeDraggable,
    makeDropTarget,

    // click-to-place
    SelectionManager,

    // targetable
    setTargetable,

    // feedback
    flashCorrect,
    flashWrong,

    // progress
    updateProgress,
    setCheckReady,

    // status
    setStatus,

    // score
    showScoreSummary,

    // copy
    initCopyButton,

    // storage
    saveScore,
    getAllScores,
    clearScores,

    // clipboard text
    buildClipboardText,
    startTimer, stopTimer, getElapsedTime, formatTime,

    // navigation
    goToNext,
    revealNextButton,
  };

})();
