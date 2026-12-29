// Canvas renderer: dusk arena, pebbled ice, the house, granite stones,
// brush trails, a full-sheet minimap and the traditional scoreboard.
import { SHEET, TEAMS, weightWord } from './config.js';
import { distanceToTee, inHouse } from './physics.js';

export function makeView(width, height) {
  const scale = Math.min(width / 17.5, (height - 118) / 8.6);
  return { width, height, scale, camX: 24, hudH: 64, footH: 54 };
}
export function toScreen(view, x, y) {
  return [
    view.width / 2 + (x - view.camX) * view.scale,
    view.hudH + (view.height - view.hudH - view.footH) / 2 + y * view.scale,
  ];
}
export function toWorld(view, px, py) {
  return {
    x: view.camX + (px - view.width / 2) / view.scale,
    y: (py - view.hudH - (view.height - view.hudH - view.footH) / 2) / view.scale,
  };
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// Deterministic speckle so the ice pebble never shimmers between frames.
function hash(n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }

export function drawArena(ctx, view, time) {
  const g = ctx.createLinearGradient(0, 0, 0, view.height);
  g.addColorStop(0, '#141b33'); g.addColorStop(0.55, '#1d2748'); g.addColorStop(1, '#101527');
  ctx.fillStyle = g; ctx.fillRect(0, 0, view.width, view.height);
  // Crowd: rows of dusk-lit heads beyond the boards.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 90; i++) {
      const x = (i / 90) * view.width + hash(i * 7 + row) * 8;
      const y = view.hudH + 8 + row * 13 + Math.sin(time * 1.4 + i) * 1.2;
      ctx.fillStyle = ['#3a4670', '#4a3a5e', '#5e4a3a', '#33506b'][Math.floor(hash(i + row * 31) * 4)];
      ctx.beginPath(); ctx.arc(x, y, 4.4, 0, 6.29); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255,183,120,0.10)';
  ctx.fillRect(0, view.hudH + 44, view.width, 3);
  ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,205,160,0.75)';
  ctx.fillText('D U S K   S H E E T   C U R L I N G   C L U B', view.width / 2, view.hudH + 40);
}

export function drawSheet(ctx, view) {
  const [x0, yTop] = toScreen(view, -1.6, -SHEET.halfWidth - 0.55);
  const [x1, yBot] = toScreen(view, SHEET.length + 0.6, SHEET.halfWidth + 0.55);
  const ice = ctx.createLinearGradient(0, yTop, 0, yBot);
  ice.addColorStop(0, '#dceef7'); ice.addColorStop(0.5, '#f2f9fd'); ice.addColorStop(1, '#d4e8f4');
  ctx.fillStyle = '#0d1226'; rr(ctx, x0 - 8, yTop - 8, x1 - x0 + 16, yBot - yTop + 16, 14); ctx.fill();
  ctx.fillStyle = ice; rr(ctx, x0, yTop, x1 - x0, yBot - yTop, 10); ctx.fill();
  ctx.save(); rr(ctx, x0, yTop, x1 - x0, yBot - yTop, 10); ctx.clip();
  // Pebble: the frozen droplets real curling ice is sprayed with.
  ctx.fillStyle = 'rgba(140,180,210,0.35)';
  for (let i = 0; i < 700; i++) {
    const wx = hash(i * 3) * 34 - 1.5, wy = hash(i * 3 + 1) * 6.4 - 3.2;
    const [px, py] = toScreen(view, wx, wy);
    if (px < -4 || px > view.width + 4) continue;
    ctx.fillRect(px, py, 1.6, 1.6);
  }
  const line = (wx, color, width, dash = []) => {
    const [px] = toScreen(view, wx, 0);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(px, yTop); ctx.lineTo(px, yBot); ctx.stroke(); ctx.setLineDash([]);
  };
  // House rings, painted under the ice.
  const [teePx, teePy] = toScreen(view, SHEET.teeX, 0);
  const ringColors = ['#2e6fb7', '#f4f8fb', '#c63b2e', '#f4f8fb'];
  SHEET.houseRings.forEach((r, i) => {
    ctx.fillStyle = ringColors[i];
    ctx.beginPath(); ctx.arc(teePx, teePy, r * view.scale, 0, 6.29); ctx.fill();
  });
  line(SHEET.hogX, '#c63b2e', 5);
  line(SHEET.teeX, 'rgba(30,60,90,0.55)', 2);
  line(SHEET.backX, 'rgba(30,60,90,0.55)', 2);
  line(SHEET.hackX - 0.7, 'rgba(30,60,90,0.4)', 2);
  // Centre line and side lines.
  const [, cy] = toScreen(view, 0, 0);
  ctx.strokeStyle = 'rgba(30,60,90,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke();
  for (const side of [-SHEET.halfWidth, SHEET.halfWidth]) {
    const [, sy] = toScreen(view, 0, side);
    ctx.strokeStyle = 'rgba(30,60,90,0.5)';
    ctx.beginPath(); ctx.moveTo(x0, sy); ctx.lineTo(x1, sy); ctx.stroke();
  }
  // The hack: rubber foothold the delivery slides from.
  const [hackPx, hackPy] = toScreen(view, SHEET.hackX - 0.55, 0);
  ctx.fillStyle = '#26324d'; rr(ctx, hackPx - 7, hackPy - 26, 14, 52, 5); ctx.fill();
  ctx.fillStyle = '#f0b35e'; rr(ctx, hackPx - 7, hackPy - 26, 14, 8, 4); ctx.fill();
  ctx.restore();
  // Labels a first-time viewer can learn the sheet from.
  ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,40,70,0.65)';
  const [hogPx] = toScreen(view, SHEET.hogX, 0);
  if (hogPx > 30 && hogPx < view.width - 30) ctx.fillText('HOG LINE', hogPx, yBot - 8);
  ctx.fillText('THE HOUSE', teePx, yTop + 16);
}

export function drawBrushTrail(ctx, view, trail) {
  // Frost streaks the brush leaves: wide, pale, fading behind the stone.
  for (const p of trail) {
    const [px, py] = toScreen(view, p.x, p.y);
    ctx.fillStyle = `rgba(110,175,225,${0.38 * p.life})`;
    ctx.beginPath(); ctx.ellipse(px, py, 20 * p.life + 6, 9 * p.life + 4, p.ang, 0, 6.29); ctx.fill();
  }
}

export function drawStone(ctx, view, s, opts = {}) {
  const [px, py] = toScreen(view, s.x, s.y);
  const r = SHEET.stoneR * view.scale;
  const team = TEAMS[s.team];
  ctx.fillStyle = 'rgba(20,40,70,0.28)';
  ctx.beginPath(); ctx.ellipse(px + 3, py + r * 0.55, r * 1.02, r * 0.42, 0, 0, 6.29); ctx.fill();
  const body = ctx.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.15, px, py, r);
  body.addColorStop(0, '#9fb2c4'); body.addColorStop(0.65, '#5d7186'); body.addColorStop(1, '#33465c');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(px, py, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(15,25,40,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Running band and the coloured handle, turned by the stone's spin.
  ctx.strokeStyle = 'rgba(230,242,250,0.5)'; ctx.lineWidth = r * 0.16;
  ctx.beginPath(); ctx.arc(px, py, r * 0.78, 0, 6.29); ctx.stroke();
  ctx.save(); ctx.translate(px, py); ctx.rotate(s.angle);
  ctx.fillStyle = team.stone; rr(ctx, -r * 0.72, -r * 0.20, r * 1.44, r * 0.40, r * 0.2); ctx.fill();
  ctx.fillStyle = team.dark; rr(ctx, -r * 0.72, -r * 0.20, r * 1.44, r * 0.14, r * 0.07); ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.17, 0, 6.29); ctx.fill();
  ctx.restore();
  if (opts.counting) {
    ctx.strokeStyle = 'rgba(255,196,64,0.95)'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]); ctx.lineDashOffset = -performance.now() / 60;
    ctx.beginPath(); ctx.arc(px, py, r + 6, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
  }
  if (opts.shot) {
    ctx.fillStyle = '#ffc440'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('★ SHOT', px, py - r - 12);
  }
}

export function drawSweeper(ctx, view, brush, team, time) {
  if (!brush) return;
  const [px, py] = toScreen(view, brush.x, brush.y);
  const scrub = Math.sin(time * 26) * 10 * brush.power;
  // Brush head scrubbing side to side ahead of the stone.
  ctx.save(); ctx.translate(px, py + scrub * 0.4); ctx.rotate(brush.ang + Math.PI / 2);
  ctx.fillStyle = TEAMS[team].brush; rr(ctx, -26, -6, 52, 12, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = -3; i <= 3; i++) ctx.fillRect(i * 7 - 1, 5, 2, 6);
  ctx.restore();
  // Handle up to the sweeper's hands, and a simple curler leaning into it.
  const hx = px - 46, hy = py - 58 + scrub * 0.2;
  ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.strokeStyle = TEAMS[team].dark; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - 12, hy + 34); ctx.stroke(); // torso
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(hx - 12, hy + 34); ctx.lineTo(hx - 30, hy + 62); ctx.stroke(); // legs
  ctx.beginPath(); ctx.moveTo(hx - 12, hy + 34); ctx.lineTo(hx + 4, hy + 60); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(hx + 3, hy - 9, 9, 0, 6.29); ctx.fill();
  ctx.fillStyle = TEAMS[team].stone;
  ctx.beginPath(); ctx.arc(hx + 3, hy - 12, 9, Math.PI, 6.29); ctx.fill(); // cap
}

export function drawAim(ctx, view, aim, ghost) {
  // Ghost path: where this weight and turn would finish on an empty sheet.
  ctx.fillStyle = 'rgba(255,196,64,0.85)';
  ghost.path.forEach((p, i) => {
    if (i % 2) return;
    const [px, py] = toScreen(view, p.x, p.y);
    ctx.beginPath(); ctx.arc(px, py, 3.2, 0, 6.29); ctx.fill();
  });
  const [rx, ry] = toScreen(view, ghost.rest.x, ghost.rest.y);
  ctx.strokeStyle = '#ffc440'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(rx, ry, SHEET.stoneR * view.scale, 0, 6.29); ctx.stroke();
  ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe1a1';
  ctx.fillText('rest', rx, ry - SHEET.stoneR * view.scale - 8);
  // The skip's broom: the target the thrower aims at.
  const [bx, by] = toScreen(view, SHEET.teeX, aim.aimY);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 34, by - 52); ctx.stroke();
  ctx.fillStyle = '#ffd166'; rr(ctx, bx - 20, by - 5, 40, 10, 4); ctx.fill();
}

export function drawPowerMeter(ctx, view, power, charging) {
  const w = 340, x = view.width / 2 - w / 2, y = view.height - view.footH + 12;
  ctx.fillStyle = 'rgba(10,16,34,0.78)'; rr(ctx, x - 12, y - 22, w + 24, 52, 10); ctx.fill();
  ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#cfe3f5';
  const speed = 2.35 + power * (5.1 - 2.35);
  ctx.fillText(charging ? `WEIGHT — ${weightWord(speed)}` : 'HOLD mouse / SPACE to set the weight, release to deliver', x, y - 8);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57c785'); grad.addColorStop(0.45, '#ffd166'); grad.addColorStop(1, '#e2543e');
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(ctx, x, y, w, 14, 7); ctx.fill();
  ctx.fillStyle = grad; rr(ctx, x, y, Math.max(14, w * power), 14, 7); ctx.fill();
  // Draw-weight tick: the weight that reaches the tee on this ice.
  const drawAt = x + w * ((2.85 - 2.35) / (5.1 - 2.35));
  ctx.fillStyle = '#fff'; ctx.fillRect(drawAt - 1, y - 4, 2, 22);
  ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('tee', drawAt, y + 26);
}

export function drawScoreboard(ctx, view, game) {
  const { ends, end, scores, totals, hammer, stonesLeft, turn } = game;
  ctx.fillStyle = 'rgba(9,14,30,0.92)'; ctx.fillRect(0, 0, view.width, view.hudH);
  ctx.fillStyle = 'rgba(255,183,120,0.5)'; ctx.fillRect(0, view.hudH - 2, view.width, 2);
  ctx.textAlign = 'left'; ctx.font = '800 19px system-ui, sans-serif'; ctx.fillStyle = '#ffe7c4';
  ctx.fillText('DUSK SHEET', 16, 27);
  ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = '#9db8d6';
  ctx.fillText(game.modeLabel, 16, 47);
  // Traditional ends table in the middle.
  const cellW = 34, tableW = (ends + 2) * cellW, tx = view.width / 2 - tableW / 2;
  ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (let e = 0; e < ends; e++) {
    ctx.fillStyle = e + 1 === end ? '#ffd166' : '#7e97b5';
    ctx.fillText(String(e + 1), tx + (e + 1) * cellW + cellW / 2, 16);
  }
  ctx.fillStyle = '#7e97b5'; ctx.fillText('TOT', tx + (ends + 1) * cellW + cellW / 2, 16);
  TEAMS.forEach((team, t) => {
    const y = 36 + t * 20;
    ctx.textAlign = 'left'; ctx.font = '800 13px system-ui, sans-serif'; ctx.fillStyle = team.light;
    ctx.fillText(team.short, tx - 6, y);
    if (hammer === t) { ctx.fillStyle = '#ffd166'; ctx.fillText('🔨', tx - 34, y); }
    ctx.textAlign = 'center'; ctx.font = '700 14px system-ui, sans-serif';
    for (let e = 0; e < ends; e++) {
      const v = scores[e] ? scores[e][t] : null;
      ctx.fillStyle = v === null ? 'rgba(255,255,255,0.25)' : (v > 0 ? '#fff' : '#8fa9c4');
      ctx.fillText(v === null ? '·' : String(v), tx + (e + 1) * cellW + cellW / 2, y);
    }
    ctx.fillStyle = '#ffd166'; ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(String(totals[t]), tx + (ends + 1) * cellW + cellW / 2, y);
  });
  // Right: end, hammer, stones remaining as pips.
  ctx.textAlign = 'right'; ctx.font = '800 16px system-ui, sans-serif'; ctx.fillStyle = '#fff';
  ctx.fillText(`END ${end} / ${ends}`, view.width - 16, 26);
  ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = '#9db8d6';
  ctx.fillText(`hammer: ${TEAMS[hammer].name}`, view.width - 16, 44);
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 8; i++) {
      const px = view.width - 16 - i * 15, py = 54 - t * 0; // one row, turn team only below
      if (t === turn) {
        ctx.fillStyle = i < stonesLeft[turn] ? TEAMS[turn].stone : 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(px, py, 5, 0, 6.29); ctx.fill();
      }
    }
  }
}

export function drawMinimap(ctx, view, stones, camX) {
  const w = 430, h = 46, x = 16, y = view.height - view.footH + 4;
  ctx.fillStyle = 'rgba(9,14,30,0.8)'; rr(ctx, x - 6, y - 16, w + 12, h + 24, 10); ctx.fill();
  ctx.font = '700 10px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#9db8d6';
  ctx.fillText('FULL SHEET', x, y - 5);
  const mx = wx => x + ((wx + 1.6) / (SHEET.length + 2.2)) * w;
  const my = wy => y + h / 2 + (wy / (SHEET.halfWidth + 0.55)) * (h / 2);
  ctx.fillStyle = '#dceef7'; rr(ctx, x, y, w, h, 6); ctx.fill();
  const [teePx, teePy] = [mx(SHEET.teeX), my(0)];
  ['#2e6fb7', '#f4f8fb', '#c63b2e'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(teePx, teePy, [15, 10, 5][i], 0, 6.29); ctx.fill();
  });
  ctx.strokeStyle = '#c63b2e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(mx(SHEET.hogX), y); ctx.lineTo(mx(SHEET.hogX), y + h); ctx.stroke();
  for (const s of stones) {
    if (!s.alive) continue;
    ctx.fillStyle = TEAMS[s.team].stone;
    ctx.beginPath(); ctx.arc(mx(s.x), my(s.y), 4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // Camera window marker.
  ctx.strokeStyle = 'rgba(255,209,102,0.8)'; ctx.lineWidth = 1.5;
  const half = (view.width / view.scale) / 2;
  rr(ctx, mx(camX - half), y + 2, mx(camX + half) - mx(camX - half), h - 4, 4); ctx.stroke();
}

export function drawBanner(ctx, view, title, sub, color = '#ffe7c4') {
  ctx.fillStyle = 'rgba(8,12,26,0.55)';
  ctx.fillRect(0, view.height * 0.36, view.width, 96);
  ctx.textAlign = 'center';
  ctx.font = '800 38px system-ui, sans-serif'; ctx.fillStyle = color;
  ctx.fillText(title, view.width / 2, view.height * 0.36 + 46);
  ctx.font = '600 17px system-ui, sans-serif'; ctx.fillStyle = '#cfe3f5';
  ctx.fillText(sub, view.width / 2, view.height * 0.36 + 76);
}

export function drawHint(ctx, view, text) {
  ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(207,227,245,0.9)';
  ctx.fillText(text, view.width - 16, view.height - 14);
}
export { inHouse, distanceToTee };
