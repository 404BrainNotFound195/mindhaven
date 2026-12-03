/** Reflex Rush — 45-second aim & reaction challenge. */
import { createArcade, rand, hud } from '../../core/arcade.js';

const W = 960, H = 600, DURATION = 45;
const LEVELS = [{ id: 1, name: 'Relaxed', life: 2.2, size: 46 }, { id: 2, name: 'Sharp', life: 1.5, size: 36 }, { id: 3, name: 'Lightning', life: 1.0, size: 28 }];

export function mount(root, ctx) {
  const arc = createArcade(root, ctx, {
    w: W, h: H, title: 'Reflex Rush', tagline: `Click the targets before they shrink away. Avoid the red decoys! ${DURATION} seconds on the clock.`,
    levels: LEVELS, controls: '<b>Hit target:</b> click it<br>Golden targets = bonus time<br>Red ✕ decoys = −150 points<br>Misses break your combo.<br><b>Pause:</b> P / Esc',
  });
  let targets, spawnT, timeLeft, hits, misses, combo, L, reactions, lastSpawn;

  function reset(level) { L = LEVELS[level - 1]; targets = []; spawnT = 0.3; timeLeft = DURATION; hits = 0; misses = 0; combo = 0; reactions = []; }
  function spawn() {
    const r = Math.random();
    const kind = r < 0.12 ? 'decoy' : r < 0.18 ? 'gold' : 'normal';
    const size = L.size * (kind === 'gold' ? 0.8 : 1) * rand(0.85, 1.15);
    targets.push({ x: rand(60, W - 60), y: rand(90, H - 50), r: size, life: L.life * (kind === 'decoy' ? 1.3 : 1), max: L.life, kind, born: arc.time });
  }
  function update(dt) {
    timeLeft -= dt;
    spawnT -= dt;
    const busy = Math.min(4, 1 + Math.floor(arc.time / 12));
    if (spawnT <= 0 && targets.filter((t) => t.kind !== 'decoy').length < busy) { spawn(); spawnT = rand(0.25, 0.6); }
    for (const t of targets) { t.life -= dt; if (t.life <= 0 && !t.dead) { t.dead = true; if (t.kind !== 'decoy') { misses++; combo = 0; } } }
    if (arc.pointer.clicked) {
      const { x, y } = arc.pointer;
      const hit = targets.filter((t) => !t.dead).reverse().find((t) => (t.x - x) ** 2 + (t.y - y) ** 2 < (t.r * Math.max(0.35, t.life / t.max)) ** 2 + 60);
      if (hit) {
        hit.dead = true;
        if (hit.kind === 'decoy') { arc.addScore(-150); combo = 0; arc.sfx('wrong'); arc.shake(8); arc.float(hit.x, hit.y, '−150', '#f87171'); arc.burst(hit.x, hit.y, '#ef4444', 18); }
        else {
          hits++; combo++;
          const rt = arc.time - hit.born; reactions.push(rt);
          const pts = Math.round((100 + Math.max(0, 1 - rt / hit.max) * 150) * (1 + Math.min(combo, 20) * 0.1));
          arc.addScore(pts); arc.sfx(combo % 10 === 0 ? 'correct' : 'pop');
          arc.float(hit.x, hit.y - 10, `+${pts}`, hit.kind === 'gold' ? '#fde047' : '#a5f3fc');
          arc.burst(hit.x, hit.y, hit.kind === 'gold' ? '#fde047' : '#22d3ee', 16, 220, 0.5);
          if (hit.kind === 'gold') { timeLeft += 3; arc.float(hit.x, hit.y + 20, '+3s', '#fde047'); }
        }
      } else { misses++; combo = 0; arc.sfx('tick'); }
    }
    targets = targets.filter((t) => !t.dead);
    if (timeLeft <= 0) {
      const avg = reactions.length ? Math.round((reactions.reduce((a, b) => a + b, 0) / reactions.length) * 1000) : 0;
      const acc = hits + misses ? Math.round((hits / (hits + misses)) * 100) : 0;
      arc.over({ title: "Time's up!", emoji: '🎯', detail: { hits, accuracy: acc, avgReaction: avg }, message: `<b>${hits}</b> hits · <b>${acc}%</b> accuracy · average reaction <b>${avg} ms</b>`, stats: [{ label: 'Hits', value: hits }, { label: 'Accuracy', value: `${acc}%` }, { label: 'Avg reaction', value: `${avg} ms` }] });
    }
  }
  function draw(g) {
    const bg = g.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, 600); bg.addColorStop(0, '#1e1b4b'); bg.addColorStop(1, '#020617');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(148,163,184,.07)'; for (let x = 0; x < W; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (const t of targets || []) {
      const k = Math.max(0.35, t.life / t.max), r = t.r * k;
      if (t.kind === 'decoy') {
        g.fillStyle = '#7f1d1d'; g.beginPath(); g.arc(t.x, t.y, r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#fca5a5'; g.lineWidth = 4; g.beginPath(); g.moveTo(t.x - r / 2, t.y - r / 2); g.lineTo(t.x + r / 2, t.y + r / 2); g.moveTo(t.x + r / 2, t.y - r / 2); g.lineTo(t.x - r / 2, t.y + r / 2); g.stroke();
      } else {
        const cols = t.kind === 'gold' ? ['#fde047', '#a16207'] : ['#22d3ee', '#0e7490'];
        for (let ring = 3; ring >= 1; ring--) { g.fillStyle = ring % 2 ? cols[0] : cols[1]; g.beginPath(); g.arc(t.x, t.y, (r * ring) / 3, 0, Math.PI * 2); g.fill(); }
        g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(t.x, t.y, t.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (t.life / t.max)); g.stroke();
      }
    }
    hud(g, `⏱ ${Math.max(0, Math.ceil(timeLeft ?? DURATION))}s`, 20, 34, 'left', 22, (timeLeft ?? 99) < 10 ? '#f87171' : '#fff');
    if (combo > 2) hud(g, `COMBO x${combo}`, W - 20, 34, 'right', 20, '#fde047');
    hud(g, `Hits ${hits || 0}`, W / 2, 34, 'center', 18, 'rgba(255,255,255,.75)');
  }
  arc.setGame({ reset, update, draw });
  return { destroy: arc.destroy };
}
