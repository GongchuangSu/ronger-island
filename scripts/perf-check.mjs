// Deterministic budgets for the production build. Wall-clock timings are
// collected separately because shared CI machines have variable load.
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { readFileSync, statSync, readdirSync } from 'node:fs';

const read = path => readFileSync('dist/' + path);
const size = path => statSync('dist/' + path).size;
const html = read('index.html').toString();
const manifest = JSON.parse(read('sw.js').toString().split('\n')[0].slice('const manifest = '.length,-1));
const scripts = readdirSync('dist/assets').filter(x=>x.endsWith('.js')).map(x=>'assets/'+x);
const initial = [...new Set(Array.from(html.matchAll(/(?:src|href)="[^"]*?(assets\/[^"]+\.js)"/g), m=>m[1]))];
assert.ok(initial.length, '未识别入口脚本');
assert.ok(initial.every(path=>manifest.shell.includes(path)), '入口脚本缺少离线缓存');
const sum = (files, measure=size)=>files.reduce((n,f)=>n+measure(f),0);
function budget(label,actual,max) {
  console.log(label, actual, '/', max, 'bytes');
  assert.ok(actual>0 && actual<=max, label+' 超过预算或未找到资源');
}
assert.deepEqual(manifest.sizes,manifest.extra.map(size),'离线课程文件大小与清单不一致');
assert.equal(sum(manifest.extra),manifest.bytes,'离线课程总字节数错误');
budget('入口 JS',sum(initial),350000);
budget('入口 JS gzip',sum(initial,p=>gzipSync(read(p)).length),112000);
budget('单个 JS 最大体积',Math.max(...scripts.map(size)),420000);
budget('共享 3D 引擎合计',sum(scripts.filter(p=>/\/(three-|OrbitControls-)/.test(p))),640000);
budget('离线启动包',sum(manifest.shell),1150000);
budget('手机地图',size('images/island-map-800.webp'),85000);
budget('桌面地图',size('images/island-map-full.webp'),220000);
for (const prefix of ['audioManifest','BrickGuide','PracticePage','ParentCenter']) {
  assert.ok(manifest.shell.some(file=>file.startsWith('assets/'+prefix+'-')),prefix+' 未加入离线启动包');
}
assert.ok(!manifest.shell.some(file=>/three-|OrbitControls|BrickIsland|IslandMap3D/.test(file)), '离线启动不应预取 3D');
assert.ok(!manifest.extra.some(file=>/\/(island-hero|island-map-full|family-duo|mascot-bunny)\.jpg$/.test(file)));
