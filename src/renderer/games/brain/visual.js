/** Visual Patterns — generated 3×3 matrix-reasoning puzzles (like Raven's matrices) with rule explanations. */
import { h } from '../../core/dom.js';
import { RNG } from '../../core/rng.js';
import { runQuiz } from '../../core/quiz.js';

const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'hexagon', 'star'];
const COLORS = [['#8b5cf6', 'violet'], ['#06b6d4', 'cyan'], ['#f59e0b', 'amber'], ['#ef4444', 'red'], ['#22c55e', 'green']];
const FILLS = ['solid', 'outline', 'half'];
const ROTS = [0, 45, 90, 135];
const ATTRS = {
  shape: { values: SHAPES, label: 'shape', name: (v) => v },
  count: { values: [1, 2, 3], label: 'number of shapes', name: (v) => String(v) },
  color: { values: COLORS.map((c) => c[0]), label: 'colour', name: (v) => COLORS.find((c) => c[0] === v)[1] },
  fill: { values: FILLS, label: 'fill style', name: (v) => v },
  rot: { values: ROTS, label: 'rotation', name: (v) => `${v}°` },
};

function poly(n, r, start = -Math.PI / 2) {
  return Array.from({ length: n }, (_, i) => { const a = start + (i * 2 * Math.PI) / n; return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`; }).join(' ');
}
function starPts(r) {
  return Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; return `${(Math.cos(a) * rr).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`; }).join(' ');
}
function shapeMarkup(shape, r) {
  switch (shape) {
    case 'circle': return `<circle r="${r}"/>`;
    case 'square': return `<rect x="${-r * 0.85}" y="${-r * 0.85}" width="${r * 1.7}" height="${r * 1.7}" rx="2"/>`;
    case 'triangle': return `<polygon points="${poly(3, r * 1.1, -Math.PI / 2)}"/>`;
    case 'diamond': return `<polygon points="${poly(4, r * 1.1, -Math.PI / 2)}"/>`;
    case 'hexagon': return `<polygon points="${poly(6, r)}"/>`;
    default: return `<polygon points="${starPts(r * 1.15)}"/>`;
  }
}
let uid = 0;
export function cellSVG(cell, size = 90) {
  const id = `hp${uid++}`;
  const r = cell.count === 1 ? 22 : cell.count === 2 ? 16 : 13;
  const pos = cell.count === 1 ? [[50, 50]] : cell.count === 2 ? [[30, 50], [70, 50]] : [[50, 28], [28, 68], [72, 68]];
  const fill = cell.fill === 'solid' ? cell.color : cell.fill === 'half' ? `url(#${id})` : 'none';
  const shapes = pos.map(([x, y]) => `<g transform="translate(${x} ${y}) rotate(${cell.rot})" fill="${fill}" stroke="${cell.color}" stroke-width="3" stroke-linejoin="round">${shapeMarkup(cell.shape, r)}</g>`).join('');
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="6" fill="${cell.color}"/></pattern></defs>${shapes}</svg>`;
}

const same = (a, b) => Object.keys(ATTRS).every((k) => a[k] === b[k]);

/** Build a puzzle: {grid: cell[3][3], rules: [{attr, type}], answer cell} */
export function makePuzzle(rng, level = 2) {
  const varyCount = level === 1 ? 1 : level === 2 ? 2 : 3;
  const symmetric = (c) => c.shape === 'circle'; // rotation invisible
  for (let attempt = 0; attempt < 50; attempt++) {
    const keys = rng.shuffle(Object.keys(ATTRS));
    const varying = keys.slice(0, varyCount);
    const base = { shape: rng.pick(SHAPES), count: rng.pick([1, 2, 3]), color: rng.pick(ATTRS.color.values), fill: rng.pick(FILLS), rot: 0 };
    const grid = [[{}, {}, {}], [{}, {}, {}], [{}, {}, {}]].map((row) => row.map(() => ({ ...base })));
    const rules = [];
    for (const k of varying) {
      const vals = ATTRS[k].values;
      let type;
      if (k === 'count' || k === 'rot') type = level >= 3 && rng.chance(0.4) ? 'distribution' : 'progression';
      else type = rng.chance(level === 1 ? 0.3 : 0.6) ? 'distribution' : 'row';
      if (type === 'progression') {
        if (k === 'count') for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) grid[r][c].count = c + 1;
        else { const step = rng.pick([45, 90]) / 45; for (let r = 0; r < 3; r++) { const s0 = rng.int(0, 3); for (let c = 0; c < 3; c++) grid[r][c].rot = ROTS[(s0 + c * step) % 4]; } rules.push({ k, type, step: step * 45 }); continue; }
      } else if (type === 'distribution') {
        const three = rng.sample(vals, 3), shift = rng.pick([1, 2]);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) grid[r][c][k] = three[(c + r * shift) % 3];
      } else { // constant within each row, different per row
        const three = rng.sample(vals, 3);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) grid[r][c][k] = three[r];
      }
      rules.push({ k, type });
    }
    if (varying.includes('rot') && grid.flat().some(symmetric)) continue;
    const answer = grid[2][2];
    // distractors: change exactly one attribute (prefer the varying ones) to a plausible wrong value
    const opts = [answer];
    const tryKeys = rng.shuffle([...varying, ...varying, ...keys]);
    for (const k of tryKeys) {
      if (opts.length >= 4) break;
      if (k === 'rot' && symmetric(answer)) continue;
      const alt = { ...answer, [k]: rng.pick(ATTRS[k].values.filter((v) => v !== answer[k])) };
      if (!opts.some((o) => same(o, alt))) opts.push(alt);
    }
    if (opts.length < 4) continue;
    return { grid, rules, answer, options: rng.shuffle(opts) };
  }
  return makePuzzle(rng, 1);
}

function explain(p) {
  const lines = p.rules.map(({ k, type, step }) => {
    const a = ATTRS[k];
    if (type === 'progression' && k === 'count') return `The <b>${a.label}</b> increases by one across each row (1 → 2 → 3).`;
    if (type === 'progression') return `The <b>${a.label}</b> turns by ${step}° from each cell to the next.`;
    if (type === 'distribution') return `Each row contains each of three <b>${a.label}s</b> exactly once (${[...new Set(p.grid[0].map((c) => a.name(c[k])))].join(', ')}).`;
    return `The <b>${a.label}</b> stays the same along each row but changes between rows.`;
  });
  const keep = Object.keys(ATTRS).filter((k) => !p.rules.some((r) => r.k === k) && !(k === 'rot' && p.answer.shape === 'circle'));
  if (keep.length) lines.push(`Everything else (${keep.map((k) => ATTRS[k].label).join(', ')}) never changes.`);
  return `<ul class="explain-list">${lines.map((l) => `<li>${l}</li>`).join('')}</ul>Applying every rule to the bottom-right cell gives the answer shown.`;
}

export function mount(root, ctx) {
  const rng = new RNG(ctx.daily ? ctx.daily.seed : undefined);
  const quiz = runQuiz(root, ctx, {
    total: 8,
    levels: [{ id: 1, name: 'Easy' }, { id: 2, name: 'Medium' }, { id: 3, name: 'Hard' }],
    adaptive: true,
    intro: 'Find the tile that completes the grid. Look along the <b>rows</b>: shape, number, colour, fill and rotation each follow a rule.',
    next(state) {
      const p = makePuzzle(rng, state.level);
      const grid = h('div', { class: 'vis-grid' });
      p.grid.flat().forEach((c, i) => grid.appendChild(h('div', { class: `vis-cell ${i === 8 ? 'missing' : ''}`, html: i === 8 ? '<span>?</span>' : cellSVG(c, 84) })));
      return {
        title: `Visual pattern · ${['Easy', 'Medium', 'Hard'][state.level - 1]}`,
        prompt: grid,
        choices: p.options.map((o) => h('div', { class: 'vis-opt', html: cellSVG(o, 74) })),
        answer: p.options.indexOf(p.answer),
        choiceClass: 'vis-choices',
        difficulty: state.level,
        explanation: explain(p),
      };
    },
  });
  return quiz;
}
