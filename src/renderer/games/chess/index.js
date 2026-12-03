/** Chess — UI on top of the engine; the AI runs in a Web Worker. */
import { h, clear } from '../../core/dom.js';
import { segmented } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { modal } from '../../core/ui.js';
import {
  Position, START_FEN, LEVELS, WHITE, BLACK, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING,
  mFrom, mTo, mPromo, mFlags, typeOf, colorOf, sqName,
} from './engine.js';

const GLYPH = { [KING]: '♚', [QUEEN]: '♛', [ROOK]: '♜', [BISHOP]: '♝', [KNIGHT]: '♞', [PAWN]: '♟' };
const VAL = { [PAWN]: 1, [KNIGHT]: 3, [BISHOP]: 3, [ROOK]: 5, [QUEEN]: 9, [KING]: 0 };
const glyph = (p) => GLYPH[typeOf(p)] + '︎';

export function mount(root, ctx) {
  let worker = null;
  try { worker = new Worker('chess-worker.js'); } catch (err) { console.error('Worker unavailable', err); }
  let reqId = 0;
  const pending = new Map();
  if (worker) worker.onmessage = (e) => { const cb = pending.get(e.data.id); pending.delete(e.data.id); cb?.(e.data); };
  const ask = (payload) => new Promise((resolve) => {
    if (!worker) { resolve({ error: 'no worker' }); return; }
    const id = ++reqId; pending.set(id, resolve); worker.postMessage({ id, ...payload });
  });

  const saved = ctx.store.get('current');
  let level = ctx.store.get('level', null) ?? (ctx.adaptive(5) + 1);
  let colorPref = ctx.store.get('colorPref', 'white');
  let pos, moves, sans, player, flipped, selected, legalTargets, lastMove, thinking, over, hintMove, gameToken = 0;

  // ---- DOM
  const boardEl = h('div', { class: 'chess-board' });
  const status = h('div', { class: 'g-status' });
  const movesEl = h('div', { class: 'chess-moves' });
  const capTop = h('div', { class: 'chess-caps' });
  const capBottom = h('div', { class: 'chess-caps' });
  const topName = h('div', { class: 'chess-player' });
  const bottomName = h('div', { class: 'chess-player' });
  const levelSeg = segmented(LEVELS.map((l) => ({ value: l.id, label: l.name, title: `Approx. ${l.elo} Elo` })), level, (v) => {
    level = v; ctx.store.set('level', v); updateNames();
    if (moves.length && !over) ctx.toast(`AI level set to ${LEVELS[v - 1].name}. It applies from the next move.`, { icon: '♟️' });
    save();
  }, { size: 'small' });
  const colorSeg = segmented([{ value: 'white', label: '♔ White' }, { value: 'black', label: '♚ Black' }, { value: 'random', label: '🎲 Random' }], colorPref, (v) => { colorPref = v; ctx.store.set('colorPref', v); });

  const btn = (ic, label, fn, title) => h('button', { class: 'btn btn-sm', onclick: fn, title: title || label }, iconEl(ic), label);
  const newBtn = h('button', { class: 'btn btn-primary btn-sm', onclick: () => confirmNew() }, iconEl('plus'), 'New game');
  const undoBtn = btn('undo', 'Undo', () => undo());
  const hintBtn = btn('bulb', 'Hint', () => hint());
  const flipBtn = btn('flip', 'Flip', () => { flipped = !flipped; render(); });
  const resignBtn = btn('flag', 'Resign', () => resign());

  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' },
      h('div', { class: 'chess-wrap' }, h('div', { class: 'chess-bar' }, topName, capTop), boardEl, h('div', { class: 'chess-bar' }, bottomName, capBottom)),
      status),
    h('div', { class: 'g-side' },
      h('div', { class: 'side-card' }, h('h4', null, 'Game'), h('div', { class: 'g-toolbar' }, newBtn, undoBtn, hintBtn, flipBtn, resignBtn)),
      h('div', { class: 'side-card' }, h('h4', null, 'AI difficulty'), levelSeg,
        h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '8px' } }, `Recommended for you: ${LEVELS[ctx.adaptive(5)].name}`)),
      h('div', { class: 'side-card' }, h('h4', null, 'Play as (next game)'), colorSeg),
      h('div', { class: 'side-card' }, h('h4', null, 'Moves'), movesEl))));

  function updateNames() {
    const ai = `🤖 MindHaven AI · ${LEVELS[level - 1].name}`;
    const me = `🙂 You (${player === WHITE ? 'White' : 'Black'})`;
    const bottomIsPlayer = (player === WHITE) !== flipped;
    topName.textContent = bottomIsPlayer ? ai : me;
    bottomName.textContent = bottomIsPlayer ? me : ai;
  }

  function newGame(resume) {
    gameToken++;
    pos = new Position(START_FEN);
    moves = []; sans = []; selected = -1; legalTargets = []; lastMove = null; thinking = false; over = false; hintMove = null;
    if (resume) {
      player = resume.player; level = resume.level || level; levelSeg.setValue(level);
      for (const u of resume.moves) { const m = pos.moveFromUci(u); if (m == null) break; sans.push(pos.san(m)); pos.make(m); moves.push(u); lastMove = m; }
    } else {
      player = colorPref === 'random' ? (Math.random() < 0.5 ? WHITE : BLACK) : colorPref === 'black' ? BLACK : WHITE;
    }
    flipped = player === BLACK;
    updateNames(); render(); checkEnd();
    if (!over && pos.turn !== player) aiMove();
  }

  function save() {
    if (over || !moves.length) ctx.store.del('current');
    else ctx.store.set('current', { moves, player, level });
  }

  async function confirmNew() {
    if (moves.length && !over) {
      const m = modal({ title: 'Start a new game?', content: '<p>The current game will count as a loss if you abandon it.</p>', buttons: [{ label: 'Cancel', value: false }, { label: 'Resign & start new', value: true, kind: 'danger' }] });
      if (!(await m.result)) return;
      ctx.record({ result: 'loss', detail: { levelId: level, levelCount: 5, resigned: true } });
    }
    ctx.store.del('current');
    newGame();
  }

  // ---- rendering
  function render() {
    clear(boardEl);
    const inCheckSq = !over && pos.inCheck() ? pos.kings[pos.turn >> 3] : -1;
    for (let vr = 0; vr < 8; vr++) {
      for (let vf = 0; vf < 8; vf++) {
        const r = flipped ? vr : 7 - vr, f = flipped ? 7 - vf : vf;
        const sq = r * 16 + f;
        const cls = ['sq', (r + f) % 2 ? 'light' : 'dark'];
        if (lastMove != null && (mFrom(lastMove) === sq || mTo(lastMove) === sq)) cls.push('last');
        if (selected === sq) cls.push('sel');
        if (hintMove != null && (mFrom(hintMove) === sq || mTo(hintMove) === sq)) cls.push('hint');
        if (sq === inCheckSq) cls.push('check');
        const el = h('div', { class: cls.join(' '), dataset: { sq } });
        const p = pos.board[sq];
        if (p) el.appendChild(h('span', { class: `piece ${colorOf(p) === WHITE ? 'w' : 'b'}`, dataset: { sq } }, glyph(p)));
        if (legalTargets.includes(sq)) el.appendChild(h('div', { class: p ? 'target cap' : 'target' }));
        if (vf === 0) el.appendChild(h('span', { class: 'coord rank' }, r + 1));
        if (vr === 7) el.appendChild(h('span', { class: 'coord file' }, 'abcdefgh'[f]));
        boardEl.appendChild(el);
      }
    }
    renderMoves(); renderCaptures(); updateStatus();
    undoBtn.disabled = thinking || moves.length === 0;
    hintBtn.disabled = thinking || over || pos.turn !== player;
    resignBtn.disabled = over || !moves.length;
  }

  function renderMoves() {
    clear(movesEl);
    if (!sans.length) { movesEl.appendChild(h('div', { class: 'muted' }, 'No moves yet.')); return; }
    for (let i = 0; i < sans.length; i += 2) {
      movesEl.appendChild(h('div', { class: 'mv-row' }, h('span', { class: 'mv-n' }, `${i / 2 + 1}.`), h('span', null, sans[i]), h('span', null, sans[i + 1] || '')));
    }
    movesEl.scrollTop = movesEl.scrollHeight;
  }

  function renderCaptures() {
    const count = { [WHITE]: {}, [BLACK]: {} };
    for (const { piece } of pos.piecesAt()) { const c = colorOf(piece), t = typeOf(piece); count[c][t] = (count[c][t] || 0) + 1; }
    const start = { [PAWN]: 8, [KNIGHT]: 2, [BISHOP]: 2, [ROOK]: 2, [QUEEN]: 1 };
    const lost = (c) => { const out = []; for (const t of [QUEEN, ROOK, BISHOP, KNIGHT, PAWN]) for (let i = (count[c][t] || 0); i < start[t]; i++) out.push(t); return out; };
    const material = (c) => Object.entries(count[c]).reduce((a, [t, n]) => a + VAL[t] * n, 0);
    const diff = material(WHITE) - material(BLACK);
    const bottomColor = flipped ? BLACK : WHITE;
    const fill = (el, capturedColor, adv) => {
      clear(el);
      lost(capturedColor).forEach((t) => el.appendChild(h('span', { class: `cap ${capturedColor === WHITE ? 'w' : 'b'}` }, GLYPH[t] + '︎')));
      if (adv > 0) el.appendChild(h('span', { class: 'adv' }, `+${adv}`));
    };
    // The bottom player's bar shows the pieces they captured (opponent colour).
    fill(capBottom, bottomColor ^ 8, bottomColor === WHITE ? diff : -diff);
    fill(capTop, bottomColor, bottomColor === WHITE ? -diff : diff);
  }

  function updateStatus(text) {
    status.className = 'g-status';
    if (text) { status.textContent = text; return; }
    if (over) return;
    if (thinking) { status.innerHTML = '<span class="thinking">🤖 AI is thinking<span>.</span><span>.</span><span>.</span></span>'; return; }
    status.textContent = pos.inCheck() ? '⚠️ Check! Your move.' : 'Your move';
  }

  // ---- interaction
  function selectSq(sq) {
    selected = sq;
    legalTargets = pos.legalMoves().filter((m) => mFrom(m) === sq).map(mTo);
    render();
  }
  function clearSel() { selected = -1; legalTargets = []; }

  async function tryMove(from, to) {
    const cands = pos.legalMoves().filter((m) => mFrom(m) === from && mTo(m) === to);
    if (!cands.length) return false;
    let m = cands[0];
    if (cands.length > 1) {
      const promo = await choosePromotion();
      if (!promo) { clearSel(); render(); return true; }
      m = cands.find((c) => mPromo(c) === promo) || cands[0];
    }
    play(m);
    if (!over) aiMove();
    return true;
  }

  function choosePromotion() {
    const content = h('div', { class: 'promo-row' });
    const mm = modal({ title: 'Promote pawn to…', content, buttons: [] });
    for (const t of [QUEEN, ROOK, BISHOP, KNIGHT]) {
      content.appendChild(h('button', { class: `promo-btn piece ${player === WHITE ? 'w' : 'b'}`, onclick: () => mm.close(t) }, GLYPH[t] + '︎'));
    }
    return mm.result;
  }

  function play(m) {
    const captured = mFlags(m) & 1;
    sans.push(pos.san(m));
    pos.make(m);
    moves.push(pos.uci(m));
    lastMove = m; hintMove = null; clearSel();
    ctx.sfx(captured ? 'capture' : 'move');
    if (pos.inCheck()) setTimeout(() => ctx.sfx('tick'), 90);
    checkEnd(); save(); render();
  }

  async function aiMove() {
    if (over || pos.turn === player) return;
    thinking = true; render();
    const token = gameToken;
    const started = performance.now();
    const res = await ask({ fen: START_FEN, moves, level });
    const wait = Math.max(0, 350 - (performance.now() - started));
    await new Promise((r) => setTimeout(r, wait));
    if (token !== gameToken || !ctx.alive) return;
    thinking = false;
    if (res.error || !res.move) { console.error('AI error', res.error); updateStatus('The AI could not find a move.'); render(); return; }
    const m = pos.moveFromUci(res.move);
    if (m == null) { console.error('AI returned illegal move', res.move); render(); return; }
    play(m);
  }

  function checkEnd() {
    const st = pos.status();
    if (!st.over) return;
    over = true; thinking = false;
    ctx.store.del('current');
    let result, title, emoji;
    if (st.result === '1/2-1/2') { result = 'draw'; title = 'Draw'; emoji = '🤝'; }
    else {
      const whiteWon = st.result === '1-0';
      const playerWon = whiteWon === (player === WHITE);
      result = playerWon ? 'win' : 'loss'; title = playerWon ? 'Checkmate — you win!' : 'Checkmate — the AI wins'; emoji = playerWon ? '🏆' : '🤖';
    }
    status.textContent = `${title} (${st.reason})`;
    status.className = `g-status ${result === 'win' ? 'good' : result === 'loss' ? 'bad' : ''}`;
    setTimeout(async () => {
      const choice = await ctx.finish({
        result, title, emoji, message: `Game ended by <b>${st.reason}</b> after ${Math.ceil(moves.length / 2)} moves against <b>${LEVELS[level - 1].name}</b>.`,
        detail: { levelId: level, levelCount: 5, moves: moves.length, reason: st.reason },
        stats: [{ label: 'Moves', value: Math.ceil(moves.length / 2) }, { label: 'AI level', value: LEVELS[level - 1].name }],
      });
      if (choice === 'again') newGame();
    }, 700);
  }

  async function resign() {
    if (over || !moves.length) return;
    const m = modal({ title: 'Resign this game?', content: '<p>The game will be recorded as a loss.</p>', buttons: [{ label: 'Keep playing', value: false }, { label: 'Resign', value: true, kind: 'danger' }] });
    if (!(await m.result)) return;
    over = true; gameToken++; thinking = false; ctx.store.del('current'); render();
    status.textContent = 'You resigned.';
    const choice = await ctx.finish({ result: 'loss', title: 'You resigned', emoji: '🏳️', detail: { levelId: level, levelCount: 5, moves: moves.length, resigned: true } });
    if (choice === 'again') newGame();
  }

  function undo() {
    if (thinking || !moves.length) return;
    gameToken++;
    let n = pos.turn === player ? 2 : 1;
    if (over) { over = false; n = pos.turn === player ? 2 : 1; }
    n = Math.min(n, moves.length);
    for (let i = 0; i < n; i++) { pos.unmake(); moves.pop(); sans.pop(); }
    // Undo all the way to a position where it's the player's turn (if the AI moved first).
    lastMove = pos.stack.length ? pos.stack[pos.stack.length - 1].m : null;
    clearSel(); hintMove = null; save(); render();
    if (pos.turn !== player) aiMove();
  }

  async function hint() {
    if (thinking || over || pos.turn !== player) return;
    hintBtn.disabled = true;
    updateStatus('💡 Looking for a good move…');
    const res = await ask({ fen: START_FEN, moves, level: 4, timeMs: 900 });
    if (!ctx.alive) return;
    const m = res.move ? pos.moveFromUci(res.move) : null;
    if (m != null) { hintMove = m; render(); updateStatus(`💡 Hint: consider ${pos.san(m)} (${sqName(mFrom(m))} → ${sqName(mTo(m))})`); }
    else render();
  }

  // Click + drag & drop
  let drag = null;
  boardEl.addEventListener('pointerdown', (e) => {
    const sqEl = e.target.closest('.sq'); if (!sqEl || over || thinking || pos.turn !== player) return;
    const sq = Number(sqEl.dataset.sq);
    const p = pos.board[sq];
    if (selected >= 0 && legalTargets.includes(sq)) { tryMove(selected, sq); return; }
    if (p && colorOf(p) === player) {
      selectSq(sq);
      const pieceEl = boardEl.querySelector(`.piece[data-sq="${sq}"]`);
      if (!pieceEl) return;
      const rect = boardEl.getBoundingClientRect();
      const ghost = pieceEl.cloneNode(true);
      ghost.classList.add('ghost');
      ghost.style.fontSize = getComputedStyle(pieceEl).fontSize;
      document.body.appendChild(ghost);
      pieceEl.style.opacity = '0.25';
      drag = { from: sq, ghost, rect, moved: false, sx: e.clientX, sy: e.clientY };
      moveGhost(e);
      boardEl.setPointerCapture(e.pointerId);
    } else { clearSel(); render(); }
  });
  const moveGhost = (e) => { if (!drag) return; drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px'; };
  boardEl.addEventListener('pointermove', (e) => { if (drag) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 4) drag.moved = true; moveGhost(e); } });
  boardEl.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const d = drag; drag = null; d.ghost.remove();
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
    const to = el && boardEl.contains(el) ? Number(el.dataset.sq) : -1;
    if (d.moved && to >= 0 && to !== d.from && legalTargets.includes(to)) tryMove(d.from, to);
    else render();
  });
  boardEl.addEventListener('pointercancel', () => { if (drag) { drag.ghost.remove(); drag = null; render(); } });

  // Games in progress are auto-saved and resumed, so leaving is always safe.

  if (saved?.moves?.length) { newGame(saved); ctx.toast('Resumed your unfinished game.', { icon: '♟️' }); }
  else newGame();

  return { destroy() { gameToken++; worker?.terminate(); document.querySelectorAll('.piece.ghost').forEach((g) => g.remove()); } };
}
