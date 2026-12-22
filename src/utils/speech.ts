import { setBgmDucked } from './bgm';

// Cross-platform Web Speech API wrapper (iOS Safari, Android Chrome, macOS/Windows)
// Fixes: utterance GC cutoff, cancel-before-speak swallowing, paused queue stuck state,
// stale onerror firing onEnd, and missing onend in mobile WebViews.

let cachedVoices: SpeechSynthesisVoice[] = [];
let globalSpeechRate = 0.9;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let speakSeq = 0;
let watchdogTimer: number | null = null;
let keepAliveTimer: number | null = null;

export function setGlobalSpeechRate(rate: number) {
  globalSpeechRate = rate;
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

function pickBestVoice(langPrefix: 'zh' | 'en'): SpeechSynthesisVoice | null {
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

  // Prefer localService voices (most reliable on iOS/macOS/Android without network lag)
  const localPool = pool.filter((v) => v.localService);
  const searchPool = localPool.length > 0 ? localPool : pool;

  const preferredNames =
    langPrefix === 'zh'
      ? ['Tingting', 'Ting-Ting', 'Xiaoxiao', 'Yunxi', 'Google 普通话', 'Li-Mu', 'Yu-shu']
      : ['Samantha', 'Karen', 'Moira', 'Daniel', 'Google US English', 'Aria', 'Jenny'];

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

export function speak(
  text: string,
  lang: 'zh-CN' | 'en-US' = 'zh-CN',
  options?: { rate?: number; pitch?: number; onEnd?: () => void }
) {
  const cleanText = text.trim();
  if (!cleanText || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return;
  }

  const mySeq = ++speakSeq;
  clearTimers();
  activeUtterance = null;

  const synth = window.speechSynthesis;

  const startUtterance = () => {
    if (mySeq !== speakSeq) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = lang;
    utterance.rate = options?.rate ?? globalSpeechRate;
    utterance.pitch = options?.pitch ?? (lang === 'zh-CN' ? 1.05 : 1.02);
    utterance.volume = 1;

    const voice = pickBestVoice(lang === 'zh-CN' ? 'zh' : 'en');
    if (voice) {
      utterance.voice = voice;
    }

    // Retain strong reference so Chrome/iOS Safari doesn't GC mid-utterance
    activeUtterance = utterance;
    setBgmDucked(true);

    let finished = false;
    const done = (notifyCaller: boolean) => {
      if (finished) return;
      finished = true;
      clearTimers();
      if (mySeq === speakSeq) {
        activeUtterance = null;
        setBgmDucked(false);
        if (notifyCaller) {
          options?.onEnd?.();
        }
      }
    };

    utterance.onend = () => done(true);
    utterance.onerror = (ev) => {
      // Do NOT trigger onEnd callbacks when intentionally canceled/interrupted by a new speak()
      const err = ev.error;
      const wasCanceled = err === 'canceled' || err === 'interrupted';
      done(!wasCanceled);
    };

    // Safety watchdog: if mobile WebView/WeChat silently swallows speech without firing onend,
    // gracefully restore UI state so buttons never stay stuck on "正在朗读..."
    const estimatedMs = Math.max(4000, cleanText.length * 420 + 2500);
    watchdogTimer = window.setTimeout(() => {
      done(true);
    }, estimatedMs);

    // Workaround for Chrome desktop/Android 15s speechSynthesis pause bug on longer story pages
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
      if (synth.paused) {
        synth.resume();
      }
      synth.speak(utterance);
    } catch {
      done(true);
    }
  };

  // Only cancel if something is actively speaking/pending; when canceling, wait 1 short tick
  // so Chrome/Safari doesn't swallow the newly queued utterance.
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

export function speakZh(text: string, options?: { rate?: number; onEnd?: () => void }) {
  speak(text, 'zh-CN', options);
}

export function speakEn(text: string, options?: { rate?: number; onEnd?: () => void }) {
  speak(text, 'en-US', {
    rate: options?.rate ?? Math.max(0.75, globalSpeechRate - 0.05),
    onEnd: options?.onEnd,
  });
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isWeChatBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /MicroMessenger/i.test(navigator.userAgent);
}
