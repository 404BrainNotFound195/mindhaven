/** Sudoku — generated puzzles, pencil notes, explained hints, autosave. */
import { h, clear, fmtClock, Stopwatch } from '../../core/dom.js';
import { segmented, pill, modal } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { generate, findHint, DIFFICULTIES, peers } from './sudoku-core.js';

export function mount(root, ctx) {
  const saveKey = ctx.daily ? `daily-${ctx.daily.day}` : 'current';
  let level = ctx.daily ? 3 : ctx.store.get('level', null) ?? Math.min(4, ctx.adaptive(4) + 1);
  let st; // {levelId, puzzle, solution, values, notes, mistakes, hints}
  let selected = -1, notesMode = false, done = false, history = [], hintCell = -1;
  const timer = new Stopwatch((s) => timePill.set(fmtClock(s)));

  const gridEl = h('div', { class: 'sd-grid' });
  const padEl = h('div', { class: 'sd-pad' });
  const status = h('div', { class: 'g-status' });
  const timePill = pill('⏱', '0:00'), mistPill = pill('Mistakes', '0'), hintPill = pill('Hints', '0');
  const notesBtn = h('button', { class: 'btn btn-sm', onclick: () => { notesMode = !notesMode; renderTools(); } });
  const tools = h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } },
    h('button', { class: 'btn btn-sm', onclick: undo }, iconEl('undo'), 'Undo'),
    h('button', { class: 'btn btn-sm', onclick: () => input(0) }, iconEl('trash'), 'Erase'),
    notesBtn,
    h('button', { class: 'btn btn-sm', onclick: hint }, iconEl('bulb'), 'Hint'));
  const levelSeg = segmented(DIFFICULTIES.map((d) => ({ value: d.id, label: d.name })), level, (v) => { level = v; ctx.store.set('level', v); start(true); });

  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' },
      h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, ctx.settings.get('showTimers') ? timePill : null, mistPill, hintPill),
      gridEl, status),
    h('div', { class: 'g-side' },
      !ctx.daily && h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), levelSeg,
        h('button', { class: 'btn btn-primary btn-sm', style: { width: '100%', marginTop: '12px' }, onclick: () => start(true) }, iconEl('plus'), 'New puzzle')),
      h('div', { class: 'side-card' }, h('h4', null, 'Enter numbers'), padEl, h('div', { style: { marginTop: '12px' } }, tools)),
      h('div', { class: 'side-card muted', style: { fontSize: '12.5px' } }, 'Keyboard: 1–9 to fill, arrows to move, Backspace to erase, N for notes, H for a hint.'))));

  function start(fresh) {
    const saved = !fresh && ctx.store.get(saveKey);
    if (saved && !saved.done) {
      st = saved; st.notes = st.notes.map((x) => x || 0);
      timer.reset(); timer.elapsed = saved.time || 0;
    } else {
      status.textContent = 'Generating a fresh puzzle…';
      const { puzzle, solution } = generate(level, ctx.daily ? ctx.daily.seed : undefined);
      st = { levelId: level, puzzle, solution, values: puzzle.slice(), notes: new Array(81).fill(0), mistakes: 0, hints: 0 };
      timer.reset();
    }
    level = st.levelId; levelSeg.setValue?.(level);
    selected = st.values.findIndex((v) => !v); history = []; done = false; hintCell = -1;
    status.textContent = `${DIFFICULTIES[level - 1].name} puzzle — ${st.puzzle.filter(Boolean).length} givens`;
    status.className = 'g-status';
    timer.start(); render(); save();
  }
  function save() { ctx.store.set(saveKey, { ...st, time: timer.elapsed, done }); }

  function render() {
    clear(gridEl);
    const selVal = selected >= 0 ? st.values[selected] : 0;
    for (let i = 0; i < 81; i++) {
      const r = Math.floor(i / 9), c = i % 9;
      const v = st.values[i];
      const given = !!st.puzzle[i];
      const wrong = v && !given && v !== st.solution[i];
      const cls = ['sd-cell'];
      if (given) cls.push('given'); if (wrong) cls.push('wrong');
      if (i === selected) cls.push('sel');
      else if (selected >= 0 && peers[selected].includes(i)) cls.push('peer');
      if (selVal && v === selVal && i !== selected) cls.push('same');
      if (i === hintCell) cls.push('hinted');
      if (c % 3 === 2 && c < 8) cls.push('br'); if (r % 3 === 2 && r < 8) cls.push('bb');
      const cell = h('div', { class: cls.join(' '), onmousedown: () => { selected = i; hintCell = -1; render(); } });
      if (v) cell.textContent = v;
      else if (st.notes[i]) {
        const n = h('div', { class: 'sd-notes' });
        for (let d = 1; d <= 9; d++) n.appendChild(h('span', null, st.notes[i] & (1 << d) ? d : ''));
        cell.appendChild(n);
      }
      gridEl.appendChild(cell);
    }
    clear(padEl);
    for (let d = 1; d <= 9; d++) {
      const left = 9 - st.values.filter((v, i) => v === d && v === st.solution[i]).length;
      padEl.appendChild(h('button', { class: `sd-key ${left === 0 ? 'done' : ''}`, onclick: () => input(d) }, h('b', null, d), h('small', null, left)));
    }
    mistPill.set(st.mistakes); hintPill.set(st.hints);
    renderTools();
  }
  function renderTools() { notesBtn.className = `btn btn-sm ${notesMode ? 'btn-primary' : ''}`; notesBtn.innerHTML = '✏️ Notes ' + (notesMode ? 'ON' : 'OFF'); }

  function input(d) {
    if (done || selected < 0 || st.puzzle[selected]) return;
    const i = selected;
    history.push({ i, v: st.values[i], n: st.notes[i] });
    if (notesMode && d) {
      if (st.values[i]) return;
      st.notes[i] ^= 1 << d; ctx.sfx('tick');
    } else if (!d) {
      st.values[i] = 0; st.notes[i] = 0;
    } else {
      st.values[i] = d; st.notes[i] = 0;
      if (d !== st.solution[i]) { st.mistakes++; ctx.sfx('error'); }
      else {
        ctx.sfx('pop');
        for (const p of peers[i]) st.notes[p] &= ~(1 << d); // auto-clear notes
      }
    }
    hintCell = -1;
    render(); save();
    if (st.values.every((v, k) => v === st.solution[k])) finish();
  }
  function undo() {
    const last = history.pop(); if (!last || done) return;
    st.values[last.i] = last.v; st.notes[last.i] = last.n; selected = last.i; render(); save();
  }
  function hint() {
    if (done) return;
    const wrongIdx = st.values.findIndex((v, i) => v && v !== st.solution[i]);
    st.hints++;
    if (wrongIdx >= 0) {
      selected = wrongIdx; hintCell = wrongIdx; render(); save();
      status.innerHTML = `💡 The highlighted cell (row ${Math.floor(wrongIdx / 9) + 1}, column ${wrongIdx % 9 + 1}) contains a mistake. Erase it first.`;
      return;
    }
    const hnt = findHint(st.values);
    if (hnt) { selected = hnt.cell; hintCell = hnt.cell; render(); status.innerHTML = `💡 ${hnt.text}`; save(); ctx.sfx('reveal'); return; }
    // No simple technique applies: reveal a cell.
    const empty = st.values.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    const i = empty[Math.floor(Math.random() * empty.length)];
    selected = i; status.innerHTML = `💡 This position needs advanced techniques — revealing row ${Math.floor(i / 9) + 1}, column ${i % 9 + 1}.`;
    input(st.solution[i]); hintCell = i; render();
  }
  async function finish() {
    done = true; timer.stop(); save(); ctx.store.del(saveKey);
    status.textContent = 'Solved! 🎉'; status.className = 'g-status good';
    const choice = await ctx.finish({
      result: 'complete', time: timer.seconds, score: timer.seconds, lowerIsBetter: true,
      detail: { levelId: st.levelId, levelCount: 4, mistakes: st.mistakes, hints: st.hints },
      message: `${DIFFICULTIES[st.levelId - 1].name} Sudoku solved${st.mistakes || st.hints ? '' : ' flawlessly'}!`,
      stats: [{ label: 'Mistakes', value: st.mistakes }, { label: 'Hints', value: st.hints }],
      againLabel: 'New puzzle',
    });
    if (choice === 'again') start(true);
  }

  const onKey = (e) => {
    if (e.target.closest('input, textarea') || document.querySelector('.modal-overlay')) return;
    if (/^[1-9]$/.test(e.key)) input(Number(e.key));
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') input(0);
    else if (e.key.toLowerCase() === 'n') { notesMode = !notesMode; renderTools(); }
    else if (e.key.toLowerCase() === 'h') hint();
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') undo();
    else if (e.key.startsWith('Arrow')) {
      if (selected < 0) selected = 0;
      const r = Math.floor(selected / 9), c = selected % 9;
      const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      selected = ((r + d[0] + 9) % 9) * 9 + ((c + d[1] + 9) % 9); render(); e.preventDefault();
    }
  };
  document.addEventListener('keydown', onKey);
  start(false);
  if (st.values.some((v, i) => v !== st.puzzle[i])) ctx.toast('Resumed your saved puzzle.', { icon: '🔢' });
  return { destroy() { timer.stop(); if (!done) save(); document.removeEventListener('keydown', onKey); } };
}
