import { isPaused } from './activity';
import { setBgmDucked } from './bgm';
import { assetUrl } from './asset';
import { homeAudio } from '../data/courseIndex';

let clips = homeAudio;
export async function loadCourseAudio() {
  if (clips !== homeAudio) return;
  try {
    clips = (await import('../data/audioManifest')).AUDIO_MANIFEST;
  } catch {
    // A missing index must not prevent reading a lesson with system speech.
    console.warn('课程音频索引加载失败，将使用系统朗读');
  }
}

// Dual-engine kid-friendly speech player:
// 1. Primary: Pre-generated static AAC (.m4a) clips played via HTML5 <audio>
//    -> 100% works in WeChat (iOS & Android), iOS Safari, Android Chrome, and Desktop!
// 2. Fallback: Web Speech API (speechSynthesis) for dynamic/AI-generated text.

let cachedVoices: SpeechSynthesisVoice[] = [];
let globalSpeechRate = 0.9;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let sharedAudio: HTMLAudioElement | null = null;
let speakSeq = 0;
let watchdogTimer: number | null = null;
let keepAliveTimer: number | null = null;

export function setGlobalSpeechRate(rate: number) {
  globalSpeechRate = rate;
}

function getSharedAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = 'auto';
    sharedAudio.setAttribute('playsinline', 'true');
    sharedAudio.setAttribute('webkit-playsinline', 'true');
  }
  return sharedAudio;
}

function clearTimers() {
  if (watchdogTimer !== null) {
    window.clearTimeout(watchdogTimer);
    watchdogTimer = null;
  }
  if (keepAliveTimer !== null) {
    window.clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    cachedVoices = voices;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadVoices();
  };
}

function pickBestVoice(langPrefix: 'zh' | 'en', preferred?: string): SpeechSynthesisVoice | null {
  const voices = loadVoices();
  if (!voices.length) return null;

  const isMatch = (v: SpeechSynthesisVoice) => {
    const l = v.lang.toLowerCase().replace('_', '-');
    if (langPrefix === 'zh') {
      return l === 'zh-cn' || l.startsWith('zh-hans') || l === 'cmn-hans-cn';
    }
    return l === 'en-us' || l === 'en-gb' || l.startsWith('en-');
  };

  const candidates = voices.filter(isMatch);
  const pool =
    candidates.length > 0
      ? candidates
      : voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));

  if (!pool.length) return null;

  const localPool = pool.filter((v) => v.localService);
  const searchPool = localPool.length > 0 ? localPool : pool;

  const preferredNames =
    langPrefix === 'zh'
      ? ['Yunxia', 'Xiaoxiao', 'Xiaoyi', 'Tingting', 'Ting-Ting', 'Google 普通话', 'Li-Mu', 'Yu-shu']
      : ['Aria', 'Jenny', 'Ana', 'Samantha', 'Karen', 'Google US English'];

  if (preferred) preferredNames.unshift(preferred);
  for (const name of preferredNames) {
    const found = searchPool.find((v) => v.name.includes(name));
    if (found) return found;
  }

  return searchPool[0] || null;
}

export function stopSpeaking() {
  speakSeq += 1;
  clearTimers();
  activeUtterance = null;
  setBgmDucked(false);

  if (sharedAudio) {
    try {
      sharedAudio.onended = null;
      sharedAudio.onerror = null;
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    } catch {
      // Ignore
    }
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore browser quirks
    }
  }
}

interface SpeechOptions {
  rate?: number;
  pitch?: number;
  storyClip?: string;
  voice?: string;
  volume?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onUnavailable?: () => void;
}

function speakViaWebSpeech(
  cleanText: string,
  lang: 'zh-CN' | 'en-US',
  mySeq: number,
  options?: SpeechOptions
) {
  if (typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    setBgmDucked(false);
    (options?.onUnavailable ?? options?.onEnd)?.();
    return;
  }

  const synth = window.speechSynthesis;

  const startUtterance = () => {
    if (mySeq !== speakSeq) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = lang;
    utterance.rate = options?.rate ?? globalSpeechRate;
    utterance.pitch = options?.pitch ?? (lang === 'zh-CN' ? 1.05 : 1.02);
    utterance.volume = options?.volume ?? 1;

    const voice = pickBestVoice(lang === 'zh-CN' ? 'zh' : 'en', options?.voice);
    if (voice) {
      utterance.voice = voice;
    }

    activeUtterance = utterance;
    setBgmDucked(true);

    let finished = false;
    const done = (notifyCaller: boolean, failed = false) => {
      if (finished || mySeq !== speakSeq) return;
      finished = true;
      clearTimers();
      if (mySeq === speakSeq) {
        activeUtterance = null;
        setBgmDucked(false);
        if (failed && options?.onUnavailable) options.onUnavailable();
        else if (notifyCaller) {
          options?.onEnd?.();
        }
      }
    };

    utterance.onstart = () => {
      if (mySeq === speakSeq) options?.onStart?.();
    };
    utterance.onend = () => done(true);
    utterance.onerror = (ev) => {
      const err = ev.error;
      const wasCanceled = err === 'canceled' || err === 'interrupted';
      done(!wasCanceled, true);
    };

    const estimatedMs = Math.max(4000, cleanText.length * 420 + 2500);
    watchdogTimer = window.setTimeout(() => done(true,true), estimatedMs);

    keepAliveTimer = window.setInterval(() => {
      if (mySeq !== speakSeq) {
        clearTimers();
        return;
      }
      if (synth.speaking && !synth.paused) {
        try {
          synth.resume();
        } catch {
          // Ignore
        }
      }
    }, 5000);

    try {
      if (synth.paused) synth.resume();
      synth.speak(utterance);
    } catch {
      done(true,true);
    }
  };

  if (synth.speaking || synth.pending) {
    try {
      synth.cancel();
    } catch {
      // Ignore
    }
    window.setTimeout(startUtterance, 50);
  } else {
    startUtterance();
  }
}

export function speak(
  text: string,
  lang: 'zh-CN' | 'en-US' = 'zh-CN',
  options?: SpeechOptions
) {
  if (typeof document !== 'undefined' && isPaused()) return;
  const cleanText = text.trim();
  if (!cleanText || typeof window === 'undefined') {
    options?.onEnd?.();
    return;
  }

  // Stop any previous audio cleanly
  const mySeq = ++speakSeq;
  clearTimers();
  activeUtterance = null;
  if (sharedAudio) {
    try {
      sharedAudio.onended = null;
      sharedAudio.onerror = null;
      sharedAudio.pause();
    } catch {
      // Ignore
    }
  }
  if ('speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore
    }
  }

  // Keep online playback synchronous with the user gesture.
  const manifestFile = options?.storyClip ?? clips[`${lang}|${cleanText}`];
  const audio = manifestFile ? getSharedAudio() : null;

  if (!manifestFile || !audio) {
    speakViaWebSpeech(cleanText, lang, mySeq, options);
    return;
  }
  const src = assetUrl(`/audio/${manifestFile}`);
  const playClip = () => {
    setBgmDucked(true);
    let finished = false;
    const done = (notifyCaller: boolean, failed = false) => {
      if (finished || mySeq !== speakSeq) return;
      finished = true;
      clearTimers();
      if (mySeq === speakSeq) {
        setBgmDucked(false);
        if (failed && options?.onUnavailable) options.onUnavailable();
        else if (notifyCaller) {
          options?.onEnd?.();
        }
      }
    };

    audio.src = src;
    audio.volume = options?.volume ?? 1;
    audio.playbackRate = options?.storyClip && options.rate ? options.rate : (options?.rate ?? globalSpeechRate) < 0.85 ? 0.88 : 1.0;
    audio.onplaying = () => {
      if (mySeq === speakSeq) options?.onStart?.();
    };
    audio.onended = () => done(true);
    audio.onerror = () => {
      // Fallback to Web Speech API if static file fails to load
      if (mySeq === speakSeq && !finished) {
        finished = true;
        clearTimers();
        speakViaWebSpeech(cleanText, lang, mySeq, options);
      }
    };

    const estimatedMs = Math.max(5000, cleanText.length * 500 + 3000);
    watchdogTimer = window.setTimeout(() => done(true,true), estimatedMs);

    audio.play().catch(() => {
      // Autoplay blocked or unsupported -> fallback cleanly
      if (mySeq === speakSeq && !finished) {
        finished = true;
        clearTimers();
        speakViaWebSpeech(cleanText, lang, mySeq, options);
      }
    });
  };
  if (navigator.onLine !== false) {
    playClip();
    return;
  }
  // The offline shell contains the index but not the optional audio pack.
  // A new question or a background transition can cancel a pending lookup.
  const offline = async () => {
    let cached = false;
    try {
      cached = !!navigator.serviceWorker?.controller && !!(await window.caches.match(src));
    } catch { /* Storage may be unavailable in private browsing. */ }
    if (mySeq !== speakSeq || isPaused()) return;
    if (cached) playClip();
    else speakViaWebSpeech(cleanText, lang, mySeq, options);
  };
  void offline();
}

export function speakZh(text: string, options?: { rate?: number; onStart?: () => void; onEnd?: () => void }) {
  speak(text, 'zh-CN', options);
}

export function speakEn(text: string, options?: { rate?: number; onStart?: () => void; onEnd?: () => void }) {
  speak(text, 'en-US', {
    rate: options?.rate ?? Math.max(0.75, globalSpeechRate - 0.05),
    onStart: options?.onStart,
    onEnd: options?.onEnd,
  });
}

/**
 * EN -> brief ZH meaning -> EN sandwich immersion cadence (0.9x English + Yunxia Chinese hint).
 * Automatically aborts cleanly if stopSpeaking() or another speak() is called mid-sequence!
 */
export function speakEnZhEn(
  enText: string,
  zhHint?: string,
  options?: { sandwich?: boolean; onStart?: () => void; onEnd?: () => void }
) {
  const sandwich = options?.sandwich ?? true;
  if (!sandwich || !zhHint?.trim()) {
    speakEn(enText, { rate: 0.86, onStart: options?.onStart, onEnd: options?.onEnd });
    return;
  }

  let cancelled = false;
  let stepTimer: number | null = null;
  const startToken = speakSeq + 1;

  const isStillCurrent = () => !cancelled && speakSeq >= startToken;

  speakEn(enText, {
    rate: 0.86,
    onStart: options?.onStart,
    onEnd: () => {
      if (!isStillCurrent() || speakSeq !== startToken) {
        cancelled = true;
        return;
      }
      stepTimer = window.setTimeout(() => {
        if (cancelled || speakSeq !== startToken) return;
        const zhSeq = speakSeq + 1;
        speakZh(zhHint, {
          onEnd: () => {
            if (cancelled || speakSeq !== zhSeq) return;
            stepTimer = window.setTimeout(() => {
              if (cancelled || speakSeq !== zhSeq) return;
              speakEn(enText, {
                rate: 0.86,
                onEnd: () => {
                  if (stepTimer) window.clearTimeout(stepTimer);
                  options?.onEnd?.();
                },
              });
            }, 160);
          },
        });
      }, 160);
    },
  });
}

export function isSpeechSupported(): boolean {
  return true;
}

export function isWeChatBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /MicroMessenger/i.test(navigator.userAgent);
}
