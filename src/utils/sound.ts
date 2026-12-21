// Warm, gentle Web Audio API sound effects (marimba / wooden chime aesthetic)
let audioCtx: AudioContext | null = null;
let soundEnabledFlag = true;

export function setSoundEnabled(enabled: boolean) {
  soundEnabledFlag = enabled;
}

function getCtx(): AudioContext | null {
  if (!soundEnabledFlag || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  startOffset = 0,
  volume = 0.14,
  type: OscillatorType = 'sine'
) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTap() {
  playTone(523.25, 0.09, 0, 0.08, 'triangle');
}

export function playSuccess() {
  // Warm C major pentatonic chime
  playTone(523.25, 0.16, 0, 0.12, 'triangle');
  playTone(659.25, 0.18, 0.08, 0.12, 'triangle');
  playTone(783.99, 0.28, 0.16, 0.14, 'sine');
}

export function playTryAgain() {
  // Soft, non-punishing wooden boop
  playTone(330, 0.14, 0, 0.08, 'sine');
  playTone(293.66, 0.18, 0.09, 0.07, 'sine');
}

export function playStarCollect() {
  playTone(587.33, 0.14, 0, 0.11, 'sine');
  playTone(880.0, 0.22, 0.07, 0.12, 'triangle');
  playTone(1174.66, 0.3, 0.14, 0.1, 'sine');
}

export function playCelebration() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, 0.26, idx * 0.085, 0.13, 'triangle');
  });
}

export function playPageFlip() {
  playTone(440, 0.07, 0, 0.05, 'sine');
  playTone(554.37, 0.09, 0.04, 0.05, 'sine');
}
