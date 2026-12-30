import type { TabId } from '../types';
import { HANZI_LIST } from './hanziData';
import { ENGLISH_WORDS } from './englishData';
import { ENCYCLOPEDIA_ENTRIES } from './encyclopediaData';

export const WORLD_BOUNDARY = 30.5;
export const BLOCK_GRID = 0.85;

export interface IslandZoneDef {
  id: TabId;
  name: string;
  shortName: string;
  emoji: string;
  cx: number;
  cz: number;
  radius: number;
  topColor: string;
  cliffColor: string;
  accent: string;
  bg: string;
  labelHeight: number;
  cameraOffset: [number, number, number];
  desc: string;
  speech: string;
}

export interface SeaBridgeDef {
  id: string;
  name: string;
  from: [number, number];
  to: [number, number];
  width: number;
  archHeight: number;
  deckColor: string;
  railColor: string;
}

/** 6 Independent Themed Islands in the FluffyEar Archipelago */
export const ARCHIPELAGO_ISLANDS: IslandZoneDef[] = [
  {
    id: 'pet',
    name: '萌宠主岛',
    shortName: '萌宠岛',
    emoji: '🐰',
    cx: 0,
    cz: 0,
    radius: 8.2,
    topColor: '#78CA69',
    cliffColor: '#C58D62',
    accent: '#7C4DFF',
    bg: '#F5F1FF',
    labelHeight: 3.5,
    cameraOffset: [0, 11.5, 15.5],
    desc: '奇幻群岛的中心大橡树岛！有绒绒的树屋、许愿喷泉、胡萝卜菜园和出海码头。',
    speech: '回到中央萌宠主岛啦！从这里可以走跨海大桥，或者开小帆船去其他五座主题岛屿哦！',
  },
  {
    id: 'hanzi',
    name: '趣味汉字岛',
    shortName: '汉字岛',
    emoji: '✏️',
    cx: -17.0,
    cz: -11.0,
    radius: 7.6,
    topColor: '#62BF68',
    cliffColor: '#B9855B',
    accent: '#E06D14',
    bg: '#FFF4E6',
    labelHeight: 3.3,
    cameraOffset: [-21.5, 11.5, -0.5],
    desc: '翠绿竹林环绕的东方小岛！含 96 字象形趣认、竹亭大毛笔、小鸭荷花池与组词连连看。',
    speech: '走过红栏木拱跨海大桥，来到趣味汉字岛啦！竹林亭子里藏着会变魔术的汉字宝宝！',
  },
  {
    id: 'encyclopedia',
    name: '奇幻百科岛',
    shortName: '百科岛',
    emoji: '🔭',
    cx: 0.0,
    cz: -21.5,
    radius: 7.8,
    topColor: '#88CF7A',
    cliffColor: '#9E8575',
    accent: '#2B59C3',
    bg: '#EEF4FF',
    labelHeight: 3.7,
    cameraOffset: [0.5, 12.2, -9.5],
    desc: '北极雪屋与恐龙花园共存的神秘科学岛！含高山天文台、八大行星、月相与磁铁实验。',
    speech: '穿过星光石桥到达奇幻百科岛！一边是雪人冰屋，一边是长颈恐龙，山顶还有天文台哦！',
  },
  {
    id: 'math',
    name: '思维数学岛',
    shortName: '数学岛',
    emoji: '🧩',
    cx: -17.0,
    cz: 11.2,
    radius: 7.8,
    topColor: '#84D062',
    cliffColor: '#C58A60',
    accent: '#D95D39',
    bg: '#FFF2EE',
    labelHeight: 3.5,
    cameraOffset: [-21.5, 12.0, 22.5],
    desc: '热闹的游乐嘉年华之岛！风车城堡、三节小火车、大摩天轮、旋转木马与无限数独奥数！',
    speech: '走过彩虹跨海大桥，来到思维数学嘉年华岛！快看旋转的摩天轮、木马和小火车！',
  },
  {
    id: 'story',
    name: '互动故事岛',
    shortName: '故事岛',
    emoji: '🍄',
    cx: 18.0,
    cz: -10.5,
    radius: 7.8,
    topColor: '#96D884',
    cliffColor: '#C88D6B',
    accent: '#248F5F',
    bg: '#ECF9F2',
    labelHeight: 3.4,
    cameraOffset: [22.0, 11.5, 0.5],
    desc: '乘小船才能抵达的粉色樱花童话岛！大红蘑菇屋、星空露营篝火与互动有声绘本！',
    speech: '开着小帆船穿过蓝色大海，抵达粉色樱花故事岛啦！大红蘑菇屋和星空篝火在等你！',
  },
  {
    id: 'english',
    name: '快乐英语岛',
    shortName: '英语岛',
    emoji: '🎈',
    cx: 17.0,
    cz: 11.8,
    radius: 7.8,
    topColor: '#F5DF9F',
    cliffColor: '#C49062',
    accent: '#2B72B8',
    bg: '#EBF6FF',
    labelHeight: 3.7,
    cameraOffset: [21.5, 12.0, 23.0],
    desc: '阳光海豚湾热带海岛！红白灯塔、热气球、棕榈沙滩、跳跃海豚与自然拼读工坊！',
    speech: '开小船抵达热带海豚英语岛啦！看看灯塔、热气球和海面上跳跃的小海豚吧！',
  },
  {
    id: 'blocks',
    name: '积木工坊岛',
    shortName: '积木岛',
    emoji: '🧱',
    cx: 0.0,
    cz: 20.8,
    radius: 7.6,
    topColor: '#9EE070',
    cliffColor: '#C98C5E',
    accent: '#EA580C',
    bg: '#FFF7ED',
    labelHeight: 3.6,
    cameraOffset: [0.5, 11.8, 32.5],
    desc: '3D 乐高式创意积木工坊！支持 360° 自由旋转、步骤拆解学搭、动态示例与爆炸透视！',
    speech: '走过彩虹积木跨海桥，来到积木工坊岛啦！快进去亲手搭建会旋转的 3D 积木模型吧！',
  },
];

/** 3 Scenic Cross-Sea Bridges connecting Central Pet Island to Hanzi, Encyclopedia & Math Islands
 *  (Story Island & English Island are reached by sailing the 3D boat across the sparkling sea!) */
export const SEA_BRIDGES: SeaBridgeDef[] = [
  {
    id: 'bridge-hanzi',
    name: '红栏木拱跨海桥',
    from: [-6.4, -4.1],
    to: [-11.0, -7.1],
    width: 2.3,
    archHeight: 1.05,
    deckColor: '#D49A6A',
    railColor: '#D95D39',
  },
  {
    id: 'bridge-ency',
    name: '星光石拱跨海桥',
    from: [0, -7.8],
    to: [0, -14.1],
    width: 2.3,
    archHeight: 1.1,
    deckColor: '#E5DEC9',
    railColor: '#2B59C3',
  },
  {
    id: 'bridge-math',
    name: '彩虹游乐跨海桥',
    from: [-6.4, 4.2],
    to: [-10.9, 7.2],
    width: 2.3,
    archHeight: 1.05,
    deckColor: '#F4C983',
    railColor: '#EC4899',
  },
  {
    id: 'bridge-blocks',
    name: '彩虹积木跨海桥',
    from: [0, 7.8],
    to: [0, 13.5],
    width: 2.3,
    archHeight: 1.05,
    deckColor: '#FDE68A',
    railColor: '#EA580C',
  },
];

/** Compute whether a world coordinate (x, z) is on an island, a cross-sea bridge, or the ocean! */
export function getSurfaceState(
  x: number,
  z: number
): { surface: 'island' | 'bridge' | 'ocean'; y: number; islandId: TabId | null; bridgeId: string | null } {
  // 1. Check walkable cross-sea bridges first (smooth parabolic arch over the water)
  for (const b of SEA_BRIDGES) {
    const [x1, z1] = b.from;
    const [x2, z2] = b.to;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 0.001) continue;
    const t = ((x - x1) * dx + (z - z1) * dz) / lenSq;
    if (t >= -0.06 && t <= 1.06) {
      const clampedT = Math.max(0, Math.min(1, t));
      const px = x1 + clampedT * dx;
      const pz = z1 + clampedT * dz;
      const perpDist = Math.hypot(x - px, z - pz);
      if (perpDist <= b.width * 0.56) {
        const archY = Math.sin(clampedT * Math.PI) * b.archHeight;
        return { surface: 'bridge', y: 0.38 + archY, islandId: null, bridgeId: b.id };
      }
    }
  }

  // 2. Check the 6 independent islands
  for (const isl of ARCHIPELAGO_ISLANDS) {
    const d = Math.hypot(x - isl.cx, z - isl.cz);
    if (d <= isl.radius - 0.35) {
      return { surface: 'island', y: 0.36, islandId: isl.id, bridgeId: null };
    }
  }

  // 3. Otherwise it's the open sparkling turquoise ocean -> Sailboat Mode!
  return { surface: 'ocean', y: -0.78, islandId: null, bridgeId: null };
}

export function isPointOnAnyIsland(x: number, z: number): boolean {
  for (const isl of ARCHIPELAGO_ISLANDS) {
    if (Math.hypot(x - isl.cx, z - isl.cz) <= isl.radius - 0.6) return true;
  }
  return false;
}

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

/** 30 Collectible 3D Golden Stars across all 6 islands, 3 sea bridges & open sea lanes! */
export const STAR_COORDS: [number, number][] = [
  // Central Pet Hub (4)
  [-3.2, 2.5],
  [3.4, 2.2],
  [0.0, -5.2],
  [4.8, -1.8],
  // On the 4 Cross-Sea Bridges (4)
  [-8.7, -5.6],
  [0.0, -11.0],
  [-8.6, 5.7],
  [0.0, 10.6],
  // Hanzi Bamboo Island (4)
  [-14.2, -9.8],
  [-19.6, -13.2],
  [-14.0, -14.2],
  [-20.8, -8.5],
  // Encyclopedia Snow & Dino Island (4)
  [-4.2, -20.5],
  [4.4, -20.5],
  [0.0, -26.4],
  [-3.0, -16.8],
  // Math Carnival Island (4)
  [-14.2, 9.6],
  [-21.2, 11.4],
  [-15.5, 16.0],
  [-19.8, 7.2],
  // Story Sakura Island (4)
  [14.5, -8.6],
  [21.4, -10.8],
  [17.8, -15.4],
  [15.8, -6.2],
  // English Tropical Island (4)
  [14.2, 9.8],
  [20.8, 12.4],
  [16.2, 16.6],
  [13.2, 14.2],
  // Brick Studio South Island (4)
  [-3.8, 19.8],
  [3.8, 19.8],
  [0.0, 25.4],
  [-2.8, 24.0],
  // Open Ocean Sailing Stars (3 — fun sea treasure!)
  [10.2, -4.5],
  [9.8, 5.2],
  [17.5, 0.8],
];

/** 12 Glowing 3D Knowledge Treasure Chests (2 on each of the 6 independent islands!) */
export const CHEST_COORDS: [number, number][] = [
  // Pet Hub
  [-3.4, 4.4],
  [4.2, 4.0],
  // Hanzi Island
  [-13.2, -12.6],
  [-20.2, -10.2],
  // Encyclopedia Island
  [-3.8, -18.5],
  [4.0, -18.5],
  // Math Island
  [-13.5, 13.5],
  [-20.4, 9.2],
  // Story Sakura Island
  [14.2, -12.4],
  [21.0, -8.0],
  // English Tropical Island
  [13.8, 13.2],
  [20.5, 9.5],
  // Brick Studio Island
  [-3.6, 18.4],
  [3.6, 18.4],
];

export interface ScenicSpotDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  msg: string;
}

export const SCENIC_SPOTS: ScenicSpotDef[] = [
  { id: 'fountain', x: 0, z: -2.2, radius: 2.3, msg: '⛲ 来到萌宠主岛的许愿喷泉广场！' },
  { id: 'bridge-hanzi', x: -8.7, z: -5.6, radius: 2.2, msg: '🌉 正在走过红栏木拱跨海桥 → 前往汉字岛！' },
  { id: 'bridge-ency', x: 0, z: -11.0, radius: 2.2, msg: '🌉 正在走过星光石拱跨海桥 → 前往百科岛！' },
  { id: 'bridge-math', x: -8.6, z: 5.7, radius: 2.2, msg: '🌉 正在走过彩虹跨海桥 → 前往数学岛！' },
  { id: 'bridge-blocks', x: 0, z: 10.6, radius: 2.2, msg: '🌉 正在走过彩虹积木跨海桥 → 前往积木工坊岛！' },
  { id: 'brick-studio', x: 0, z: 20.8, radius: 3.0, msg: '🧱 来到乐高积木工坊岛！彩色积木塔和旋转小火箭在欢迎你！' },
  { id: 'pond', x: -19.8, z: -8.8, radius: 2.6, msg: '🦆 汉字岛的小鸭荷花池！小黄鸭在绕圈游水呢！' },
  { id: 'ferris', x: -20.8, z: 12.6, radius: 3.0, msg: '🎡 数学岛的童话大摩天轮转呀转！' },
  { id: 'carousel', x: -15.4, z: 15.6, radius: 2.6, msg: '🎠 叮当叮当！彩色旋转木马转起来啦！' },
  { id: 'snow', x: -4.2, z: -22.2, radius: 2.8, msg: '⛄ 来到百科岛的冰雪小屋！红围巾小雪人在挥手！' },
  { id: 'dino', x: 4.2, z: -22.2, radius: 2.8, msg: '🦕 哇！百科岛的恐龙花园，长颈腕龙和三角龙在散步！' },
  { id: 'camp', x: 21.2, z: -12.4, radius: 2.8, msg: '🏕️ 樱花故事岛的星空露营营地，篝火真暖和！' },
  { id: 'cherry', x: 15.6, z: -8.0, radius: 2.8, msg: '🌸 欢迎登岸粉色樱花故事岛！' },
  { id: 'dolphin', x: 17.0, z: 17.0, radius: 3.4, msg: '🐬 热带英语海豚湾！两只小海豚正跃出海面鼓掌！' },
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
      {
        label: String(wrong2 === ans || wrong2 === wrong1 ? ans + 4 : wrong2),
        emoji: '🧮',
        isCorrect: false,
      },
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
