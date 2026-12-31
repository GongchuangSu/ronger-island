import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Headphones,
  Image as ImageIcon,
  Mic,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  THEATER_COLORS,
  THEATER_COMMON_SPEECH,
  THEATER_SCENES,
  createTheaterSteps,
  getSceneById,
  judgeTheaterTranscript,
  type TheaterColorDef,
  type TheaterSceneId,
  type TheaterStepChoice,
} from '../data/speakingTheaterData';
import {
  addSessionSpeakingRecord,
  getSpeakingStats,
  hasMicConsent,
  loadSpeakingProgress,
  saveSpeakingProgress,
  setMicConsentGranted,
  startLocalVoiceCapture,
  type LocalVoiceCapture,
  type SpeakingCompletionMethod,
  type SpeakingProgressMap,
} from '../utils/voiceRecorder';
import { useApp } from '../store/AppContext';
import { playCelebration, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakEn, speakEnZhEn, stopSpeaking } from '../utils/speech';

export type RongrongMood = 'idle' | 'wave' | 'speaking' | 'listening' | 'thinking' | 'celebrate';

/** Cute SVG colored cup or gift box prop for Picnic & Toy Shop scenes */
const ColoredContainerArt: React.FC<{
  kind: 'cup' | 'box';
  color: TheaterColorDef;
  className?: string;
}> = ({ kind, color, className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    <ellipse cx="50" cy="89" rx="28" ry="5" fill="rgba(31,45,58,0.12)" />
    {kind === 'cup' ? (
      <>
        <path
          d="M72 41h7c17 0 16 28-1 28h-8"
          fill="none"
          stroke={color.fill}
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path d="M22 33h52l-5 44c-2 13-38 13-41 0Z" fill={color.fill} />
        <ellipse cx="48" cy="33" rx="26" ry="8" fill={color.light} />
        <path d="M34 48l2.5 22" stroke="rgba(255,255,255,0.55)" strokeWidth="5" strokeLinecap="round" />
      </>
    ) : (
      <>
        <rect x="20" y="38" width="60" height="46" rx="10" fill={color.fill} />
        <rect x="15" y="28" width="70" height="15" rx="6" fill={color.light} stroke={color.fill} strokeWidth="2.5" />
        <rect x="44" y="28" width="12" height="56" fill="#FFFDF7" opacity="0.88" />
        <path d="M50 28c-9-13-22-9-16 0s16 0 16 0Z" fill="#FFFDF7" stroke={color.fill} strokeWidth="2.5" />
        <path d="M50 28c9-13 22-9 16 0s-16 0-16 0Z" fill="#FFFDF7" stroke={color.fill} strokeWidth="2.5" />
      </>
    )}
  </svg>
);

/** Animated 6-Mood Fluffy Bunny Mascot「绒绒」 */
const RongrongPuppet: React.FC<{ mood: RongrongMood; onWave: () => void }> = ({ mood, onWave }) => {
  const moodLabel: Record<RongrongMood, string> = {
    idle: '绒绒正在等你开口',
    wave: '绒绒挥手打招呼',
    speaking: '绒绒正在示范英语',
    listening: '绒绒竖起耳朵认真听',
    thinking: '绒绒正在思考',
    celebrate: '绒绒开心地鼓掌庆祝',
  };

  const wrapperCls =
    mood === 'celebrate'
      ? 'rongrong-celebrate'
      : mood === 'listening'
        ? 'rongrong-listening'
        : mood === 'speaking'
          ? 'rongrong-speaking rongrong-idle'
          : mood === 'wave'
            ? 'rongrong-wave rongrong-idle'
            : 'rongrong-idle';

  return (
    <button
      type="button"
      onClick={onWave}
      title="点绒绒打个招呼"
      aria-label={moodLabel[mood]}
      className="relative group cursor-pointer focus:outline-none select-none shrink-0"
    >
      {/* Listening acoustic halo */}
      {mood === 'listening' && (
        <span className="pointer-events-none absolute -inset-2 rounded-full border-4 border-[#F59E0B]/45 animate-ping" />
      )}
      {/* Celebration sparkles */}
      {mood === 'celebrate' && (
        <>
          <span className="pointer-events-none absolute -top-2 -left-1 text-lg animate-bounce">✨</span>
          <span className="pointer-events-none absolute -top-3 right-0 text-lg animate-bounce">⭐</span>
        </>
      )}

      <svg viewBox="0 0 120 132" className={`w-28 h-32 sm:w-32 sm:h-36 drop-shadow-sm ${wrapperCls}`}>
        {/* Soft shadow */}
        <ellipse cx="60" cy="124" rx="34" ry="6" fill="rgba(31,45,58,0.12)" />

        {/* Left & Right Articulated Bunny Ears */}
        <g className="rongrong-ear-l">
          <ellipse cx="44" cy="30" rx="11" ry="26" transform="rotate(-11 44 30)" fill="#FFFDF9" stroke="#E5DAC8" strokeWidth="2.5" />
          <ellipse cx="44" cy="31" rx="5.5" ry="17" transform="rotate(-11 44 31)" fill="#F9B8C4" />
        </g>
        <g className="rongrong-ear-r">
          <ellipse cx="76" cy="30" rx="11" ry="26" transform="rotate(11 76 30)" fill="#FFFDF9" stroke="#E5DAC8" strokeWidth="2.5" />
          <ellipse cx="76" cy="31" rx="5.5" ry="17" transform="rotate(11 76 31)" fill="#F9B8C4" />
        </g>

        {/* Body */}
        <ellipse cx="60" cy="105" rx="26" ry="21" fill="#FFFDF9" stroke="#E5DAC8" strokeWidth="2.5" />
        {/* Left Paw */}
        <ellipse cx="36" cy="104" rx="8" ry="6" transform="rotate(-18 36 104)" fill="#FFFDF9" stroke="#E5DAC8" strokeWidth="2.2" />
        {/* Right Waving Paw */}
        <g className="rongrong-paw-r">
          <ellipse
            cx="85"
            cy={mood === 'celebrate' || mood === 'wave' ? 92 : 104}
            rx="8"
            ry="6"
            transform={mood === 'celebrate' || mood === 'wave' ? 'rotate(-36 85 92)' : 'rotate(18 85 104)'}
            fill="#FFFDF9"
            stroke="#E5DAC8"
            strokeWidth="2.2"
          />
        </g>

        {/* Emerald Scarf */}
        <path d="M39 93c8 7 34 7 42 0l-3 10c-9 5-27 5-36 0Z" fill="#248F5F" />
        <path d="M66 98l10 12-7 3-8-11Z" fill="#1C754D" />

        {/* Fluffy Head */}
        <ellipse cx="60" cy="72" rx="31" ry="26" fill="#FFFDF9" stroke="#E5DAC8" strokeWidth="2.5" />

        {/* Rosy Cheeks */}
        <ellipse cx="40" cy="78" rx="6" ry="3.8" fill="#FCA5A5" opacity="0.6" />
        <ellipse cx="80" cy="78" rx="6" ry="3.8" fill="#FCA5A5" opacity="0.6" />

        {/* Eyes */}
        {mood === 'celebrate' ? (
          <>
            <path d="M43 70q5-6 10 0" fill="none" stroke="#1F2D3A" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M67 70q5-6 10 0" fill="none" stroke="#1F2D3A" strokeWidth="3.2" strokeLinecap="round" />
          </>
        ) : (
          <>
            <g className="rongrong-eye">
              <circle cx="48" cy="69" r="4.4" fill="#1F2D3A" />
              <circle cx="46.5" cy="67.5" r="1.5" fill="#FFFFFF" />
            </g>
            <g className="rongrong-eye">
              <circle cx="72" cy="69" r="4.4" fill="#1F2D3A" />
              <circle cx="70.5" cy="67.5" r="1.5" fill="#FFFFFF" />
            </g>
          </>
        )}

        {/* Cute Pink Nose */}
        <ellipse cx="60" cy="77" rx="3.8" ry="2.6" fill="#F472B6" />

        {/* Animated Mouth */}
        <g className="rongrong-mouth">
          {mood === 'speaking' || mood === 'celebrate' ? (
            <ellipse cx="60" cy="86" rx="5.5" ry="4.5" fill="#E05A5A" />
          ) : mood === 'listening' ? (
            <circle cx="60" cy="85" r="3" fill="#E05A5A" />
          ) : (
            <path
              d="M54 83q6 5 12 0"
              fill="none"
              stroke="#6B4F4B"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          )}
        </g>
      </svg>

      {/* Live Mood Pill */}
      <span
        className={`mt-0.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black shadow-2xs ${
          mood === 'listening'
            ? 'bg-[#FEF3C7] text-[#B45309]'
            : mood === 'celebrate'
              ? 'bg-[#ECF9F2] text-[#1C754D]'
              : mood === 'speaking'
                ? 'bg-[#EBF6FF] text-[#1D5B99]'
                : 'bg-[#FFFDF7] text-[#526475] border border-[#E6DFD1]'
        }`}
      >
        {mood === 'listening'
          ? '👂 认真倾听中'
          : mood === 'speaking'
            ? '🔊 示范发音中'
            : mood === 'celebrate'
              ? '🎉 太棒啦！'
              : mood === 'thinking'
                ? '💭 辨认中…'
                : '🐰 点绒绒问好'}
      </span>
    </button>
  );
};

export const SpeakingTheater: React.FC = () => {
  const { awardStars, recordEnglishWordLearned, triggerConfetti } = useApp();

  const [sceneId, setSceneId] = useState<TheaterSceneId>('picnic');
  const scene = useMemo(() => getSceneById(sceneId), [sceneId]);

  const [itemId, setItemId] = useState<string>(THEATER_SCENES[0].items[0].id);
  const [colorId, setColorId] = useState<TheaterColorDef['id']>('blue');
  const [sandwichMode, setSandwichMode] = useState<boolean>(true); // EN -> ZH -> EN

  const [progress, setProgress] = useState<SpeakingProgressMap>(loadSpeakingProgress);
  const [phase, setPhase] = useState<'ready' | 'recording' | 'thinking' | 'success'>('ready');
  const [isSpeakingAudio, setIsSpeakingAudio] = useState(false);
  const [waving, setWaving] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [showCards, setShowCards] = useState(false);
  const [feedback, setFeedback] = useState<{ en: string; zh: string; ok?: boolean } | null>(null);
  const [lastAudioUrl, setLastAudioUrl] = useState<string | null>(null);
  const [selfPracticeReady, setSelfPracticeReady] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [consentOpen, setConsentOpen] = useState(false);

  const captureRef = useRef<LocalVoiceCapture | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const heardTextRef = useRef<string>('');
  const recordTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const waveTimerRef = useRef<number | null>(null);

  const steps = useMemo(
    () => createTheaterSteps(sceneId, itemId, colorId),
    [sceneId, itemId, colorId]
  );

  const roundKey = `${sceneId}/${itemId}/${colorId}`;
  const completedSteps = progress[roundKey] || [];
  const activeIdx = completedSteps.length;
  const roundDone = activeIdx >= 3;
  const currentStep = steps[Math.min(activeIdx, 2)];

  const stats = useMemo(() => getSpeakingStats(progress), [progress]);
  const selectedColorObj = useMemo(
    () => THEATER_COLORS.find((c) => c.id === colorId) || THEATER_COLORS[0],
    [colorId]
  );
  const selectedItemObj = useMemo(
    () => scene.items.find((i) => i.id === itemId) || scene.items[0],
    [scene, itemId]
  );

  const speechRecAvailable = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognition;
      webkitSpeechRecognition?: new () => SpeechRecognition;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  const mood: RongrongMood =
    phase === 'success' || roundDone
      ? 'celebrate'
      : phase === 'recording'
        ? 'listening'
        : phase === 'thinking'
          ? 'thinking'
          : waving
            ? 'wave'
            : isSpeakingAudio
              ? 'speaking'
              : 'idle';

  const cleanupRecordingHandles = () => {
    if (recordTimerRef.current) {
      window.clearTimeout(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (tickTimerRef.current) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (captureRef.current) {
      captureRef.current.cancel();
      captureRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopSpeaking();
      cleanupRecordingHandles();
      if (waveTimerRef.current) window.clearTimeout(waveTimerRef.current);
    };
  }, []);

  const resetRoundInteraction = () => {
    stopSpeaking();
    cleanupRecordingHandles();
    setPhase('ready');
    setIsSpeakingAudio(false);
    setAttempts(0);
    setFeedback(null);
    setSelfPracticeReady(false);
    setSeconds(0);
  };

  const playDemo = (enText: string, zhHint?: string) => {
    playTap();
    speakEnZhEn(enText, zhHint, {
      sandwich: sandwichMode,
      onStart: () => setIsSpeakingAudio(true),
      onEnd: () => setIsSpeakingAudio(false),
    });
  };

  const handleWaveRongrong = () => {
    if (phase === 'recording') return;
    playTap();
    setWaving(true);
    if (waveTimerRef.current) window.clearTimeout(waveTimerRef.current);
    waveTimerRef.current = window.setTimeout(() => setWaving(false), 2600);
    speakEn(scene.introEn, {
      rate: 0.86,
      onStart: () => setIsSpeakingAudio(true),
      onEnd: () => setIsSpeakingAudio(false),
    });
    setFeedback({ en: scene.introEn, zh: scene.introZh });
  };

  const switchScene = (nextSceneId: TheaterSceneId) => {
    if (nextSceneId === sceneId) return;
    resetRoundInteraction();
    const nextScene = getSceneById(nextSceneId);
    setSceneId(nextSceneId);
    setItemId(nextScene.items[0].id);
    setShowCards(false);
    playTap();
    speakEn(nextScene.introEn, {
      rate: 0.86,
      onStart: () => setIsSpeakingAudio(true),
      onEnd: () => setIsSpeakingAudio(false),
    });
  };

  const pickItem = (nextItemId: string) => {
    resetRoundInteraction();
    setItemId(nextItemId);
    const nextItem = scene.items.find((i) => i.id === nextItemId);
    if (nextItem) {
      speakEnZhEn(nextItem.english, nextItem.chinese, {
        sandwich: sandwichMode,
        onStart: () => setIsSpeakingAudio(true),
        onEnd: () => setIsSpeakingAudio(false),
      });
    }
  };

  const pickColor = (nextColorId: TheaterColorDef['id']) => {
    resetRoundInteraction();
    setColorId(nextColorId);
    const nextColor = THEATER_COLORS.find((c) => c.id === nextColorId);
    if (nextColor) {
      speakEnZhEn(nextColor.english, nextColor.chinese, {
        sandwich: sandwichMode,
        onStart: () => setIsSpeakingAudio(true),
        onEnd: () => setIsSpeakingAudio(false),
      });
    }
  };

  const completeCurrentStep = (
    method: SpeakingCompletionMethod,
    transcriptText: string,
    audioUrl?: string
  ) => {
    if (roundDone) return;
    const isFinalStep = activeIdx === 2;
    const nextList = [
      ...completedSteps,
      { method, at: new Date().toISOString() },
    ].slice(0, 3);
    const nextProgress = { ...progress, [roundKey]: nextList };
    setProgress(nextProgress);
    saveSpeakingProgress(nextProgress);

    recordEnglishWordLearned(currentStep.targetItem.id);
    addSessionSpeakingRecord({
      sceneName: scene.name,
      stepLabel: `第 ${currentStep.number} 步 · ${currentStep.titleZh}`,
      targetEnglish: currentStep.english,
      transcript: transcriptText,
      method,
      verdict: 'complete',
      audioUrl,
    });

    setPhase('success');
    setAttempts(0);
    setSelfPracticeReady(false);

    if (isFinalStep) {
      playCelebration();
      triggerConfetti();
      awardStars(
        method === 'voice' ? 3 : 2,
        `完成英语情景任务「${scene.name} · ${currentStep.english}」！`
      );
      setFeedback({
        en: scene.finishEn,
        zh: `${scene.finishZh}（+${method === 'voice' ? 3 : 2} ⭐）`,
        ok: true,
      });
      speakEn(scene.finishEn, {
        rate: 0.88,
        onStart: () => setIsSpeakingAudio(true),
        onEnd: () => setIsSpeakingAudio(false),
      });
    } else {
      playSuccess();
      setFeedback({
        en: THEATER_COMMON_SPEECH.completeEn,
        zh:
          method === 'voice'
            ? `绒绒听懂啦！准备好进入第 ${activeIdx + 2} 步吧！`
            : `选对图卡啦！也可以大声跟读一句 “${currentStep.english}” 哦！`,
        ok: true,
      });
      speakEn(THEATER_COMMON_SPEECH.completeEn, {
        rate: 0.88,
        onStart: () => setIsSpeakingAudio(true),
        onEnd: () => setIsSpeakingAudio(false),
      });
      window.setTimeout(() => {
        setPhase((p) => (p === 'success' ? 'ready' : p));
      }, 1250);
    }
  };

  const finishRecordingAndJudge = async () => {
    if (recordTimerRef.current) {
      window.clearTimeout(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (tickTimerRef.current) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }

    setPhase('thinking');

    // Stop SpeechRecognition gracefully so final transcript flushes
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      await new Promise((r) => window.setTimeout(r, 220));
      recognitionRef.current = null;
    }

    let audioUrl: string | undefined;
    if (captureRef.current) {
      try {
        const url = await captureRef.current.stop();
        if (url) {
          audioUrl = url;
          setLastAudioUrl(url);
        }
      } catch {
        // ignore
      }
      captureRef.current = null;
    }

    const heard = heardTextRef.current.trim();

    // Case 1: Browser does NOT support live SpeechRecognition (e.g. WeChat built-in browser)
    if (!speechRecAvailable) {
      setPhase('ready');
      setSelfPracticeReady(true);
      setFeedback({
        en: `Nice try! Listen to your voice: "${currentStep.english}"`,
        zh: audioUrl
          ? '录好啦！点下方「回听我的发音」听听自己读得像不像，满意就点「我读完啦过关」哦！'
          : '当前浏览器不支持实时听写，可以大声读完后点「我读完啦过关」或使用图卡！',
        ok: true,
      });
      return;
    }

    // Case 2: Live SpeechRecognition available -> run kid-friendly task judge!
    const judged = judgeTheaterTranscript(currentStep, heard);
    if (judged.verdict === 'complete') {
      completeCurrentStep('voice', heard || currentStep.english, audioUrl);
    } else {
      playTryAgain();
      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      if (nextAttempts >= 2) {
        setShowCards(true);
      }
      addSessionSpeakingRecord({
        sceneName: scene.name,
        stepLabel: `第 ${currentStep.number} 步 · ${currentStep.titleZh}`,
        targetEnglish: currentStep.english,
        transcript: heard || '（未识别到语音）',
        method: 'voice',
        verdict: judged.verdict,
        audioUrl,
      });
      setPhase('ready');
      setFeedback({
        en:
          judged.verdict === 'unheard'
            ? THEATER_COMMON_SPEECH.unheardEn
            : THEATER_COMMON_SPEECH.retryEn,
        zh: judged.tipZh,
        ok: false,
      });
      speakEn(currentStep.english, {
        rate: 0.84,
        onStart: () => setIsSpeakingAudio(true),
        onEnd: () => setIsSpeakingAudio(false),
      });
    }
  };

  const beginVoiceRecording = async () => {
    stopSpeaking();
    cleanupRecordingHandles();
    heardTextRef.current = '';
    setSelfPracticeReady(false);
    setSeconds(0);
    setFeedback({
      en: `Listening… say "${currentStep.english}"`,
      zh: '绒绒竖起耳朵啦！大声说出来，说完点红色停止键哦',
    });

    // 1. Start local audio capture (for instant self-replay & parent playback)
    try {
      captureRef.current = await startLocalVoiceCapture();
    } catch {
      // Mic permission denied or unavailable -> guide cleanly to picture cards!
      if (!speechRecAvailable) {
        playTryAgain();
        setShowCards(true);
        setPhase('ready');
        setFeedback({
          en: 'Microphone is unavailable. Try picture cards!',
          zh: '未获取到麦克风权限，可以直接用下方「图卡模式」继续陪绒绒玩哦！',
          ok: false,
        });
        return;
      }
    }

    // 2. Start browser SpeechRecognition if available
    if (speechRecAvailable) {
      try {
        const w = window as unknown as {
          SpeechRecognition?: new () => SpeechRecognition;
          webkitSpeechRecognition?: new () => SpeechRecognition;
        };
        const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
        if (SR) {
          const rec = new SR();
          rec.lang = 'en-US';
          rec.interimResults = true;
          rec.maxAlternatives = 3;
          rec.onresult = (ev: SpeechRecognitionEvent) => {
            const parts: string[] = [];
            for (let i = 0; i < ev.results.length; i++) {
              const alt = ev.results[i]?.[0]?.transcript;
              if (alt) parts.push(alt);
            }
            heardTextRef.current = parts.join(' ').trim();
          };
          rec.onerror = () => {
            // handled gracefully on stop
          };
          rec.start();
          recognitionRef.current = rec;
        }
      } catch {
        // fallback cleanly to local capture
      }
    }

    setPhase('recording');
    const startedAt = Date.now();
    tickTimerRef.current = window.setInterval(() => {
      setSeconds(Math.min(8, (Date.now() - startedAt) / 1000));
    }, 120);

    // Auto-stop at 8 seconds so recordings stay crisp and short
    recordTimerRef.current = window.setTimeout(() => {
      void finishRecordingAndJudge();
    }, 8000);
  };

  const handleMicButtonClick = () => {
    if (roundDone) return;
    if (phase === 'recording') {
      playTap();
      void finishRecordingAndJudge();
      return;
    }
    if (phase === 'thinking') return;

    if (!hasMicConsent()) {
      playTap();
      setConsentOpen(true);
      return;
    }
    playTap();
    void beginVoiceRecording();
  };

  const handleChoicePick = (choice: TheaterStepChoice) => {
    if (roundDone || phase === 'recording') return;
    if (choice.isCorrect) {
      completeCurrentStep('picture', `[图卡] ${choice.labelEn}`);
    } else {
      playTryAgain();
      setFeedback({
        en: `That is ${choice.labelEn}. Try ${currentStep.english}!`,
        zh: `那是${choice.labelZh}哦，再找一找「${currentStep.chinese}」吧！`,
        ok: false,
      });
      speakEn(`${choice.labelEn}. Try again! ${currentStep.english}`, {
        rate: 0.85,
        onStart: () => setIsSpeakingAudio(true),
        onEnd: () => setIsSpeakingAudio(false),
      });
    }
  };

  const handleNextCombo = () => {
    resetRoundInteraction();
    playTap();
    const curItemIdx = scene.items.findIndex((i) => i.id === itemId);
    const curColorIdx = THEATER_COLORS.findIndex((c) => c.id === colorId);
    const nextItem = scene.items[(curItemIdx + 1) % scene.items.length];
    const nextColor = THEATER_COLORS[(curColorIdx + 1) % THEATER_COLORS.length];
    setItemId(nextItem.id);
    setColorId(nextColor.id);
    setShowCards(false);
    speakEnZhEn(nextItem.english, nextItem.chinese, {
      sandwich: sandwichMode,
      onStart: () => setIsSpeakingAudio(true),
      onEnd: () => setIsSpeakingAudio(false),
    });
  };

  const handleReplayRound = () => {
    resetRoundInteraction();
    playTap();
    const nextProgress = { ...progress };
    delete nextProgress[roundKey];
    setProgress(nextProgress);
    saveSpeakingProgress(nextProgress);
  };

  const replayLastRecording = () => {
    if (!lastAudioUrl) return;
    playTap();
    const audio = new Audio(lastAudioUrl);
    void audio.play().catch(() => {});
  };

  return (
    <div className="space-y-5">
      {/* Top Bar: Scene Switcher + Sandwich Cadence Toggle + Dual-Track Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-3xl p-3.5 sm:p-4 border border-[#E6DFD1] shadow-2xs">
        <div className="flex items-center gap-2 flex-wrap">
          {THEATER_SCENES.map((sc) => {
            const active = sc.id === sceneId;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => switchScene(sc.id)}
                className={`btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-black cursor-pointer transition ${
                  active
                    ? 'bg-[#248F5F] text-white shadow-xs'
                    : 'bg-[#F8F5EE] text-[#4A5B6B] border border-[#E6DFD1] hover:border-[#248F5F]/50'
                }`}
              >
                <span>{sc.emoji}</span>
                <span>{sc.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* EN -> ZH -> EN Sandwich Toggle */}
          <button
            type="button"
            onClick={() => {
              playTap();
              setSandwichMode((v) => !v);
            }}
            className={`btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border cursor-pointer transition ${
              sandwichMode
                ? 'bg-[#FFF4E6] border-[#F5D3A0] text-[#B85408]'
                : 'bg-white border-[#E6DFD1] text-[#526475]'
            }`}
            title="开启后：慢速英文示范 → 中文词义 → 英文再巩固"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{sandwichMode ? '英→中→英 磨耳朵：开' : '纯英文示范'}</span>
          </button>

          {/* Dual-Track Voice vs Picture Progress */}
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EBF6FF] text-[#1D5B99] text-xs font-extrabold tabular-nums">
            <span>🎙️ 开口 {stats.voiceSteps}</span>
            <span className="opacity-40">|</span>
            <span>🖼️ 图卡 {stats.pictureSteps}</span>
          </span>
        </div>
      </div>

      {/* Main Interactive Storybook Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT (7 cols): Storybook Visual Stage + Animated Rongrong + Live Props */}
        <div className="lg:col-span-7 bg-white rounded-[2rem] border border-[#E6DFD1] shadow-sm overflow-hidden">
          {/* Illustrated Scene Backdrop */}
          <div
            className={`relative p-5 sm:p-6 ${
              sceneId === 'picnic'
                ? 'bg-gradient-to-b from-[#DCF3FF] via-[#EFF9FF] to-[#D7F0C2]'
                : 'bg-gradient-to-b from-[#FFF1DF] via-[#FFF9F0] to-[#F4E6D4]'
            }`}
          >
            {/* Step Progress Dots */}
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-1.5 flex-wrap">
                {steps.map((st, idx) => {
                  const comp = completedSteps[idx];
                  const isActive = !roundDone && idx === activeIdx;
                  return (
                    <span
                      key={st.number}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-black transition ${
                        comp
                          ? 'bg-[#248F5F] text-white'
                          : isActive
                            ? 'bg-[#1F2D3A] text-[#FDE68A] ring-2 ring-[#FDE68A]'
                            : 'bg-white/80 text-[#64748B] border border-[#E6DFD1]'
                      }`}
                    >
                      {comp ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>{comp.method === 'voice' ? '🎙️' : '🖼️'}</span>
                        </>
                      ) : (
                        <span>{st.number}</span>
                      )}
                      <span>{st.titleZh}</span>
                    </span>
                  );
                })}
              </div>

              {completedSteps.length > 0 && (
                <button
                  type="button"
                  onClick={handleReplayRound}
                  title="重玩这一轮"
                  className="p-1.5 rounded-full bg-white/85 text-[#526475] hover:text-[#1F2D3A] border border-[#E6DFD1] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Character + Live Prop Table */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-2">
              <RongrongPuppet mood={mood} onWave={handleWaveRongrong} />

              {/* Speech Bubble + Interactive Picnic Basket / Toy Shelf */}
              <div className="flex-1 w-full space-y-3">
                {/* Rongrong Speech Bubble */}
                <button
                  type="button"
                  onClick={() =>
                    playDemo(
                      roundDone ? scene.finishEn : currentStep.english,
                      roundDone ? undefined : currentStep.chinese
                    )
                  }
                  className="w-full text-left bg-white/95 rounded-3xl p-4 border-2 border-[#E6DFD1] hover:border-[#2B72B8] shadow-xs cursor-pointer transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xl sm:text-2xl font-black text-[#1F2D3A] leading-tight break-words">
                        {roundDone ? scene.finishEn : currentStep.english}
                      </p>
                      <p className="mt-1 text-xs sm:text-sm font-bold text-[#526475]">
                        {roundDone ? scene.finishZh : `${currentStep.chinese} · ${currentStep.hintZh}`}
                      </p>
                    </div>
                    <span className="w-9 h-9 rounded-full bg-[#EBF6FF] text-[#2B72B8] inline-flex items-center justify-center shrink-0">
                      <Volume2 className="w-4 h-4" />
                    </span>
                  </div>
                </button>

                {/* Live Props Stage (items animate in as steps complete!) */}
                <div
                  className={`rounded-3xl p-3.5 border-2 flex items-center justify-around gap-3 ${
                    sceneId === 'picnic'
                      ? 'bg-[#FFF5E4]/92 border-[#F5CBA7]'
                      : 'bg-[#FFFDF9]/92 border-[#E6D3BC]'
                  }`}
                >
                  {/* Prop 1: Basket / Shelf + Chosen Item */}
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-16 h-16 rounded-2xl flex items-center justify-center text-4xl transition-all duration-300 ${
                        completedSteps.length >= 1
                          ? 'bg-white border-2 border-[#248F5F] shadow-sm scale-105 animate-pop-in'
                          : 'bg-white/60 border-2 border-dashed border-[#CBD5E1] opacity-55'
                      }`}
                    >
                      <span>{selectedItemObj.emoji}</span>
                    </div>
                    <span className="mt-1 text-[11px] font-extrabold text-[#526475]">
                      {completedSteps.length >= 1 ? `✅ ${selectedItemObj.english}` : '待装入'}
                    </span>
                  </div>

                  {/* Prop 2: Colored Cup / Gift Box */}
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${
                        completedSteps.length >= 2
                          ? 'bg-white border-2 border-[#248F5F] shadow-sm scale-105 animate-pop-in'
                          : 'bg-white/60 border-2 border-dashed border-[#CBD5E1] opacity-55'
                      }`}
                    >
                      <ColoredContainerArt
                        kind={sceneId === 'picnic' ? 'cup' : 'box'}
                        color={selectedColorObj}
                        className="w-12 h-12"
                      />
                    </div>
                    <span className="mt-1 text-[11px] font-extrabold text-[#526475]">
                      {completedSteps.length >= 2
                        ? `✅ ${selectedColorObj.english} ${scene.containerEn}`
                        : `待配${scene.containerZh}`}
                    </span>
                  </div>

                  {/* Prop 3: Polite Share Star Badge */}
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-16 h-16 rounded-2xl flex items-center justify-center text-3xl transition-all duration-300 ${
                        roundDone
                          ? 'bg-[#FEF3C7] border-2 border-[#F59E0B] shadow-sm scale-110 animate-pop-in'
                          : 'bg-white/60 border-2 border-dashed border-[#CBD5E1] opacity-55'
                      }`}
                    >
                      <span>{roundDone ? '🎉' : '💬'}</span>
                    </div>
                    <span className="mt-1 text-[11px] font-extrabold text-[#526475]">
                      {roundDone ? '✅ 礼貌达成!' : '说 please'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Action Bar (Speak / Stop / Listen Demo / Self-Replay / Card Fallback) */}
          <div className="p-4 sm:p-5 bg-[#FFFDF7] border-t border-[#E6DFD1] space-y-3.5">
            {roundDone ? (
              <div className="flex flex-wrap items-center justify-center gap-3 py-1">
                <button
                  type="button"
                  onClick={handleNextCombo}
                  className="btn-tactile inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white font-black text-sm sm:text-base shadow-sm cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>换一组新任务继续玩！</span>
                </button>
                <button
                  type="button"
                  onClick={handleReplayRound}
                  className="btn-tactile inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-white border border-[#E6DFD1] text-[#334656] font-extrabold text-sm cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>再说一遍这组</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => playDemo(currentStep.english, currentStep.chinese)}
                    disabled={phase === 'recording'}
                    className="btn-tactile inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-[#EBF6FF] border border-[#B8DAFA] text-[#1D5B99] font-extrabold text-sm disabled:opacity-50 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>听绒绒示范</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleMicButtonClick}
                    disabled={phase === 'thinking'}
                    className={`btn-tactile inline-flex items-center gap-2 px-6 py-3 rounded-full font-black text-sm sm:text-base shadow-sm cursor-pointer transition ${
                      phase === 'recording'
                        ? 'bg-[#EF4444] text-white ring-4 ring-[#FCA5A5]/60'
                        : 'bg-[#E06D14] hover:bg-[#C45B0B] text-white'
                    }`}
                  >
                    {phase === 'recording' ? (
                      <>
                        <Square className="w-4 h-4 fill-current" />
                        <span className="tabular-nums">说完点这里 ({seconds.toFixed(1)}s)</span>
                      </>
                    ) : phase === 'thinking' ? (
                      <span>正在听清你说的话…</span>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span>{speechRecAvailable ? '点击开口说英语' : '点击录音跟读'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setShowCards((v) => !v);
                    }}
                    className={`btn-tactile inline-flex items-center gap-1.5 px-4 py-3 rounded-full text-sm font-extrabold border cursor-pointer transition ${
                      showCards
                        ? 'bg-[#1F2D3A] text-white border-[#1F2D3A]'
                        : 'bg-white text-[#4A5B6B] border-[#E6DFD1] hover:border-[#248F5F]/60'
                    }`}
                  >
                    <ImageIcon className="w-4 h-4" />
                    <span>图卡帮助</span>
                  </button>
                </div>

                {/* Self-practice pass button for WeChat / browsers without Web Speech Recognition */}
                {selfPracticeReady && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1 animate-pop-in">
                    <button
                      type="button"
                      onClick={() =>
                        completeCurrentStep(
                          'voice',
                          `[跟读自评] ${currentStep.english}`,
                          lastAudioUrl || undefined
                        )
                      }
                      className="btn-tactile inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#248F5F] text-white text-sm font-black shadow-xs cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>我大声读完啦，点我过关！</span>
                    </button>
                  </div>
                )}

                {/* Instant Child Self-Replay Pill */}
                {lastAudioUrl && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={replayLastRecording}
                      className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F3E8FF] text-[#6D28D9] text-xs font-extrabold cursor-pointer"
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span>回听我刚说的声音</span>
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Friendly Feedback Banner */}
            {feedback && (
              <div
                className={`rounded-2xl px-4 py-2.5 text-center border animate-pop-in ${
                  feedback.ok === true
                    ? 'bg-[#ECF9F2] border-[#BFE6D0] text-[#1C754D]'
                    : feedback.ok === false
                      ? 'bg-[#FFF4E6] border-[#F5D3A0] text-[#B85408]'
                      : 'bg-[#F8F5EE] border-[#E6DFD1] text-[#334656]'
                }`}
              >
                <p className="text-xs sm:text-sm font-black">{feedback.zh}</p>
                <p className="text-[11px] font-bold opacity-80 mt-0.5">{feedback.en}</p>
              </div>
            )}

            {/* Rotated Picture Card Fallback Tray (non-speaking / noisy environment support) */}
            {!roundDone && showCards && (
              <div className="pt-2 border-t border-[#EDE6D6] space-y-2 animate-pop-in">
                <p className="text-xs font-extrabold text-[#526475] text-center">
                  🖼️ 不方便开口时，点选正确图卡也能帮绒绒完成这一步（与语音分开统计）：
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {currentStep.choices.map((ch) => {
                    const colorObj = ch.colorId
                      ? THEATER_COLORS.find((c) => c.id === ch.colorId)
                      : undefined;
                    return (
                      <button
                        key={ch.key}
                        type="button"
                        onClick={() => handleChoicePick(ch)}
                        className="btn-tactile flex flex-col items-center justify-center gap-1 p-3 rounded-2xl bg-white border-2 border-[#E6DFD1] hover:border-[#248F5F] cursor-pointer"
                      >
                        {colorObj ? (
                          <ColoredContainerArt
                            kind={sceneId === 'picnic' ? 'cup' : 'box'}
                            color={colorObj}
                            className="w-11 h-11"
                          />
                        ) : (
                          <span className="text-3xl">{ch.emoji}</span>
                        )}
                        <span className="text-xs font-black text-[#1F2D3A] text-center leading-tight">
                          {ch.labelEn}
                        </span>
                        <span className="text-[11px] font-bold text-[#64748B]">{ch.labelZh}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT (5 cols): Independent Item + Color Selector (6 × 6 = 36 combinations per scene!) */}
        <div className="lg:col-span-5 bg-white rounded-[2rem] p-5 border border-[#E6DFD1] shadow-sm space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-base font-black text-[#1F2D3A]">
                1️⃣ 选喜欢的{sceneId === 'picnic' ? '水果' : '玩具'}
              </h3>
              <span className="text-xs font-bold text-[#64748B]">6 种独立选择</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {scene.items.map((it) => {
                const active = it.id === itemId;
                const comboDone = (progress[`${sceneId}/${it.id}/${colorId}`]?.length || 0) >= 3;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => pickItem(it.id)}
                    className={`btn-tactile relative flex flex-col items-center py-2.5 px-2 rounded-2xl border-2 cursor-pointer transition ${
                      active
                        ? 'bg-[#ECF9F2] border-[#248F5F] shadow-xs'
                        : 'bg-[#FFFDF7] border-[#EDE6D6] hover:border-[#248F5F]/50'
                    }`}
                  >
                    {comboDone && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#248F5F] text-white inline-flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                    <span className="text-3xl leading-none">{it.emoji}</span>
                    <span className="mt-1.5 text-xs font-black text-[#1F2D3A]">{it.english}</span>
                    <span className="text-[11px] font-bold text-[#64748B]">{it.chinese}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[#EDE6D6]">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-base font-black text-[#1F2D3A]">
                2️⃣ 搭配{scene.containerZh}颜色
              </h3>
              <span className="text-xs font-bold text-[#64748B]">换色不换{sceneId === 'picnic' ? '水果' : '玩具'}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {THEATER_COLORS.map((col) => {
                const active = col.id === colorId;
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => pickColor(col.id)}
                    className={`btn-tactile flex items-center gap-2 px-3 py-2.5 rounded-2xl border-2 cursor-pointer transition ${
                      active
                        ? 'bg-[#1F2D3A] text-white border-[#1F2D3A] shadow-xs'
                        : 'bg-[#FFFDF7] text-[#1F2D3A] border-[#EDE6D6] hover:border-[#2B72B8]/50'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full border-2 border-white shadow-2xs shrink-0"
                      style={{ backgroundColor: col.fill }}
                    />
                    <div className="text-left min-w-0">
                      <p className="text-xs font-black leading-tight truncate">{col.english}</p>
                      <p className={`text-[10px] font-bold ${active ? 'text-white/75' : 'text-[#64748B]'}`}>
                        {col.chinese}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-[#F8F5EE] border border-[#E6DFD1] p-3.5 text-xs text-[#526475] space-y-1">
            <p className="font-black text-[#1F2D3A]">✨ 为什么这样练更敢开口？</p>
            <p>
              采用「单词 → 颜色搭配 → 礼貌整句（please）」3 步脚手架，不做残酷发音打分，允许孩子开心重复多说几遍，也支持在家长中心回听宝宝本次练习的原声！
            </p>
          </div>
        </div>
      </div>

      {/* Guardian Mic Privacy Consent Modal */}
      {consentOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1F2D3A]/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mic-consent-title"
        >
          <div className="bg-white rounded-[2rem] max-w-md w-full p-6 border border-[#E6DFD1] shadow-2xl space-y-4 animate-pop-in">
            <div className="flex items-start justify-between gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#ECF9F2] text-[#248F5F] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <button
                type="button"
                onClick={() => setConsentOpen(false)}
                aria-label="关闭弹窗"
                className="p-1.5 rounded-full text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <h3 id="mic-consent-title" className="text-xl font-black text-[#1F2D3A]">
                请爸爸妈妈确认开启麦克风
              </h3>
              <p className="mt-2 text-sm text-[#526475] leading-relaxed">
                开启后，宝宝对着手机开口说英语，系统会判断表达是否完成，并在<strong>当前页面内存中</strong>保留录音供亲子回听。
              </p>
              <p className="mt-1.5 text-xs font-bold text-[#248F5F]">
                🔒 隐私承诺：录音绝不上传到任何服务器，刷新页面或手动清除即刻彻底销毁。
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMicConsentGranted();
                  setConsentOpen(false);
                  void beginVoiceRecording();
                }}
                className="btn-tactile flex-1 py-3 px-4 rounded-full bg-[#248F5F] text-white font-black text-sm cursor-pointer"
              >
                我是家长，同意本次开口练习
              </button>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setConsentOpen(false);
                  setShowCards(true);
                }}
                className="btn-tactile py-3 px-4 rounded-full bg-[#F8F5EE] border border-[#E6DFD1] text-[#334656] font-extrabold text-sm cursor-pointer"
              >
                先玩图卡模式
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
