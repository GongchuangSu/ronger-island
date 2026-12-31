import type { StoryBook } from '../types';
import { CLASSIC_STORIES } from './classicStories.ts';

export const BUILTIN_STORIES: StoryBook[] = [
  {
    id: 'story-sun',
    title: '绒绒找太阳',
    subtitle: '清晨爬上绿绿的小山，认识「日、山、云、花、天」',
    coverImage: '/images/story-sun.jpg',
    targetChars: ['日', '山', '云', '花', '大', '小', '上', '天'],
    pages: [
      {
        id: 'p1',
        text: '早上好！天还亮晶晶的，小兔子绒绒竖起长耳朵推开家门，抬头看蓝天。可是今天，红红的日出还没出来呢！绒绒问：“太阳公公，你在哪儿呀？”',
        illustration: '/images/story-sun.jpg',
        nextPageId: 'p2',
      },
      {
        id: 'p2',
        text: '绒绒背上胡萝卜小水壶，蹦蹦跳跳来到高高的小山脚下。山上有两条漂亮的小路，你帮绒绒选一条往上走吧！',
        illustration: '/images/story-sun.jpg',
        choices: [
          {
            label: '走开满小野花的草路',
            emoji: '🌸',
            nextPageId: 'p3a',
            feedback: '哇！花朵香香的，蜜蜂也在给我们带路呢！',
          },
          {
            label: '顺着白白的云影石阶走',
            emoji: '☁️',
            nextPageId: 'p3b',
            feedback: '太棒啦！石阶一步一步稳稳的，很快就到山顶！',
          },
        ],
      },
      {
        id: 'p3a',
        text: '小路两边开满了五彩的小花，花瓣上挂着亮亮的水珠。一只小鸟唱着歌说：“再往上走一步，就能看见大太阳啦！”',
        illustration: '/images/story-sun.jpg',
        nextPageId: 'p4',
      },
      {
        id: 'p3b',
        text: '软绵绵的白云从山头轻轻飘过，像棉花糖一样。一阵微风吹开云朵，金色的光芒一下跳了出来！',
        illustration: '/images/story-sun.jpg',
        nextPageId: 'p4',
      },
      {
        id: 'p4',
        text: '哇！一轮圆圆的大红日从山后面升上蓝天啦！山上的花朵笑了，小鸟笑了，绒绒也开心地挥挥小手：“早安，太阳公公！”太阳公公笑着说：“早安，绒绒！”',
        illustration: '/images/story-sun.jpg',
      },
    ],
    quiz: [
      {
        question: '故事里，小兔子绒绒爬上了哪里去寻找太阳？',
        options: [
          { label: '高高的小山', emoji: '⛰️', isCorrect: true },
          { label: '海底城堡', emoji: '🐚', isCorrect: false },
          { label: '冰雪山洞', emoji: '❄️', isCorrect: false },
        ],
        encouragement: '答对啦！你已经记住「山」和「日」啦！',
      },
      {
        question: '下面哪个汉字表示“圆圆的太阳”呢？',
        options: [
          { label: '日', emoji: '☀️', isCorrect: true },
          { label: '石', emoji: '🪨', isCorrect: false },
          { label: '木', emoji: '🌲', isCorrect: false },
        ],
        encouragement: '太聪明了！「日」就是太阳公公！',
      },
    ],
  },
  {
    id: 'story-water',
    title: '神奇的小水滴',
    subtitle: '跟着小水滴去旅行，认识「水、鱼、田、禾、木、雨、风」',
    coverImage: '/images/story-water.jpg',
    targetChars: ['水', '鱼', '田', '禾', '木', '雨', '风'],
    pages: [
      {
        id: 'p1',
        text: '森林里有一颗爱笑的小水滴，叫嘀嗒。微风轻轻一吹，嘀嗒跳进清清的小溪水里，开始了一场大冒险！嘀嗒说：“我要去帮帮小伙伴！”',
        illustration: '/images/story-water.jpg',
        nextPageId: 'p2',
      },
      {
        id: 'p2',
        text: '小溪里有一条橘色的小鱼游过来打招呼：“嘀嗒你好！今天想去哪里帮忙呢？”',
        illustration: '/images/story-water.jpg',
        choices: [
          {
            label: '飞到绿绿的稻田浇灌禾苗',
            emoji: '🌾',
            nextPageId: 'p3a',
            feedback: '小禾苗正渴着呢，嘀嗒飞过去帮忙啦！',
          },
          {
            label: '去大树下给小树苗喂水',
            emoji: '🌳',
            nextPageId: 'p3b',
            feedback: '小树苗喝饱水，叶子变得绿油油的！',
          },
        ],
      },
      {
        id: 'p3a',
        text: '嘀嗒跟着白云飘到田野上空，变成温柔的小雨点落下来。小禾苗喝足了水，挺直腰板说：“谢谢你，小水滴！”',
        illustration: '/images/story-water.jpg',
        nextPageId: 'p4',
      },
      {
        id: 'p3b',
        text: '嘀嗒滑过青青的竹叶，滴进大树根旁的泥土里。小木苗眨眨眼，冒出了两片嫩绿的新芽！',
        illustration: '/images/story-water.jpg',
        nextPageId: 'p4',
      },
      {
        id: 'p4',
        text: '太阳照在溪水上，水面闪闪发亮。小鱼吐出欢快的泡泡，大家都很喜欢乐于助人的小水滴嘀嗒！嘀嗒笑着说：“能帮上忙，我真开心！”',
        illustration: '/images/story-water.jpg',
      },
    ],
    quiz: [
      {
        question: '小水滴嘀嗒在小溪里遇到了哪位好朋友？',
        options: [
          { label: '橘色的小鱼', emoji: '🐟', isCorrect: true },
          { label: '大恐龙', emoji: '🦖', isCorrect: false },
          { label: '小汽车', emoji: '🚗', isCorrect: false },
        ],
        encouragement: '真棒！就是爱吐泡泡的小鱼！',
      },
      {
        question: '哪个汉字是“小溪里的水”？',
        options: [
          { label: '水', emoji: '💧', isCorrect: true },
          { label: '火', emoji: '🔥', isCorrect: false },
          { label: '山', emoji: '⛰️', isCorrect: false },
        ],
        encouragement: '厉害！「水」字中间像小河，两边是水花！',
      },
    ],
  },
  {
    id: 'story-rain',
    title: '大雨天的蘑菇伞',
    subtitle: '学会分享与温暖，认识「雨、风、鸟、兔、手、心、家、爱」',
    coverImage: '/images/story-rain.jpg',
    targetChars: ['雨', '风', '鸟', '兔', '手', '心', '家', '爱'],
    pages: [
      {
        id: 'p1',
        text: '下午起风啦，天空滴答滴答下起了小雨。小兔子绒绒在森林里发现了一朵大大的红蘑菇，就像一把结实的小雨伞！绒绒说：“这里可以躲雨！”',
        illustration: '/images/story-rain.jpg',
        nextPageId: 'p2',
      },
      {
        id: 'p2',
        text: '这时，小熊团团抱着蜂蜜罐子跑过来，耳朵都淋湿啦！团团问：“我能进来吗？”绒绒伸出小手说：“快进来一起躲雨吧！”远处又传来一声轻响，是谁来了呢？',
        illustration: '/images/story-rain.jpg',
        choices: [
          {
            label: '是蹦蹦跳跳的小松鼠',
            emoji: '🐿️',
            nextPageId: 'p3a',
            feedback: '小松鼠甩甩大尾巴，钻进了暖暖的蘑菇伞下！',
          },
          {
            label: '是翅膀湿答答的小鸟',
            emoji: '🐦',
            nextPageId: 'p3b',
            feedback: '小鸟落在蘑菇伞边缘，开心地唱起感谢歌！',
          },
        ],
      },
      {
        id: 'p3a',
        text: '小松鼠一进来，蘑菇伞下更热闹啦！小兔、小熊和小松鼠手拉手分着吃甜饼干，一点儿也不怕外面的风和雨。',
        illustration: '/images/story-rain.jpg',
        nextPageId: 'p4',
      },
      {
        id: 'p3b',
        text: '小鸟抖抖羽毛，叽叽喳喳唱了一首晴天歌。萤火虫也飞过来点亮小灯笼，蘑菇伞下像温暖的小家。',
        illustration: '/images/story-rain.jpg',
        nextPageId: 'p4',
      },
      {
        id: 'p4',
        text: '雨停啦！天空挂出七色彩虹。小兔绒绒、团团和好朋友们笑着回家。团团说：“谢谢你的蘑菇伞！”每个人的心里都装满了爱与快乐！',
        illustration: '/images/story-rain.jpg',
      },
    ],
    quiz: [
      {
        question: '下雨的时候，绒绒和好朋友们躲在哪里？',
        options: [
          { label: '大红蘑菇伞下面', emoji: '🍄', isCorrect: true },
          { label: '大西瓜里面', emoji: '🍉', isCorrect: false },
          { label: '云朵上面', emoji: '☁️', isCorrect: false },
        ],
        encouragement: '答对啦！分享蘑菇伞的感觉真温暖！',
      },
      {
        question: '“心里很开心”里的「心」是下面哪一个字？',
        options: [
          { label: '心', emoji: '❤️', isCorrect: true },
          { label: '口', emoji: '👄', isCorrect: false },
          { label: '足', emoji: '🦶', isCorrect: false },
        ],
        encouragement: '太棒了！你认识温暖的「心」字啦！',
      },
    ],
  },
  {
    id: 'story-starboat',
    title: '夜空里的星星船',
    subtitle: '睡前奇幻航行，认识「月、火、石、水、人、上、下、天」',
    coverImage: '/images/story-starboat.jpg',
    targetChars: ['月', '火', '石', '水', '人', '上', '下', '天'],
    pages: [
      {
        id: 'p1',
        text: '天黑了，弯弯的月亮笑眯眯地挂在夜空上。小兔子绒绒坐上一只神奇的木叶小船，轻轻划向亮晶晶的星河！绒绒说：“小船，带我去看星星吧！”',
        illustration: '/images/story-starboat.jpg',
        nextPageId: 'p2',
      },
      {
        id: 'p2',
        text: '星河里漂浮着好多会唱歌的小星星，像暖暖的灯火。前面有两座神奇的云朵驿站，今晚先去哪一座呢？',
        illustration: '/images/story-starboat.jpg',
        choices: [
          {
            label: '去弯弯的月亮秋千玩一会儿',
            emoji: '🌙',
            nextPageId: 'p3a',
            feedback: '绒绒轻轻荡起月亮秋千，风儿唱起了摇篮曲！',
          },
          {
            label: '去收集一颗许愿小宝石',
            emoji: '✨',
            nextPageId: 'p3b',
            feedback: '哇，这颗会发光的小石头送给勇敢的你！',
          },
        ],
      },
      {
        id: 'p3a',
        text: '月亮公公把一束温柔的月光盖在绒绒身上，轻轻说：“今天你学会了好多新本领，真棒！”',
        illustration: '/images/story-starboat.jpg',
        nextPageId: 'p4',
      },
      {
        id: 'p3b',
        text: '星星宝石在绒绒手里一闪一闪，变出五彩的小火花。绒绒悄悄许了个愿：希望每天都能开开心心长大！',
        illustration: '/images/story-starboat.jpg',
        nextPageId: 'p4',
      },
      {
        id: 'p4',
        text: '星星船慢慢靠岸啦，绒绒打了个甜甜的哈欠，轻轻说：“月亮公公，晚安。”明天太阳升起时，我们再去探险吧！',
        illustration: '/images/story-starboat.jpg',
      },
    ],
    quiz: [
      {
        question: '小兔子绒绒坐着什么去夜空的星河探险？',
        options: [
          { label: '木叶星星船', emoji: '⛵', isCorrect: true },
          { label: '大卡车', emoji: '🚚', isCorrect: false },
          { label: '潜水艇', emoji: '🚤', isCorrect: false },
        ],
        encouragement: '答对啦！星星船载着甜甜的好梦！',
      },
      {
        question: '弯弯挂在夜空里的「月」字是哪一个？',
        options: [
          { label: '月', emoji: '🌙', isCorrect: true },
          { label: '田', emoji: '🌾', isCorrect: false },
          { label: '手', emoji: '✋', isCorrect: false },
        ],
        encouragement: '满分！弯弯的月儿像小船！',
      },
    ],
  },
  ...CLASSIC_STORIES,
];
