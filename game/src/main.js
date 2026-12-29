// Dusk Sheet Curling — game state, delivery, sweeping and match flow.
// Ember (you) vs Lagoon (AI skip), or two players on one keyboard and mouse.
import { SHEET, TEAMS, RULES, PHYSICS, weightWord } from './config.js';
import { makeStone, stepStones, anyMoving, stoneSpeed, predictPath, scoreEnd, inFreeGuardZone, inHouse } from './physics.js';
import { DIFFICULTY, planDelivery } from './ai.js';
import * as R from './render.js';
import * as A from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let view = R.makeView(1280, 720);

const game = {
  phase: 'menu', // menu | aim | slide | settle | endScore | gameOver
  mode: 'ai', difficulty: 'league', ends: 4,
  end: 1, hammer: 1, turn: 0, delivered: 0,
  stones: [], scores: [], totals: [0, 0],
  aim: { aimY: 0.4, spin: 1, power: 0.28, charging: false, chargeDir: 1 },
  brush: null, trail: [], message: '', subMessage: '', bannerUntil: 0,
  snapshot: null, aiPlan: null, aiTimer: 0, settleTimer: 0, time: 0,
  modeLabel: 'Ember vs Lagoon · League skip',
};
const stonesLeft = t => RULES.stonesPerEnd - game.stones.filter(s => s.team === t && s.delivered).length
  - (game.phase !== 'aim' && game.turn === t && game.current ? 0 : 0);
function leftCount(t) {
  const thrown = Math.floor(game.delivered / 2) + (game.delivered % 2 && firstThrower() === t ? 1 : 0);
  return RULES.stonesPerEnd - thrown;
}
function firstThrower() { return 1 - game.hammer; }
function isHuman(t) { return game.mode === '2p' || t === 0; }

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view = R.makeView(innerWidth, innerHeight);
}
addEventListener('resize', resize); resize();

function startMatch() {
  game.end = 1; game.hammer = 1; game.scores = []; game.totals = [0, 0];
  game.modeLabel = game.mode === '2p' ? 'Two players · Ember vs Lagoon'
    : `Ember vs Lagoon · ${DIFFICULTY[game.difficulty].label}`;
  startEnd();
}
function startEnd() {
  game.stones = []; game.delivered = 0; game.trail = []; game.brush = null;
  game.turn = firstThrower();
  game.phase = 'aim';
  say(`End ${game.end}`, `${TEAMS[game.hammer].name} has the hammer · ${TEAMS[game.turn].name} to throw`);
  prepareTurn();
}
function say(title, sub) {
  game.message = title; game.subMessage = sub;
  game.bannerUntil = game.time + 2.4;
  statusEl.textContent = `${title}. ${sub}`;
}
function prepareTurn() {
  game.aim = { aimY: 0.4, spin: game.turn === 0 ? 1 : -1, power: 0.28, charging: false, chargeDir: 1 };
  game.aiPlan = null;
  if (!isHuman(game.turn)) {
    game.aiPlan = planDelivery({
      stones: game.stones, team: game.turn, stonesLeft: leftCount(game.turn),
      hammer: game.hammer === game.turn, delivered: game.delivered,
      end: game.end, ends: game.ends,
    }, DIFFICULTY[game.difficulty], Math.random);
    game.aiTimer = 1.5;
    game.aim.aimY = game.aiPlan.aimY; game.aim.spin = game.aiPlan.spin;
    game.aim.power = (game.aiPlan.weight - PHYSICS.minWeight) / (PHYSICS.maxWeight - PHYSICS.minWeight);
  }
}
function deliver(team, aimY, weight, spin) {
  game.snapshot = game.stones.map(s => ({ ...s }));
  const stone = makeStone(team, SHEET.hackX, 0);
  const dx = SHEET.teeX - SHEET.hackX, dy = aimY, len = Math.hypot(dx, dy);
  stone.vx = (dx / len) * weight; stone.vy = (dy / len) * weight;
  stone.spin = spin; stone.delivered = true;
  game.stones.push(stone);
  game.current = stone;
  game.delivered++;
  game.phase = 'slide';
  game.brush = null;
  A.initAudio(); A.releaseWhoosh();
  statusEl.textContent = `${TEAMS[team].name} delivers, ${weightWord(weight)}.`;
}
function finishDelivery() {
  const stone = game.current;
  // Hogged: a delivered stone that never crossed the hog line comes off.
  if (stone && stone.alive && stone.x - SHEET.stoneR < SHEET.hogX &&
      !game.stones.some(s => s !== stone && s.alive && Math.hypot(s.x - stone.x, s.y - stone.y) < 0.6)) {
    stone.alive = false;
    say('Hogged!', 'The stone never crossed the hog line — removed');
  }
  // Free-guard zone: in the first four deliveries a guard may not be removed.
  if (game.delivered <= RULES.guardProtectedUntil && game.snapshot) {
    const removedGuard = game.snapshot.some(old =>
      old.team !== game.turn && inFreeGuardZone(old) &&
      !game.stones.some(s => s.alive && s.team === old.team &&
        Math.hypot(s.x - old.x, s.y - old.y) < 0.45));
    if (removedGuard) {
      game.stones = game.snapshot.map(s => ({ ...s }));
      say('Free guard zone', 'Guards are protected early — stones replaced, delivery removed');
    }
  }
  game.current = null; game.brush = null;
  if (game.delivered >= RULES.stonesPerEnd * 2) return finishEnd();
  game.turn = 1 - game.turn;
  game.phase = 'aim';
  prepareTurn();
}
function finishEnd() {
  const { team, points } = scoreEnd(game.stones);
  const row = [0, 0];
  if (team >= 0) { row[team] = points; game.totals[team] += points; }
  game.scores[game.end - 1] = row;
  game.phase = 'endScore';
  game.settleTimer = 3.6;
  A.endChime(points);
  if (team < 0) say(`End ${game.end} blanked`, `${TEAMS[game.hammer].name} keeps the hammer`);
  else say(`${TEAMS[team].name} scores ${points}`, points >= 3 ? 'A big end — the house is theirs' : 'Closest stone takes the end');
  if (team >= 0) game.hammer = 1 - team;
}
function nextEndOrFinish() {
  const tied = game.totals[0] === game.totals[1];
  if (game.end >= game.ends && !tied) {
    game.phase = 'gameOver';
    const winner = game.totals[0] > game.totals[1] ? 0 : 1;
    say(`${TEAMS[winner].name} wins ${game.totals[winner]}–${game.totals[1 - winner]}`,
      'Enter / click for a rematch');
    return;
  }
  if (game.end >= game.ends && tied) { game.ends++; say('Tied — extra end', 'Winner takes the match'); }
  game.end++;
  startEnd();
}

// ---- input ---------------------------------------------------------------
const mouse = { x: 0, y: 0, down: false, speed: 0, lastX: 0, lastY: 0 };
canvas.addEventListener('pointermove', e => {
  mouse.speed = Math.hypot(e.clientX - mouse.lastX, e.clientY - mouse.lastY);
  mouse.lastX = mouse.x = e.clientX; mouse.lastY = mouse.y = e.clientY;
  if (game.phase === 'aim' && isHuman(game.turn)) {
    const w = R.toWorld(view, e.clientX, e.clientY);
    game.aim.aimY = Math.max(-2.4, Math.min(2.4, w.y));
  }
});
canvas.addEventListener('pointerdown', e => {
  A.initAudio(); mouse.down = true;
  if (game.phase === 'menu') return menuClick(e.clientX, e.clientY);
  if (game.phase === 'gameOver') { game.phase = 'menu'; return; }
  if (game.phase === 'aim' && isHuman(game.turn)) {
    game.aim.charging = true; game.aim.chargeDir = 1; game.aim.power = 0.05;
  }
});
addEventListener('pointerup', () => {
  mouse.down = false;
  if (game.phase === 'aim' && game.aim.charging && isHuman(game.turn)) {
    game.aim.charging = false;
    const weight = PHYSICS.minWeight + game.aim.power * (PHYSICS.maxWeight - PHYSICS.minWeight);
    deliver(game.turn, game.aim.aimY, weight, game.aim.spin);
  }
});
const keys = {};
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (e.key === ' ') {
    e.preventDefault(); A.initAudio();
    if (game.phase === 'aim' && isHuman(game.turn) && !game.aim.charging) {
      game.aim.charging = true; game.aim.chargeDir = 1; game.aim.power = 0.05;
    }
  }
  if (game.phase === 'aim' && isHuman(game.turn)) {
    if (e.key === 'a' || e.key === 'ArrowLeft') game.aim.spin = -1;
    if (e.key === 'd' || e.key === 'ArrowRight') game.aim.spin = 1;
    if (e.key === 'ArrowUp') game.aim.aimY = Math.max(-2.4, game.aim.aimY - 0.08);
    if (e.key === 'ArrowDown') game.aim.aimY = Math.min(2.4, game.aim.aimY + 0.08);
  }
  if (e.key === 'm') A.toggleMute();
  if (e.key === 'Enter' && game.phase === 'gameOver') game.phase = 'menu';
});
addEventListener('keyup', e => {
  keys[e.key.toLowerCase()] = false;
  if (e.key === ' ' && game.phase === 'aim' && game.aim.charging && isHuman(game.turn)) {
    game.aim.charging = false;
    const weight = PHYSICS.minWeight + game.aim.power * (PHYSICS.maxWeight - PHYSICS.minWeight);
    deliver(game.turn, game.aim.aimY, weight, game.aim.spin);
  }
});

// ---- menu ------------------------------------------------------------------
const menuButtons = [];
function drawMenu() {
  R.drawArena(ctx, view, game.time);
  view.camX = 24;
  R.drawSheet(ctx, view);
  // A dressed house behind the title, so the menu already looks like curling.
  const demo = [
    makeStone(0, SHEET.teeX - 0.3, 0.35), makeStone(1, SHEET.teeX + 0.55, -0.5),
    makeStone(0, SHEET.teeX - 2.5, 0.8), makeStone(1, SHEET.teeX - 0.9, -1.1),
    makeStone(0, SHEET.teeX + 1.1, 0.9),
  ];
  demo.forEach(s => R.drawStone(ctx, view, s));
  ctx.fillStyle = 'rgba(8,12,26,0.72)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.font = '800 64px system-ui, sans-serif'; ctx.fillStyle = '#ffe7c4';
  ctx.fillText('DUSK SHEET CURLING', view.width / 2, 128);
  ctx.font = '600 18px system-ui, sans-serif'; ctx.fillStyle = '#cfe3f5';
  ctx.fillText('Draw, guard, freeze and take out — closest stone to the button scores the end.', view.width / 2, 162);
  menuButtons.length = 0;
  const rows = [
    ['mode', 'Opponent', [['ai', 'AI skip'], ['2p', 'Two players']]],
    ['difficulty', 'AI level', Object.entries(DIFFICULTY).map(([k, v]) => [k, v.label])],
    ['ends', 'Ends', RULES.endsChoices.map(n => [n, String(n)])],
  ];
  rows.forEach(([key, label, options], ri) => {
    const y = 216 + ri * 64;
    ctx.font = '700 14px system-ui, sans-serif'; ctx.fillStyle = '#9db8d6'; ctx.textAlign = 'right';
    ctx.fillText(label.toUpperCase(), view.width / 2 - 190, y + 26);
    options.forEach(([value, text], oi) => {
      const w = 150, x = view.width / 2 - 170 + oi * (w + 14);
      const active = game[key] === value;
      ctx.fillStyle = active ? '#e2543e' : 'rgba(255,255,255,0.10)';
      ctx.beginPath(); ctx.roundRect(x, y, w, 40, 10); ctx.fill();
      ctx.font = '700 16px system-ui, sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.fillText(text, x + w / 2, y + 26);
      menuButtons.push({ x, y, w, h: 40, key, value });
    });
  });
  const bx = view.width / 2 - 150, by = 440;
  ctx.fillStyle = '#ffc440'; ctx.beginPath(); ctx.roundRect(bx, by, 300, 56, 14); ctx.fill();
  ctx.font = '800 22px system-ui, sans-serif'; ctx.fillStyle = '#3a2410'; ctx.textAlign = 'center';
  ctx.fillText('▶  FIRST END', view.width / 2, by + 37);
  menuButtons.push({ x: bx, y: by, w: 300, h: 56, key: 'start', value: true });
  ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#9db8d6';
  ctx.fillText('Mouse aims the broom · A/D sets the turn · hold & release sets weight · scrub mouse / hold SPACE to sweep · M mutes', view.width / 2, 548);
  ctx.fillText('Real rules: 8 stones a side, hammer to the team that did not score, guards protected early, hogged stones come off.', view.width / 2, 574);
}
function menuClick(x, y) {
  for (const b of menuButtons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      if (b.key === 'start') startMatch();
      else game[b.key] = b.value;
      return;
    }
  }
}

// ---- update ------------------------------------------------------------------
function update(dt) {
  game.time += dt;
  mouse.speed *= 0.82;
  if (game.phase === 'aim') {
    // Aiming zooms out to the whole sheet; delivery zooms back in to follow.
    const fitScale = Math.min(view.width / 34.5, (view.height - 118) / 8.6);
    view.scale += (fitScale - view.scale) * Math.min(1, dt * 3);
    view.camX += (15.4 - view.camX) * Math.min(1, dt * 3);
    if (game.aim.charging) {
      game.aim.power += game.aim.chargeDir * dt * 0.85;
      if (game.aim.power > 1) { game.aim.power = 1; game.aim.chargeDir = -1; }
      if (game.aim.power < 0.02) { game.aim.power = 0.02; game.aim.chargeDir = 1; }
    }
    if (!isHuman(game.turn) && game.aiPlan) {
      game.aiTimer -= dt;
      if (game.aiTimer <= 0) {
        say(`Lagoon skip: “${game.aiPlan.say}”`, `Call: ${game.aiPlan.call}`);
        deliver(game.turn, game.aiPlan.aimY, game.aiPlan.weight, game.aiPlan.spin);
      }
    }
  }
  if (game.phase === 'slide') {
    const playScale = Math.min(view.width / 17.5, (view.height - 118) / 8.6);
    view.scale += (playScale - view.scale) * Math.min(1, dt * 2.4);
    const stone = game.current;
    // Sweeping: a human scrubs the mouse (or holds SPACE); the AI sweeps when
    // its stone looks short of the house.
    let power = 0;
    if (stone && stoneSpeed(stone) > 0.25) {
      if (isHuman(game.turn)) power = keys[' '] || mouse.down ? Math.min(1, 0.35 + mouse.speed / 42) : 0;
      else power = stone.x < SHEET.teeX - 1 && stoneSpeed(stone) < 1.15 ? 0.9 : 0.25;
    }
    if (stone && power > 0.05) {
      const sp = stoneSpeed(stone) || 1;
      game.brush = {
        x: stone.x + (stone.vx / sp) * 0.62, y: stone.y + (stone.vy / sp) * 0.62,
        power, ang: Math.atan2(stone.vy, stone.vx),
      };
      game.trail.push({ x: game.brush.x, y: game.brush.y, life: 1, ang: game.brush.ang });
      if (game.trail.length > 260) game.trail.shift();
    } else game.brush = null;
    const events = stepStones(game.stones, dt, game.brush);
    for (const ev of events) if (ev.force) A.clack(ev.force);
    const fastest = Math.max(0, ...game.stones.map(stoneSpeed));
    A.setRinkNoise(fastest, game.brush ? game.brush.power : 0);
    const focus = stone && stone.alive ? stone.x : SHEET.teeX - 2;
    view.camX += (Math.max(8.5, Math.min(24.5, focus + 2.5)) - view.camX) * Math.min(1, dt * 2.6);
    if (!anyMoving(game.stones)) {
      A.setRinkNoise(0, 0);
      game.phase = 'settle'; game.settleTimer = 0.9;
    }
  }
  if (game.phase === 'settle') {
    view.camX += (24 - view.camX) * Math.min(1, dt * 2);
    game.settleTimer -= dt;
    if (game.settleTimer <= 0) finishDelivery();
  }
  if (game.phase === 'endScore') {
    view.camX += (24 - view.camX) * Math.min(1, dt * 2);
    game.settleTimer -= dt;
    if (game.settleTimer <= 0) nextEndOrFinish();
  }
  for (const p of game.trail) p.life -= dt * 0.16;
  game.trail = game.trail.filter(p => p.life > 0);
}

// ---- draw ----------------------------------------------------------------------
function draw() {
  if (game.phase === 'menu') return drawMenu();
  R.drawArena(ctx, view, game.time);
  R.drawSheet(ctx, view);
  R.drawBrushTrail(ctx, view, game.trail);
  const { counting } = scoreEnd(game.stones);
  const shotStone = game.stones.filter(s => s.alive && inHouse(s))
    .sort((a, b) => Math.hypot(a.x - SHEET.teeX, a.y) - Math.hypot(b.x - SHEET.teeX, b.y))[0];
  if (game.phase === 'aim') {
    const weight = PHYSICS.minWeight + game.aim.power * (PHYSICS.maxWeight - PHYSICS.minWeight);
    R.drawAim(ctx, view, game.aim, predictPath(game.aim.aimY, weight, game.aim.spin));
    const ready = makeStone(game.turn, SHEET.hackX, 0);
    ready.angle = game.aim.spin > 0 ? 0.5 : -0.5;
    R.drawStone(ctx, view, ready);
  }
  for (const s of game.stones) {
    if (!s.alive) continue;
    R.drawStone(ctx, view, s, { counting: counting.includes(s), shot: s === shotStone && game.phase !== 'slide' });
  }
  if (game.brush) R.drawSweeper(ctx, view, game.brush, game.turn, game.time);
  R.drawScoreboard(ctx, view, {
    ends: game.ends, end: Math.min(game.end, game.ends), scores: game.scores,
    totals: game.totals, hammer: game.hammer,
    stonesLeft: [leftCount(0), leftCount(1)], turn: game.turn, modeLabel: game.modeLabel,
  });
  R.drawMinimap(ctx, view, game.stones, view.camX);
  if (game.phase === 'aim' && isHuman(game.turn)) {
    R.drawPowerMeter(ctx, view, game.aim.power, game.aim.charging);
    R.drawHint(ctx, view, `${TEAMS[game.turn].name} to throw · turn ${game.aim.spin > 0 ? '↷ clockwise' : '↶ counter'} (A/D) · mouse aims`);
  } else if (game.phase === 'aim') {
    R.drawHint(ctx, view, `Lagoon skip is reading the house…`);
  } else if (game.phase === 'slide' && isHuman(game.turn)) {
    R.drawHint(ctx, view, 'SWEEP! Scrub the mouse / hold SPACE — sweeping stretches the run and holds the line');
  }
  if (game.time < game.bannerUntil && game.phase !== 'aim') {
    R.drawBanner(ctx, view, game.message, game.subMessage);
  } else if (game.time < game.bannerUntil && game.phase === 'aim' && game.delivered === 0) {
    R.drawBanner(ctx, view, game.message, game.subMessage);
  }
}

// ---- screenshot scenes (?shot=cover|aim|score|menu) -----------------------------
function stageShot(name) {
  game.mode = 'ai'; game.ends = 4; game.end = 3; game.hammer = 0;
  game.scores = [[2, 0], [0, 1]]; game.totals = [2, 1];
  game.modeLabel = 'Ember vs Lagoon · League skip';
  const put = (team, x, y, angle) => {
    const s = makeStone(team, x, y); s.delivered = true; s.angle = angle; game.stones.push(s); return s;
  };
  if (name === 'menu') { game.phase = 'menu'; return; }
  game.stones = [];
  put(0, SHEET.teeX - 0.32, 0.38, 0.6);       // Ember shot stone
  put(1, SHEET.teeX + 0.62, -0.55, 2.1);      // Lagoon counter
  put(0, SHEET.teeX - 1.15, -0.95, 1.2);
  put(1, SHEET.teeX - 2.45, 0.72, 0.2);       // guard
  put(0, SHEET.teeX + 1.25, 0.95, 2.8);
  put(1, SHEET.teeX - 0.75, 1.35, 1.7);
  game.delivered = 6; game.turn = 0;
  if (name === 'cover') {
    // Mid-delivery: Ember stone sliding in under the brush, trail behind it.
    const s = put(0, SHEET.teeX - 3.9, -0.55, 0.9);
    s.vx = 1.5; s.vy = 0.22; s.spin = 1;
    game.current = s; game.phase = 'slide'; game.delivered = 7;
    game.brush = { x: s.x + 0.62, y: s.y + 0.1, power: 0.95, ang: 0.14 };
    for (let i = 0; i < 46; i++) {
      game.trail.push({ x: s.x - i * 0.16, y: s.y - i * 0.028 + Math.sin(i * 0.9) * 0.07, life: 1 - i / 60, ang: 0.14 });
    }
    view.camX = 24;
    game.bannerUntil = 0;
  } else if (name === 'aim') {
    game.phase = 'aim'; game.aim = { aimY: -0.55, spin: 1, power: 0.3, charging: true, chargeDir: 1 };
    view.camX = 15.4; view.scale = Math.min(view.width / 34.5, (view.height - 118) / 8.6);
  } else if (name === 'score') {
    game.phase = 'endScore'; view.camX = 24;
    game.scores = [[2, 0], [0, 1], [3, 0]]; game.totals = [5, 1];
    say('Ember scores 3', 'A big end — the house is theirs');
    game.bannerUntil = game.time + 999;
  }
}
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shot || shot === 'menu') update(dt);
  else game.time += dt; // staged scenes hold still for the camera
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
