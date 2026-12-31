import { loadExtra } from '../store/backup.ts';
import { keys, persist } from '../store/storage.ts';
/**
 * Privacy-first local-only voice recorder & in-memory session playback store.
 * - Separate browser speech recognition may use remote processing.
 * - Blob URLs live only in current page memory and are revoked on clear / refresh.
 * - Dual-track completion counts (voice vs picture card) persist safely in localStorage.
 */

export type SpeakingCompletionMethod = 'voice' | 'picture' | 'self';

export interface SpeakingStepCompletion {
  method: SpeakingCompletionMethod;
  at: string;
}

export type SpeakingProgressMap = Record<string, SpeakingStepCompletion[]>;

export interface SessionSpeakingRecord {
  id: string;
  sceneName: string;
  stepLabel: string;
  targetEnglish: string;
  transcript: string;
  method: SpeakingCompletionMethod;
  verdict: 'complete' | 'retry' | 'unheard';
  audioUrl?: string;
  createdAt: string;
}



// In-memory session-only recordings (cleared automatically on page refresh!)
let sessionRecords: SessionSpeakingRecord[] = [];
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function subscribeSessionSpeakingRecords(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getSessionSpeakingRecords(): SessionSpeakingRecord[] {
  return sessionRecords;
}

export function addSessionSpeakingRecord(rec: Omit<SessionSpeakingRecord, 'id' | 'createdAt'>): SessionSpeakingRecord {
  const entry: SessionSpeakingRecord = {
    ...rec,
    id: `spk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  sessionRecords = [entry, ...sessionRecords];
  if (sessionRecords.length > 15) {
    const dropped = sessionRecords.slice(15);
    dropped.forEach((d) => {
      if (d.audioUrl) URL.revokeObjectURL(d.audioUrl);
    });
    sessionRecords = sessionRecords.slice(0, 15);
  }
  notify();
  return entry;
}

export function clearSessionSpeakingRecords(): void {
  sessionRecords.forEach((r) => {
    if (r.audioUrl) URL.revokeObjectURL(r.audioUrl);
  });
  sessionRecords = [];
  notify();
}

export function loadSpeakingProgress(): SpeakingProgressMap {
  return loadExtra('speaking', {});
}

export function saveSpeakingProgress(progress: SpeakingProgressMap): void {
  persist(keys.speaking, progress);
  notify();
}

export function clearSpeakingProgress(): void {
  persist(keys.speaking, null);
  clearSessionSpeakingRecords();
}

export function getSpeakingStats(progress?: SpeakingProgressMap): {
  voiceSteps: number;
  selfSteps: number;
  pictureSteps: number;
  completedRounds: number;
  totalSteps: number;
} {
  const map = progress ?? loadSpeakingProgress();
  let voiceSteps = 0;
  let selfSteps = 0;
  let pictureSteps = 0;
  let completedRounds = 0;
  for (const steps of Object.values(map)) {
    if (!Array.isArray(steps)) continue;
    if (steps.length >= 3) completedRounds += 1;
    for (const s of steps) {
      if (s.method === 'voice') voiceSteps += 1;
      else if (s.method === 'self') selfSteps += 1;
      else pictureSteps += 1;
    }
  }
  return {
    voiceSteps,
    selfSteps,
    pictureSteps,
    completedRounds,
    totalSteps: voiceSteps + pictureSteps + selfSteps,
  };
}

export function speechRecognizer() {
  const w = window as Window & {
    SpeechRecognition?: new () => SpeechRecognition;
    webkitSpeechRecognition?: new () => SpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}

export interface LocalVoiceCapture {
  stop: () => Promise<string | null>; // returns local ObjectURL for playback
  cancel: () => void;
}

/** Encode mono Float32 PCM buffer into lightweight 16kHz 16-bit WAV Blob */
function encodeMonoWav(input: Float32Array, sampleRate: number): Blob {
  const targetRate = 16000;
  const count = Math.min(Math.floor((input.length * targetRate) / sampleRate), targetRate * 8);
  const buffer = new ArrayBuffer(44 + count * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + count * 2, true);
  writeStr(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, count * 2, true);

  for (let i = 0; i < count; i++) {
    const start = Math.floor((i * sampleRate) / targetRate);
    const end = Math.max(start + 1, Math.floor(((i + 1) * sampleRate) / targetRate));
    let sum = 0;
    for (let j = start; j < end && j < input.length; j++) sum += input[j];
    const sample = Math.max(-1, Math.min(1, sum / (end - start)));
    view.setInt16(44 + i * 2, sample * (sample < 0 ? 32768 : 32767), true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Start local microphone capture (up to 8s) for child self-replay & parent playback.
 * Uses pure browser Web Audio WAV encoding so playback works across iOS Safari, Android Chrome & Desktop!
 */
export async function startLocalVoiceCapture(signal: AbortSignal): Promise<LocalVoiceCapture> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('当前浏览器不支持麦克风录音');
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    video: false,
  });

  const stopTracks = () => stream.getTracks().forEach((track) => track.stop());
  let context: AudioContext | undefined;
  const release = () => {
    signal.removeEventListener('abort', release);
    stopTracks();
    void context?.close().catch(() => {});
  };
  try {
    signal.throwIfAborted();
    signal.addEventListener('abort', release, { once: true });
    const AudioCtx = window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    context = new AudioCtx();
    await context.resume();
    signal.throwIfAborted();
    return createCapture(context, stream, release);
  } catch (err) {
    release();
    throw err;
  }
}

function createCapture(ctx: AudioContext, stream: MediaStream, release: () => void): LocalVoiceCapture {
  const source = ctx.createMediaStreamSource(stream);
  const processor = ctx.createScriptProcessor(4096, 1, 1);
  const mute = ctx.createGain();
  mute.gain.value = 0;

  const chunks: Float32Array[] = [];
  let totalLen = 0;
  let closed = false;

  processor.onaudioprocess = (ev) => {
    if (closed || totalLen > ctx.sampleRate * 8.1) return;
    const data = ev.inputBuffer.getChannelData(0).slice();
    chunks.push(data);
    totalLen += data.length;
  };

  source.connect(processor);
  processor.connect(mute);
  mute.connect(ctx.destination);

  const cleanup = () => {
    closed = true;
    try {
      processor.disconnect();
      source.disconnect();
      mute.disconnect();
    } catch {
      // ignore
    }
    release();
  };

  return {
    cancel() {
      if (!closed) cleanup();
    },
    async stop() {
      if (closed) return null;
      const rate = ctx.sampleRate;
      cleanup();
      if (totalLen < rate * 0.15) return null;
      const merged = new Float32Array(totalLen);
      let offset = 0;
      for (const ch of chunks) {
        merged.set(ch, offset);
        offset += ch.length;
      }
      const wavBlob = encodeMonoWav(merged, rate);
      return URL.createObjectURL(wavBlob);
    },
  };
}
