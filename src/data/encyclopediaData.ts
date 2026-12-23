export type EncyclopediaThemeId = 'china' | 'space' | 'nature' | 'science';

export type InteractiveLabId =
  | 'solar-system'
  | 'moon-phase'
  | 'water-cycle'
  | 'butterfly-cycle'
  | 'magnet-lab'
  | 'solar-terms';

export interface EncyclopediaTheme {
  id: EncyclopediaThemeId;
  name: string;
  subtitle: string;
  emoji: string;
  sourceLabel: string;
  bannerImage: string;
  accentColor: string;
  softBg: string;
  borderColor: string;
}

export interface EncyclopediaEntry {
  id: string;
  themeId: EncyclopediaThemeId;
  title: string;
  emoji: string;
  sourceRef: string;
  summary: string;
  funFacts: string[];
  parentPrompt: string;
  interactiveLab?: InteractiveLabId;
  quiz: {
    question: string;
    options: { label: string; emoji: string; isCorrect: boolean }[];
    explanation: string;
  };
}

export const ENCYCLOPEDIA_THEMES: EncyclopediaTheme[] = [
  {
    id: 'china',
    name: '中国瑰宝与地理',
    subtitle: '大熊猫、万里长城、二十四节气',
    emoji: '🐼',
    sourceLabel: '参考《中国大百科全书》',
    bannerImage: '/images/ency-china.jpg',
    accentColor: '#C94440',
    softBg: '#FFF3F1',
    borderColor: '#F5C7C2',
  },
  {
    id: 'space',
    name: '浩瀚宇宙与太空',
    subtitle: '八大行星、月相魔法、天宫空间站',
    emoji: '🚀',
    sourceLabel: '参考《世界百科全书 · 天文卷》',
    bannerImage: '/images/ency-space.jpg',
    accentColor: '#2B59C3',
    softBg: '#EEF4FF',
    borderColor: '#C7D8FA',
  },
  {
    id: 'nature',
    name: '恐龙与自然生态',
    subtitle: '远古恐龙、水的循环、蝴蝶变身',
    emoji: '🦕',
    sourceLabel: '参考《世界百科全书 · 自然卷》',
    bannerImage: '/images/ency-nature.jpg',
    accentColor: '#248F5F',
    softBg: '#ECF9F2',
    borderColor: '#BFE6D0',
  },
  {
    id: 'science',
    name: '人体与神奇发明',
    subtitle: '四大发明、磁铁魔力、跳动的心脏',
    emoji: '🧭',
    sourceLabel: '参考《中国大百科全书》&《世界百科全书》',
    bannerImage: '/images/ency-science.jpg',
    accentColor: '#D97706',
    softBg: '#FFF7E8',
    borderColor: '#F5D6A1',
  },
];

export const ENCYCLOPEDIA_ENTRIES: EncyclopediaEntry[] = [
  // --- 1. 中国瑰宝与地理 ---
  {
    id: 'ency-panda',
    themeId: 'china',
    title: '国宝大熊猫的“第六指”',
    emoji: '🐼',
    sourceRef: '参考《中国大百科全书 · 生物学》',
    summary:
      '大熊猫是中国特有的珍稀动物，主要住在四川、陕西和甘肃的竹林里。它们每天要花十几个小时咔嚓咔嚓吃新鲜竹子！',
    funFacts: [
      '大熊猫的前爪除了 5 根手指，还长出一块突出的腕骨，就像“第六根大拇指”，能稳稳抓住滑溜溜的竹子。',
      '黑白花纹可不是为了卖萌哦！在冬天的雪地和暗暗的竹林里，黑白毛色能帮它们很好地隐藏自己。',
      '刚出生的大熊猫宝宝只有一根小火腿肠那么大，全身粉红红的，长大后才会变出黑眼圈！',
    ],
    parentPrompt: '和宝贝一起学大熊猫用拇指和食指捏起一支笔，感受“对握”有多方便！',
    quiz: {
      question: '大熊猫靠什么秘密武器稳稳抓住细细的竹子？',
      options: [
        { label: '前爪上的“第六指”（伪拇指）', emoji: '🐾', isCorrect: true },
        { label: '长长的尾巴卷起来', emoji: '🐒', isCorrect: false },
        { label: '用大耳朵夹住竹子', emoji: '👂', isCorrect: false },
      ],
      explanation: '答对啦！大熊猫手腕上的“伪拇指”就像神奇的夹子，专门用来抓竹子吃！',
    },
  },
  {
    id: 'ency-great-wall',
    themeId: 'china',
    title: '像巨龙一样的万里长城',
    emoji: '🏯',
    sourceRef: '参考《中国大百科全书 · 建筑与历史》',
    summary:
      '万里长城是中国古代劳动人民顺着高高的山脊修筑的伟大防线，绵延两万多公里，被列入世界文化遗产！',
    funFacts: [
      '古代没有电话和微信，守城士兵在烽火台上“白天点狼烟、晚上点明火”，一传十、十传百，把消息快速送往远方。',
      '长城顺着山势起伏，从空中往下看，就像一条守护中华大地的金色巨龙。',
      '古人还会把糯米熬成的米浆掺进石灰里当“超级胶水”，让城砖牢牢粘在一起几百年都不松动！',
    ],
    parentPrompt: '下次搭积木时，试试像古代工匠一样把上下两层积木“错开缝隙”叠放，看看是不是更稳固！',
    quiz: {
      question: '古代没有手机，长城上的士兵白天靠什么向远处传递紧急消息？',
      options: [
        { label: '在烽火台点燃浓浓的狼烟', emoji: '💨', isCorrect: true },
        { label: '放一只大风筝', emoji: '🪁', isCorrect: false },
        { label: '用力敲小鼓', emoji: '🥁', isCorrect: false },
      ],
      explanation: '太棒了！白天看浓烟、晚上看火光，这就是古代超聪明的“烽火传信”！',
    },
  },
  {
    id: 'ency-solar-terms',
    themeId: 'china',
    title: '古人的时间魔法：二十四节气',
    emoji: '🌾',
    sourceRef: '参考《中国大百科全书 · 天文与民俗》',
    summary:
      '两千多年前，中国古人通过仔细观察太阳的位置和季节变化，发明了“二十四节气”，指导大家什么时候播种、什么时候收割！',
    funFacts: [
      '一年有春、夏、秋、冬四个季节，每个季节正好有 6 个节气，加起来一共 24 个。',
      '“立春”代表春天来敲门，“夏至”是一年中白天最长的一天，“冬至”是一年中夜晚最长的一天，北方还要吃热乎乎的饺子！',
      '二十四节气被联合国评为“人类非物质文化遗产”，被世界称作中国的“第五大发明”！',
    ],
    parentPrompt: '点一点下面的「四季节气转盘」，和宝贝一起说说现在正处在哪一个季节吧！',
    interactiveLab: 'solar-terms',
    quiz: {
      question: '一年中，白天时间最长、太阳晒得最久的是哪一个节气？',
      options: [
        { label: '夏至', emoji: '☀️', isCorrect: true },
        { label: '冬至', emoji: '❄️', isCorrect: false },
        { label: '立春', emoji: '🌱', isCorrect: false },
      ],
      explanation: '答对啦！夏至白天最长，冬至夜晚最长，古人观察太阳真仔细！',
    },
  },

  // --- 2. 浩瀚宇宙与太空 ---
  {
    id: 'ency-solar-system',
    themeId: 'space',
    title: '太阳系八大行星大家庭',
    emoji: '🪐',
    sourceRef: '参考《世界百科全书 · 天文学》',
    summary:
      '太阳是一颗会发光发热的巨大恒星，它像一位温暖的大家长，牵着八颗大行星在宇宙里一圈一圈地转！',
    funFacts: [
      '从离太阳最近开始数，顺序是：水星、金星、地球、火星、木星、土星、天王星、海王星。',
      '地球正好住在“不冷不热的宜居带”，有液态水、氧气和蓝天，是我们独一无二的蓝色家园。',
      '木星是八大行星里的“超级大块头”，而土星戴着一顶由无数冰块和岩石组成的闪亮光环！',
    ],
    parentPrompt: '点一点下方「太阳系八大行星探索器」里的每一颗星球，听绒绒介绍它们的秘密吧！',
    interactiveLab: 'solar-system',
    quiz: {
      question: '太阳系里，哪一颗行星戴着最漂亮、最明显的闪亮大光环？',
      options: [
        { label: '土星', emoji: '🪐', isCorrect: true },
        { label: '水星', emoji: '🪨', isCorrect: false },
        { label: '火星', emoji: '🔴', isCorrect: false },
      ],
      explanation: '答对啦！土星的大光环由无数亮晶晶的冰块和碎石组成，像戴了一顶草帽！',
    },
  },
  {
    id: 'ency-moon-phase',
    themeId: 'space',
    title: '月亮为什么会变“大圆饼”和“小弯船”？',
    emoji: '🌙',
    sourceRef: '参考《世界百科全书 · 月球科学》',
    summary:
      '月亮自己其实不会发光，我们看到的温柔月光，其实是太阳照在月亮身上反射过来的光！',
    funFacts: [
      '月亮每天绕着地球慢慢转，大约 29 天半转完一大圈，所以我们从地球看到被太阳照亮的部分每天都不一样。',
      '农历初一几乎看不到月亮（新月），初七初八像半块切开的月饼（上弦月），十五十六变成又大又圆的满月！',
      '月亮表面坑坑洼洼的“环形山”，是远古时期小陨石撞击留下的印记。',
    ],
    parentPrompt: '拖动下面的「月相魔法滑块」，看看农历初一到三十月亮是怎么慢慢变圆又变弯的！',
    interactiveLab: 'moon-phase',
    quiz: {
      question: '夜晚看到的温柔月光，其实是从哪里来的？',
      options: [
        { label: '太阳光照在月亮上反射过来的', emoji: '☀️', isCorrect: true },
        { label: '月亮里面藏着很多手电筒', emoji: '🔦', isCorrect: false },
        { label: '月亮上有巨大的篝火', emoji: '🔥', isCorrect: false },
      ],
      explanation: '真聪明！月亮像一面温柔的大镜子，把太阳光反射到了地球的夜空里！',
    },
  },
  {
    id: 'ency-tiangong',
    themeId: 'space',
    title: '中国空间站「天宫」里的飘浮生活',
    emoji: '🛰️',
    sourceRef: '参考《中国大百科全书 · 航天卷》',
    summary:
      '在距离地面约 400 公里的太空中，运行着中国自主建造的「天宫」空间站，航天员叔叔阿姨就在里面做科学实验！',
    funFacts: [
      '空间站里处于“微重力”状态，没有上下左右之分，航天员可以像超人一样在舱里飘来飘去。',
      '在太空喝水不能用敞口杯子，因为水会飘成一颗颗亮晶晶的小水球，必须用带吸管的特制水袋！',
      '睡觉时航天员要把睡袋固定在舱壁上，不然睡着睡着就会“飘”到天花板上去啦。',
    ],
    parentPrompt: '问问宝贝：如果今天能坐火箭去天宫空间站，你最想带哪一件玩具去太空飘一飘？',
    quiz: {
      question: '在天宫空间站里，航天员为什么要钻进固定在墙上的睡袋里睡觉？',
      options: [
        { label: '因为太空中会飘起来，固定住才睡得稳', emoji: '🧑‍🚀', isCorrect: true },
        { label: '因为空间站里风太大了', emoji: '💨', isCorrect: false },
        { label: '因为害怕床会塌掉', emoji: '🛏️', isCorrect: false },
      ],
      explanation: '答对啦！太空里几乎没有重力，钻进固定好的睡袋就能安稳做好梦啦！',
    },
  },

  // --- 3. 恐龙与自然生态 ---
  {
    id: 'ency-dinosaur',
    themeId: 'nature',
    title: '恐龙时代与神奇的“石头时间胶囊”',
    emoji: '🦖',
    sourceRef: '参考《世界百科全书 · 古生物学》',
    summary:
      '在人类出现以前很久很久，地球上住着各种各样的恐龙，有爱吃树叶的长颈腕龙，也有威风凛凛的霸王龙！',
    funFacts: [
      '并不是所有恐龙都吃肉！像腕龙、三角龙、剑龙都是温顺的“素食主义者”，专门吃树叶和蕨类植物。',
      '科学家怎么知道几千万年前恐龙长什么样？靠的就是埋在岩石里的“恐龙化石”，它们就像大自然保存的时间胶囊！',
      '现代科学家发现，今天在天上飞的小鸟，其实很多都是小型带羽毛恐龙的远房亲戚哦！',
    ],
    parentPrompt: '在公园看到小麻雀或鸽子时，可以观察它们的爪子和走路姿势，想想它们像不像迷你小恐龙！',
    quiz: {
      question: '科学家主要通过什么线索，研究几千万年前的恐龙长什么样？',
      options: [
        { label: '岩石里保存下来的恐龙化石', emoji: '🦴', isCorrect: true },
        { label: '古代恐龙留下的照片', emoji: '📷', isCorrect: false },
        { label: '海底的贝壳', emoji: '🐚', isCorrect: false },
      ],
      explanation: '答对啦！化石记录了远古生物的骨骼和脚印，是大自然的神奇档案！',
    },
  },
  {
    id: 'ency-water-cycle',
    themeId: 'nature',
    title: '一滴水的奇幻大旅行（水循环）',
    emoji: '💧',
    sourceRef: '参考《世界百科全书 · 地球科学》',
    summary:
      '天上的雨、河里的水、杯子里的水，其实都在地球上循环旅行了几十亿年，说不定你喝的水曾经也被小恐龙喝过呢！',
    funFacts: [
      '太阳把江河湖海里的水晒暖，水变成看不见的“水蒸气”悄悄飞上天空，这叫【蒸发】。',
      '水蒸气飞到高空遇冷，抱团变成无数微小的水滴和冰晶，就组成了软绵绵的【白云】。',
      '小水滴越聚越重，云朵托不住啦，就变成雨滴或雪花落回大地，再流回大海开始下一轮旅行！',
    ],
    parentPrompt: '点一点下面的「水的旅行交互实验台」，按顺序启动太阳、云朵、小雨和河流吧！',
    interactiveLab: 'water-cycle',
    quiz: {
      question: '大海里的水被太阳晒热后，变成什么悄悄飞到天上去变成云朵？',
      options: [
        { label: '看不见的水蒸气', emoji: '♨️', isCorrect: true },
        { label: '亮晶晶的小石头', emoji: '🪨', isCorrect: false },
        { label: '绿色的树叶', emoji: '🍃', isCorrect: false },
      ],
      explanation: '太棒了！水受热变成水蒸气升上高空，遇冷就变成白云和小雨落下来啦！',
    },
  },
  {
    id: 'ency-butterfly',
    themeId: 'nature',
    title: '毛毛虫怎么变成美丽的蝴蝶？',
    emoji: '🦋',
    sourceRef: '参考《世界百科全书 · 动物学》',
    summary:
      '蝴蝶的一生要经历四次不可思议的大变身，科学家把这种神奇的成长过程叫做“完全变态”！',
    funFacts: [
      '第 1 步：蝴蝶妈妈把圆圆的小卵产在嫩嫩的树叶背面，这样宝宝一出生就有饭吃。',
      '第 2 步：小卵孵出胖嘟嘟的毛毛虫，它每天大口啃树叶，长得飞快，还会蜕好几次皮。',
      '第 3–4 步：吃饱的毛毛虫挂在树枝上结成一个安静的“蛹”，在里面悄悄重组身体，最后破茧展开五彩翅膀飞向蓝天！',
    ],
    parentPrompt: '点一点下面的「蝴蝶变身生命转盘」，一步步见证毛毛虫变成蝴蝶的奇迹！',
    interactiveLab: 'butterfly-cycle',
    quiz: {
      question: '毛毛虫在变成会飞的蝴蝶之前，要先躲进哪里悄悄“变身”？',
      options: [
        { label: '安静的“蛹”里', emoji: '🥥', isCorrect: true },
        { label: '小鸟的鸟窝里', emoji: '🪺', isCorrect: false },
        { label: '深深的池塘水底', emoji: '🌊', isCorrect: false },
      ],
      explanation: '答对啦！卵 → 毛毛虫 → 蛹 → 蝴蝶，大自然的生命成长太神奇了！',
    },
  },

  // --- 4. 人体与神奇发明 ---
  {
    id: 'ency-inventions',
    themeId: 'science',
    title: '改变世界的中国古代四大发明',
    emoji: '📜',
    sourceRef: '参考《中国大百科全书 · 科技史》',
    summary:
      '中国古人发明了造纸术、印刷术、指南针和火药，这四项伟大的发明传遍全世界，让人类文明跑得更快！',
    funFacts: [
      '【造纸术】：蔡伦改进造纸方法后，大家不用再扛着沉重的竹简读书，轻便的纸张让知识更容易保存。',
      '【印刷术】：毕昇发明活字印刷术，就像用一个个小汉字印章排好版，很快就能印出许多本书！',
      '【指南针】：古代叫“司南”，不管白天黑夜还是大雾天，它都能稳稳指向南北，帮航海家找到方向。',
    ],
    parentPrompt: '找一张家里的白纸和一块小印章，和宝贝体验一下“造纸 + 印刷”是怎么把图案印出来的！',
    quiz: {
      question: '古代航海的船队在大海上看不清方向时，靠哪一项中国发明辨认南北？',
      options: [
        { label: '指南针（司南）', emoji: '🧭', isCorrect: true },
        { label: '造纸术', emoji: '📜', isCorrect: false },
        { label: '活字印刷术', emoji: '🖨️', isCorrect: false },
      ],
      explanation: '答对啦！指南针利用地球的磁场稳稳指引方向，让人类敢于探索辽阔大海！',
    },
  },
  {
    id: 'ency-magnet',
    themeId: 'science',
    title: '磁铁为什么会“啪”地吸在一起又推开？',
    emoji: '🧲',
    sourceRef: '参考《世界百科全书 · 物理学》',
    summary:
      '每一块磁铁都有两个性格截然不同的小脑袋：红色的是北极（N），蓝色的是南极（S），它们之间藏着看不见的魔力！',
    funFacts: [
      '磁铁有个好玩的口诀叫“同极相斥、异极相吸”：N 碰到 S 会紧紧抱在一起，N 碰到 N 却会调皮地互相推开！',
      '磁铁最喜欢铁、钴、镍等金属，但对塑料、木头和纸张完全不感兴趣。',
      '我们住的地球本身就是一块超级大磁铁，所以指南针的小磁针才会被地球吸引着指向南北！',
    ],
    parentPrompt: '快玩一玩下面的「小小磁铁实验室」，点击翻转磁铁，亲眼看看“相吸”和“相斥”！',
    interactiveLab: 'magnet-lab',
    quiz: {
      question: '把两块磁铁的红色 N 极和红色 N 极面对面靠近时，会发生什么？',
      options: [
        { label: '它们会互相推开（同极相斥）', emoji: '↔️', isCorrect: true },
        { label: '它们会紧紧吸在一起', emoji: '🧲', isCorrect: false },
        { label: '磁铁会立刻融化', emoji: '💧', isCorrect: false },
      ],
      explanation: '观察得太仔细了！记住口诀：同极相斥、异极相吸！',
    },
  },
  {
    id: 'ency-heart',
    themeId: 'science',
    title: '胸口里永不停歇的小马达：心脏',
    emoji: '🫀',
    sourceRef: '参考《世界百科全书 · 人体百科》',
    summary:
      '把手轻轻放在左胸口，感受到“咚咚、咚咚”的节奏了吗？那就是你拳头大小的心脏正在努力工作！',
    funFacts: [
      '心脏就像一台超级勤劳的小水泵，哪怕你在睡大觉，它也一刻不停，每天大约跳动 10 万次！',
      '每跳动一次，心脏就把富含氧气和营养的新鲜血液，沿着密密麻麻的血管送到头顶和脚尖。',
      '当你跑步、跳绳时，肌肉需要更多能量，心脏就会加快速度“咚咚咚”地为你加油！',
    ],
    parentPrompt: '和宝贝一起原地开合跳 10 下，再把手放回左胸口，对比一下心跳是不是变快、变有力了！',
    quiz: {
      question: '我们刚跑完步时，为什么会感觉胸口的心脏跳得更快了？',
      options: [
        { label: '心脏在加快把氧气和能量送给肌肉', emoji: '🏃', isCorrect: true },
        { label: '心脏吓了一跳', emoji: '😲', isCorrect: false },
        { label: '因为肚子饿了', emoji: '🍚', isCorrect: false },
      ],
      explanation: '答对啦！运动时身体需要更多氧气，心脏小马达就会加速运转来帮忙！',
    },
  },
];
