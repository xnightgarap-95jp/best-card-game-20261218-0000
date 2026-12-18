// Ember Ledger — sound from oscillators only; no audio files, no network.
// Every cue is a short pitched blip whose shape matches the action:
// a rising snap for a played card, a low thud for damage, a small
// arpeggio for the win. The mute toggle silences the whole module.

let context = null;
let muted = false;

function ensureContext() {
  if (context === null) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(frequency, seconds, type, volume, delaySeconds = 0, slideTo = null) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delaySeconds;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo !== null) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.02);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

// Card leaves the hand: a quick upward snap.
export function playCardSound() {
  tone(320, 0.12, 'triangle', 0.16, 0, 640);
}

// Card dealt into a hand: soft paper tick.
export function dealSound(index) {
  tone(520 + index * 40, 0.07, 'sine', 0.08);
}

// Lane damage lands: low thud under a crackle.
export function damageSound(amount) {
  tone(120, 0.28, 'sawtooth', 0.14, 0, 55);
  tone(900, 0.06, 'square', 0.05, 0.02, 300);
  if (amount >= 6) tone(80, 0.4, 'sine', 0.2, 0.05, 40);
}

// Round won on points: two-note chime.
export function roundSound() {
  tone(660, 0.14, 'triangle', 0.12);
  tone(880, 0.2, 'triangle', 0.12, 0.12);
}

// Match won: a rising four-note flourish.
export function winSound() {
  [523, 659, 784, 1047].forEach((note, i) => tone(note, 0.34, 'triangle', 0.16, i * 0.14));
  tone(1319, 0.6, 'sine', 0.12, 0.58);
}

// Match lost: the same shape, falling.
export function lossSound() {
  [392, 330, 262, 196].forEach((note, i) => tone(note, 0.36, 'triangle', 0.14, i * 0.16));
}
