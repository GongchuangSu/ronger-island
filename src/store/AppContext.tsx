import { setPaused } from '../utils/activity';
import { useBedtime } from './useBedtime';
import { isBedtime } from '../utils/bedtime';
import { Bedtime } from '../components/Bedtime';
import { useCareClock } from './useCareClock';
import { completeLesson, markReviewMiss, reviewCharacter } from '../utils/hanziProgress';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import type { AppSettings, ArtworkItem, PersistedState, StoryBook, TabId } from '../types';
import { setSoundEnabled, playCelebration, playStarCollect } from '../utils/sound';
import { setBgmEnabled, unlockBgmOnGesture } from '../utils/bgm';
import { setGlobalSpeechRate, stopSpeaking } from '../utils/speech';

import { attempt, flags, dailySteps } from '../utils/learning';
import { cardSubjects } from '../data/courseIndex';
import { normalizeMath, validateMain } from './backup';
import { keys, persist, readRecord } from './storage';
import { DEFAULT_STATE, emptyDailyQuest, todayKey } from './defaults';

function loadInitialState(): PersistedState {
  return readRecord(keys.main, DEFAULT_STATE, value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid state');
    const parsed = value as Partial<PersistedState>;
    const savedQuest = parsed.dailyQuest;
    const activeQuest =
      savedQuest && savedQuest.date === todayKey() ? savedQuest : emptyDailyQuest();
    const next = {
      ...DEFAULT_STATE,
      ...parsed,
      dailyQuest: activeQuest,
      pet: { ...DEFAULT_STATE.pet, ...(parsed.pet || {}) },
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {}),
        ai: DEFAULT_STATE.settings.ai,
      },
    };
    // Old profiles stored the 20-minute default even when never edited.
    // Settings saved after this upgrade can explicitly select 20 again.
    if (parsed.settings?.careIntervalVersion === undefined && parsed.settings?.eyeCareMinutes === 20) {
      next.settings.eyeCareMinutes = DEFAULT_STATE.settings.eyeCareMinutes;
    }
    validateMain(next);
    normalizeMath(next);
    return next;
  });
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
  practiceIds: string[];
  startPractice: (ids: string[]) => void;
  recordHint: (id: string, assisted?: boolean) => void;
  recordAnswer: (id: string, correct: boolean, hinted?: boolean) => void;
  setActiveTab: (tab: TabId) => void;
  immersiveMode: boolean;
  setImmersiveMode: (v: boolean) => void;
  confettiSeq: number;
  triggerConfetti: () => void;
  eyeCareLocked: boolean;
  bedtimeUntil: number;
  relockBedtime: () => void;
  restUntil: number | null;
  unlockEyeCare: () => void;
  awardStars: (amount: number, reason?: string) => void;
  claimDailyChest: () => boolean;
  celebrationToast: { message: string; stars: number } | null;
  recordHanziMastery: (char: string) => void;
  recordReview: (char: string, correct: boolean, final: boolean) => void;
  recordStoryComplete: (storyId: string) => void;
  addAiStory: (story: StoryBook) => void;
  recordPhonicsLearned: (letter: string) => void;
  recordEnglishWordLearned: (wordId: string) => void;
  recordSudokuComplete: (puzzleLabel: string) => void;
  recordMathSolved: (problemId: string, starsEarned?: number) => void;
  recordSchulteComplete: (modeKey: string, seconds: number) => boolean;
  saveArtwork: (sentence: string, imageDataUrl: string) => boolean;
  deleteArtwork: (id: string) => void;
  completeTodayLifeTask: () => boolean;
  recordEncyclopediaLearned: (entryId: string, title?: string) => void;
  recordBlueprintComplete: (blueprintId: string, title?: string) => void;
  feedPet: (cost: number, xpGain: number) => boolean;
  buyOrToggleAccessory: (id: string, slot: 'hat' | 'glasses', cost: number) => 'equipped' | 'unequipped' | 'insufficient';
  updateSettings: (partial: Partial<AppSettings>) => void;
  applyRestoredState: (state: PersistedState, keepClock?: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [practiceIds, setPracticeIds] = useState<string[]>([]);
  const startPractice = useCallback((ids:string[]) => {
    setPracticeIds(ids);
    setActiveTab('practice');
    window.scrollTo(0,0);
  }, []);
  const recordHint = useCallback((id:string, assisted=false) => {
    if (!cardSubjects.has(id)) return;
    setState(prev=>{
      const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
      const field = assisted ? 'assisted' : 'hints';
      if (q[field]?.includes(id)) return prev;
      return {...prev,dailyQuest:{...q,[field]:[...(q[field] ?? []),id]}};
    });
  }, []);
  const recordAnswer = useCallback((id:string, correct:boolean, hinted=false) => {
    const date = todayKey();
    const subject = cardSubjects.get(id);
    if (!subject) return;
    setState(prev => {
      const q = prev.dailyQuest.date === date ? prev.dailyQuest : emptyDailyQuest();
      const credit = correct && (id.startsWith('word:') || (id.startsWith('theme:') &&
        dailySteps({...prev,dailyQuest:q}).some(step=>step.id===id)));
      return {...prev, learning:attempt(prev.learning,date,id,correct,hinted || !!q.hints?.includes(id), q.assisted?.includes(id)),
        dailyQuest:credit ? {...q,[flags[subject]]:true} : q};
    });
  }, []);

  useEffect(() => {
    const refresh = () => {
      if (state.dailyQuest.date === todayKey()) return;
      setState(prev=>prev.dailyQuest.date===todayKey()?prev:{...prev,dailyQuest:emptyDailyQuest()});
      setActiveTab(tab=>tab==='practice'?'home':tab);
    };
    const midnight = new Date();
    midnight.setHours(24,0,0,0);
    const timer = window.setTimeout(refresh,midnight.getTime()-Date.now()+50);
    document.addEventListener('visibilitychange',refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',refresh);
    };
  }, [state.dailyQuest.date]);
  const [immersiveMode, setImmersiveMode] = useState(false);
  const [confettiSeq, setConfettiSeq] = useState(0);
  const {asleep, until: bedtimeUntil, unlock, relock: relockBedtime} = useBedtime();
  const { eyeCareLocked, restUntil, unlockEyeCare } = useCareClock(state.settings, setState, asleep);
  const [celebrationToast, setCelebrationToast] = useState<{ message: string; stars: number } | null>(null);

  const triggerConfetti = useCallback(() => {
    setConfettiSeq((n) => n + 1);
  }, []);

  // Migrate older saves once. Never persist an API key to the learning record.
  const lastStored = useRef(state);
  useEffect(() => {
    const saved = readRecord(keys.main, null, raw => (raw as PersistedState)?.settings?.ai);
    if (saved?.apiKey) persist(keys.main, lastStored.current);
  }, []);
  useEffect(() => {
    if (state !== lastStored.current) {
      persist(keys.main, state);
      lastStored.current = state;
    }
  }, [state]);

  React.useLayoutEffect(() => {
    if (asleep) {
      setActiveTab('home');
      setImmersiveMode(false);
      setCelebrationToast(null);
      try { sessionStorage.removeItem('island:retry'); } catch { /* Storage is optional. */ }
    }
    setGlobalSpeechRate(state.settings.speechRate);
    function sync(hidden = document.hidden) {
      const paused = hidden || asleep || (isBedtime() && Date.now() >= bedtimeUntil) || eyeCareLocked;
      setPaused(paused);
      setSoundEnabled(!paused && state.settings.soundEnabled);
      setBgmEnabled(!paused && state.settings.bgmEnabled);
      if (paused) {
        stopSpeaking();
        document.querySelectorAll('audio').forEach(audio => audio.pause());
      }
    }
    const change = () => sync();
    const hide = () => sync(true);
    sync();
    document.addEventListener('visibilitychange',change);
    window.addEventListener('pagehide',hide);
    window.addEventListener('pageshow',change);
    return () => {
      document.removeEventListener('visibilitychange',change);
      window.removeEventListener('pagehide',hide);
      window.removeEventListener('pageshow',change);
    };
  }, [asleep, bedtimeUntil, eyeCareLocked, state.settings.soundEnabled, state.settings.speechRate, state.settings.bgmEnabled]);

  useEffect(() => {
    const onPointer = () => unlockBgmOnGesture();
    window.addEventListener('pointerdown', onPointer, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointer);
  }, []);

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
    const current = state.dailyQuest;
    if (current.date !== todayKey() || current.chestClaimed || !current.hanziDone ||
        !current.mathDone || !current.storyOrEnglishDone) return false;
    setState((prev) => {
      const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
      if (!q.hanziDone || !q.mathDone || !q.storyOrEnglishDone || q.chestClaimed) {
        return prev;
      }
      return {
        ...prev,
        stars: prev.stars + 10,
        dailyQuest: { ...q, chestClaimed: true },
      };
    });
    playCelebration();
    triggerConfetti();
    showToast('打开今日神秘大宝箱！', 10);
    return true;
  }, [state.dailyQuest, showToast, triggerConfetti]);

  const recordHanziMastery = useCallback(
    (char: string) => {
      const earnedStars = 3;
      playStarCollect();
      triggerConfetti();
      const now = Date.now();
      setState((prev) => {
        const existing = prev.hanziProgress[char];
        const q = prev.dailyQuest.date === todayKey() ? prev.dailyQuest : emptyDailyQuest();
        const nextState: PersistedState = {
          ...prev,
          stars: prev.stars + earnedStars,
          dailyQuest: { ...q, hanziDone: true },
          hanziProgress: {
            ...prev.hanziProgress,
            [char]: completeLesson(char, existing, now),
          },
        };
        nextState.unlockedStickers = computeUnlockedStickers(nextState);
        return nextState;
      });
      showToast(`太棒了！学会了「${char}」`, earnedStars);
    },
    [showToast, triggerConfetti]
  );

  const recordReview = useCallback((char: string, correct: boolean, final: boolean) => {
    const now = Date.now();
    setState((prev) => {
      const current = prev.hanziProgress[char];
      if (!current) return prev;
      const updated = correct ? reviewCharacter(current, true, now) : markReviewMiss(current, now);
      if (updated === current) return prev;
      return {
        ...prev,
        hanziProgress: { ...prev.hanziProgress, [char]: updated },
        stars: prev.stars + (correct && final ? 4 : 0),
      };
    });
    if (correct && final) {
      triggerConfetti();
      showToast('完成全部到期复习！', 4);
    }
  }, [showToast, triggerConfetti]);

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
          stars: prev.stars + (completed === prev.completedStories ? 0 : 5),
          completedStories: completed,
          dailyQuest: { ...q, storyOrEnglishDone: true },
        };
        nextState.unlockedStickers = computeUnlockedStickers(nextState);
        return nextState;
      });
      showToast('读完一本好听的故事！', state.completedStories.includes(storyId) ? 0 : 5);
    },
    [showToast, triggerConfetti, state.completedStories]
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
      const nextState: PersistedState = {
        ...prev,
        stars: prev.stars + 1,
        learnedPhonics: [...prev.learnedPhonics, letter],
      };
      nextState.unlockedStickers = computeUnlockedStickers(nextState);
      return nextState;
    });
  }, []);

  const recordEnglishWordLearned = useCallback((wordId: string) => {
    setState((prev) => {
      if (prev.learnedEnglishWords.includes(wordId)) return prev;
      const nextState: PersistedState = {
        ...prev,
        stars: prev.stars + 1,
        learnedEnglishWords: [...prev.learnedEnglishWords, wordId],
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
        const solved = !cardSubjects.has('math:' + problemId) || prev.solvedMathIds.includes(problemId)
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
      const item: ArtworkItem = {
        id: `art-${Date.now()}`,
        sentence: sentence.trim() || '我的奇幻岛小画作',
        imageDataUrl,
        createdAt: Date.now(),
      };
      const next = {
        ...state, stars: state.stars + 4,
        artworks: [item, ...state.artworks].slice(0, 12),
      };
      next.unlockedStickers = computeUnlockedStickers(next);
      if (!persist(keys.main, next, false)) return false;
      lastStored.current = next;
      setState(next);
      playStarCollect();
      triggerConfetti();
      showToast('原创绘本作品已保存！', 4);
      return true;
    },
    [showToast, triggerConfetti, state]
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
        const nextState: PersistedState = {
          ...prev,
          stars: prev.stars + (isNew ? 3 : 1),
          learnedEncyclopediaIds: nextList,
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
        ai: DEFAULT_STATE.settings.ai,
      },
    }));
  }, []);

  const applyRestoredState = useCallback((next: PersistedState, keepClock = false) => {
    lastStored.current = next;
    setState(next);
    setCelebrationToast(null);
    if (!keepClock) unlockEyeCare();
  }, [unlockEyeCare]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      activeTab,
      practiceIds, startPractice, recordAnswer, recordHint,
      setActiveTab,
      immersiveMode,
      setImmersiveMode,
      confettiSeq,
      triggerConfetti,
      eyeCareLocked,
      bedtimeUntil, relockBedtime,
      restUntil,
      unlockEyeCare,
      awardStars,
      claimDailyChest,
      celebrationToast,
      recordHanziMastery,
      recordReview,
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
      applyRestoredState,
    }),
    [
      state,
      activeTab,
      practiceIds, startPractice, recordAnswer, recordHint,
      immersiveMode,
      confettiSeq,
      triggerConfetti,
      eyeCareLocked,
      bedtimeUntil, relockBedtime,
      restUntil,
      unlockEyeCare,
      awardStars,
      claimDailyChest,
      celebrationToast,
      recordHanziMastery,
      recordReview,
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
      applyRestoredState,
    ]
  );

  return <AppContext.Provider value={value}>{asleep ? <Bedtime onUnlock={unlock} /> : children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
