export const subjects = ['hanzi', 'math', 'english'] as const;
export type Subject = typeof subjects[number];
export type Level = 5 | 6 | 7;
export const labels = { hanzi: '汉字', math: '数学', english: '英语' };
export const skills = {
  hanzi: ['看图选字', '补全词语', '读句推理'],
  math: ['看图数数', '贴纸加法', '倒推数量'],
  english: ['听音找图', '看图认词', '补全句子'],
};
export const themes = [
  ['sun','日','日出','早晨它从东方升起，把大地照亮。','用手电筒照玩具，看影子往哪里跑。'],
  ['moon','月','月亮','有时像小船，有时像圆盘，夜里挂在天上。','用手指在空中画出今晚的月亮。'],
  ['fish','鱼','小鱼','它住在水里，用鳃呼吸，摆动尾巴游泳。','双手合起来，学小鱼游三下。'],
  ['rain','雨','雨伞','乌云来了，它一滴滴落下，打湿了小路。','用手指敲出小雨和大雨的声音。'],
  ['tree','木','木头','树干锯成一段段，可以用它做桌椅。','在家里找两件木头做的东西。'],
  ['bird','鸟','小鸟','它有羽毛和尖嘴，会在树枝上筑巢。','张开手臂学小鸟飞，再学一声鸟叫。'],
  ['flower','花','花朵','它开在枝头，有香味和漂亮的瓣儿，蜜蜂爱来采蜜。','画一朵花，数一数画了几片花瓣。'],
].map(([id,char,word,clue,activity]) => ({id,char,word,clue,activity}));

export function skillName(subject:Subject, level:Level, id:string) {
  const alternate = themes.findIndex(t=>t.id===id)%2===1;
  if (alternate && subject==='math' && level<7) return level===5?'图形配对':'找规律';
  if (alternate && subject==='english' && level===6) return '听音补字母';
  return skills[subject][level-5];
}

export function themeId(id:string, level:Level, subject:Subject) {
  return ['theme', id, level, subject].join(':');
}

export function applicationId(source:string) {
  return source.replace(/^theme:/,'apply:');
}
