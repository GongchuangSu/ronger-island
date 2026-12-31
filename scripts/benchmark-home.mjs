// Cold browser contexts, no service worker or cached course data. Timing is diagnostic.
import { daytimeZone } from './daytime.mjs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import assert from 'node:assert/strict';

const server = await preview({ preview:{host:'127.0.0.1',port:0,open:false} });
let browser;
try {
  browser = await chromium.launch({channel:'chrome'});
  const samples = [];
  for (let i=0; i<5; i++) {
    const page = await browser.newPage({timezoneId:daytimeZone,viewport:{width:390,height:844},deviceScaleFactor:2,serviceWorkers:'block'});
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    await page.addInitScript(()=>{
      const observer = new MutationObserver(()=>{
        const cta = Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('开启今天的岛屿探险'));
        if (!cta || !cta.offsetWidth) return;
        window.buttonReady = performance.now();
        observer.disconnect();
      });
      observer.observe(document,{childList:true,subtree:true});
    });
    await page.goto(server.resolvedUrls.local[0]);
    const map = page.getByAltText('绒耳奇幻岛全景互动地图');
    await map.evaluate(img=>img.decode());
    const sample = await page.evaluate(()=>{
      const entries = performance.getEntriesByType('resource');
      const js = entries.filter(e=>new URL(e.name).pathname.endsWith('.js'));
      const sum = items=>items.reduce((n,e)=>n+e.decodedBodySize,0);
      return {
        buttonMs: Math.round(window.buttonReady),
        mapMs: Math.round(performance.now()),
        scripts: js.length, jsBytes:sum(js), resourceBytes:sum(entries),
      };
    });
    assert.ok(sample.buttonMs > 0 && sample.jsBytes > 0);
    console.log(sample);
    samples.push(sample);
    await page.close();
  }
  const median = key=>samples.map(s=>s[key]).sort((a,b)=>a-b)[2];
  console.log('Median',Object.fromEntries(Object.keys(samples[0]).map(k=>[k,median(k)])));
} finally {
  await browser?.close();
  await server.close();
}
