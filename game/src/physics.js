// Stone physics: ice friction, curl that grows as the stone slows,
// sweeping that stretches the run and holds the line, and elastic takeouts.
import { SHEET, PHYSICS } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * 6.28, alive: true, delivered: false };
}
export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }
export function distanceToTee(s) { return Math.hypot(s.x - SHEET.teeX, s.y); }
export function inHouse(s) { return distanceToTee(s) <= SHEET.houseRings[0] + SHEET.stoneR; }
export function inFreeGuardZone(s) {
  return s.x > SHEET.hogX && s.x < SHEET.teeX - SHEET.houseRings[0] && Math.abs(s.y) < SHEET.halfWidth;
}

// Advance every moving stone by dt. `sweep` is {x, y, power} of the brush, or null:
// a brush working just ahead of a stone melts a film of water under it, so that
// stone decelerates less and curls less while the brush is on it.
// Returns collision events [{a, b, force}] for sound and sparks.
export function stepStones(stones, dt, sweep) {
  const events = [];
  for (const s of stones) {
    if (!s.alive) continue;
    const speed = stoneSpeed(s);
    if (speed < PHYSICS.stopSpeed) { s.vx = 0; s.vy = 0; continue; }
    const swept = sweep && sweep.power > 0.15 &&
      Math.hypot(s.x + (s.vx / speed) * 0.55 - sweep.x, s.y + (s.vy / speed) * 0.55 - sweep.y) < 0.85;
    // Curl: the turning stone bites sideways harder the slower it travels.
    const curl = s.spin * PHYSICS.curlAccel * Math.max(0, 1 - speed / 3.6) * (swept ? PHYSICS.sweptCurl : 1);
    const px = -s.vy / speed, py = s.vx / speed; // left of travel
    s.vx += px * curl * dt;
    s.vy += py * curl * dt;
    const decel = PHYSICS.friction * (swept ? PHYSICS.sweptFriction : 1) * dt;
    const next = Math.max(0, stoneSpeed(s) - decel);
    const scale = stoneSpeed(s) > 0 ? next / stoneSpeed(s) : 0;
    s.vx *= scale; s.vy *= scale;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    s.swept = swept;
    if (Math.abs(s.y) > SHEET.halfWidth + SHEET.stoneR || s.x > SHEET.backX + SHEET.stoneR || s.x < -0.4) {
      s.alive = false; s.vx = 0; s.vy = 0; events.push({ out: s });
    }
  }
  // Stone-on-stone: equal masses, exchange the velocity along the line of centres.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (!a.alive || !b.alive) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * PHYSICS.restitution;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of the striker's turn.
      b.spin += a.spin * 0.25; a.spin *= 0.8;
      events.push({ a, b, force: rel });
    }
  }
  return events;
}
export function anyMoving(stones) { return stones.some(s => s.alive && stoneSpeed(s) >= PHYSICS.stopSpeed); }

// Where a delivery with this aim, weight and turn would finish on an empty sheet.
// Used for the aiming ghost and by the AI skip when weighing a shot.
export function predictPath(aimY, weight, spin) {
  const ghost = makeStone(0, SHEET.hackX, 0);
  const dx = SHEET.teeX - SHEET.hackX, dy = aimY;
  const len = Math.hypot(dx, dy);
  ghost.vx = (dx / len) * weight; ghost.vy = (dy / len) * weight; ghost.spin = spin;
  const path = [{ x: ghost.x, y: ghost.y }];
  for (let t = 0; t < 2400 && stoneSpeed(ghost) >= PHYSICS.stopSpeed; t++) {
    stepStones([ghost], 1 / 60, null);
    if (t % 12 === 0) path.push({ x: ghost.x, y: ghost.y });
    if (!ghost.alive) break;
  }
  path.push({ x: ghost.x, y: ghost.y });
  return { path, rest: { x: ghost.x, y: ghost.y }, alive: ghost.alive };
}

// Score an end: the team with the closest stone counts every stone of theirs
// nearer the tee than the opponent's best. Returns {team, points} or a blank.
export function scoreEnd(stones) {
  const counting = stones.filter(s => s.alive && inHouse(s))
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));
  if (!counting.length) return { team: -1, points: 0, counting: [] };
  const winner = counting[0].team;
  let points = 0;
  for (const s of counting) { if (s.team !== winner) break; points++; }
  return { team: winner, points, counting: counting.slice(0, points) };
}
