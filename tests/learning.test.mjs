import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateCalcProblem, generateRandomBalance, generateRandomPattern } from '../src/data/mathData.ts';
import { completeLesson, reviewCharacter } from '../src/utils/hanziProgress.ts';
import { getSpeakingStats } from '../src/utils/voiceRecorder.ts';

const day = 86_400_000;

test('首次掌握与间隔复习，重复提交不能改变排期', () => {
  let progress = completeLesson('日', undefined, 100);
  assert.equal(progress.nextReviewAt, 100 + day);
  assert.equal(progress.practiceCount, 1);
  assert.equal(progress.mastered, true);
  assert.equal(completeLesson('日', progress, 200), progress);
  for (const days of [3, 7, 14, 14]) {
    const due = progress.nextReviewAt;
    const next = reviewCharacter(progress, true, due);
    assert.equal(next.nextReviewAt, due + days * day);
    assert.equal(next.practiceCount, progress.practiceCount + 1);
    assert.equal(reviewCharacter(next, true, due), next);
    progress = next;
  }
});

test('旧存档兼容，答错重试后缩短间隔，累计次数保留', () => {
  const old = { char: '月', mastered: true, practiceCount: 2, nextReviewAt: 100 };
  assert.equal(reviewCharacter(old, true, 100).nextReviewAt, 100 + 7 * day);
  const retry = reviewCharacter(old, false, 100);
  assert.equal(retry.practiceCount, 3);
  assert.equal(retry.nextReviewAt, 100 + day);
  assert.equal(reviewCharacter(retry, true, retry.nextReviewAt).nextReviewAt, 100 + 4 * day);
});

test('填符号所有操作数和候选目标都只有一个数学上成立的选项', (t) => {
  const random = t.mock.method(Math, 'random', () => 0);
  for (let a = 6; a <= 12; a++) for (let b = 2; b <= 6; b++) for (let c = 1; c <= 4; c++) {
    // Four equal bins also cover lists reduced to one, two or three choices.
    for (const pick of [0, 0.25, 0.5, 0.99]) {
      const draws = [(a - 6 + 0.5) / 7, (b - 2 + 0.5) / 5, (c - 1 + 0.5) / 4, pick];
      random.mock.mockImplementation(() => draws.shift() ?? 0);
      const q = generateCalcProblem('fillSign');
      const [x, y, z, target] = q.expression.match(/\d+/g).map(Number);
      assert.deepEqual([x, y, z], [a, b, c]);
      assert.equal(new Set(q.options.map(o => o.value)).size, 4);
      const correct = q.options.filter(({ value }) => {
        const [s, u] = value.split(' 和 ');
        return x + (s === '+' ? y : -y) + (u === '+' ? z : -z) === target;
      });
      assert.deepEqual(correct.map(o => o.value), [q.answer], q.expression);
    }
  }
});

test('随机题选项不重复，答案覆盖所有位置，基础减法适合破十法', (t) => {
  let seed = 42;
  t.mock.method(Math, 'random', () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  });
  const positions = new Map();
  for (let i = 0; i < 1000; i++) {
    for (const q of [generateRandomBalance(), generateRandomPattern(), generateCalcProblem('basic20')]) {
      const key = q.level ?? q.tier;
      const values = q.options.map(o => o.value ?? o);
      assert.equal(new Set(values).size, values.length);
      assert.ok(values.includes(q.answer));
      if (!positions.has(key)) positions.set(key, new Set());
      positions.get(key).add(values.indexOf(q.answer));
      if (q.sequence) assert.ok(q.sequence.every(n => n === null || Number(n) >= 0));
      if (q.expression) {
        const [a, op, b] = q.expression.split(' ');
        if (op === '-') assert.ok(Number(a) > 10 && Number(q.answer) < 10);
        assert.equal(Number(q.answer), Number(a) + (op === '-' ? -Number(b) : Number(b)));
      }
    }
  }
  assert.equal(positions.size, 5);
  for (const [key, seen] of positions) assert.equal(seen.size, key === 'basic20' ? 4 : 3, key);
});

test('本机自评不计入识别通过或图卡', () => {
  const steps = ['voice', 'self', 'picture'].map(method => ({ method }));
  assert.deepEqual(getSpeakingStats({ demo: steps }), {
    voiceSteps: 1, selfSteps: 1, pictureSteps: 1, completedRounds: 1, totalSteps: 3,
  });
});

import { getTodayLifeTask, LIFE_TASKS } from '../src/data/lifeTasksData.ts';

test('生活任务按本地日期键跨年轮换，每轮不重样',()=>{
  const task=i=>getTodayLifeTask(new Date(Date.UTC(2026,11,30+i)).toISOString().slice(0,10)).id;
  assert.equal(new Set(LIFE_TASKS.map((_,i)=>task(i))).size,LIFE_TASKS.length);
  assert.equal(task(0),task(LIFE_TASKS.length));
  assert.equal(task(2),getTodayLifeTask('2027-01-01').id);
});

import { markReviewMiss, hanziSchedule } from '../src/utils/hanziProgress.ts';

test('到期答错只记一次，重开后订正从一天重新排期',()=>{
  const item=completeLesson('日',undefined,0);
  assert.equal(markReviewMiss(item,day-1),item);
  const missed=markReviewMiss(item,day);
  assert.equal(markReviewMiss(missed,day+1),missed);
  assert.equal(missed.practiceCount,1);
  assert.equal(missed.nextReviewAt,day);
  const fixed=reviewCharacter(JSON.parse(JSON.stringify(missed)),true,day*2);
  assert.equal(fixed.nextReviewAt,day*3);
  assert.equal(fixed.reviewMissed,undefined);
  assert.equal(reviewCharacter(fixed,true,day*3).nextReviewAt,day*6);
});

test('待订正字在最前，其余按到期先后，同一时间保持字表顺序',()=>{
  const items=Array.from('日月山火田水土').map(char=>({char}));
  const progress=Object.fromEntries(items.slice(0,6).map(({char},i)=>[char,{
    char,mastered:true,nextReviewAt:[20,10,10,30,50,40][i],reviewMissed:char==='火',
  }]));
  const schedule=hanziSchedule(items,progress,30);
  assert.equal(schedule.due.map(x=>x.char).join(''),'火月山日');
  assert.equal(schedule.upcoming.map(x=>x.char).join(''),'水田');
  assert.deepEqual(schedule.mastered,items.slice(0,6));
});
