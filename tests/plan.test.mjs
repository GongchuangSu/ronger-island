import test from 'node:test';
import assert from 'node:assert/strict';
import { cards, themes, subjects, themeId } from '../src/data/practice.ts';
import { DEFAULT_STATE } from '../src/store/defaults.ts';
import { attempt, report, planFor, validLog } from '../src/utils/learning.ts';
import { HANZI_LIST } from '../src/data/hanziData.ts';
import { ENGLISH_WORDS } from '../src/data/englishData.ts';
import { BALANCE_PROBLEMS, PATTERN_PROBLEMS, LOGIC_PROBLEMS } from '../src/data/mathData.ts';

const date = '2027-01-01';
const before = '2026-12-31';
const plan = (learning,age=6,adaptive=true,d=date) => planFor({
  ...DEFAULT_STATE,learning,settings:{age,adaptive},dailyQuest:{...DEFAULT_STATE.dailyQuest,date:d},
});

test('每周七个主题跨三个学科及三个年龄档，岛上可复习的题均有唯一正确选项',()=>{
  const week = new Set();
  for(let i=1;i<=7;i++) week.add(plan(undefined,6,true,'2027-01-0'+i).theme.id);
  assert.equal(week.size,7);
  for(const t of themes) for(const age of [5,6,7]) for(const subject of subjects) {
    const card = cards.get(themeId(t.id,age,subject));
    assert.equal(card.subject,subject);
    if(subject==='english' && age===7) assert.match(card.visual,/____/);
  }
  for(const h of HANZI_LIST) for(const mode of ['listen','match']) assert.ok(cards.has(mode+':'+h.char));
  for(const w of ENGLISH_WORDS) assert.ok(cards.has('word:'+w.id));
  for(const p of [...BALANCE_PROBLEMS,...PATTERN_PROBLEMS,...LOGIC_PROBLEMS]) assert.ok(cards.has('math:'+p.id));
  for(const [id,c] of cards) {
    assert.ok(c.choices.includes(c.answer) && c.choices.length>=2 && c.choices.every(Boolean),id);
    assert.equal(new Set(c.choices).size,c.choices.length,id);
    assert.ok(c.prompt && c.explanation && c.hint,id);
  }
});

test('同题同日仅一次统计，重试订正和提示均需隔天独立答对',()=>{
  const id = 'listen:日';
  let log = attempt(undefined,before,id,false,false);
  log = attempt(log,before,id,true,false);
  log = attempt(log,before,id,true,false);
  assert.equal(log.history.length,1);
  assert.equal(report(log,before).stats[0].corrected,1);
  assert.deepEqual(report(log,before).due,[]);
  assert.deepEqual(report(log,date).due,[id]);
  log = attempt(log,date,id,true,true);
  log = attempt(log,date,id,true,false);
  assert.equal(report(log,date).stats[0].help,1);
  assert.equal(report(log,date).passed,0);
  log = attempt(log,'2027-01-02',id,true,false);
  const data = report(log,'2027-01-02');
  assert.deepEqual([data.days,data.reviews,data.passed,data.pending.length],[3,2,1,0]);
  assert.equal(report(log,'2027-01-07').days,2);
});

test('按学科调档、最低样本数、上下限、手动固定与当天稳定性',()=>{
  let log;
  for(let i=1;i<=4;i++) {
    log=attempt(log,before,'math:bal-'+i,false,false);
    log=attempt(log,before,'word:'+ENGLISH_WORDS[i].id,true,false);
    if(i===3) assert.ok(plan(log).steps.every(s=>s.level===6));
  }
  const p = plan(log);
  assert.deepEqual(p.steps.map(s=>[s.subject,s.level]),[['math',5],['hanzi',6],['english',7]]);
  assert.equal(plan(log,5).ids.length,4);
  assert.equal(plan(log,7).ids.length,6);
  assert.equal(plan(log,5).steps[0].level,5);
  assert.equal(plan(log,7).steps[2].level,7);
  assert.deepEqual(plan(log,6,false).steps,plan().steps);
  for(let i=1;i<=4;i++) log=attempt(log,date,'math:bal-'+i,true,false);
  assert.deepEqual(plan(log).steps,p.steps);
  assert.equal(plan(log).due.length,0);
});

test('30 天后淘汰明细，待复测题仍保留，损坏题号、日期或重复记录被拒绝',()=>{
  const old = attempt(undefined,date,'math:bal-1',false,false);
  const log = attempt(old,'2027-01-31','word:fish',true,false);
  assert.equal(log.history.length,1);
  assert.deepEqual(report(log,'2027-01-31').due,['math:bal-1']);
  assert.ok(validLog(log));
  assert.ok(!validLog({...log,pending:{unknown:date}}));
  assert.ok(!validLog({...log,pending:{'math:bal-1':'2027-02-29'}}));
  assert.ok(!validLog({...log,history:log.history.concat(log.history)}));
});

test('中途退出后已做复测占用当天配额，未通过的题保留到明天',()=>{
  let log = attempt(undefined,before,'math:bal-1',false,false);
  log = attempt(log,before,'math:bal-2',false,false);
  assert.deepEqual(plan(log,5).reviews,['math:bal-1']);
  log = attempt(log,date,'math:bal-1',false,false);
  assert.deepEqual(plan(log,5).reviews,[]);
  assert.deepEqual(plan(log,5).due,['math:bal-2']);
  assert.deepEqual(plan(log,5,true,'2027-01-02').due,['math:bal-2','math:bal-1']);
});

import { followUps } from '../src/utils/learning.ts';

test('跨年次日复测与七日保持严格配对，未测单列且排除错日、重试和提示的干扰',()=>{
  let log;
  const add=(d,id,right,help=false)=>{log=attempt(log,d,id,right,help);};
  const a='word:fish', b='word:tree', c='word:moon';
  for(const id of [a,b,c]) add('2026-12-25',id,true);
  add('2026-12-26',a,false);
  add('2026-12-27',a,true,true);
  add('2026-12-27',a,true);
  add('2026-12-31',c,true);
  add(date,a,true);
  add(date,b,false);
  const data=followUps({...DEFAULT_STATE,learning:log,dailyQuest:{date},
    completedLifeTaskDates:['2026-12-25','2026-12-26',date,date]});
  assert.deepEqual(data.week,{tested:2,passed:1,missed:1});
  assert.deepEqual(data.tomorrow,{tested:1,passed:0,missed:1});
  assert.equal(data.offline,2);
});

test('家长帮助按同题同日去重，首次帮助答对不计独立完成',()=>{
  const id=plan().ids[0];
  let log=attempt(undefined,date,id,true,false,true);
  log=attempt(log,date,id,true,false,true);
  assert.equal(log.history[0].result,'help');
  assert.equal(log.pending[id],date);
  const data=followUps({...DEFAULT_STATE,learning:log,dailyQuest:{date}});
  assert.deepEqual([data.assisted,data.independent,data.total],[1,0,1]);
});

import { evidence } from '../src/utils/learning.ts';

test('同日刷题不累计，跨日连续独立答对才升级，帮助后重新累计',()=>{
  const id='word:fish';
  let log=attempt(undefined,before,id,true,false);
  log=attempt(log,before,id,true,false);
  const status=()=>evidence(log,'2027-01-04')[0].status;
  assert.equal(status(),'once');
  log=attempt(log,date,id,true,false);
  assert.equal(status(),'repeated');
  log=attempt(log,date,id,false,false);
  assert.equal(status(),'pending');
  assert.equal(report(log,date).stats.find(s=>s.subject==='english').right,2);
  log=attempt(log,'2027-01-02',id,true,false);
  assert.equal(status(),'once');
  log=attempt(log,'2027-01-03',id,true,false,true);
  assert.equal(status(),'pending');
  log=attempt(log,'2027-01-04',id,true,false);
  assert.equal(status(),'once');
  assert.ok(validLog(log));
  assert.ok(!validLog({...log,history:[{...log.history[0],setback:1}]}));
});

test('逐题依据不依赖导入顺序，过滤过期和未来明细，仍保留旧待复测题',()=>{
  const log=attempt(undefined,'2026-11-01','word:moon',false,false);
  for(const d of ['2027-01-02',before,date,'2026-11-30']){
    log.history.push({date:d,id:'word:fish',result:d===before?'wrong':'right',solved:true,review:false});
  }
  const items=evidence(log,date);
  assert.deepEqual(items.map(x=>[x.id,x.streak,x.misses]),[['word:fish',1,1],['word:moon',0,0]]);
  assert.equal(items[1].last,undefined);
  assert.equal(log.history[1].date,'2027-01-02');
});

test('到期先看等待时长，同日再看反复出错，七日复测填补剩余名额',()=>{
  let log=attempt(undefined,'2026-12-25','word:fish',true,false);
  log=attempt(log,'2026-12-29','math:bal-2',false,false);
  log=attempt(log,'2026-12-30','word:moon',false,false);
  log=attempt(log,before,'math:bal-1',false,false);
  log=attempt(log,before,'math:bal-2',true,true);
  assert.deepEqual(plan(log).reviews,['word:moon','math:bal-2']);
  assert.deepEqual(plan(log).weekly,['word:fish']);
  assert.deepEqual(plan(log,7).reviews,['word:moon','math:bal-2','math:bal-1']);
  log=attempt(log,date,'word:moon',true,false);
  assert.deepEqual(plan(log).reviews,['math:bal-2']);
});

test('第七日自动复测只出现一次，主题重合不加题，刷新不补发名额',()=>{
  const station=plan().steps[0].id;
  let log;
  for(const id of [station,'word:fish','word:moon']) log=attempt(log,'2026-12-25',id,true,false);
  assert.deepEqual(plan(log,6).reviews,['word:fish','word:moon']);
  assert.equal(plan(log).ids.filter(id=>id===station).length,1);
  assert.deepEqual(plan(log,5).reviews,[station]);
  log=attempt(log,date,station,true,false);
  assert.deepEqual(plan(log,5).reviews,[]);
  log=attempt(log,date,'word:fish',false,false);
  assert.deepEqual(plan(log).weekly,['word:moon']);
  assert.deepEqual(plan(log).reviews,['word:moon']);
  assert.deepEqual(plan(log,6,true,'2027-01-02').weekly,[]);
});

test('七日同题报告区分期间练习和未测，不用订正替代首次结果',()=>{
  let log;
  for(const id of ['word:fish','word:moon','word:tree']) log=attempt(log,'2026-12-25',id,true,false);
  log=attempt(log,before,'word:fish',true,false);
  log=attempt(log,date,'word:fish',false,false);
  log=attempt(log,date,'word:fish',true,false);
  log=attempt(log,date,'word:tree',true,false);
  const data=followUps({...DEFAULT_STATE,learning:log,dailyQuest:{date}});
  assert.equal(data.practicedBetween,1);
  assert.deepEqual(data.week,{tested:2,passed:1,missed:1});
});

test('听辨题不提前显示拼写或拼音，配对释义不泄露目标字，看图认词不朗读答案',()=>{
  for (const [id,c] of cards) {
    if (id.startsWith('match:')) assert.ok(!c.visual.includes(c.answer),id);
    if (id.startsWith('listen:') || id.startsWith('word:') || id.endsWith(':5:english')) {
      assert.ok(c.audio,id);
      assert.equal(c.visual,undefined,id);
    }
    if (id.endsWith(':6:english') && c.answer.length>1) assert.equal(c.audio,undefined,id);
  }
});

import { applicationId } from '../src/data/themes.ts';
import { availableApplications, applicationReport, foundationFor } from '../src/utils/learning.ts';

test('63 个场景与主题一一对应，基础题逐级回退，倒推数量衔接加法',()=>{
  const found=new Set();
  for (const t of themes) for (const subject of subjects) for (const level of [5,6,7]) {
    const source=themeId(t.id,level,subject),target=applicationId(source);
    const card=cards.get(target);
    assert.equal(card.subject,subject);
    assert.notEqual(card.prompt,cards.get(source).prompt);
    assert.ok(!found.has(target));
    found.add(target);
    const foundation=foundationFor(source);
    if(level===5) assert.equal(foundation,null);
    else {
      assert.equal(cards.get(foundation).subject,subject);
      assert.equal(Number(foundation.split(':')[2]),level-1);
      if(level===7 && subject==='math') assert.match(cards.get(foundation).topic,/加法/);
    }
  }
  assert.equal(found.size,63);
  assert.deepEqual(found,new Set([...cards.keys()].filter(id=>id.startsWith('apply:'))));
});

test('数学场景逐题复算数量、补缺规律和倒推结果',()=>{
  for(const [i,t] of themes.entries()) {
    const get=level=>cards.get(applicationId(themeId(t.id,level,'math')));
    const low=get(5),mid=get(6),high=get(7);
    if(i%2) {
      assert.equal(low.answer,['●','▲','■'][(i-1)/2]);
      const line=mid.visual.split(' '),period=line.length/3;
      const index=line.indexOf('？');
      assert.equal(mid.answer,line[index%period]);
      line[index]=mid.answer;
      assert.ok(line.every((v,j)=>v===line[j%period]));
    } else {
      const tokens=Array.from(low.visual.replaceAll(/\s|⭐/g,''));
      assert.equal(new Set(tokens).size,1);
      assert.equal(tokens.length,Number(low.answer));
      const [left,right]=mid.prompt.match(/\d+/g).map(Number);
      assert.equal(left+right,Number(mid.answer));
    }
    const [a,b,c]=high.prompt.match(/\d+/g).map(Number);
    assert.equal(Number(high.answer)-a-b,c);
  }
});

test('汉字题通过新词迁移，英文新词的首字母和七日主题一致',()=>{
  for(const t of themes) {
    const get=(subject,level)=>cards.get(applicationId(themeId(t.id,level,subject)));
    const word=get('hanzi',6);
    assert.ok(!word.visual.includes(t.char));
    assert.equal(word.answer,t.char);
    assert.notEqual(word.visual.replace('□',word.answer),t.word);
    const sentence=get('hanzi',7);
    assert.ok(sentence.answer.includes(t.char));
    assert.equal(sentence.visual.replace('____',sentence.answer),sentence.explanation);
    const english=get('english',6);
    if (english.audio) {
      assert.notEqual(english.audio.toLowerCase(),t.id);
      assert.equal(english.audio[0].toLowerCase(),t.id[0]);
      assert.equal(english.answer,t.id[0]);
    }
    assert.ok(get('english',7).visual.toLowerCase().includes(t.id));
  }
});

test('独立完成才提供同档场景，答错订正、提示、家长帮助和后续失误不解锁',()=>{
  const source='theme:fish:6:hanzi',target=applicationId(source);
  const ready=log=>availableApplications(log,date,[source,source,'word:fish']);
  let log=attempt(undefined,date,source,true,false);
  assert.deepEqual(ready(log),[target]);
  assert.deepEqual(availableApplications(log,'2027-01-02',[source]),[]);
  assert.deepEqual(ready(attempt(log,date,source,false,false)),[]);
  for(const result of [[false,false],[true,true],[true,false,true]]) {
    log=attempt(undefined,date,source,...result);
    log=attempt(log,date,source,true,false);
    assert.deepEqual(ready(log),[]);
  }
});

test('同日配对报告按首答区分帮助、订正与独立作答，隔日复习和七日复测不混入',()=>{
  let log;
  const first='theme:fish:5:english';
  for(const [level,correct,hint] of [[5,false,false],[6,true,true],[7,true,false]]) {
    const id=themeId('fish',level,'english');
    log=attempt(log,before,id,true,false);
    log=attempt(log,before,applicationId(id),correct,hint);
    log=attempt(log,before,applicationId(id),true,false);
    assert.deepEqual(availableApplications(log,before,[id]),[]);
  }
  log=attempt(log,date,first,true,false);
  assert.deepEqual(availableApplications(log,date,[first]),[]);
  log=attempt(log,date,applicationId(first),true,false);
  assert.deepEqual(applicationReport(log,date)[2],{subject:'english',tested:3,independent:1,helped:1,wrong:1});
  assert.equal(applicationReport(log,'2027-01-07')[2].tested,0);
  log=attempt(log,'2027-01-08',first,true,false);
  assert.deepEqual(availableApplications(log,'2027-01-08',[first]),[]);
  assert.ok(validLog(log));
  const orphan=log.history.find(row=>row.paired);
  assert.ok(!validLog({history:[orphan],pending:{}}));
});

test('自选场景题不改变调档样本，未通过的题仍可按期复习',()=>{
  let log;
  for(const t of themes.slice(0,4)) {
    const id=themeId(t.id,6,'math');
    log=attempt(log,before,id,true,false);
    log=attempt(log,before,applicationId(id),false,false);
  }
  assert.equal(plan(log).steps.find(s=>s.subject==='math').level,7);
  assert.equal(plan(log).due.length,4);
  assert.equal(report(log,date).stats.find(s=>s.subject==='math').total,8);
});

import { familyWeek } from '../src/utils/familyWeek.ts';
import { emptyDailyQuest } from '../src/store/defaults.ts';

const familyState = (learning, today=date) => ({
  ...DEFAULT_STATE, learning, dailyQuest:emptyDailyQuest(today),
});

test('家庭回顾只看含今天的七天，同题订正不增加答题数，离屏打卡单列',()=>{
  let log=attempt(undefined,'2026-12-25','math:bal-1',true,false);
  log=attempt(log,'2026-12-26','math:bal-2',true,false);
  log=attempt(log,before,'math:bal-3',true,true);
  log=attempt(log,date,'math:bal-3',false,false);
  log=attempt(log,date,'math:bal-3',true,false);
  const s=familyState(log);
  s.completedLifeTaskDates=['2026-12-28'];
  const w=familyWeek(s);
  assert.deepEqual([w.active,w.independent,w.total],[3,1,3]);
  assert.equal(w.days[0].date,'2026-12-26');
  assert.equal(w.days[2].offline,true);
  assert.equal(w.days[6].answers[0].result,'wrong');
  assert.equal(w.days[6].answers[0].solved,true);
  assert.equal(familyWeek(familyState(undefined)).total,0);
});

test('明日计划跨年重置完成状态，年龄限额和积压顺序与次日首页一致，预览无副作用',()=>{
  let log=attempt(undefined,'2026-12-30','math:bal-1',false,false);
  for(let i=2;i<=4;i++) log=attempt(log,before,'math:bal-'+i,false,false);
  const s=familyState(log,before);
  Object.assign(s.dailyQuest,{hanziDone:true,mathDone:true,storyOrEnglishDone:true,chestClaimed:true});
  s.settings={...s.settings,age:5};
  const copy=structuredClone(s);
  const w=familyWeek(s);
  assert.equal(w.tomorrow,date);
  assert.deepEqual(w.plan,planFor({...s,dailyQuest:emptyDailyQuest(date)}));
  assert.deepEqual(w.reviews,[{id:'math:bal-1',station:false,pendingSince:'2026-12-30'}]);
  assert.equal(w.plan.ids.length,4);
  assert.deepEqual(s,copy);
});

test('七日原题与明日主题站重合时标记原站，不重复加题；今天的记录影响明日档位',()=>{
  const source=plan(undefined).steps.find(s=>s.subject==='hanzi').id;
  let log=attempt(undefined,'2026-12-25',source,true,false);
  for(let i=1;i<=4;i++) log=attempt(log,before,'math:bal-'+i,true,false);
  const w=familyWeek(familyState(log,before));
  assert.equal(w.plan.steps.find(s=>s.subject==='math').level,7);
  assert.equal(w.plan.ids.length,3);
  assert.deepEqual(w.reviews,[{id:source,station:true,pendingSince:undefined}]);
});
