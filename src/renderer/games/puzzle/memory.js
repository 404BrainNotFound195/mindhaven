/** Memory Match — flip cards to find all pairs. */
import { h, clear, fmtClock, Stopwatch } from '../../core/dom.js';
import { segmented, pill } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { RNG } from '../../core/rng.js';

const DECKS = {
  Animals: ['🦊', '🐼', '🦁', '🐸', '🐙', '🦉', '🐢', '🦋', '🐳', '🦄', '🐝', '🦜', '🐨', '🦀', '🐧', '🦒', '🐞', '🦔'],
  Food: ['🍕', '🍣', '🍩', '🍉', '🍔', '🌮', '🍓', '🥐', '🍪', '🥑', '🍇', '🧁', '🍜', '🥨', '🍋', '🍒', '🥕', '🍿'],
  Travel: ['✈️', '🚀', '🚲', '⛵', '🚂', '🚁', '🏝️', '🗼', '🏰', '🗽', '🎡', '⛺', '🌋', '🗻', '🚗', '🛸', '🏜️', '🌉'],
  Symbols: ['❤️', '⭐', '🔷', '🔶', '⚡', '🌙', '☀️', '❄️', '🔥', '💧', '🍀', '🎵', '💎', '🔔', '🎯', '🧩', '🎲', '🪐'],
};
const LEVELS = [{ id: 1, name: '3×4', cols: 4, pairs: 6 }, { id: 2, name: '4×4', cols: 4, pairs: 8 }, { id: 3, name: '4×6', cols: 6, pairs: 12 }, { id: 4, name: '6×6', cols: 6, pairs: 18 }];

export function mount(root, ctx) {
  let level = ctx.store.get('level', null) ?? ctx.adaptive(4) + 1;
  let deck = ctx.store.get('deck', 'Animals');
  let cards, open, matched, moves, misses, lock, done, seen;
  const timer = new Stopwatch((s) => timePill.set(fmtClock(s)));
  const gridEl = h('div', { class: 'mm-grid' });
  const timePill = pill('⏱', '0:00'), movePill = pill('Moves', '0'), pairPill = pill('Pairs', '0');
  root.appendChild(h('div', { class: 'g-layout' },
    h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar', style: { justifyContent: 'center' } }, movePill, pairPill, ctx.settings.get('showTimers') ? timePill : null), gridEl),
    h('div', { class: 'g-side' },
      h('div', { class: 'side-card' }, h('h4', null, 'Board size'), segmented(LEVELS.map((l) => ({ value: l.id, label: l.name })), level, (v) => { level = v; ctx.store.set('level', v); newGame(); })),
      h('div', { class: 'side-card' }, h('h4', null, 'Card set'), segmented(Object.keys(DECKS).map((k) => ({ value: k, label: k })), deck, (v) => { deck = v; ctx.store.set('deck', v); newGame(); })),
      h('div', { class: 'side-card' }, h('button', { class: 'btn btn-primary btn-sm', style: { width: '100%' }, onclick: () => newGame() }, iconEl('refresh'), 'New game'),
        h('p', { class: 'muted', style: { fontSize: '12.5px', marginBottom: 0 } }, 'Flip two cards at a time. Remember where each symbol is and match all the pairs with as few misses as possible.')))));

  function newGame() {
    const L = LEVELS[level - 1];
    const rng = new RNG();
    const symbols = rng.sample(DECKS[deck], L.pairs);
    cards = rng.shuffle([...symbols, ...symbols]).map((s, i) => ({ s, i }));
    open = []; matched = new Set(); moves = 0; misses = 0; lock = false; done = false; seen = new Set();
    gridEl.style.setProperty('--cols', L.cols);
    timer.reset(); render();
  }
  function render() {
    clear(gridEl);
    for (const c of cards) {
      const isOpen = open.includes(c.i) || matched.has(c.s);
      gridEl.appendChild(h('button', { class: `mm-card ${isOpen ? 'open' : ''} ${matched.has(c.s) ? 'matched' : ''}`, onclick: () => flip(c) },
        h('div', { class: 'mm-inner' }, h('div', { class: 'mm-front' }, '✦'), h('div', { class: 'mm-back' }, c.s))));
    }
    movePill.set(moves); pairPill.set(`${matched.size}/${cards.length / 2}`);
  }
  function flip(c) {
    if (lock || done || open.includes(c.i) || matched.has(c.s)) return;
    if (!timer.running) timer.start();
    open.push(c.i); ctx.sfx('flip'); render();
    if (open.length < 2) return;
    moves++;
    const [a, b] = open.map((i) => cards[i]);
    if (a.s === b.s) {
      matched.add(a.s); open = []; ctx.sfx('correct'); render();
      if (matched.size === cards.length / 2) finish();
    } else {
      if (seen.has(a.i) || seen.has(b.i)) misses++;
      seen.add(a.i); seen.add(b.i);
      lock = true;
      setTimeout(() => { open = []; lock = false; if (ctx.alive) render(); }, 850);
    }
  }
  async function finish() {
    done = true; timer.stop();
    const pairs = cards.length / 2;
    const choice = await ctx.finish({ result: 'complete', time: timer.seconds, score: moves, lowerIsBetter: true, detail: { levelId: level, levelCount: 4, misses, pairs }, message: `All ${pairs} pairs matched in <b>${moves}</b> moves with <b>${misses}</b> memory slip${misses === 1 ? '' : 's'}.`, stats: [{ label: 'Moves', value: moves }, { label: 'Slips', value: misses }] });
    if (choice === 'again') newGame();
  }
  ctx.onLeave(() => !done && moves > 0);
  newGame();
  return { destroy() { timer.stop(); } };
}
