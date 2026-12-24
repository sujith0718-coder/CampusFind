/**
 * CampusFind Casebook Audio Engine
 * Pure Web Audio API synthesis — zero external files, tiny, calm, organic archival cues.
 * Respects user mute toggle (persisted in localStorage) and browser autoplay policies.
 */

const SOUND_KEY = 'campusfind_sound_enabled';

let audioCtx = null;

export function isSoundEnabled() {
  try {
    const val = localStorage.getItem(SOUND_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled) {
  try {
    localStorage.setItem(SOUND_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

function getContext() {
  if (typeof window === 'undefined') return null;
  if (!isSoundEnabled()) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Helper: clean soft oscillator tone with organic decay
 */
function playTone(ctx, { freq, endFreq, duration = 0.08, type = 'sine', gain = 0.06, delay = 0 }) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  }

  vol.gain.setValueAtTime(0.0001, start);
  vol.gain.linearRampToValueAtTime(gain, start + 0.008);
  vol.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(vol);
  vol.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/**
 * Helper: subtle filtered noise brush (paper rustle / soft press)
 */
function playNoise(ctx, { duration = 0.09, freq = 1400, q = 0.9, gain = 0.028 }) {
  const sampleCount = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    data[i] = (Math.random() * 2 - 1) * Math.sin((i / sampleCount) * Math.PI);
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;

  const vol = ctx.createGain();
  vol.gain.value = gain;

  source.connect(filter);
  filter.connect(vol);
  vol.connect(ctx.destination);
  source.start();
}

export const sound = {
  /** Soft tactile tap (tabs, FAQ, quick chips) */
  tick() {
    try {
      const ctx = getContext();
      if (!ctx) return;
      playTone(ctx, { freq: 520, endFreq: 260, duration: 0.045, type: 'triangle', gain: 0.045 });
    } catch {
      // ignore
    }
  },

  /** Warm archival paper flip (attaching photo, opening dossier) */
  paper() {
    try {
      const ctx = getContext();
      if (!ctx) return;
      playNoise(ctx, { duration: 0.11, freq: 1650, q: 0.85, gain: 0.032 });
      playTone(ctx, { freq: 340, endFreq: 420, duration: 0.06, type: 'sine', gain: 0.02, delay: 0.02 });
    } catch {
      // ignore
    }
  },

  /** Subtle warm chime when completing a form section */
  check() {
    try {
      const ctx = getContext();
      if (!ctx) return;
      playTone(ctx, { freq: 587.33, duration: 0.14, type: 'sine', gain: 0.042 }); // D5
      playTone(ctx, { freq: 880, duration: 0.2, type: 'sine', gain: 0.032, delay: 0.055 }); // A5
    } catch {
      // ignore
    }
  },

  /** Crisp brass double-click for Copy Reference */
  copy() {
    try {
      const ctx = getContext();
      if (!ctx) return;
      playTone(ctx, { freq: 784, duration: 0.07, type: 'triangle', gain: 0.04 }); // G5
      playTone(ctx, { freq: 1046.5, duration: 0.12, type: 'sine', gain: 0.035, delay: 0.05 }); // C6
    } catch {
      // ignore
    }
  },

  /** Satisfying casebook stamp + warm resolution chord (submit / resolve) */
  stamp() {
    try {
      const ctx = getContext();
      if (!ctx) return;
      // Soft wooden stamp thump
      playTone(ctx, { freq: 140, endFreq: 55, duration: 0.1, type: 'sine', gain: 0.09 });
      playNoise(ctx, { duration: 0.055, freq: 650, q: 1.2, gain: 0.024 });
      // Warm forest/brass chord
      playTone(ctx, { freq: 523.25, duration: 0.34, type: 'sine', gain: 0.042, delay: 0.07 }); // C5
      playTone(ctx, { freq: 659.25, duration: 0.36, type: 'sine', gain: 0.032, delay: 0.12 }); // E5
      playTone(ctx, { freq: 783.99, duration: 0.42, type: 'sine', gain: 0.028, delay: 0.17 }); // G5
    } catch {
      // ignore
    }
  },

  /** Calm muted double-knock for validation errors */
  error() {
    try {
      const ctx = getContext();
      if (!ctx) return;
      playTone(ctx, { freq: 220, endFreq: 165, duration: 0.09, type: 'triangle', gain: 0.05 });
      playTone(ctx, { freq: 185, endFreq: 140, duration: 0.11, type: 'triangle', gain: 0.045, delay: 0.09 });
    } catch {
      // ignore
    }
  },
};

