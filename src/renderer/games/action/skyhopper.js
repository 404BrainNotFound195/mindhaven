/** Sky Hopper — bounce ever higher on clouds, springs and moving platforms. */
import { createArcade, rand, hud } from '../../core/arcade.js';

const W = 540, H = 720;
const LEVELS = [{ id: 1, name: 'Breezy', gap: 0.85 }, { id: 2, name: 'Normal', gap: 1 }, { id: 3, name: 'Stormy', gap: 1.18 }];

export function mount(root, ctx) {
  const arc = createArcade(root, ctx, {
    w: W, h: H, title: 'Sky Hopper', tagline: 'Hop from cloud to cloud and climb as high as you can. Don’t look down!',
    levels: LEVELS,
    controls: '<b>Move:</b> ← → / A D or the mouse<br>Bounce is automatic.<br><br>☁️ normal &nbsp; 🟦 moving<br>🟫 crumbling &nbsp; 🟩 spring<br>⚡ storm clouds — avoid!',
  });
  let p, plats, hazards, camY, best, L, topY;

  function addPlatform(y) {
    const alt = -y;
    const r = Math.random();
    const kind = alt > 1500 && r < 0.15 ? 'break' : alt > 600 && r < 0.32 ? 'move' : r < 0.42 ? 'spring' : 'normal';
    plats.push({ x: rand(10, W - 90), y, w: 80, kind, vx: kind === 'move' ? rand(60, 140) * (Math.random() < 0.5 ? -1 : 1) : 0 });
    if (alt > 2500 && Math.random() < 0.08) hazards.push({ x: rand(30, W - 30), y: y - 40, t: Math.random() * 6 });
  }
  function reset(level) {
    L = LEVELS[level - 1];
    p = { x: W / 2, y: H - 120, vx: 0, vy: -900, face: 1 };
    plats = [{ x: W / 2 - 60, y: H - 60, w: 120, kind: 'normal', vx: 0 }]; hazards = [];
    camY = 0; best = 0; topY = H - 60;
    while (topY > -H) { topY -= rand(60, 110) * L.gap; addPlatform(topY); }
  }
  function update(dt) {
    let ax = 0;
    if (arc.key('ArrowLeft', 'a')) ax -= 1; if (arc.key('ArrowRight', 'd')) ax += 1;
    if (ax) p.vx = ax * 360;
    else if (arc.pointer.active) p.vx = Math.max(-420, Math.min(420, (arc.pointer.x - p.x) * 6));
    else p.vx *= 0.85;
    if (p.vx) p.face = Math.sign(p.vx);
    p.x += p.vx * dt; if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20;
    p.vy += 1500 * dt; p.y += p.vy * dt;
    for (const pl of plats) {
      if (pl.kind === 'move') { pl.x += pl.vx * dt; if (pl.x < 0 || pl.x > W - pl.w) pl.vx *= -1; }
      if (pl.broken) { pl.y += 400 * dt; continue; }
      if (p.vy > 0 && p.x > pl.x - 12 && p.x < pl.x + pl.w + 12 && p.y > pl.y - 4 && p.y < pl.y + 14 && p.y - p.vy * dt <= pl.y + 2) {
        if (pl.kind === 'break') { pl.broken = true; arc.sfx('capture'); arc.burst(pl.x + pl.w / 2, pl.y, '#a16207', 14, 160, 0.5); continue; }
        p.vy = pl.kind === 'spring' ? -1450 : -900; p.y = pl.y;
        arc.sfx(pl.kind === 'spring' ? 'flip' : 'pop');
        if (pl.kind === 'spring') arc.burst(p.x, p.y, '#4ade80', 12, 180, 0.4);
      }
    }
    for (const hz of hazards) { hz.t += dt; hz.x += Math.sin(hz.t) * 40 * dt; if (Math.hypot(hz.x - p.x, hz.y - (p.y - 20)) < 34) return die('Zapped by a storm cloud!'); }
    // camera follows upward only
    const target = p.y - H * 0.42;
    if (target < camY) camY = target;
    const height = Math.max(0, Math.floor((H - 120 - p.y) / 10));
    if (height > best) { best = height; arc.setScore(best); }
    while (topY > camY - 120) { topY -= rand(60, 110) * L.gap * (1 + Math.min(0.5, best / 8000)); addPlatform(topY); }
    plats = plats.filter((pl) => pl.y < camY + H + 60);
    hazards = hazards.filter((hz) => hz.y < camY + H + 60);
    if (p.y > camY + H + 40) die('You fell!');
  }
  function die(title) { arc.sfx('lose'); arc.shake(8); arc.over({ title, detail: { height: best }, message: `You climbed <b>${best} m</b>.`, stats: [{ label: 'Height', value: `${best} m` }] }); }
  function draw(g) {
    const alt = Math.min(1, -camY / 12000);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `hsl(${210 + alt * 50}, 70%, ${62 - alt * 50}%)`); sky.addColorStop(1, `hsl(${200 + alt * 40}, 80%, ${82 - alt * 55}%)`);
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    if (alt > 0.4) for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${(alt - 0.4) * (i % 3 + 1) / 3})`; g.fillRect((i * 137) % W, (i * 89 - camY * 0.05) % H, 2, 2); }
    g.save(); g.translate(0, -camY);
    for (const pl of plats || []) {
      if (pl.kind === 'normal') { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(pl.x, pl.y, pl.w, 14, 8); g.fill(); g.beginPath(); g.arc(pl.x + 22, pl.y + 2, 12, Math.PI, 0); g.arc(pl.x + 48, pl.y, 16, Math.PI, 0); g.fill(); }
      else if (pl.kind === 'move') { g.fillStyle = '#60a5fa'; g.beginPath(); g.roundRect(pl.x, pl.y, pl.w, 14, 7); g.fill(); }
      else if (pl.kind === 'break') { g.fillStyle = '#a16207'; g.beginPath(); g.roundRect(pl.x, pl.y, pl.w, 12, 4); g.fill(); g.strokeStyle = '#713f12'; g.beginPath(); g.moveTo(pl.x + 30, pl.y); g.lineTo(pl.x + 38, pl.y + 12); g.moveTo(pl.x + 55, pl.y); g.lineTo(pl.x + 48, pl.y + 12); g.stroke(); }
      else { g.fillStyle = '#e5e7eb'; g.beginPath(); g.roundRect(pl.x, pl.y, pl.w, 14, 7); g.fill(); g.fillStyle = '#22c55e'; g.fillRect(pl.x + pl.w / 2 - 10, pl.y - 10, 20, 10); g.fillStyle = '#15803d'; g.fillRect(pl.x + pl.w / 2 - 12, pl.y - 12, 24, 4); }
    }
    for (const hz of hazards || []) {
      g.fillStyle = '#334155'; g.beginPath(); g.arc(hz.x - 14, hz.y, 16, 0, Math.PI * 2); g.arc(hz.x + 10, hz.y - 6, 20, 0, Math.PI * 2); g.arc(hz.x + 24, hz.y + 4, 14, 0, Math.PI * 2); g.fill();
      if (Math.sin(hz.t * 8) > 0.3) { g.strokeStyle = '#fde047'; g.lineWidth = 3; g.beginPath(); g.moveTo(hz.x, hz.y + 14); g.lineTo(hz.x - 8, hz.y + 30); g.lineTo(hz.x + 4, hz.y + 30); g.lineTo(hz.x - 4, hz.y + 46); g.stroke(); }
    }
    if (p) {
      g.save(); g.translate(p.x, p.y); g.scale(p.face, 1);
      const squash = p.vy < -700 ? 1.12 : p.vy > 600 ? 0.92 : 1;
      g.scale(1 / squash, squash);
      g.fillStyle = '#f97316'; g.beginPath(); g.ellipse(0, -20, 18, 20, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(7, -26, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(9, -26, 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fbbf24'; g.beginPath(); g.moveTo(16, -20); g.lineTo(26, -17); g.lineTo(16, -14); g.fill();
      g.fillStyle = '#ea580c'; g.fillRect(-10, -2, 6, 4); g.fillRect(4, -2, 6, 4);
      g.restore();
    }
    g.restore();
    hud(g, `${best || 0} m`, 16, 34, 'left', 22, '#fff');
  }
  arc.setGame({ reset, update, draw });
  return { destroy: arc.destroy };
}
