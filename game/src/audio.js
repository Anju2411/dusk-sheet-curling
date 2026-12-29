// Synthesised rink sound: stone rumble, granite clack, brush scrub, crowd-free
// arena hush. No audio files, everything is WebAudio.
let ctx = null, master = null, rumbleGain = null, brushGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  const noise = makeNoiseBuffer();
  const rumble = loopNoise(noise, 220); rumbleGain = rumble.gain;
  const brush = loopNoise(noise, 2600); brushGain = brush.gain;
}
function makeNoiseBuffer() {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) { // pinkish
    const white = Math.random() * 2 - 1;
    last = last * 0.94 + white * 0.06;
    data[i] = last * 3.2;
  }
  return buf;
}
function loopNoise(buffer, cutoff) {
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = cutoff;
  const gain = ctx.createGain(); gain.gain.value = 0;
  src.connect(filter); filter.connect(gain); gain.connect(master); src.start();
  return { gain };
}
// speed: fastest stone on the sheet; brushPower 0..1 while sweeping.
export function setRinkNoise(speed, brushPower) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(Math.min(0.5, speed * 0.11), t, 0.08);
  brushGain.gain.setTargetAtTime(brushPower * 0.16, t, 0.05);
}
export function clack(force) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(); osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.min(0.6, 0.12 + force * 0.22), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain); gain.connect(master); osc.start(t); osc.stop(t + 0.18);
}
export function releaseWhoosh() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(); osc.type = 'sine';
  osc.frequency.setValueAtTime(320, t);
  osc.frequency.exponentialRampToValueAtTime(140, t + 0.35);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
  osc.connect(gain); gain.connect(master); osc.start(t); osc.stop(t + 0.42);
}
export function endChime(points) {
  if (!ctx || muted) return;
  const notes = points > 0 ? [523, 659, 784] : [392, 330];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.14;
    const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain); gain.connect(master); osc.start(t); osc.stop(t + 0.52);
  });
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
