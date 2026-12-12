// Tiny WebAudio synth: every sound is generated, nothing is loaded.
// The context is created on the first user gesture (browser autoplay rule).

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.025); },
  bump() { tone(90, 0.09, 'square', 0.04); },
  chart() { tone(880, 0.16, 'sine', 0.09); tone(1318, 0.22, 'sine', 0.08, 0.09); },
  key() { tone(659, 0.14, 'triangle', 0.1); tone(988, 0.2, 'triangle', 0.1, 0.1); tone(1318, 0.3, 'sine', 0.09, 0.2); },
  gateClank() { tone(140, 0.18, 'square', 0.06, 0, 70); tone(2200, 0.05, 'square', 0.02); },
  pulse() { tone(520, 0.45, 'sine', 0.07, 0, 1040); },
  peek() { tone(1046, 0.3, 'sine', 0.06, 0, 1568); },
  caught() { tone(392, 0.35, 'sawtooth', 0.09, 0, 147); },
  locked() { tone(220, 0.15, 'square', 0.06); tone(185, 0.2, 'square', 0.06, 0.13); },
  floorClear() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.1, i * 0.12)); },
  victory() { [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, i * 0.15)); },
  gameOver() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sine', 0.1, i * 0.2)); },
};
