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
];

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
];

// 3. 排队与生活思维剧场（排队问题、移多补少、植树/锯木头间隔问题）
export interface LogicProblem {
  id: string;
  tag: '排队问题' | '移多补少' | '间隔思维' | '奇偶推理';
  title: string;
  story: string;
  visualLines: string[]; // Visual emoji rows so kids can SEE the math
  options: { label: string; value: number }[];
  answer: number;
  hint: string;
  explanation: string;
}

export const LOGIC_PROBLEMS: LogicProblem[] = [
  {
    id: 'log-1',
    tag: '排队问题',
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
  },
  {
    id: 'log-2',
    tag: '排队问题',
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
  },
  {
    id: 'log-3',
    tag: '移多补少',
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
  },
  {
    id: 'log-4',
    tag: '移多补少',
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
  },
  {
    id: 'log-5',
    tag: '间隔思维',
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
  },
  {
    id: 'log-6',
    tag: '间隔思维',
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
  },
  {
    id: 'log-7',
    tag: '间隔思维',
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
  },
  {
    id: 'log-8',
    tag: '奇偶推理',
    title: '小兔开台灯',
    story: '书桌上的台灯现在是“关着”的。绒绒调皮地连续按了 3 下开关（开→关→开），现在台灯是亮着还是关着？',
    visualLines: ['开始：🌑关  →  第1下💡  →  第2下🌑  →  第3下？'],
    options: [
      { label: '亮着 💡', value: 1 },
      { label: '关着 🌑', value: 0 },
    ],
    answer: 1,
    hint: '第 1 下亮，第 2 下灭，第 3 下又变亮啦！单数次和开始相反哦。',
    explanation: '按 1 次、3 次、5 次（单数）都是亮着 💡，按双数次就会回到关着！',
  },
];
