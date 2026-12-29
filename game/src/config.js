// Sheet geometry, teams and tuning for Dusk Sheet Curling.
// The sheet runs left to right: hack at x=0, the house centred on the tee.
export const SHEET = {
  length: 32,          // hack to back boards, in sheet units
  halfWidth: 2.6,      // centre line to side line
  hackX: 1.2,
  hogX: 21.4,          // a stone must fully cross this to stay in play
  teeX: 27.4,
  backX: 29.5,         // stones past this are out
  houseRings: [1.83, 1.22, 0.61, 0.18],
  stoneR: 0.19,
};
export const TEAMS = [
  { id: 0, name: 'Ember', short: 'EMB', stone: '#e2543e', dark: '#8f2f20', light: '#ffb59d', brush: '#ffd166' },
  { id: 1, name: 'Lagoon', short: 'LAG', stone: '#1f8a9e', dark: '#0f5563', light: '#a5e6ef', brush: '#7fe3f0' },
];
export const RULES = {
  stonesPerEnd: 8,     // per team, as in the real game
  endsChoices: [4, 6, 8],
  guardProtectedUntil: 4, // free-guard zone: no removing guards in the first 4 deliveries
};
export const PHYSICS = {
  friction: 0.155,     // ice deceleration, units/s^2
  sweptFriction: 0.52, // sweeping multiplier: the stone runs farther
  sweptCurl: 0.3,      // sweeping also holds the line straighter
  curlAccel: 0.030,    // sideways pull at low speed, grows as the stone slows
  restitution: 0.92,   // stone-on-stone liveliness
  stopSpeed: 0.035,
  minWeight: 2.35,     // softest delivery speed
  maxWeight: 5.1,      // heaviest takeout weight
};
export const WEIGHT_WORDS = [
  [2.75, 'guard weight'], [3.15, 'draw weight'], [3.55, 'firm draw'],
  [4.0, 'hit weight'], [4.55, 'takeout weight'], [9, 'peel weight'],
];
export function weightWord(speed) {
  for (const [cap, word] of WEIGHT_WORDS) if (speed <= cap) return word;
  return 'peel weight';
}
