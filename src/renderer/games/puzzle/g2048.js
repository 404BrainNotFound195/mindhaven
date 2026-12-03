/** 2048 — smooth sliding tiles, undo, best score, keyboard & swipe. */
import { h, clear } from '../../core/dom.js';
import { pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';

const SIZE = 4;
export function slideLine(line) {
  // line: array of values (0 = empty). Returns {out, gained, moved}
  const vals = line.filter(Boolean), out = [];
  let gained = 0;
  for (let i = 0; i < vals.length; i++) {
    if (vals[i] === vals[i + 1]) { out.push(vals[i] * 2); gained += vals[i] * 2; i++; }
    else out.push(vals[i]);
  }
  while (out.length < line.length) out.push(0);
  return { out, gained, moved: out.some((v, i) => v !== line[i]) };
}

export function mount(root, ctx) {
  let tiles, nextId, score, best = ctx.store.get('best', 0), over, won, keepGoing, prev, maxTile;
  const boardEl = h('div', { class: 't48-board' });
  const layer = h('div', { class: 't48-layer' });
  for (let i = 0; i < 16; i++) boardEl.appendChild(h('div', { class: 't48-slot' }));
  boardEl.appendChild(layer);
  const scorePill = pill('Score', '0'), bestPill = pill('Best', String(best));
  const status = h('div', { class: 'g-status' });
  const undoBtn = h('button', { class: 'btn btn-sm', onclick: undo }, iconEl('undo'), 'Undo');
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, scorePill, bestPill, undoBtn,
      h('button', { class: 'btn btn-sm btn-primary', onclick: () => newGame() }, iconEl('refresh'), 'New')), boardEl, status),
    h('div', { class: 'g-side' }, h('div', { class: 'side-card muted', style: { fontSize: '13px' } },
      h('h4', null, 'How to play'), 'Use the arrow keys, WASD or swipe to slide all tiles. Matching tiles merge into one. Reach the 2048 tile — then keep going for a high score!'))));

  const els = new Map();
  function newGame(saved) {
    clear(layer); els.clear();
    if (saved) ({ tiles, score, nextId, maxTile, keepGoing } = saved);
    else { tiles = []; nextId = 1; score = 0; maxTile = 2; keepGoing = false; addRandom(); addRandom(); }
    over = false; won = maxTile >= 2048; prev = null;
    status.textContent = ''; render(); save();
  }
  const save = () => ctx.store.set('current', over ? null : { tiles: tiles.map(({ id, v, r, c }) => ({ id, v, r, c })), score, nextId, maxTile, keepGoing });
  function addRandom() {
    const occ = new Set(tiles.map((t) => t.r * SIZE + t.c));
    const free = [...Array(16).keys()].filter((i) => !occ.has(i));
    if (!free.length) return;
    const i = free[Math.floor(Math.random() * free.length)];
    tiles.push({ id: nextId++, v: Math.random() < 0.9 ? 2 : 4, r: Math.floor(i / SIZE), c: i % SIZE, isNew: true });
  }
  function render(removed = []) {
    const live = new Set();
    for (const t of [...tiles, ...removed]) {
      live.add(t.id);
      let el = els.get(t.id);
      if (!el) { el = h('div', { class: 't48-tile' }, h('span')); layer.appendChild(el); els.set(t.id, el); }
      el.style.setProperty('--r', t.r); el.style.setProperty('--c', t.c);
      el.className = `t48-tile v${Math.min(t.v, 8192)} ${t.isNew ? 'new' : ''} ${t.merged ? 'merged' : ''} ${t.v >= 1024 ? 'big' : t.v >= 128 ? 'mid' : ''}`;
      el.firstChild.textContent = t.v;
      el.style.zIndex = t.merged ? 3 : removed.includes(t) ? 1 : 2;
    }
    for (const [id, el] of els) if (!live.has(id)) { el.remove(); els.delete(id); }
    if (removed.length) setTimeout(() => { for (const t of removed) { els.get(t.id)?.remove(); els.delete(t.id); } }, 130);
    tiles.forEach((t) => { t.isNew = false; t.merged = false; });
    scorePill.set(score); bestPill.set(Math.max(best, score));
    undoBtn.disabled = !prev;
  }
  function move(dir) {
    if (over) return;
    const snapshot = { tiles: tiles.map((t) => ({ ...t })), score, nextId, maxTile, keepGoing };
    const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    tiles.forEach((t) => (grid[t.r][t.c] = t));
    const removed = [];
    let moved = false, gained = 0;
    const next = [];
    for (let k = 0; k < SIZE; k++) {
      // cells along the move direction, starting from the edge tiles move towards
      const cells = [];
      for (let j = 0; j < SIZE; j++) {
        if (dir === 'left') cells.push([k, j]); if (dir === 'right') cells.push([k, SIZE - 1 - j]);
        if (dir === 'up') cells.push([j, k]); if (dir === 'down') cells.push([SIZE - 1 - j, k]);
      }
      const line = cells.map(([r, c]) => grid[r][c]).filter(Boolean);
      let pos = 0;
      for (let i = 0; i < line.length; i++) {
        const [tr, tc] = cells[pos];
        const a = line[i], b = line[i + 1];
        if (b && a.v === b.v) {
          const nt = { id: nextId++, v: a.v * 2, r: tr, c: tc, merged: true };
          a.r = tr; a.c = tc; b.r = tr; b.c = tc; removed.push(a, b); next.push(nt);
          gained += nt.v; maxTile = Math.max(maxTile, nt.v); moved = true; i++;
        } else {
          if (a.r !== tr || a.c !== tc) moved = true;
          a.r = tr; a.c = tc; next.push(a);
        }
        pos++;
      }
    }
    if (!moved) return;
    prev = snapshot;
    tiles = next; score += gained;
    ctx.sfx(gained ? 'merge' : 'tick');
    // first render moves; merged tiles appear after slide
    const merged = tiles.filter((t) => t.merged);
    tiles = tiles.filter((t) => !t.merged);
    render(removed);
    setTimeout(() => {
      tiles.push(...merged); addRandom(); render();
      if (score > best) { best = score; ctx.store.set('best', best); }
      save(); check();
    }, 110);
  }
  async function check() {
    if (maxTile >= 2048 && !won) {
      won = true;
      const choice = await ctx.finish({ result: 'win', score, detail: { maxTile }, title: 'You reached 2048!', message: 'Amazing! You can keep playing for an even higher score.', againLabel: 'Keep going', extraButtons: [{ label: 'New game', value: 'new' }] });
      if (choice === 'new') newGame();
      keepGoing = true; return;
    }
    const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    tiles.forEach((t) => (grid[t.r][t.c] = t.v));
    const canMove = grid.some((row, r) => row.some((v, c) => !v || (c < SIZE - 1 && grid[r][c + 1] === v) || (r < SIZE - 1 && grid[r + 1][c] === v)));
    if (!canMove) {
      over = true; save(); ctx.store.del('current');
      status.textContent = 'No more moves!';
      const choice = await ctx.finish({ result: won ? 'complete' : 'fail', score, title: 'Game over', emoji: '🧱', detail: { maxTile }, message: `Highest tile: <b>${maxTile}</b>`, stats: [{ label: 'Score', value: score }, { label: 'Max tile', value: maxTile }] });
      if (choice === 'again') newGame();
    }
  }
  function undo() {
    if (!prev || over) return;
    ({ score, nextId, maxTile, keepGoing } = prev);
    tiles = prev.tiles; prev = null; clear(layer); els.clear(); render(); save();
  }
  const keyMap = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
  const onKey = (e) => {
    if (document.querySelector('.modal-overlay') || e.target.closest('input,textarea')) return;
    const d = keyMap[e.key] || keyMap[e.key.toLowerCase()];
    if (d) { e.preventDefault(); move(d); }
  };
  document.addEventListener('keydown', onKey);
  let touch = null;
  boardEl.addEventListener('pointerdown', (e) => { touch = { x: e.clientX, y: e.clientY }; });
  boardEl.addEventListener('pointerup', (e) => {
    if (!touch) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y; touch = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });
  const saved = ctx.store.get('current');
  newGame(saved && saved.tiles?.length ? saved : null);
  return { destroy() { document.removeEventListener('keydown', onKey); } };
}
