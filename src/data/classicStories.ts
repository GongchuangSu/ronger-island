import type { StoryBook, StoryQuiz } from '../types';
import type { Speaker } from './storyVoices';

interface Classic {
  key: string;
  title: string;
  group: '童话' | '寓言' | '民间';
  age: 5 | 6 | 7;
  subtitle: string;
  chars: string;
  // Each scene has at most one quoted turn and names its speaker.
  pages: [string, Speaker?][];
  question: string;
  options: StoryQuiz['options'];
  reply: string;
  prompt: string;
}

const classics: Classic[] = [
  {
    key: 'pigs', title: '三只小猪', group: '童话', age: 5,
    subtitle: '三只小家', chars: '三草木风',
    pages: [
      ['三只小猪各自盖房子，一间用稻草，一间用木头，最小的猪说：“我用砖，一块一块慢慢砌！”', '小猪'],
      ['大灰狼来到草房门口，深深吸了一口气：“呼，我要把房子吹跑啦！”稻草飞上了天，小猪跑进木房子。', '大灰狼'],
      ['大风又吹得木头咯吱响，两只小猪拔腿就跑，砖房的门开了：“快进来！”', '小猪'],
      ['狼吹呀吹，砖房纹丝不动，他只好走了。三只小猪围着热汤商量，明天一起再砌两间砖房。'],
    ],
    question: '什么房子挡住了大风？',
    options: [
      { emoji: '🧱', label: '砖房', isCorrect: true },
      { emoji: '🌾', label: '草房', isCorrect: false },
      { emoji: '🪵', label: '木房', isCorrect: false },
    ],
    reply: '砖房一动也没动，伙伴们都安全啦！',
    prompt: '如果一起盖房子，你想帮什么忙？',
  },
  {
    key: 'swan', title: '丑小鸭', group: '童话', age: 6,
    subtitle: '湖里的倒影', chars: '水雪春白',
    pages: [
      ['最大的蛋壳裂开了，灰扑扑的小家伙探出头：“咦，大家都是黄的，只有我不一样。”', '灰宝宝'],
      ['有人叫他丑小鸭，他难过地游到芦苇边。翠鸟飞来说：“你能教我在水上画圆圈吗？”', '翠鸟'],
      ['他们玩到树叶落光，雪花又落满池塘。小家伙缩进芦苇丛，梦里还有一圈一圈的水波。'],
      ['春天来了，他低头看水，倒影里竟是一只白天鹅！他朝老朋友拍了拍翅膀：“快来，我们再画一个大圆圈！”', '灰宝宝'],
    ],
    question: '春天，他在水里看见了谁的倒影？',
    options: [
      { emoji: '🐤', label: '黄鸭', isCorrect: false },
      { emoji: '🦢', label: '白天鹅', isCorrect: true },
      { emoji: '🐟', label: '小鱼', isCorrect: false },
    ],
    reply: '对呀，小天鹅长大了！',
    prompt: '如果有人笑你的小伙伴，你想对他说什么？',
  },
  {
    key: 'seed', title: '拇指姑娘', group: '童话', age: 6,
    subtitle: '花瓣里的旅行家', chars: '花叶鱼春',
    pages: [
      ['一朵花慢慢张开，花心里坐着一个拇指大的姑娘：“一片花瓣，正好给我当裙子！”', '拇指姑娘'],
      ['一天，癞蛤蟆把她带到河中央的睡莲叶上。小鱼咬断叶柄，叶子变成小船，载着她漂向岸边。'],
      ['冬天，她在田鼠的地洞里发现一只冻僵的燕子，忙给它盖上叶子：“暖和一点了吗？”', '拇指姑娘'],
      ['春风钻进洞口，燕子伸展翅膀：“坐到我背上来吧！”拇指姑娘又看到了花，一朵，两朵，一整片花海！', '燕子'],
    ],
    question: '谁帮姑娘把叶子变成了小船？',
    options: [
      { emoji: '🐭', label: '田鼠', isCorrect: false },
      { emoji: '🐦', label: '燕子', isCorrect: false },
      { emoji: '🐟', label: '小鱼', isCorrect: true },
    ],
    reply: '小鱼咬断叶柄，叶子就能漂走啦！',
    prompt: '姑娘和燕子是怎样互相帮忙的？',
  },
  {
    key: 'gold', title: '金斧头', group: '寓言', age: 7,
    subtitle: '河边的三次回答', chars: '金木手水',
    pages: [
      ['扑通，樵夫的旧铁斧掉进河里，他在岸上直叹气：“没有斧头，明天怎么砍柴呢？”', '樵夫'],
      ['水面冒出一串泡泡，河神举起一把金斧头：“这把是你的吗？”樵夫摇了摇头。', '河神'],
      ['河神又捧出一把银斧头，樵夫还是摇头：“我的斧头有根旧木柄，柄上还有个小缺口。”', '樵夫'],
      ['第三次，河神拿出一把旧铁斧。樵夫一眼认出了缺口，双手接过斧头，河神笑着夸他诚实。'],
    ],
    question: '樵夫靠什么认出了自己的斧头？',
    options: [
      { emoji: '🪵', label: '木柄上的缺口', isCorrect: true },
      { emoji: '✨', label: '金色的光', isCorrect: false },
      { emoji: '💧', label: '斧头上的水', isCorrect: false },
    ],
    reply: '你发现了木柄上的小记号！',
    prompt: '为什么樵夫不拿闪亮的金斧头？',
  },
  {
    key: 'red', title: '小红帽', group: '童话', age: 5,
    subtitle: '林中的脚印', chars: '红林花耳',
    pages: [
      ['小红帽提着一篮糕点出门了：“外婆，我给你送点心来啦！”', '小红帽'],
      ['林子里的狼指着路边的小花：“看，那边的花多美呀！”小红帽停下来采花，狼却抄近路跑到外婆家。', '大灰狼'],
      ['外婆躲进了柜子，狼戴上睡帽钻进被窝。小红帽推门一看：“外婆的耳朵怎么这么大？”她赶紧退到门外喊人。', '小红帽'],
      ['附近的护林员闻声赶来，狼吓得一溜烟跑了。外婆把小红帽搂在怀里，两个人分了一块甜甜的糕。'],
    ],
    question: '小红帽发现不对劲，做了什么？',
    options: [
      { emoji: '🌷', label: '继续采花', isCorrect: false },
      { emoji: '📣', label: '退到门外求助', isCorrect: true },
      { emoji: '💤', label: '躺下睡觉', isCorrect: false },
    ],
    reply: '她先离开危险的地方，再喊大人帮忙！',
    prompt: '小红帽发现了哪些奇怪的地方？',
  },
  {
    key: 'shoe', title: '灰姑娘', group: '童话', age: 6,
    subtitle: '留在台阶上的鞋', chars: '南瓜马水',
    pages: [
      ['舞会的音乐飘进窗子，灰姑娘放下扫帚：“我也想去跳一支舞。”', '灰姑娘'],
      ['仙女轻轻一点，南瓜变成马车，脚上多了一双水晶鞋。仙女叮嘱她，午夜一到，魔法就会消失。'],
      ['钟声敲响，灰姑娘跑下台阶，一只水晶鞋从脚上滑落。她刚回到家，马车就变回了圆滚滚的南瓜。'],
      ['王子带着鞋挨家寻找舞伴，灰姑娘伸出脚，刚刚好！她还从口袋里拿出了另一只鞋。'],
    ],
    question: '什么变成了马车？',
    options: [
      { emoji: '🍎', label: '苹果', isCorrect: false },
      { emoji: '🥕', label: '胡萝卜', isCorrect: false },
      { emoji: '🎃', label: '南瓜', isCorrect: true },
    ],
    reply: '圆圆的南瓜变成了马车！',
    prompt: '你会怎样帮王子找到舞伴？',
  },
  {
    key: 'pea', title: '豌豆公主', group: '童话', age: 6,
    subtitle: '高高的床', chars: '雨豆高天',
    pages: [
      ['雨点咚咚敲着城门，一位浑身湿透的姑娘也在敲门：“我是迷路的公主，可以借宿一晚吗？”', '公主'],
      ['王后想试一试这位客人，把一粒小豌豆放在床板上，又让人铺了好多层厚厚的床垫。'],
      ['公主爬上高高的床，一会儿翻向左，一会儿翻向右：“奇怪，背后怎么有个小硬疙瘩？”', '公主'],
      ['天亮了，王后掀开一层又一层床垫。公主捏起那粒豌豆笑了，原来，昨晚跟她捉迷藏的是这个小家伙！'],
    ],
    question: '什么让公主睡不着？',
    options: [
      { emoji: '🫛', label: '豌豆', isCorrect: true },
      { emoji: '🪶', label: '羽毛', isCorrect: false },
      { emoji: '🍂', label: '树叶', isCorrect: false },
    ],
    reply: '那粒豌豆就藏在最底下！',
    prompt: '现实中，睡得好不好能说明谁是公主吗？',
  },
  {
    key: 'king', title: '皇帝的新装', group: '童话', age: 7,
    subtitle: '谁先说出了真话', chars: '看说笑红',
    pages: [
      ['皇帝每天都要换好多套衣服，一照镜子就问：“还有更新奇的衣服吗？”', '皇帝'],
      ['两个骗子对着空织机忙个不停，说只有聪明人才看得见这块布。大臣们什么也没看见，却一个劲儿地夸好看。'],
      ['皇帝也怕别人说他笨，只穿着条纹睡衣就上街展示新装。街边挤满了人，谁也不敢笑。'],
      ['一个孩子指着皇帝说：“他穿的明明是睡衣呀！”大家终于说出心里话，皇帝低头一看，脸比披风还红。', '孩子'],
    ],
    question: '大家为什么一开始都夸新衣？',
    options: [
      { emoji: '🎨', label: '喜欢花纹', isCorrect: false },
      { emoji: '🙊', label: '怕被说笨', isCorrect: true },
      { emoji: '🧵', label: '布很柔软', isCorrect: false },
    ],
    reply: '他们怕说真话会被人笑话。',
    prompt: '如果别人都说看见了，你会怎么回答？',
  },
  {
    key: 'frog', title: '青蛙王子', group: '童话', age: 6,
    subtitle: '井边的约定', chars: '金水友手',
    pages: [
      ['咕咚一声，公主的金球掉进了深井：“谁能帮我捞回来呀？”', '公主'],
      ['井里探出一双圆眼睛：“你愿意和我做朋友，一起吃饭吗？”公主点点头，青蛙就把金球顶出了水面。', '青蛙'],
      ['公主捧着球跑回家，把约定忘了。晚饭时门外响起呱呱声，她红着脸搬来小凳子，请青蛙坐在身边。'],
      ['他们边吃边聊，又到花园里玩球。金光一闪，魔法解开了，青蛙变成王子，手里还托着那颗球。'],
    ],
    question: '公主在井边答应了什么？',
    options: [
      { emoji: '🏰', label: '送出城堡', isCorrect: false },
      { emoji: '🏀', label: '再买个球', isCorrect: false },
      { emoji: '🍽️', label: '和青蛙一起吃饭', isCorrect: true },
    ],
    reply: '你记住了井边的约定！',
    prompt: '忘了约好的事情，可以怎么补救？',
  },
  {
    key: 'boots', title: '穿靴子的猫', group: '童话', age: 7,
    subtitle: '一双靴子的妙用', chars: '山林果草',
    pages: [
      ['磨坊青年分到一只猫，猫却伸出爪子：“给我一双靴子吧，我要去办件大事！”', '靴子猫'],
      ['猫穿过山林，挑了一篮熟透的果子，送给国王，说是主人送来的礼物。国王很想见见这位好客的青年。'],
      ['山顶城堡里住着一个爱卖弄的巨人，见猫来了就拍着胸脯说：“我什么都能变！”猫偏说他变不成小老鼠。', '巨人'],
      ['嗖，巨人变成小老鼠，一见是猫，吓得钻进草丛跑远了。猫站在门口，摘下帽子，迎接主人和国王。'],
    ],
    question: '猫请巨人变成什么？',
    options: [
      { emoji: '🐭', label: '老鼠', isCorrect: true },
      { emoji: '🦁', label: '狮子', isCorrect: false },
      { emoji: '🐘', label: '大象', isCorrect: false },
    ],
    reply: '小老鼠最怕遇见猫啦！',
    prompt: '猫为什么挑了这么小的动物？',
  },
  {
    key: 'lion', title: '狮子和老鼠', group: '寓言', age: 5,
    subtitle: '大爪子和小牙齿', chars: '大小牙手',
    pages: [
      ['一只老鼠踩上狮子的大爪子，把狮子惊醒了：“请放了我吧，说不定哪天我也能帮你！”', '老鼠'],
      ['狮子笑得胡子直抖：“你这么小，能帮我什么忙呢？”不过，他还是松开了爪子。', '狮子'],
      ['没过几天，狮子被绳网困住了。老鼠听见吼声赶来，咔嚓，咔嚓，用小尖牙咬断了一根又一根绳子。'],
      ['狮子钻出大洞，轻轻伸出爪子。老鼠又踩了上去，这一回，他们握了握手。'],
    ],
    question: '老鼠用什么救出狮子？',
    options: [
      { emoji: '🪶', label: '羽毛', isCorrect: false },
      { emoji: '🦷', label: '牙齿', isCorrect: true },
      { emoji: '🍃', label: '叶子', isCorrect: false },
    ],
    reply: '尖尖的小牙齿也能帮上大忙！',
    prompt: '你的小手能帮家人做什么？',
  },
  {
    key: 'crow', title: '乌鸦喝水', group: '寓言', age: 5,
    subtitle: '瓶子里的变化', chars: '水石上高',
    pages: [
      ['太阳火辣辣的，一只乌鸦飞过干裂的田地：“好渴呀，哪儿有水呢？”', '乌鸦'],
      ['草丛里有个瓶子，瓶底还剩一点水。乌鸦伸长脖子，嘴尖离水面还差那么一点点。'],
      ['脚边有一堆小石子，乌鸦叼起一颗丢进瓶子，咚！水面往上挪了一点。'],
      ['乌鸦一颗一颗往里放石子，水面越升越高：“够得着啦！”它低下头，美美地喝了起来。', '乌鸦'],
    ],
    question: '石子放进去，水面怎么变了？',
    options: [
      { emoji: '⬆️', label: '升高了', isCorrect: true },
      { emoji: '⬇️', label: '降低了', isCorrect: false },
      { emoji: '➖', label: '没变化', isCorrect: false },
    ],
    reply: '石子占了地方，水面就升高了！',
    prompt: '如果有一根吸管，乌鸦还可以怎么喝水？',
  },
  {
    key: 'fox', title: '狐狸和葡萄', group: '寓言', age: 6,
    subtitle: '跳一跳，够得着吗', chars: '上下叶风',
    pages: [
      ['一串串紫葡萄垂在架子上，狐狸舔舔嘴：“摘一颗尝尝吧！”', '狐狸'],
      ['狐狸踮起脚，伸长爪子，连叶尖都没碰到。它退后三步，猛地往上一跳，又差一点！'],
      ['狐狸跳得气喘吁吁，坐在架子下，看着葡萄在风里晃来晃去。'],
      ['它抬起鼻子往家走：“哼，这葡萄一定酸得很！”可它一颗也没尝过，怎么知道酸不酸呢？', '狐狸'],
    ],
    question: '狐狸真的尝到葡萄了吗？',
    options: [
      { emoji: '🍇', label: '尝了一串', isCorrect: false },
      { emoji: '🍽️', label: '尝了一颗', isCorrect: false },
      { emoji: '🙅', label: '一颗也没尝到', isCorrect: true },
    ],
    reply: '对啦，它只是猜葡萄很酸。',
    prompt: '没摘到葡萄，狐狸心里可能是什么滋味？',
  },
  {
    key: 'wind', title: '北风和太阳', group: '寓言', age: 6,
    subtitle: '披风松开了', chars: '北风人光',
    pages: [
      ['北风和太阳看见路上有个披着斗篷的人，北风提议：“看谁能让他脱下斗篷！”', '北风'],
      ['北风鼓起腮帮子，吹得树枝东倒西歪。行人冷得直打哆嗦，两只手把斗篷抓得更紧了。'],
      ['太阳说：“让我试试看。”暖洋洋的光洒在路上，行人松开了手，慢慢解开扣子。', '太阳'],
      ['走到树下，行人热得直冒汗，干脆脱下斗篷搭在胳膊上。北风也悄悄收起了鼓鼓的腮帮子。'],
    ],
    question: '北风越吹，行人怎么做？',
    options: [
      { emoji: '🧥', label: '裹得更紧', isCorrect: true },
      { emoji: '🌂', label: '撑开雨伞', isCorrect: false },
      { emoji: '🌳', label: '爬上树', isCorrect: false },
    ],
    reply: '北风越吹越冷，行人只好裹紧斗篷。',
    prompt: '为什么太阳轻轻一晒就办到了？',
  },
  {
    key: 'ant', title: '蚂蚁和鸽子', group: '寓言', age: 5,
    subtitle: '漂来的小船', chars: '水叶绿飞',
    pages: [
      ['一阵风把小蚂蚁卷进了溪水里，它挥动细细的腿：“救命呀！”', '蚂蚁'],
      ['白鸽听见了，从树上衔下一片绿叶：“快爬上来！”叶子轻轻落在蚂蚁身旁。', '鸽子'],
      ['小蚂蚁爬上叶子，顺着水漂到了岸边。刚抖干身上的水，它就看见有人举着网，悄悄走向白鸽。'],
      ['小蚂蚁赶紧爬上那人的脚背，狠狠叮了一口。那人哎哟一叫，白鸽扑扇翅膀飞上了天。'],
    ],
    question: '蚂蚁坐着什么漂到岸边？',
    options: [
      { emoji: '🥄', label: '勺子', isCorrect: false },
      { emoji: '🍃', label: '树叶', isCorrect: true },
      { emoji: '🪨', label: '石头', isCorrect: false },
    ],
    reply: '白鸽送来的树叶就像一只小船！',
    prompt: '你还见过什么东西能浮在水面上？',
  },
  {
    key: 'crane', title: '狐狸和仙鹤', group: '寓言', age: 6,
    subtitle: '两种餐具', chars: '长口头小',
    pages: [
      ['狐狸在小路上遇到仙鹤，热情地招手：“请来我家喝汤吧！”', '狐狸'],
      ['汤盛在浅浅的盘子里，狐狸伸出舌头舔得干干净净。仙鹤的长嘴在盘底点来点去，一口也没喝到。'],
      ['第二天，仙鹤把汤装进细长的瓶子：“请喝吧！”这次轮到狐狸干着急，鼻尖怎么也伸不进去。', '仙鹤'],
      ['狐狸摸摸饿扁的肚子，终于明白了。他们又煮了一锅汤，摆好一个浅盘和一个长瓶，这回谁也没饿着。'],
    ],
    question: '仙鹤用哪样餐具更方便？',
    options: [
      { emoji: '🍽️', label: '浅盘', isCorrect: false },
      { emoji: '🥢', label: '筷子', isCorrect: false },
      { emoji: '🏺', label: '长瓶', isCorrect: true },
    ],
    reply: '长嘴能伸进细长的瓶口。',
    prompt: '请别人吃饭前，可以先问问什么？',
  },
  {
    key: 'horse', title: '小马过河', group: '民间', age: 6,
    subtitle: '河水到底有多深', chars: '马水牛草',
    pages: [
      ['小马背上半袋麦子，高兴地向妈妈挥挥尾巴：“我去磨坊，等我回来！”', '小马'],
      ['一条河挡住了去路，老牛正在岸边吃草：“水很浅，才到我的小腿。”', '老牛'],
      ['小马刚要抬脚，树上的松鼠急忙喊：“别过去，水深得很！”小马看看高大的牛，又看看小小的松鼠，跑回家问妈妈。', '松鼠'],
      ['妈妈陪小马找到平缓的浅滩，小马慢慢走过河。水没有老牛说的那么浅，也没有松鼠说的那么深。'],
    ],
    question: '为什么牛和松鼠说的不一样？',
    options: [
      { emoji: '📏', label: '个头不同', isCorrect: true },
      { emoji: '🌛', label: '天黑了', isCorrect: false },
      { emoji: '🌧️', label: '下雨了', isCorrect: false },
    ],
    reply: '同一条河，对不同个头的动物深浅不同。',
    prompt: '遇到不熟悉的水域，你会找谁帮忙？',
  },
  {
    key: 'well', title: '坐井观天', group: '寓言', age: 5,
    subtitle: '井口有多大', chars: '天鸟山云',
    pages: [
      ['青蛙天天坐在井底，抬头看着圆圆的天：“天呀，只有井口这么大。”', '青蛙'],
      ['小鸟落在井沿上，刚刚飞过山和海：“天大得很，我飞了好久都没飞到边呢！”', '小鸟'],
      ['青蛙半信半疑，它踩着长满青苔的石头，一层一层往上跳。每跳高一点，蓝天就宽一点。'],
      ['终于跳出井口了！远处有山，有云，还有一群飞过的小鸟，青蛙张大嘴巴，半天没合上。'],
    ],
    question: '什么挡住了青蛙的视线？',
    options: [
      { emoji: '☁️', label: '白云', isCorrect: false },
      { emoji: '🧱', label: '井壁', isCorrect: true },
      { emoji: '🐦', label: '小鸟', isCorrect: false },
    ],
    reply: '井壁挡住了四周，青蛙只能看到井口那片天。',
    prompt: '把纸卷成筒看窗外，再拿开，会有什么变化？',
  },
  {
    key: 'fish', title: '小蝌蚪找妈妈', group: '民间', age: 5,
    subtitle: '池塘里的线索', chars: '鱼长绿白',
    pages: [
      ['池塘里游来一群长尾巴的小蝌蚪：“别的小朋友都有妈妈，我们的妈妈在哪里？”', '小蝌蚪'],
      ['红鲤鱼摆摆尾巴：“你们的妈妈有四条腿，还有一张大嘴巴。”', '鲤鱼'],
      ['小蝌蚪长出了后腿，看见乌龟有四条腿，忙追过去。乌龟笑了：“你们的妈妈穿着绿衣裳，露着白肚皮。”', '乌龟'],
      ['荷叶上蹲着一只绿青蛙，小蝌蚪终于找到了妈妈！过些日子，它们的尾巴也不见了，一只只跳上了荷叶。'],
    ],
    question: '小蝌蚪长大变成了谁？',
    options: [
      { emoji: '🐢', label: '乌龟', isCorrect: false },
      { emoji: '🐟', label: '鲤鱼', isCorrect: false },
      { emoji: '🐸', label: '青蛙', isCorrect: true },
    ],
    reply: '尾巴慢慢不见了，小青蛙会跳啦！',
    prompt: '你能把妈妈的样子说给小蝌蚪听吗？',
  },
  {
    key: 'moon', title: '猴子捞月', group: '民间', age: 5,
    subtitle: '水里的月亮', chars: '月水天上',
    pages: [
      ['一只小猴趴在井边，忽然叫起来：“不好啦，月亮掉进井里啦！”', '小猴'],
      ['猴子们围着井口看，水里果然有个圆月亮。老猴子伸出长胳膊：“大家拉紧，咱们把它捞上来！”', '老猴'],
      ['一只猴子抱住树枝，一只拉住另一只的手。最下面的小猴刚碰到水，月亮就碎成了好多小亮片。'],
      ['老猴子仰头一看，月亮好好地挂在天上呢！等水面静下来，井里的月亮也跟着圆了。'],
    ],
    question: '井里的月亮是什么？',
    options: [
      { emoji: '🌙', label: '月亮的倒影', isCorrect: true },
      { emoji: '🥞', label: '一张饼', isCorrect: false },
      { emoji: '⚽', label: '一只球', isCorrect: false },
    ],
    reply: '水面像镜子，映出了天上的月亮！',
    prompt: '为什么手碰到水，月亮就碎了？',
  },
  {
    key: 'boat', title: '刻舟求剑', group: '寓言', age: 7,
    subtitle: '移动的记号', chars: '木水走鱼',
    pages: [
      ['木船离开柳树旁的渡口，一位乘客的剑滑进水里：“哎呀，我的剑！”', '乘客'],
      ['他在船边刻了一道印子：“记住这个地方，靠岸就能找到剑了。”', '乘客'],
      ['小船顺水而行，柳树越变越小。船夫指着远处问：“船走了，水底的剑也跟着走吗？”', '船夫'],
      ['到了对岸，乘客朝记号下面一看，只有几尾小鱼在吐泡泡。他再回头，柳树已经远在河的另一边了。'],
    ],
    question: '跟着船一起走的是什么？',
    options: [
      { emoji: '🗡️', label: '水底的剑', isCorrect: false },
      { emoji: '🪵', label: '船上的记号', isCorrect: true },
      { emoji: '🌳', label: '岸上的柳树', isCorrect: false },
    ],
    reply: '记号跟船走了，剑还留在原处。',
    prompt: '用岸边的什么东西做记号更合适？',
  },
  {
    key: 'carrot', title: '拔萝卜', group: '民间', age: 5,
    subtitle: '最小的帮手', chars: '大小白笑',
    pages: [
      ['老爷爷在菜园里种了一棵萝卜，萝卜越长越大：“嘿哟，嘿哟，怎么拔不动？”', '老爷爷'],
      ['老奶奶来帮忙，拉住老爷爷的腰。两个人一起往后仰，大白萝卜只动了一点点。'],
      ['小孙女拉住老奶奶，小狗和小猫也来排队。大家喊着号子，萝卜露出了半个白肚皮。'],
      ['小老鼠跑来喊：“还有我呢！”大家一起用力，噗的一声，大萝卜出来了，大家滚成了笑嘻嘻的一团。', '小老鼠'],
    ],
    question: '最后赶来帮忙的是谁？',
    options: [
      { emoji: '🐶', label: '小狗', isCorrect: false },
      { emoji: '🐱', label: '小猫', isCorrect: false },
      { emoji: '🐭', label: '小老鼠', isCorrect: true },
    ],
    reply: '最小的帮手也出了一份力！',
    prompt: '你能按顺序把拔萝卜的队伍排出来吗？',
  },
  {
    key: 'brush', title: '神笔马良', group: '民间', age: 7,
    subtitle: '画笔能帮谁', chars: '笔画鸟田',
    pages: [
      ['马良没有画笔，捡起树枝在沙地上画鸟：“要是有一支笔，该多好呀！”', '马良'],
      ['夜里，一个白胡子老人递来一支金灿灿的笔：“用它去帮需要帮助的人吧。”醒来时，笔还握在马良手里。', '老人'],
      ['马良在墙上画了一只小鸟，刚点上眼睛，小鸟就抖抖羽毛，扑棱棱飞走了！'],
      ['村里的稻田干得裂开了，马良跑到河边，画了一架大水车。吱呀，吱呀，清水顺着竹管流进了田里。'],
    ],
    question: '马良画了什么给稻田送水？',
    options: [
      { emoji: '🛞', label: '水车', isCorrect: true },
      { emoji: '🐦', label: '小鸟', isCorrect: false },
      { emoji: '🪁', label: '风筝', isCorrect: false },
    ],
    reply: '水车转起来，稻田喝饱了水。',
    prompt: '如果神笔借你一天，你会画什么送给谁？',
  },
  {
    key: 'elephant', title: '曹冲称象', group: '民间', age: 7,
    subtitle: '一条船和一堆石头', chars: '水石上下',
    pages: [
      ['河边来了一头大象，最大的秤也称不了它。小曹冲指指河面：“我有办法，请把大象领到船上去！”', '曹冲'],
      ['大象上了船，船身往下沉。曹冲让人在船边贴着水面的位置画了一条线。'],
      ['大象上了岸，船又浮起来了。大家一块一块往船上搬石头，曹冲盯着那条线：“水面到线啦，停！”', '曹冲'],
      ['这时石头和大象一样重，大家分批称出石头的重量，再把数字加起来，就知道大象有多重了。'],
    ],
    question: '什么时候该停止搬石头？',
    options: [
      { emoji: '🐘', label: '大象上岸时', isCorrect: false },
      { emoji: '🌊', label: '水面到线时', isCorrect: true },
      { emoji: '🌅', label: '太阳落山时', isCorrect: false },
    ],
    reply: '同一条船沉到同一条线，就能用石头替大象啦！',
    prompt: '如果石头搬得太多，线会在水面上还是水面下？',
  },
  {
    key: 'pot', title: '司马光砸缸', group: '民间', age: 7,
    subtitle: '院子里的急事', chars: '水人石头',
    pages: [
      ['院子里有口装满水的大缸，孩子们在一旁玩耍，司马光提醒伙伴：“缸边滑，离远一点！”', '司马光'],
      ['扑通，一个孩子失足掉进了缸里。大家急得团团转，有人立刻大声喊大人来帮忙。'],
      ['缸太高了，司马光够不到伙伴，忽然想到让水流出来。他搬起石头，朝大缸下方砸去。'],
      ['哗啦，缸破了，水流了出来，赶来的大人把孩子扶到安全的地方。遇到落水危险，要赶快呼救，别自己下水。'],
    ],
    question: '司马光砸开缸，什么流出来了？',
    options: [
      { emoji: '🥛', label: '牛奶', isCorrect: false },
      { emoji: '🪨', label: '石头', isCorrect: false },
      { emoji: '💧', label: '水', isCorrect: true },
    ],
    reply: '水流出来，缸里的水位就低了。',
    prompt: '看到有人落水，你能大声喊出哪句话？',
  },
  {
    key: 'pear', title: '孔融让梨', group: '民间', age: 5,
    subtitle: '篮子里的心意', chars: '大小手果',
    pages: [
      ['桌上放着一篮刚摘下的梨，金黄的果皮上挂着水珠。小孔融凑近闻了闻：“真香呀！”', '孔融'],
      ['家人让他先挑，孔融比了比，拿起一个小梨。哥哥好奇地问：“你怎么不拿大的呢？”', '哥哥'],
      ['孔融把大梨递到哥哥手里：“我的手小，这个小的刚好拿得住，大的给你！”', '孔融'],
      ['哥哥把大梨切成几瓣，请全家一起尝。咔嚓，咔嚓，小梨清甜，大梨也很甜。'],
    ],
    question: '孔融先给自己挑了哪个梨？',
    options: [
      { emoji: '🍐', label: '小梨', isCorrect: true },
      { emoji: '🍎', label: '最大的梨', isCorrect: false },
      { emoji: '🧺', label: '整篮梨', isCorrect: false },
    ],
    reply: '他挑了一个小梨，把大梨递给哥哥。',
    prompt: '一家人想分一个梨，还有什么好办法？',
  },
  {
    key: 'music', title: '不来梅的音乐家', group: '童话', age: 6,
    subtitle: '夜里的四重奏', chars: '乐四山火',
    pages: [
      ['老驴走在去不来梅的路上，看见一只累得直喘气的狗：“和我一起去当音乐家吧！”', '老驴'],
      ['路边的猫也跟了上来，篱笆上的公鸡扇动翅膀：“带上我，我最会唱高音！”', '公鸡'],
      ['山林里有间亮灯的小屋，里面坐着一伙强盗。狗爬上驴背，猫站上狗背，公鸡站在最高处，四个伙伴对着窗户一齐开唱！'],
      ['强盗以为来了大怪物，吓得跑光了。夜深了，四个音乐家依偎在炉火旁，呼噜声又合成了一支曲子。'],
    ],
    question: '谁站得最高？',
    options: [
      { emoji: '🐶', label: '狗', isCorrect: false },
      { emoji: '🐓', label: '公鸡', isCorrect: true },
      { emoji: '🐈', label: '猫', isCorrect: false },
    ],
    reply: '公鸡站在猫背上，唱起了高音！',
    prompt: '你能学一学这四位音乐家的声音吗？',
  },
  {
    key: 'porridge', title: '甜粥锅', group: '童话', age: 5,
    subtitle: '会听口令的锅', chars: '米红口家',
    pages: [
      ['小女孩在林边遇见一位老奶奶，老奶奶送她一口小红锅：“它会听口令，记得让它停下来呀！”', '女孩'],
      ['回到家，女孩试着说：“小锅小锅，煮粥吧！”小米在锅里翻起了跟头，妈妈吃到了香喷喷的甜粥。', '老奶奶'],
      ['一天，妈妈独自在家煮粥，却忘了停下来的口令。粥漫过锅沿，爬上桌子，又顺着桌腿滑到了地上。'],
      ['女孩赶回家喊：“小锅小锅，停下吧！”小锅立刻安静下来，邻居们端着碗来，大家一起分享锅里的甜粥。', '老奶奶'],
    ],
    question: '小锅为什么一直煮粥？',
    options: [
      { emoji: '🪵', label: '柴火太多', isCorrect: false },
      { emoji: '🥣', label: '碗太小', isCorrect: false },
      { emoji: '💬', label: '妈妈忘了口令', isCorrect: true },
    ],
    reply: '说出停下来的口令，小锅就安静啦！',
    prompt: '你能记住小锅的两句口令吗？',
  },
];

export const classicGuides = new Map(classics.map(c =>
  ['story-' + c.key, [c.age, c.group, c.prompt] as const] as const));

export const CLASSIC_STORIES: StoryBook[] = classics.map(c => {
  const id = 'story-' + c.key;
  const image = (page: number) => '/images/' + id + '-' + page + '.jpg';
  return {
    id, title: c.title, subtitle: c.subtitle, targetChars: [...c.chars],
    coverImage: image(1),
    pages: c.pages.map(([text, speaker], i) => ({
      id: 'p' + (i + 1), text, speaker, illustration: image(i + 1),
      nextPageId: i + 1 < c.pages.length ? 'p' + (i + 2) : undefined,
    })),
    quiz: [{question: c.question, options: c.options, encouragement: c.reply}],
  };
});
