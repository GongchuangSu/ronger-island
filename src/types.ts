export type TabId =
  | 'home'
  | 'practice'
  | 'hanzi'
  | 'story'
  | 'english'
  | 'math'
  | 'encyclopedia'
  | 'blocks'
  | 'pet'
  | 'parent';

export interface HanziItem {
  char: string;
  pinyin: string;
  meaning: string;
  visualEmoji: string;
  visualHint: string; // 象形/记忆联想小故事
  rhyme: string; // 趣味顺口溜
  words: string[]; // 常用组词
  sentence: string; // 情景例句
  islandId: string;
  strokeCount: number;
}

export interface HanziIslandGroup {
  id: string;
  name: string;
  subtitle: string;
  emoji: string;
  accentColor: string;
  softBg: string;
}

export interface HanziProgress {
  char: string;
  mastered: boolean;
  stars: number; // 1-3
  practiceCount: number;
  reviewStage?: number;
  reviewMissed?: boolean; // A miss stays attached to the due character until it is corrected.
  lastPracticedAt: number;
  nextReviewAt: number; // Spaced repetition timestamp
}

export interface StoryChoice {
  label: string;
  emoji: string;
  nextPageId: string;
  feedback: string;
}

export interface StoryPage {
  speaker?: import('./data/storyVoices').Speaker;
  id: string;
  text: string;
  highlightChars?: string[];
  illustration: string;
  narrationNote?: string;
  choices?: StoryChoice[];
  nextPageId?: string;
}

export interface StoryQuiz {
  question: string;
  options: { label: string; emoji: string; isCorrect: boolean }[];
  encouragement: string;
}

export interface StoryBook {
  id: string;
  title: string;
  subtitle: string;
  coverImage: string;
  targetChars: string[];
  pages: StoryPage[];
  quiz: StoryQuiz[];
  isAiGenerated?: boolean;
}

export interface PhonicsItem {
  letter: string;
  phonetic: string;
  soundCue: string; // spoken clue e.g. "ah"
  word: string;
  wordZh: string;
  emoji: string;
  chant: string;
}

export interface EnglishWord {
  id: string;
  word: string;
  zh: string;
  emoji: string;
  categoryId: string;
  sentence: string;
  sentenceZh: string;
}

export interface EnglishCategory {
  id: string;
  name: string;
  nameEn: string;
  emoji: string;
  accentColor: string;
  softBg: string;
}

export interface PetSnack {
  id: string;
  name: string;
  emoji: string;
  cost: number;
  xpGain: number;
  reaction: string;
}

export interface PetAccessory {
  id: string;
  name: string;
  emoji: string;
  cost: number;
  slot: 'hat' | 'glasses';
}

export interface StickerDef {
  id: string;
  name: string;
  emoji: string;
  description: string;
}

export interface AiConfig {
  provider: 'openai' | 'gemini';
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AppSettings {
  age?: 5 | 6 | 7;
  adaptive?: boolean;
  speechRate: number; // 0.75 (slow) | 0.92 (normal)
  soundEnabled: boolean;
  bgmEnabled: boolean;
  showPinyin: boolean;
  restMinutes?: 0 | 5 | 10;
  flatMode?: boolean;
  readPracticeAloud?: boolean;
  eyeCareMinutes: number; // 0 (off) | 15 | 20 | 30 | 40
  careIntervalVersion?: 2;
  childName: string;
  ai: AiConfig;
}

export interface DailyQuestState {
  hints?: string[];
  assisted?: string[];
  date: string; // YYYY-MM-DD
  hanziDone: boolean;
  mathDone: boolean;
  storyOrEnglishDone: boolean;
  chestClaimed: boolean;
}

export interface ArtworkItem {
  id: string;
  sentence: string;
  imageDataUrl: string;
  createdAt: number;
}

export interface PetState {
  xp: number;
  level: number;
  equippedHat: string | null;
  equippedGlasses: string | null;
  ownedAccessories: string[];
  fedCount: number;
}

export interface PersistedState {
  learning?: import('./utils/learning').LearningLog;
  stars: number;
  hanziProgress: Record<string, HanziProgress>;
  completedStories: string[];
  aiStories: StoryBook[];
  learnedPhonics: string[];
  learnedEnglishWords: string[];
  completedSudoku: number;
  solvedMathIds: string[];
  bestSchulteSec: Record<string, number>;
  artworks: ArtworkItem[];
  completedLifeTaskDates: string[];
  learnedEncyclopediaIds: string[];
  completedBlueprints: string[];
  unlockedStickers: string[];
  pet: PetState;
  settings: AppSettings;
  dailyMinutes: Record<string, number>; // YYYY-MM-DD -> minutes
  dailyQuest: DailyQuestState;
}
