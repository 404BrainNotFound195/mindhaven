/** Dots & Boxes with a chain-aware AI. */
import { h, clear } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';

const LEVELS = [{ id: 1, name: 'Easy' }, { id: 2, name: 'Medium' }, { id: 3, name: 'Hard' }];
const SVG = (tag, attrs) => h(tag, { __svg: true, ...attrs });

/** Edge ids: 'h,r,c' (horizontal, r in 0..R, c in 0..C-1) and 'v,r,c' (vertical, r in 0..R-1, c in 0..C). */
export class Game {
  constructor(R, C) { this.R = R; this.C = C; this.edges = new Set(); this.owner = Array.from({ length: R }, () => Array(C).fill(0)); }
  allEdges() {
    const out = [];
    for (let r = 0; r <= this.R; r++) for (let c = 0; c < this.C; c++) out.push(`h,${r},${c}`);
    for (let r = 0; r < this.R; r++) for (let c = 0; c <= this.C; c++) out.push(`v,${r},${c}`);
    return out;
  }
  free() { return this.allEdges().filter((e) => !this.edges.has(e)); }
  sides(r, c, set = this.edges) { return [`h,${r},${c}`, `h,${r + 1},${c}`, `v,${r},${c}`, `v,${r},${c + 1}`].filter((e) => set.has(e)).length; }
  boxesOf(e) {
    const [t, r, c] = e.split(','); const R = +r, C = +c; const out = [];
    if (t === 'h') { if (R > 0) out.push([R - 1, C]); if (R < this.R) out.push([R, C]); }
    else { if (C > 0) out.push([R, C - 1]); if (C < this.C) out.push([R, C]); }
    return out;
  }
  /** Draw an edge for player p. Returns number of boxes completed. */
  play(e, p) {
    this.edges.add(e);
    let n = 0;
    for (const [r, c] of this.boxesOf(e)) if (this.sides(r, c) === 4 && !this.owner[r][c]) { this.owner[r][c] = p; n++; }
    return n;
  }
  over() { return this.edges.size === this.allEdges().length; }
  score(p) { return this.owner.flat().filter((x) => x === p).length; }
  completing() { return this.free().filter((e) => this.boxesOf(e).some(([r, c]) => this.sides(r, c) === 3)); }
  safe() { return this.free().filter((e) => this.boxesOf(e).every(([r, c]) => this.sides(r, c) < 2)); }
  /** How many boxes the opponent could take in a row if we play e. */
  giveaway(e) {
    const set = new Set(this.edges); set.add(e);
    let count = 0, progress = true;
    while (progress) {
      progress = false;
      for (let r = 0; r < this.R; r++) for (let c = 0; c < this.C; c++) {
        if (this.sides(r, c, set) === 3) {
          for (const x of [`h,${r},${c}`, `h,${r + 1},${c}`, `v,${r},${c}`, `v,${r},${c + 1}`]) if (!set.has(x)) set.add(x);
          count++; progress = true;
        }
      }
    }
    return count;
  }
  aiMove(level) {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const comp = this.completing(), safe = this.safe(), free = this.free();
    if (level === 1) return comp.length && Math.random() < 0.6 ? pick(comp) : pick(free);
    if (comp.length) {
      // Hard: in the endgame, decline the last two boxes of a long chain (double-cross) is complex; take greedily.
      return pick(comp);
    }
    if (safe.length) return pick(safe);
    if (level === 2) return pick(free);
    let best = null, bestN = Infinity;
    for (const e of free) { const n = this.giveaway(e); if (n < bestN) { bestN = n; best = e; } }
    return best;
  }
}

export function mount(root, ctx) {
  let level = ctx.store.get('level', null) ?? ctx.adaptive(3) + 1;
  let size = ctx.store.get('size', 4);
  let g, turn, over, timer, lastEdge;
  const HUMAN = 1, AI = 2;
  const wrap = h('div', { class: 'db-wrap' });
  const status = h('div', { class: 'g-status' });
  const pY = pill('🟣 You', '0'), pA = pill('🟠 AI', '0');
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, pY, pA), wrap, status),
    h('div', { class: 'g-side' },
      h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); })),
      h('div', { class: 'side-card' }, h('h4', null, 'Board size'), segmented([3, 4, 5, 6].map((n) => ({ value: n, label: `${n}×${n}` })), size, (v) => { size = v; ctx.store.set('size', v); newGame(); })),
      h('div', { class: 'side-card' }, h('button', { class: 'btn btn-primary', style: { width: '100%' }, onclick: () => newGame() }, iconEl('refresh'), 'New game'),
        h('p', { class: 'muted', style: { fontSize: '12.5px', marginBottom: 0 } }, 'Take turns drawing lines between dots. Close the fourth side of a box to claim it and move again. Avoid drawing the third side of a box!')))));

  function newGame() { clearTimeout(timer); g = new Game(size, size); turn = HUMAN; over = false; lastEdge = null; render(); }
  function render() {
    clear(wrap);
    const S = 60, P = 22, W = size * S + P * 2;
    const svg = SVG('svg', { viewBox: `0 0 ${W} ${W}`, class: 'db-svg' });
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      const o = g.owner[r][c];
      if (o) svg.appendChild(SVG('rect', { x: P + c * S + 4, y: P + r * S + 4, width: S - 8, height: S - 8, rx: 8, class: `db-box p${o}` }));
    }
    for (const e of g.allEdges()) {
      const [t, r, c] = e.split(',').map((x, i) => (i ? +x : x));
      const x1 = P + c * S, y1 = P + r * S, x2 = t === 'h' ? x1 + S : x1, y2 = t === 'h' ? y1 : y1 + S;
      const drawn = g.edges.has(e);
      const line = SVG('line', { x1, y1, x2, y2, class: `db-edge ${drawn ? 'drawn' : ''} ${e === lastEdge ? 'last' : ''}` });
      svg.appendChild(line);
      if (!drawn && !over && turn === HUMAN) {
        const hit = SVG('line', { x1, y1, x2, y2, class: 'db-hit' });
        hit.addEventListener('mouseenter', () => line.classList.add('hover'));
        hit.addEventListener('mouseleave', () => line.classList.remove('hover'));
        hit.addEventListener('click', () => play(e, HUMAN));
        svg.appendChild(hit);
      }
    }
    for (let r = 0; r <= size; r++) for (let c = 0; c <= size; c++) svg.appendChild(SVG('circle', { cx: P + c * S, cy: P + r * S, r: 5.5, class: 'db-dot' }));
    wrap.appendChild(svg);
    pY.set(g.score(HUMAN)); pA.set(g.score(AI));
    if (!over) status.textContent = turn === HUMAN ? 'Your turn — draw a line' : 'AI is thinking…';
  }
  function play(e, who) {
    if (over || g.edges.has(e)) return;
    const n = g.play(e, who); lastEdge = e;
    ctx.sfx(n ? 'pop' : 'click');
    if (g.over()) { render(); return end(); }
    if (!n) turn = 3 - who;
    render();
    if (turn === AI) timer = setTimeout(() => play(g.aiMove(level), AI), n ? 380 : 520);
  }
  async function end() {
    over = true;
    const me = g.score(HUMAN), ai = g.score(AI);
    const result = me > ai ? 'win' : me < ai ? 'loss' : 'draw';
    status.textContent = `Game over — ${me} : ${ai}`;
    const choice = await ctx.finish({ result, score: me, detail: { levelId: level, levelCount: 3, size }, message: `You claimed <b>${me}</b> of ${size * size} boxes.`, stats: [{ label: 'Your boxes', value: me }, { label: 'AI boxes', value: ai }] });
    if (choice === 'again') newGame();
  }
  ctx.onLeave(() => !over && g.edges.size > 0);
  newGame();
  return { destroy() { clearTimeout(timer); } };
}
