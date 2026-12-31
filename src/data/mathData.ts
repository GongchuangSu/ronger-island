export interface SudokuPuzzle {
  id: string;
  title: string;
  size: 4 | 6;
  boxRows: number;
  boxCols: number;
  difficulty: '启蒙' | '进阶' | '挑战';
  // 0 means empty cell
  initial: number[][];
  solution: number[][];
}

export const SUDOKU_ICONS: Record<number, { emoji: string; name: string }> = {
  1: { emoji: '🥕', name: '胡萝卜' },
  2: { emoji: '🍓', name: '草莓' },
  3: { emoji: '⭐', name: '星星' },
  4: { emoji: '🍄', name: '蘑菇' },
  5: { emoji: '🌈', name: '彩虹' },
  6: { emoji: '🍀', name: '幸运草' },
};

export const SUDOKU_PUZZLES: SudokuPuzzle[] = [
  {
    id: 's4-1',
    title: '4×4 启蒙第一关',
    size: 4,
    boxRows: 2,
    boxCols: 2,
    difficulty: '启蒙',
    initial: [
      [1, 0, 3, 4],
      [3, 4, 0, 2],
      [2, 1, 4, 0],
      [0, 3, 2, 1],
    ],
    solution: [
      [1, 2, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ],
  },
  {
    id: 's4-2',
    title: '4×4 启蒙第二关',
    size: 4,
    boxRows: 2,
    boxCols: 2,
    difficulty: '启蒙',
    initial: [
      [2, 0, 1, 0],
      [1, 3, 0, 4],
      [0, 2, 3, 1],
      [3, 0, 4, 2],
    ],
    solution: [
      [2, 4, 1, 3],
      [1, 3, 2, 4],
      [4, 2, 3, 1],
      [3, 1, 4, 2],
    ],
  },
  {
    id: 's4-3',
    title: '4×4 侦探进阶关',
    size: 4,
    boxRows: 2,
    boxCols: 2,
    difficulty: '进阶',
    initial: [
      [3, 0, 0, 2],
      [0, 2, 3, 0],
      [1, 0, 2, 0],
      [0, 3, 0, 4],
    ],
    solution: [
      [3, 1, 4, 2],
      [4, 2, 3, 1],
      [1, 4, 2, 3],
      [2, 3, 1, 4],
    ],
  },
  {
    id: 's6-1',
    title: '6×6 小学霸挑战一',
    size: 6,
    boxRows: 2,
    boxCols: 3,
    difficulty: '挑战',
    initial: [
      [1, 0, 3, 4, 5, 0],
      [4, 5, 0, 1, 0, 3],
      [2, 3, 1, 0, 6, 4],
      [5, 0, 4, 2, 3, 1],
      [0, 1, 2, 6, 4, 5],
      [6, 4, 5, 3, 0, 2],
    ],
    solution: [
      [1, 2, 3, 4, 5, 6],
      [4, 5, 6, 1, 2, 3],
      [2, 3, 1, 5, 6, 4],
      [5, 6, 4, 2, 3, 1],
      [3, 1, 2, 6, 4, 5],
      [6, 4, 5, 3, 1, 2],
    ],
  },
  {
    id: 's6-2',
    title: '6×6 小学霸挑战二',
    size: 6,
    boxRows: 2,
    boxCols: 3,
    difficulty: '挑战',
    initial: [
      [2, 6, 0, 1, 3, 5],
      [3, 1, 5, 0, 6, 0],
      [6, 0, 2, 3, 5, 1],
      [1, 5, 3, 6, 0, 2],
      [4, 2, 0, 5, 1, 3],
      [0, 3, 1, 4, 2, 6],
    ],
    solution: [
      [2, 6, 4, 1, 3, 5],
      [3, 1, 5, 2, 6, 4],
      [6, 4, 2, 3, 5, 1],
      [1, 5, 3, 6, 4, 2],
      [4, 2, 6, 5, 1, 3],
      [5, 3, 1, 4, 2, 6],
    ],
  },
];

// 1. 魔法天平（等量代换 · 一年级奥数核心思维）
export interface BalanceProblem {
  id: string;
  level: string;
  clues: { left: string; right: string }[];
  question: string;
  questionSpeech: string;
  options: { label: string; value: number }[];
  answer: number;
  hint: string;
  explanation: string;
}

export const BALANCE_PROBLEMS: BalanceProblem[] = [
  {
    id: 'bal-1',
    level: '第 1 关 · 水果换一换',
    clues: [{ left: '🍎', right: '🍓🍓' }],
    question: '🍎🍎 = ？颗 🍓',
    questionSpeech: '1 个苹果和 2 颗草莓一样重，那么 2 个苹果等于几颗草莓呢？',
    options: [
      { label: '3 颗', value: 3 },
      { label: '4 颗', value: 4 },
      { label: '5 颗', value: 5 },
    ],
    answer: 4,
    hint: '把每个苹果都换成 2 颗草莓，2 加 2 等于几呢？',
    explanation: '1 个苹果 = 2 颗草莓，所以 2 个苹果 = 2 + 2 = 4 颗草莓！',
  },
  {
    id: 'bal-2',
    level: '第 2 关 · 萝卜大丰收',
    clues: [{ left: '🧺', right: '🥕🥕🥕' }],
    question: '🧺🧺 = ？根 🥕',
    questionSpeech: '1 个小篮子里装 3 根胡萝卜，2 个小篮子里一共有几根胡萝卜？',
    options: [
      { label: '5 根', value: 5 },
      { label: '6 根', value: 6 },
      { label: '7 根', value: 7 },
    ],
    answer: 6,
    hint: '一篮有 3 根，两篮就是 3 加 3 哦！',
    explanation: '3 + 3 = 6 根胡萝卜，绒绒开心极了！',
  },
  {
    id: 'bal-3',
    level: '第 3 关 · 魔法变变变',
    clues: [
      { left: '🍉', right: '🍎🍎' },
      { left: '🍎', right: '🍓🍓' },
    ],
    question: '🍉 = ？颗 🍓',
    questionSpeech: '1 个西瓜等于 2 个苹果，1 个苹果等于 2 颗草莓。请问 1 个西瓜等于几颗草莓？',
    options: [
      { label: '2 颗', value: 2 },
      { label: '4 颗', value: 4 },
      { label: '6 颗', value: 6 },
    ],
    answer: 4,
    hint: '先把西瓜换成 2 个苹果，再把每个苹果各换成 2 颗草莓吧！',
    explanation: '1 个西瓜 = 2 个苹果 = 2 + 2 = 4 颗草莓！这就是奥数里的等量代换！',
  },
  {
    id: 'bal-4',
    level: '第 4 关 · 森林翘翘板',
    clues: [
      { left: '🐻', right: '🐰🐰' },
      { left: '🐰', right: '🐥🐥🐥' },
    ],
    question: '🐻 = ？只 🐥',
    questionSpeech: '1 只小熊和 2 只小兔子一样重，1 只小兔子等于 3 只小鸡。1 只小熊等于几只小鸡？',
    options: [
      { label: '5 只', value: 5 },
      { label: '6 只', value: 6 },
      { label: '8 只', value: 8 },
    ],
    answer: 6,
    hint: '2 只小兔子，每只都能换成 3 只小鸡，3 加 3 等于几呀？',
    explanation: '1 只小熊 = 2 只小兔子 = 3 + 3 = 6 只小鸡！',
  },
  {
    id: 'bal-5',
    level: '第 5 关 · 神秘数字卡',
    clues: [
      { left: '🥕 + 🥕', right: '6' },
      { left: '🥕 + 🍓', right: '5' },
    ],
    question: '🍓 = ？',
    questionSpeech: '两根胡萝卜加起来等于 6，一根胡萝卜加一颗草莓等于 5。草莓代表数字几呢？',
    options: [
      { label: '2', value: 2 },
      { label: '3', value: 3 },
      { label: '4', value: 4 },
    ],
    answer: 2,
    hint: '先想几加几等于 6？3 + 3 = 6，所以胡萝卜是 3！那么 3 加几等于 5 呢？',
    explanation: '胡萝卜 = 3，因为 3 + 2 = 5，所以草莓 = 2！',
  },
  {
    id: 'bal-6',
    level: '第 6 关 · 星星算术锁',
    clues: [
      { left: '⭐ + ⭐', right: '10' },
      { left: '⭐ + 🌙', right: '8' },
    ],
    question: '🌙 = ？',
    questionSpeech: '两颗一样的星星相加等于 10，一颗星星加一个月亮等于 8，月亮代表数字几？',
    options: [
      { label: '2', value: 2 },
      { label: '3', value: 3 },
      { label: '5', value: 5 },
    ],
    answer: 3,
    hint: '5 + 5 = 10，所以一颗星星是 5。5 加几等于 8 呢？',
    explanation: '星星 = 5，因为 5 + 3 = 8，所以月亮 = 3！',
  },
  {
    id: 'bal-7',
    level: '第 7 关 · 三层水果塔',
    clues: [
      { left: '🍍', right: '🍊🍊🍊' },
      { left: '🍊', right: '🍇🍇' },
    ],
    question: '🍍 = ？串 🍇',
    questionSpeech: '1 个菠萝等于 3 个橙子，1 个橙子等于 2 串葡萄，1 个菠萝等于几串葡萄？',
    options: [
      { label: '5 串', value: 5 },
      { label: '6 串', value: 6 },
      { label: '9 串', value: 9 },
    ],
    answer: 6,
    hint: '3 个橙子，每个都换成 2 串葡萄：2 + 2 + 2 等于几？',
    explanation: '3 个 2 相加：2 + 2 + 2 = 6 串葡萄，你已经掌握连环代换啦！',
  },
  {
    id: 'bal-8',
    level: '第 8 关 · 蛋糕小侦探',
    clues: [
      { left: '🍰 + 🍪', right: '9' },
      { left: '🍰 + 🍪 + 🍪', right: '12' },
    ],
    question: '🍪 = ？',
    questionSpeech: '一块蛋糕加一块饼干等于 9，一块蛋糕加两块饼干等于 12，请问一块饼干代表几？',
    options: [
      { label: '2', value: 2 },
      { label: '3', value: 3 },
      { label: '4', value: 4 },
    ],
    answer: 3,
    hint: '把第一排的“蛋糕+饼干”整体换成 9，9 加一块饼干等于 12！',
    explanation: '第二排比第一排只多了一块饼干，数字多了 12 - 9 = 3，所以饼干 = 3！',
  },
  {
    id: 'bal-9',
    level: '第 9 关 · 三重动物天平（高阶）',
    clues: [
      { left: '🐘', right: '🐻🐻' },
      { left: '🐻', right: '🐰🐰🐰' },
      { left: '🐰', right: '🥕🥕' },
    ],
    question: '🐘 = ？根 🥕',
    questionSpeech: '1 只大象等于 2 只小熊，1 只小熊等于 3 只小兔，1 只小兔等于 2 根胡萝卜。1 只大象等于几根胡萝卜？',
    options: [
      { label: '10 根', value: 10 },
      { label: '12 根', value: 12 },
      { label: '14 根', value: 14 },
    ],
    answer: 12,
    hint: '一层一层换：1 只大象 = 2 只小熊 = 6 只小兔，每只小兔换 2 根胡萝卜！',
    explanation: '2 × 3 = 6 只小兔，6 × 2 = 12 根胡萝卜！你已经攻克三层连环代换啦！',
  },
  {
    id: 'bal-10',
    level: '第 10 关 · 减法天平密码（高阶）',
    clues: [
      { left: '🍎 + 🍐', right: '12' },
      { left: '🍎 - 🍐', right: '2' },
    ],
    question: '🍎 = ？',
    questionSpeech: '苹果加梨等于 12，苹果比梨多 2。请问苹果代表数字几？',
    options: [
      { label: '6', value: 6 },
      { label: '7', value: 7 },
      { label: '8', value: 8 },
    ],
    answer: 7,
    hint: '想一想哪两个相差 2 的数加起来等于 12？试试 7 和 5！',
    explanation: '7 + 5 = 12 且 7 - 5 = 2，所以苹果 = 7！这是经典的奥数“和差问题”！',
  },
  {
    id: 'bal-11',
    level: '第 11 关 · 三个好朋友（高阶）',
    clues: [
      { left: '🐱 + 🐱 + 🐱', right: '15' },
      { left: '🐱 + 🐶 + 🐶', right: '13' },
    ],
    question: '🐶 = ？',
    questionSpeech: '3 只小猫相加等于 15，1 只小猫加 2 只小狗等于 13，1 只小狗代表几？',
    options: [
      { label: '3', value: 3 },
      { label: '4', value: 4 },
      { label: '5', value: 5 },
    ],
    answer: 4,
    hint: '先算 1 只小猫：5 + 5 + 5 = 15，所以小猫 = 5。再看 5 + 2 只小狗 = 13！',
    explanation: '小猫 = 5，2 只小狗 = 13 - 5 = 8，所以 1 只小狗 = 4！',
  },
  {
    id: 'bal-12',
    level: '第 12 关 · 神秘宝箱大师（挑战）',
    clues: [
      { left: '🌟 + 🌙', right: '11' },
      { left: '🌙 + ☀️', right: '13' },
      { left: '🌟 + ☀️', right: '12' },
    ],
    question: '🌟 + 🌙 + ☀️ = ？',
    questionSpeech: '星星加月亮等于 11，月亮加太阳等于 13，星星加太阳等于 12。三个加在一起等于多少？',
    options: [
      { label: '16', value: 16 },
      { label: '18', value: 18 },
      { label: '20', value: 20 },
    ],
    answer: 18,
    hint: '把三行全部加起来，每个图案都刚好出现了 2 次：11 + 13 + 12 = 36，再取一半！',
    explanation: '三行总和是 36，正好是 2 组“星+月+日”，一半就是 18！小学奥数名题！',
  },
];

// Shuffle once per generated problem so a render never moves the choices.
function shuffled<T>(options: T[]): T[] {
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

// Dynamic random balance equation generator for infinite practice
export function generateRandomBalance(): BalanceProblem {
  const icons = ['🍎', '🍓', '🥕', '🍌', '🍊', '🍉', '⭐', '🌙', '🍪', '🍰'];
  const aIdx = Math.floor(Math.random() * icons.length);
  const bIdx = (aIdx + 1 + Math.floor(Math.random() * (icons.length - 1))) % icons.length;
  const A = icons[aIdx];
  const B = icons[bIdx];
  const aVal = Math.floor(Math.random() * 6) + 3; // 3..8
  const bVal = Math.floor(Math.random() * 6) + 2; // 2..7
  const sum = aVal + bVal;
  const opts = shuffled([bVal - 1, bVal, bVal + 1]);

  return {
    id: `bal-rand-${Date.now()}`,
    level: '🎲 无限随机天平挑战',
    clues: [
      { left: `${A} + ${A}`, right: String(aVal * 2) },
      { left: `${A} + ${B}`, right: String(sum) },
    ],
    question: `${B} = ？`,
    questionSpeech: `两个一样的图案相加等于 ${aVal * 2}，它加上另一个图案等于 ${sum}，问号代表数字几？`,
    options: opts.map((v) => ({ label: String(v), value: v })),
    answer: bVal,
    hint: `先想哪两个一样的数相加等于 ${aVal * 2}？是 ${aVal}！再算 ${aVal} 加几等于 ${sum}。`,
    explanation: `${A} = ${aVal}，因为 ${aVal} + ${bVal} = ${sum}，所以 ${B} = ${bVal}！`,
  };
}

// 2. 规律小火车（图形周期 & 数字数列奥数找规律）
export interface PatternProblem {
  id: string;
  level: string;
  kind: 'emoji' | 'number';
  sequence: (string | null)[]; // null is the missing train car
  options: string[];
  answer: string;
  hint: string;
  explanation: string;
}

export const PATTERN_PROBLEMS: PatternProblem[] = [
  {
    id: 'pat-1',
    level: '第 1 关 · 交替颜色灯',
    kind: 'emoji',
    sequence: ['🍎', '🍌', '🍎', '🍌', '🍎', null],
    options: ['🍎', '🍌', '🍇'],
    answer: '🍌',
    hint: '苹果、香蕉、苹果、香蕉……两个两个轮流出现哦！',
    explanation: '这是 ABAB 交替规律，苹果后面轮到香蕉！',
  },
  {
    id: 'pat-2',
    level: '第 2 关 · 小兔胡萝卜队',
    kind: 'emoji',
    sequence: ['🐰', '🥕', '🥕', '🐰', '🥕', null],
    options: ['🐰', '🥕', '🐻'],
    answer: '🥕',
    hint: '数一数每只小兔子后面跟着几根胡萝卜呀？',
    explanation: '规律是“1 只小兔 + 2 根胡萝卜”，所以这里还要放一根胡萝卜！',
  },
  {
    id: 'pat-3',
    level: '第 3 关 · 彩虹三兄弟',
    kind: 'emoji',
    sequence: ['☀️', '☁️', '🌈', '☀️', null, '🌈'],
    options: ['☀️', '☁️', '⭐'],
    answer: '☁️',
    hint: '太阳、云朵、彩虹三个一组重复排队，太阳后面是谁？',
    explanation: '太阳、云朵、彩虹三张一组，中间缺的是云朵！',
  },
  {
    id: 'pat-4',
    level: '第 4 关 · 双胞胎车厢',
    kind: 'emoji',
    sequence: ['⭐', '⭐', '🌙', '🌙', '⭐', null],
    options: ['⭐', '🌙', '☀️'],
    answer: '⭐',
    hint: '两颗星星、两个月亮，每个都成双成对出现！',
    explanation: '这是 AABB 规律，一颗星星后面还要配一颗星星哦！',
  },
  {
    id: 'pat-5',
    level: '第 5 关 · 跳着数偶数',
    kind: 'number',
    sequence: ['2', '4', '6', null, '10'],
    options: ['7', '8', '9'],
    answer: '8',
    hint: '每次都比前面多 2：2 加 2 是 4，4 加 2 是 6，6 加 2 是几？',
    explanation: '每次 +2，6 + 2 = 8，这是一年级最常考的双数规律！',
  },
  {
    id: 'pat-6',
    level: '第 6 关 · 单数跳跳棋',
    kind: 'number',
    sequence: ['1', '3', '5', '7', null],
    options: ['8', '9', '10'],
    answer: '9',
    hint: '1、3、5、7，每次都跳过 1 个数（加 2）！',
    explanation: '每次 +2，7 + 2 = 9，全是单数好朋友！',
  },
  {
    id: 'pat-7',
    level: '第 7 关 · 火箭倒数',
    kind: 'number',
    sequence: ['10', '8', '6', null, '2'],
    options: ['3', '4', '5'],
    answer: '4',
    hint: '数字在慢慢变小，每次少 2 哦！6 减 2 等于几？',
    explanation: '每次 -2，6 - 2 = 4，倒着数也难不倒你！',
  },
  {
    id: 'pat-8',
    level: '第 8 关 · 五个五个跳',
    kind: 'number',
    sequence: ['5', '10', '15', null, '25'],
    options: ['18', '20', '22'],
    answer: '20',
    hint: '伸出一只手有 5 根手指，每次加 5：5、10、15、？',
    explanation: '每次 +5，15 + 5 = 20！学会 5 个 5 个数，以后看钟表超快！',
  },
  {
    id: 'pat-9',
    level: '第 9 关 · 小青蛙三级跳',
    kind: 'number',
    sequence: ['1', '4', '7', null, '13'],
    options: ['9', '10', '11'],
    answer: '10',
    hint: '看看相邻两个数差几？1 到 4 加了 3，4 到 7 也加了 3！',
    explanation: '每次 +3，7 + 3 = 10，10 + 3 正好是 13！',
  },
  {
    id: 'pat-10',
    level: '第 10 关 · 阶梯小魔术（奥数挑战）',
    kind: 'number',
    sequence: ['1', '2', '4', '7', null],
    options: ['9', '10', '11'],
    answer: '11',
    hint: '每次增加的数也在变大：先 +1，再 +2，再 +3，下一次该加几呢？',
    explanation: '1(+1)→2(+2)→4(+3)→7(+4)→11！太厉害了，这是经典奥数二阶数列！',
  },
  {
    id: 'pat-11',
    level: '第 11 关 · 神奇兔子数列（斐波那契）',
    kind: 'number',
    sequence: ['1', '1', '2', '3', '5', null],
    options: ['7', '8', '9'],
    answer: '8',
    hint: '把前面相邻的两个数加起来试试：1+1=2，1+2=3，2+3=5，那 3+5=？',
    explanation: '3 + 5 = 8！这就是著名的“兔子数列”（斐波那契数列），大自然里到处都是它！',
  },
  {
    id: 'pat-12',
    level: '第 12 关 · 翻倍魔法棒',
    kind: 'number',
    sequence: ['1', '2', '4', '8', null],
    options: ['12', '16', '18'],
    answer: '16',
    hint: '每个数都是前面那个数自己加自己（翻倍）：1→2→4→8→？',
    explanation: '8 + 8 = 16！每次乘 2 翻倍，增长得可真快呀！',
  },
  {
    id: 'pat-13',
    level: '第 13 关 · 正方形方块阵（平方数）',
    kind: 'number',
    sequence: ['1', '4', '9', null, '25'],
    options: ['12', '16', '18'],
    answer: '16',
    hint: '1×1=1，2×2=4，3×3=9，下一个是 4×4 哦！也可以看差值：+3、+5、+7！',
    explanation: '4 × 4 = 16（9 + 7 = 16），这是一二年级奥数超经典的平方数规律！',
  },
  {
    id: 'pat-14',
    level: '第 14 关 · 双轨跳跳火车（交替双数列）',
    kind: 'number',
    sequence: ['1', '10', '2', '9', '3', null],
    options: ['4', '8', '7'],
    answer: '8',
    hint: '隔着一个看！第 1、3、5 节是 1、2、3 变大；第 2、4、6 节是 10、9、？变小！',
    explanation: '双轨数列：单数位 1,2,3；双数位 10,9,8！隔项观察是奥数核心大招！',
  },
];

export function generateRandomPattern(): PatternProblem {
  const mode = Math.floor(Math.random() * 3);
  if (mode === 0) {
    // Arithmetic ascending
    const start = Math.floor(Math.random() * 6) + 1;
    const step = Math.floor(Math.random() * 4) + 2; // 2..5
    const nums = Array.from({ length: 5 }, (_, i) => start + i * step);
    const missIdx = 3 + Math.floor(Math.random() * 2); // 3 or 4
    const ans = nums[missIdx];
    const seq = nums.map((n, i) => (i === missIdx ? null : String(n)));
    const opts = shuffled([ans, ans + step - 1, ans - 2]).map(String);
    return {
      id: `pat-rand-${Date.now()}`,
      level: '🎲 无限随机数列挑战',
      kind: 'number',
      sequence: seq,
      options: opts,
      answer: String(ans),
      hint: `观察相邻两个数的差：每次都加上 ${step} 哦！`,
      explanation: `规律是每次 +${step}，所以问号处应该填 ${ans}！`,
    };
  } else if (mode === 1) {
    // Descending
    const step = Math.floor(Math.random() * 3) + 2; // 2..4
    const start = 4 * step + Math.floor(Math.random() * 10);
    const nums = Array.from({ length: 5 }, (_, i) => start - i * step);
    const missIdx = 3;
    const ans = nums[missIdx];
    const seq = nums.map((n, i) => (i === missIdx ? null : String(n)));
    const opts = shuffled([ans, ans + 1, ans - 1]).map(String);
    return {
      id: `pat-rand-${Date.now()}`,
      level: '🎲 无限倒数规律挑战',
      kind: 'number',
      sequence: seq,
      options: opts,
      answer: String(ans),
      hint: `数字越来越小，每次减少 ${step} 哦！`,
      explanation: `规律是每次 -${step}，${nums[2]} - ${step} = ${ans}！`,
    };
  } else {
    // Second-order step (+1, +2, +3, +4)
    const start = Math.floor(Math.random() * 5) + 1;
    const nums = [start, start + 1, start + 3, start + 6, start + 10];
    const ans = nums[4];
    const seq = [String(nums[0]), String(nums[1]), String(nums[2]), String(nums[3]), null];
    const opts = shuffled([ans - 1, ans, ans + 2]).map(String);
    return {
      id: `pat-rand-${Date.now()}`,
      level: '🎲 无限阶梯奥数挑战',
      kind: 'number',
      sequence: seq,
      options: opts,
      answer: String(ans),
      hint: '差值越来越大：先 +1，再 +2，再 +3，下一次应该 +4 哦！',
      explanation: `${nums[3]} + 4 = ${ans}！二阶递增数列你已经游刃有余啦！`,
    };
  }
}

// 3. 学而思式奥数场景思维剧场（9大核心专题 · 42道生活化场景题 + 画图法 + 大招口诀）
export type LogicTopicTag =
  | '排队问题'
  | '移多补少'
  | '间隔思维'
  | '倒推还原'
  | '购物付钱'
  | '图形计数'
  | '时间统筹'
  | '逻辑侦探'
  | '经典名题';

export type LogicDifficulty = '启蒙' | '进阶' | '挑战';

export interface LogicTopicMeta {
  tag: LogicTopicTag;
  emoji: string;
  shortName: string;
  color: string;
}

export const LOGIC_TOPICS: LogicTopicMeta[] = [
  { tag: '排队问题', emoji: '👥', shortName: '排队问题', color: '#248F5F' },
  { tag: '移多补少', emoji: '⚖️', shortName: '移多补少', color: '#E06D14' },
  { tag: '间隔思维', emoji: '🌳', shortName: '间隔植树', color: '#16A34A' },
  { tag: '倒推还原', emoji: '⏳', shortName: '倒推还原', color: '#2B72B8' },
  { tag: '购物付钱', emoji: '💰', shortName: '购物付钱', color: '#D97706' },
  { tag: '图形计数', emoji: '🧊', shortName: '图形计数', color: '#7C3AED' },
  { tag: '时间统筹', emoji: '⏰', shortName: '时间统筹', color: '#0891B2' },
  { tag: '逻辑侦探', emoji: '🔍', shortName: '逻辑侦探', color: '#DB2777' },
  { tag: '经典名题', emoji: '🏆', shortName: '经典名题', color: '#DC2626' },
];

export interface LogicProblem {
  id: string;
  tag: LogicTopicTag;
  difficulty: LogicDifficulty;
  sceneEmoji: string;
  title: string;
  story: string;
  visualLines: string[]; // 学而思“画图法”图示行，让孩子一眼看懂数量关系
  options: { label: string; value: number }[];
  answer: number;
  hint: string;
  explanation: string;
  secretTip: string; // 学而思“大招口诀”
}

export const LOGIC_PROBLEMS: LogicProblem[] = [
  // ================= 1. 排队问题（5 题） =================
  {
    id: 'log-1',
    tag: '排队问题',
    difficulty: '启蒙',
    sceneEmoji: '🍯',
    title: '小兔子绒绒排第几',
    story: '森林里排一队领蜂蜜糖，小兔子绒绒的前面有 2 只小动物，后面也有 2 只小动物。这一队一共有几只小动物？',
    visualLines: ['🐻  🐥  👉🐰👈  🐱  🐶'],
    options: [
      { label: '4 只', value: 4 },
      { label: '5 只', value: 5 },
      { label: '6 只', value: 6 },
    ],
    answer: 5,
    hint: '别忘了把站在中间的绒绒自己也算进去哦！前面 2 只 + 绒绒 1 只 + 后面 2 只。',
    explanation: '2 + 1 + 2 = 5 只！排队问题记住口诀：前有几、后有几，加上自己别忘记！',
    secretTip: '前有几、后有几，两数相加再加 1，千万别漏了自己！',
  },
  {
    id: 'log-2',
    tag: '排队问题',
    difficulty: '启蒙',
    sceneEmoji: '🚂',
    title: '从前数和从后数',
    story: '小朋友们排成一队坐小火车，从前面数小熊排第 3，从后面数小熊也排第 3。这排一共有几个好朋友？',
    visualLines: ['①🐥  ②🐱  ③🐻  ④🐶  ⑤🐰'],
    options: [
      { label: '5 个', value: 5 },
      { label: '6 个', value: 6 },
      { label: '7 个', value: 7 },
    ],
    answer: 5,
    hint: '从前数第 3 算了一次小熊，从后数第 3 又算了一次小熊，多算了 1 次要减掉哦！',
    explanation: '3 + 3 - 1 = 5 个！小熊被数了两遍，减去重复的 1 次就是 5 个！',
    secretTip: '前第几、后第几，两数相加再减 1，重复自己要减去！',
  },
  {
    id: 'log-13',
    tag: '排队问题',
    difficulty: '进阶',
    sceneEmoji: '🍦',
    title: '排队买冰淇淋：中间隔几人',
    story: '游乐园排长队买草莓冰淇淋，小兔绒绒排第 3，小熊团团排第 8。他俩中间隔着几只小动物？',
    visualLines: ['第3🐰  [ ④  ⑤  ⑥  ⑦ ]  第8🐻'],
    options: [
      { label: '4 只', value: 4 },
      { label: '5 只', value: 5 },
      { label: '6 只', value: 6 },
    ],
    answer: 4,
    hint: '从第 3 到第 8 中间是第 4、5、6、7 号，绒绒和小熊两头都不算哦！',
    explanation: '8 - 3 - 1 = 4 只！中间只有第 4、5、6、7 这 4 只小动物！',
    secretTip: '求两人之间有几人：两头都不算，大数减小数再减 1！',
  },
  {
    id: 'log-14',
    tag: '排队问题',
    difficulty: '进阶',
    sceneEmoji: '🎠',
    title: '旋转木马：从后往前数第几',
    story: '一共有 10 只小动物排成一列玩旋转木马，从前往后数小猫排第 4。如果从后往前数，小猫排第几？',
    visualLines: ['前 →  ① ② ③ ④🐱  [ 后面还有 6 只 ]  ← 后'],
    options: [
      { label: '第 6', value: 6 },
      { label: '第 7', value: 7 },
      { label: '第 8', value: 8 },
    ],
    answer: 7,
    hint: '小猫后面有 10 - 4 = 6 只小动物，从后往前数完这 6 只，下一个就是小猫自己啦！',
    explanation: '10 - 4 + 1 = 7！小猫后面有 6 只，加上小猫自己，从后数排第 7！',
    secretTip: '知总数、求倒数第几：总数减去前面位次，别忘再加 1！',
  },
  {
    id: 'log-15',
    tag: '排队问题',
    difficulty: '挑战',
    sceneEmoji: '🤸',
    title: '森林早操小方阵',
    story: '森林早操排成一个正方形方阵，小兔子绒绒站在正中间，它的前、后、左、右各有 1 只小动物。这个方阵一共有几只小动物？',
    visualLines: ['🐻  🐥  🐱', '🐶  🐰  🦊', '🐼  🐸  🐷'],
    options: [
      { label: '5 只', value: 5 },
      { label: '8 只', value: 8 },
      { label: '9 只', value: 9 },
    ],
    answer: 9,
    hint: '先算每行有 1 + 1 + 1 = 3 只，每列也有 3 只，一共 3 排、每排 3 只！',
    explanation: '每行 3 只，一共 3 行：3 + 3 + 3 = 9 只！画个九宫格一眼就看明白啦！',
    secretTip: '方阵排队先算每行几人、一共几行，行×列就是总人数！',
  },

  // ================= 2. 移多补少（4 题） =================
  {
    id: 'log-3',
    tag: '移多补少',
    difficulty: '启蒙',
    sceneEmoji: '🥕',
    title: '公平分胡萝卜',
    story: '小兔子绒绒有 6 根胡萝卜，小熊团团有 2 根胡萝卜。绒绒给团团几根，两人的胡萝卜就一样多啦？',
    visualLines: ['绒绒：🥕 🥕 🥕 🥕 🥕 🥕', '团团：🥕 🥕'],
    options: [
      { label: '给 2 根', value: 2 },
      { label: '给 3 根', value: 3 },
      { label: '给 4 根', value: 4 },
    ],
    answer: 2,
    hint: '绒绒比团团多出 4 根胡萝卜，把多出来的 4 根平分成两半，送出一半就行啦！',
    explanation: '多出 6 - 2 = 4 根，给出一半也就是 2 根后，两人都变成 4 根，一样多！',
    secretTip: '移多补少记住：先算多出几，再把多出的一半送出去！',
  },
  {
    id: 'log-4',
    tag: '移多补少',
    difficulty: '启蒙',
    sceneEmoji: '⭐',
    title: '星星贴纸一样多',
    story: '姐姐有 8 颗小星星，弟弟有 4 颗小星星。姐姐给弟弟几颗，两个人的星星就会一样多？',
    visualLines: ['姐姐：⭐ ⭐ ⭐ ⭐ ⭐ ⭐ ⭐ ⭐', '弟弟：⭐ ⭐ ⭐ ⭐'],
    options: [
      { label: '给 2 颗', value: 2 },
      { label: '给 4 颗', value: 4 },
      { label: '给 6 颗', value: 6 },
    ],
    answer: 2,
    hint: '姐姐多出来 4 颗星星，把多出来的平分一半给弟弟试试看！',
    explanation: '8 - 2 = 6，4 + 2 = 6！移多补少记住：多出几，给一半！',
    secretTip: '一多一少要拉平，多出部分切两半，送走一半就相等！',
  },
  {
    id: 'log-16',
    tag: '移多补少',
    difficulty: '进阶',
    sceneEmoji: '🍬',
    title: '反向考验：原来多几颗糖',
    story: '哥哥给了妹妹 3 颗水果糖以后，两个人的糖果正好一样多！猜一猜，原来哥哥比妹妹多几颗糖？',
    visualLines: ['哥哥减少 3 颗 🍬🍬🍬 ↓', '妹妹增加 3 颗 🍬🍬🍬 ↑ → 两人一样多！'],
    options: [
      { label: '多 3 颗', value: 3 },
      { label: '多 6 颗', value: 6 },
      { label: '多 9 颗', value: 9 },
    ],
    answer: 6,
    hint: '哥哥少了 3 颗，妹妹多了 3 颗才刚好追平，所以原来相差了两个 3 颗哦！',
    explanation: '3 + 3 = 6 颗！因为多出的一半是 3 颗，原来就多出 2 个 3 颗也就是 6 颗！',
    secretTip: '给完之后一样多，原来相差就是“给的数 × 2”！',
  },
  {
    id: 'log-17',
    tag: '移多补少',
    difficulty: '挑战',
    sceneEmoji: '🍓',
    title: '送完草莓还多 2 颗',
    story: '绒绒摘了 10 颗草莓，送给小鸭 2 颗后，绒绒还比小鸭多 2 颗。请问小鸭原来有几颗草莓？',
    visualLines: ['绒绒现在：10 - 2 = 8 颗', '小鸭现在：8 - 2 = 6 颗（含刚收到的 2 颗）'],
    options: [
      { label: '4 颗', value: 4 },
      { label: '6 颗', value: 6 },
      { label: '8 颗', value: 8 },
    ],
    answer: 4,
    hint: '先算现在：绒绒剩 8 颗，小鸭比 8 少 2 颗就是 6 颗；再退回刚送的 2 颗，小鸭原来有几颗？',
    explanation: '绒绒给完剩 8 颗，小鸭现在有 8 - 2 = 6 颗，减去绒绒给的 2 颗，小鸭原来有 6 - 2 = 4 颗！',
    secretTip: '移多补少遇拐弯：先算“现在各有几”，再把送出去的退回去！',
  },

  // ================= 3. 间隔思维（5 题） =================
  {
    id: 'log-5',
    tag: '间隔思维',
    difficulty: '启蒙',
    sceneEmoji: '🪚',
    title: '小木匠锯木头',
    story: '小熊要把一根长长的木头锯成 3 段搭小桥，猜猜需要锯几次呢？',
    visualLines: ['🪵 ──✂️── 🪵 ──✂️── 🪵'],
    options: [
      { label: '锯 2 次', value: 2 },
      { label: '锯 3 次', value: 3 },
      { label: '锯 4 次', value: 4 },
    ],
    answer: 2,
    hint: '看看图里的剪刀：锯 1 次变 2 段，锯 2 次就变成 3 段啦！',
    explanation: '段数比次数多 1，锯成 3 段只需要锯 3 - 1 = 2 次！',
    secretTip: '锯木头口诀：次数 = 段数 - 1，伸手指头就能验证！',
  },
  {
    id: 'log-6',
    tag: '间隔思维',
    difficulty: '启蒙',
    sceneEmoji: '🏠',
    title: '爬楼梯去树屋',
    story: '绒绒的家在 1 楼，小熊的家在 4 楼。绒绒从 1 楼走到 4 楼，一共爬了几层楼梯？',
    visualLines: ['4楼 🏠', '  ⬆️ 第3段楼梯', '3楼 ·  ⬆️ 第2段楼梯', '2楼 ·  ⬆️ 第1段楼梯', '1楼 🐰'],
    options: [
      { label: '3 层', value: 3 },
      { label: '4 层', value: 4 },
      { label: '5 层', value: 5 },
    ],
    answer: 3,
    hint: '1 楼不用爬楼梯哦！从 1 到 2 爬 1 层，2 到 3 爬 1 层，3 到 4 爬 1 层。',
    explanation: '4 - 1 = 3 层楼梯！爬楼梯问题别忘减去起点 1 楼！',
    secretTip: '爬楼梯口诀：楼层差 = 终点楼层 - 起点楼层，1 楼不用爬！',
  },
  {
    id: 'log-7',
    tag: '间隔思维',
    difficulty: '启蒙',
    sceneEmoji: '🌻',
    title: '小路旁种花朵',
    story: '小路一边从头到尾种了 4 棵大树，每两棵大树中间插一朵向日葵，一共能插几朵向日葵？',
    visualLines: ['🌳 🌻 🌳 🌻 🌳 🌻 🌳'],
    options: [
      { label: '3 朵', value: 3 },
      { label: '4 朵', value: 4 },
      { label: '5 朵', value: 5 },
    ],
    answer: 3,
    hint: '伸出 4 根手指当大树，数一数手指之间有几个空隙呀？',
    explanation: '4 棵大树之间有 4 - 1 = 3 个间隔，所以插 3 朵向日葵！',
    secretTip: '直路两头都种树：间隔数 = 棵数 - 1！',
  },
  {
    id: 'log-18',
    tag: '间隔思维',
    difficulty: '进阶',
    sceneEmoji: '⏱️',
    title: '锯木头算时间',
    story: '小熊把一根圆木锯成 2 段用了 3 分钟。如果把同样一根圆木锯成 4 段，一共需要用几分钟？',
    visualLines: ['锯 2 段 = 锯 1 次 → 3 分钟', '锯 4 段 = 锯 3 次 → 🪵✂️🪵✂️🪵✂️🪵'],
    options: [
      { label: '6 分钟', value: 6 },
      { label: '9 分钟', value: 9 },
      { label: '12 分钟', value: 12 },
    ],
    answer: 9,
    hint: '时间是花在“锯的次数”上！锯成 4 段要锯 3 次，每次 3 分钟，3 + 3 + 3 等于几？',
    explanation: '锯成 2 段只锯 1 次（3 分钟），锯成 4 段要锯 3 次，3 + 3 + 3 = 9 分钟！',
    secretTip: '锯木算时间：先算“锯几次”，再用“次数 × 每次时间”！',
  },
  {
    id: 'log-19',
    tag: '间隔思维',
    difficulty: '挑战',
    sceneEmoji: '🏞️',
    title: '圆形池塘边放长椅',
    story: '奇幻岛的圆形荷花池绕一圈种了 5 棵柳树，每两棵柳树中间放 1 张木长椅，一共要放几张长椅？',
    visualLines: ['      🌳 🪑 🌳', '    🪑   💧   🪑', '      🌳 🪑 🌳 🪑 🌳（首尾相连！）'],
    options: [
      { label: '4 张', value: 4 },
      { label: '5 张', value: 5 },
      { label: '6 张', value: 6 },
    ],
    answer: 5,
    hint: '池塘是围成一个圆圈的！第 5 棵树和第 1 棵树之间也能放 1 张长椅哦！',
    explanation: '首尾相连围成圈时，5 棵树之间正好有 5 个间隔，所以放 5 张长椅！',
    secretTip: '封闭图形（圆圈/操场）植树：首尾相接，间隔数 = 棵数！',
  },

  // ================= 4. 倒推还原（学而思小火车倒推法 · 4 题） =================
  {
    id: 'log-20',
    tag: '倒推还原',
    difficulty: '启蒙',
    sceneEmoji: '🚌',
    title: '奇幻岛小巴士上下车',
    story: '森林小巴士上原来坐着一些小动物，到花田站下车了 3 只，又上车了 4 只，现在车上一共有 9 只。车上原来有几只小动物？',
    visualLines: ['[ 原来 ? ] ──(下3)──▶ ──(上4)──▶ [ 现在 9 只 ]', '倒推火车：[ 9 ] ──(-4)──▶ 5 ──(+3)──▶ ?'],
    options: [
      { label: '7 只', value: 7 },
      { label: '8 只', value: 8 },
      { label: '10 只', value: 10 },
    ],
    answer: 8,
    hint: '坐“倒推小火车”往回开：现在 9 只，把刚上车的 4 只请下去剩 5 只，再把下车的 3 只请回来！',
    explanation: '9 - 4 + 3 = 8 只！验算一下：8 - 3 + 4 = 9 只，完全正确！',
    secretTip: '倒推小火车口诀：从结果往回算，加变减、减变加！',
  },
  {
    id: 'log-21',
    tag: '倒推还原',
    difficulty: '启蒙',
    sceneEmoji: '🍒',
    title: '吃掉一半还剩 5 颗',
    story: '小兔子绒绒有一篮红樱桃，上午吃掉了正好一半，篮子里还剩 5 颗。这篮樱桃原来一共有几颗？',
    visualLines: ['吃掉的一半：🍒🍒🍒🍒🍒', '剩下的一半：🍒🍒🍒🍒🍒'],
    options: [
      { label: '8 颗', value: 8 },
      { label: '10 颗', value: 10 },
      { label: '12 颗', value: 12 },
    ],
    answer: 10,
    hint: '吃掉的一半和剩下的一半一样多，都是 5 颗哦！',
    explanation: '5 + 5 = 10 颗！吃掉一半剩一半，把剩下的加倍就能还原总数！',
    secretTip: '遇“吃掉一半”往回还原：把剩下的数自己加自己（翻倍）！',
  },
  {
    id: 'log-22',
    tag: '倒推还原',
    difficulty: '进阶',
    sceneEmoji: '🪙',
    title: '小熊逛超市剩零钱',
    story: '小熊带了一些金币去超市，买蜂蜜棒棒糖花了 4 枚，买鲜牛奶又花了 5 枚，最后兜里还剩 3 枚。小熊原来带了几枚金币？',
    visualLines: ['剩 3 🪙  +  牛奶 5 🪙  +  棒棒糖 4 🪙  =  ？'],
    options: [
      { label: '10 枚', value: 10 },
      { label: '12 枚', value: 12 },
      { label: '14 枚', value: 14 },
    ],
    answer: 12,
    hint: '把剩下的 3 枚和花掉的 5 枚、4 枚全部合起来，就是原来带的金币！',
    explanation: '3 + 5 + 4 = 12 枚金币！花掉的加上剩下的就是原来的全部！',
    secretTip: '购物还原问题：原来的钱 = 剩下的钱 + 每笔花掉的钱！',
  },
  {
    id: 'log-23',
    tag: '倒推还原',
    difficulty: '挑战',
    sceneEmoji: '🍪',
    title: '吃掉一半又多吃 1 块',
    story: '盒子里有一堆曲奇饼干，小猫先吃掉了总数的一半，觉得太香又多吃了 1 块，盒里还剩 3 块。盒子里原来有几块饼干？',
    visualLines: ['[ 原来 ? ] ──(÷2)──▶ ──(-1)──▶ [ 剩 3 块 ]', '倒推火车：3 + 1 = 4（这是一半）→ 4 + 4 = ?'],
    options: [
      { label: '6 块', value: 6 },
      { label: '7 块', value: 7 },
      { label: '8 块', value: 8 },
    ],
    answer: 8,
    hint: '先退回多吃的那 1 块：3 + 1 = 4 块，这 4 块刚好是总数的一半，再翻倍！',
    explanation: '3 + 1 = 4 块是一半，4 + 4 = 8 块！验算：8 的一半是 4，再吃 1 块正好剩 3 块！',
    secretTip: '“吃一半又多吃几”倒推法：先加回多吃的，再乘 2 翻倍！',
  },

  // ================= 5. 购物付钱与换购（4 题） =================
  {
    id: 'log-24',
    tag: '购物付钱',
    difficulty: '启蒙',
    sceneEmoji: '✏️',
    title: '小掌柜刚好付钱',
    story: '文具店里一支彩虹铅笔卖 7 元，绒绒先递给收银员 1 张 5 元纸币，还需要再补几枚 1 元硬币才能刚好不用找零？',
    visualLines: ['✏️ 标价 7 元  =  💵 5元  +  🪙？枚 1元'],
    options: [
      { label: '1 枚', value: 1 },
      { label: '2 枚', value: 2 },
      { label: '3 枚', value: 3 },
    ],
    answer: 2,
    hint: '想一想 5 加几等于 7 呢？',
    explanation: '5 + 2 = 7 元，再补 2 枚 1 元硬币就正好付清啦！',
    secretTip: '付钱凑整小妙招：先用大面额，再用小硬币补齐差额！',
  },
  {
    id: 'log-25',
    tag: '购物付钱',
    difficulty: '进阶',
    sceneEmoji: '🧃',
    title: '果汁店“买三送一”',
    story: '奇幻岛果汁店搞活动：“买 3 瓶果汁送 1 瓶”。绒绒开派对需要 8 瓶果汁，最少只需要付几瓶果汁的钱？',
    visualLines: ['第1组：付🧃🧃🧃 + 送🎁 = 4瓶', '第2组：付🧃🧃🧃 + 送🎁 = 4瓶（共8瓶！）'],
    options: [
      { label: '5 瓶', value: 5 },
      { label: '6 瓶', value: 6 },
      { label: '7 瓶', value: 7 },
    ],
    answer: 6,
    hint: '把“买 3 送 1”打包成 4 瓶一组：每组 4 瓶只需付 3 瓶钱，8 瓶正好是 2 组！',
    explanation: '每组得 4 瓶只需付 3 瓶，8 瓶分成 2 组，一共只要付 3 + 3 = 6 瓶的钱！',
    secretTip: '“买几送一”用打包分组法：先算每包拿几瓶，再算需要几包！',
  },
  {
    id: 'log-26',
    tag: '购物付钱',
    difficulty: '进阶',
    sceneEmoji: '📖',
    title: '合买一本童话绘本',
    story: '书店有一本超好看的绘本，绒绒自己买还差 3 元，小熊自己买还差 4 元。神奇的是，他俩把钱合在一起刚好够买这本绘本！绘本多少钱？',
    visualLines: ['绒绒的钱 + 缺的 3 元 = 书价', '绒绒的钱 + 小熊的钱 = 书价 → 小熊有 3 元！'],
    options: [
      { label: '6 元', value: 6 },
      { label: '7 元', value: 7 },
      { label: '8 元', value: 8 },
    ],
    answer: 7,
    hint: '绒绒缺的 3 元刚好由小熊补上，所以小熊有 3 元；同理小熊缺的 4 元正好是绒绒的钱！',
    explanation: '绒绒有 4 元、小熊有 3 元，合起来 4 + 3 = 7 元刚好买下绘本！',
    secretTip: '两人合买刚好够：你缺的钱就是我的钱，书价 = 两缺相加！',
  },
  {
    id: 'log-27',
    tag: '购物付钱',
    difficulty: '挑战',
    sceneEmoji: '🥤',
    title: '空瓶换汽水大挑战',
    story: '森林汽水铺规定：“2 个空瓶可以换 1 瓶新汽水”。小狐狸买了 4 瓶汽水喝完后一直拿空瓶去换，最多一共能喝到几瓶汽水？',
    visualLines: ['先喝 4 瓶 → 4空瓶换 2 瓶🥤🥤', '再喝 2 瓶 → 2空瓶换 1 瓶🥤（剩1空瓶结束）'],
    options: [
      { label: '6 瓶', value: 6 },
      { label: '7 瓶', value: 7 },
      { label: '8 瓶', value: 8 },
    ],
    answer: 7,
    hint: '一步一步换：先喝 4 瓶得 4 个空瓶→换 2 瓶喝完得 2 个空瓶→再换 1 瓶！全加起来！',
    explanation: '4 + 2 + 1 = 7 瓶！喝完换来的汽水还会产生新空瓶，可以继续换一次哦！',
    secretTip: '空瓶换水要画流程图：喝完就变空瓶，换到凑不够为止！',
  },

  // ================= 6. 图形与立体计数（4 题） =================
  {
    id: 'log-28',
    tag: '图形计数',
    difficulty: '启蒙',
    sceneEmoji: '🧊',
    title: '藏起来的积木小方块',
    story: '桌角叠了两层小方块：下层能看到 3 块，上层稳稳压着 1 块。别忘了上层方块底下藏着 1 块看不见的方块哦！一共有几块小方块？',
    visualLines: ['顶层：    [ 🧊 ]（1 块）', '底层：[ 🧊 ][ 🧊 ][ 🧊 ] + 隐藏 1 块（共 4 块）'],
    options: [
      { label: '4 块', value: 4 },
      { label: '5 块', value: 5 },
      { label: '6 块', value: 6 },
    ],
    answer: 5,
    hint: '一层一层数！顶层 1 块，底层有露出的 3 块加上藏在底下的 1 块共 4 块！',
    explanation: '分层数不漏块：底层 4 块 + 顶层 1 块 = 5 块小方块！',
    secretTip: '立体数方块用“分层法”：从上往下数，上面有几块下面至少藏几块！',
  },
  {
    id: 'log-29',
    tag: '图形计数',
    difficulty: '启蒙',
    sceneEmoji: '🔺',
    title: '大三角里藏着几个三角',
    story: '绒绒画了一个大三角形，又从最上面的尖尖往下画了 1 条直直的线，把它分成左、右两块。现在图里一共能数出几个三角形？',
    visualLines: ['     / | \\', '   / 1 | 2 \\  （左边1个 + 右边1个 + 合体大三角1个）', '  /____|____\\'],
    options: [
      { label: '2 个', value: 2 },
      { label: '3 个', value: 3 },
      { label: '4 个', value: 4 },
    ],
    answer: 3,
    hint: '先数单个小三角形有 2 个，再把它们拼起来看，外面还有一个大大三角形哦！',
    explanation: '2 个单独的小三角形 + 1 个拼成的大三角形 = 3 个三角形！',
    secretTip: '图形计数按顺序：先数“单个小块”，再数“2块拼、3块拼”不漏也不重！',
  },
  {
    id: 'log-30',
    tag: '图形计数',
    difficulty: '进阶',
    sceneEmoji: '🎫',
    title: '森林小火车要印几种车票',
    story: '森林铁路线上依次有 A、B、C、D 一共 4 个车站，任意两个车站之间都要印一种单程车票。一共要印几种不同的车票？',
    visualLines: ['A ── B ── C ── D', '从A出发3种(AB/AC/AD) + 从B出发2种(BC/BD) + 从C出发1种(CD)'],
    options: [
      { label: '4 种', value: 4 },
      { label: '6 种', value: 6 },
      { label: '8 种', value: 8 },
    ],
    answer: 6,
    hint: '学而思“打枪法”：从 A 往后连有 3 条，从 B 往后连有 2 条，从 C 往后连有 1 条！',
    explanation: '3 + 2 + 1 = 6 种车票！用按顺序连线法，再多车站也不会数乱！',
    secretTip: '数线段/算车票用“打枪法”：从左往右依次连，3 + 2 + 1 算得飞快！',
  },
  {
    id: 'log-31',
    tag: '图形计数',
    difficulty: '挑战',
    sceneEmoji: '🏔️',
    title: '三层阶梯积木金字塔',
    story: '小熊搭了一个三层角落积木塔：顶层放 1 块，中层铺 3 块（有 1 块被顶层压住），底层铺 6 块。整座积木塔一共用了几块方块？',
    visualLines: ['顶层：1 块', '中层：1 + 2 = 3 块', '底层：1 + 2 + 3 = 6 块'],
    options: [
      { label: '9 块', value: 9 },
      { label: '10 块', value: 10 },
      { label: '12 块', value: 12 },
    ],
    answer: 10,
    hint: '把三层的方块数加在一起：1 + 3 + 6 等于几？',
    explanation: '1 + 3 + 6 = 10 块！把立体拆成一层一层来加，超级清楚！',
    secretTip: '复杂立体塔，标出每一层的块数再相加，隐藏块一个也跑不掉！',
  },

  // ================= 7. 时间与统筹规划（4 题） =================
  {
    id: 'log-32',
    tag: '时间统筹',
    difficulty: '启蒙',
    sceneEmoji: '🎣',
    title: '小猫钓鱼几点到家',
    story: '星期天上午 8 点，小猫出门去河边钓鱼，钓鱼一共用了 2 小时，收好鱼竿又走了 1 小时回到家。小猫到家时是几点？',
    visualLines: ['8:00 出门 ──(+2小时钓鱼)──▶ 10:00 ──(+1小时回家)──▶ ？'],
    options: [
      { label: '10 点', value: 10 },
      { label: '11 点', value: 11 },
      { label: '12 点', value: 12 },
    ],
    answer: 11,
    hint: '顺着时间轴往后推：8 点过 2 小时是 10 点，再过 1 小时是几点呢？',
    explanation: '8 + 2 + 1 = 11 点！画条时间轴，经过的时间一段一段加起来就好啦！',
    secretTip: '算结束时刻画时间轴：开始时间 + 每段经过时间 = 结束时间！',
  },
  {
    id: 'log-33',
    tag: '时间统筹',
    difficulty: '启蒙',
    sceneEmoji: '🥚',
    title: '大锅同时煮鸡蛋',
    story: '用一口大汤锅煮熟 1 个鸡蛋需要 5 分钟，这口大锅一次能同时放进 4 个鸡蛋。现在要煮熟 4 个鸡蛋，最少需要几分钟？',
    visualLines: ['🍲 [ 🥚 🥚 🥚 🥚 ]  →  一起下锅咕嘟咕嘟！'],
    options: [
      { label: '5 分钟', value: 5 },
      { label: '10 分钟', value: 10 },
      { label: '20 分钟', value: 20 },
    ],
    answer: 5,
    hint: '不用一个煮完再煮下一个哦！把 4 个鸡蛋同时放进大锅里一起煮！',
    explanation: '4 个鸡蛋同时放进大锅里一起煮，只要 5 分钟就全部熟啦！',
    secretTip: '时间统筹第一招：能同时做的事情一起做，最省时间！',
  },
  {
    id: 'log-34',
    tag: '时间统筹',
    difficulty: '进阶',
    sceneEmoji: '🫖',
    title: '绒绒早起最省时计划',
    story: '绒绒起床后要做三件事：用电水壶烧开水（6 分钟）、刷牙洗脸（3 分钟）、整理书包（2 分钟）。烧水时不用看着壶，绒绒做完三件事最少需要几分钟？',
    visualLines: ['🫖 烧开水（6 分钟）', '   ↳ 同时 🪥刷牙(3分) + 🎒理书包(2分) = 5 分钟！'],
    options: [
      { label: '6 分钟', value: 6 },
      { label: '8 分钟', value: 8 },
      { label: '11 分钟', value: 11 },
    ],
    answer: 6,
    hint: '按下烧水开关后，利用等水开的 6 分钟去刷牙（3分）和理书包（2分），够不够时间呀？',
    explanation: '刷牙 3 + 理书包 2 = 5 分钟，在水烧开的 6 分钟里刚好全部做完，总共只要 6 分钟！',
    secretTip: '“烧水统筹法”：先开启耗时最长的等待任务，把空闲时间塞满！',
  },
  {
    id: 'log-35',
    tag: '时间统筹',
    difficulty: '挑战',
    sceneEmoji: '🥞',
    title: '三张葱油饼怎么烙最快',
    story: '平底锅每次最多同时烙 2 张葱油饼，每张饼正反两面各要烙 2 分钟。小熊想烙熟 3 张饼，最少需要几分钟？',
    visualLines: ['第1次(2分)：①正 + ②正', '第2次(2分)：①反 + ③正', '第3次(2分)：②反 + ③反'],
    options: [
      { label: '6 分钟', value: 6 },
      { label: '8 分钟', value: 8 },
      { label: '12 分钟', value: 12 },
    ],
    answer: 6,
    hint: '千万别让锅里空着一半！3 张饼共 6 个面，每次同时烙 2 个面，只要烙 3 次！',
    explanation: '交替轮流烙，锅里每次都放满 2 张饼：2 + 2 + 2 = 6 分钟就熟 3 张饼！',
    secretTip: '经典烙饼大招：不让锅空位！总面数 ÷ 每次烙几面 × 每面时间！',
  },

  // ================= 8. 逻辑推理与真假侦探（4 题） =================
  {
    id: 'log-36',
    tag: '逻辑侦探',
    difficulty: '启蒙',
    sceneEmoji: '🦒',
    title: '森林身高排排队',
    story: '森林体检量身高：小鹿比小熊高，小熊比小兔子高。请问这三只小动物里，谁最矮？',
    visualLines: ['🦒 小鹿  >  🐻 小熊  >  🐰 小兔'],
    options: [
      { label: '小鹿 🦒', value: 1 },
      { label: '小熊 🐻', value: 2 },
      { label: '小兔 🐰', value: 3 },
    ],
    answer: 3,
    hint: '从高到矮排成一排：小鹿最高，小熊在中间，最矮的是谁呀？',
    explanation: '小鹿 > 小熊 > 小兔，所以最矮的是小兔子绒绒！',
    secretTip: '比大小/比身高用“箭头排队法”：从大到小排一列，一眼看出最大和最小！',
  },
  {
    id: 'log-37',
    tag: '逻辑侦探',
    difficulty: '进阶',
    sceneEmoji: '🎁',
    title: '三色魔法礼盒大侦探',
    story: '红、黄、蓝 3 个礼盒里分别装着糖果、积木和绘本。线索：① 黄盒里是绘本；② 红盒里不是糖果。猜猜蓝盒里装着什么？',
    visualLines: ['🟨黄盒 = 📖绘本', '🟥红盒 ≠ 🍬糖果 → 红盒 = 🧱积木', '🟦蓝盒 = ？'],
    options: [
      { label: '🍬 糖果', value: 1 },
      { label: '🧱 积木', value: 2 },
      { label: '📖 绘本', value: 3 },
    ],
    answer: 1,
    hint: '先锁定确定的线索：黄盒是绘本；剩下红盒和蓝盒装糖果和积木，红盒不是糖果，那红盒只能是积木！',
    explanation: '黄盒 = 绘本，红盒 = 积木，所以最后剩下的蓝盒里一定是糖果！',
    secretTip: '逻辑匹配用“排除法”：先抓最确定的线索，划掉已知，答案自动跳出来！',
  },
  {
    id: 'log-38',
    tag: '逻辑侦探',
    difficulty: '挑战',
    sceneEmoji: '🕵️',
    title: '谁偷吃了大胡萝卜（真假侦探）',
    story: '桌上的胡萝卜被偷吃了！🐱小猫说：“不是我吃的。” 🐶小狗说：“是小猪吃的。” 🐷小猪说：“小狗在胡说！” 已知只有 1 只说了真话，且只有 1 只偷吃。是谁偷吃的？',
    visualLines: ['🐶“是小猪”  ⚔️  🐷“狗在胡说”（必有一真！）', '所以 🐱“不是我” 一定是假话 → ！？'],
    options: [
      { label: '🐱 小猫', value: 1 },
      { label: '🐶 小狗', value: 2 },
      { label: '🐷 小猪', value: 3 },
    ],
    answer: 1,
    hint: '小狗和小猪说的话正好相反，唯一的 1 句真话肯定在他俩中间！那小猫说的话一定是真的还是假的？',
    explanation: '小狗和小猪互相矛盾，真话必在他俩之间，所以小猫说的“不是我吃的”是假话——偷吃的就是小猫！',
    secretTip: '真假推理找“矛盾对”：说反话的两人必有一真，第三人一定说假话！',
  },
  {
    id: 'log-39',
    tag: '逻辑侦探',
    difficulty: '进阶',
    sceneEmoji: '🎩',
    title: '聪明小兔猜帽子颜色',
    story: '箱子里共有 2 顶红帽子和 1 顶蓝帽子。绒绒和小熊闭眼各戴了一顶。睁开眼后，绒绒看见小熊戴着蓝帽子，立刻猜出自己头上的颜色！绒绒戴的是什么颜色？',
    visualLines: ['箱子总数：🔴红  🔴红  🔵蓝', '小熊头上：🔵蓝  →  剩下的全是？'],
    options: [
      { label: '🔴 红帽子', value: 1 },
      { label: '🔵 蓝帽子', value: 2 },
    ],
    answer: 1,
    hint: '总共只有 1 顶蓝帽子，而且已经戴在小熊头上了！',
    explanation: '唯一的蓝帽子在小熊头上，剩下的 2 顶全是红帽子，所以绒绒戴的一定是红帽子！',
    secretTip: '推理帽子先看“稀缺色”：数量最少的那种颜色一旦出现，剩下的就全确定了！',
  },

  // ================= 9. 经典奥数名题（奇偶 / 鸡兔同笼 / 年龄 / 巧算 · 8 题） =================
  {
    id: 'log-8',
    tag: '经典名题',
    difficulty: '启蒙',
    sceneEmoji: '💡',
    title: '小兔开台灯（奇偶推理）',
    story: '书桌上的台灯现在是“关着”的。绒绒调皮地连续按了 3 下开关（开→关→开），现在台灯是亮着还是关着？',
    visualLines: ['开始：🌑关  →  第1下💡  →  第2下🌑  →  第3下？'],
    options: [
      { label: '亮着 💡', value: 1 },
      { label: '关着 🌑', value: 0 },
    ],
    answer: 1,
    hint: '第 1 下亮，第 2 下灭，第 3 下又变亮啦！单数次和开始相反哦。',
    explanation: '按 1 次、3 次、5 次（单数）都是亮着 💡，按双数次就会回到关着！',
    secretTip: '开关/翻杯奇偶规律：单数次变相反，双数次变回原样！',
  },
  {
    id: 'log-41',
    tag: '经典名题',
    difficulty: '进阶',
    sceneEmoji: '⛵',
    title: '小木船渡河 5 次在哪岸',
    story: '小木船原本停在“河东岸”，小鸭划船来回载客，一共渡河 5 次（从东岸划到西岸算 1 次）。现在小木船停在河东岸还是河西岸？',
    visualLines: ['起点：东岸  →  第1次西  →  第2次东  →  第3次西  →  第5次？'],
    options: [
      { label: '河东岸', value: 1 },
      { label: '河西岸', value: 2 },
    ],
    answer: 2,
    hint: '第 1、3、5 次（单数次）都在对面河西岸，第 2、4 次（双数次）回到河东岸！',
    explanation: '5 是单数，所以划完第 5 次后小木船停在对面的河西岸！',
    secretTip: '来回渡河看奇偶：单数次到对岸，双数次归原岸！',
  },
  {
    id: 'log-9',
    tag: '经典名题',
    difficulty: '进阶',
    sceneEmoji: '🐥',
    title: '草地上的小鸡和小兔（鸡兔同笼）',
    story: '草地上有小鸡（2条腿）和小兔（4条腿）一共 3 只，数一数地上共有 8 条腿。猜猜有几只小兔子？',
    visualLines: ['🐥(2腿) + 🐥(2腿) + 🐰(4腿) = 8 条腿'],
    options: [
      { label: '1 只小兔', value: 1 },
      { label: '2 只小兔', value: 2 },
      { label: '3 只小兔', value: 3 },
    ],
    answer: 1,
    hint: '假设 3 只全是小鸡，一共 2+2+2=6 条腿，还差 2 条腿！给 1 只小鸡添上 2 条腿就变成小兔啦！',
    explanation: '1 只小兔（4条腿）+ 2 只小鸡（4条腿）= 8 条腿！你学会奥数“抬脚法”解鸡兔同笼啦！',
    secretTip: '鸡兔同笼假设法：先全当成小鸡算腿数，多出几对腿就有几只兔！',
  },
  {
    id: 'log-10',
    tag: '经典名题',
    difficulty: '挑战',
    sceneEmoji: '🐰',
    title: '升级版：4 只小动物 12 条腿',
    story: '院子里有小鸡（2条腿）和小兔（4条腿）一共 4 只，地上共有 12 条腿。有几只小兔子呢？',
    visualLines: ['假设全是🐥：2+2+2+2 = 8 条腿', '还多出 12 - 8 = 4 条腿 → 添给几只变🐰？'],
    options: [
      { label: '1 只小兔', value: 1 },
      { label: '2 只小兔', value: 2 },
      { label: '3 只小兔', value: 3 },
    ],
    answer: 2,
    hint: '每把 1 只小鸡变成小兔会多 2 条腿，多出 4 条腿正好变成 2 只小兔！',
    explanation: '2 只小兔（8条腿）+ 2 只小鸡（4条腿）= 12 条腿！太牛了！',
    secretTip: '总腿数减去“全鸡腿数”，剩下的每 2 条腿就能变出 1 只小兔！',
  },
  {
    id: 'log-40',
    tag: '经典名题',
    difficulty: '进阶',
    sceneEmoji: '🚲',
    title: '自行车与三轮车（鸡兔变式）',
    story: '公园车棚停着自行车（2个轮子）和三轮车（3个轮子）一共 5 辆，数一数共有 12 个轮子。请问有几辆三轮车？',
    visualLines: ['假设 5 辆全是🚲：2+2+2+2+2 = 10 轮', '多出 12 - 10 = 2 个轮子 → 装给几辆变三轮车？'],
    options: [
      { label: '1 辆', value: 1 },
      { label: '2 辆', value: 2 },
      { label: '3 辆', value: 3 },
    ],
    answer: 2,
    hint: '每把 1 辆自行车多加 1 个轮子就变成三轮车！12 比 10 多了 2 个轮子！',
    explanation: '2 辆三轮车（6 轮）+ 3 辆自行车（6 轮）= 12 个轮子！这就是生活中的鸡兔同笼！',
    secretTip: '两轮三轮装轮法：先全当两轮车算，多出几个轮子就有几辆三轮车！',
  },
  {
    id: 'log-11',
    tag: '经典名题',
    difficulty: '启蒙',
    sceneEmoji: '🎂',
    title: '永远不变的年龄差',
    story: '今年小兔子绒绒 6 岁，小熊哥哥 9 岁。再过 5 年以后，小熊哥哥比绒绒大几岁？',
    visualLines: ['今年：🐻9岁 - 🐰6岁 = 大 3 岁', '5年后：🐻14岁 - 🐰11岁 = ？'],
    options: [
      { label: '大 3 岁', value: 3 },
      { label: '大 5 岁', value: 5 },
      { label: '大 8 岁', value: 8 },
    ],
    answer: 3,
    hint: '每年绒绒长 1 岁，小熊哥哥也同时长 1 岁，两个人相差的岁数永远不变哦！',
    explanation: '年龄差永远不变！今年大 3 岁，5 年后、10 年后依然大 3 岁！',
    secretTip: '年龄问题黄金律：同增同长，两个人的年龄差永远不会变！',
  },
  {
    id: 'log-42',
    tag: '经典名题',
    difficulty: '挑战',
    sceneEmoji: '🎈',
    title: '两人年龄和的秘密',
    story: '今年哥哥和弟弟的年龄加起来一共 10 岁。再过 3 年后，哥哥和弟弟的年龄加起来一共是几岁？',
    visualLines: ['今年：哥哥 + 弟弟 = 10 岁', '3年后：哥哥长 3 岁，弟弟也长 3 岁！'],
    options: [
      { label: '13 岁', value: 13 },
      { label: '16 岁', value: 16 },
      { label: '19 岁', value: 19 },
    ],
    answer: 16,
    hint: '小心陷阱！3 年过去，不是只长 3 岁，哥哥长了 3 岁，弟弟也同时长了 3 岁哦！',
    explanation: '10 + 3 + 3 = 16 岁！过 3 年两个人一共多长了 6 岁！',
    secretTip: '求多人年龄和：过几年，有几个人就要加几个“几年”！',
  },
  {
    id: 'log-12',
    tag: '经典名题',
    difficulty: '进阶',
    sceneEmoji: '⚡',
    title: '高斯小王子凑十法',
    story: '不用从头慢慢数，用“好朋友凑十法”快速算出：1 + 2 + 3 + 7 + 8 + 9 = ？',
    visualLines: ['(1+9)  +  (2+8)  +  (3+7)  =  ？'],
    options: [
      { label: '25', value: 25 },
      { label: '30', value: 30 },
      { label: '35', value: 35 },
    ],
    answer: 30,
    hint: '1 和 9 凑成 10，2 和 8 凑成 10，3 和 7 凑成 10，一共几个 10？',
    explanation: '10 + 10 + 10 = 30！配对凑十是大数学家高斯的绝招！',
    secretTip: '连加巧算先配对：1配9、2配8、3配7、4配6，凑成整十算得飞快！',
  },
];

// 4. 巧算大闯关（无限生成：20以内进退位 / 凑十巧算 / 填加减符号）
export type CalcTier = 'basic20' | 'make10' | 'fillSign';

export interface CalcProblem {
  id: string;
  tier: CalcTier;
  expression: string;
  options: { label: string; value: string }[];
  answer: string;
  hint: string;
  explanation: string;
}

export function generateCalcProblem(tier: CalcTier): CalcProblem {
  if (tier === 'basic20') {
    const isAdd = Math.random() > 0.45;
    if (isAdd) {
      const a = 6 + Math.floor(Math.random() * 4); // 6..9
      const b = 11 - a + Math.floor(Math.random() * 5); // ensures crossing 10
      const ans = a + b;
      const opts = shuffled([ans - 2, ans - 1, ans, ans + 1]);
      return {
        id: `calc-${Date.now()}`,
        tier,
        expression: `${a} + ${b} = ?`,
        options: opts.map((v) => ({ label: String(v), value: String(v) })),
        answer: String(ans),
        hint: `凑十法：${a} 需要 ${10 - a} 凑成 10，把 ${b} 分成 ${10 - a} 和 ${b - (10 - a)}！`,
        explanation: `${a} + ${10 - a} = 10，10 + ${b - (10 - a)} = ${ans}！`,
      };
    } else {
      const b = 5 + Math.floor(Math.random() * 5); // 5..9
      const minAnswer = Math.max(4, 11 - b);
      const ans = minAnswer + Math.floor(Math.random() * (10 - minAnswer));
      const a = ans + b; // 11..18
      const opts = shuffled([ans - 1, ans, ans + 1, ans + 2]);
      return {
        id: `calc-${Date.now()}`,
        tier,
        expression: `${a} - ${b} = ?`,
        options: opts.map((v) => ({ label: String(v), value: String(v) })),
        answer: String(ans),
        hint: `破十法：先算 10 - ${b} = ${10 - b}，再加上个位的 ${a - 10}！`,
        explanation: `10 - ${b} = ${10 - b}，${10 - b} + ${a - 10} = ${ans}！`,
      };
    }
  } else if (tier === 'make10') {
    // Three-number make-10 clever addition: a + mid + (10 - a)
    const a = 2 + Math.floor(Math.random() * 7); // 2..8
    const partner = 10 - a;
    const mid = 3 + Math.floor(Math.random() * 9); // 3..11
    const ans = 10 + mid;
    const opts = shuffled([ans - 2, ans, ans + 1, ans + 2]);
    return {
      id: `calc-${Date.now()}`,
      tier,
      expression: `${a} + ${mid} + ${partner} = ?`,
      options: opts.map((v) => ({ label: String(v), value: String(v) })),
      answer: String(ans),
      hint: `找凑十好朋友！${a} 和 ${partner} 先相加正好等于 10 哦！`,
      explanation: `先算 ${a} + ${partner} = 10，再算 10 + ${mid} = ${ans}，又快又准！`,
    };
  } else {
    // Fill + or - sign: a ○ b = c (or a ○ b ○ c = d)
    const a = 6 + Math.floor(Math.random() * 7); // 6..12
    const b = 2 + Math.floor(Math.random() * 5); // 2..6
    const c = 1 + Math.floor(Math.random() * 4); // 1..4
    const combos: { s1: '+' | '-'; s2: '+' | '-' }[] = [
      { s1: '+', s2: '-' },
      { s1: '-', s2: '+' },
      { s1: '+', s2: '+' },
      { s1: '-', s2: '-' },
    ];
    const validCombos = combos.filter((cb) => {
      const r1 = cb.s1 === '+' ? a + b : a - b;
      const r2 = cb.s2 === '+' ? r1 + c : r1 - c;
      // When b equals c, both mixed signs yield a. Keep only single-solution targets.
      return r1 >= 0 && r2 >= 0 && (b !== c || cb.s1 === cb.s2);
    });
    const pick = validCombos[Math.floor(Math.random() * validCombos.length)];
    const target = (pick.s1 === '+' ? a + b : a - b) + (pick.s2 === '+' ? c : -c);
    const ansStr = `${pick.s1} 和 ${pick.s2}`;
    return {
      id: `calc-${Date.now()}`,
      tier,
      expression: `${a} ○ ${b} ○ ${c} = ${target}`,
      options: combos.map((cb) => ({
        label: `${cb.s1} 和 ${cb.s2}`,
        value: `${cb.s1} 和 ${cb.s2}`,
      })),
      answer: ansStr,
      hint: `先试试前面填“${pick.s1}”，算出 ${a} ${pick.s1} ${b} = ${pick.s1 === '+' ? a + b : a - b}，再看后面该加还是减 ${c}！`,
      explanation: `${a} ${pick.s1} ${b} ${pick.s2} ${c} = ${target}，填符号小侦探真棒！`,
    };
  }
}
