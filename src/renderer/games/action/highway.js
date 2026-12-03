/** Highway Rush — weave through traffic at ever-increasing speed. */
import { createArcade, rand, clamp, hud } from '../../core/arcade.js';

const W = 600, H = 760, LANES = 4, LANE_W = 110, ROAD_X = (W - LANES * LANE_W) / 2;
const LEVELS = [{ id: 1, name: 'Sunday drive', speed: 360, density: 0.8 }, { id: 2, name: 'Rush hour', speed: 440, density: 1 }, { id: 3, name: 'Autobahn', speed: 540, density: 1.25 }];
const CAR_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#a855f7', '#e5e7eb', '#0ea5e9', '#f472b6'];

export function mount(root, ctx) {
  const arc = createArcade(root, ctx, {
    w: W, h: H, title: 'Highway Rush', tagline: 'Dodge traffic, collect fuel and coins, and survive as long as you can.',
    levels: LEVELS, controls: '<b>Steer:</b> ← → / A D (or mouse)<br><b>Boost:</b> hold ↑ / W (more points, more danger)<br><b>Brake:</b> ↓ / S<br><b>Pause:</b> P / Esc',
  });
  let car, traffic, items, speed, base, dist, fuel, spawnT, L, roadOff, coins, nearMiss;

  function reset(level) {
    L = LEVELS[level - 1];
    car = { x: ROAD_X + LANE_W * 1.5, y: H - 140, tilt: 0 };
    traffic = []; items = []; base = L.speed; speed = base; dist = 0; fuel = 100; spawnT = 0.6; roadOff = 0; coins = 0; nearMiss = 0;
  }
  const laneX = (i) => ROAD_X + LANE_W * i + LANE_W / 2;
  function update(dt) {
    base += 6 * dt;
    const boost = arc.key('ArrowUp', 'w'), brake = arc.key('ArrowDown', 's');
    const targetSpeed = base * (boost ? 1.45 : brake ? 0.65 : 1);
    speed += (targetSpeed - speed) * Math.min(1, dt * 3);
    let steer = 0;
    if (arc.key('ArrowLeft', 'a')) steer -= 1; if (arc.key('ArrowRight', 'd')) steer += 1;
    const px = car.x;
    if (steer) car.x += steer * 380 * dt;
    else if (arc.pointer.active) car.x += clamp(arc.pointer.x - car.x, -380 * dt, 380 * dt);
    car.x = clamp(car.x, ROAD_X + 26, ROAD_X + LANES * LANE_W - 26);
    car.tilt = (car.x - px) / Math.max(dt, 0.001) / 2000;
    dist += speed * dt / 30; fuel -= dt * (boost ? 5.5 : 3.2);
    arc.setScore(dist + coins * 50 + nearMiss * 20);
    roadOff = (roadOff + speed * dt) % 80;
    spawnT -= dt;
    if (spawnT <= 0) {
      spawnT = rand(0.45, 0.9) / L.density * (420 / speed) + 0.12;
      const lane = Math.floor(Math.random() * LANES);
      if (!traffic.some((t) => t.lane === lane && t.y < 120)) traffic.push({ lane, x: laneX(lane), y: -120, v: rand(0.35, 0.65), color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)], truck: Math.random() < 0.15, passed: false });
      if (Math.random() < 0.25) { const l2 = Math.floor(Math.random() * LANES); items.push({ x: laneX(l2), y: -260, kind: Math.random() < 0.35 ? 'fuel' : 'coin' }); }
    }
    for (const t of traffic) {
      t.y += (speed - speed * t.v) * dt;
      const th = t.truck ? 130 : 80;
      if (Math.abs(t.x - car.x) < 40 && Math.abs(t.y - car.y) < (th + 80) / 2 - 8) {
        arc.burst(car.x, car.y - 30, '#f97316', 50, 360, 1, 5); arc.shake(18); arc.sfx('boom');
        return arc.over({ title: 'Crash!', detail: { distance: Math.floor(dist) }, message: `You drove <b>${Math.floor(dist)} m</b>, collected <b>${coins}</b> coins and pulled off <b>${nearMiss}</b> near misses.`, stats: [{ label: 'Distance', value: `${Math.floor(dist)} m` }, { label: 'Near misses', value: nearMiss }] });
      }
      if (!t.passed && t.y > car.y + 60) { t.passed = true; if (Math.abs(t.x - car.x) < 80) { nearMiss++; arc.float(car.x, car.y - 70, 'NEAR MISS +20', '#fde047'); arc.sfx('whoosh'); } }
    }
    traffic = traffic.filter((t) => t.y < H + 160);
    for (const it of items) {
      it.y += speed * dt;
      if (!it.got && Math.abs(it.x - car.x) < 40 && Math.abs(it.y - car.y) < 60) {
        it.got = true; arc.sfx('correct');
        if (it.kind === 'fuel') { fuel = Math.min(100, fuel + 35); arc.float(it.x, it.y, '+FUEL', '#4ade80'); }
        else { coins++; arc.float(it.x, it.y, '+50', '#fde047'); }
      }
    }
    items = items.filter((i) => !i.got && i.y < H + 40);
    if (fuel <= 0) { arc.sfx('lose'); arc.over({ title: 'Out of fuel!', detail: { distance: Math.floor(dist) }, message: `You coasted to a stop after <b>${Math.floor(dist)} m</b>. Grab green fuel cans to keep going!`, stats: [{ label: 'Distance', value: `${Math.floor(dist)} m` }] }); }
  }
  function drawCar(g, x, y, color, truck, tilt = 0) {
    const h = truck ? 130 : 80, w = truck ? 58 : 50;
    g.save(); g.translate(x, y); g.rotate(tilt);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect(-w / 2 + 5, -h / 2 + 7, w, h, 10); g.fill();
    g.fillStyle = color; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 10); g.fill();
    g.fillStyle = 'rgba(15,23,42,.8)'; g.beginPath(); g.roundRect(-w / 2 + 7, -h / 2 + (truck ? 8 : 14), w - 14, truck ? 22 : 18, 4); g.fill();
    if (!truck) { g.beginPath(); g.roundRect(-w / 2 + 8, h / 2 - 24, w - 16, 12, 3); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(-w / 2 + 6, -h / 2 + 4, w - 12, 3);
    g.restore();
  }
  function draw(g) {
    g.fillStyle = '#166534'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#15803d'; for (let y = -80 + roadOff; y < H; y += 80) { g.fillRect(0, y, ROAD_X - 10, 40); g.fillRect(ROAD_X + LANES * LANE_W + 10, y + 40, ROAD_X, 40); }
    g.fillStyle = '#334155'; g.fillRect(ROAD_X - 10, 0, LANES * LANE_W + 20, H);
    g.fillStyle = '#e2e8f0'; g.fillRect(ROAD_X - 8, 0, 5, H); g.fillRect(ROAD_X + LANES * LANE_W + 3, 0, 5, H);
    g.fillStyle = 'rgba(255,255,255,.7)';
    for (let l = 1; l < LANES; l++) for (let y = -80 + (roadOff || 0); y < H; y += 80) g.fillRect(ROAD_X + l * LANE_W - 3, y, 6, 40);
    for (const it of items || []) {
      if (it.kind === 'fuel') { g.fillStyle = '#22c55e'; g.beginPath(); g.roundRect(it.x - 14, it.y - 18, 28, 36, 5); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 16px sans-serif'; g.textAlign = 'center'; g.fillText('⛽', it.x, it.y + 6); }
      else { g.fillStyle = '#facc15'; g.beginPath(); g.arc(it.x, it.y, 14, 0, Math.PI * 2); g.fill(); g.fillStyle = '#a16207'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('$', it.x, it.y + 5); }
    }
    for (const t of traffic || []) drawCar(g, t.x, t.y, t.color, t.truck);
    if (car) drawCar(g, car.x, car.y, '#8b5cf6', false, car.tilt);
    hud(g, `${Math.floor(dist || 0)} m`, 14, 32, 'left', 20);
    hud(g, `${Math.round((speed || 0) / 4)} km/h`, W - 14, 32, 'right', 16, '#fde68a');
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(14, 44, 120, 10);
    g.fillStyle = (fuel ?? 100) < 25 ? '#ef4444' : '#22c55e'; g.fillRect(14, 44, 1.2 * Math.max(0, fuel ?? 100), 10);
    hud(g, 'FUEL', 140, 54, 'left', 11, '#fff');
  }
  arc.setGame({ reset, update, draw });
  return { destroy: arc.destroy };
}
