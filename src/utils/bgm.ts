// Gentle sunlit kalimba / music-box pentatonic BGM synthesized via Web Audio API.
// Zero external audio assets, soft volume, and automatically ducks when voice narration speaks.

let bgmCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let loopTimer: number | null = null;
let isBgmEnabled = false;
let isDucked = false;
let quietReading = false;

export function setQuietReading(quiet: boolean) {
  quietReading = quiet;
  setBgmDucked(isDucked);
}
let stepIdx = 0;

// Warm, soothing C-major pentatonic music-box melody (Hz)
const MELODY: (number | null)[] = [
  523.25, 659.25, 783.99, 659.25,
  587.33, 659.25, 523.25, null,
  440.0, 523.25, 659.25, 587.33,
  523.25, null, 392.0, null,
  523.25, 659.25, 880.0, 783.99,
  659.25, 587.33, 523.25, null,
  440.0, 587.33, 659.25, 523.25,
  523.25, null, null, null,
];

// Soft companion bass notes every 4 beats
const BASS: Record<number, number> = {
  0: 261.63,
  4: 293.66,
  8: 220.0,
  12: 196.0,
  16: 261.63,
  20: 293.66,
  24: 220.0,
  28: 261.63,
};

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!bgmCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    bgmCtx = new AudioCtx();
    masterGain = bgmCtx.createGain();
    masterGain.gain.value = 0.036;
    masterGain.connect(bgmCtx.destination);
  }
  if (bgmCtx.state === 'suspended') {
    bgmCtx.resume().catch(() => {});
  }
  return bgmCtx;
}

function playKalimbaNote(freq: number, duration: number, gainScale = 1) {
  if (!bgmCtx || !masterGain || document.visibilityState !== 'visible') return;
  const now = bgmCtx.currentTime;

  const osc = bgmCtx.createOscillator();
  const noteGain = bgmCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  noteGain.gain.setValueAtTime(0.0001, now);
  noteGain.gain.exponentialRampToValueAtTime(0.75 * gainScale, now + 0.03);
  noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(noteGain);
  noteGain.connect(masterGain);

  osc.start(now);
  osc.stop(now + duration + 0.05);
}

function tickNote() {
  if (quietReading || !isBgmEnabled || document.visibilityState !== 'visible') return;
  const ctx = ensureContext();
  if (!ctx) return;

  const idx = stepIdx % MELODY.length;
  const note = MELODY[idx];
  if (note) {
    playKalimbaNote(note, 0.9, 1);
  }
  const bass = BASS[idx];
  if (bass) {
    playKalimbaNote(bass, 1.5, 0.45);
  }
  stepIdx += 1;
}

export function setBgmEnabled(enabled: boolean) {
  isBgmEnabled = enabled;
  if (typeof window === 'undefined') return;

  if (enabled) {
    ensureContext();
    if (loopTimer === null) {
      tickNote();
      loopTimer = window.setInterval(tickNote, 620);
    }
  } else {
    if (loopTimer !== null) {
      window.clearInterval(loopTimer);
      loopTimer = null;
    }
  }
}

export function setBgmDucked(ducked: boolean) {
  isDucked = ducked;
  if (!bgmCtx || !masterGain) return;
  const now = bgmCtx.currentTime;
  const target = quietReading ? 0 : isDucked ? 0.011 : 0.036;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setTargetAtTime(target, now, 0.12);
}

export function unlockBgmOnGesture() {
  if (isBgmEnabled) {
    ensureContext();
  }
}
