import assert from 'node:assert/strict';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { HANZI_LIST, HANZI_ISLANDS } from '../src/data/hanziData.ts';
import { ENGLISH_WORDS, ENGLISH_CATEGORIES } from '../src/data/englishData.ts';
import { bookAudio, storyKey } from '../src/data/storyVoices.ts';
import { BUILTIN_STORIES } from '../src/data/storyData.ts';
import { AUDIO_MANIFEST as courses } from '../src/data/audioManifest.ts';
import { STORY_AUDIO } from '../src/data/storyAudio.ts';
const AUDIO_MANIFEST = {...courses,...STORY_AUDIO};
import { ENCYCLOPEDIA_ENTRIES, ENCYCLOPEDIA_THEMES } from '../src/data/encyclopediaData.ts';
import { BALANCE_PROBLEMS, PATTERN_PROBLEMS, LOGIC_PROBLEMS } from '../src/data/mathData.ts';
import { BRICK_BLUEPRINTS } from '../src/data/brickBlueprintsData.ts';
import { validStory } from '../src/utils/storyValidation.ts';
import { cards, themes, applicationId, themeId, subjects, skillName, labels } from '../src/data/practice.ts';

function ids(rows, key='id') {
  const values = new Set(rows.map(row=>row[key]));
  assert.ok(values.size && !values.has(undefined) && values.size === rows.length, key+' 缺失或重复');
  return values;
}
function asset(path) {
  const info = statSync('public'+path);
  assert.ok(info.isFile() && info.size>0, path);
}
const islands = ids(HANZI_ISLANDS);
ids(HANZI_LIST,'char');
for (const h of HANZI_LIST) {
  assert.ok(islands.has(h.islandId),h.char);
  const data = JSON.parse(readFileSync('public/hanzi-data/'+h.char+'.json','utf8'));
  assert.equal(data.strokes.length,h.strokeCount,h.char);
  assert.equal(data.medians.length,h.strokeCount,h.char);
}
const categories = ids(ENGLISH_CATEGORIES);
ids(ENGLISH_WORDS);
for (const w of ENGLISH_WORDS) assert.ok(categories.has(w.categoryId), w.id);
ids(BUILTIN_STORIES);
for (const book of BUILTIN_STORIES) {
  assert.ok(validStory(book),book.title);
  for (const line of bookAudio(book)) assert.ok(AUDIO_MANIFEST[storyKey(line)],book.title+' 缺少配音 '+storyKey(line));
  asset(book.coverImage);
  for (const p of book.pages) asset(p.illustration);
}
for (const file of Object.values(AUDIO_MANIFEST)) {
  assert.match(file,/^[a-z0-9-]+\.m4a$/i);
  asset('/audio/'+file);
}
const math = [...BALANCE_PROBLEMS,...PATTERN_PROBLEMS,...LOGIC_PROBLEMS];
ids(math);
for (const p of math) assert.equal(p.options.filter(o=>(o.value ?? o)===p.answer).length,1,p.id);
const groups = ids(ENCYCLOPEDIA_THEMES);
ids(ENCYCLOPEDIA_ENTRIES);
for (const entry of ENCYCLOPEDIA_ENTRIES) {
  assert.ok(entry.sourceRef.trim() && groups.has(entry.themeId),entry.title);
  assert.equal(entry.quiz.options.filter(o=>o.isCorrect).length,1,entry.title);
}
ids(BRICK_BLUEPRINTS);
const paths = [];
for (const t of themes) for (const subject of subjects) {
  const steps = [5,6,7].map(level=>{
    const base=themeId(t.id,level,subject);
    const next=cards.get(applicationId(base));
    assert.equal(cards.get(base)?.subject,subject,base);
    assert.equal(next?.subject,subject,base);
    assert.equal(new Set(next.choices).size,3,base);
    assert.ok(next.choices.includes(next.answer) && next.hint && next.explanation,base);
    if (next.en && next.audio) assert.ok(AUDIO_MANIFEST['en-US|'+next.audio],next.audio);
    assert.notDeepEqual([next.prompt,next.visual,next.audio],[cards.get(base).prompt,cards.get(base).visual,cards.get(base).audio],base);
    return skillName(subject,level,t.id);
  });
  paths.push([t.word,labels[subject],...steps]);
}
const applications=[...cards.keys()].filter(id=>id.startsWith('apply:'));
assert.equal(applications.length,paths.length*3);
const rows = [
  ['汉字主题',islands.size],['汉字及笔顺',HANZI_LIST.length],
  ['英语主题',categories.size],['英语词卡',ENGLISH_WORDS.length],
  ['绘本',BUILTIN_STORIES.length],['绘本页面',BUILTIN_STORIES.flatMap(b=>b.pages).length],
  ['音频映射',Object.keys(AUDIO_MANIFEST).length],['固定数学题',math.length],
  ['跨学科主题',themes.length],['分龄主题题',[...cards.keys()].filter(k=>k.startsWith('theme:')).length],
  ['场景应用题',applications.length],['分科主题路径',paths.length],
  ['百科条目',ENCYCLOPEDIA_ENTRIES.length],['积木图纸',BRICK_BLUEPRINTS.length],
];
const output = ['# 内置课程清单','','由 `npm run content:update` 从当前课程数据生成。','','| 项目 | 数量 |','|---|---:|',
  ...rows.map(([name,n])=>'| '+name+' | '+n+' |'),'',
  '## 主题练习路径','','每格包含一道主题题和一道对应的场景应用题。年龄档是起点，实际安排受家长设置和练习记录影响。','',
  '| 主题 | 科目 | 5 岁档 | 6 岁档 | 7 岁档 |','|---|---|---|---|---|',
  ...paths.map(row=>'| '+row.join(' | ')+' |'),'',
  '## 百科来源标签','','下表摘自课程数据。具体版次、条目和授权情况仍需人工复核。','',
  ...ENCYCLOPEDIA_ENTRIES.map(e=>'- '+e.title+' · '+e.sourceRef),''].join('\n');
const path = 'docs/content.md';
if (process.argv.includes('--write')) writeFileSync(path,output);
else assert.equal(readFileSync(path,'utf8'),output,'课程清单已变化，请运行 npm run content:update');
console.log(rows.map(([name,n])=>name+' '+n).join('，'));

// The shell needs identifiers for validating saves, but not the actual questions.
const totals = {
  hanzi: HANZI_LIST.length, stories: BUILTIN_STORIES.length, english: ENGLISH_WORDS.length,
  math: math.length, encyclopedia: ENCYCLOPEDIA_ENTRIES.length, blueprints: BRICK_BLUEPRINTS.length,
};
const homeAudio = Object.fromEntries(Object.entries(AUDIO_MANIFEST).filter(([key])=>
  /^zh-CN\|(欢迎来到|嗨，小探险家！|哇！太厉害了小探险家|太棒啦！你把学到的本领)/.test(key)));
const index = [
  '// Generated by npm run content:update. Keep full course modules out of the home bundle.',
  "import type { Subject } from './themes';",
  'export const totals = ' + JSON.stringify(totals) + ';',
  'export const homeAudio: Record<string, string> = ' + JSON.stringify(homeAudio,null,2) + ';',
  'export const cardSubjects = new Map<string, Subject>([',
  ...Array.from(cards, ([id,c])=>'  '+JSON.stringify([id,c.subject])+','),
  ']);','',
].join('\n');
const indexPath = 'src/data/courseIndex.ts';
if (process.argv.includes('--write')) writeFileSync(indexPath,index);
else assert.equal(readFileSync(indexPath,'utf8'),index,'首页索引已变化，请运行 npm run content:update');
