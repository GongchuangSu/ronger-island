export type TheaterSceneId = 'picnic' | 'toyshop';

export interface TheaterItemDef {
  id: string;
  english: string;
  chinese: string;
  article: string;
  plural: string;
  emoji: string;
  homophones?: string[];
}

export interface TheaterColorDef {
  id: 'red' | 'yellow' | 'orange' | 'green' | 'purple' | 'blue';
  english: string;
  chinese: string;
  fill: string;
  light: string;
  homophones?: string[];
}

export const THEATER_COLORS: TheaterColorDef[] = [
  { id: 'red', english: 'Red', chinese: '红色', fill: '#EF6458', light: '#FCA59B', homophones: ['read'] },
  { id: 'yellow', english: 'Yellow', chinese: '黄色', fill: '#F0BD47', light: '#FDE49B' },
  { id: 'orange', english: 'Orange', chinese: '橙色', fill: '#F29346', light: '#FBC796' },
  { id: 'green', english: 'Green', chinese: '绿色', fill: '#64B86D', light: '#B4E3B8' },
  { id: 'purple', english: 'Purple', chinese: '紫色', fill: '#9E7CD6', light: '#D5C3F2' },
  { id: 'blue', english: 'Blue', chinese: '蓝色', fill: '#57A5DC', light: '#B2DAFA', homophones: ['blew'] },
];

export const PICNIC_FRUITS: TheaterItemDef[] = [
  { id: 'apple', english: 'Apple', chinese: '苹果', article: 'an apple', plural: 'apples', emoji: '🍎' },
  { id: 'banana', english: 'Banana', chinese: '香蕉', article: 'a banana', plural: 'bananas', emoji: '🍌' },
  { id: 'orange', english: 'Orange', chinese: '橙子', article: 'an orange', plural: 'oranges', emoji: '🍊' },
  { id: 'pear', english: 'Pear', chinese: '梨子', article: 'a pear', plural: 'pears', emoji: '🍐', homophones: ['pair', 'pairs'] },
  { id: 'grapes', english: 'Grapes', chinese: '葡萄', article: 'some grapes', plural: 'grapes', emoji: '🍇', homophones: ['grape'] },
  { id: 'strawberry', english: 'Strawberry', chinese: '草莓', article: 'a strawberry', plural: 'strawberries', emoji: '🍓' },
];

export const TOYSHOP_ITEMS: TheaterItemDef[] = [
  { id: 'ball', english: 'Ball', chinese: '皮球', article: 'a ball', plural: 'balls', emoji: '⚽', homophones: ['bawl', 'bowl'] },
  { id: 'car', english: 'Car', chinese: '小汽车', article: 'a car', plural: 'cars', emoji: '🚗', homophones: ['card'] },
  { id: 'bear', english: 'Bear', chinese: '小熊', article: 'a bear', plural: 'bears', emoji: '🧸', homophones: ['bare'] },
  { id: 'duck', english: 'Duck', chinese: '小鸭子', article: 'a duck', plural: 'ducks', emoji: '🦆' },
  { id: 'kite', english: 'Kite', chinese: '风筝', article: 'a kite', plural: 'kites', emoji: '🪁' },
  { id: 'robot', english: 'Robot', chinese: '机器人', article: 'a robot', plural: 'robots', emoji: '🤖' },
];

export interface TheaterSceneMeta {
  id: TheaterSceneId;
  name: string;
  englishName: string;
  emoji: string;
  subtitle: string;
  containerEn: string; // 'cup' | 'box'
  containerZh: string; // '杯子' | '礼盒'
  introEn: string;
  introZh: string;
  finishEn: string;
  finishZh: string;
  items: TheaterItemDef[];
}

export const THEATER_SCENES: TheaterSceneMeta[] = [
  {
    id: 'picnic',
    name: '绒绒野餐',
    englishName: "Rongrong's Picnic",
    emoji: '🧺',
    subtitle: '选水果和杯子颜色，跟绒绒一起用英语准备野餐',
    containerEn: 'cup',
    containerZh: '杯子',
    introEn: "Hello, little friend! Let's have a picnic!",
    introZh: '你好小朋友，我们一起准备野餐吧！',
    finishEn: "Hooray! Our picnic is ready! You're awesome!",
    finishZh: '太棒啦！野餐准备好啦，你真厉害！',
    items: PICNIC_FRUITS,
  },
  {
    id: 'toyshop',
    name: '玩具小屋',
    englishName: "Rongrong's Toy Shop",
    emoji: '🧸',
    subtitle: '挑玩具和礼盒颜色，练习用礼貌英语跟绒绒拿礼物',
    containerEn: 'box',
    containerZh: '礼盒',
    introEn: 'Welcome to my toy shop! What do you like?',
    introZh: '欢迎来到玩具小屋，你喜欢哪一个呀？',
    finishEn: 'Hooray! Your gift box is ready! Great job!',
    finishZh: '哇塞！玩具礼盒包好啦，你说得真棒！',
    items: TOYSHOP_ITEMS,
  },
];

export type TheaterStepCategory = 'item' | 'color' | 'please';

export interface TheaterStepChoice {
  key: string;
  labelEn: string;
  labelZh: string;
  emoji?: string;
  colorId?: TheaterColorDef['id'];
  itemId?: string;
  isCorrect: boolean;
}

export interface TheaterStep {
  index: number;
  number: string;
  category: TheaterStepCategory;
  titleZh: string;
  english: string;
  chinese: string;
  guideEn: string;
  hintZh: string;
  targetItem: TheaterItemDef;
  targetColor: TheaterColorDef;
  containerEn: string;
  choices: TheaterStepChoice[];
}

export const THEATER_COMMON_SPEECH = {
  completeEn: 'Great job! You helped me!',
  completeZh: '真棒，绒绒听懂啦！',
  retryEn: "Let's listen again and try together!",
  retryZh: '再听一遍，跟绒绒一起说！',
  unheardEn: "I couldn't hear you. Try again!",
  unheardZh: '声音有点小，靠近一点再说一次哦！',
} as const;

function rotateArr<T>(arr: T[], shift: number): T[] {
  if (arr.length === 0) return arr;
  const n = ((shift % arr.length) + arr.length) % arr.length;
  return [...arr.slice(n), ...arr.slice(0, n)];
}

export function getSceneById(id: TheaterSceneId): TheaterSceneMeta {
  return THEATER_SCENES.find((s) => s.id === id) || THEATER_SCENES[0];
}

export function createTheaterSteps(
  sceneId: TheaterSceneId,
  itemId: string,
  colorId: TheaterColorDef['id']
): TheaterStep[] {
  const scene = getSceneById(sceneId);
  const item = scene.items.find((i) => i.id === itemId) || scene.items[0];
  const color = THEATER_COLORS.find((c) => c.id === colorId) || THEATER_COLORS[0];
  const itemIdx = scene.items.findIndex((i) => i.id === item.id);
  const colorIdx = THEATER_COLORS.findIndex((c) => c.id === color.id);

  const shareEn = `${item.article[0].toUpperCase()}${item.article.slice(1)}, please.`;
  const colorArticle = color.id === 'orange' ? 'an orange' : `a ${color.id}`;
  const containerPhrase = `${color.english} ${scene.containerEn}`;

  // Build 3 rotated picture choices so children identify the object, never memorizing a fixed slot
  const otherItems = scene.items.filter((i) => i.id !== item.id);
  const itemPool = rotateArr(
    [
      item,
      otherItems[itemIdx % otherItems.length],
      otherItems[(itemIdx + 2) % otherItems.length],
    ],
    itemIdx % 3
  );

  const otherColors = THEATER_COLORS.filter((c) => c.id !== color.id);
  const colorPool = rotateArr(
    [
      color,
      otherColors[colorIdx % otherColors.length],
      otherColors[(colorIdx + 2) % otherColors.length],
    ],
    colorIdx % 3
  );

  const sharePool = rotateArr(
    [
      item,
      otherItems[(itemIdx + 1) % otherItems.length],
      otherItems[(itemIdx + 3) % otherItems.length],
    ],
    (itemIdx + 1) % 3
  );

  return [
    {
      index: 0,
      number: '01',
      category: 'item',
      titleZh: sceneId === 'picnic' ? `装上${item.chinese}` : `挑出${item.chinese}`,
      english: item.english,
      chinese: item.chinese,
      guideEn: `${item.english}! Can you say ${item.id}?`,
      hintZh: `听一听，大声说出 ${item.english}`,
      targetItem: item,
      targetColor: color,
      containerEn: scene.containerEn,
      choices: itemPool.map((it) => ({
        key: `item-${it.id}`,
        labelEn: it.english,
        labelZh: it.chinese,
        emoji: it.emoji,
        itemId: it.id,
        isCorrect: it.id === item.id,
      })),
    },
    {
      index: 1,
      number: '02',
      category: 'color',
      titleZh: `找到${color.chinese}${scene.containerZh}`,
      english: containerPhrase,
      chinese: `${color.chinese}${scene.containerZh}`,
      guideEn: `${color.english}! ${colorArticle[0].toUpperCase()}${colorArticle.slice(1)} ${scene.containerEn}.`,
      hintZh: `说出颜色 ${color.english}，找到小${scene.containerZh}`,
      targetItem: item,
      targetColor: color,
      containerEn: scene.containerEn,
      choices: colorPool.map((c) => ({
        key: `color-${c.id}`,
        labelEn: `${c.english} ${scene.containerEn}`,
        labelZh: `${c.chinese}${scene.containerZh}`,
        colorId: c.id,
        isCorrect: c.id === color.id,
      })),
    },
    {
      index: 2,
      number: '03',
      category: 'please',
      titleZh: '礼貌地开口要',
      english: shareEn,
      chinese: `请给我${item.chinese}`,
      guideEn: `${shareEn} Your turn!`,
      hintZh: '加上 please，礼貌地说出整句话',
      targetItem: item,
      targetColor: color,
      containerEn: scene.containerEn,
      choices: sharePool.map((it) => ({
        key: `share-${it.id}`,
        labelEn: `${it.article[0].toUpperCase()}${it.article.slice(1)}, please.`,
        labelZh: `请给我${it.chinese}`,
        emoji: it.emoji,
        itemId: it.id,
        isCorrect: it.id === item.id,
      })),
    },
  ];
}

export type SpokenVerdict = 'complete' | 'retry' | 'unheard';

export function normalizeEnglishSpeech(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function applyHomophones(text: string, canonical: string, homophones?: string[]): string {
  if (!homophones || homophones.length === 0) return text;
  let out = text;
  for (const h of homophones) {
    const rx = new RegExp(`\\b${h}\\b`, 'g');
    out = out.replace(rx, canonical);
  }
  return out;
}

/**
 * Kid-friendly task completion speech judge (inspired by Speaking Island):
 * - Evaluates communicative task completion rather than harsh accent scoring
 * - Accepts 1..4 joyful repetitions ("apple apple"), articles, plurals, polite expansions
 * - Resolves common ASR homophones (pear/pair, bear/bare, blue/blew, red/read)
 * - Rejects negations ("no", "don't") so false positives are avoided
 */
export function judgeTheaterTranscript(
  step: TheaterStep,
  rawTranscript: string
): { verdict: SpokenVerdict; tipZh: string } {
  let t = normalizeEnglishSpeech(rawTranscript);
  if (!t || t.length > 160) {
    return { verdict: 'unheard', tipZh: '声音有点小，靠近麦克风再试一次哦！' };
  }
  if (/\b(no|not|dont|didnt|cannot|cant|never|nope)\b/.test(t)) {
    return { verdict: 'retry', tipZh: '好像听到否定词啦，再听绒绒示范一遍跟着说吧！' };
  }

  let accepted: string[] = [];

  if (step.category === 'color') {
    const c = step.targetColor;
    const container = step.containerEn;
    t = applyHomophones(t, c.id, c.homophones);
    accepted = [
      c.id,
      `${c.id} ${container}`,
      `a ${c.id} ${container}`,
      `an ${c.id} ${container}`,
      `the ${c.id} ${container}`,
      `its ${c.id}`,
      `it is ${c.id}`,
      `its a ${c.id} ${container}`,
      `it is a ${c.id} ${container}`,
      `${c.id} ${container} please`,
      `a ${c.id} ${container} please`,
      `i want a ${c.id} ${container}`,
      `i like ${c.id}`,
    ];
  } else {
    const it = step.targetItem;
    t = applyHomophones(t, it.id, it.homophones);
    const nounForms = Array.from(
      new Set([
        it.id,
        it.plural,
        it.article,
        `a ${it.id}`,
        `an ${it.id}`,
        `the ${it.id}`,
        `some ${it.plural}`,
      ])
    );
    if (step.category === 'please') {
      accepted = nounForms.flatMap((n) => [
        `${n} please`,
        `please ${n}`,
        `i want ${n} please`,
        `can i have ${n} please`,
        `may i have ${n} please`,
        `give me ${n} please`,
        `please give me ${n}`,
      ]);
    } else {
      accepted = nounForms.flatMap((n) => [
        n,
        `it is ${n}`,
        `its ${n}`,
        `this is ${n}`,
        `i want ${n}`,
        `i like ${n}`,
        `${n} please`,
      ]);
    }
  }

  // Exact match or 1..4 joyful repetitions
  const exactOrRepeat = accepted.some((phrase) =>
    [1, 2, 3, 4].some((count) => Array(count).fill(phrase).join(' ') === t)
  );
  if (exactOrRepeat) {
    return { verdict: 'complete', tipZh: '哇！绒绒听得清清楚楚，说得太棒啦！' };
  }

  // Gentle containment check for spontaneous kid sentences (e.g. "I want a red apple please")
  const tokens = new Set(t.split(' '));
  if (step.category === 'color' && tokens.has(step.targetColor.id)) {
    return { verdict: 'complete', tipZh: '棒极了！准确说出了颜色！' };
  }
  if (
    step.category === 'item' &&
    (tokens.has(step.targetItem.id) || tokens.has(step.targetItem.plural))
  ) {
    return { verdict: 'complete', tipZh: '真厉害！准确说出了英文单词！' };
  }
  if (
    step.category === 'please' &&
    (tokens.has(step.targetItem.id) || tokens.has(step.targetItem.plural)) &&
    tokens.has('please')
  ) {
    return { verdict: 'complete', tipZh: '好有礼貌！完整说出了礼貌请求句！' };
  }

  if (step.category === 'please' && (tokens.has(step.targetItem.id) || tokens.has(step.targetItem.plural))) {
    return {
      verdict: 'retry',
      tipZh: `已经说出 ${step.targetItem.english} 啦！再在后面加上 “please” 就满分啦！`,
    };
  }

  return {
    verdict: 'retry',
    tipZh: `听到的是 “${rawTranscript}”，再点喇叭听绒绒示范一遍跟着说吧！`,
  };
}

/** Gentle kid-friendly single-word judge for Phonics & Theme Words practice */
export function judgeSingleEnglishWord(
  expectedWord: string,
  rawTranscript: string
): { passed: boolean; feedbackZh: string } {
  const target = normalizeEnglishSpeech(expectedWord);
  let heard = normalizeEnglishSpeech(rawTranscript);
  if (!heard) {
    return { passed: false, feedbackZh: `声音有点小，大声再念一遍 "${expectedWord}" 哦！` };
  }
  // Apply common child homophones
  const map: Record<string, string[]> = {
    pear: ['pair', 'pairs'],
    bear: ['bare'],
    blue: ['blew'],
    red: ['read'],
    sun: ['son'],
    sea: ['see'],
    bee: ['be'],
    ant: ['aunt'],
    eye: ['i'],
    ear: ['year'],
    one: ['won'],
    two: ['to', 'too'],
    four: ['for'],
    eight: ['ate'],
  };
  heard = applyHomophones(heard, target, map[target]);
  const tokens = heard.split(' ');
  const hit =
    heard.includes(target) ||
    tokens.some((tok) => tok === target || tok === `${target}s` || tok === `${target}es`);

  if (hit) {
    return {
      passed: true,
      feedbackZh: `Awesome! 听到你清脆读出了 “${rawTranscript}”！`,
    };
  }
  return {
    passed: false,
    feedbackZh: `刚才听到 “${rawTranscript}”，点喇叭听一遍再大声念 "${expectedWord}" 吧！`,
  };
}
