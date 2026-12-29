// The AI skip: reads the house, picks a call (draw, guard, freeze, takeout),
// then throws it with human error scaled by difficulty.
import { SHEET, PHYSICS } from './config.js';
import { distanceToTee, inHouse, inFreeGuardZone, predictPath } from './physics.js';

export const DIFFICULTY = {
  club: { label: 'Club night', aimError: 0.30, weightError: 0.14 },
  league: { label: 'League skip', aimError: 0.17, weightError: 0.08 },
  champion: { label: 'Champion', aimError: 0.09, weightError: 0.045 },
};

// Find the aim line + weight whose empty-sheet rest lands nearest a target point,
// trying both turns. Coarse search, then one refinement pass.
export function solveShot(targetX, targetY) {
  let best = null;
  for (const spin of [1, -1]) {
    for (let aimY = -2.2; aimY <= 2.2; aimY += 0.22) {
      for (let w = PHYSICS.minWeight; w <= PHYSICS.maxWeight; w += 0.14) {
        const { rest, alive } = predictPath(aimY, w, spin);
        if (!alive) continue;
        const err = Math.hypot(rest.x - targetX, rest.y - targetY);
        if (!best || err < best.err) best = { aimY, weight: w, spin, err };
      }
    }
  }
  for (let aimY = best.aimY - 0.2; aimY <= best.aimY + 0.2; aimY += 0.04) {
    for (let w = best.weight - 0.12; w <= best.weight + 0.12; w += 0.03) {
      const { rest, alive } = predictPath(aimY, w, best.spin);
      if (!alive) continue;
      const err = Math.hypot(rest.x - targetX, rest.y - targetY);
      if (err < best.err) best = { aimY, weight: w, spin: best.spin, err };
    }
  }
  return best;
}

// Choose the call. state: {stones, team, stonesLeft (incl. this), hammer, delivered}
export function chooseCall(state) {
  const { stones, team, stonesLeft, hammer, delivered } = state;
  const mine = stones.filter(s => s.alive && s.team === team);
  const theirs = stones.filter(s => s.alive && s.team !== team);
  const theirBest = theirs.filter(inHouse).sort((a, b) => distanceToTee(a) - distanceToTee(b))[0];
  const myBest = mine.filter(inHouse).sort((a, b) => distanceToTee(a) - distanceToTee(b))[0];
  const counting = myBest && (!theirBest || distanceToTee(myBest) < distanceToTee(theirBest));
  const lastStone = stonesLeft === 1;

  // Behind in the house: hit their shot stone if it is reachable.
  if (theirBest && !counting) {
    const guarded = theirs.some(s => inFreeGuardZone(s) && Math.abs(s.y - theirBest.y) < 0.5);
    if ((!guarded || lastStone) && (delivered >= 6 || distanceToTee(theirBest) < 0.45)) {
      return { call: 'takeout', target: theirBest, say: 'Takeout on the shot stone' };
    }
    if (!guarded) {
      return { call: 'draw', target: { x: SHEET.teeX - 0.15, y: -theirBest.y * 0.8 }, say: 'Draw to out-count them' };
    }
    return { call: 'draw', target: { x: SHEET.teeX + 0.55, y: -theirBest.y * 0.7 }, say: 'Draw around the guard, back of the house' };
  }
  // Counting with hammer late: guard the shot stone.
  if (counting && hammer && stonesLeft <= 3 && myBest) {
    return { call: 'guard', target: { x: SHEET.teeX - 2.6, y: myBest.y }, say: 'Guard up, protect the shot' };
  }
  // Counting without hammer: add a second counter, split the house.
  if (counting && myBest) {
    const side = myBest.y >= 0 ? -0.85 : 0.85;
    return { call: 'draw', target: { x: SHEET.teeX - 0.35, y: side }, say: 'Split the house, second counter' };
  }
  // Empty house: with hammer late, blank is fine — still draw to the button area
  // unless it is the last stone and a blank keeps hammer for a bigger end.
  if (lastStone && hammer && !theirBest && state.end < state.ends) {
    return { call: 'blank', target: { x: SHEET.backX + 1, y: 0 }, say: 'Blank the end, keep the hammer' };
  }
  if (delivered < 4 && hammer) {
    return { call: 'guard', target: { x: SHEET.teeX - 3.1, y: (delivered % 2 ? 0.75 : -0.75) }, say: 'Corner guard, build the end' };
  }
  return { call: 'draw', target: { x: SHEET.teeX - 0.25, y: delivered % 2 ? 0.55 : -0.55 }, say: 'Draw to the four-foot' };
}

// Turn a call into an actual delivery with error. Takeouts aim through the
// target stone at hit weight; draws/guards solve for the rest position.
export function planDelivery(state, difficulty, rng) {
  const { call, target, say } = chooseCall(state);
  let shot;
  if (call === 'takeout') {
    // At hit weight the stone barely curls, so aim straight through the target.
    const spin = target.y >= 0 ? -1 : 1;
    shot = { aimY: target.y, weight: 4.35, spin };
  } else if (call === 'blank') {
    shot = { aimY: 0, weight: 4.9, spin: 1 };
  } else {
    shot = solveShot(target.x, target.y);
  }
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  shot.aimY += gauss() * difficulty.aimError;
  shot.weight = Math.min(PHYSICS.maxWeight, Math.max(PHYSICS.minWeight,
    shot.weight + gauss() * difficulty.weightError));
  return { ...shot, call, say };
}
