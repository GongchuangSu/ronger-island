import type { EnglishCategory, EnglishWord, PhonicsItem } from '../types';

export const PHONICS_LIST: PhonicsItem[] = [
  { letter: 'A', phonetic: '/æ/', soundCue: 'a, a, apple', word: 'Apple', wordZh: '苹果', emoji: '🍎', chant: 'A is for Apple, red and sweet!' },
  { letter: 'B', phonetic: '/b/', soundCue: 'b, b, bear', word: 'Bear', wordZh: '小熊', emoji: '🐻', chant: 'B is for Bear, warm and kind!' },
  { letter: 'C', phonetic: '/k/', soundCue: 'c, c, cat', word: 'Cat', wordZh: '小猫', emoji: '🐱', chant: 'C is for Cat, meow meow meow!' },
  { letter: 'D', phonetic: '/d/', soundCue: 'd, d, dog', word: 'Dog', wordZh: '小狗', emoji: '🐶', chant: 'D is for Dog, wagging its tail!' },
  { letter: 'E', phonetic: '/e/', soundCue: 'e, e, elephant', word: 'Elephant', wordZh: '大象', emoji: '🐘', chant: 'E is for Elephant, big long nose!' },
  { letter: 'F', phonetic: '/f/', soundCue: 'f, f, fox', word: 'Fox', wordZh: '小狐狸', emoji: '🦊', chant: 'F is for Fox, fluffy and bright!' },
  { letter: 'G', phonetic: '/g/', soundCue: 'g, g, grape', word: 'Grape', wordZh: '葡萄', emoji: '🍇', chant: 'G is for Grape, purple and round!' },
  { letter: 'H', phonetic: '/h/', soundCue: 'h, h, hat', word: 'Hat', wordZh: '帽子', emoji: '🎩', chant: 'H is for Hat, on my head!' },
  { letter: 'I', phonetic: '/ɪ/', soundCue: 'i, i, igloo', word: 'Ice cream', wordZh: '冰淇淋', emoji: '🍦', chant: 'I is for Ice cream, cool and yum!' },
  { letter: 'J', phonetic: '/dʒ/', soundCue: 'j, j, juice', word: 'Juice', wordZh: '果汁', emoji: '🧃', chant: 'J is for Juice, fresh orange cup!' },
  { letter: 'K', phonetic: '/k/', soundCue: 'k, k, kite', word: 'Kite', wordZh: '风筝', emoji: '🪁', chant: 'K is for Kite, flying high!' },
  { letter: 'L', phonetic: '/l/', soundCue: 'l, l, lion', word: 'Lion', wordZh: '狮子', emoji: '🦁', chant: 'L is for Lion, roar so proud!' },
  { letter: 'M', phonetic: '/m/', soundCue: 'm, m, moon', word: 'Moon', wordZh: '月亮', emoji: '🌙', chant: 'M is for Moon, glowing at night!' },
  { letter: 'N', phonetic: '/n/', soundCue: 'n, n, nest', word: 'Nest', wordZh: '鸟窝', emoji: '🪺', chant: 'N is for Nest, cozy bird home!' },
  { letter: 'O', phonetic: '/ɒ/', soundCue: 'o, o, orange', word: 'Orange', wordZh: '橙子', emoji: '🍊', chant: 'O is for Orange, bright like sun!' },
  { letter: 'P', phonetic: '/p/', soundCue: 'p, p, panda', word: 'Panda', wordZh: '熊猫', emoji: '🐼', chant: 'P is for Panda, munching bamboo!' },
  { letter: 'Q', phonetic: '/kw/', soundCue: 'q, q, queen', word: 'Queen', wordZh: '女王', emoji: '👑', chant: 'Q is for Queen, wearing a crown!' },
  { letter: 'R', phonetic: '/r/', soundCue: 'r, r, rabbit', word: 'Rabbit', wordZh: '小兔子', emoji: '🐰', chant: 'R is for Rabbit, our friend Rongrong!' },
  { letter: 'S', phonetic: '/s/', soundCue: 's, s, sun', word: 'Sun', wordZh: '太阳', emoji: '☀️', chant: 'S is for Sun, shining so bright!' },
  { letter: 'T', phonetic: '/t/', soundCue: 't, t, tiger', word: 'Tiger', wordZh: '老虎', emoji: '🐯', chant: 'T is for Tiger, stripes of gold!' },
  { letter: 'U', phonetic: '/ʌ/', soundCue: 'u, u, umbrella', word: 'Umbrella', wordZh: '雨伞', emoji: '☂️', chant: 'U is for Umbrella, keep us dry!' },
  { letter: 'V', phonetic: '/v/', soundCue: 'v, v, violin', word: 'Violin', wordZh: '小提琴', emoji: '🎻', chant: 'V is for Violin, sweet music plays!' },
  { letter: 'W', phonetic: '/w/', soundCue: 'w, w, whale', word: 'Whale', wordZh: '鲸鱼', emoji: '🐳', chant: 'W is for Whale, splash in the sea!' },
  { letter: 'X', phonetic: '/ks/', soundCue: 'x, x, box', word: 'Box', wordZh: '盒子', emoji: '📦', chant: 'X is in Box, a surprise inside!' },
  { letter: 'Y', phonetic: '/j/', soundCue: 'y, y, yellow', word: 'Yellow', wordZh: '黄色', emoji: '💛', chant: 'Y is for Yellow, sunny and bright!' },
  { letter: 'Z', phonetic: '/z/', soundCue: 'z, z, zebra', word: 'Zebra', wordZh: '斑马', emoji: '🦓', chant: 'Z is for Zebra, black and white!' },
];

export const ENGLISH_CATEGORIES: EnglishCategory[] = [
  { id: 'animals', name: '动物伙伴', nameEn: 'Animals', emoji: '🐾', accentColor: '#2E9E6B', softBg: '#EBF9F1' },
  { id: 'fruits', name: '水果美食', nameEn: 'Fruits & Food', emoji: '🍓', accentColor: '#E85D4A', softBg: '#FFF1EE' },
  { id: 'colors', name: '彩虹颜色', nameEn: 'Colors', emoji: '🌈', accentColor: '#8B5CF6', softBg: '#F4F0FF' },
  { id: 'nature', name: '神奇自然', nameEn: 'Nature', emoji: '☀️', accentColor: '#E87A1E', softBg: '#FFF4E6' },
  { id: 'body', name: '小小身体', nameEn: 'My Body', emoji: '🖐️', accentColor: '#3B82C4', softBg: '#EDF6FF' },
  { id: 'daily', name: '日常上学', nameEn: 'School & Home', emoji: '🎒', accentColor: '#1F8A70', softBg: '#E9F7F4' },
];

export const ENGLISH_WORDS: EnglishWord[] = [
  // Animals
  { id: 'fox', word: 'Fox', zh: '小狐狸', emoji: '🦊', categoryId: 'animals', sentence: 'The little fox is very friendly.', sentenceZh: '这只小狐狸非常友好。' },
  { id: 'bear', word: 'Bear', zh: '小熊', emoji: '🐻', categoryId: 'animals', sentence: 'The brown bear loves sweet honey.', sentenceZh: '棕色小熊最爱甜甜的蜂蜜。' },
  { id: 'cat', word: 'Cat', zh: '小猫', emoji: '🐱', categoryId: 'animals', sentence: 'A cute cat sleeps in the sun.', sentenceZh: '一只可爱的小猫在太阳下睡觉。' },
  { id: 'dog', word: 'Dog', zh: '小狗', emoji: '🐶', categoryId: 'animals', sentence: 'My happy dog can run fast.', sentenceZh: '我的开心小狗跑得很快。' },
  { id: 'rabbit', word: 'Rabbit', zh: '小兔', emoji: '🐰', categoryId: 'animals', sentence: 'The white rabbit jumps so high.', sentenceZh: '小白兔跳得真高呀。' },
  { id: 'bird', word: 'Bird', zh: '小鸟', emoji: '🐦', categoryId: 'animals', sentence: 'A blue bird sings in the tree.', sentenceZh: '一只蓝色小鸟在树上唱歌。' },
  { id: 'fish', word: 'Fish', zh: '小鱼', emoji: '🐟', categoryId: 'animals', sentence: 'Look at the orange fish swimming!', sentenceZh: '看那条橘色小鱼在游泳！' },
  { id: 'panda', word: 'Panda', zh: '大熊猫', emoji: '🐼', categoryId: 'animals', sentence: 'The panda eats fresh green bamboo.', sentenceZh: '大熊猫在吃新鲜的绿竹子。' },

  // Fruits & Food
  { id: 'apple', word: 'Apple', zh: '苹果', emoji: '🍎', categoryId: 'fruits', sentence: 'This red apple is crunchy and sweet.', sentenceZh: '这个红苹果又脆又甜。' },
  { id: 'banana', word: 'Banana', zh: '香蕉', emoji: '🍌', categoryId: 'fruits', sentence: 'Monkeys love yellow bananas.', sentenceZh: '小猴子喜欢黄色的香蕉。' },
  { id: 'strawberry', word: 'Strawberry', zh: '草莓', emoji: '🍓', categoryId: 'fruits', sentence: 'Rongrong shares a sweet strawberry.', sentenceZh: '绒绒分享了一颗甜草莓。' },
  { id: 'orange', word: 'Orange', zh: '橙子', emoji: '🍊', categoryId: 'fruits', sentence: 'I like fresh orange juice.', sentenceZh: '我喜欢喝新鲜的橙汁。' },
  { id: 'watermelon', word: 'Watermelon', zh: '西瓜', emoji: '🍉', categoryId: 'fruits', sentence: 'Watermelon is great in summer.', sentenceZh: '夏天吃西瓜太棒了。' },
  { id: 'milk', word: 'Milk', zh: '牛奶', emoji: '🥛', categoryId: 'fruits', sentence: 'Drink warm milk every morning.', sentenceZh: '每天早上喝一杯温牛奶。' },
  { id: 'cake', word: 'Cake', zh: '蛋糕', emoji: '🍰', categoryId: 'fruits', sentence: 'Happy birthday! Have some cake.', sentenceZh: '生日快乐！吃块小蛋糕吧。' },
  { id: 'bread', word: 'Bread', zh: '面包', emoji: '🍞', categoryId: 'fruits', sentence: 'Soft bread smells so good.', sentenceZh: '软软的面包闻起来好香。' },

  // Colors
  { id: 'red', word: 'Red', zh: '红色', emoji: '❤️', categoryId: 'colors', sentence: 'The flower is bright red.', sentenceZh: '这朵花是鲜艳的红色。' },
  { id: 'blue', word: 'Blue', zh: '蓝色', emoji: '💙', categoryId: 'colors', sentence: 'The sky is clear and blue.', sentenceZh: '天空晴朗又湛蓝。' },
  { id: 'green', word: 'Green', zh: '绿色', emoji: '💚', categoryId: 'colors', sentence: 'The grass on the hill is green.', sentenceZh: '小山上的草是绿色的。' },
  { id: 'yellow', word: 'Yellow', zh: '黄色', emoji: '💛', categoryId: 'colors', sentence: 'The bright star is yellow.', sentenceZh: '闪亮的小星星是黄色的。' },
  { id: 'pink', word: 'Pink', zh: '粉色', emoji: '🩷', categoryId: 'colors', sentence: 'Pink clouds float at sunrise.', sentenceZh: '日出时飘着粉色的云朵。' },
  { id: 'purple', word: 'Purple', zh: '紫色', emoji: '💜', categoryId: 'colors', sentence: 'Sweet grapes are purple.', sentenceZh: '甜甜的葡萄是紫色的。' },

  // Nature
  { id: 'sun', word: 'Sun', zh: '太阳', emoji: '☀️', categoryId: 'nature', sentence: 'Good morning, warm golden sun!', sentenceZh: '早上好，温暖的金色太阳！' },
  { id: 'moon', word: 'Moon', zh: '月亮', emoji: '🌙', categoryId: 'nature', sentence: 'Good night, smiling moon.', sentenceZh: '晚安，微笑的月亮。' },
  { id: 'star', word: 'Star', zh: '星星', emoji: '⭐', categoryId: 'nature', sentence: 'Twinkle, twinkle, little star!', sentenceZh: '一闪一闪亮晶晶，小星星！' },
  { id: 'cloud', word: 'Cloud', zh: '云朵', emoji: '☁️', categoryId: 'nature', sentence: 'That white cloud looks like a sheep.', sentenceZh: '那朵白云看起来像小绵羊。' },
  { id: 'rain', word: 'Rain', zh: '雨', emoji: '🌧️', categoryId: 'nature', sentence: 'Listen to the gentle rain.', sentenceZh: '听听温柔的雨声。' },
  { id: 'flower', word: 'Flower', zh: '花朵', emoji: '🌸', categoryId: 'nature', sentence: 'A pretty flower blooms today.', sentenceZh: '今天开了一朵漂亮的花。' },
  { id: 'tree', word: 'Tree', zh: '大树', emoji: '🌳', categoryId: 'nature', sentence: 'We play under the big green tree.', sentenceZh: '我们在大绿树下面玩耍。' },
  { id: 'rainbow', word: 'Rainbow', zh: '彩虹', emoji: '🌈', categoryId: 'nature', sentence: 'A colorful rainbow is in the sky!', sentenceZh: '天空中出现了一道七色彩虹！' },

  // Body
  { id: 'eye', word: 'Eye', zh: '眼睛', emoji: '👀', categoryId: 'body', sentence: 'I can see with my eyes.', sentenceZh: '我可以用眼睛看世界。' },
  { id: 'ear', word: 'Ear', zh: '耳朵', emoji: '👂', categoryId: 'body', sentence: 'I listen to stories with my ears.', sentenceZh: '我用耳朵听好听的故事。' },
  { id: 'nose', word: 'Nose', zh: '鼻子', emoji: '👃', categoryId: 'body', sentence: 'Smell the flowers with your nose.', sentenceZh: '用小鼻子闻闻花香。' },
  { id: 'mouth', word: 'Mouth', zh: '嘴巴', emoji: '👄', categoryId: 'body', sentence: 'Smile wide with your mouth!', sentenceZh: '用嘴巴露出大大的笑容吧！' },
  { id: 'hand', word: 'Hand', zh: '小手', emoji: '✋', categoryId: 'body', sentence: 'Clap your hands together!', sentenceZh: '一起拍拍小手吧！' },
  { id: 'foot', word: 'Foot', zh: '小脚', emoji: '🦶', categoryId: 'body', sentence: 'Stomp your feet and dance!', sentenceZh: '跺跺小脚一起跳舞！' },

  // School & Home
  { id: 'book', word: 'Book', zh: '书本', emoji: '📖', categoryId: 'daily', sentence: 'Let us read a fun story book.', sentenceZh: '我们一起读本有趣的故事书吧。' },
  { id: 'bag', word: 'Schoolbag', zh: '书包', emoji: '🎒', categoryId: 'daily', sentence: 'Pack your schoolbag for school.', sentenceZh: '整理好书包准备上学啦。' },
  { id: 'pencil', word: 'Pencil', zh: '铅笔', emoji: '✏️', categoryId: 'daily', sentence: 'I draw a sun with my pencil.', sentenceZh: '我用铅笔画了一个太阳。' },
  { id: 'home', word: 'Home', zh: '家', emoji: '🏠', categoryId: 'daily', sentence: 'My home is warm and cozy.', sentenceZh: '我的家温暖又舒适。' },
  { id: 'friend', word: 'Friend', zh: '朋友', emoji: '🤝', categoryId: 'daily', sentence: 'You are my best friend!', sentenceZh: '你是我最好的朋友！' },
  { id: 'hello', word: 'Hello', zh: '你好', emoji: '👋', categoryId: 'daily', sentence: 'Hello! Nice to meet you!', sentenceZh: '你好！很高兴认识你！' },
];
