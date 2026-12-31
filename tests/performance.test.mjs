import test from 'node:test';
import assert from 'node:assert/strict';
import { sceneProfile, pixelRatio, runScene } from '../src/utils/sceneLoop.ts';
import { cardSubjects, totals, homeAudio } from '../src/data/courseIndex.ts';
import { AUDIO_MANIFEST } from '../src/data/audioManifest.ts';
import { cards } from '../src/data/practice.ts';
import { planFor, report } from '../src/utils/learning.ts';
import { DEFAULT_STATE } from '../src/store/defaults.ts';

test('首页小索引与课程题号、学科、录音一致',()=>{
  assert.equal(cardSubjects.size,cards.size);
  for(const [id,card] of cards) assert.equal(cardSubjects.get(id),card.subject,id);
  assert.ok(Object.keys(homeAudio).length>0);
  for(const [key,file] of Object.entries(homeAudio)) assert.equal(file,AUDIO_MANIFEST[key]);
  assert.equal(totals.math,[...cards.keys()].filter(id=>id.startsWith('math:')).length);
});

test('30 天满量历史按本地日期边界统计，当天作答不影响调档',()=>{
  const history=[];
  for(let d=1;d<=30;d++){
    const date='2026-12-'+String(d).padStart(2,'0');
    for(const id of cards.keys()) history.push({date,id,result:d===30?'wrong':'right',review:false,solved:d!==30});
  }
  const learning={history,pending:{}};
  const state={...DEFAULT_STATE,dailyQuest:{...DEFAULT_STATE.dailyQuest,date:'2026-12-30'},learning};
  const data=report(learning,state.dailyQuest.date);
  assert.equal(data.days,7);
  assert.equal(data.stats.reduce((n,s)=>n+s.total,0),7*cards.size);
  assert.equal(data.stats.reduce((n,s)=>n+s.wrong,0),cards.size);
  assert.ok(planFor(state).steps.every(s=>s.level===7));
});

test('显示密度和画布面积双重限制，低配和减少动效设备限制帧率',()=>{
  const normal=sceneProfile(8,8);
  const low=sceneProfile(4);
  assert.equal(low.fps,30);
  assert.equal(sceneProfile(8,4).shadowSize,512);
  assert.equal(sceneProfile(8,8,true).fps,30);
  assert.equal(normal.fps,60);
  assert.equal(pixelRatio(390,335,3,normal),2);
  assert.equal(pixelRatio(390,335,3,low),1.5);
  for(const p of [low,normal]){
    for(const [w,h] of [[320,300],[1280,800],[2560,1440]]) {
      const ratio=pixelRatio(w,h,3,p);
      assert.ok(Math.floor(w*ratio)*Math.floor(h*ratio)<=p.pixels);
    }
  }
});

test('120Hz 刷新按 30fps 绘制，静止休眠、合并唤醒、隐藏和销毁不再排帧',()=>{
  const original = new Map(['document','IntersectionObserver','requestAnimationFrame','cancelAnimationFrame']
    .map(key=>[key,globalThis[key]]));
  try {
    const frames = new Map();
    let seq=0;
    globalThis.document=new EventTarget();
    globalThis.IntersectionObserver=class { observe(){} disconnect(){} };
    globalThis.requestAnimationFrame=cb=>{frames.set(++seq,cb);return seq;};
    globalThis.cancelAnimationFrame=id=>frames.delete(id);
    const advance=now=>{
      assert.equal(frames.size,1);
      const [[id,cb]]=frames;
      frames.delete(id);
      cb(now);
    };
    let count=0, moving=true;
    const stop=runScene(new EventTarget(),dt=>{
      if(!moving && count>31) assert.equal(dt,0);
      count++;
      return moving;
    },assert.fail,30);
    for(let i=0;i<120;i++) advance(i*1000/120);
    assert.equal(count,30);
    moving=false;
    advance(1000);
    assert.equal(frames.size,0);
    stop.invalidate();
    stop.invalidate();
    advance(5000);
    assert.equal(count,32);
    document.hidden=true;
    document.dispatchEvent(new Event('visibilitychange'));
    stop.invalidate();
    assert.equal(frames.size,0);
    document.hidden=false;
    document.dispatchEvent(new Event('visibilitychange'));
    advance(9000);
    assert.equal(count,33);
    stop();
    stop.invalidate();
    assert.equal(frames.size,0);
  } finally {
    for(const [key,value] of original) {
      if(value===undefined) delete globalThis[key];
      else globalThis[key]=value;
    }
  }
});
