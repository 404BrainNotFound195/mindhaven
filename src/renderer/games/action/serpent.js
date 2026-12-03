/** Serpent — classic snake action with three modes, golden apples and rising speed. */
import { createArcade, hud } from '../../core/arcade.js';

const COLS = 32, ROWS = 20, C = 30;
const LEVELS = [{ id: 1, name: 'Wrap-around' }, { id: 2, name: 'Classic' }, { id: 3, name: 'Maze' }];

export function mount(root, ctx) {
  const arc = createArcade(root, ctx, {
    w: COLS * C, h: ROWS * C, title: 'Serpent', tagline: 'Eat, grow, survive. Golden apples are worth 5× — grab them before they vanish!',
    levels: LEVELS,
    controls: '<b>Steer:</b> Arrow keys or WASD<br><b>Mouse:</b> click on a side of the snake to turn<br><b>Pause:</b> P / Esc<br><br><b>Wrap-around:</b> pass through walls<br><b>Classic:</b> walls are deadly<br><b>Maze:</b> walls plus obstacles',
  });
  let snake, dir, queue, food, gold, walls, stepT, interval, mode, eaten, grow;

  function reset(level) {
    mode = level;
    snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
    dir = { x: 1, y: 0 }; queue = []; stepT = 0; interval = 0.12; eaten = 0; grow = 0; gold = null;
    walls = new Set();
    if (mode === 3) {
      for (let x = 6; x < 26; x++) { walls.add(`${x},5`); walls.add(`${x},14`); }
      for (let y = 8; y < 12; y++) { walls.add(`3,${y}`); walls.add(`28,${y}`); }
      for (const k of ['8,5', '9,5', '22,14', '23,14']) walls.delete(k);
    }
    food = freeCell();
  }
  const occupied = (x, y) => walls.has(`${x},${y}`) || snake.some((s) => s.x === x && s.y === y);
  function freeCell() { for (;;) { const x = Math.floor(Math.random() * COLS), y = Math.floor(Math.random() * ROWS); if (!occupied(x, y) && !(food && food.x === x && food.y === y)) return { x, y }; } }
  function turn(nx, ny) {
    const lastDir = queue.length ? queue[queue.length - 1] : dir;
    if (nx === -lastDir.x && ny === -lastDir.y) return;
    if (nx === lastDir.x && ny === lastDir.y) return;
    if (queue.length < 3) queue.push({ x: nx, y: ny });
  }
  function update(dt) {
    if (arc.hit('ArrowUp', 'w')) turn(0, -1); if (arc.hit('ArrowDown', 's')) turn(0, 1);
    if (arc.hit('ArrowLeft', 'a')) turn(-1, 0); if (arc.hit('ArrowRight', 'd')) turn(1, 0);
    if (arc.pointer.clicked) {
      const hx = (snake[0].x + 0.5) * C, hy = (snake[0].y + 0.5) * C, dx = arc.pointer.x - hx, dy = arc.pointer.y - hy;
      if (dir.x !== 0) turn(0, Math.sign(dy) || 1); else turn(Math.sign(dx) || 1, 0);
    }
    if (gold) { gold.t -= dt; if (gold.t <= 0) gold = null; }
    stepT += dt;
    while (stepT >= interval && arc.state === 'playing') { stepT -= interval; step(); }
  }
  function step() {
    if (queue.length) dir = queue.shift();
    let x = snake[0].x + dir.x, y = snake[0].y + dir.y;
    if (mode === 1) { x = (x + COLS) % COLS; y = (y + ROWS) % ROWS; }
    const outside = x < 0 || y < 0 || x >= COLS || y >= ROWS;
    const tail = snake[snake.length - 1];
    const hitsSelf = snake.some((s) => s.x === x && s.y === y && !(s === tail && !grow));
    if (outside || walls.has(`${x},${y}`) || hitsSelf) {
      arc.burst((snake[0].x + 0.5) * C, (snake[0].y + 0.5) * C, '#4ade80', 40, 300, 0.9, 4); arc.shake(12); arc.sfx('boom');
      return arc.over({ title: 'Ouch!', detail: { length: snake.length }, message: `Your serpent reached a length of <b>${snake.length}</b>.`, stats: [{ label: 'Length', value: snake.length }, { label: 'Apples', value: eaten }] });
    }
    snake.unshift({ x, y });
    if (grow > 0) grow--; else snake.pop();
    if (x === food.x && y === food.y) {
      eaten++; grow += 1; arc.addScore(10 + Math.floor(snake.length / 5)); arc.sfx('pop');
      arc.burst((x + 0.5) * C, (y + 0.5) * C, '#f87171', 12, 140, 0.4);
      food = freeCell(); interval = Math.max(0.055, interval * 0.975);
      if (!gold && Math.random() < 0.2) gold = { ...freeCell(), t: 6 };
    }
    if (gold && x === gold.x && y === gold.y) {
      grow += 3; arc.addScore(60); arc.sfx('correct'); arc.float((x + 0.5) * C, y * C, '+60', '#fde047');
      arc.burst((x + 0.5) * C, (y + 0.5) * C, '#fde047', 24, 200, 0.6); gold = null;
    }
  }
  function draw(g) {
    g.fillStyle = '#0c1a12'; g.fillRect(0, 0, COLS * C, ROWS * C);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if ((x + y) % 2) { g.fillStyle = '#0f2117'; g.fillRect(x * C, y * C, C, C); }
    if (mode === 2 || mode === 3) { g.strokeStyle = '#ef4444'; g.lineWidth = 4; g.strokeRect(2, 2, COLS * C - 4, ROWS * C - 4); }
    g.fillStyle = '#475569'; for (const k of walls) { const [x, y] = k.split(',').map(Number); g.beginPath(); g.roundRect(x * C + 1, y * C + 1, C - 2, C - 2, 5); g.fill(); }
    if (food) { g.fillStyle = '#ef4444'; g.beginPath(); g.arc((food.x + 0.5) * C, (food.y + 0.55) * C, C * 0.36, 0, Math.PI * 2); g.fill(); g.fillStyle = '#22c55e'; g.fillRect((food.x + 0.5) * C - 1, food.y * C + 3, 3, 7); }
    if (gold) { const s = 0.36 + Math.sin(arc.time * 10) * 0.05; g.fillStyle = '#facc15'; g.beginPath(); g.arc((gold.x + 0.5) * C, (gold.y + 0.5) * C, C * s, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(250,204,21,.25)'; g.beginPath(); g.arc((gold.x + 0.5) * C, (gold.y + 0.5) * C, C * 0.7, 0, Math.PI * 2 * (gold.t / 6)); g.lineTo((gold.x + 0.5) * C, (gold.y + 0.5) * C); g.fill(); }
    if (snake) snake.forEach((s, i) => {
      const t = i / snake.length;
      g.fillStyle = `hsl(${140 - t * 40}, 75%, ${55 - t * 20}%)`;
      g.beginPath(); g.roundRect(s.x * C + 2, s.y * C + 2, C - 4, C - 4, i === 0 ? 10 : 7); g.fill();
      if (i === 0) {
        g.fillStyle = '#052e16';
        const ex = dir.y !== 0 ? 6 : 0, ey = dir.x !== 0 ? 6 : 0;
        g.beginPath(); g.arc((s.x + 0.5) * C + dir.x * 5 + ex, (s.y + 0.5) * C + dir.y * 5 + ey, 3, 0, Math.PI * 2); g.arc((s.x + 0.5) * C + dir.x * 5 - ex, (s.y + 0.5) * C + dir.y * 5 - ey, 3, 0, Math.PI * 2); g.fill();
      }
    });
    hud(g, `Length ${snake?.length || 0}`, 14, 26, 'left', 16, 'rgba(255,255,255,.8)');
  }
  arc.setGame({ reset, update, draw });
  return { destroy: arc.destroy };
}
