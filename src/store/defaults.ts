import type { DailyQuestState, PersistedState } from '../types';

export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function emptyDailyQuest(date = todayKey()): DailyQuestState {
  return {
    date,
    hanziDone: false,
    mathDone: false,
    storyOrEnglishDone: false,
    chestClaimed: false,
  };
}

export const DEFAULT_STATE: PersistedState = {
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
    eyeCareMinutes: 40,
    careIntervalVersion: 2,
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
