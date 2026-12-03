/** Mancala (Kalah rules) with a minimax AI. */
import { h, clear } from '../../core/dom.js';
import { segmented } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';

const LEVELS = [{ id: 1, name: 'Easy', depth: 1, noise: 4 }, { id: 2, name: 'Medium', depth: 4, noise: 0.5 }, { id: 3, name: 'Hard', depth: 8, noise: 0 }];
const STORE = [6, 13];

export function initial(seeds = 4) { const b = new Array(14).fill(seeds); b[6] = 0; b[13] = 0; return b; }
const pitsOf = (p) => (p === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]);

/** Sow from pit i for player p. Returns {board, again, over, capture}. */
export function sow(b, i, p) {
  const nb = b.slice();
  let seeds = nb[i]; nb[i] = 0;
  let pos = i;
  while (seeds > 0) {
    pos = (pos + 1) % 14;
    if (pos === STORE[1 - p]) continue;
    nb[pos]++; seeds--;
  }
  let capture = 0;
  if (pitsOf(p).includes(pos) && nb[pos] === 1 && nb[12 - pos] > 0) {
    capture = nb[12 - pos] + 1;
    nb[STORE[p]] += capture; nb[pos] = 0; nb[12 - pos] = 0;
  }
  const again = pos === STORE[p];
  let over = false;
  if (pitsOf(0).every((x) => !nb[x]) || pitsOf(1).every((x) => !nb[x])) {
    over = true;
    for (const q of [0, 1]) for (const x of pitsOf(q)) { nb[STORE[q]] += nb[x]; nb[x] = 0; }
  }
  return { board: nb, again, over, capture, last: pos };
}

export function aiChoose(b, me, depth, noise = 0) {
  const mm = (board, turn, d, alpha, beta) => {
    const moves = pitsOf(turn).filter((x) => board[x]);
    if (d === 0 || !moves.length) return board[STORE[me]] - board[STORE[1 - me]];
    const maxing = turn === me;
    let best = maxing ? -Infinity : Infinity;
    for (const m of moves) {
      const r = sow(board, m, turn);
      const s = r.over ? (r.board[STORE[me]] - r.board[STORE[1 - me]]) * 10 : mm(r.board, r.again ? turn : 1 - turn, d - 1, alpha, beta);
      if (maxing) { best = Math.max(best, s); alpha = Math.max(alpha, s); } else { best = Math.min(best, s); beta = Math.min(beta, s); }
      if (alpha >= beta) break;
    }
    return best;
  };
  const moves = pitsOf(me).filter((x) => b[x]);
  let best = moves[0], bestS = -Infinity;
  for (const m of moves) {
    const r = sow(b, m, me);
    const s = (r.over ? (r.board[STORE[me]] - r.board[STORE[1 - me]]) * 10 : mm(r.board, r.again ? me : 1 - me, depth - 1, -Infinity, Infinity)) + (Math.random() * 2 - 1) * noise;
    if (s > bestS) { bestS = s; best = m; }
  }
  return best;
}

export function mount(root, ctx) {
  let level = ctx.store.get('level', null) ?? ctx.adaptive(3) + 1;
  let board, turn, over, timer, lastPit = -1;
  const HUMAN = 0, AI = 1;
  const boardEl = h('div', { class: 'mc-board' });
  const status = h('div', { class: 'g-status' });
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, boardEl, status),
    h('div', { class: 'g-side' },
      h('div', { class: 'side-card' }, h('h4', null, 'Difficulty'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); })),
      h('div', { class: 'side-card' }, h('button', { class: 'btn btn-primary', style: { width: '100%' }, onclick: () => newGame() }, iconEl('refresh'), 'New game'),
        h('p', { class: 'muted', style: { fontSize: '12.5px', marginBottom: 0 } }, 'Pick one of your pits (bottom row) to sow its seeds counter-clockwise. Land in your store for another turn; land in an empty pit of yours to capture the seeds opposite.')))));

  function newGame() { clearTimeout(timer); board = initial(); turn = HUMAN; over = false; lastPit = -1; render(); }
  const seedDots = (n) => {
    const wrap = h('div', { class: 'mc-seeds' });
    for (let k = 0; k < Math.min(n, 24); k++) wrap.appendChild(h('i', { style: { '--h': (k * 47) % 360 } }));
    return wrap;
  };
  function render() {
    clear(boardEl);
    const pit = (i, clickable) => h('button', { class: `mc-pit ${clickable ? 'playable' : ''} ${i === lastPit ? 'last' : ''}`, disabled: !clickable, onclick: () => humanMove(i) }, seedDots(board[i]), h('b', null, board[i]));
    const canPlay = turn === HUMAN && !over;
    boardEl.append(
      h('div', { class: 'mc-store' }, h('span', null, 'AI'), seedDots(board[13]), h('b', null, board[13])),
      h('div', { class: 'mc-rows' },
        h('div', { class: 'mc-row' }, [12, 11, 10, 9, 8, 7].map((i) => pit(i, false))),
        h('div', { class: 'mc-row' }, [0, 1, 2, 3, 4, 5].map((i) => pit(i, canPlay && board[i] > 0)))),
      h('div', { class: 'mc-store' }, h('span', null, 'You'), seedDots(board[6]), h('b', null, board[6])));
    if (!over) status.textContent = turn === HUMAN ? 'Your turn — choose a pit' : 'AI is thinking…';
  }
  function play(i, who) {
    const r = sow(board, i, who);
    board = r.board; lastPit = r.last;
    ctx.sfx(r.capture ? 'capture' : 'pop');
    if (r.capture) ctx.toast(`${who === HUMAN ? 'You' : 'AI'} captured ${r.capture} seeds!`, { icon: '🫘', timeout: 1600 });
    if (r.over) { render(); return end(); }
    turn = r.again ? who : 1 - who;
    if (r.again) ctx.toast(`${who === HUMAN ? 'Extra turn for you!' : 'The AI gets an extra turn.'}`, { icon: '🔁', timeout: 1400 });
    render();
    if (turn === AI) timer = setTimeout(aiMove, 700);
  }
  function humanMove(i) { if (over || turn !== HUMAN || !board[i]) return; play(i, HUMAN); }
  function aiMove() { if (!over) play(aiChoose(board, AI, LEVELS[level - 1].depth, LEVELS[level - 1].noise), AI); }
  async function end() {
    over = true;
    const me = board[6], ai = board[13];
    const result = me > ai ? 'win' : me < ai ? 'loss' : 'draw';
    status.textContent = `Game over — ${me} : ${ai}`;
    const choice = await ctx.finish({ result, score: me, detail: { levelId: level, levelCount: 3 }, message: `Final store count <b>${me} – ${ai}</b>.`, stats: [{ label: 'Your seeds', value: me }, { label: 'AI seeds', value: ai }] });
    if (choice === 'again') newGame();
  }
  ctx.onLeave(() => !over && board[6] + board[13] > 0);
  newGame();
  return { destroy() { clearTimeout(timer); } };
}
