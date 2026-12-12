// Every sound is synthesised live with WebAudio — no audio files.
// A soft night drone under the garden, chimes for treasure, a cold
// shiver when a wisp draws near, and a small fanfare at the gate.

let ctx = null;
let master = null;
let muted = false;
let droneNodes = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  ctx = new AudioCtor();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startDrone();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() { return muted; }

function startDrone() {
  if (!ctx || droneNodes) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const oscA = ctx.createOscillator();
  oscA.type = 'sine';
  oscA.frequency.value = 110;
  const oscB = ctx.createOscillator();
  oscB.type = 'triangle';
  oscB.frequency.value = 164.8;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.014;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  oscA.start(); oscB.start(); lfo.start();
  droneNodes = { gain, oscA, oscB, lfo };
}

function tone(freq, { type = 'sine', seconds = 0.18, volume = 0.16, delay = 0, slideTo = null } = {}) {
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

function noiseBurst({ seconds = 0.12, volume = 0.08, delay = 0, lowpass = 900 } = {}) {
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(start);
}

export const sfx = {
  step() { noiseBurst({ seconds: 0.05, volume: 0.022, lowpass: 520 }); },
  bump() { tone(92, { type: 'triangle', seconds: 0.09, volume: 0.07, slideTo: 64 }); },
  chalk() { noiseBurst({ seconds: 0.09, volume: 0.05, lowpass: 2400 }); },
  ping() { tone(1180, { seconds: 0.5, volume: 0.09, slideTo: 1560 }); tone(590, { seconds: 0.4, volume: 0.05, delay: 0.05 }); },
  gem() { tone(1320, { seconds: 0.16, volume: 0.11 }); tone(1760, { seconds: 0.22, volume: 0.09, delay: 0.06 }); },
  key() { [880, 1108, 1318, 1760].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.24, volume: 0.12, delay: i * 0.07 })); },
  oil() { tone(520, { type: 'triangle', seconds: 0.3, volume: 0.1, slideTo: 780 }); noiseBurst({ seconds: 0.2, volume: 0.03, lowpass: 1600 }); },
  heart() { tone(659, { seconds: 0.2, volume: 0.11 }); tone(988, { seconds: 0.3, volume: 0.1, delay: 0.1 }); },
  hurt() { tone(340, { type: 'sawtooth', seconds: 0.32, volume: 0.09, slideTo: 150 }); noiseBurst({ seconds: 0.2, volume: 0.07, lowpass: 700 }); },
  wispNear() { tone(1960, { seconds: 0.34, volume: 0.028, slideTo: 1470 }); },
  gateLocked() { tone(196, { type: 'square', seconds: 0.14, volume: 0.05 }); tone(185, { type: 'square', seconds: 0.18, volume: 0.05, delay: 0.13 }); },
  gateOpen() { [523, 659, 784, 1046].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.4, volume: 0.13, delay: i * 0.09 })); },
  clear() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.5, volume: 0.13, delay: i * 0.11 })); },
  win() { [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.62, volume: 0.14, delay: i * 0.14 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.5, volume: 0.12, delay: i * 0.16 })); },
};
