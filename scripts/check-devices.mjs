import { daytimeZone } from './daytime.mjs';
import { chromium, webkit, firefox, devices } from 'playwright-core';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const dir = process.env.QA_SCREENSHOTS;
if (dir) await mkdir(dir,{recursive:true});
const server = await preview({preview:{host:'127.0.0.1',port:0,open:false}});
const issues = [];
const islands = ['汉字岛','故事屋','英语角','数学岛','百科馆','积木岛','萌宠屋','奇幻岛'];
const titles = ['趣味汉字岛','互动故事屋','快乐英语角','思维数学岛','百科','平面图纸','绒绒的萌宠小屋'];
const sizes = [[320,568],[390,844],[844,390],[768,1024],[1024,768],[1366,840],[390,844,20]];
try {
  for (const name of (process.env.ENGINES || 'chrome').split(',')) {
    const browser = await ({chrome:chromium,webkit,firefox})[name].launch(name==='chrome'?{channel:'chrome'}:{});
    try {
      const page = await browser.newPage({timezoneId:daytimeZone,reducedMotion:'reduce',hasTouch:true});
      page.setDefaultTimeout(10000);
      page.on('pageerror',error=>issues.push(error.message));
      await page.addInitScript(()=>Object.defineProperty(window,'WebGLRenderingContext',{value:undefined}));
      await page.goto(server.resolvedUrls.local[0]);
      const btn = label=>page.getByRole('button',{name:label,exact:true}).first();
      await btn('开启今天的岛屿探险').waitFor();
      for (const [width,height,size=16] of sizes) {
        await page.setViewportSize({width,height});
        await page.evaluate(n=>document.documentElement.style.fontSize=n+'px',size);
        for (const [i,label] of islands.entries()) {
          await btn(label).click();
          await (i===7?btn('开启今天的岛屿探险'):page.locator('main h1').filter({hasText:titles[i]}).first()).waitFor();
          await page.evaluate(()=>document.fonts.ready);
          const id = [name,width,size,label].join('-');
          const overflow = await page.evaluate(()=>{
            if (document.documentElement.scrollWidth<=innerWidth+1) return '';
            return Array.from(document.querySelectorAll('main *')).filter(e=>e.getBoundingClientRect().right>innerWidth+1)
              .slice(0,3).map(e=>e.tagName+' '+e.className).join(' | ')||'page';
          });
          if (overflow) issues.push(id+' '+overflow);
          const collisions = await page.locator('.course-modes button, .lesson-trail button').evaluateAll(nodes=>{
            const boxes = nodes.map(n=>n.getBoundingClientRect()).filter(b=>b.width);
            return boxes.some((a,i)=>a.height<43.9 || a.x<0 || a.right>innerWidth+1 || boxes.slice(i+1).some(b=>
              Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1));
          });
          if (collisions) issues.push(id+' touch targets');
          if (dir) await page.screenshot({path:dir+'/'+id+'.jpg',quality:78});
        }
        console.log(name,width,size,'8 islands',issues.length);
      }
      const cycles = Number(process.env.STRESS_CYCLES ?? 0);
      const counts=[];
      for(let cycle=0;cycle<cycles;cycle++) {
        for(const [i,label] of islands.entries()) {
          await btn(label).click();
          await (i===7?btn('开启今天的岛屿探险'):page.locator('main h1').filter({hasText:titles[i]}).first()).waitFor();
        }
        counts.push(await page.locator('main *').count());
      }
      if (cycles) {
        console.log('navigation stress',cycles*8,'home DOM counts',counts);
        assert.ok(Math.max(...counts)-Math.min(...counts)<10);
      }
      if(name!=='firefox') {
        for (const model of name==='webkit'?['iPhone 13','iPad (gen 7)']:['Pixel 5']) {
          await touchCourse(browser,model);
        }
      }
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
assert.deepEqual(issues,[]);

async function touchCourse(browser,model) {
  assert.ok(devices[model],model);
  const page = await browser.newPage({timezoneId:daytimeZone,...devices[model],reducedMotion:'reduce'});
  page.on('pageerror',error=>issues.push(model+' '+error.message));
  page.setDefaultTimeout(9000);
  await page.goto(server.resolvedUrls.local[0]);
  const tap = label=>page.getByRole('button',{name:label,exact:typeof label==='string'}).first().tap();
  async function inspect(label,locator) {
    await locator.waitFor();
    await locator.evaluate(el=>el.scrollIntoView({block:'center'}));
    const clipped = await locator.evaluate(el=>{
      const rect = el.getBoundingClientRect();
      return rect.left < -1 || rect.right > innerWidth+1 || document.documentElement.scrollWidth>innerWidth+1;
    });
    if(clipped) issues.push(model+' '+label);
    if(dir) await page.screenshot({path:dir+'/'+model+'-'+label+'.jpg',quality:84,scale:'css'});
  }
  await tap('汉字岛');
  await page.getByText('日',{exact:true}).tap();
  await inspect('范字',page.locator('.hanzi-model'));
  await tap(/返回自然奇观岛/);
  await tap('数学岛');
  await page.locator('.lesson-trail summary').tap();
  await tap('7 岁 · 倒推数量');
  await tap('想一想');
  await tap('看解法');
  await inspect('倒推',page.getByText(/原来有 7 张/));
  await tap('英语角');
  await tap(/自然拼读/);
  await tap('慢速听词');
  await tap('cat');
  await inspect('首音',page.getByText(/听对啦/));
  await tap('故事屋');
  await tap('5 岁档');
  await tap(/开始听故事/);
  await tap('逐句跟读');
  const currentLine = page.locator('.reading-line');
  const firstLine = await currentLine.textContent();
  assert.ok(firstLine && await currentLine.locator('button').count() > 0);
  await tap('下一句');
  await inspect('跟读',currentLine);
  assert.notEqual(await currentLine.textContent(),firstLine);
  await tap('上一句');
  assert.equal(await currentLine.textContent(),firstLine);
  assert.ok(await page.getByRole('button',{name:'上一句'}).isDisabled());
  await tap('返回故事书架');
  await tap('萌宠屋');
  await inspect('护照',page.getByText(/绒绒探险护照/));
  await page.close();
  console.log(model,'5 touch flows');
}
