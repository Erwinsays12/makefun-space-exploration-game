// Astral Tide — sound, synthesised with WebAudio. No audio files ship with the
// game: every blip is an oscillator, started on a player gesture so browsers allow it.

let ctx = null;
let muted = false;

function audio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// One short tone: frequency, seconds, wave shape, volume.
export function blip(freq, dur = 0.12, type = 'sine', gain = 0.06) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

export const sfx = {
  scan() { blip(880, 0.18, 'sine', 0.05); blip(1320, 0.22, 'sine', 0.03); },
  surveyTick() { blip(520, 0.06, 'triangle', 0.04); },
  discovered() { blip(523, 0.14, 'sine', 0.06); setTimeout(() => blip(784, 0.2, 'sine', 0.06), 120); },
  docked() { blip(392, 0.16, 'triangle', 0.05); setTimeout(() => blip(523, 0.2, 'triangle', 0.05), 140); },
  hit() { blip(90, 0.25, 'square', 0.09); },
  alarm() { blip(220, 0.3, 'sawtooth', 0.05); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'sine', 0.06), i * 140)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'triangle', 0.05), i * 160)); },
};

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}
