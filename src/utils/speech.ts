import { setBgmDucked } from './bgm';

// Smart Web Speech API wrapper for Chinese (zh-CN) & English (en-US) kid-friendly narration

let cachedVoices: SpeechSynthesisVoice[] = [];
let globalSpeechRate = 0.9;

export function setGlobalSpeechRate(rate: number) {
  globalSpeechRate = rate;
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

  const preferredNames =
    langPrefix === 'zh'
      ? ['Tingting', 'Meijia', 'Sinji', 'Xiaoxiao', 'Yunxi', 'Google 普通话', 'zh-CN']
      : ['Samantha', 'Karen', 'Moira', 'Daniel', 'Google US English', 'Aria', 'Jenny'];

  for (const name of preferredNames) {
    const found = voices.find(
      (v) =>
        v.lang.toLowerCase().startsWith(langPrefix) &&
        (v.name.includes(name) || v.lang.includes(name))
    );
    if (found) return found;
  }

  return voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) || null;
}

export function stopSpeaking() {
  setBgmDucked(false);
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speak(
  text: string,
  lang: 'zh-CN' | 'en-US' = 'zh-CN',
  options?: { rate?: number; pitch?: number; onEnd?: () => void }
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  setBgmDucked(true);

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = options?.rate ?? globalSpeechRate;
  utterance.pitch = options?.pitch ?? (lang === 'zh-CN' ? 1.08 : 1.05);

  const voice = pickBestVoice(lang === 'zh-CN' ? 'zh' : 'en');
  if (voice) {
    utterance.voice = voice;
  }

  const finish = () => {
    setBgmDucked(false);
    options?.onEnd?.();
  };

  utterance.onend = finish;
  utterance.onerror = finish;

  window.speechSynthesis.speak(utterance);
}

export function speakZh(text: string, options?: { rate?: number; onEnd?: () => void }) {
  speak(text, 'zh-CN', options);
}

export function speakEn(text: string, options?: { rate?: number; onEnd?: () => void }) {
  speak(text, 'en-US', { rate: options?.rate ?? Math.max(0.75, globalSpeechRate - 0.05), onEnd: options?.onEnd });
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}
