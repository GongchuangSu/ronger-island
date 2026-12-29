import { HANZI_LIST } from './hanziData';
import { ENGLISH_WORDS } from './englishData';
import { ENCYCLOPEDIA_ENTRIES } from './encyclopediaData';

export type BlockTypeId = 'wood' | 'brick' | 'leaf' | 'flower' | 'lantern' | 'rainbow';

export interface PlacedBlock {
  id: string;
  x: number;
  y: number;
  z: number;
  type: BlockTypeId;
}

export interface BlockPaletteItem {
  id: BlockTypeId;
  name: string;
  emoji: string;
  color: string;
  glow?: boolean;
}

export const BLOCK_PALETTE: BlockPaletteItem[] = [
  { id: 'wood', name: '暖木块', emoji: '🪵', color: '#C68B59' },
  { id: 'brick', name: '红砖块', emoji: '🧱', color: '#DF5A42' },
  { id: 'leaf', name: '树叶块', emoji: '🌿', color: '#4FA853' },
  { id: 'flower', name: '花朵块', emoji: '🌸', color: '#F472B6' },
  { id: 'lantern', name: '发光灯', emoji: '🏮', color: '#FDE047', glow: true },
  { id: 'rainbow', name: '彩虹砖', emoji: '🌈', color: '#60A5FA' },
];

export interface ChestMicroChallenge {
  category: '汉字宝箱' | '英语宝箱' | '口算宝箱' | '百科宝箱';
  badgeColor: string;
  prompt: string;
  speech: string;
  speechLang: 'zh' | 'en';
  options: { label: string; emoji?: string; isCorrect: boolean }[];
  rewardBlocks: number;
  successSpeech: string;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Generate a joyful 5-second learning micro-challenge when opening a 3D island chest! */
export function generateChestChallenge(): ChestMicroChallenge {
  const roll = Math.floor(Math.random() * 4);

  // 0. 汉字识字宝箱
  if (roll === 0) {
    const target = pickRandom(HANZI_LIST);
    const distractors = shuffle(HANZI_LIST.filter((h) => h.char !== target.char)).slice(0, 2);
    const options = shuffle([
      { label: target.char, emoji: '✨', isCorrect: true },
      ...distractors.map((d) => ({ label: d.char, emoji: '✨', isCorrect: false })),
    ]);
    return {
      category: '汉字宝箱',
      badgeColor: '#E06D14',
      prompt: `请找出表示「${target.visualEmoji} ${target.meaning}」的汉字宝宝（${target.pinyin}）：`,
      speech: `请找出念 ${target.words[0] || target.char} 的汉字宝宝！`,
      speechLang: 'zh',
      options,
      rewardBlocks: 3,
      successSpeech: `答对啦！这就是${target.char}！送你三块神奇建造积木！`,
    };
  }

  // 1. 英语听力/看词宝箱
  if (roll === 1) {
    const target = pickRandom(ENGLISH_WORDS);
    const distractors = shuffle(ENGLISH_WORDS.filter((w) => w.id !== target.id)).slice(0, 2);
    const options = shuffle([
      { label: target.zh, emoji: target.emoji, isCorrect: true },
      ...distractors.map((d) => ({ label: d.zh, emoji: d.emoji, isCorrect: false })),
    ]);
    return {
      category: '英语宝箱',
      badgeColor: '#2B72B8',
      prompt: `英语词「${target.word}」是什么意思呢？`,
      speech: target.word,
      speechLang: 'en',
      options,
      rewardBlocks: 3,
      successSpeech: `太棒啦！${target.word}就是${target.zh}！送你三块建造积木！`,
    };
  }

  // 2. 趣味口算宝箱 (5-7岁 20以内加减)
  if (roll === 2) {
    const isAdd = Math.random() > 0.35;
    let a = Math.floor(Math.random() * 9) + 2;
    let b = Math.floor(Math.random() * 8) + 2;
    let ans = a + b;
    let expr = `${a} + ${b} = ?`;
    let spoken = `${a} 加 ${b} 等于几呀？`;
    if (!isAdd) {
      a = Math.floor(Math.random() * 9) + 8;
      b = Math.floor(Math.random() * (a - 2)) + 1;
      ans = a - b;
      expr = `${a} - ${b} = ?`;
      spoken = `${a} 减 ${b} 等于几呀？`;
    }
    const wrong1 = Math.max(1, ans + (Math.random() > 0.5 ? 1 : -1));
    const wrong2 = Math.max(1, ans + 2 === wrong1 ? ans - 2 : ans + 2);
    const options = shuffle([
      { label: String(ans), emoji: '🧮', isCorrect: true },
      { label: String(wrong1 === ans ? ans + 3 : wrong1), emoji: '🧮', isCorrect: false },
      { label: String(wrong2 === ans || wrong2 === wrong1 ? ans + 4 : wrong2), emoji: '🧮', isCorrect: false },
    ]);
    return {
      category: '口算宝箱',
      badgeColor: '#D95D39',
      prompt: `帮小兔子算一算：${expr}`,
      speech: spoken,
      speechLang: 'zh',
      options,
      rewardBlocks: 3,
      successSpeech: `算得真快真准！答案就是${ans}！送你三块建造积木！`,
    };
  }

  // 3. 奇幻百科宝箱
  const entry = pickRandom(ENCYCLOPEDIA_ENTRIES);
  return {
    category: '百科宝箱',
    badgeColor: '#248F5F',
    prompt: `${entry.emoji} ${entry.quiz.question}`,
    speech: entry.quiz.question,
    speechLang: 'zh',
    options: shuffle(entry.quiz.options),
    rewardBlocks: 4,
    successSpeech: `百科小博士太厉害啦！送你四块神奇建造积木！`,
  };
}
