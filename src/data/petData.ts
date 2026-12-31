import type { PetAccessory, PetSnack, StickerDef } from '../types';

export const PET_SNACKS: PetSnack[] = [
  {
    id: 'carrot',
    name: '脆甜胡萝卜',
    emoji: '🥕',
    cost: 3,
    xpGain: 15,
    reaction: '咔嚓咔嚓！脆甜胡萝卜是我最爱的零食，谢谢你！',
  },
  {
    id: 'strawberry',
    name: '红甜小草莓',
    emoji: '🍓',
    cost: 5,
    xpGain: 28,
    reaction: '啊呜！小草莓又香又甜，长耳朵都开心得翘起来啦！',
  },
  {
    id: 'rainbow-berry',
    name: '彩虹魔法果',
    emoji: '🫐',
    cost: 8,
    xpGain: 50,
    reaction: '哇！吃了彩虹果，感觉长耳朵都在闪闪发光呢！',
  },
];

export const PET_ACCESSORIES: PetAccessory[] = [
  { id: 'explorer-hat', name: '探险草帽', emoji: '👒', cost: 8, slot: 'hat' },
  { id: 'grad-cap', name: '小学博士帽', emoji: '🎓', cost: 12, slot: 'hat' },
  { id: 'star-crown', name: '星星小皇冠', emoji: '👑', cost: 18, slot: 'hat' },
  { id: 'cool-glasses', name: '阳光太阳镜', emoji: '🕶️', cost: 10, slot: 'glasses' },
  { id: 'smart-glasses', name: '聪明圆眼镜', emoji: '👓', cost: 10, slot: 'glasses' },
];

export const STICKERS: StickerDef[] = [
  { id: 'first-hanzi', name: '识字小萌芽', emoji: '🌱', description: '学会第 1 个汉字' },
  { id: 'hanzi-5', name: '汉字探险家', emoji: '🧭', description: '掌握 5 个汉字' },
  { id: 'hanzi-15', name: '小小书法家', emoji: '🖌️', description: '掌握 15 个汉字' },
  { id: 'first-story', name: '故事小听众', emoji: '📖', description: '听完第 1 本互动绘本' },
  { id: 'all-stories', name: '绘本大王', emoji: '👑', description: '读完 4 本内置互动绘本' },
  { id: 'phonics-5', name: '拼读小能手', emoji: '🔤', description: '点亮 5 个自然拼读字母' },
  { id: 'english-10', name: '英语小达人', emoji: '🌍', description: '接触 10 个英语单词' },
  { id: 'sudoku-master', name: '数独小侦探', emoji: '🧩', description: '完成第 1 局萌趣数独' },
  { id: 'math-star', name: '推理小达人', emoji: '🧠', description: '坚持攻克 5 道奥数思维题' },
  { id: 'focus-master', name: '专注小超人', emoji: '🎯', description: '完成 1 次舒尔特方格或听指令训练' },
  { id: 'little-creator', name: '小小绘本家', emoji: '🎨', description: '在创作画板保存第 1 幅原创作品' },
  { id: 'life-detective', name: '生活小侦探', emoji: '🔍', description: '完成 1 次离屏生活探索任务' },
  { id: 'encyclopedia-explorer', name: '百科小博士', emoji: '🔭', description: '在奇幻百科馆点亮 3 个科普词条' },
  { id: 'brick-architect', name: '积木建筑师', emoji: '🧱', description: '在积木工坊岛完成第 1 座 3D 积木模型' },
  { id: 'pet-friend', name: '绒绒好伙伴', emoji: '🐰', description: '给小兔子绒绒喂食 3 次' },
];
