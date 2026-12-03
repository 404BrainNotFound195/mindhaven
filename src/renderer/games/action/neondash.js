/** Neon Dash — endless runner: jump, double-jump and slide through a synthwave city. */
import { createArcade, rand, rectsOverlap, hud } from '../../core/arcade.js';

const LEVELS = [{ id: 1, name: 'Chill', speed: 320, accel: 6 }, { id: 2, name: 'Normal', speed: 380, accel: 9 }, { id: 3, name: 'Insane', speed: 460, accel: 13 }];
const GROUND = 480;

export function mount(root, ctx) {
  const arc = createArcade(root, ctx, {
    w: 960, h: 600, title: 'Neon Dash', tagline: 'Run as far as you can. Jump the barriers, slide under the lasers, grab the orbs.',
    levels: LEVELS,
    controls: '<b>Jump / double jump:</b> Space, W, ↑ or click<br><b>Slide:</b> S or ↓ (hold)<br><b>Pause:</b> P / Esc',
  });
  let p, obs, orbs, speed, spawnT, dist, L, city, orbCount;
  city = Array.from({ length: 3 }, (_, layer) => Array.from({ length: 14 }, (_, i) => ({ x: i * 90 + rand(-20, 20), w: rand(50, 90), h: rand(80, 240) * (1 - layer * 0.25) })));

  function reset(level) {
    L = LEVELS[level - 1];
    p = { x: 160, y: GROUND, vy: 0, jumps: 0, slide: false, t: 0 };
    obs = []; orbs = []; speed = L.speed; spawnT = 1.2; dist = 0; orbCount = 0;
  }
  function spawn() {
    const r = Math.random();
    if (r < 0.4) obs.push({ kind: 'block', x: 1000, y: GROUND - 50, w: 36, h: 50 });
    else if (r < 0.6) obs.push({ kind: 'block', x: 1000, y: GROUND - 90, w: 36, h: 90 });
    else if (r < 0.8) obs.push({ kind: 'laser', x: 1000, y: GROUND - 120, w: 70, h: 62 });
    else { obs.push({ kind: 'block', x: 1000, y: GROUND - 46, w: 32, h: 46 }, { kind: 'block', x: 1000 + 190 + speed * 0.12, y: GROUND - 46, w: 32, h: 46 }); }
    if (Math.random() < 0.6) { const y = GROUND - rand(120, 220); for (let k = 0; k < 5; k++) orbs.push({ x: 1100 + k * 42, y: y + Math.sin(k) * 10 }); }
  }
  function update(dt) {
    speed += L.accel * dt; dist += speed * dt / 40; arc.setScore(dist + orbCount * 25);
    const jump = arc.hit(' ', 'w', 'ArrowUp') || arc.pointer.clicked;
    p.slide = arc.key('s', 'ArrowDown') && p.y >= GROUND;
    if (jump && p.jumps < 2) { p.vy = p.jumps ? -620 : -760; p.jumps++; arc.sfx(p.jumps === 2 ? 'flip' : 'pop'); arc.burst(p.x, p.y, '#22d3ee', 8, 120, 0.35); }
    if (arc.key('s', 'ArrowDown') && p.y < GROUND) p.vy += 2600 * dt; // fast fall
    p.vy += 2100 * dt; p.y += p.vy * dt;
    if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.jumps = 0; }
    p.t += dt * speed / 60;
    spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = rand(0.9, 1.6) * (380 / speed) + 0.25; }
    const hb = p.slide ? { x: p.x - 22, y: p.y - 26, w: 44, h: 26 } : { x: p.x - 14, y: p.y - 58, w: 28, h: 58 };
    for (const o of obs) {
      o.x -= speed * dt;
      if (!o.hit && rectsOverlap(hb, { x: o.x + 4, y: o.y + 4, w: o.w - 8, h: o.h - 8 })) {
        o.hit = true; arc.burst(p.x, p.y - 30, '#f472b6', 40, 340, 0.9, 4); arc.shake(16); arc.sfx('boom');
        arc.over({ title: 'Crashed!', detail: { distance: Math.floor(dist) }, message: `You ran <b>${Math.floor(dist)} m</b> and collected <b>${orbCount}</b> orbs.`, stats: [{ label: 'Distance', value: `${Math.floor(dist)} m` }, { label: 'Orbs', value: orbCount }] });
      }
    }
    obs = obs.filter((o) => o.x > -120);
    for (const o of orbs) {
      o.x -= speed * dt;
      if (!o.got && Math.abs(o.x - p.x) < 26 && Math.abs(o.y - (p.y - 30)) < 40) { o.got = true; orbCount++; arc.sfx('reveal'); arc.burst(o.x, o.y, '#fde047', 6, 100, 0.3); }
    }
    orbs = orbs.filter((o) => o.x > -20 && !o.got);
    city.forEach((layer, li) => layer.forEach((b) => { b.x -= speed * dt * (0.1 + li * 0.15); if (b.x < -100) b.x += 14 * 90; }));
  }
  function draw(g) {
    const sky = g.createLinearGradient(0, 0, 0, GROUND); sky.addColorStop(0, '#12002b'); sky.addColorStop(0.6, '#4c0d5e'); sky.addColorStop(1, '#f9318a');
    g.fillStyle = sky; g.fillRect(0, 0, 960, 600);
    g.fillStyle = '#fde68a'; g.globalAlpha = 0.9; g.beginPath(); g.arc(700, 300, 120, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    for (let i = 0; i < 8; i++) { g.fillStyle = '#4c0d5e'; g.fillRect(560, 250 + i * 22, 300, 4 + i); }
    const colors = ['#2a0845', '#1d0636', '#120324'];
    city.forEach((layer, li) => { g.fillStyle = colors[li]; layer.forEach((b) => g.fillRect(b.x, GROUND - b.h - li * 10, b.w, b.h + 200)); });
    // grid floor
    g.fillStyle = '#0b0016'; g.fillRect(0, GROUND, 960, 120);
    g.strokeStyle = 'rgba(236,72,153,.7)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, GROUND); g.lineTo(960, GROUND); g.stroke();
    g.strokeStyle = 'rgba(236,72,153,.3)'; g.lineWidth = 1;
    const off = (arc.time * speed) % 60;
    for (let x = -off; x < 960; x += 60) { g.beginPath(); g.moveTo(x, GROUND); g.lineTo(480 + (x - 480) * 3, 600); g.stroke(); }
    for (let k = 1; k < 5; k++) { const y = GROUND + k * k * 7; g.beginPath(); g.moveTo(0, y); g.lineTo(960, y); g.stroke(); }
    for (const o of orbs) { g.fillStyle = '#fde047'; g.beginPath(); g.arc(o.x, o.y, 8, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(253,224,71,.25)'; g.beginPath(); g.arc(o.x, o.y, 14, 0, Math.PI * 2); g.fill(); }
    for (const o of obs) {
      if (o.kind === 'laser') {
        g.fillStyle = '#334155'; g.fillRect(o.x, o.y - 6, 10, o.h + 6); g.fillRect(o.x + o.w - 10, o.y - 6, 10, o.h + 6);
        g.fillStyle = `rgba(239,68,68,${0.6 + Math.sin(arc.time * 30) * 0.3})`; g.fillRect(o.x, o.y + o.h - 14, o.w, 8); g.fillRect(o.x, o.y + 10, o.w, 6);
        g.fillStyle = 'rgba(239,68,68,.25)'; g.fillRect(o.x, o.y, o.w, o.h);
      } else {
        g.fillStyle = '#22d3ee'; g.fillRect(o.x, o.y, o.w, o.h); g.fillStyle = '#0e7490'; g.fillRect(o.x + 5, o.y + 5, o.w - 10, o.h - 10);
      }
    }
    // runner
    if (p) {
      g.save(); g.translate(p.x, p.y);
      g.strokeStyle = '#f0abfc'; g.fillStyle = '#f0abfc'; g.lineWidth = 6; g.lineCap = 'round';
      if (p.slide) {
        g.beginPath(); g.arc(18, -16, 9, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(10, -14); g.lineTo(-18, -8); g.moveTo(-18, -8); g.lineTo(-30, -2); g.stroke();
      } else {
        const s = p.y < GROUND ? 0.6 : Math.sin(p.t);
        g.beginPath(); g.arc(0, -50, 9, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(0, -40); g.lineTo(0, -20);
        g.moveTo(0, -20); g.lineTo(12 * s, 0); g.moveTo(0, -20); g.lineTo(-12 * s, 0);
        g.moveTo(0, -36); g.lineTo(-12 * s, -24); g.moveTo(0, -36); g.lineTo(12 * s, -26); g.stroke();
      }
      g.restore();
    }
    hud(g, `${Math.floor(dist || 0)} m`, 24, 36, 'left', 22, '#fff');
    hud(g, `◉ ${orbCount || 0}`, 24, 62, 'left', 16, '#fde047');
    hud(g, `${Math.round((speed || 0) / 10)} km/h`, 936, 36, 'right', 16, '#f0abfc');
  }
  arc.setGame({ reset, update, draw });
  return { destroy: arc.destroy };
}
