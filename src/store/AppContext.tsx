import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import type { AppSettings, ArtworkItem, DailyQuestState, PersistedState, StoryBook, TabId } from '../types';
import { setSoundEnabled, playCelebration, playStarCollect } from '../utils/sound';
import { setBgmEnabled, unlockBgmOnGesture } from '../utils/bgm';
import { setGlobalSpeechRate } from '../utils/speech';

const STORAGE_KEY = 'ronger_island_state_v1';

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function emptyDailyQuest(): DailyQuestState {
  return {
    date: todayKey(),
    hanziDone: false,
    mathDone: false,
    storyOrEnglishDone: false,
    chestClaimed: false,
  };
}

const DEFAULT_STATE: PersistedState = {
  stars: 12,
  hanziProgress: {},
  completedStories: [],
  aiStories: [],
  learnedPhonics: [],
  learnedEnglishWords: [],
  completedSudoku: 0,
  solvedMathIds: [],
  bestSchulteSec: {},
  artworks: [],
  completedLifeTaskDates: [],
  learnedEncyclopediaIds: [],
  completedBlueprints: [],
  unlockedStickers: [],
  pet: {
    xp: 10,
    level: 1,
    equippedHat: null,
    equippedGlasses: null,
    ownedAccessories: [],
    fedCount: 0,
  },
  settings: {
    speechRate: 0.9,
    soundEnabled: true,
    bgmEnabled: false,
    showPinyin: true,
    eyeCareMinutes: 20,
    childName: '小探险家',
    ai: {
      provider: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o-mini',
    },
  },
  dailyMinutes: {},
  dailyQuest: emptyDailyQuest(),
};

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const savedQuest = parsed.dailyQuest;
    const activeQuest =
      savedQuest && savedQuest.date === todayKey() ? savedQuest : emptyDailyQuest();
    return {
      ...DEFAULT_STATE,
      ...parsed,
      dailyQuest: activeQuest,
      pet: { ...DEFAULT_STATE.pet, ...(parsed.pet || {}) },
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {}),
        ai: {
          ...DEFAULT_STATE.settings.ai,
          ...(parsed.settings?.ai || {}),
        },
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function computeUnlockedStickers(state: PersistedState): string[] {
  const set = new Set(state.unlockedStickers);
  const masteredHanziCount = Object.values(state.hanziProgress).filter((h) => h.mastered).length;
  if (masteredHanziCount >= 1) set.add('first-hanzi');
  if (masteredHanziCount >= 5) set.add('hanzi-5');
  if (masteredHanziCount >= 15) set.add('hanzi-15');
  if (state.completedStories.length >= 1) set.add('first-story');
  if (state.completedStories.length >= 4) set.add('all-stories');
  if (state.learnedPhonics.length >= 5) set.add('phonics-5');
  if (state.learnedEnglishWords.length >= 10) set.add('english-10');
  if (state.completedSudoku >= 1) set.add('sudoku-master');
  if (state.solvedMathIds.length >= 5) set.add('math-star');
  if (Object.keys(state.bestSchulteSec || {}).length >= 1) set.add('focus-master');
  if ((state.artworks || []).length >= 1) set.add('little-creator');
  if ((state.completedLifeTaskDates || []).length >= 1) set.add('life-detective');
  if ((state.learnedEncyclopediaIds || []).length >= 3) set.add('encyclopedia-explorer');
  if ((state.completedBlueprints || []).length >= 1) set.add('brick-architect');
  if (state.pet.fedCount >= 3) set.add('pet-friend');
  return Array.from(set);
}

interface AppContextValue {
  state: PersistedState;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  immersiveMode: boolean;
  setImmersiveMode: (v: boolean) => void;
  confettiSeq: number;
  triggerConfetti: () => void;
  sessionSeconds: number;
  eyeCareLocked: boolean;
  unlockEyeCare: (extraMinutes?: number) => void;
  awardStars: (amount: number, reason?: string) => void;
  claimDailyChest: () => boolean;
  celebrationToast: { message: string; stars: number } | null;
  recordHanziMastery: (char: string, earnedStars?: number) => void;
  recordStoryComplete: (storyId: string) => void;
  addAiStory: (story: StoryBook) => void;
  recordPhonicsLearned: (letter: string) => void;
  recordEnglishWordLearned: (wordId: string) => void;
  recordSudokuComplete: (puzzleLabel: string) => void;
  recordMathSolved: (problemId: string, starsEarned?: number) => void;
  recordSchulteComplete: (modeKey: string, seconds: number) => boolean;
  saveArtwork: (sentence: string, imageDataUrl: string) => void;
  deleteArtwork: (id: string) => void;
  completeTodayLifeTask: () => boolean;
  recordEncyclopediaLearned: (entryId: string, title?: string) => void;
  recordBlueprintComplete: (blueprintId: string, title?: string) => void;
  feedPet: (cost: number, xpGain: number) => boolean;
  buyOrToggleAccessory: (id: string, slot: 'hat' | 'glasses', cost: number) => 'equipped' | 'unequipped' | 'insufficient';
  updateSettings: (partial: Partial<AppSettings>) => void;
  importStateJson: (jsonStr: string) => boolean;
  resetAllProgress: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [immersiveMode, setImmersiveMode] = useState(false);
  const [confettiSeq, setConfettiSeq] = useState(0);
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [eyeCareLimitSec, setEyeCareLimitSec] = useState<number>(() => state.settings.eyeCareMinutes * 60);
  const [eyeCareLocked, setEyeCareLocked] = useState(false);
  const [celebrationToast, setCelebrationToast] = useState<{ message: string; stars: number } | null>(null);

  const triggerConfetti = useCallback(() => {
    setConfettiSeq((n) => n + 1);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Sync audio, BGM & speech settings
  useEffect(() => {
    setSoundEnabled(state.settings.soundEnabled);
    setGlobalSpeechRate(state.settings.speechRate);
    setBgmEnabled(state.settings.bgmEnabled);
  }, [state.settings.soundEnabled, state.settings.speechRate, state.settings.bgmEnabled]);

  useEffect(() => {
    const onPointer = () => unlockBgmOnGesture();
    window.addEventListener('pointerdown', onPointer, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointer);
  }, []);

  // Sync eyeCareMinutes setting changes
  useEffect(() => {
    setEyeCareLimitSec(state.settings.eyeCareMinutes * 60);
    if (state.settings.eyeCareMinutes === 0) {
      setEyeCareLocked(false);
    }
  }, [state.settings.eyeCareMinutes]);

  // Active usage & eye-care timer (ticks every second when visible)
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || eyeCareLocked) return;
      setSessionSeconds((prev) => {
        const next = prev + 1;
        if (next % 60 === 0) {
          const key = todayKey();
          setState((s) => ({
            ...s,
            dailyMinutes: {
              ...s.dailyMinutes,
              [key]: (s.dailyMinutes[key] || 0) + 1,
            },
          }));
        }
        if (eyeCareLimitSec > 0 && next >= eyeCareLimitSec) {
          setEyeCareLocked(true);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [eyeCareLimitSec, eyeCareLocked]);

  const showToast = useCallback((message: string, stars: number) => {
    setCelebrationToast({ message, stars });
    window.setTimeout(() => {
      setCelebrationToast((curr) => (curr?.message === message ? null : curr));
    }, 2600);
  }, []);

  const awardStars = useCallback(
    (amount: number, reason?: string) => {
      playStarCollect();
      triggerConfetti();
      setState((prev) => ({
        ...prev,
        stars: prev.stars + amount,
      }));
      if (reason) {
        showToast(reason, amount);
      }
    },
    [showToast, triggerConfetti]
  );

  const claimDailyChest = useCallback((): boolean => {
    let claimed = false;
    setState((prev) => {
      const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
      if (!q.hanziDone || !q.mathDone || !q.storyOrEnglishDone || q.chestClaimed) {
        return prev;
      }
      claimed = true;
      return {
        ...prev,
        stars: prev.stars + 10,
        dailyQuest: { ...q, chestClaimed: true },
      };
    });
    if (claimed) {
      playCelebration();
      triggerConfetti();
      showToast('打开今日神秘大宝箱！', 10);
    }
    return claimed;
  }, [showToast, triggerConfetti]);

  const recordHanziMastery = useCallback(
    (char: string, earnedStars = 3) => {
      playStarCollect();
      triggerConfetti();
      const now = Date.now();
      setState((prev) => {
        const existing = prev.hanziProgress[char];
        const practiceCount = (existing?.practiceCount || 0) + 1;
        // Spaced repetition intervals: 1 day, 3 days, 7 days, 14 days
        const days = practiceCount === 1 ? 1 : practiceCount === 2 ? 3 : practiceCount === 3 ? 7 : 14;
        const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
        const nextState: PersistedState = {
          ...prev,
          stars: prev.stars + earnedStars,
          dailyQuest: { ...q, hanziDone: true },
          hanziProgress: {
            ...prev.hanziProgress,
            [char]: {
              char,
              mastered: true,
              stars: Math.max(existing?.stars || 0, 3),
              practiceCount,
              lastPracticedAt: now,
              nextReviewAt: now + days * 24 * 60 * 60 * 1000,
            },
          },
        };
        nextState.unlockedStickers = computeUnlockedStickers(nextState);
        return nextState;
      });
      showToast(`太棒了！学会了「${char}」`, earnedStars);
    },
    [showToast, triggerConfetti]
  );

  const recordStoryComplete = useCallback(
    (storyId: string) => {
      playStarCollect();
      triggerConfetti();
      setState((prev) => {
        const completed = prev.completedStories.includes(storyId)
          ? prev.completedStories
          : [...prev.completedStories, storyId];
        const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
        const nextState: PersistedState = {
          ...prev,
          stars: prev.stars + 5,
          completedStories: completed,
          dailyQuest: { ...q, storyOrEnglishDone: true },
        };
        nextState.unlockedStickers = computeUnlockedStickers(nextState);
        return nextState;
      });
      showToast('读完一本好听的故事！', 5);
    },
    [showToast, triggerConfetti]
  );

  const addAiStory = useCallback((story: StoryBook) => {
    setState((prev) => ({
      ...prev,
      aiStories: [story, ...prev.aiStories].slice(0, 12),
    }));
  }, []);

  const recordPhonicsLearned = useCallback((letter: string) => {
    setState((prev) => {
      if (prev.learnedPhonics.includes(letter)) return prev;
      const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
      const nextState: PersistedState = {
        ...prev,
        stars: prev.stars + 1,
        learnedPhonics: [...prev.learnedPhonics, letter],
        dailyQuest: { ...q, storyOrEnglishDone: true },
      };
      nextState.unlockedStickers = computeUnlockedStickers(nextState);
      return nextState;
    });
  }, []);

  const recordEnglishWordLearned = useCallback((wordId: string) => {
    setState((prev) => {
      if (prev.learnedEnglishWords.includes(wordId)) return prev;
      const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
      const nextState: PersistedState = {
        ...prev,
        stars: prev.stars + 1,
        learnedEnglishWords: [...prev.learnedEnglishWords, wordId],
        dailyQuest: { ...q, storyOrEnglishDone: true },
      };
      nextState.unlockedStickers = computeUnlockedStickers(nextState);
      return nextState;
    });
  }, []);

  const recordSudokuComplete = useCallback(
    (puzzleLabel: string) => {
      playStarCollect();
      triggerConfetti();
      setState((prev) => {
        const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
        const nextState: PersistedState = {
          ...prev,
          stars: prev.stars + 5,
          completedSudoku: prev.completedSudoku + 1,
          dailyQuest: { ...q, mathDone: true },
        };
        nextState.unlockedStickers = computeUnlockedStickers(nextState);
        return nextState;
      });
      showToast(`太厉害啦！通关${puzzleLabel}！`, 5);
    },
    [showToast, triggerConfetti]
  );

  const recordMathSolved = useCallback(
    (problemId: string, starsEarned = 2) => {
      playStarCollect();
      triggerConfetti();
      setState((prev) => {
        const solved = prev.solvedMathIds.includes(problemId)
          ? prev.solvedMathIds
          : [...prev.solvedMathIds, problemId];
        const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
        const nextState: PersistedState = {
          ...prev,
          stars: prev.stars + starsEarned,
          solvedMathIds: solved,
          dailyQuest: { ...q, mathDone: true },
        };
        nextState.unlockedStickers = computeUnlockedStickers(nextState);
        return nextState;
      });
      showToast('认真思考用对方法啦！', starsEarned);
    },
    [showToast, triggerConfetti]
  );

  const recordSchulteComplete = useCallback(
    (modeKey: string, seconds: number): boolean => {
      let isNewBest = false;
      playStarCollect();
      triggerConfetti();
      setState((prev) => {
        const prevBest = prev.bestSchulteSec?.[modeKey];
        isNewBest = prevBest === undefined || seconds < prevBest;
        const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
        const nextState: PersistedState = {
          ...prev,
          stars: prev.stars + 3,
          dailyQuest: { ...q, mathDone: true },
          bestSchulteSec: {
            ...(prev.bestSchulteSec || {}),
            [modeKey]: isNewBest ? seconds : prevBest,
          },
        };
        nextState.unlockedStickers = computeUnlockedStickers(nextState);
        return nextState;
      });
      showToast(isNewBest ? '专注力刷新个人新纪录！' : '全神贯注完成专注力训练！', 3);
      return isNewBest;
    },
    [showToast, triggerConfetti]
  );

  const saveArtwork = useCallback(
    (sentence: string, imageDataUrl: string) => {
      playStarCollect();
      triggerConfetti();
      const item: ArtworkItem = {
        id: `art-${Date.now()}`,
        sentence: sentence.trim() || '我的奇幻岛小画作',
        imageDataUrl,
        createdAt: Date.now(),
      };
      setState((prev) => {
        const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
        const nextState: PersistedState = {
          ...prev,
          stars: prev.stars + 4,
          dailyQuest: { ...q, storyOrEnglishDone: true },
          artworks: [item, ...(prev.artworks || [])].slice(0, 12),
        };
        nextState.unlockedStickers = computeUnlockedStickers(nextState);
        return nextState;
      });
      showToast('原创绘本作品已保存！', 4);
    },
    [showToast, triggerConfetti]
  );

  const deleteArtwork = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      artworks: (prev.artworks || []).filter((a) => a.id !== id),
    }));
  }, []);

  const completeTodayLifeTask = useCallback((): boolean => {
    const key = todayKey();
    let newlyDone = false;
    setState((prev) => {
      if ((prev.completedLifeTaskDates || []).includes(key)) return prev;
      newlyDone = true;
      const nextState: PersistedState = {
        ...prev,
        stars: prev.stars + 5,
        completedLifeTaskDates: [...(prev.completedLifeTaskDates || []), key],
      };
      nextState.unlockedStickers = computeUnlockedStickers(nextState);
      return nextState;
    });
    if (newlyDone) {
      playCelebration();
      triggerConfetti();
      showToast('生活小侦探在现实中完成挑战啦！', 5);
    }
    return newlyDone;
  }, [showToast, triggerConfetti]);

  const recordEncyclopediaLearned = useCallback(
    (entryId: string, title?: string) => {
      playStarCollect();
      triggerConfetti();
      setState((prev) => {
        const list = prev.learnedEncyclopediaIds || [];
        const isNew = !list.includes(entryId);
        const nextList = isNew ? [...list, entryId] : list;
        const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
        const nextState: PersistedState = {
          ...prev,
          stars: prev.stars + (isNew ? 3 : 1),
          learnedEncyclopediaIds: nextList,
          dailyQuest: { ...q, storyOrEnglishDone: true },
        };
        nextState.unlockedStickers = computeUnlockedStickers(nextState);
        return nextState;
      });
      showToast(title ? `探索完成「${title}」，好奇心真棒！` : '点亮一条奇幻百科知识！', 3);
    },
    [showToast, triggerConfetti]
  );

  const recordBlueprintComplete = useCallback(
    (blueprintId: string, title?: string) => {
      playCelebration();
      triggerConfetti();
      setState((prev) => {
        const list = prev.completedBlueprints || [];
        const isNew = !list.includes(blueprintId);
        const nextList = isNew ? [...list, blueprintId] : list;
        const nextState: PersistedState = {
          ...prev,
          stars: prev.stars + (isNew ? 6 : 2),
          completedBlueprints: nextList,
        };
        nextState.unlockedStickers = computeUnlockedStickers(nextState);
        return nextState;
      });
      showToast(title ? `太棒啦！亲手搭出了 3D「${title}」！` : '完成一座 3D 积木模型！', 6);
    },
    [showToast, triggerConfetti]
  );

  const feedPet = useCallback((cost: number, xpGain: number): boolean => {
    let success = false;
    setState((prev) => {
      if (prev.stars < cost) return prev;
      success = true;
      const newXp = prev.pet.xp + xpGain;
      const newLevel = Math.floor(newXp / 50) + 1;
      const nextState: PersistedState = {
        ...prev,
        stars: prev.stars - cost,
        pet: {
          ...prev.pet,
          xp: newXp,
          level: newLevel,
          fedCount: prev.pet.fedCount + 1,
        },
      };
      nextState.unlockedStickers = computeUnlockedStickers(nextState);
      return nextState;
    });
    return success;
  }, []);

  const buyOrToggleAccessory = useCallback(
    (id: string, slot: 'hat' | 'glasses', cost: number): 'equipped' | 'unequipped' | 'insufficient' => {
      let result: 'equipped' | 'unequipped' | 'insufficient' = 'equipped';
      setState((prev) => {
        const owned = prev.pet.ownedAccessories.includes(id);
        if (!owned && prev.stars < cost) {
          result = 'insufficient';
          return prev;
        }
        const currentEquipped = slot === 'hat' ? prev.pet.equippedHat : prev.pet.equippedGlasses;
        const willEquip = currentEquipped !== id;
        result = willEquip ? 'equipped' : 'unequipped';

        return {
          ...prev,
          stars: owned ? prev.stars : prev.stars - cost,
          pet: {
            ...prev.pet,
            ownedAccessories: owned ? prev.pet.ownedAccessories : [...prev.pet.ownedAccessories, id],
            equippedHat: slot === 'hat' ? (willEquip ? id : null) : prev.pet.equippedHat,
            equippedGlasses: slot === 'glasses' ? (willEquip ? id : null) : prev.pet.equippedGlasses,
          },
        };
      });
      return result;
    },
    []
  );

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...partial,
        ai: partial.ai ? { ...prev.settings.ai, ...partial.ai } : prev.settings.ai,
      },
    }));
  }, []);

  const unlockEyeCare = useCallback((extraMinutes = 15) => {
    setEyeCareLocked(false);
    setSessionSeconds(0);
    setEyeCareLimitSec(extraMinutes * 60);
  }, []);

  const importStateJson = useCallback((jsonStr: string): boolean => {
    try {
      const parsed = JSON.parse(jsonStr) as Partial<PersistedState>;
      if (!parsed || typeof parsed !== 'object' || typeof parsed.stars !== 'number' || !Number.isFinite(parsed.stars)) {
        return false;
      }
      const safeStringArr = (val: unknown) =>
        Array.isArray(val) ? val.filter((x): x is string => typeof x === 'string') : [];
      const safeArtworks = Array.isArray(parsed.artworks)
        ? parsed.artworks
            .filter(
              (a): a is ArtworkItem =>
                Boolean(a) &&
                typeof a.id === 'string' &&
                typeof a.sentence === 'string' &&
                typeof a.imageDataUrl === 'string' &&
                /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(a.imageDataUrl) &&
                typeof a.createdAt === 'number'
            )
            .slice(0, 12)
        : [];
      setState({
        ...DEFAULT_STATE,
        stars: Math.max(0, Math.floor(parsed.stars)),
        hanziProgress:
          parsed.hanziProgress && typeof parsed.hanziProgress === 'object' ? parsed.hanziProgress : {},
        completedStories: safeStringArr(parsed.completedStories),
        aiStories: Array.isArray(parsed.aiStories) ? parsed.aiStories.slice(0, 12) : [],
        learnedPhonics: safeStringArr(parsed.learnedPhonics),
        learnedEnglishWords: safeStringArr(parsed.learnedEnglishWords),
        completedSudoku:
          typeof parsed.completedSudoku === 'number' && Number.isFinite(parsed.completedSudoku)
            ? Math.max(0, Math.floor(parsed.completedSudoku))
            : 0,
        solvedMathIds: safeStringArr(parsed.solvedMathIds),
        bestSchulteSec:
          parsed.bestSchulteSec && typeof parsed.bestSchulteSec === 'object' ? parsed.bestSchulteSec : {},
        artworks: safeArtworks,
        completedLifeTaskDates: safeStringArr(parsed.completedLifeTaskDates),
        learnedEncyclopediaIds: safeStringArr(parsed.learnedEncyclopediaIds),
        completedBlueprints: safeStringArr(parsed.completedBlueprints),
        unlockedStickers: safeStringArr(parsed.unlockedStickers),
        dailyMinutes:
          parsed.dailyMinutes && typeof parsed.dailyMinutes === 'object' ? parsed.dailyMinutes : {},
        dailyQuest:
          parsed.dailyQuest && parsed.dailyQuest.date === todayKey()
            ? { ...emptyDailyQuest(), ...parsed.dailyQuest }
            : emptyDailyQuest(),
        pet: { ...DEFAULT_STATE.pet, ...(parsed.pet || {}) },
        settings: {
          ...DEFAULT_STATE.settings,
          ...(parsed.settings || {}),
          childName:
            typeof parsed.settings?.childName === 'string'
              ? parsed.settings.childName.slice(0, 24)
              : DEFAULT_STATE.settings.childName,
          ai: {
            ...DEFAULT_STATE.settings.ai,
            ...(parsed.settings?.ai || {}),
            apiKey: '', // Never blindly overwrite/import API keys from external JSON
          },
        },
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const resetAllProgress = useCallback(() => {
    setState(DEFAULT_STATE);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      activeTab,
      setActiveTab,
      immersiveMode,
      setImmersiveMode,
      confettiSeq,
      triggerConfetti,
      sessionSeconds,
      eyeCareLocked,
      unlockEyeCare,
      awardStars,
      claimDailyChest,
      celebrationToast,
      recordHanziMastery,
      recordStoryComplete,
      addAiStory,
      recordPhonicsLearned,
      recordEnglishWordLearned,
      recordSudokuComplete,
      recordMathSolved,
      recordSchulteComplete,
      saveArtwork,
      deleteArtwork,
      completeTodayLifeTask,
      recordEncyclopediaLearned,
      recordBlueprintComplete,
      feedPet,
      buyOrToggleAccessory,
      updateSettings,
      importStateJson,
      resetAllProgress,
    }),
    [
      state,
      activeTab,
      immersiveMode,
      confettiSeq,
      triggerConfetti,
      sessionSeconds,
      eyeCareLocked,
      unlockEyeCare,
      awardStars,
      claimDailyChest,
      celebrationToast,
      recordHanziMastery,
      recordStoryComplete,
      addAiStory,
      recordPhonicsLearned,
      recordEnglishWordLearned,
      recordSudokuComplete,
      recordMathSolved,
      recordSchulteComplete,
      saveArtwork,
      deleteArtwork,
      completeTodayLifeTask,
      recordEncyclopediaLearned,
      recordBlueprintComplete,
      feedPet,
      buyOrToggleAccessory,
      updateSettings,
      importStateJson,
      resetAllProgress,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
