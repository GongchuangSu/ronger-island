import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { exportBackup, parseBackup, restoreBackup, resetRecords } from '../src/store/backup.ts';
import { DEFAULT_STATE } from '../src/store/defaults.ts';
import { keys, persist, readRaw, retryStorage, hasUnsaved } from '../src/store/storage.ts';

const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const main = structuredClone(DEFAULT_STATE);
main.settings.ai.apiKey = 'private-value';
main.settings.ai.baseUrl = 'https://custom.invalid/';
const piece = { id: 'p', shape:'arch', rot:90, x:-1,y:0,z:2,color:'#ff9900' };
const data = {
  main,
  draft:[piece],
  creations:[{id:'castle',name:'城堡',emoji:'🏰',createdAt:1,bricks:[piece]}],
  board:{size:20,theme:'beach'},
  builder:{blocks:[{id:'b',type:'flower',x:1.25,y:0,z:-2}],stock:7},
  speaking:{abc:[{method:'self',at:'2026-01-01T00:00:00.000Z'}]},
};
let records;
beforeEach(() => {
  records = new Map([['unrelated','not ours']]);
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{
    getItem: k => records.get(k) ?? null,
    setItem: (k,v) => records.set(k,v),
    removeItem: k => records.delete(k),
  }});
  for (const [id,v] of Object.entries(data)) persist(keys[id], v);
});
afterEach(() => {
  if (original) Object.defineProperty(globalThis,'localStorage',original);
  else delete globalThis.localStorage;
});

test('完整备份跨存储恢复且排除接口凭证及语音原文', () => {
  const file = exportBackup(main);
  assert.doesNotMatch(file,/private-value|custom.invalid|apiKey|transcript|audioUrl/);
  resetRecords();
  assert.deepEqual([...records], [['unrelated','not ours']]);
  restoreBackup(parseBackup(file));
  for (const id of Object.keys(data)) {
    const actual = JSON.parse(readRaw(keys[id]));
    assert.deepEqual(actual, id === 'main' ? DEFAULT_STATE : data[id]);
  }
});

test('旧版备份只更新主记录，清除密钥，跨天任务重建', () => {
  const plan = parseBackup(JSON.stringify({...main,stars:40,
    dailyQuest:{...main.dailyQuest,date:'2000-01-01',chestClaimed:true}}));
  restoreBackup(plan);
  assert.equal(plan.legacy,true);
  assert.equal(plan.main.dailyQuest.chestClaimed,false);
  assert.equal(plan.main.settings.ai.apiKey,'');
  assert.deepEqual(JSON.parse(readRaw(keys.creations)),data.creations);
  assert.equal(JSON.parse(readRaw(keys.main)).stars,40);
});

test('拒绝未知版本、超限或损坏的嵌套内容，不覆盖原记录', () => {
  const before = new Map(records);
  for (const breakData of [
    b => b.version = 99,
    b => delete b.extras.draft,
    b => b.extras.draft[0].shape = 'invalid',
    b => b.extras.speaking.abc[0].transcript = 'private',
    b => b.main.hanziProgress.日 = null,
    b => b.main.pet.ownedAccessories = {},
    b => b.main.aiStories.push({pages:[null]}),
    b => b.main.artworks.push({imageDataUrl:'invalid'}),
    b => b.main.settings.eyeCareMinutes = -2,
  ]) {
    const b = JSON.parse(exportBackup(main));
    breakData(b);
    assert.throws(() => restoreBackup(parseBackup(JSON.stringify(b))));
  }
  assert.throws(() => parseBackup(' '.repeat(16*1024*1024+1) + JSON.stringify(main)));
  assert.deepEqual(records,before);
});

test('批量写入中途失败，已更新的主记录和作品回滚', () => {
  const before = new Map(records);
  const plan = parseBackup(exportBackup(main));
  plan.main.stars = 77;
  plan.records.draft = [];
  plan.records.creations[0].name = 'larger'.repeat(400);
  const write = localStorage.setItem;
  let calls = 0;
  localStorage.setItem = (k,v) => {
    calls++;
    if (k === keys.creations) throw new Error('quota');
    write(k,v);
  };
  assert.throws(() => restoreBackup(plan), /写入失败/);
  assert.ok(calls > 2);
  assert.deepEqual(records,before);
});

test('自动保存失败可导出、可重试，显式保存失败不冒充成功', () => {
  const write = localStorage.setItem;
  localStorage.setItem = () => {throw new Error('quota');};
  assert.equal(persist(keys.draft,[]),false);
  assert.equal(hasUnsaved(),true);
  assert.equal(persist(keys.creations,[],false),false);
  const {records: pending} = parseBackup(exportBackup(main));
  assert.deepEqual(pending.draft,[]);
  assert.deepEqual(pending.creations,data.creations);
  localStorage.setItem = write;
  retryStorage();
  assert.equal(hasUnsaved(),false);
  assert.equal(records.get(keys.draft),'[]');
});

test('离屏暂停帧循环、恢复后不跳帧、绘制异常启动降级并释放监听', async t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const { runScene } = await import('../src/utils/sceneLoop.ts');
  const globals = ['document','requestAnimationFrame','cancelAnimationFrame','IntersectionObserver'];
  const saved = globals.map(key => Object.getOwnPropertyDescriptor(globalThis,key));
  let frame, observe, failed = 0, stopped = false;
  try {
    globalThis.document = new EventTarget();
    globalThis.requestAnimationFrame = fn => { frame = fn; return 1; };
    globalThis.cancelAnimationFrame = () => { frame = null; };
    globalThis.IntersectionObserver = class {
      constructor(fn) { observe = visible => fn([{isIntersecting:visible}]); }
      observe() {}
      disconnect() { stopped = true; }
    };
    const canvas = new EventTarget();
    const deltas = [];
    const stop = runScene(canvas, dt => {
      deltas.push(dt);
      if (deltas.length === 4) throw new Error('GPU unavailable');
    }, () => failed++);
    frame(100);
    frame(120);
    observe(false);
    assert.equal(frame,null);
    observe(true);
    frame(10000);
    assert.deepEqual(deltas,[0,0.02,0]);
    frame(10020);
    assert.equal(failed,1);
    assert.equal(warn.mock.callCount(),1);
    stop();
    assert.ok(stopped);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    assert.equal(failed,1);
  } finally {
    globals.forEach((key,i) => {
      if (saved[i]) Object.defineProperty(globalThis,key,saved[i]);
      else delete globalThis[key];
    });
  }
});

test('分龄与待复习记录可恢复，旧随机数学题不计固定关卡，异常日志不覆盖原数据',()=>{
  const s = structuredClone(main);
  s.solvedMathIds=['bal-rand-123','bal-1','bal-1','pat-rand-123'];
  s.settings.age=7;
  s.settings.adaptive=false;
  s.learning={history:[],pending:{'word:fish':'2026-12-31'}};
  const result = parseBackup(exportBackup(s)).main;
  assert.deepEqual(result.solvedMathIds,['bal-1']);
  assert.deepEqual(result.learning,s.learning);
  assert.equal(result.settings.age,7);
  assert.equal(result.settings.adaptive,false);
  const before = new Map(records);
  s.settings.age=8;
  assert.throws(()=>exportBackup(s));
  s.settings.age=5;
  s.learning.pending.bad='2027-01-01';
  assert.throws(()=>exportBackup(s));
  assert.deepEqual(before,records);
});

import { advanceClock, freshClock, parseClock } from '../src/utils/careClock.ts';
import { categoryBytes, clearCategory } from '../src/store/cleanup.ts';

test('迁移旧计时并隔离损坏数据，已有本机记录优先', () => {
  assert.equal(parseClock(null,'899').usedMs,899000);
  for (const raw of ['bad','null','{"usedMs":-1,"restUntil":0}']) {
    assert.deepEqual(parseClock(raw,'899'),freshClock());
  }
  const locked = {usedMs:900000,restUntil:0};
  assert.deepEqual(parseClock(JSON.stringify(locked),'10'),locked);
});

test('延迟触发只记至上限，手动锁不会自行解除，关闭限制仍记完整分钟', () => {
  const result = advanceClock(freshClock(),1800000,100,15);
  assert.deepEqual(result,{clock:{usedMs:900000,restUntil:0},minutes:15});
  assert.deepEqual(advanceClock(result.clock,90000,86400000,15),{clock:result.clock,minutes:0});
  assert.deepEqual(advanceClock(result.clock,0,101,0).clock,freshClock());
  assert.deepEqual(advanceClock(freshClock(),123400,101,0),{clock:{usedMs:3400,restUntil:null},minutes:2});
});

test('自动休息按绝对截止时间结束，期间不重复计时', () => {
  const {clock,minutes} = advanceClock(parseClock(null,'899'),1000,10000,15,10);
  assert.equal(minutes,1);
  assert.equal(clock.restUntil,610000);
  assert.deepEqual(advanceClock(clock,599999,609999,15,10),{clock,minutes:0});
  assert.deepEqual(advanceClock(clock,600000,610000,15,10),{clock:freshClock(),minutes:0});
});

test('备份保留轻量模式和休息设置，拒绝无效选项', () => {
  const sample = structuredClone(main);
  Object.assign(sample.settings,{flatMode:true,restMinutes:5});
  const raw = exportBackup(sample);
  const {settings} = parseBackup(raw).main;
  assert.equal(settings.flatMode,true);
  assert.equal(settings.restMinutes,5);
  for (const invalid of [{flatMode:1},{restMinutes:1},{restMinutes:'5'}]) {
    const backup = JSON.parse(raw);
    Object.assign(backup.main.settings,invalid);
    assert.throws(()=>parseBackup(JSON.stringify(backup)));
  }
});

test('清理自创绘本仅移除对应阅读记录，画作可独立清除', () => {
  const sample = {...main,aiStories:[{id:'custom'}],completedStories:['builtin','custom'],artworks:[{id:'art'}]};
  assert.ok(categoryBytes('stories',sample)>0);
  const next = clearCategory('stories',sample);
  assert.deepEqual(next,{...sample,aiStories:[],completedStories:['builtin']});
  assert.equal(categoryBytes('stories',next),0);
  assert.deepEqual(clearCategory('drawings',next),{...next,artworks:[]});
  assert.deepEqual(JSON.parse(readRaw(keys.main)),{...next,artworks:[]});
});

test('批量删除中途失败会回滚，重试不影响其他类别', () => {
  const before = new Map(records);
  const remove = localStorage.removeItem;
  let calls = 0;
  localStorage.removeItem = key => {
    if (++calls === 2) throw Error('blocked');
    remove(key);
  };
  assert.throws(()=>clearCategory('bricks',main),/写入失败/);
  assert.deepEqual(records,before);
  clearCategory('bricks',main);
  for (const key of [keys.creations,keys.draft,keys.board]) before.delete(key);
  assert.deepEqual(records,before);
});

test('练习自动朗读偏好随备份恢复，旧版保持默认，非法值不会覆盖记录',()=>{
  assert.equal(parseBackup(exportBackup(main)).main.settings.readPracticeAloud,undefined);
  const sample=structuredClone(main);
  sample.settings.readPracticeAloud=false;
  const file=exportBackup(sample);
  assert.equal(parseBackup(file).main.settings.readPracticeAloud,false);
  const invalid=JSON.parse(file);
  invalid.main.settings.readPracticeAloud='false';
  const before=new Map(records);
  assert.throws(()=>parseBackup(JSON.stringify(invalid)));
  assert.deepEqual(records,before);
});

test('场景首答、配对关系和待巩固题随备份恢复，拒绝缺少原题的配对',()=>{
  const s=structuredClone(main);
  const date='2026-12-31';
  const base={date,id:'theme:fish:6:english',result:'right',solved:true,review:false};
  const challenge={...base,id:'apply:fish:6:english',result:'help',paired:true};
  s.learning={history:[base,challenge],pending:{[challenge.id]:date}};
  const raw=exportBackup(s);
  assert.deepEqual(parseBackup(raw).main.learning,s.learning);
  const damaged=JSON.parse(raw);
  damaged.main.learning.history.shift();
  assert.throws(()=>parseBackup(JSON.stringify(damaged)));
});

test('汉字待订正标记可备份恢复，兼容旧记录并拒绝错误类型',()=>{
  const s=structuredClone(main);
  s.hanziProgress.日={char:'日',mastered:true,practiceCount:1,stars:3,lastPracticedAt:1,nextReviewAt:2};
  assert.deepEqual(parseBackup(exportBackup(s)).main.hanziProgress,s.hanziProgress);
  s.hanziProgress.日.reviewMissed=true;
  restoreBackup(parseBackup(exportBackup(s)));
  assert.equal(JSON.parse(readRaw(keys.main)).hanziProgress.日.reviewMissed,true);
  const bad=JSON.parse(exportBackup(s));
  bad.main.hanziProgress.日.reviewMissed='false';
  assert.throws(()=>parseBackup(JSON.stringify(bad)));
});

test('切换后旧标签的延迟写入仍留在原档案，所有扩展存档与护眼时钟相互隔离',async()=>{
  const first = await import('../src/store/storage.ts?first');
  records.set('ronger_active_profile_v1','2');
  const second = await import('../src/store/storage.ts?second');
  assert.equal(first.profile,1);
  assert.equal(second.profile,2);
  for (const [id,key] of Object.entries(first.keys)) {
    assert.equal(key,keys[id]);
    second.persist(second.keys[id],{owner:2});
    first.persist(key,{owner:1});
    assert.equal(JSON.parse(readRaw(key)).owner,1);
    assert.equal(JSON.parse(readRaw(second.keys[id])).owner,2);
  }
  assert.notEqual(first.scoped('ronger_care_clock_v2'),second.scoped('ronger_care_clock_v2'));
  second.replaceRecords(Object.fromEntries(Object.keys(second.keys).map(id=>[id,null])));
  assert.equal(JSON.parse(readRaw(first.keys.main)).owner,1);
  assert.equal(readRaw(second.keys.main),null);
  records.set('ronger_active_profile_v1','invalid');
  assert.equal((await import('../src/store/storage.ts?invalid')).profile,1);
});

import { bedtimeDeadline, isBedtime, nextBedtimeChange } from '../src/utils/bedtime.ts';

test('夜间临时解锁可跨午夜，最晚在早上 7 点结束，白天不能预先授权',()=>{
  const at = time=>new Date('2027-01-01T'+time+':00');
  assert.equal(bedtimeDeadline(at('20:59'),10),0);
  assert.equal(bedtimeDeadline(at('21:00'),10),at('21:10').getTime());
  assert.equal(bedtimeDeadline(at('23:50'),30),Date.parse('2027-01-02T00:20:00'));
  assert.equal(bedtimeDeadline(at('06:58'),10),at('07:00').getTime());
  assert.equal(bedtimeDeadline(at('07:00'),30),0);
});

test('按本地时间在 21 点至次日 7 点休息，边界跨年且不修改传入的时间',()=>{
  for(const [time, locked, next] of [
    ['2026-12-31T20:59:59.999',false,'2026-12-31T21:00:00'],
    ['2026-12-31T21:00:00',true,'2027-01-01T07:00:00'],
    ['2027-01-01T00:00:00',true,'2027-01-01T07:00:00'],
    ['2027-01-01T06:59:59.999',true,'2027-01-01T07:00:00'],
    ['2027-01-01T07:00:00',false,'2027-01-01T21:00:00'],
  ]) {
    const now=new Date(time);
    assert.equal(isBedtime(now),locked);
    assert.equal(nextBedtimeChange(now), Date.parse(next)-Date.parse(time));
    assert.equal(now.getTime(),Date.parse(time));
  }
});

test('护眼 40 分钟边界和跨刷新计时',()=>{
  const limit=DEFAULT_STATE.settings.eyeCareMinutes;
  assert.equal(limit,40);
  const saved=advanceClock(freshClock(),2399999,0,limit).clock;
  assert.equal(saved.restUntil,null);
  assert.equal(advanceClock(parseClock(JSON.stringify(saved),null),1,1,limit).clock.restUntil,0);
  assert.equal(parseClock(null,'2399').usedMs,2399000);
});
