import { daytimeZone } from '../scripts/daytime.mjs';
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

let browser, server;
before(async () => {
  server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => {
  await browser?.close();
  await server?.close();
});

const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
const state = page => page.evaluate(() => JSON.parse(localStorage.ronger_island_state_v1));
const day = 86_400_000;

async function openApp(t, chars = [], gpu = false, {measureResources = false} = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: measureResources ? daytimeZone : undefined });
  // Keep review dates aligned with the test runner. Resource tests need native performance entries.
  if (!measureResources) await page.clock.install({time: new Date(new Date().setHours(12, 0, 0, 0))});
  const errors = [];
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(7000);
  await page.addInitScript(({ chars, gpu }) => {
    // Keep the tests independent of the runner's GPU and microphone.
    if (!gpu) Object.defineProperty(window, 'WebGLRenderingContext', { value: undefined });
    window.calls = { mic: 0, recognize: 0, stop: 0 };
    window.SpeechRecognition = class {
      start() { window.calls.recognize++; window.rec = this; }
      stop() { window.calls.stop++; }
    };
    navigator.mediaDevices.getUserMedia = async () => {
      window.calls.mic++;
      throw new Error('permission denied');
    };
    if (!localStorage.ronger_island_state_v1) {
      const hanziProgress = Object.fromEntries(chars.map(char => [char, {
        char, mastered: true, stars: 3, practiceCount: 1, nextReviewAt: 1, lastPracticedAt: 0,
      }]));
      localStorage.ronger_island_state_v1 = JSON.stringify({ stars: 12, hanziProgress });
    }
  }, { chars, gpu });
  await page.goto(server.resolvedUrls.local[0]);
  await button(page, '开启今天的岛屿探险').waitFor();
  assert.match(await page.title(), /绒耳奇幻岛/);
  return page;
}

test('跳步不能获取掌握记录，听辨、配对与真实描红后才能领取', async t => {
  const page = await openApp(t);
  const btn = name => button(page, name);
  await btn('汉字岛').click();
  await btn(/数字魔法岛/).click();
  await page.getByText('一', { exact: true }).click();
  await btn('4. 趣写').click();
  if (process.env.QA_SCREENSHOTS) {
    await page.getByText(/沿着浅灰色笔画/).waitFor();
    await page.screenshot({ path: process.env.QA_SCREENSHOTS + '/lesson.jpg', animations: 'disabled' });
  }
  await btn('去完成趣听').click();
  assert.deepEqual((await state(page)).hanziProgress, {});
  await btn(/^(?!一)\p{Script=Han}$/u).click();
  await btn('一').click();
  await btn(/再听一次，独立找出汉字/).click();
  await btn('一').click();
  await btn(/下一关配对/).click();
  await btn(/1️⃣/).click();
  await btn(/去米字格描红/).click();
  await page.getByText(/沿着浅灰色笔画/).waitFor();
  assert.ok(await btn(/描完这个字/).isDisabled());
  const svg = page.locator('.mizige-grid svg').first();
  await svg.scrollIntoViewIfNeeded();
  const box = await svg.boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 45, y + 5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 45, y - 4, { steps: 20 });
  await page.mouse.up();
  await btn(/领取 3 颗/).click();
  await btn(/回到汉字地图/).waitFor();
  const result = await state(page);
  assert.equal(result.stars, 15);
  assert.equal(result.hanziProgress.一.mastered, true);
  assert.equal(result.dailyQuest.hanziDone, true);
});

test('复习题单固定，答错重试、双击、刷新与自由练习均不重复结算', async t => {
  const page = await openApp(t, ['日', '月']);
  const btn = name => button(page, name);
  await btn('汉字岛').click();
  await btn(/复习泡泡/).click();
  await btn(/^(?!日)\p{Script=Han}$/u).click();
  await btn('日').dblclick();
  await page.getByText('复习进度 2 / 2').waitFor();
  assert.equal((await state(page)).stars, 12);
  await btn('月').dblclick();
  await btn(/自由练习/).waitFor();
  const result = await state(page);
  assert.equal(result.stars, 16);
  for (const [char, days] of [['日', 1], ['月', 3]]) {
    const h = result.hanziProgress[char];
    assert.equal(h.practiceCount, 2);
    assert.equal(h.nextReviewAt - h.lastPracticedAt, days * day);
  }
  await page.reload();
  await btn('汉字岛').click();
  // Free practice shuffles the two targets. Either can also appear as a distractor.
  async function solveFreeQuestion() {
    const candidate = page.getByRole('button', { name: /^[日月]$/ }).first();
    await candidate.click();
    if (await candidate.isEnabled()) {
      await page.getByRole('button', { name: /^[日月]$/ }).last().click();
    }
  }
  await btn(/自由练习/).click();
  await solveFreeQuestion();
  await btn('返回汉字岛').click();
  await btn(/自由练习/).click();
  await solveFreeQuestion();
  await page.getByText('自由练习 2 / 2').waitFor();
  await solveFreeQuestion();
  await btn(/自由练习（不计星）/).waitFor();
  assert.equal((await state(page)).stars, 16);
  assert.deepEqual((await state(page)).hanziProgress, result.hanziProgress);
});

test('剧场拒绝授权不启动识别，拼读每次先确认并在退出时停用', async t => {
  const page = await openApp(t);
  const btn = name => button(page, name);
  const calls = () => page.evaluate(() => window.calls);
  await btn('英语角').click();
  await btn('点击开口说英语').click();
  if (process.env.QA_SCREENSHOTS) {
    await page.getByRole('dialog').waitFor();
    await page.screenshot({ path: process.env.QA_SCREENSHOTS + '/consent.jpg' });
  }
  await btn(/先玩图卡模式/).click();
  assert.deepEqual(await calls(), { mic: 0, recognize: 0, stop: 0 });
  await btn('点击开口说英语').click();
  await btn(/家长同意使用浏览器识别/).click();
  await page.getByText(/麦克风不可用/).waitFor();
  assert.deepEqual(await calls(), { mic: 1, recognize: 0, stop: 0 });
  await btn(/自然拼读/).click();
  await btn('大声跟读').click();
  await btn(/自己跟读/).click();
  assert.equal((await calls()).recognize, 0);
  await btn('大声跟读').click();
  await btn(/家长同意使用浏览器识别/).click();
  assert.equal((await calls()).recognize, 1);
  await btn(/主题单词/).click();
  assert.equal((await calls()).stop, 1);
  assert.equal((await state(page)).stars, 12);
});

test('本机回听使用合成音轨，不启动浏览器识别，确认后只记自评', async t => {
  const page = await openApp(t);
  const btn = name => button(page, name);
  await page.evaluate(() => {
    const ctx = new AudioContext();
    const stream = ctx.createMediaStreamDestination().stream;
    window.track = stream.getAudioTracks()[0];
    navigator.mediaDevices.getUserMedia = async () => stream;
  });
  await btn('英语角').click();
  await btn('点击开口说英语').click();
  await btn(/家长同意仅本机录音/).click();
  await btn(/说完点这里/).waitFor();
  await page.waitForTimeout(800);
  await btn(/说完点这里/).click();
  await btn(/自评完成/).click();
  await page.getByText(/🎧 自评 1/).waitFor();
  assert.equal(await page.evaluate(() => window.calls.recognize), 0);
  assert.equal(await page.evaluate(() => window.track.readyState), 'ended');
  const progress = await page.evaluate(() => JSON.parse(localStorage.ronger_speaking_theater_v1));
  assert.equal(Object.values(progress)[0][0].method, 'self');
});

test('离开后才获准的麦克风立即释放，不支持识别时不虚报成功', async t => {
  const page = await openApp(t);
  const btn = name => button(page, name);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => new Promise(resolve => {
      window.grant = () => resolve({ getTracks: () => [{ stop: () => window.calls.stop++ }] });
    });
  });
  await btn('英语角').click();
  await btn('点击开口说英语').click();
  await btn(/家长同意使用浏览器识别/).click();
  await btn(/自然拼读/).click();
  await page.evaluate(() => {
    window.grant();
    window.SpeechRecognition = window.webkitSpeechRecognition = undefined;
  });
  await btn('大声跟读').click();
  await page.getByText(/这次不开麦/).waitFor();
  assert.deepEqual(await page.evaluate(() => window.calls), { mic: 0, recognize: 0, stop: 1 });
  assert.equal((await state(page)).stars, 12);
});

async function parents(page) {
  await button(page, '家长中心').click();
  const question = await page.getByText(/^\d+ × \d+ = \?$/).innerText();
  const [a, b] = question.match(/\d+/g).map(Number);
  await page.getByPlaceholder('请输入正确答案').fill(String(a*b));
  await button(page, '验证并进入家长中心').click();
  await button(page, '导出进度 JSON').waitFor();
}

test('首页按需加载，WebGL 不可用时可阅读图纸、切换步骤并返回', async t => {
  const page = await openApp(t, [], false, {measureResources:true});
  if (process.env.QA_SCREENSHOTS) {
    await page.screenshot({ path: process.env.QA_SCREENSHOTS + '/home2d.jpg', animations: 'disabled' });
  }
  const scripts = await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name));
  assert.ok(!scripts.some(url => /OrbitControls|IslandMap3D|BrickIsland|HanziIsland/.test(url)));
  await button(page, '开启 3D 漫游').click();
  await page.getByText(/3D 暂不可用/).waitFor();
  await button(page, '积木岛').click();
  await page.getByText('积木岛 · 平面图纸').waitFor();
  await button(page, '下一步').click();
  await page.getByRole('heading', { name: /第 2 / }).waitFor();
  if (process.env.QA_SCREENSHOTS) await page.screenshot({ path: process.env.QA_SCREENSHOTS + '/guide.jpg' });
  await button(page, '返回奇幻岛').click();
  await button(page, '开启今天的岛屿探险').waitFor();
});

test('家长备份下载、取消覆盖、跨模块恢复、清空和刷新', async t => {
  const page = await openApp(t, ['日']);
  await page.evaluate(() => {
    localStorage.ronger_brick_board_prefs_v1 = JSON.stringify({size:16,theme:'space'});
    localStorage.ronger_speaking_theater_v1 = JSON.stringify({demo:[{method:'self',at:new Date().toISOString()}]});
    localStorage.unrelated = 'keep';
  });
  await parents(page);
  await page.getByLabel('API Key',{exact:true}).fill('dummy-test-value');
  const download = page.waitForEvent('download');
  await button(page, '导出进度 JSON').click();
  const file = await (await download).path();
  const input = page.locator('input[type=file]');
  const confirm = (ok) => page.once('dialog', dialog => ok ? dialog.accept() : dialog.dismiss());
  confirm(true);
  await button(page, '重置进度').click();
  await page.getByText(/已清空学习记录/).waitFor();
  assert.equal(await page.evaluate(() => localStorage.ronger_brick_board_prefs_v1), undefined);
  assert.equal(await page.getByLabel('API Key',{exact:true}).inputValue(),'');
  const cancelled = page.waitForEvent('dialog');
  confirm(false);
  await input.setInputFiles(file);
  await cancelled;
  await page.waitForFunction(() => !localStorage.ronger_island_state_v1);
  confirm(true);
  await input.setInputFiles(file);
  await page.getByText(/已成功恢复/).waitFor();
  await page.reload();
  const restored = await state(page);
  assert.equal(restored.hanziProgress.日.mastered, true);
  assert.equal(restored.settings.ai.apiKey, '');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.ronger_brick_board_prefs_v1).theme), 'space');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.ronger_speaking_theater_v1).demo[0].method), 'self');
  assert.equal(await page.evaluate(() => localStorage.unrelated), 'keep');
});

test('写入失败可见，重试后保留新进度', async t => {
  const page = await openApp(t);
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, data) {
      if (key === 'ronger_island_state_v1' && !window.allowWrite) throw new DOMException('Full','QuotaExceededError');
      return write.call(this, key, data);
    };
  });
  await button(page, /我完成啦/).click();
  await page.getByText(/部分进度未保存/).waitFor();
  assert.equal((await state(page)).stars, 12);
  await page.evaluate(() => { window.allowWrite = true; });
  await button(page, '重试保存').click();
  assert.equal((await state(page)).stars, 17);
});

test('离线启动、下载内置课程、断网加载新课程及音频分段', { timeout: 180000 }, async t => {
  const page = await openApp(t);
  await parents(page);
  await page.getByText('首页已可离线启动').waitFor({timeout:20000});
  await page.context().setOffline(true);
  await page.reload();
  await button(page, '开启今天的岛屿探险').waitFor();
  await button(page,'开启今天的岛屿探险').click();
  await button(page,/看提示/).waitFor();
  await page.context().setOffline(false);
  await parents(page);
  const progress=page.getByRole('progressbar',{name:'离线课程已缓存字节'});
  await button(page, /下载离线课程/).click();
  await page.waitForFunction(()=>document.querySelector('#offline-lessons progress')?.value>0);
  await button(page,'暂停下载').click();
  await page.getByText(/下载已暂停/).waitFor();
  const saved=await progress.evaluate(p=>p.value);
  assert.ok(saved>0 && saved<await progress.evaluate(p=>p.max));
  const count=await page.locator('#offline-lessons').getByText(/^[0-9]+ \/ [0-9]+ 项$/).innerText();
  await page.context().setOffline(true);
  await page.reload();
  await parents(page);
  await page.getByText(/下载已暂停/).waitFor();
  assert.equal(await progress.evaluate(p=>p.value),saved);
  await page.locator('#offline-lessons').getByText(count,{exact:true}).waitFor();
  assert.ok(await button(page,'继续下载').isDisabled());
  await page.context().setOffline(false);
  await button(page,'继续下载').click();
  await page.getByText(/内置课程已可离线使用|缓存失败/).waitFor({ timeout: 145000 });
  await page.getByText('内置课程已可离线使用').waitFor();
  if (process.env.QA_SCREENSHOTS) {
    await page.getByRole('heading', { name:'离线课程', exact:true }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.QA_SCREENSHOTS + '/offline.jpg' });
  }
  await page.context().setOffline(true);
  await page.reload();
  await button(page, '汉字岛').click();
  await page.getByText('日', { exact: true }).click();
  await button(page, '4. 趣写').click();
  await page.getByText(/沿着浅灰色笔画/).waitFor();
  const range = await page.evaluate(async () => {
    const audio = (await (await caches.open((await caches.keys()).find(k => k.endsWith(':courses')))).keys()).find(r => r.url.endsWith('.m4a'));
    const r = await fetch(audio.url, { headers: { Range: 'bytes=1-12' } });
    return [r.status, (await r.arrayBuffer()).byteLength];
  });
  assert.deepEqual(range,[206,12]);
  await page.reload();
  await button(page,'故事屋').click();
  await button(page,'逐句跟读').click();
  const first=clipFor(storyLines(BUILTIN_STORIES[0],BUILTIN_STORIES[0].pages[0])[0]);
  const heard=page.waitForResponse(r=>r.url().endsWith('/'+first) && r.fromServiceWorker());
  await button(page,/开始跟读/).click();
  assert.ok((await heard).ok());
  await page.reload();
  await parents(page);
  page.once('dialog', dialog => dialog.accept());
  await button(page, '删除课程缓存').click();
  await page.getByText('首页已可离线启动').waitFor();
  await page.reload();
  await button(page, '开启今天的岛屿探险').waitFor();
});

test('护眼锁同一标签页刷新后保留', async t => {
  const page = await openApp(t);
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.ronger_island_state_v1);
    state.settings = { eyeCareMinutes: 15 };
    localStorage.ronger_island_state_v1 = JSON.stringify(state);
  });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('testTimer')) {
      sessionStorage.testTimer = 'seeded';
      localStorage.removeItem('ronger_care_clock_v2');
      sessionStorage.ronger_session_seconds = '899';
    }
  });
  await page.reload();
  await page.getByText('护眼休息时间到啦').waitFor();
  await page.reload();
  await page.getByText('护眼休息时间到啦').waitFor();
  await page.setViewportSize({width:320,height:480});
  await button(page,'家长解锁继续使用').click();
  const dialog = page.getByRole('dialog',{name:'护眼休息'});
  const timer = dialog.getByRole('timer',{name:'答题倒计时'});
  assert.equal(await timer.innerText(),'剩余 10 秒');
  await page.clock.fastForward(10000);
  await dialog.getByText(/验证超时/).waitFor();
  assert.equal(await dialog.getByRole('spinbutton').count(),0);
  await button(page,'家长解锁继续使用').click();
  const [,a,b] = (await dialog.innerText()).match(/(\d+) × (\d+)/);
  const input = dialog.getByRole('spinbutton');
  await input.fill('0');
  await button(page,'解锁').click();
  await dialog.getByText(/答案不对/).waitFor();
  await input.fill(String(a*b));
  await button(page,'解锁').click();
  await dialog.waitFor({state:'detached'});
  await page.reload();
  await button(page,'开启今天的岛屿探险').waitFor();
  assert.equal(Object.values((await state(page)).dailyMinutes).reduce((a,b) => a+b,0), 1);
});

test('实际 3D 地图和积木场景可挂载，上下文丢失后可继续操作', async t => {
  const page = await openApp(t, [], true);
  if (!await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) {
    t.skip('当前 Chrome 没有 WebGL 2');
    return;
  }
  page.setDefaultTimeout(18000);
  await button(page, '开启 3D 漫游').click();
  const canvas = page.locator('main canvas[data-engine]').first();
  await canvas.waitFor();
  await canvas.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  if (process.env.QA_SCREENSHOTS) await page.screenshot({path: process.env.QA_SCREENSHOTS + '/map3d.jpg'});
  await canvas.dispatchEvent('webglcontextlost');
  await page.getByText(/3D 暂不可用/).waitFor();
  await button(page, '积木岛').click();
  await canvas.waitFor();
  await page.waitForTimeout(400);
  await canvas.dispatchEvent('webglcontextlost');
  await page.getByText('积木岛 · 平面图纸').waitFor();
  await button(page, '重试 3D').click();
  await canvas.waitFor();
});

test('主记录损坏后不白屏、不覆盖，家长可以恢复', async t => {
  const page = await openApp(t);
  await page.evaluate(() => { localStorage.ronger_island_state_v1 = '{"hanziProgress":{"日":null}}'; });
  await page.reload();
  await page.getByText(/部分记录无法读取/).waitFor();
  await button(page, /我完成啦/).click();
  assert.deepEqual(await state(page), {hanziProgress:{日:null}});
  await parents(page);
  page.once('dialog', dialog => dialog.accept());
  await button(page, '重置进度').click();
  await page.getByText(/已清空学习记录/).waitFor();
  assert.equal(await page.getByText(/部分记录无法读取/).count(), 0);
});

import { cards } from '../src/data/practice.ts';
import { planFor } from '../src/utils/learning.ts';

test('分龄计划可续做、宝箱只发一次、家长查看报告并隔天复测', async t => {
  const page = await openApp(t);
  const btn = name=>button(page,name);
  await parents(page);
  await btn('5 岁').click();
  await page.getByLabel('自动调整难度').uncheck();
  await btn('奇幻岛').click();
  const initial = await state(page);
  assert.equal(initial.settings.age,5);
  assert.equal(initial.settings.adaptive,false);
  const {ids} = planFor(initial);
  assert.equal(ids.length,3);
  await btn('开启今天的岛屿探险').click();
  for (const [i,id] of ids.entries()) {
    const card = cards.get(id);
    await page.getByText(card.prompt,{exact:true}).waitFor();
    if (i===0) {
      if (process.env.QA_SCREENSHOTS) await page.screenshot({path:process.env.QA_SCREENSHOTS+'/practice.jpg'});
      await btn(card.choices.find(v=>v!==card.answer)).click();
      await page.getByText(/再想一想/).waitFor();
      assert.equal((await state(page)).dailyQuest.hanziDone,false);
    }
    if (i===1) {
      await btn(/看提示/).click();
      await page.getByText(card.hint,{exact:true}).waitFor();
      await page.reload();
      await btn(/继续练习/).click();
    }
    await btn(card.answer).click();
    if (i===0) {
      await btn('下一题').waitFor();
      await page.reload();
      await btn(/继续练习/).click();
    } else await btn(i===2?'完成练习':'下一题').click();
  }
  await btn('打开今日大宝箱 (+10 星)').click();
  await page.getByText('今日大宝箱已领取！',{exact:true}).waitFor();
  const saved = await state(page);
  assert.equal(saved.stars,initial.stars+10);
  assert.deepEqual(saved.hanziProgress,{});
  assert.deepEqual(saved.learning.history.map(a=>a.result),['wrong','help','right']);
  await page.reload();
  await btn('去萌宠小屋奖励绒绒').waitFor();
  assert.equal(await btn('打开今日大宝箱 (+10 星)').count(),0);
  await page.evaluate(()=>{
    const s = JSON.parse(localStorage.ronger_island_state_v1);
    const yesterday = new Date(Date.parse(s.dailyQuest.date)-86400000).toISOString().slice(0,10);
    for (const a of s.learning.history) a.date=yesterday;
    for (const id of Object.keys(s.learning.pending)) s.learning.pending[id]=yesterday;
    s.dailyQuest.date=yesterday;
    localStorage.ronger_island_state_v1=JSON.stringify(s);
  });
  await page.reload();
  await parents(page);
  await page.getByText('首次答错 1，当天订正 1').waitFor();
  await page.getByText('提示后首次答对 1').waitFor();
  if (process.env.QA_SCREENSHOTS) await page.screenshot({path:process.env.QA_SCREENSHOTS+'/report.jpg'});
  await btn(/开始隔天复测/).click();
  await btn(cards.get(ids[0]).answer).click();
  await btn('下一题').click();
  await btn(cards.get(ids[1]).answer).click();
  await btn('完成练习').click();
  const next = await state(page);
  assert.deepEqual(next.learning.pending,{});
  assert.equal(next.dailyQuest.chestClaimed,false);
  assert.equal(next.stars,saved.stars);
  await parents(page);
  await page.getByText(/隔天复测独立答对 2\/2/).waitFor();
});

test('数学岛答错后可在首页订正原题，订正不伪造关卡和星星',async t=>{
  const page = await openApp(t);
  const btn = name=>button(page,name);
  await btn('数学岛').click();
  await btn(/魔法天平/).click();
  await btn('3 颗').click();
  await btn('奇幻岛').click();
  await btn(/错题再练/).click();
  await page.getByText('🍎🍎 = ？颗 🍓',{exact:true}).waitFor();
  await btn('4 颗').click();
  await btn('完成练习').click();
  const s = await state(page);
  assert.equal(s.learning.history.length,1);
  assert.equal(s.learning.history[0].result,'wrong');
  assert.equal(s.learning.history[0].solved,true);
  assert.equal(s.learning.pending['math:bal-1'],s.dailyQuest.date);
  assert.equal(s.dailyQuest.mathDone,false);
  assert.deepEqual(s.solvedMathIds,[]);
  assert.equal(s.stars,12);
});

test('跨日回到前台会退出旧题单，清除昨日进度并保留复测',async t=>{
  const page = await openApp(t);
  await button(page,'开启今天的岛屿探险').click();
  await button(page,/看提示/).click();
  const old = await state(page);
  const id = old.dailyQuest.hints[0];
  await button(page,cards.get(id).answer).click();
  await button(page,'下一题').waitFor();
  assert.equal((await state(page)).dailyQuest.hanziDone,true);
  const tomorrow = await page.evaluate(()=>{
    const d = new Date();
    d.setDate(d.getDate()+1);
    d.setHours(12,0,0,0);
    return d.getTime();
  });
  await page.clock.setFixedTime(tomorrow);
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await button(page,'先复习 1 题').waitFor();
  const current = await state(page);
  assert.notEqual(current.dailyQuest.date,old.dailyQuest.date);
  assert.equal(current.dailyQuest.hanziDone,false);
  assert.equal(current.dailyQuest.hints,undefined);
  assert.deepEqual(planFor(current).reviews,[id]);
});

import { BUILTIN_STORIES } from '../src/data/storyData.ts';

test('家长审核前不发布，切换接口清空密钥，旧密钥不保留，默认匿名且可丢弃', async t => {
  const page = await openApp(t, ['爱']);
  const btn = name => button(page, name);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.ronger_island_state_v1);
    s.settings = { childName: '不应出现在请求中', ai: { apiKey: 'obsolete-key' } };
    localStorage.ronger_island_state_v1 = JSON.stringify(s);
  });
  await page.reload();
  await btn('故事屋').click();
  await btn('家长创作绘本').click();
  await btn('验证并进入家长中心').waitFor();
  assert.equal(await page.getByLabel('API Key').count(), 0);
  assert.equal((await state(page)).settings.ai.apiKey, '');
  await btn('奇幻岛').click();
  await parents(page);
  const key = page.getByLabel('API Key', {exact:true});
  await key.fill('test-only-key');
  await page.getByLabel('服务商').selectOption('gemini');
  assert.equal(await key.inputValue(), '');
  await page.getByLabel('服务商').selectOption('openai');
  await key.fill('test-only-key');
  await page.getByLabel('接口地址').fill('https://example.invalid/v1');
  assert.equal(await key.inputValue(), '');
  await key.fill('test-only-key');
  assert.ok(!JSON.stringify(await state(page)).includes('test-only-key'));
  const requests = [];
  const book = {...BUILTIN_STORIES[0], title:'模拟的森林冒险'};
  await page.route('https://example.invalid/**', async route => {
    requests.push(route.request().postData());
    const result = requests.length === 1 ? {...book, pages:[]} : book;
    await route.fulfill({json:{choices:[{message:{content:JSON.stringify(result)}}]}});
  });
  const create = btn('确认发送，生成草稿');
  await create.click();
  await page.getByText(/请求失败或绘本内容不完整/).waitFor();
  assert.equal((await state(page)).aiStories.length, 0);
  assert.doesNotMatch(requests[0], /不应出现在请求中|hanziProgress|爱、/);
  assert.match(requests[0], /日、月、水、火、山、花/);
  await page.getByLabel(/使用已掌握的汉字/).check();
  await create.click();
  await btn('丢弃草稿').waitFor();
  if (process.env.QA_SCREENSHOTS) {
    await page.locator('#story-workshop').scrollIntoViewIfNeeded();
    await page.screenshot({path:process.env.QA_SCREENSHOTS+'/story-preview.jpg'});
  }
  assert.match(requests[1], /这些汉字：爱。/);
  assert.equal((await state(page)).aiStories.length, 0);
  await btn('丢弃草稿').click();
  assert.equal((await state(page)).aiStories.length, 0);
  await create.click();
  await btn('审核通过，加入故事屋').click();
  await page.getByText('已加入故事屋。').waitFor();
  assert.equal((await state(page)).aiStories.length, 1);
  await btn('去故事屋阅读').click();
  await page.getByText(book.title,{exact:true}).waitFor();
  await parents(page);
  assert.equal(await key.inputValue(), '');
});

test('取消生成后不接收迟到的草稿，家长帮助刷新后仍计入报告',async t=>{
  const page = await openApp(t);
  const btn = name=>button(page,name);
  await btn('开启今天的岛屿探险').click();
  await btn('家长帮了我').click();
  await btn('已记录家长帮助').waitFor();
  await page.reload();
  await btn('开启今天的岛屿探险').click();
  await btn('已记录家长帮助').waitFor();
  const current = await state(page);
  await btn(cards.get(current.dailyQuest.assisted[0]).answer).click();
  await btn('下一题').waitFor();
  await parents(page);
  await page.getByText(/自报家长帮助 1 题/).waitFor();
  let release;
  const paused = new Promise(resolve => { release = resolve; });
  await page.route('https://example.invalid/**',async route=>{
    await paused;
    await route.fulfill({json:{choices:[{message:{content:JSON.stringify(BUILTIN_STORIES[0])}}]}}).catch(()=>{});
  });
  await page.getByLabel('接口地址').fill('https://example.invalid/v1');
  await page.getByLabel('API Key',{exact:true}).fill('test-only-key');
  const sent = page.waitForRequest('https://example.invalid/**');
  await btn('确认发送，生成草稿').click();
  await sent;
  await btn('取消生成').click();
  release();
  await page.getByText('已取消，未保存。').waitFor();
  assert.equal((await state(page)).aiStories.length,0);
});

test('可缩放，窄屏导航触控区域和各尺寸首页无横向溢出',async t=>{
  const page=await openApp(t);
  assert.doesNotMatch(await page.locator('meta[name=viewport]').getAttribute('content'), /user-scalable=no|maximum-scale/);
  for (const width of [320,375,390,768,1024,1440]) {
    await page.setViewportSize({width,height:844});
    const overflow = await page.evaluate(()=>document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow<=0, width+'px 溢出 '+overflow);
    if(width<1024) {
      const areas=await page.getByRole('navigation',{name:'移动端导航'}).locator('button').evaluateAll(items=>items.map(b=>[b.offsetWidth,b.offsetHeight]));
      assert.equal(areas.length,8);
      assert.ok(areas.every(([w,h])=>w>=44 && h>=44),JSON.stringify(areas));
    }
  }
});

test('首屏只下载匹配的地图和首页脚本，首页与课程点读首击可用',async t=>{
  const page = await openApp(t, [], false, {measureResources:true});
  const map = page.getByAltText('绒耳奇幻岛全景互动地图');
  await map.evaluate(img=>img.decode());
  const entries = await page.evaluate(()=>performance.getEntriesByType('resource')
    .map(e=>({url:new URL(e.name).pathname, bytes:e.decodedBodySize})));
  const js = entries.filter(e=>e.url.endsWith('.js'));
  assert.ok(js.length && js.reduce((n,item)=>n+item.bytes,0) <= 350000, JSON.stringify(js));
  assert.ok(!js.some(e=>/three-|OrbitControls|audioManifest|hanziData|mathData|brickBlueprintsData|practice-|PinyinText/.test(e.url)));
  const maps = entries.filter(e=>e.url.includes('island-map-'));
  assert.equal(maps.length,1);
  assert.match(maps[0].url,/island-map-800\.webp$/);
  assert.ok(entries.reduce((n,item)=>n+item.bytes,0) < 550000);
  await page.evaluate(()=>{
    window.played=[];
    HTMLMediaElement.prototype.play = async function(){window.played.push(this.src);};
  });
  await button(page,'点小岛探险').click();
  assert.match(await page.evaluate(()=>window.played[0]),/\/audio\/fa634159c0\.m4a$/);
  await page.setViewportSize({width:1024,height:768});
  await page.waitForFunction(()=>document.querySelector('picture img')?.currentSrc.endsWith('island-map-full.webp'));
  await map.evaluate(img=>img.decode());
  await button(page,'汉字岛').click();
  await page.getByText('日',{exact:true}).click();
  await page.waitForFunction(()=>window.played.length>1);
  assert.match(await page.evaluate(()=>window.played[1]),/\/audio\/.+\.m4a$/);
});

test('真实 WebGL 空闲积木停止绘制，缩放唤醒，反复进出释放上下文',async t=>{
  const page=await openApp(t,[],true);
  if (!await page.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'))) {
    t.skip('没有 WebGL 2');
    return;
  }
  page.setDefaultTimeout(20000);
  await page.evaluate(()=>{
    const clear=WebGL2RenderingContext.prototype.clear;
    window.draws=0;
    window.scenes=new Set();
    WebGL2RenderingContext.prototype.clear=function(...args){
      if (this.canvas.isConnected && this.canvas.dataset.engine) {
        window.draws++;
        window.scenes.add(this);
      }
      return clear.apply(this,args);
    };
  });
  for(let round=0;round<2;round++){
    await button(page,'积木岛').click();
    await button(page,'自由搭建').click();
    const canvas=page.locator('main canvas[data-engine]').first();
    await canvas.scrollIntoViewIfNeeded();
    await page.waitForFunction(n=>window.scenes.size===n,round+1);
    await page.waitForFunction(async()=>{
      const n=window.draws;
      await new Promise(r=>setTimeout(r,300));
      return n===window.draws;
    });
    const idle = await page.evaluate(()=>window.draws);
    await button(page,'放大观察').click();
    await page.waitForFunction(n=>window.draws>n,idle);
    await button(page,'奇幻岛').click();
    await button(page,'开启今天的岛屿探险').waitFor();
    await page.waitForFunction(()=>Array.from(window.scenes).every(gl=>gl.isContextLost()));
    assert.equal(await canvas.count(),0);
  }
});

function simulateVisibility(page, hidden) {
  return page.evaluate(value => {
    Object.defineProperty(document,'hidden',{configurable:true,value});
    Object.defineProperty(document,'visibilityState',{configurable:true,value:value?'hidden':'visible'});
    document.dispatchEvent(new Event('visibilitychange'));
  },hidden);
}

test('家长启用轻量模式后刷新和离线打开图纸均不探测或下载 3D 引擎',async t=>{
  const page=await openApp(t, [], true, {measureResources:true});
  const btn=name=>button(page,name);
  await parents(page);
  await page.getByLabel('轻量平面模式').check();
  await page.getByText('首页已可离线启动').waitFor({timeout:20000});
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    window.glAttempts=0;
    HTMLCanvasElement.prototype.getContext=function(type,...args) {
      if(type.startsWith('webgl')) window.glAttempts++;
      return original.call(this,type,...args);
    };
  });
  await page.context().setOffline(true);
  await page.reload();
  await page.getByText('轻量平面模式',{exact:true}).waitFor();
  assert.equal(await btn('开启 3D 漫游').count(),0);
  await btn('积木岛').click();
  await page.getByText(/已开启轻量平面模式/).waitFor();
  await btn('下一步').click();
  await page.getByRole('heading',{name:/第 2 /}).waitFor();
  assert.equal(await btn('重试 3D').count(),0);
  assert.equal(await page.evaluate(()=>window.glAttempts),0);
  assert.ok(!await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>/three-|OrbitControls|BrickIsland-|IslandMap3D/.test(e.name))));
  await parents(page);
  await page.getByLabel('轻量平面模式').uncheck();
  await btn('奇幻岛').click();
  await btn('开启 3D 漫游').waitFor();
});

test('录音和浏览器识别在后台立即停止，回到前台不自动开麦或发星',async t=>{
  const page=await openApp(t);
  const btn=name=>button(page,name);
  await page.evaluate(()=>{
    const stream=new AudioContext().createMediaStreamDestination().stream;
    window.track=stream.getAudioTracks()[0];
    navigator.mediaDevices.getUserMedia=async()=>{window.calls.mic++;return stream;};
  });
  await btn('英语角').click();
  await btn('点击开口说英语').click();
  await btn(/家长同意使用浏览器识别/).click();
  await btn(/说完点这里/).waitFor();
  await simulateVisibility(page,true);
  assert.equal(await page.evaluate(()=>window.track.readyState),'ended');
  await simulateVisibility(page,false);
  await page.getByText(/录音已停止/).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.calls),{mic:1,recognize:1,stop:1});
  await btn(/自然拼读/).click();
  await btn('大声跟读').click();
  await btn(/家长同意使用浏览器识别/).click();
  await page.evaluate(()=>{window.stale=window.rec.onresult;});
  await simulateVisibility(page,true);
  await simulateVisibility(page,false);
  await page.evaluate(()=>window.stale({results:[[{transcript:'apple'}]]}));
  await page.getByText(/跟读已暂停/).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.calls),{mic:1,recognize:2,stop:2});
  assert.equal((await state(page)).stars,12);
  assert.equal(await page.evaluate(()=>localStorage.ronger_speaking_theater_v1),undefined);
});

test('分项清理可取消、只删除选定存档并保留学习记录与设置',async t=>{
  const page=await openApp(t,['日']);
  await page.evaluate(()=>{
    localStorage.ronger_brick_board_prefs_v1=JSON.stringify({size:16,theme:'space'});
    localStorage.ronger_island_builder_v1=JSON.stringify({stock:3,blocks:[]});
  });
  await parents(page);
  await page.getByLabel('轻量平面模式').check();
  await page.getByText('按类别管理本机记录').click();
  const remove=button(page,'清除积木作品、草稿和底板设置');
  page.once('dialog',d=>d.dismiss());
  await remove.click();
  assert.ok(await page.evaluate(()=>localStorage.ronger_brick_board_prefs_v1));
  page.once('dialog',d=>d.accept());
  await remove.click();
  await page.getByText(/已清除积木作品/).waitFor();
  await page.reload();
  assert.equal(await page.evaluate(()=>localStorage.ronger_brick_board_prefs_v1),undefined);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.ronger_island_builder_v1).stock),3);
  const s=await state(page);
  assert.ok(s.settings.flatMode && s.hanziProgress.日.mastered);
  assert.equal(s.stars,12);
});

test('前台累计、后台暂停、休息截止跨刷新且到期恢复，锁定时不能操作底层',async t=>{
  const page=await openApp(t);
  await parents(page);
  await page.getByLabel('休息结束方式').selectOption('5');
  await button(page,'奇幻岛').click();
  await page.reload();
  await button(page,'开启今天的岛屿探险').waitFor();
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+2000));
  await simulateVisibility(page,true);
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.ronger_care_clock_v2));
  const saved=await read();
  await page.clock.fastForward(30*60000);
  assert.deepEqual(await read(),saved);
  await simulateVisibility(page,false);
  const dialog=page.getByRole('dialog',{name:'护眼休息'});
  await page.clock.fastForward(20*60000);
  assert.equal(await dialog.count(),0);
  await page.clock.fastForward(20*60000);
  await dialog.waitFor();
  assert.equal(await page.locator('main').evaluate(el=>!!el.closest('[inert]')),true);
  const lock=await read();
  assert.ok(lock.restUntil>0);
  assert.equal(Object.values((await state(page)).dailyMinutes).reduce((n,m)=>n+m,0),40);
  await page.reload();
  await dialog.waitFor();
  assert.equal((await read()).restUntil,lock.restUntil);
  await page.clock.fastForward(301000);
  await dialog.waitFor({state:'detached'});
  await button(page,'开启今天的岛屿探险').waitFor();
  assert.equal((await read()).restUntil,null);
});

test('绘本连播切到后台后停止，多次回前台仍需手动播放', async t => {
  const page = await openApp(t);
  const beforeReading = await state(page);
  await button(page,'故事屋').click();
  await button(page,/开始听故事/).click();
  await button(page,'自动连播').click();
  await button(page,'连播中').waitFor();
  for (let i=0; i<5; i++) {
    await simulateVisibility(page,true);
    await simulateVisibility(page,false);
  }
  await button(page,'自动连播').waitFor();
  await button(page,'朗读这一页').waitFor();
  const afterReading = await state(page);
  assert.deepEqual(afterReading.completedStories ?? [],beforeReading.completedStories ?? []);
  assert.equal(afterReading.stars,beforeReading.stars);
  await button(page,'返回故事书架').click();
  await button(page,/开始听故事/).waitFor();
});

import { DEFAULT_STATE, todayKey } from '../src/store/defaults.ts';
import { attempt } from '../src/utils/learning.ts';

async function seedPractice(page, setup) {
  const s = structuredClone(DEFAULT_STATE);
  s.dailyQuest.date = todayKey();
  const ago = n=>new Date(Date.parse(s.dailyQuest.date)-n*day).toISOString().slice(0,10);
  setup(s,ago);
  await page.evaluate(value=>{
    localStorage.ronger_island_state_v1=JSON.stringify(value);
  },s);
  await page.reload();
  return s;
}

test('七日复测与今天同主题但不同档，不能提前点亮今日站，家长可核对跨日依据',async t=>{
  const page=await openApp(t);
  const btn=name=>button(page,name);
  let id;
  const sample=await seedPractice(page,(s,ago)=>{
    id=planFor(s).steps.find(step=>step.subject==='math').id.replace(':6:',':5:');
    s.learning=attempt(undefined,ago(7),id,true,false);
  });
  await btn('先复习 1 题').click();
  await btn(cards.get(id).answer).click();
  await btn('下一题').waitFor();
  const s=await state(page);
  assert.equal(s.dailyQuest.mathDone,false);
  assert.equal(s.stars,sample.stars);
  await page.reload();
  await btn('开启今天的岛屿探险').waitFor();
  await parents(page);
  await page.getByText('今天为什么这样排？').click();
  await page.getByText(/数学 · 6 岁档 · 样本不足/).waitFor();
  await page.getByText(/七日知识保持 · 1\/1 独立答对/).waitFor();
  await page.getByText('查看逐题依据').click();
  await page.getByText('连续独立答对 2 个作答日').waitFor();
  assert.equal(await btn(/开始七日复测/).count(),0);
});

test('接触词卡不算听辨掌握，非主题题家长帮助跨刷新保留并进入待巩固',async t=>{
  const page=await openApp(t);
  const btn=name=>button(page,name);
  const id='word:fish';
  await seedPractice(page,(s,ago)=>{
    s.learnedEnglishWords=['fish','moon'];
    s.learning=attempt(undefined,ago(7),id,true,false);
  });
  await parents(page);
  await page.getByText(/英语词卡累计接触 2 个。近 30 天听音选图跨日连续答对 0 个/).waitFor();
  await btn(/开始七日复测/).click();
  await btn('家长帮了我').click();
  await btn('已记录家长帮助').waitFor();
  await page.reload();
  await parents(page);
  await btn(/开始七日复测/).click();
  await btn('已记录家长帮助').waitFor();
  await btn(cards.get(id).answer).click();
  await btn('完成练习').click();
  await page.getByText(/还有 1 道题，明天再自己试一次吧/).waitFor();
  const s=await state(page);
  assert.equal(s.learning.pending[id],s.dailyQuest.date);
  assert.equal(s.learning.history.at(-1).result,'help');
  await parents(page);
  await page.getByText(/七日知识保持 · 0\/1 独立答对/).waitFor();
  await page.getByText('查看逐题依据').click();
  await page.getByText('在帮助下答对',{exact:true}).waitFor();
});

async function checkTargets(locator, context) {
  const boxes = await locator.evaluateAll(elements=>elements.map(el=>{
    const {x,y,right,bottom,width,height}=el.getBoundingClientRect();
    return {x,y,right,bottom,width,height,name:el.ariaLabel||el.innerText||el.title,viewport:innerWidth};
  }).filter(b=>b.width && b.height));
  assert.ok(boxes.length,context);
  for(const [index,b] of boxes.entries()) {
    assert.ok(b.width>=43.99 && b.height>=43.99 && b.x>=-0.1 && b.right<=b.viewport+0.1,
      context+JSON.stringify(b));
    for(const a of boxes.slice(0,index)) {
      assert.ok(a.right<=b.x+0.1 || b.right<=a.x+0.1 || a.bottom<=b.y+0.1 || b.bottom<=a.y+0.1,
        context+JSON.stringify([a,b]));
    }
  }
}

test('触控检查覆盖横屏、小屏、大字号、平面地图和导航，减少动效时不闪烁',async t=>{
  const page=await openApp(t);
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const [width,height,size] of [[320,568,16],[375,667,16],[390,844,16],[667,320,16],
    [768,1024,16],[1024,768,16],[1280,780,16],[1440,810,16],[320,640,20],[390,844,24],[1280,800,24]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(n=>document.documentElement.style.fontSize=n+'px',size);
    const context=width+'×'+height+' font '+size;
    assert.equal(await page.getByRole('navigation').getByRole('button').count(),8,context);
    await checkTargets(page.locator('header button, nav[aria-label="移动端导航"] button'),context);
    await checkTargets(page.locator('.island-map button'),context);
    assert.equal(await page.getByRole('button',{name:/^探索/,pressed:true}).count(),1);
  }
  assert.equal(await page.locator('.island-map').evaluate(el=>el.getAnimations({subtree:true}).length),0);
  await button(page,'探索思维数学岛').click();
  assert.equal(await button(page,'探索思维数学岛').getAttribute('aria-pressed'),'true');
  await button(page,'探索思维数学岛').click();
  await button(page,/魔法天平/).waitFor();
  assert.equal(await button(page,'数学岛').getAttribute('aria-current'),'page');
});

test('键盘跳过导航、进入练习、提交后聚焦下一步并连续完成三站',async t=>{
  const page=await openApp(t);
  const key=k=>page.keyboard.press(k);
  await key('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.innerText),'跳到主要内容');
  await key('Enter');
  await page.locator('main:focus').waitFor();
  await key('Tab');
  await page.getByRole('button',{name:'开启今天的岛屿探险'}).and(page.locator(':focus')).waitFor();
  await key('Enter');
  const plan=planFor({...DEFAULT_STATE,dailyQuest:{...DEFAULT_STATE.dailyQuest,date:todayKey()}});
  for(const id of plan.ids) {
    const card=cards.get(id);
    await page.locator('main h2:focus').waitFor();
    assert.equal(await page.locator('main h2').innerText(),card.prompt);
    await checkTargets(page.locator('.practice-panel button'),id);
    for(let n=0;n<9 && !(await button(page,card.answer).evaluate(b=>b===document.activeElement));n++) await key('Tab');
    assert.ok(await button(page,card.answer).evaluate(b=>b===document.activeElement));
    await key('Enter');
    await page.locator('.practice-panel button:focus').filter({hasText:/下一题|完成练习/}).waitFor();
    await key('Enter');
  }
  await page.locator('main h2:focus').filter({hasText:'这轮练习完成啦'}).waitFor();
  assert.ok((await state(page)).learning.history.every(row=>row.result==='right'));
});

test('关闭练习自动朗读后可手动重播，文字辅助收起和刷新后依然算提示',async t=>{
  const page=await openApp(t);
  const id='word:fish';
  await seedPractice(page,(s,ago)=>{s.learning=attempt(undefined,ago(1),id,false,false);});
  await parents(page);
  await page.getByLabel('每日计划和复测自动朗读').uncheck();
  await page.reload();
  await page.evaluate(()=>{
    window.reads=[];
    HTMLMediaElement.prototype.play=async function(){window.reads.push(this.src);};
    speechSynthesis.speak=u=>window.reads.push(u.text);
  });
  await button(page,'先复习 1 题').click();
  await button(page,/听不清/).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.reads),[]);
  await button(page,/再听一遍/).click();
  await page.waitForFunction(()=>window.reads.length===1);
  assert.equal(await page.getByText(cards.get(id).audio,{exact:true}).count(),0);
  await button(page,/听不清/).click();
  await page.getByText(cards.get(id).audio,{exact:true}).waitFor();
  await button(page,'收起文字').click();
  await page.reload();
  await button(page,'先复习 1 题').click();
  await button(page,cards.get(id).answer).click();
  await button(page,'下一题').waitFor();
  const s=await state(page);
  assert.equal(s.settings.readPracticeAloud,false);
  assert.equal(s.learning.history.at(-1).result,'help');
  assert.equal(s.learning.pending[id],s.dailyQuest.date);
});

test('漫游工具在小屏可点，键盘焦点不进入背景，空格和 Esc 都可退出',async t=>{
  const page=await openApp(t,[],true);
  if (!await page.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'))) {
    t.skip('没有 WebGL 2');
    return;
  }
  page.setDefaultTimeout(16000);
  await page.setViewportSize({width:320,height:640});
  await button(page,'开启 3D 漫游').click();
  const enter=button(page,'登岛漫游');
  await enter.waitFor();
  await checkTargets(page.locator('.map-tools button, .map-webgl > button:has-text("登岛漫游")'),'漫游工具');
  const walk=page.getByRole('dialog',{name:/登岛漫游/});
  for(const key of ['Space','Escape']) {
    await enter.click();
    await walk.waitFor();
    assert.ok(await walk.evaluate(el=>el===document.activeElement));
    assert.ok(await walk.evaluate(el=>{
      document.querySelector('header button').focus();
      return el===document.activeElement;
    }));
    await page.keyboard.press('Tab');
    await walk.getByRole('button',{name:/退出/}).and(page.locator(':focus')).waitFor();
    await page.keyboard.press(key);
    await walk.waitFor({state:'detached'});
    await enter.and(page.locator(':focus')).waitFor();
    await button(page,'家长中心').waitFor();
  }
});

test('分龄路径跨主题选课，从原题切到场景题不误发星，刷新后报告区分提示与独立作答',async t=>{
  const page=await openApp(t);
  const btn=name=>button(page,name);
  await parents(page);
  await page.getByText('查看分龄路径，选一道练习').click();
  await page.getByLabel('选择主题').selectOption('fish');
  await btn('英语7岁档练主题题').click();
  await btn(cards.get('theme:fish:7:english').answer).click();
  await btn('完成练习').click();
  const original=await state(page);
  assert.ok(!original.dailyQuest.storyOrEnglishDone);
  await btn('换个场景试试（1 题）').click();
  const app=cards.get('apply:fish:7:english');
  await page.getByText(app.visual,{exact:true}).waitFor();
  await btn(/看提示/).click();
  await btn(app.answer).click();
  await btn('完成练习').click();
  assert.equal(await btn(/换个场景试试/).count(),0);
  const s=await state(page);
  assert.equal(s.stars,12);
  assert.equal(s.dailyQuest.storyOrEnglishDone,false);
  assert.equal(s.settings.age,original.settings.age);
  assert.equal(s.learning.history.at(-1).paired,true);
  assert.equal(s.learning.pending['apply:fish:7:english'],s.dailyQuest.date);
  await page.reload();
  await parents(page);
  await page.getByText(/场景题独立答对 0\/1，帮助下答对 1/).waitFor();
});

test('场景挑战断网刷新可续做，同日做完不会重复安排，宝箱仍只领一次',async t=>{
  const page=await openApp(t);
  const btn=name=>button(page,name);
  await parents(page);
  await page.getByText('首页已可离线启动').waitFor({timeout:20000});
  const s=await seedPractice(page,(s)=>{
    for(const step of planFor(s).steps) s.learning=attempt(s.learning,s.dailyQuest.date,step.id,true,false);
    Object.assign(s.dailyQuest,{hanziDone:true,mathDone:true,storyOrEnglishDone:true});
  });
  await btn('换个场景试试（3 题）').waitFor();
  const failedAudio=[];
  page.on('requestfailed',r=>{ if (r.url().endsWith('.m4a')) failedAudio.push(r.url()); });
  await page.context().setOffline(true);
  await page.reload();
  await btn('打开今日大宝箱 (+10 星)').click();
  await btn('换个场景试试（3 题）').click();
  for(const [i,step] of planFor(s).steps.entries()) {
    const card=cards.get(step.id.replace('theme:','apply:'));
    await page.getByText(card.prompt,{exact:true}).waitFor();
    await btn(card.answer).click();
    if(i===0) {
      await btn('下一题').waitFor();
      await page.reload();
      await btn('换个场景试试（2 题）').click();
    } else await btn(i===2?'完成练习':'下一题').click();
  }
  await btn('结束练习，回首页').click();
  await btn('去萌宠小屋奖励绒绒').waitFor();
  assert.equal(await btn(/换个场景试试/).count(),0);
  const result=await state(page);
  assert.equal(result.stars,22);
  assert.equal(result.learning.history.filter(a=>a.paired).length,3);
  assert.deepEqual(failedAudio,[]);
});

test('倒推题首次答错后只建议加法基础题，订正不能解锁当前场景题',async t=>{
  const page=await openApp(t);
  const btn=name=>button(page,name);
  async function chooseMoon() {
    await parents(page);
    await page.getByText('查看分龄路径，选一道练习').click();
    await page.getByLabel('选择主题').selectOption('moon');
  }
  await chooseMoon();
  await btn('数学7岁档练主题题').click();
  const card=cards.get('theme:moon:7:math');
  await btn(card.choices.find(c=>c!==card.answer)).click();
  await btn(card.answer).click();
  await btn('完成练习').click();
  assert.equal(await btn(/换个场景试试/).count(),0);
  await chooseMoon();
  await btn(/先练基础 · 贴纸加法/).click();
  await page.getByText(cards.get('theme:sun:6:math').prompt,{exact:true}).waitFor();
});

test('首页首屏露出七个岛，今日路线在小屏纵排、桌面与地图并排',async t=>{
  const page=await openApp(t);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('.journey-start').waitFor();
  const nav=await page.locator('nav[aria-label="移动端导航"]').boundingBox();
  const pins=await page.locator('.map-pin').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().bottom));
  assert.equal(pins.length,7);
  assert.ok(Math.max(...pins)<=nav.y);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<2*innerHeight));
  for(const width of [320,390,768,1024,1280]) {
    await page.setViewportSize({width,height:844});
    await checkTargets(page.locator('.journey button'),'今日路线 '+width);
    const route=await page.locator('.journey').boundingBox();
    const map=await page.locator('.free-explore').boundingBox();
    assert.ok(width>=1024 ? route.x+route.width<=map.x : route.y+route.height<=map.y);
  }
});

test('帮我选一轮遍历七岛，确认后才进入，不额外发星',async t=>{
  const page=await openApp(t);
  const current=()=>page.locator('.map-pin[aria-pressed=true]').getAttribute('aria-label');
  const seen=new Set([await current()]);
  for(let i=0;i<6;i++) {
    await button(page,'帮我选').click();
    seen.add(await current());
  }
  assert.equal(seen.size,7);
  if(await current()!=='探索思维数学岛') await button(page,'探索思维数学岛').click();
  await button(page,'进入数学岛').click();
  await button(page,/魔法天平/).waitFor();
  assert.equal((await state(page)).stars,12);
});

test('自主选站后订正、续练和提示分别反馈，进度和宝箱跨刷新保持',async t=>{
  const page=await openApp(t);
  const btn=name=>button(page,name);
  const s=await seedPractice(page,()=>{});
  const {steps}=planFor(s);
  const math=cards.get(steps.find(step=>step.subject==='math').id);
  const [first,last]=steps.filter(step=>step.subject!=='math').map(step=>cards.get(step.id));
  await page.locator('.route-stop[data-subject=math]').click();
  const progress=page.getByRole('progressbar',{name:'本轮已完成'});
  const note=page.locator('.answer-note');
  await btn(math.choices.find(v=>v!==math.answer)).click();
  assert.match(await note.innerText(),/再想一想/);
  assert.equal(await progress.getAttribute('aria-valuenow'),'0');
  await btn(math.answer).click();
  assert.match(await note.innerText(),/订正成功/);
  assert.equal(await progress.getAttribute('aria-valuenow'),'1');
  await btn('完成练习').click();
  await btn('继续剩下的 2 站').click();
  assert.equal(await progress.getAttribute('aria-valuemax'),'2');
  await btn(first.answer).click();
  assert.match(await note.innerText(),/自己答对啦/);
  await btn('下一题').click();
  await btn(/看提示/).click();
  await btn(last.answer).click();
  assert.match(await note.innerText(),/在帮助下完成/);
  await btn('完成练习').click();
  assert.match(await page.locator('.round-score').innerText(),/1 \/ 2/);
  await btn('打开今日大宝箱 (+10 星)').click();
  await btn('结束练习，回首页').click();
  await page.reload();
  await page.locator('.stop-done').first().waitFor();
  assert.equal(await page.locator('.stop-done').count(),3);
  assert.equal(await btn('打开今日大宝箱 (+10 星)').count(),0);
  assert.equal((await state(page)).stars,s.stars+10);
});

test('薄弱学科排在首站，地图同步选中，主按钮优先进入复测',async t=>{
  const page=await openApp(t);
  const s=await seedPractice(page,(s,ago)=>{
    for(let i=1;i<=4;i++) s.learning=attempt(s.learning,ago(1),'math:bal-'+i,false,false);
  });
  const first=page.locator('.route-stop').first();
  assert.equal(await first.getAttribute('data-subject'),'math');
  assert.equal(await first.getAttribute('aria-current'),'step');
  assert.equal(await button(page,'探索思维数学岛').getAttribute('aria-pressed'),'true');
  await button(page,'先复习 2 题').click();
  await page.getByText(cards.get(planFor(s).reviews[0]).prompt,{exact:true}).waitFor();
});

test('慢网切换岛屿显示当前目的地，可随时切走，旧请求完成不抢回页面',{timeout:20000},async t=>{
  const page=await browser.newPage({timezoneId:daytimeZone,serviceWorkers:'block',viewport:{width:390,height:844}});
  t.after(()=>page.close());
  page.setDefaultTimeout(7000);
  const math=Promise.withResolvers();
  const hanzi=Promise.withResolvers();
  await page.route('**/MathIsland-*.js',route=>math.resolve(route));
  await page.route('**/HanziIsland-*.js',route=>hanzi.resolve(route));
  await page.goto(server.resolvedUrls.local[0]);
  await button(page,'数学岛').click();
  const loading=page.getByRole('main').getByRole('status');
  await loading.getByText('正在前往数学岛').waitFor();
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const [width,height] of [[320,640],[390,844],[844,390],[1280,800]]) {
    await page.setViewportSize({width,height});
    const box=await loading.locator('svg').boundingBox();
    const title=await loading.locator('span').boundingBox();
    const nav=await page.locator('nav[aria-label="移动端导航"]').boundingBox();
    assert.ok(Math.abs(box.x+box.width/2-width/2)<2);
    assert.ok(box.y>=64 && title.y+title.height<=(nav?.y??height));
    assert.equal(await loading.evaluate(el=>el.getAnimations({subtree:true}).length),0);
  }
  await button(page,'汉字岛').click();
  await loading.getByText('正在前往汉字岛').waitFor();
  const received=page.waitForEvent('requestfinished',req=>req.url().includes('MathIsland-'));
  await (await math.promise).continue();
  await received;
  await (await hanzi.promise).continue();
  await button(page,/数字魔法岛/).waitFor();
  assert.equal(await loading.count(),0);
  await button(page,'数学岛').click();
  await button(page,/魔法天平/).waitFor();
  assert.equal(await loading.count(),0);
});

test('家长验证后逐日核对首答与订正，切换日期和查看预览不消耗练习',async t=>{
  const page=await openApp(t);
  const sample=await seedPractice(page,(s,ago)=>{
    s.learning=attempt(undefined,ago(1),'math:bal-1',false,false);
    s.learning=attempt(s.learning,ago(1),'math:bal-1',true,false);
    s.learning=attempt(s.learning,ago(0),'word:fish',true,false);
    s.completedLifeTaskDates=[ago(2)];
  });
  await button(page,'家长中心').click();
  await page.getByPlaceholder('请输入正确答案').waitFor();
  assert.equal(await page.locator('.family-week').count(),0);
  await parents(page);
  const days=page.locator('.week-days button');
  assert.equal(await days.count(),7);
  assert.match(await page.locator('.week-detail').innerText(),/Fish/);
  await days.nth(5).click();
  assert.match(await page.locator('.week-detail').innerText(),/答错后订正/);
  await days.nth(4).click();
  assert.match(await page.locator('.week-detail').innerText(),/当天无答题记录.*离屏任务已打卡/);
  assert.match(await page.locator('.week-next').innerText(),/共 4 题/);
  assert.match(await page.locator('.week-next').innerText(),/留下的待巩固题/);
  await button(page,'5 岁').click();
  assert.equal(await page.locator('.week-next ol li').filter({hasText:'5 岁档'}).count(),3);
  const result=await state(page);
  assert.deepEqual(result.learning,sample.learning);
  assert.deepEqual(result.dailyQuest,sample.dailyQuest);
  assert.equal(result.stars,sample.stars);
});

test('家长周报无记录时不给出虚假成绩，常用入口可触控并聚焦到对应区域',async t=>{
  const page=await openApp(t);
  await page.emulateMedia({reducedMotion:'reduce'});
  await parents(page);
  await page.getByText(/还没有答题记录，可以从首页任选一站/).waitFor();
  for(const width of [320,376,390,768,1280]){
    await page.setViewportSize({width,height:844});
    await checkTargets(page.locator('.week-days button'),'日期 '+width);
    await checkTargets(page.locator('.family-links a'),'家长入口 '+width);
    if(width===390) assert.equal(await page.locator('.week-days button').evaluateAll(
      buttons=>new Set(buttons.map(b=>b.getBoundingClientRect().top)).size),1);
  }
  const links=page.locator('.family-links a');
  assert.equal(await links.count(),8);
  for(const link of await links.all()){
    const href=await link.getAttribute('href');
    await link.click();
    await page.locator(href+':focus').waitFor();
    const box=await page.locator(href+' h2').first().boundingBox();
    assert.ok(box.y>=63 && box.y<844,href+' '+box.y);
  }
});

test('汉字补词用田字格，答错不泄露答案，答对补全原词与场景词',async t=>{
  const page=await openApp(t);
  await parents(page);
  await page.getByText('查看分龄路径，选一道练习').click();
  await page.getByLabel('选择主题').selectOption('sun');
  await button(page,'汉字6岁档练主题题').click();
  const visual=page.locator('.question-visual');
  const grid=visual.locator('.hanzi-blank');
  for(const [i,word] of ['日出','生日'].entries()){
    const box=await grid.boundingBox();
    assert.equal(box.width,box.height);
    assert.equal(await visual.textContent(),word.replace('日','空格'));
    if(!i) {
      if(process.env.QA_SCREENSHOTS) await page.screenshot({path:process.env.QA_SCREENSHOTS+'/grid.png'});
    } else {
      await button(page,cards.get('apply:sun:6:hanzi').choices.find(c=>c!=='日')).click();
      assert.equal(await grid.textContent(),'空格');
    }
    await button(page,'日').click();
    assert.equal(await visual.textContent(),word);
    if(!i){
      if(process.env.QA_SCREENSHOTS) await page.screenshot({path:process.env.QA_SCREENSHOTS+'/grid-done.png'});
      await button(page,'完成练习').click();
      await button(page,/换个场景试试/).click();
    }
  }
});

test('离线检查能发现被清理的启动文件，修复后重新断网可开首页',async t=>{
  const page=await openApp(t);
  await parents(page);
  await page.getByText('首页已可离线启动').waitFor({timeout:20000});
  const missing=await page.evaluate(async()=>{
    const key=(await caches.keys()).find(k=>k.startsWith('ronger:') && !k.endsWith(':courses'));
    const cache=await caches.open(key);
    const file=(await cache.keys()).find(r=>r.url.endsWith('/index.html'));
    return cache.delete(file);
  });
  assert.ok(missing);
  await button(page,'重新检查').click();
  await page.getByText(/启动文件不完整/).waitFor();
  await button(page,'修复并下载').click();
  await page.waitForFunction(()=>document.querySelector('#offline-lessons progress')?.value>0);
  await button(page,'暂停下载').click();
  await page.getByText(/下载已暂停/).waitFor();
  page.once('dialog',dialog=>dialog.accept());
  await button(page,'删除课程缓存').click();
  await page.getByText('首页已可离线启动').waitFor();
  await page.context().setOffline(true);
  await page.reload();
  await button(page,'开启今天的岛屿探险').waitFor();
  assert.equal((await state(page)).stars,12);
});

test('旧版汉字岛脚本失效时，手动重载激活等待中的版本并只恢复一次原岛',{timeout:45000},async t=>{
  const context=await browser.newContext({timezoneId:daytimeZone});
  t.after(()=>context.close());
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.evaluate(async()=>{
    const sw=navigator.serviceWorker;
    const current=await sw.ready;
    await sw.register(new URL('sw.js?upgrade',current.scope));
  });
  await page.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting);
  await context.route('**/HanziIsland-*.js',route=>route.fulfill({status:404,body:'Old bundle'}),{times:1});
  await button(page,'汉字岛').click();
  await page.getByText('汉字岛暂时打不开').waitFor();
  await context.setOffline(true);
  await page.getByText(/现在没有网络/).waitFor();
  assert.ok(await button(page,'重新加载').isDisabled());
  await context.setOffline(false);
  await button(page,'重新加载').click();
  await button(page,/数字魔法岛/).waitFor();
  assert.match(await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL),/sw\.js\?upgrade$/);
  await page.reload();
  await button(page,'开启今天的岛屿探险').waitFor();
});

test('汉字岛字卡使用正方田字格，拼音和组词在格外，切换主题仍可点读',async t=>{
  const page=await openApp(t);
  await page.emulateMedia({reducedMotion:'reduce'});
  await button(page,'汉字岛').click();
  const grids=page.locator('.hanzi-square');
  await grids.first().waitFor();
  for(const width of [320,390,889,1280]){
    await page.setViewportSize({width,height:960});
    const checks=await grids.evaluateAll(nodes=>nodes.map(el=>{
      const rect=el.getBoundingClientRect();
      const card=el.closest('button').getBoundingClientRect();
      return Math.abs(rect.width-rect.height)<0.1 && Math.abs(rect.x+rect.width/2-card.x-card.width/2)<1 &&
        rect.top>el.previousElementSibling.getBoundingClientRect().bottom &&
        rect.bottom<el.nextElementSibling.getBoundingClientRect().top &&
        rect.left>card.left && rect.right<card.right &&
        getComputedStyle(el,'::before').borderTopStyle==='dashed' &&
        getComputedStyle(el,'::after').borderLeftStyle==='dashed';
    }));
    assert.equal(checks.length,8);
    assert.ok(checks.every(Boolean),'田字格尺寸 '+width);
    if(process.env.QA_SCREENSHOTS && [390,889].includes(width)){
      await page.locator('.hanzi-card').first().locator('..').screenshot({path:process.env.QA_SCREENSHOTS+'/hanzi-grid-'+width+'.png'});
    }
  }
  await button(page,/数字魔法岛/).click();
  await grids.filter({hasText:'一'}).first().click();
  await button(page,'4. 趣写').waitFor();
});

test('汉字复习答错退出并刷新，家长能看到待订正，订正后不按首次答对排期',async t=>{
  const page=await openApp(t,['日']);
  const btn=name=>button(page,name);
  await btn('汉字岛').click();
  await btn(/复习泡泡/).click();
  await btn(/^(?!日)\p{Script=Han}$/u).click();
  await btn('返回汉字岛').click();
  await page.reload();
  await parents(page);
  await page.getByText(/上次答错，等你订正 · 日/).waitFor();
  assert.equal((await state(page)).stars,12);
  await btn('汉字岛').click();
  await btn(/复习泡泡/).click();
  await btn('日').click();
  await page.getByText(/首次答对 0 字，订正 1 字/).waitFor();
  const saved=await state(page);
  assert.equal(saved.stars,16);
  const h=saved.hanziProgress.日;
  assert.equal(h.nextReviewAt-h.lastPracticedAt,day);
  assert.equal(h.reviewMissed,undefined);
  await parents(page);
  await page.getByText(/查看排期/).click();
  await page.getByRole('list',{name:'汉字复习排期'}).getByText(/订正后/).waitFor();
  if(process.env.QA_SCREENSHOTS) await page.locator('#reading-list').screenshot({path:process.env.QA_SCREENSHOTS+'/parent13.png'});
});

test('七个到期字分成六加一，首组无奖励，整批完成只发四星',async t=>{
  const chars=Array.from('日月水火山石田');
  const page=await openApp(t,chars);
  const btn=name=>button(page,name);
  await btn('汉字岛').click();
  await btn('复习泡泡（7）').click();
  for(const [i,char] of chars.slice(0,6).entries()){
    await page.getByText('复习进度 '+(i+1)+' / 6').waitFor();
    await btn(char).click();
  }
  await btn('继续下一组（1 字）').waitFor();
  assert.equal((await state(page)).stars,12);
  if(process.env.QA_SCREENSHOTS) await page.screenshot({path:process.env.QA_SCREENSHOTS+'/review13.png'});
  await btn('继续下一组（1 字）').click();
  await btn('田').dblclick();
  await btn(/自由练习（不计星）/).waitFor();
  const s=await state(page);
  assert.equal(s.stars,16);
  assert.ok(chars.every(char=>s.hanziProgress[char].practiceCount===2));
});

test('保持汉字岛打开，到期时自动从自由练习切换到复习泡泡',async t=>{
  const page=await openApp(t);
  const now=await page.evaluate(()=>Date.now());
  await seedPractice(page,s=>{
    s.hanziProgress.月={char:'月',mastered:true,practiceCount:1,stars:3,lastPracticedAt:now-day+60000,nextReviewAt:now+60000};
  });
  await button(page,'汉字岛').click();
  await button(page,/自由练习（不计星）/).waitFor();
  await page.clock.fastForward(61000);
  await button(page,'复习泡泡（1）').waitFor();
});

test('趣认范字独占田字格，拼音与点读提示分别在格外上下居中',async t=>{
  const page=await openApp(t);
  await page.emulateMedia({reducedMotion:'reduce'});
  await button(page,'汉字岛').click();
  await page.getByText('日',{exact:true}).click();
  const grid=page.locator('.hanzi-model');
  await grid.waitFor();
  for(const width of [320,390,897,1280]){
    await page.setViewportSize({width,height:875});
    const {square,above,below}=await grid.evaluate(el=>({
      square:el.getBoundingClientRect().toJSON(),
      above:el.previousElementSibling.getBoundingClientRect().toJSON(),
      below:el.nextElementSibling.getBoundingClientRect().toJSON(),
    }));
    assert.equal(await grid.textContent(),'日');
    assert.equal(square.width,square.height);
    assert.ok(above.bottom<square.top && below.top>square.bottom);
    for(const box of [above,below]) assert.ok(Math.abs(box.x+box.width/2-square.x-square.width/2)<1);
    if(process.env.QA_SCREENSHOTS && [390,897].includes(width)){
      await page.mouse.move(1,1);
      await page.screenshot({path:process.env.QA_SCREENSHOTS+'/model-'+width+'.png'});
    }
  }
  await button(page,/点我听读音/).click();
  await button(page,'2. 趣听').click();
  await button(page,'日').waitFor();
});

test('分级练习按科目复习，数学示范不计分，英语首音纠错后再换题', async t=>{
  const page=await openApp(t);
  const btn=name=>button(page,name);
  const initial=await seedPractice(page,(s,ago)=>{
    s.learning=attempt(undefined,ago(1),'word:fish',false,false);
    s.learning=attempt(s.learning,ago(1),'math:bal-1',false,false);
  });
  await btn('数学岛').click();
  await page.getByText(/换个难度.*分步示范/).click();
  await btn('7 岁 · 倒推数量').click();
  await btn('想一想').click();
  await page.getByText(/先拿回/).waitFor();
  await btn('看解法').click();
  await page.getByText(/原来有 7 张/).waitFor();
  assert.deepEqual((await state(page)).learning,initial.learning);
  await btn('错题复习 · 1').click();
  await btn(cards.get('math:bal-1').answer).click();
  await btn('完成练习').click();
  await btn('返回首页').or(btn('结束练习，回首页')).first().click();
  await btn('英语角').click();
  await btn(/自然拼读/).click();
  await btn('慢速听词').click();
  await btn('hat').click();
  await page.getByText(/你选的是 hat/).waitFor();
  await btn('cat').click();
  await btn('下一组').click();
  assert.equal(await btn('red').isDisabled(),true);
  await btn('错词复习 · 1').click();
  await btn(cards.get('word:fish').answer).click();
  await btn('完成练习').click();
  assert.deepEqual((await state(page)).learning.pending,{});
});

test('绘本分档、逐句跟读与点字中断，重读故事不重复发星',async t=>{
  const page=await openApp(t);
  const btn=name=>button(page,name);
  await btn('故事屋').click();
  await btn('5 岁档').click();
  await btn('原创').click();
  assert.equal(await page.getByRole('button',{name:/开始听故事/}).count(),1);
  await btn(/开始听故事/).click();
  await btn('逐句跟读').click();
  const line=page.locator('.reading-line');
  assert.equal(await line.locator('button').count(),storyLines(BUILTIN_STORIES[0],BUILTIN_STORIES[0].pages[0])[0].text.match(/\p{Script=Han}/gu).length);
  await btn('下一句').click();
  await line.locator('button').first().click();
  assert.equal(await line.count(),0);
  for(let n=0;n<2;n++) {
    if(n) await btn('再听一遍换个分支').click();
    await btn('翻到下一页').click();
    await btn(/🌸/).click();
    await btn('翻到下一页').click();
    await page.getByText(/一起说说/).waitFor();
    await btn('进入故事小问答').click();
    await btn(/⛰/).click();
    await btn(/☀/).click();
    await page.getByText(/每本故事首次/).waitFor();
    assert.equal((await state(page)).stars,17);
  }
});

test('探险护照按已有成果点亮，可跳转到对应岛屿',async t=>{
  const page=await openApp(t,['日']);
  await button(page,'萌宠屋').click();
  await page.getByText('绒绒探险护照 · 1 / 6').waitFor();
  await button(page,'单词 0 / 10').click();
  await page.getByText('快乐英语角').waitFor();
  assert.equal((await state(page)).stars,12);
});

test('档案切换保留旧版数据，跨设备模拟备份导入和重置只操作选中档案',async t=>{
  const source=await openApp(t,['日']);
  await source.setViewportSize({width:1366,height:840});
  await source.evaluate(()=>localStorage.ronger_brick_board_prefs_v1=JSON.stringify({size:16,theme:'space'}));
  await parents(source);
  const download=source.waitForEvent('download');
  await button(source,'导出进度 JSON').click();
  const file=await (await download).path();
  const page=await openApp(t,['月']);
  async function switchTo(n) {
    await parents(page);
    page.once('dialog',d=>d.accept());
    await Promise.all([page.waitForEvent('load'),button(page,new RegExp('^档案 '+n+' ·')).click()]);
    await button(page,'开启今天的岛屿探险').waitFor();
  }
  await switchTo(2);
  await parents(page);
  page.once('dialog',d=>d.accept());
  await page.locator('input[type=file]').setInputFiles(file);
  await page.getByText(/已成功恢复/).waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['ronger_island_state_v1:child:2']).hanziProgress.日.mastered),true);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['ronger_brick_board_prefs_v1:child:2']).theme),'space');
  assert.deepEqual(Object.keys((await state(page)).hanziProgress),['月']);
  page.once('dialog',d=>d.accept());
  await button(page,'重置进度').click();
  await page.getByText(/已清空学习记录/).waitFor();
  assert.equal(await page.evaluate(()=>localStorage['ronger_brick_board_prefs_v1:child:2']),undefined);
  await page.reload();
  await switchTo(1);
  assert.deepEqual(Object.keys((await state(page)).hanziProgress),['月']);
  assert.equal(await page.evaluate(()=>localStorage.ronger_brick_board_prefs_v1),undefined);
});

import { STORY_AUDIO } from '../src/data/storyAudio.ts';
import { storyKey, storyLines, narration } from '../src/data/storyVoices.ts';

const clipFor = line=>STORY_AUDIO[storyKey(line)];
async function storyPlayback(t) {
  const page=await openApp(t);
  await button(page,'故事屋').click();
  await button(page,/开始听故事/).waitFor();
  // Control media completion independently of actual speech duration.
  await page.evaluate(()=>{
    window.clips=[];
    HTMLMediaElement.prototype.play = async function(){
      const finish=this.onended;
      window.clips.push({file:this.src.split('/').pop(), rate:this.playbackRate, volume:this.volume});
      if(finish) window.setTimeout(()=>finish.call(this),55);
    };
  });
  return page;
}

test('全部绘本播放正确的书名和首句，旁白切到角色，逐句模式只播放选中的句子',async t=>{
  const page=await storyPlayback(t);
  for(const book of BUILTIN_STORIES) {
    await page.evaluate(()=>{window.clips=[]});
    await page.getByRole('heading',{name:book.title,exact:true}).click();
    await button(page,'朗读这一页').waitFor();
    const clips=await page.evaluate(()=>window.clips.map(c=>c.file));
    assert.deepEqual(clips,[narration(book.title),...storyLines(book,book.pages[0])].map(clipFor));
    await button(page,'返回故事书架').click();
  }
  await button(page,'逐句跟读').click();
  await button(page,/开始跟读/).click();
  await button(page,'下一句').click();
  await button(page,'朗读这一页').waitFor();
  assert.equal(await page.evaluate(()=>window.clips.at(-1).file),clipFor(storyLines(BUILTIN_STORIES[0],BUILTIN_STORIES[0].pages[0])[1]));
  assert.equal(await page.locator('.reading-line').count(),1);
});

test('扮演角色停在孩子台词，示范后仍需确认，切换角色或模式不会开麦或串播',async t=>{
  const page=await storyPlayback(t);
  const btn=name=>button(page,name);
  await btn('角色扮演').click();
  await btn(/开始扮演/).click();
  await page.getByText('轮到你啦 · 绒绒').waitFor();
  const own=clipFor({speaker:'绒绒',text:'“太阳公公，你在哪儿呀？”'});
  assert.ok(!await page.evaluate(file=>window.clips.some(c=>c.file===file),own));
  assert.ok(await btn('翻到下一页').isDisabled());
  await btn('听示范').click();
  await page.waitForFunction(file=>window.clips.at(-1).file===file,own);
  await page.waitForTimeout(120);
  await btn('我读好了').click();
  await btn('翻到下一页').waitFor();
  assert.equal(await btn('翻到下一页').isEnabled(),true);
  await page.getByLabel('我来演').selectOption('旁白');
  await page.getByText('轮到你啦 · 旁白').waitFor();
  await btn('逐句跟读').click();
  await btn('重听这句').waitFor();
  assert.equal(await btn('我读好了').count(),0);
  assert.deepEqual(await page.evaluate(()=>[window.calls.mic,window.calls.recognize]),[0,0]);
});

test('睡前故事慢速低音量自动走完一个分支，结束不测验不发星，退出后恢复普通音量',async t=>{
  const page=await storyPlayback(t);
  const btn=name=>button(page,name);
  const before=await state(page);
  await btn('睡前故事').click();
  await btn(/开始睡前故事/).click();
  await page.getByText('晚安，做个好梦').waitFor({timeout:16000});
  const clips=await page.evaluate(()=>window.clips);
  assert.ok(clips.every(c=>c.rate<0.9&&c.volume<0.8));
  const book=BUILTIN_STORIES[0];
  assert.deepEqual(clips.map(c=>c.file),[narration(book.title),...book.pages.filter(p=>p.id!=='p3b').flatMap(p=>storyLines(book,p))].map(clipFor));
  assert.equal((await state(page)).stars,before.stars);
  assert.deepEqual((await state(page)).completedStories,before.completedStories);
  await btn('返回故事书架').click();
  await btn('听故事').click();
  await btn(/开始听故事/).click();
  assert.equal(await page.evaluate(()=>window.clips.at(-1).volume),1);
});

test('睡前故事无音频和系统语音时给出重试提示，不跳页',async t=>{
  const page=await storyPlayback(t);
  await page.evaluate(()=>{
    Object.defineProperty(window,'speechSynthesis',{value:undefined,configurable:true});
    HTMLMediaElement.prototype.play = async function(){throw new Error('blocked')};
  });
  await button(page,'睡前故事').click();
  await button(page,/开始睡前故事/).click();
  await page.getByText(/暂时听不到声音/).waitFor();
  await page.waitForTimeout(2050);
  await page.locator('button[title*="早"]').first().waitFor();
  await button(page,'朗读这一页').waitFor();
});

test('经典书架组合筛选，四个场景随翻页更新，读后问答与返回书架', async t=>{
  const page=await storyPlayback(t);
  const btn=name=>button(page,name);
  const search=page.getByRole('searchbox',{name:'搜索书名'});
  const books=page.getByRole('button',{name:/开始听故事/});
  assert.equal(await books.count(),32);
  await btn('童话').click();
  assert.equal(await books.count(),11);
  await btn('5 岁档').click();
  await search.fill('乌鸦');
  await btn('查看全部绘本').click();
  assert.equal(await books.count(),32);
  await btn('寓言').click();
  await btn('5 岁档').click();
  await search.fill('喝水');
  assert.equal(await books.count(),1);
  await btn(/乌鸦喝水/).click();
  for (let i=1;i<=4;i++) {
    const img=page.locator('.book-sheet img[alt="乌鸦喝水"]');
    await img.evaluate(el=>el.decode());
    assert.ok((await img.getAttribute('src')).endsWith('/story-crow-'+i+'.jpg'));
    await btn(i<4?'翻到下一页':'进入故事小问答').click();
  }
  await btn(/升高了/).click();
  await page.getByText(/每本故事首次/).waitFor();
  assert.ok((await state(page)).completedStories.includes('story-crow'));
  await btn('返回故事书架').click();
  assert.equal(await search.inputValue(),'喝水');
  assert.equal(await books.count(),1);
  assert.equal(await btn('寓言').getAttribute('aria-pressed'),'true');
});

const goodnight = page => page.getByRole('heading',{name:'晚安，早点睡吧'});
const holdButton = page => button(page,/家长解锁 · 长按 3 秒/);

async function checkBedtimeGate(page) {
  await goodnight(page).waitFor();
  assert.equal(await page.locator('.app-shell').count(),0);
  assert.equal(await page.getByRole('button').count(),1);
  assert.ok(await holdButton(page).isVisible());
}

test('夜间休息在 21 点中断睡前故事，跨午夜不计时、不发星，7 点回首页',async t=>{
  const page=await openApp(t);
  await page.clock.setSystemTime(new Date(new Date().setHours(20,59,50,0)));
  await seedPractice(page,s=>{s.settings.eyeCareMinutes=0});
  await button(page,'故事屋').click();
  await button(page,'睡前故事').click();
  await page.clock.pauseAt(new Date(new Date().setHours(20,59,59,0)));
  await page.evaluate(()=>{
    window.played=[];
    HTMLMediaElement.prototype.play=async function(){ window.played.push(this); };
    HTMLMediaElement.prototype.pause=function(){this.wasPaused=true};
  });
  await button(page,/开始睡前故事/).click();
  await button(page,'停止朗读').waitFor();
  const initial=await state(page);
  await page.clock.fastForward(1000);
  await checkBedtimeGate(page);
  assert.ok(await page.evaluate(()=>window.played.at(-1)?.wasPaused));
  const locked=await state(page);
  assert.equal(locked.stars,initial.stars);
  assert.deepEqual(locked.completedStories,initial.completedStories);
  await page.clock.fastForward(3*3600000);
  await goodnight(page).waitFor();
  await page.clock.fastForward(7*3600000-1);
  await goodnight(page).waitFor();
  await page.clock.fastForward(1);
  await button(page,'开启今天的岛屿探险').waitFor();
  assert.deepEqual((await state(page)).dailyMinutes,locked.dailyMinutes);
  assert.equal(await page.evaluate(()=>window.played.length),1);
});

test('夜间休息覆盖护眼解锁，刷新和恢复旧页面也没有游戏入口',async t=>{
  const page=await openApp(t);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  // Finish the live session's page-hide save before seeding a prior lock.
  await simulateVisibility(page,true);
  await page.evaluate(()=>{
    localStorage.ronger_care_clock_v2=JSON.stringify({usedMs:1200000,restUntil:0});
    sessionStorage.setItem('island:retry','math');
  });
  await page.clock.setFixedTime(new Date(2027,0,3,23,30));
  await page.context().setOffline(true);
  await page.reload();
  await goodnight(page).waitFor();
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  await checkBedtimeGate(page);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('island:retry')),null);
  await page.setViewportSize({width:320,height:480});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await goodnight(page).waitFor();
  await page.clock.setFixedTime(new Date(2027,0,4,7));
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  await page.getByRole('dialog',{name:'护眼休息'}).waitFor();
});

test('夜间休息在后台跨过 21 点后立即拦截游戏，恢复时不重开原游戏',async t=>{
  const page=await openApp(t);
  await button(page,'数学岛').click();
  await page.getByRole('heading',{name:/思维数学岛/}).waitFor();
  await simulateVisibility(page,true);
  await page.clock.setFixedTime(new Date(2027,0,3,21));
  await simulateVisibility(page,false);
  await goodnight(page).waitFor();
  await page.clock.setFixedTime(new Date(2027,0,4,7));
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await button(page,'开启今天的岛屿探险').waitFor();
});

async function atBedtime(t) {
  const page = await openApp(t);
  await seedPractice(page,s=>{s.settings.eyeCareMinutes=15; s.settings.restMinutes=5;});
  await page.clock.setSystemTime(new Date(2027,0,1,22,0));
  await page.clock.pauseAt(new Date(2027,0,1,22,0,5));
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await checkBedtimeGate(page);
  return page;
}

async function holdFor(page, ms) {
  await holdButton(page).hover();
  await page.mouse.down();
  await page.clock.fastForward(ms);
  await page.mouse.up();
}

async function answerBedtimeQuiz(page) {
  const form = page.getByRole('form',{name:'家长验证'});
  const [,a,b] = (await form.innerText()).match(/(\d+) × (\d+)/);
  await form.getByRole('textbox').fill(String(Number(a)*Number(b)));
  await button(page,'确认解锁').click();
  await button(page,'立即休息').waitFor();
}

test('夜间家长解锁须连续长按三秒，移开、短按、切后台和答错都不能进入',async t=>{
  const page = await atBedtime(t);
  await holdButton(page).click();
  await holdFor(page,2999);
  await page.clock.fastForward(3001);
  await checkBedtimeGate(page);
  await holdButton(page).hover();
  await page.mouse.down();
  await page.mouse.move(3,3);
  await page.clock.fastForward(3001);
  await page.mouse.up();
  await checkBedtimeGate(page);
  await holdButton(page).focus();
  await page.keyboard.down('Space');
  await simulateVisibility(page,true);
  await page.clock.fastForward(4000);
  await simulateVisibility(page,false);
  await page.keyboard.up('Space');
  await checkBedtimeGate(page);
  await holdFor(page,3000);
  await page.getByRole('textbox').fill('0');
  await button(page,'确认解锁').click();
  await page.getByText(/答案不对/).waitFor();
  assert.equal(await page.locator('.app-shell').count(),0);
  await button(page,'取消').click();
  await checkBedtimeGate(page);
});

test('夜间乘法解锁可恢复故事配音，10 分钟后停止，星星与护眼设置不变',async t=>{
  const page=await atBedtime(t);
  const before=await state(page);
  await holdFor(page,3000);
  await answerBedtimeQuiz(page);
  await page.getByText('临时解锁至 22:10').waitFor();
  await button(page,'故事屋').click();
  await page.evaluate(()=>{
    window.clips=[];
    HTMLMediaElement.prototype.play=async function(){this.stopped=false;window.clips.push(this);};
    HTMLMediaElement.prototype.pause=function(){this.stopped=true;};
  });
  await page.clock.fastForward(599999);
  await button(page,/开始听故事/).click();
  await button(page,'停止朗读').waitFor();
  assert.ok(await page.evaluate(()=>window.clips.length>0 && !window.clips.at(-1).stopped));
  await page.clock.fastForward(1);
  await checkBedtimeGate(page);
  assert.ok(await page.evaluate(()=>window.clips.at(-1).stopped));
  assert.equal((await state(page)).stars,before.stars);
  assert.deepEqual((await state(page)).settings,before.settings);
});

test('夜间家长键盘长按可选 30 分钟，能提前休息，刷新不保留临时解锁',async t=>{
  const page=await atBedtime(t);
  await holdButton(page).focus();
  await page.keyboard.down('Enter');
  await page.clock.fastForward(3000);
  await page.keyboard.up('Enter');
  await page.getByRole('radio',{name:'30 分钟'}).check();
  await answerBedtimeQuiz(page);
  await page.getByText('临时解锁至 22:30').waitFor();
  await simulateVisibility(page,true);
  await page.clock.fastForward(12*60000);
  await simulateVisibility(page,false);
  await button(page,'立即休息').click();
  await checkBedtimeGate(page);
  await holdFor(page,3000);
  await answerBedtimeQuiz(page);
  await page.reload();
  await checkBedtimeGate(page);
});

test('绘本书架入口单行显示，跨行跟读底色覆盖拼音、识字按钮和标点', async t=>{
  const page=await storyPlayback(t);
  for (const width of [1292,390,320]) {
    await page.setViewportSize({width,height:844});
    assert.ok(await page.locator('.book-start').evaluateAll(items=>items.length===32 && items.every(el=>{
      const box=el.getBoundingClientRect();
      return box.height<=parseFloat(getComputedStyle(el).lineHeight)+1 &&
        box.right<=el.closest('button').getBoundingClientRect().right;
    })));
  }
  await button(page,'逐句跟读').click();
  await page.getByRole('heading',{name:'三只小猪',exact:true}).click();
  const line=page.locator('.reading-line');
  await line.waitFor();
  for (const pinyin of [true,false]) {
    if (!pinyin) await button(page,'切换汉字拼音显示').click();
    for (const width of [390,897]) {
      await page.setViewportSize({width,height:844});
      assert.equal(await line.locator('rt').count()>0,pinyin);
      const result=await line.evaluate(el=>{
        const cells=[...el.children];
        const boxes=cells.map(cell=>cell.getBoundingClientRect());
        return {
          colors:[...new Set(cells.map(cell=>getComputedStyle(cell).backgroundColor))],
          rows:new Set(boxes.map(box=>Math.round(box.top))).size,
          covered:cells.every((cell,i)=>[...cell.querySelectorAll('ruby,rt')].every(part=>{
            const rect=part.getBoundingClientRect();
            return rect.top>=boxes[i].top-1 && rect.bottom<=boxes[i].bottom+1;
          })),
          uniform:boxes.every(box=>box.height===boxes[0].height),
          punctuationAttached:cells.every(cell=>!/^([，。！？])/u.test(cell.textContent)),
        };
      });
      assert.deepEqual(result.colors,['rgb(217, 243, 229)']);
      assert.ok(result.uniform && result.covered && result.punctuationAttached);
      if(width===390) assert.ok(result.rows>1);
    }
  }
});

test('夜间验证从长按结束计时，答错不延时，满十秒须重新长按并换题',async t=>{
  const page=await atBedtime(t);
  await holdFor(page,3000);
  const timer=page.getByRole('timer');
  const equation=page.getByText(/^\d+ × \d+ = \?$/);
  const result=async()=> (await equation.innerText()).match(/\d+/g).map(Number).reduce((a,b)=>a*b);
  const first=await result();
  assert.equal(await timer.innerText(),'剩余 10 秒');
  await page.clock.fastForward(9000);
  await page.getByRole('textbox').fill('0');
  await button(page,'确认解锁').click();
  await page.getByText(/答案不对/).waitFor();
  await page.getByRole('textbox').fill(String(first));
  await page.clock.fastForward(999);
  assert.equal(await timer.innerText(),'剩余 1 秒');
  await page.clock.fastForward(1);
  await checkBedtimeGate(page);
  await page.getByText(/验证超时/).waitFor();
  await holdFor(page,3000);
  assert.notEqual(await result(),first);
  assert.equal(await page.getByRole('textbox').inputValue(),'');
  await simulateVisibility(page,true);
  await simulateVisibility(page,false);
  await checkBedtimeGate(page);
  await page.getByText(/验证已中断/).waitFor();
  await holdFor(page,3000);
  await page.clock.fastForward(9999);
  await answerBedtimeQuiz(page);
});

test('家长中心验证超时清空答案，计时器延迟时也拒绝正确答案，重新出题可进入',async t=>{
  const page=await openApp(t);
  await button(page,'家长中心').click();
  const input=page.getByPlaceholder('请输入正确答案');
  const submit=button(page,'验证并进入家长中心');
  const fill=async()=>{
    const [a,b]=(await page.locator('#parent-equation').innerText()).match(/\d+/g).map(Number);
    await input.fill(String(a*b));
  };
  await fill();
  await page.clock.fastForward(10000);
  await page.getByText(/验证超时/).waitFor();
  await button(page,'重新出题').click();
  assert.equal(await input.inputValue(),'');
  await fill();
  await page.evaluate(()=>{
    const now=Date.now;
    Date.now=()=>now()+11000;
    try { document.querySelector('#parent-equation').closest('form').requestSubmit(); }
    finally { Date.now=now; }
  });
  await page.getByText(/验证超时/).waitFor();
  await button(page,'重新出题').click();
  await simulateVisibility(page,true);
  await simulateVisibility(page,false);
  await page.getByText(/验证已中断/).waitFor();
  await button(page,'重新出题').click();
  await fill();
  await submit.click();
  await button(page,'导出进度 JSON').waitFor();
});

test('护眼默认 40 分钟，旧版 20 分钟随升级调整，家长重新选 20 分钟可保留', async t=>{
  const page=await openApp(t);
  const setting=page.getByLabel('单次护眼休息提醒');
  await parents(page);
  assert.equal(await setting.inputValue(),'40');
  await page.evaluate(()=>{
    const save=JSON.parse(localStorage.ronger_island_state_v1);
    save.settings={eyeCareMinutes:20};
    localStorage.ronger_island_state_v1=JSON.stringify(save);
  });
  await page.reload();
  await parents(page);
  assert.equal(await setting.inputValue(),'40');
  await setting.selectOption('20');
  await page.waitForFunction(()=>JSON.parse(localStorage.ronger_island_state_v1).settings.careIntervalVersion===2);
  await page.reload();
  await parents(page);
  assert.equal(await setting.inputValue(),'20');
});
