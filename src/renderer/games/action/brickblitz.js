/** Brick Blitz — brick breaker with handcrafted levels, power-ups and multi-ball. */
import { createArcade, clamp, hud } from '../../core/arcade.js';

const LEVELS = [{ id: 1, name: 'Easy', speed: 360, lives: 5 }, { id: 2, name: 'Normal', speed: 430, lives: 3 }, { id: 3, name: 'Hard', speed: 520, lives: 3 }];
// Level layouts: digits = brick HP (1-3), 9 = unbreakable, '.' = empty
const MAPS = [
  ['............', '.1111111111.', '.1222222221.', '.1233333321.', '.1222222221.', '.1111111111.'],
  ['1.1.1.1.1.1.', '.2.2.2.2.2.2', '3.3.3.3.3.3.', '.2.2.2.2.2.2', '1.1.1.1.1.1.'],
  ['....3333....', '...322223...', '..32111123..', '.3211..1123.', '..32111123..', '...322223...', '....3333....'],
  ['999.....999.', '111222333111', '.9.......9..', '222333111222', '.....99.....', '333111222333'],
  ['123321123321', '2..........2', '3.33333333.3', '3.3......3.3', '3.33333333.3', '2..........2', '123321123321'],
  ['333333333333', '9.9.9.9.9.9.', '222222222222', '.9.9.9.9.9.9', '111111111111', '222222222222'],
];
const COLORS = { 1: '#38bdf8', 2: '#a78bfa', 3: '#f472b6', 9: '#64748b' };
const PU = { wide: '#22c55e', multi: '#facc15', slow: '#38bdf8', life: '#f87171' };

export function mount(root, ctx) {
  const arc = createArcade(root, ctx, {
    w: 960, h: 600, title: 'Brick Blitz', tagline: 'Smash every brick across six levels. Catch power-ups for wide paddles, multi-ball and more.',
    levels: LEVELS,
    controls: '<b>Move paddle:</b> mouse, or ← → / A D<br><b>Launch ball:</b> click or Space<br><b>Pause:</b> P / Esc',
  });
  let L, paddle, balls, bricks, drops, lives, stage, stuck, wideT, slowT;

  function buildStage() {
    const map = MAPS[stage % MAPS.length];
    bricks = [];
    const bw = 74, bh = 26, ox = (960 - 12 * bw) / 2;
    map.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const hp = Number(ch);
      bricks.push({ x: ox + c * bw + 2, y: 70 + r * bh + 2, w: bw - 4, h: bh - 4, hp: hp === 9 ? Infinity : hp + Math.floor(stage / MAPS.length), max: hp, solid: hp === 9 });
    }));
    balls = [{ x: paddle.x, y: 540, vx: 0, vy: 0 }]; stuck = true; drops = [];
  }
  function reset(level) {
    L = LEVELS[level - 1];
    paddle = { x: 480, w: 120 }; lives = L.lives; stage = 0; wideT = 0; slowT = 0;
    buildStage();
  }
  function launch() { if (!stuck) return; stuck = false; const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.6; balls[0].vx = Math.cos(a) * L.speed; balls[0].vy = Math.sin(a) * L.speed; arc.sfx('flip'); }
  function update(dt) {
    if (arc.pointer.active) paddle.x = arc.pointer.x;
    if (arc.key('ArrowLeft', 'a')) paddle.x -= 700 * dt; if (arc.key('ArrowRight', 'd')) paddle.x += 700 * dt;
    wideT = Math.max(0, wideT - dt); slowT = Math.max(0, slowT - dt);
    paddle.w = wideT > 0 ? 190 : 120;
    paddle.x = clamp(paddle.x, paddle.w / 2, 960 - paddle.w / 2);
    if (arc.hit(' ') || arc.pointer.clicked) launch();
    if (stuck) { balls[0].x = paddle.x; balls[0].y = 540; }
    const speedMul = slowT > 0 ? 0.65 : 1;
    for (const b of balls) {
      if (stuck) break;
      const steps = 3;
      for (let s = 0; s < steps; s++) {
        b.x += (b.vx * speedMul * dt) / steps; b.y += (b.vy * speedMul * dt) / steps;
        if (b.x < 9) { b.x = 9; b.vx = Math.abs(b.vx); } if (b.x > 951) { b.x = 951; b.vx = -Math.abs(b.vx); }
        if (b.y < 9) { b.y = 9; b.vy = Math.abs(b.vy); }
        // paddle
        if (b.vy > 0 && b.y > 548 && b.y < 566 && Math.abs(b.x - paddle.x) < paddle.w / 2 + 9) {
          const rel = (b.x - paddle.x) / (paddle.w / 2);
          const sp = Math.hypot(b.vx, b.vy) * 1.01;
          const a = -Math.PI / 2 + rel * 1.05;
          b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.y = 547; arc.sfx('click');
        }
        for (const br of bricks) {
          if (br.dead) continue;
          if (b.x + 9 > br.x && b.x - 9 < br.x + br.w && b.y + 9 > br.y && b.y - 9 < br.y + br.h) {
            const overlapX = Math.min(b.x + 9 - br.x, br.x + br.w - (b.x - 9));
            const overlapY = Math.min(b.y + 9 - br.y, br.y + br.h - (b.y - 9));
            if (overlapX < overlapY) b.vx = -b.vx; else b.vy = -b.vy;
            if (overlapX < overlapY) b.x += b.vx > 0 ? overlapX : -overlapX; else b.y += b.vy > 0 ? overlapY : -overlapY;
            if (!br.solid) {
              br.hp--; arc.addScore(10);
              if (br.hp <= 0) {
                br.dead = true; arc.addScore(40); arc.sfx('pop'); arc.burst(br.x + br.w / 2, br.y + br.h / 2, COLORS[br.max] || '#fff', 14, 200, 0.5);
                if (Math.random() < 0.14) drops.push({ x: br.x + br.w / 2, y: br.y, kind: ['wide', 'multi', 'slow', 'life'][Math.floor(Math.random() * (Math.random() < 0.15 ? 4 : 3))] });
              } else arc.sfx('tick');
            } else arc.sfx('tick');
            break;
          }
        }
      }
      if (b.y > 620) b.dead = true;
    }
    balls = balls.filter((b) => !b.dead);
    if (!balls.length) {
      lives--; arc.shake(10); arc.sfx('wrong');
      if (lives <= 0) return arc.over({ title: 'Out of balls', detail: { stage: stage + 1 }, message: `You reached level <b>${stage + 1}</b>.`, stats: [{ label: 'Level', value: stage + 1 }] });
      balls = [{ x: paddle.x, y: 540, vx: 0, vy: 0 }]; stuck = true;
    }
    for (const d of drops) {
      d.y += 160 * dt;
      if (d.y > 545 && d.y < 570 && Math.abs(d.x - paddle.x) < paddle.w / 2 + 12) {
        d.dead = true; arc.sfx('correct');
        if (d.kind === 'wide') wideT = 14;
        if (d.kind === 'slow') slowT = 10;
        if (d.kind === 'life') lives++;
        if (d.kind === 'multi') { const extra = []; for (const b of balls.slice(0, 3)) for (const s of [-0.4, 0.4]) { const sp = Math.hypot(b.vx, b.vy) || L.speed; const a = Math.atan2(b.vy || -1, b.vx) + s; extra.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }); } if (stuck) launch(); balls.push(...extra); }
        arc.float(d.x, 520, { wide: 'WIDE PADDLE', multi: 'MULTI-BALL', slow: 'SLOW BALL', life: '+1 LIFE' }[d.kind], PU[d.kind]);
      }
    }
    drops = drops.filter((d) => !d.dead && d.y < 620);
    if (bricks.every((b) => b.dead || b.solid)) {
      stage++; arc.addScore(500); arc.sfx('win'); arc.float(480, 300, `LEVEL ${stage + 1}`, '#c4b5fd');
      buildStage();
    }
  }
  function draw(g) {
    const bg = g.createLinearGradient(0, 0, 960, 600); bg.addColorStop(0, '#0f172a'); bg.addColorStop(1, '#1e1b4b');
    g.fillStyle = bg; g.fillRect(0, 0, 960, 600);
    g.strokeStyle = 'rgba(255,255,255,.04)'; for (let x = 0; x < 960; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 600); g.stroke(); }
    for (const br of bricks || []) {
      if (br.dead) continue;
      const col = br.solid ? COLORS[9] : COLORS[Math.min(3, Math.max(1, Math.ceil(br.hp)))] || COLORS[3];
      g.fillStyle = col; g.beginPath(); g.roundRect(br.x, br.y, br.w, br.h, 5); g.fill();
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(br.x + 4, br.y + 3, br.w - 8, 4);
      if (br.solid) { g.strokeStyle = 'rgba(0,0,0,.3)'; g.strokeRect(br.x + 3, br.y + 3, br.w - 6, br.h - 6); }
    }
    for (const d of drops || []) { g.fillStyle = PU[d.kind]; g.beginPath(); g.roundRect(d.x - 18, d.y - 9, 36, 18, 9); g.fill(); g.fillStyle = '#0b0e14'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText({ wide: 'W', multi: 'M', slow: 'S', life: '♥' }[d.kind], d.x, d.y + 4); }
    if (paddle) {
      const pg = g.createLinearGradient(0, 552, 0, 568); pg.addColorStop(0, '#e0e7ff'); pg.addColorStop(1, '#818cf8');
      g.fillStyle = pg; g.beginPath(); g.roundRect(paddle.x - paddle.w / 2, 552, paddle.w, 14, 7); g.fill();
    }
    for (const b of balls || []) { g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x, b.y, 9, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,.15)'; g.beginPath(); g.arc(b.x - b.vx * 0.02, b.y - b.vy * 0.02, 9, 0, Math.PI * 2); g.fill(); }
    hud(g, `Level ${(stage || 0) + 1}`, 16, 30, 'left', 16);
    hud(g, '♥'.repeat(Math.max(0, lives || 0)), 944, 30, 'right', 18, '#f87171');
    if (stuck && arc.state === 'playing') hud(g, 'Click or press Space to launch', 480, 500, 'center', 16, 'rgba(255,255,255,.7)');
  }
  arc.setGame({ reset, update, draw });
  return { destroy: arc.destroy };
}
