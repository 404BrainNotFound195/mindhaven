/** Star Defender — arena space shooter with waves, power-ups and boss fights. */
import { createArcade, clamp, rand, dist2, starfield, hud } from '../../core/arcade.js';

const LEVELS = [{ id: 1, name: 'Easy', hp: 5, mult: 0.75 }, { id: 2, name: 'Normal', hp: 4, mult: 1 }, { id: 3, name: 'Hard', hp: 3, mult: 1.3 }];
const PU = { spread: { color: '#f59e0b', label: 'S' }, rapid: { color: '#22d3ee', label: 'R' }, shield: { color: '#a78bfa', label: '◈' }, heal: { color: '#22c55e', label: '+' } };

export function mount(root, ctx) {
  const arc = createArcade(root, ctx, {
    w: 960, h: 600, title: 'Star Defender', tagline: 'Hold the line against endless alien waves. Every fifth wave brings a boss.',
    levels: LEVELS,
    controls: '<b>Move:</b> WASD / Arrow keys, or hold the mouse button<br><b>Fire:</b> automatic<br><b>Bomb:</b> Space (clears bullets, 1 per wave)<br><b>Pause:</b> P / Esc',
  });
  const stars = starfield(120, 960, 600);
  let P, bullets, ebullets, enemies, pickups, wave, waveTimer, spawnQueue, L, boss, kills, combo, comboT, bombs;

  function reset(level) {
    L = LEVELS[level - 1];
    P = { x: 480, y: 520, hp: L.hp, maxHp: L.hp, fire: 0, spread: 0, rapid: 0, shield: 0, inv: 0 };
    bullets = []; ebullets = []; enemies = []; pickups = []; wave = 0; waveTimer = 1.2; spawnQueue = []; boss = null; kills = 0; combo = 1; comboT = 0; bombs = 1;
  }
  function nextWave() {
    wave++; bombs = 1;
    arc.float(480, 260, wave % 5 === 0 ? `⚠ BOSS WAVE ${wave}` : `WAVE ${wave}`, wave % 5 === 0 ? '#f87171' : '#c4b5fd');
    if (wave % 5 === 0) {
      boss = { x: 480, y: -80, ty: 120, hp: 60 + wave * 18, max: 60 + wave * 18, t: 0, r: 56, phase: 0 };
      return;
    }
    const n = 6 + wave * 2;
    for (let i = 0; i < n; i++) {
      const roll = Math.random();
      const type = wave > 2 && roll < 0.2 ? 'shooter' : wave > 3 && roll < 0.35 ? 'diver' : wave > 6 && roll < 0.45 ? 'tank' : 'drone';
      spawnQueue.push({ t: i * Math.max(0.25, 0.8 - wave * 0.04), type });
    }
  }
  function spawn(type) {
    const x = rand(60, 900);
    const base = { x, y: -30, t: Math.random() * 6, type, fire: rand(1, 3) };
    const s = L.mult;
    if (type === 'drone') Object.assign(base, { hp: 2, r: 16, vy: 70 * s, score: 50, color: '#f472b6' });
    if (type === 'shooter') Object.assign(base, { hp: 4, r: 18, vy: 60 * s, stopY: rand(80, 240), score: 120, color: '#fb923c' });
    if (type === 'diver') Object.assign(base, { hp: 2, r: 14, vy: 90 * s, score: 90, color: '#facc15' });
    if (type === 'tank') Object.assign(base, { hp: 12, r: 26, vy: 35 * s, score: 300, color: '#34d399' });
    enemies.push(base);
  }
  function shootAt(x, y, speed, spreadAngle = 0) {
    const a = Math.atan2(P.y - y, P.x - x) + spreadAngle;
    ebullets.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed });
  }
  function hurtPlayer() {
    if (P.inv > 0) return;
    if (P.shield > 0) { P.shield = 0; P.inv = 1; arc.sfx('flip'); arc.burst(P.x, P.y, '#a78bfa', 20); return; }
    P.hp--; P.inv = 1.4; combo = 1; arc.shake(12); arc.sfx('capture'); arc.burst(P.x, P.y, '#60a5fa', 24);
    if (P.hp <= 0) { arc.burst(P.x, P.y, '#fff', 60, 380, 1.2, 4); arc.sfx('boom'); arc.over({ title: 'Ship destroyed', detail: { wave, kills }, stats: [{ label: 'Wave', value: wave }, { label: 'Kills', value: kills }] }); }
  }
  function killEnemy(e) {
    kills++; combo = Math.min(8, combo + 0.25); comboT = 2;
    arc.addScore(Math.round(e.score * Math.floor(combo)));
    arc.burst(e.x, e.y, e.color, 18, 240); arc.sfx('pop');
    if (Math.random() < 0.09) pickups.push({ x: e.x, y: e.y, kind: ['spread', 'rapid', 'shield', 'heal'][Math.floor(Math.random() * 4)] });
  }

  function update(dt) {
    // player
    let dx = 0, dy = 0;
    if (arc.key('a', 'ArrowLeft')) dx -= 1; if (arc.key('d', 'ArrowRight')) dx += 1;
    if (arc.key('w', 'ArrowUp')) dy -= 1; if (arc.key('s', 'ArrowDown')) dy += 1;
    if (arc.pointer.down) { const ax = arc.pointer.x - P.x, ay = arc.pointer.y - 40 - P.y, d = Math.hypot(ax, ay); if (d > 4) { dx = ax / d * Math.min(1, d / 40); dy = ay / d * Math.min(1, d / 40); } }
    const len = Math.hypot(dx, dy) || 1;
    P.x = clamp(P.x + (dx / Math.max(1, len)) * 380 * dt, 24, 936); P.y = clamp(P.y + (dy / Math.max(1, len)) * 380 * dt, 60, 576);
    P.inv = Math.max(0, P.inv - dt); P.spread = Math.max(0, P.spread - dt); P.rapid = Math.max(0, P.rapid - dt); P.shield = Math.max(0, P.shield - dt);
    comboT -= dt; if (comboT <= 0) combo = Math.max(1, combo - dt);
    P.fire -= dt;
    if (P.fire <= 0) {
      P.fire = P.rapid > 0 ? 0.07 : 0.14;
      const angles = P.spread > 0 ? [-0.22, -0.1, 0, 0.1, 0.22] : [0];
      for (const a of angles) bullets.push({ x: P.x, y: P.y - 18, vx: Math.sin(a) * 760, vy: -Math.cos(a) * 760 });
    }
    if (arc.hit(' ') && bombs > 0) {
      bombs--; ebullets.forEach((b) => arc.burst(b.x, b.y, '#f87171', 3, 80, 0.3)); ebullets = [];
      enemies.forEach((e) => { e.hp -= 3; }); if (boss) boss.hp -= 25;
      arc.shake(14); arc.sfx('boom');
    }
    // waves
    if (!boss && !enemies.length && !spawnQueue.length) { waveTimer -= dt; if (waveTimer <= 0) { waveTimer = 1.6; nextWave(); } }
    for (const s of spawnQueue) s.t -= dt;
    while (spawnQueue.length && spawnQueue[0].t <= 0) spawn(spawnQueue.shift().type);
    // bullets
    for (const b of bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
    bullets = bullets.filter((b) => b.y > -20 && b.x > -20 && b.x < 980 && !b.dead);
    for (const b of ebullets) { b.x += b.vx * dt; b.y += b.vy * dt; if (dist2(b.x, b.y, P.x, P.y) < 13 * 13) { b.dead = true; hurtPlayer(); } }
    ebullets = ebullets.filter((b) => !b.dead && b.y < 620 && b.y > -20 && b.x > -20 && b.x < 980);
    // enemies
    for (const e of enemies) {
      e.t += dt;
      if (e.type === 'drone') { e.y += e.vy * dt; e.x += Math.sin(e.t * 2) * 90 * dt; }
      if (e.type === 'shooter') { if (e.y < e.stopY) e.y += e.vy * dt; else e.x += Math.sin(e.t) * 60 * dt; e.fire -= dt; if (e.fire <= 0) { e.fire = rand(1.4, 2.4) / L.mult; shootAt(e.x, e.y, 230 * L.mult); } }
      if (e.type === 'diver') { if (e.y < 160) e.y += e.vy * dt; else { e.vx ??= (P.x - e.x) * 0.9; e.y += 320 * L.mult * dt; e.x += e.vx * dt; } }
      if (e.type === 'tank') { e.y += e.vy * dt; e.fire -= dt; if (e.fire <= 0) { e.fire = 2.6 / L.mult; for (let k = -2; k <= 2; k++) shootAt(e.x, e.y, 180 * L.mult, k * 0.18); } }
      for (const b of bullets) if (!b.dead && dist2(b.x, b.y, e.x, e.y) < (e.r + 4) ** 2) { b.dead = true; e.hp--; arc.burst(b.x, b.y, '#fff', 3, 120, 0.2, 2); }
      if (dist2(e.x, e.y, P.x, P.y) < (e.r + 12) ** 2) { e.hp = 0; hurtPlayer(); }
      if (e.hp <= 0 && !e.dead) { e.dead = true; killEnemy(e); }
      if (e.y > 640) e.dead = true;
    }
    enemies = enemies.filter((e) => !e.dead);
    // boss
    if (boss) {
      boss.t += dt;
      if (boss.y < boss.ty) boss.y += 60 * dt;
      else {
        boss.x = 480 + Math.sin(boss.t * 0.7) * 300;
        boss.phase -= dt;
        if (boss.phase <= 0) {
          const pattern = Math.floor(boss.t / 4) % 3;
          if (pattern === 0) { for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2 + boss.t; ebullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 170 * L.mult, vy: Math.sin(a) * 170 * L.mult }); } boss.phase = 1.1 / L.mult; }
          else if (pattern === 1) { for (let k = -1; k <= 1; k++) shootAt(boss.x, boss.y + 30, 300 * L.mult, k * 0.12); boss.phase = 0.45 / L.mult; }
          else { const a = boss.t * 5; ebullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 200, vy: Math.abs(Math.sin(a)) * 200 + 60 }); boss.phase = 0.06 / L.mult; }
        }
      }
      for (const b of bullets) if (!b.dead && dist2(b.x, b.y, boss.x, boss.y) < boss.r ** 2) { b.dead = true; boss.hp--; if (Math.random() < 0.3) arc.burst(b.x, b.y, '#fca5a5', 3, 120, 0.2, 2); }
      if (dist2(boss.x, boss.y, P.x, P.y) < (boss.r + 12) ** 2) hurtPlayer();
      if (boss.hp <= 0) {
        arc.burst(boss.x, boss.y, '#f87171', 90, 420, 1.4, 5); arc.burst(boss.x, boss.y, '#fde68a', 60, 300, 1.2, 4); arc.shake(22); arc.sfx('boom');
        arc.addScore(2000 * wave / 5); kills++; arc.float(boss.x, boss.y, `+${2000 * wave / 5}`, '#fde68a');
        pickups.push({ x: boss.x - 30, y: boss.y, kind: 'heal' }, { x: boss.x + 30, y: boss.y, kind: Math.random() < 0.5 ? 'spread' : 'rapid' });
        boss = null; ebullets = [];
      }
    }
    // pickups
    for (const p of pickups) {
      p.y += 90 * dt;
      if (dist2(p.x, p.y, P.x, P.y) < 30 * 30) {
        p.dead = true; arc.sfx('correct');
        if (p.kind === 'heal') P.hp = Math.min(P.maxHp, P.hp + 1);
        else P[p.kind] = p.kind === 'shield' ? 12 : 10;
        arc.float(p.x, p.y - 10, { spread: 'SPREAD SHOT', rapid: 'RAPID FIRE', shield: 'SHIELD', heal: '+1 HULL' }[p.kind], PU[p.kind].color);
      }
    }
    pickups = pickups.filter((p) => !p.dead && p.y < 620);
    for (const s of stars) { s.y += s.z * 120 * dt; if (s.y > 600) { s.y = 0; s.x = Math.random() * 960; } }
  }

  function drawShip(g, x, y, inv) {
    if (inv > 0 && Math.floor(inv * 12) % 2) return;
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(96,165,250,.35)'; g.beginPath(); g.ellipse(0, 18, 6, 10 + Math.random() * 6, 0, 0, Math.PI * 2); g.fill();
    const grd = g.createLinearGradient(0, -20, 0, 16); grd.addColorStop(0, '#e0f2fe'); grd.addColorStop(1, '#3b82f6');
    g.fillStyle = grd; g.beginPath(); g.moveTo(0, -22); g.lineTo(16, 14); g.lineTo(5, 9); g.lineTo(0, 16); g.lineTo(-5, 9); g.lineTo(-16, 14); g.closePath(); g.fill();
    g.fillStyle = '#1e3a8a'; g.beginPath(); g.ellipse(0, -4, 3.5, 7, 0, 0, Math.PI * 2); g.fill();
    if (P.shield > 0) { g.strokeStyle = `rgba(167,139,250,${0.5 + Math.sin(arc.time * 8) * 0.25})`; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 28, 0, Math.PI * 2); g.stroke(); }
    g.restore();
  }
  function draw(g) {
    const bg = g.createLinearGradient(0, 0, 0, 600); bg.addColorStop(0, '#070a1a'); bg.addColorStop(1, '#151036');
    g.fillStyle = bg; g.fillRect(0, 0, 960, 600);
    for (const s of stars) { g.fillStyle = `rgba(255,255,255,${s.z})`; g.fillRect(s.x, s.y, s.z * 2.2, s.z * 2.2); }
    for (const p of pickups) {
      g.fillStyle = PU[p.kind].color; g.beginPath(); g.arc(p.x, p.y, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0b0e14'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText(PU[p.kind].label, p.x, p.y + 5);
    }
    for (const e of enemies) {
      g.save(); g.translate(e.x, e.y); g.fillStyle = e.color;
      if (e.type === 'drone') { g.beginPath(); g.moveTo(0, e.r); g.lineTo(e.r, -e.r * 0.4); g.lineTo(0, -e.r * 0.8); g.lineTo(-e.r, -e.r * 0.4); g.closePath(); g.fill(); }
      else if (e.type === 'diver') { g.rotate(Math.PI); g.beginPath(); g.moveTo(0, -e.r); g.lineTo(e.r * 0.7, e.r); g.lineTo(-e.r * 0.7, e.r); g.closePath(); g.fill(); }
      else if (e.type === 'tank') { g.beginPath(); g.roundRect(-e.r, -e.r * 0.7, e.r * 2, e.r * 1.4, 8); g.fill(); g.fillStyle = '#064e3b'; g.fillRect(-4, 0, 8, e.r); }
      else { g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; g.lineTo(Math.cos(a) * e.r, Math.sin(a) * e.r); } g.closePath(); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(0, 0, e.r * 0.3, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    if (boss) {
      g.save(); g.translate(boss.x, boss.y);
      const grd = g.createRadialGradient(0, -10, 10, 0, 0, boss.r); grd.addColorStop(0, '#fca5a5'); grd.addColorStop(1, '#991b1b');
      g.fillStyle = grd; g.beginPath(); g.ellipse(0, 0, boss.r * 1.3, boss.r * 0.75, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fde68a'; g.beginPath(); g.arc(0, 4, 12 + Math.sin(arc.time * 6) * 3, 0, Math.PI * 2); g.fill();
      g.restore();
      g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(280, 16, 400, 10);
      g.fillStyle = '#ef4444'; g.fillRect(280, 16, 400 * Math.max(0, boss.hp / boss.max), 10);
      hud(g, 'MOTHERSHIP', 480, 44, 'center', 12, '#fca5a5');
    }
    g.fillStyle = '#93c5fd'; for (const b of bullets) g.fillRect(b.x - 2, b.y - 8, 4, 14);
    g.fillStyle = '#fb7185'; for (const b of ebullets) { g.beginPath(); g.arc(b.x, b.y, 4.5, 0, Math.PI * 2); g.fill(); }
    if (arc.state !== 'menu') drawShip(g, P.x, P.y, P.inv);
    // HUD
    hud(g, `WAVE ${wave}`, 20, 30, 'left', 16);
    for (let i = 0; i < P.maxHp; i++) { g.fillStyle = i < P.hp ? '#60a5fa' : 'rgba(255,255,255,.15)'; g.fillRect(20 + i * 22, 42, 18, 8); }
    hud(g, `BOMB ${bombs ? '●' : '○'}`, 20, 72, 'left', 13, '#fca5a5');
    if (combo >= 2) hud(g, `x${Math.floor(combo)} COMBO`, 940, 30, 'right', 16, '#fde68a');
    const buffs = [P.spread > 0 && 'SPREAD', P.rapid > 0 && 'RAPID', P.shield > 0 && 'SHIELD'].filter(Boolean);
    if (buffs.length) hud(g, buffs.join(' · '), 940, 54, 'right', 13, '#a5f3fc');
  }

  arc.setGame({ reset, update, draw, idle: (dt) => { for (const s of stars) { s.y += s.z * 60 * dt; if (s.y > 600) s.y = 0; } } });
  return { destroy: arc.destroy };
}
