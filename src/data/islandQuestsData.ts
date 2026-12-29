import { HANZI_LIST } from './hanziData';
import { ENGLISH_WORDS } from './englishData';
import { ENCYCLOPEDIA_ENTRIES } from './encyclopediaData';

export const ISLAND_RADIUS = 22.0;
export const WALK_RADIUS = 20.4;
export const BLOCK_GRID = 0.85;

export type BlockTypeId =
  | 'wood'
  | 'brick'
  | 'stone'
  | 'leaf'
  | 'flower'
  | 'sunflower'
  | 'lantern'
  | 'rainbow';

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
  { id: 'stone', name: '城堡石', emoji: '🏰', color: '#94A3B8' },
  { id: 'leaf', name: '绿树叶', emoji: '🌿', color: '#4FA853' },
  { id: 'flower', name: '粉花丛', emoji: '🌸', color: '#F472B6' },
  { id: 'sunflower', name: '向日葵', emoji: '🌻', color: '#FACC15' },
  { id: 'lantern', name: '发光灯', emoji: '🏮', color: '#FDE047', glow: true },
  { id: 'rainbow', name: '彩虹砖', emoji: '🌈', color: '#60A5FA' },
];

/** 24 collectible 3D golden stars scattered across all 5 biomes of the grand island */
export const STAR_COORDS: [number, number][] = [
  // Central Meadow
  [-3.2, 2.2],
  [3.4, 2.0],
  [0.0, -4.6],
  [0.0, 6.2],
  // West Pond, Bamboo & Carnival
  [-6.8, -0.4],
  [-11.0, -3.5],
  [-14.5, 0.5],
  [-11.2, 5.2],
  [-15.2, 5.5],
  // North Snow Peak & Dinosaur Valley
  [-5.2, -11.5],
  [0.0, -10.8],
  [5.4, -11.5],
  [9.2, -13.2],
  [-8.5, -13.6],
  // East Cherry Blossom Woods & Campsite
  [7.2, -0.5],
  [12.2, -3.2],
  [15.4, 0.6],
  [11.8, 5.0],
  [14.8, -6.2],
  // South Dolphin Beach & Lighthouse Harbor
  [-5.2, 12.6],
  [0.0, 14.5],
  [5.5, 12.8],
  [-2.5, 16.2],
  [2.8, 16.2],
];

/** 10 glowing 3D Knowledge Treasure Chests across the island */
export const CHEST_COORDS: [number, number][] = [
  [-3.2, 4.6],    // Right near start so kids discover immediately!
  [3.4, 4.4],
  [-8.8, -2.8],   // Near Hanzi Bamboo Grove
  [9.0, -2.5],    // Near Cherry Blossom Story Woods
  [-12.2, 3.2],   // Near Carnival Ferris Wheel
  [12.5, 2.8],    // Near Starry Campsite
  [-4.2, -13.5],  // Near Snowman Peak
  [4.8, -13.0],   // Near Dinosaur Garden
  [-3.8, 13.8],   // West Beach Cove
  [6.4, 10.6],    // Near Lighthouse Harbor
];

export interface ScenicSpotDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  msg: string;
}

export const SCENIC_SPOTS: ScenicSpotDef[] = [
  { id: 'fountain', x: 0, z: -2.2, radius: 2.5, msg: '⛲ 来到中心许愿喷泉！水花闪闪发亮！' },
  { id: 'pond', x: -6.8, z: -0.4, radius: 2.8, msg: '🦆 走上木拱桥啦！看看荷花池里的小鸭和小鱼！' },
  { id: 'ferris', x: -15.6, z: 0.2, radius: 3.0, msg: '🎡 发现童话摩天轮游乐场！' },
  { id: 'carousel', x: -14.2, z: -5.2, radius: 2.8, msg: '🎠 叮当叮当！旋转木马转起来啦！' },
  { id: 'camp', x: 15.2, z: 0.6, radius: 3.0, msg: '🏕️ 来到樱花露营营地！篝火暖洋洋的！' },
  { id: 'cherry', x: 11.2, z: -6.8, radius: 3.0, msg: '🌸 穿过粉色樱花林，花瓣飘落真美呀！' },
  { id: 'dino', x: 6.8, z: -13.4, radius: 3.2, msg: '🦕 哇！走进恐龙秘密花园，长颈腕龙和三角龙在散步！' },
  { id: 'snow', x: -6.8, z: -14.0, radius: 3.2, msg: '⛄ 来到北坡冰雪小屋！可爱的小雪人在向你挥手！' },
  { id: 'beach', x: 0, z: 16.5, radius: 3.4, msg: '🏖️ 到达阳光海豚湾！快看两只海豚跃出海面啦！' },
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
      rewardBlocks: 4,
      successSpeech: `答对啦！这就是${target.char}！送你四块神奇建造积木！`,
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
      rewardBlocks: 4,
      successSpeech: `太棒啦！${target.word}就是${target.zh}！送你四块建造积木！`,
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
      rewardBlocks: 4,
      successSpeech: `算得真快真准！答案就是${ans}！送你四块建造积木！`,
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
    rewardBlocks: 5,
    successSpeech: `百科小博士太厉害啦！送你五块神奇建造积木！`,
  };
}
