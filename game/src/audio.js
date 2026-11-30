// Blacktide — all sound is synthesised with WebAudio. One clear job: no
// audio files, no network, every boom, splash and chime is built here.

let ctx = null;
let muted = false;
let started = false;

export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  started = true;
  return !!ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() { return muted; }

function noiseBuffer(duration) {
  const len = Math.floor(ctx.sampleRate * duration);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function playNoise(duration, filterFreq, gain, when = 0) {
  if (!ctx || muted || !started) return;
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(duration);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
  src.stop(t + duration);
}

function playTone(freq, duration, type, gain, slideTo = null, when = 0) {
  if (!ctx || muted || !started) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

export const sfx = {
  cannon() { playNoise(0.5, 320, 0.5); playTone(90, 0.4, 'sine', 0.5, 40); },
  enemyCannon() { playNoise(0.4, 260, 0.25); playTone(70, 0.35, 'sine', 0.25, 38); },
  splash() { playNoise(0.35, 900, 0.22); },
  hit() { playNoise(0.25, 500, 0.4); playTone(160, 0.18, 'square', 0.12, 90); },
  coin() { playTone(880, 0.12, 'sine', 0.18); playTone(1318, 0.2, 'sine', 0.15, null, 0.09); },
  pickup() { playTone(523, 0.12, 'triangle', 0.2); playTone(784, 0.18, 'triangle', 0.18, null, 0.08); },
  sink() { playNoise(0.9, 200, 0.4); playTone(220, 0.8, 'sine', 0.25, 50); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.35, 'triangle', 0.22, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => playTone(f, 0.4, 'triangle', 0.2, null, i * 0.16)); },
  dig() { playNoise(0.3, 700, 0.3); playTone(300, 0.2, 'square', 0.08, 180); },
};
