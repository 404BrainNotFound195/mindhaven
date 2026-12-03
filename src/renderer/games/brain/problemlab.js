/** Problem Lab — classic problem-solving puzzles: Tower of Hanoi, Water Jugs and River Crossing.
 *  Each shows the optimal solution (computed by search) when finished. */
import { h, clear } from '../../core/dom.js';
import { pill, segmented } from '../../core/ui.js';
import { iconEl } from '../../core/icons.js';
import { RNG } from '../../core/rng.js';

/* ---------------- shared BFS ---------------- */
export function bfs(start, isGoal, nextStates, key = JSON.stringify) {
  const seen = new Map([[key(start), null]]);
  const queue = [start];
  while (queue.length) {
    const s = queue.shift();
    if (isGoal(s)) {
      const path = []; let k = key(s), cur = s;
      while (seen.get(k)) { const { prev, label } = seen.get(k); path.unshift({ state: cur, label }); cur = prev; k = key(prev); }
      return path;
    }
    for (const { state, label } of nextStates(s)) {
      const k = key(state);
      if (!seen.has(k)) { seen.set(k, { prev: s, label }); queue.push(state); }
    }
  }
  return null;
}

/* ---------------- water jugs ---------------- */
export function jugMoves(caps) {
  return (s) => {
    const out = [];
    for (let i = 0; i < caps.length; i++) {
      if (s[i] < caps[i]) { const n = [...s]; n[i] = caps[i]; out.push({ state: n, label: `Fill the ${caps[i]} L jug` }); }
      if (s[i] > 0) { const n = [...s]; n[i] = 0; out.push({ state: n, label: `Empty the ${caps[i]} L jug` }); }
      for (let j = 0; j < caps.length; j++) if (i !== j && s[i] > 0 && s[j] < caps[j]) {
        const amt = Math.min(s[i], caps[j] - s[j]); const n = [...s]; n[i] -= amt; n[j] += amt;
        out.push({ state: n, label: `Pour the ${caps[i]} L jug into the ${caps[j]} L jug` });
      }
    }
    return out;
  };
}
const JUG_SETS = [[[3, 5], 4], [[4, 9], 6], [[5, 7], 6], [[3, 7], 5], [[6, 11], 8], [[7, 10], 2], [[5, 8], 1], [[3, 8], 4], [[4, 11], 7], [[9, 4], 1], [[8, 5, 3], 4], [[12, 7, 5], 6]];

/* ---------------- river crossing ---------------- */
const RIVERS = {
  farmer: {
    name: 'Wolf, Goat & Cabbage',
    intro: 'Get everyone across. The boat holds the <b>farmer plus one passenger</b>, and only the farmer can row. Never leave the wolf alone with the goat, or the goat alone with the cabbage.',
    items: [{ id: 'F', e: '🧑‍🌾', n: 'Farmer' }, { id: 'W', e: '🐺', n: 'Wolf' }, { id: 'G', e: '🐐', n: 'Goat' }, { id: 'C', e: '🥬', n: 'Cabbage' }],
    cap: 2,
    canSail: (boat) => boat.includes('F') ? null : 'Only the farmer can row the boat.',
    problem(bank) {
      if (bank.includes('F')) return null;
      if (bank.includes('W') && bank.includes('G')) return 'The wolf ate the goat! 🐺';
      if (bank.includes('G') && bank.includes('C')) return 'The goat ate the cabbage! 🐐';
      return null;
    },
    lesson: 'The key insight is that you may <b>bring something back</b>. The goat clashes with both others, so it crosses first and returns once in the middle.',
  },
  explorers: {
    name: 'Explorers & Trolls',
    intro: 'Three explorers and three trolls must cross. The boat carries <b>one or two</b>. If trolls ever outnumber explorers on a bank (with at least one explorer there), the explorers are in trouble.',
    items: [{ id: 'E1', e: '🧭', n: 'Explorer' }, { id: 'E2', e: '🧭', n: 'Explorer' }, { id: 'E3', e: '🧭', n: 'Explorer' }, { id: 'T1', e: '👹', n: 'Troll' }, { id: 'T2', e: '👹', n: 'Troll' }, { id: 'T3', e: '👹', n: 'Troll' }],
    cap: 2,
    canSail: (boat) => boat.length ? null : 'Someone has to row the boat.',
    problem(bank) {
      const e = bank.filter((x) => x[0] === 'E').length, t = bank.filter((x) => x[0] === 'T').length;
      return e > 0 && t > e ? 'The trolls outnumbered the explorers! 👹' : null;
    },
    lesson: 'The trick is sending trolls back and forth as ferry crew, while explorers only cross when that keeps every bank balanced. The minimum is 11 crossings.',
  },
};
function riverSolve(def) {
  const ids = def.items.map((i) => i.id);
  const canon = (arr) => def === RIVERS.explorers ? `${arr.filter((x) => x[0] === 'E').length}${arr.filter((x) => x[0] === 'T').length}` : [...arr].sort().join('');
  const start = { left: ids, side: 'L' };
  const key = (s) => `${canon(s.left)}|${s.side}`;
  const combos = (arr) => { const out = []; for (let i = 0; i < arr.length; i++) { out.push([arr[i]]); for (let j = i + 1; j < arr.length; j++) out.push([arr[i], arr[j]]); } return out; };
  const names = (grp) => grp.map((id) => def.items.find((i) => i.id === id).n.toLowerCase()).join(' and ');
  return bfs(start, (s) => s.left.length === 0, (s) => {
    const here = s.side === 'L' ? s.left : ids.filter((x) => !s.left.includes(x));
    return combos(here).filter((g) => g.length <= def.cap && !def.canSail(g)).map((g) => {
      const left = s.side === 'L' ? s.left.filter((x) => !g.includes(x)) : [...s.left, ...g];
      const right = ids.filter((x) => !left.includes(x));
      return { state: { left, side: s.side === 'L' ? 'R' : 'L' }, label: `${names(g)} cross ${s.side === 'L' ? '→' : '←'}`, ok: !def.problem(left) && !def.problem(right) };
    }).filter((m) => m.ok);
  }, key);
}

export function mount(root, ctx) {
  let cleanup = () => {};
  const rngSeed = ctx.daily ? ctx.daily.seed : undefined;
  const menu = () => {
    cleanup(); clear(root);
    const card = (emoji, title, text, fn) => h('button', { class: 'mode-card', onclick: fn }, h('div', { class: 'mode-emoji' }, emoji), h('h3', null, title), h('p', null, text));
    root.appendChild(h('div', { class: 'mode-pick' },
      card('🗼', 'Tower of Hanoi', 'Move the whole tower to the right peg, one disc at a time, never placing a larger disc on a smaller one.', hanoi),
      card('🫙', 'Water Jugs', 'Measure an exact amount using only unmarked jugs — fill, empty and pour.', jugs),
      card('⛵', 'River Crossing', 'Ferry everyone across the river without leaving the wrong pair alone.', river)));
  };
  const backBtn = () => h('button', { class: 'btn btn-sm btn-ghost', onclick: menu }, iconEl('back'), 'Puzzles');

  /* ---------- Hanoi ---------- */
  function hanoi() {
    cleanup(); clear(root);
    let n = ctx.store.get('hanoiDiscs', 4), pegs, sel, moves, done;
    const movesPill = pill('Moves', '0'), optPill = pill('Optimal', '');
    const board = h('div', { class: 'hanoi' });
    const seg = segmented([3, 4, 5, 6, 7].map((v) => ({ value: v, label: `${v} discs` })), n, (v) => { n = v; ctx.store.set('hanoiDiscs', v); reset(); }, { size: 'sm' });
    root.appendChild(h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar' }, backBtn(), seg, h('div', { class: 'grow' }), movesPill, optPill,
      h('button', { class: 'btn btn-sm', onclick: () => reset() }, iconEl('refresh'), 'Reset')), board,
      h('p', { class: 'muted', style: { textAlign: 'center', margin: 0 } }, 'Click a peg to pick up its top disc, then click another peg to drop it. Keys 1, 2 and 3 also work.')));
    const reset = () => { pegs = [Array.from({ length: n }, (_, i) => n - i), [], []]; sel = null; moves = 0; done = false; optPill.set(2 ** n - 1); render(); };
    const render = () => {
      clear(board); movesPill.set(moves);
      pegs.forEach((p, pi) => {
        const peg = h('div', { class: `hanoi-peg ${sel === pi ? 'sel' : ''}`, onclick: () => click(pi) }, h('div', { class: 'hanoi-rod' }));
        p.forEach((d, di) => peg.appendChild(h('div', { class: `hanoi-disc ${sel === pi && di === p.length - 1 ? 'lift' : ''}`, style: { width: `${28 + (d / n) * 68}%`, bottom: `${14 + di * 26}px`, background: `hsl(${(d * 47) % 360} 75% 58%)` } })));
        board.appendChild(peg);
      });
    };
    const click = async (pi) => {
      if (done) return;
      if (sel === null) { if (pegs[pi].length) { sel = pi; ctx.sfx('click'); } }
      else if (sel === pi) sel = null;
      else {
        const d = pegs[sel].at(-1), top = pegs[pi].at(-1);
        if (top && top < d) { ctx.sfx('error'); ctx.toast('A larger disc can’t go on a smaller one.', { icon: '⛔' }); sel = null; render(); return; }
        pegs[pi].push(pegs[sel].pop()); moves++; sel = null; ctx.sfx('place');
        if (pegs[2].length === n) {
          done = true; render();
          const opt = 2 ** n - 1, perfect = moves === opt;
          const ch = await ctx.finish({ result: 'complete', score: moves, lowerIsBetter: true, detail: { puzzle: 'hanoi', discs: n, moves, optimal: opt, levelId: n - 2, levelCount: 5 },
            title: perfect ? 'Optimal solution!' : 'Tower moved!', emoji: '🗼', message: `You moved ${n} discs in <b>${moves}</b> moves (optimal: ${opt}).`,
            stats: [{ label: 'Moves', value: moves }, { label: 'Optimal', value: opt }],
            explanation: `<b>Why ${opt} moves?</b> To move n discs, first move the top n−1 to the spare peg, move the largest disc, then move the n−1 discs on top of it. That gives M(n) = 2·M(n−1) + 1 = 2ⁿ − 1.<br><b>Shortcut:</b> the smallest disc moves on every other turn, always in the same direction around the pegs (${n % 2 ? 'left → right → middle' : 'left → middle → right'}). On the turns in between, make the only legal move that doesn’t involve the smallest disc.` });
          if (ch === 'again') reset();
          return;
        }
      }
      render();
    };
    const onKey = (e) => { if ('123'.includes(e.key) && !document.querySelector('.modal-overlay')) click(+e.key - 1); };
    document.addEventListener('keydown', onKey);
    cleanup = () => document.removeEventListener('keydown', onKey);
    reset();
  }

  /* ---------- Water jugs ---------- */
  function jugs() {
    cleanup(); clear(root);
    const rng = new RNG(rngSeed);
    let caps, target, s, moves, optimal, log, done;
    const area = h('div', { class: 'jugs' }), info = h('div', { class: 'jug-goal' }), logEl = h('ol', { class: 'jug-log' });
    const movesPill = pill('Moves', '0');
    root.appendChild(h('div', { class: 'g-layout' },
      h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar' }, backBtn(), h('div', { class: 'grow' }), movesPill,
        h('button', { class: 'btn btn-sm', onclick: () => setup(false) }, iconEl('refresh'), 'Restart'),
        h('button', { class: 'btn btn-sm', onclick: () => setup(true) }, iconEl('plus'), 'New puzzle')), info, area),
      h('div', { class: 'g-side' }, h('div', { class: 'side-card' }, h('h4', null, 'Your moves'), logEl),
        h('div', { class: 'side-card' }, h('h4', null, 'Hint'), h('button', { class: 'btn btn-sm', style: { width: '100%' }, onclick: hint }, iconEl('bulb'), 'Show next best move')))));
    let pick = rng.int(0, JUG_SETS.length - 1);
    const setup = (fresh) => {
      if (fresh) pick = (pick + 1 + rng.int(0, JUG_SETS.length - 2)) % JUG_SETS.length;
      [caps, target] = JUG_SETS[pick]; s = caps.map(() => 0); moves = 0; log = []; done = false;
      optimal = bfs(s, (x) => x.includes(target), jugMoves(caps)).length;
      info.innerHTML = `Measure exactly <b>${target} litres</b> in any jug. Jugs: ${caps.map((c) => `${c} L`).join(', ')}. Best possible: <b>${optimal}</b> moves.`;
      render();
    };
    const apply = (n, label) => { s = n; moves++; log.push(label); ctx.sfx('pop'); render(); check(); };
    const render = () => {
      clear(area); clear(logEl); movesPill.set(moves);
      log.forEach((l) => logEl.appendChild(h('li', null, l)));
      caps.forEach((c, i) => {
        const pct = (s[i] / c) * 100;
        area.appendChild(h('div', { class: `jug ${s[i] === target ? 'hit' : ''}` },
          h('div', { class: 'jug-glass', style: { height: `${90 + c * 16}px` } }, h('div', { class: 'jug-water', style: { height: `${pct}%` } }), h('div', { class: 'jug-amt' }, `${s[i]}/${c} L`)),
          h('div', { class: 'jug-actions' },
            h('button', { class: 'btn btn-sm', disabled: done || s[i] === c, onclick: () => { const n = [...s]; n[i] = c; apply(n, `Fill ${c} L`); } }, 'Fill'),
            h('button', { class: 'btn btn-sm', disabled: done || s[i] === 0, onclick: () => { const n = [...s]; n[i] = 0; apply(n, `Empty ${c} L`); } }, 'Empty'),
            ...caps.map((c2, j) => j === i ? null : h('button', { class: 'btn btn-sm btn-ghost', disabled: done || s[i] === 0 || s[j] === c2, onclick: () => { const amt = Math.min(s[i], c2 - s[j]); const n = [...s]; n[i] -= amt; n[j] += amt; apply(n, `Pour ${c} L → ${c2} L`); } }, `Pour → ${c2} L`)))));
      });
    };
    function hint() {
      if (done) return;
      const path = bfs(s, (x) => x.includes(target), jugMoves(caps));
      ctx.toast(path?.length ? path[0].label : 'Already solved!', { icon: '💡', title: 'Next best move' });
    }
    const check = async () => {
      if (!s.includes(target)) return;
      done = true; render();
      const sol = bfs(caps.map(() => 0), (x) => x.includes(target), jugMoves(caps));
      const ch = await ctx.finish({ result: 'complete', score: moves, lowerIsBetter: true, detail: { puzzle: 'jugs', moves, optimal, levelId: caps.length === 3 ? 3 : 2, levelCount: 3 },
        title: moves === optimal ? 'Perfectly efficient!' : 'Measured!', emoji: '🫙', message: `You measured ${target} L in <b>${moves}</b> moves (best possible: ${optimal}).`,
        stats: [{ label: 'Moves', value: moves }, { label: 'Optimal', value: optimal }],
        explanation: `<b>An optimal solution</b> (found by breadth-first search):<ol>${sol.map((p) => `<li>${p.label} → (${p.state.join(', ')})</li>`).join('')}</ol>Amounts you can measure are always multiples of the jugs’ greatest common divisor, which is why some targets are impossible.` });
      if (ch === 'again') setup(true);
    };
    setup(false);
  }

  /* ---------- River crossing ---------- */
  function river() {
    cleanup(); clear(root);
    let key = ctx.store.get('river', 'farmer'), def, left, side, boat, crossings, done;
    const stage = h('div', { class: 'river' }), msg = h('div', { class: 'jug-goal' });
    const crossPill = pill('Crossings', '0');
    const seg = segmented(Object.entries(RIVERS).map(([k, v]) => ({ value: k, label: v.name })), key, (v) => { key = v; ctx.store.set('river', v); reset(); }, { size: 'sm' });
    root.appendChild(h('div', { class: 'g-stage' }, h('div', { class: 'g-toolbar' }, backBtn(), seg, h('div', { class: 'grow' }), crossPill,
      h('button', { class: 'btn btn-sm', onclick: () => reset() }, iconEl('refresh'), 'Restart')), msg, stage));
    const reset = () => { def = RIVERS[key]; left = def.items.map((i) => i.id); side = 'L'; boat = []; crossings = 0; done = false; msg.innerHTML = def.intro; render(); };
    const bankItems = (sd) => (sd === 'L' ? left : def.items.map((i) => i.id).filter((x) => !left.includes(x))).filter((x) => !boat.includes(x));
    const tok = (id, onclick) => { const it = def.items.find((i) => i.id === id); return h('button', { class: 'river-tok', title: it.n, onclick, disabled: done }, h('span', null, it.e), h('small', null, it.n)); };
    const toggle = (id) => {
      if (boat.includes(id)) boat = boat.filter((x) => x !== id);
      else if (boat.length < def.cap) boat.push(id);
      else { ctx.toast(`The boat holds ${def.cap}.`, { icon: '⛵' }); return; }
      ctx.sfx('click'); render();
    };
    const sail = async () => {
      const why = def.canSail(boat); if (why) { ctx.sfx('error'); ctx.toast(why, { icon: '⛔' }); return; }
      if (side === 'L') left = left.filter((x) => !boat.includes(x)); else left = [...left, ...boat];
      side = side === 'L' ? 'R' : 'L'; boat = []; crossings++; ctx.sfx('whoosh');
      const bad = def.problem(left) || def.problem(def.items.map((i) => i.id).filter((x) => !left.includes(x)));
      render();
      if (bad) { done = true; ctx.sfx('lose'); msg.innerHTML = `<b>${bad}</b> Restart and try a different order.`; render(); return; }
      if (!left.length) {
        done = true; render();
        const sol = riverSolve(def);
        const ch = await ctx.finish({ result: 'complete', score: crossings, lowerIsBetter: true, detail: { puzzle: 'river', variant: key, crossings, optimal: sol.length, levelId: key === 'farmer' ? 1 : 2, levelCount: 2 },
          title: crossings === sol.length ? 'Optimal crossing!' : 'Everyone made it!', emoji: '⛵', message: `Everyone crossed safely in <b>${crossings}</b> crossings (best possible: ${sol.length}).`,
          stats: [{ label: 'Crossings', value: crossings }, { label: 'Optimal', value: sol.length }],
          explanation: `${def.lesson}<ol>${sol.map((p) => `<li>${p.label}</li>`).join('')}</ol>` });
        if (ch === 'again') reset();
      }
    };
    const render = () => {
      clear(stage); crossPill.set(crossings);
      const bank = (sd) => h('div', { class: `river-bank ${sd === side ? 'active' : ''}` }, h('div', { class: 'bank-label' }, sd === 'L' ? 'Start bank' : 'Far bank'),
        h('div', { class: 'bank-items' }, ...bankItems(sd).map((id) => tok(id, sd === side ? () => toggle(id) : () => ctx.toast('The boat is on the other side.', { icon: '⛵' })))));
      const boatEl = h('div', { class: `river-boat side-${side}` }, h('div', { class: 'boat-items' }, ...(boat.length ? boat.map((id) => tok(id, () => toggle(id))) : [h('span', { class: 'muted' }, 'Tap to load')])), h('div', { class: 'boat-hull' }, '⛵'),
        h('button', { class: 'btn btn-primary btn-sm', disabled: done, onclick: sail }, side === 'L' ? 'Cross →' : '← Cross'));
      stage.append(bank('L'), h('div', { class: 'river-water' }, boatEl), bank('R'));
    };
    reset();
  }

  if (ctx.daily) jugs(); else menu();
  return { destroy() { cleanup(); } };
}
