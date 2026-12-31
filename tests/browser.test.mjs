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

async function openApp(t, chars = [], gpu = false) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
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
  const page = await openApp(t);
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
  await button(page, /下载离线课程/).click();
  await page.getByText(/内置课程已可离线使用|缓存失败/).waitFor({ timeout: 145000 });
  await page.getByText('内置课程已可离线使用').waitFor();
  if (process.env.QA_SCREENSHOTS) {
    await page.getByText('离线课程', { exact:true }).scrollIntoViewIfNeeded();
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
  const page = await openApp(t);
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
  const page=await openApp(t,[],true);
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
  await page.clock.install();
  await page.reload();
  await button(page,'开启今天的岛屿探险').waitFor();
  await page.clock.pauseAt(new Date(Date.now()+2000));
  await simulateVisibility(page,true);
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.ronger_care_clock_v2));
  const saved=await read();
  await page.clock.fastForward(30*60000);
  assert.deepEqual(await read(),saved);
  await simulateVisibility(page,false);
  await page.clock.fastForward(20*60000);
  const dialog=page.getByRole('dialog',{name:'护眼休息'});
  await dialog.waitFor();
  assert.equal(await page.locator('main').evaluate(el=>!!el.closest('[inert]')),true);
  const lock=await read();
  assert.ok(lock.restUntil>0);
  assert.equal(Object.values((await state(page)).dailyMinutes).reduce((n,m)=>n+m,0),20);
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
