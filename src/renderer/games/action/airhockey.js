/** Air Hockey — fast physics duel against an AI. First to 7 goals wins. */
import { createArcade, clamp, hud } from '../../core/arcade.js';

const W = 960, H = 560, GOAL = 170, PR = 22, MR = 34, TARGET = 7;
const LEVELS = [{ id: 1, name: 'Rookie', speed: 260, react: 0.35 }, { id: 2, name: 'Pro', speed: 420, react: 0.18 }, { id: 3, name: 'Champion', speed: 620, react: 0.08 }];

export function mount(root, ctx) {
  const arc = createArcade(root, ctx, {
    w: W, h: H, title: 'Air Hockey', tagline: `Slam the puck into the AI's goal. First to ${TARGET} wins!`,
    levels: LEVELS, controls: '<b>Mallet:</b> move the mouse (left half of the table)<br>or WASD / Arrow keys<br><b>Pause:</b> P / Esc',
  });
  let puck, me, ai, score, L, serveT, aiThink, aiTarget;

  function serve(towards) {
    puck = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
    serveT = 0.9; puck.serveDir = towards;
  }
  function reset(level) {
    L = LEVELS[level - 1];
    me = { x: 140, y: H / 2, px: 140, py: H / 2, vx: 0, vy: 0 };
    ai = { x: W - 140, y: H / 2, px: W - 140, py: H / 2, vx: 0, vy: 0 };
    score = { me: 0, ai: 0 }; aiThink = 0; aiTarget = { x: W - 140, y: H / 2 };
    serve(Math.random() < 0.5 ? -1 : 1);
  }
  function collide(m) {
    const dx = puck.x - m.x, dy = puck.y - m.y, d = Math.hypot(dx, dy);
    if (d < PR + MR && d > 0) {
      const nx = dx / d, ny = dy / d;
      puck.x = m.x + nx * (PR + MR); puck.y = m.y + ny * (PR + MR);
      const rel = (puck.vx - m.vx) * nx + (puck.vy - m.vy) * ny;
      if (rel < 0) { puck.vx -= 1.9 * rel * nx; puck.vy -= 1.9 * rel * ny; arc.sfx('click'); }
      const sp = Math.hypot(puck.vx, puck.vy); if (sp > 1400) { puck.vx *= 1400 / sp; puck.vy *= 1400 / sp; }
    }
  }
  function update(dt) {
    // player mallet
    me.px = me.x; me.py = me.y;
    let kx = 0, ky = 0;
    if (arc.key('a', 'ArrowLeft')) kx -= 1; if (arc.key('d', 'ArrowRight')) kx += 1; if (arc.key('w', 'ArrowUp')) ky -= 1; if (arc.key('s', 'ArrowDown')) ky += 1;
    if (kx || ky) { me.x += kx * 520 * dt; me.y += ky * 520 * dt; }
    else if (arc.pointer.active) { me.x += (arc.pointer.x - me.x) * Math.min(1, dt * 25); me.y += (arc.pointer.y - me.y) * Math.min(1, dt * 25); }
    me.x = clamp(me.x, MR, W / 2 - MR); me.y = clamp(me.y, MR, H - MR);
    me.vx = (me.x - me.px) / dt; me.vy = (me.y - me.py) / dt;
    // AI mallet
    ai.px = ai.x; ai.py = ai.y;
    aiThink -= dt;
    if (aiThink <= 0) {
      aiThink = L.react;
      if (puck.x > W / 2 - 40) {
        // attack: get behind the puck and push towards goal
        aiTarget = { x: Math.min(puck.x + 30, W - MR), y: puck.y + (puck.y - H / 2) * 0.15 };
      } else {
        const t = puck.vx < 0 ? 0 : (W - 120 - puck.x) / Math.max(1, puck.vx);
        aiTarget = { x: W - 110, y: clamp(puck.y + puck.vy * Math.min(t, 0.5), H / 2 - GOAL / 2 - 30, H / 2 + GOAL / 2 + 30) };
      }
    }
    const dx = aiTarget.x - ai.x, dy = aiTarget.y - ai.y, d = Math.hypot(dx, dy);
    if (d > 1) { const s = Math.min(d, L.speed * dt); ai.x += (dx / d) * s; ai.y += (dy / d) * s; }
    ai.x = clamp(ai.x, W / 2 + MR, W - MR); ai.y = clamp(ai.y, MR, H - MR);
    ai.vx = (ai.x - ai.px) / dt; ai.vy = (ai.y - ai.py) / dt;
    // puck
    if (serveT > 0) { serveT -= dt; if (serveT <= 0) { puck.vx = 160 * puck.serveDir; puck.vy = (Math.random() - 0.5) * 160; } }
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      puck.x += (puck.vx * dt) / steps; puck.y += (puck.vy * dt) / steps;
      if (puck.y < PR) { puck.y = PR; puck.vy = Math.abs(puck.vy) * 0.9; arc.sfx('tick'); }
      if (puck.y > H - PR) { puck.y = H - PR; puck.vy = -Math.abs(puck.vy) * 0.9; arc.sfx('tick'); }
      const inGoal = Math.abs(puck.y - H / 2) < GOAL / 2;
      if (puck.x < PR && !inGoal) { puck.x = PR; puck.vx = Math.abs(puck.vx) * 0.9; arc.sfx('tick'); }
      if (puck.x > W - PR && !inGoal) { puck.x = W - PR; puck.vx = -Math.abs(puck.vx) * 0.9; arc.sfx('tick'); }
      collide(me); collide(ai);
    }
    puck.vx *= 1 - 0.25 * dt; puck.vy *= 1 - 0.25 * dt;
    if (puck.x < -PR) goal('ai'); else if (puck.x > W + PR) goal('me');
  }
  function goal(who) {
    score[who]++;
    arc.setScore(score.me);
    arc.burst(who === 'me' ? W : 0, H / 2, who === 'me' ? '#22d3ee' : '#f87171', 50, 380, 1, 4);
    arc.shake(12); arc.sfx(who === 'me' ? 'correct' : 'wrong');
    arc.float(W / 2, H / 2 - 40, who === 'me' ? 'GOAL!' : 'AI scores', who === 'me' ? '#67e8f9' : '#fca5a5');
    if (score.me >= TARGET || score.ai >= TARGET) {
      const won = score.me > score.ai;
      arc.setScore(score.me * 100 - score.ai * 30 + (won ? 500 : 0));
      return arc.over({ result: won ? 'win' : 'loss', title: won ? 'You win the match!' : 'The AI wins', emoji: won ? '🏒' : '🤖', message: `Final score <b>${score.me} – ${score.ai}</b> vs ${L.name}.`, stats: [{ label: 'You', value: score.me }, { label: 'AI', value: score.ai }] });
    }
    serve(who === 'me' ? 1 : -1);
  }
  function mallet(g, m, color) {
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(m.x + 4, m.y + 5, MR, 0, Math.PI * 2); g.fill();
    g.fillStyle = color; g.beginPath(); g.arc(m.x, m.y, MR, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(m.x, m.y, MR * 0.55, 0, Math.PI * 2); g.fill();
    g.fillStyle = color; g.beginPath(); g.arc(m.x, m.y, MR * 0.35, 0, Math.PI * 2); g.fill();
  }
  function draw(g) {
    g.fillStyle = '#e8f1fb'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(59,130,246,.35)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
    g.beginPath(); g.arc(W / 2, H / 2, 80, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(239,68,68,.35)';
    g.beginPath(); g.arc(0, H / 2, 120, -Math.PI / 2, Math.PI / 2); g.stroke(); g.beginPath(); g.arc(W, H / 2, 120, Math.PI / 2, Math.PI * 1.5); g.stroke();
    g.fillStyle = '#1e293b'; g.fillRect(0, H / 2 - GOAL / 2, 8, GOAL); g.fillRect(W - 8, H / 2 - GOAL / 2, 8, GOAL);
    g.strokeStyle = '#94a3b8'; g.lineWidth = 10; g.strokeRect(0, 0, W, H);
    if (!puck) return;
    mallet(g, me, '#0ea5e9'); mallet(g, ai, '#ef4444');
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(puck.x + 3, puck.y + 4, PR, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#111827'; g.beginPath(); g.arc(puck.x, puck.y, PR, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#374151'; g.lineWidth = 3; g.beginPath(); g.arc(puck.x, puck.y, PR * 0.6, 0, Math.PI * 2); g.stroke();
    g.font = '800 54px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(14,165,233,.25)'; g.fillText(score.me, W / 2 - 70, 70); g.fillStyle = 'rgba(239,68,68,.25)'; g.fillText(score.ai, W / 2 + 70, 70);
    if (serveT > 0 && arc.state === 'playing') hud(g, 'Ready…', W / 2, H / 2 - 50, 'center', 22, '#334155');
  }
  arc.setGame({ reset, update, draw });
  return { destroy: arc.destroy };
}
