import type { StoryBook, StoryPage } from '../types';

export const cast = {
  小猪: 'Yunxia', 大灰狼: 'Yunjian', 灰宝宝: 'Yunxia', 翠鸟: 'Xiaoyi',
  拇指姑娘: 'Xiaoyi', 燕子: 'Yunxi', 樵夫: 'Yunxi', 河神: 'Yunjian',
  小红帽: 'Xiaoyi', 灰姑娘: 'Xiaoyi', 公主: 'Xiaoyi',
  皇帝: 'Yunjian', 孩子: 'Yunxia', 青蛙: 'Yunxia',
  靴子猫: 'Yunxi', 巨人: 'Yunjian', 老鼠: 'Yunxia', 狮子: 'Yunjian',
  乌鸦: 'Yunxi', 狐狸: 'Yunxi', 北风: 'Yunjian', 太阳: 'Yunxi',
  蚂蚁: 'Yunxia', 鸽子: 'Xiaoyi', 仙鹤: 'Xiaoyi', 小马: 'Yunxia',
  老牛: 'Yunjian', 松鼠: 'Xiaoyi', 小蝌蚪: 'Yunxia',
  鲤鱼: 'Xiaoyi', 乌龟: 'Yunjian', 小猴: 'Yunxia', 老猴: 'Yunjian',
  乘客: 'Yunxi', 船夫: 'Yunjian', 老爷爷: 'Yunjian', 小老鼠: 'Yunxia',
  马良: 'Yunxia', 老人: 'Yunjian', 曹冲: 'Yunxia', 司马光: 'Yunxia',
  孔融: 'Yunxia', 哥哥: 'Yunxi', 老驴: 'Yunjian', 公鸡: 'Yunxi',
  女孩: 'Xiaoyi', 老奶奶: 'Yunxia',
  旁白: 'Xiaoxiao', 绒绒: 'Yunxia', 小鸟: 'Xiaoyi', 太阳公公: 'Yunjian',
  嘀嗒: 'Xiaoyi', 小鱼: 'Yunxia', 小禾苗: 'Xiaoxiao', 团团: 'Yunxi', 月亮公公: 'Yunjian',
} as const;
export type Speaker = keyof typeof cast;
export type Line = {speaker:Speaker; text:string};

// Speakers correspond to the quoted turns in each authored page, in order.
const turns: Record<string,Record<string,Speaker[]>> = {
  'story-sun': {p1:['绒绒'],p3a:['小鸟'],p4:['绒绒','太阳公公']},
  'story-water': {p1:['嘀嗒'],p2:['小鱼'],p3a:['小禾苗'],p4:['嘀嗒']},
  'story-rain': {p1:['绒绒'],p2:['团团','绒绒'],p4:['团团']},
  'story-starboat': {p1:['绒绒'],p3a:['月亮公公'],p4:['绒绒']},
};

export function storyLines(book:StoryBook,page:StoryPage): Line[] {
  const speakers = book.isAiGenerated ? [] : page.speaker ? [page.speaker] : turns[book.id]?.[page.id] ?? [];
  let turn=0;
  return page.text.split(/(“[^”]+”)/u).flatMap(part=>{
    const speaker = part.startsWith('“') ? speakers[turn++] ?? '旁白' : '旁白';
    const pieces = part.match(/[^。！？!?]*[。！？!?]+[”’」』]*|[^。！？!?]+$/gu) ?? [];
    return pieces.map(text=>({speaker,text}));
  });
}

export function storyKey({speaker,text}:Line) {
  return 'story|' + cast[speaker] + '|' + text.trim();
}

export const narration = (text:string):Line => ({speaker:'旁白',text});
export const quizIntro = (question:string) => '故事听完啦！来回答一个有趣的小问题吧：'+question;
export const tryAgain = '差一点点哦，再想一想刚才的故事吧！';
export function bookAudio(book:StoryBook):Line[] {
  return [
    narration(book.title),
    ...book.pages.flatMap(page=>[
      ...storyLines(book,page),
      ...(page.choices ?? []).map(c=>narration(c.feedback)),
    ]),
    narration(quizIntro(book.quiz[0].question)),
    ...book.quiz.flatMap(q=>[narration(q.question),narration(q.encouragement)]),
    narration(tryAgain),
  ];
}
