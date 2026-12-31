export interface LifeTask {
  id: string;
  emoji: string;
  category: '汉字探索' | '生活数学' | '自然英语' | '护眼观察';
  title: string;
  description: string;
  parentTip: string;
}

export const LIFE_TASKS: LifeTask[] = [
  {
    id: 'lt-1',
    emoji: '🚶',
    category: '汉字探索',
    title: '路牌汉字小侦探',
    description: '和爸爸妈妈出门散步时，在路牌、招牌或电梯按钮上找到 3 个你认识的汉字，大声念出来！',
    parentTip: '让孩子先找熟悉的字，再猜一猜整块招牌写了什么。',
  },
  {
    id: 'lt-2',
    emoji: '🥢',
    category: '生活数学',
    title: '餐桌小管家（双数与配对）',
    description: '晚饭前帮家里摆碗筷：数一数今天有几个人吃饭，一共需要几根筷子（2 根一双哦）？',
    parentTip: '在真实生活里体会“2 个 2 个数”，是乘法和偶数的绝佳启蒙。',
  },
  {
    id: 'lt-3',
    emoji: '🌙',
    category: '自然英语',
    title: '给夜空说一句英语晚安',
    description: '晚上走到窗边看看天空，指着月亮或星星用英语说：“Good night, Moon and Star!”',
    parentTip: '用真实场景触发英语开口，孩子不会有背单词的压力。',
  },
  {
    id: 'lt-4',
    emoji: '🌳',
    category: '护眼观察',
    title: '远眺寻宝 20 秒',
    description: '放下屏幕站到窗边，往最远处看 20 秒，找出窗外 3 个绿色的东西并形容它们的形状！',
    parentTip: '轮流描述窗外的东西，请对方猜猜说的是哪一个。',
  },
  {
    id: 'lt-5',
    emoji: '🍎',
    category: '生活数学',
    title: '水果公平分一分（移多补少）',
    description: '把家里的 6 块饼干分成两堆不一样多的，动动脑筋怎么移动让两堆一样多？',
    parentTip: '动手摆实物是理解一年级奥数“移多补少”最直观的方式。',
  },
  {
    id: 'lt-6',
    emoji: '📖',
    category: '汉字探索',
    title: '给玩具当一回小老师',
    description: '选一只喜欢的毛绒玩具，拿出纸和笔，教它写今天在汉字岛新学的 1 个汉字！',
    parentTip: '请孩子边写边讲，忘了哪一笔就一起查一查。',
  },
  {
    id: 'lt-7',
    emoji: '🧭',
    category: '汉字探索',
    title: '找一找家里的东南西北',
    description: '和家人用指南针找出东方，再指一指西、南、北分别在哪边。',
    parentTip: '空间方位感对一年级数学看图题和阅读理解都很重要。',
  },
  {
    id: 'lt-8',
    emoji: '🎨',
    category: '自然英语',
    title: '颜色寻宝大挑战',
    description: '在客厅里分别找出 1 件 Red（红色）、Blue（蓝色）和 Yellow（黄色）的物品，用英语介绍它！',
    parentTip: '全身动起来找物品，具身认知让英语词汇记得更牢。',
  },
];

export function getTodayLifeTask(date: string): LifeTask {
  const dayNum = Math.floor(Date.parse(date) / (24 * 60 * 60 * 1000));
  return LIFE_TASKS[((dayNum % LIFE_TASKS.length) + LIFE_TASKS.length) % LIFE_TASKS.length];
}
