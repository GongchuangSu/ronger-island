import test from 'node:test';
import assert from 'node:assert/strict';
import { validStory } from '../src/utils/storyValidation.ts';
import { generateAiStory, storyEndpoint } from '../src/utils/aiStory.ts';
import { BUILTIN_STORIES } from '../src/data/storyData.ts';
import { DEFAULT_STATE } from '../src/store/defaults.ts';
import { parseBackup } from '../src/store/backup.ts';

const sample = BUILTIN_STORIES[0];
const config = {...DEFAULT_STATE.settings.ai, apiKey:'fake-test-key', baseUrl:'https://example.invalid/v1/'};

test('拒绝缺页、重复、死循环、不可达页、混合跳转和异常测验，备份导入使用同一套检查',()=>{
  assert.ok(validStory(sample));
  for (const corrupt of [
    b=>b.pages[0].nextPageId='missing',
    b=>b.pages[1].id=b.pages[0].id,
    b=>b.pages[1].choices[0].nextPageId='p1',
    b=>b.pages.at(-1).nextPageId='p1',
    b=>b.pages[0].nextPageId='p4',
    b=>b.pages[1].nextPageId='p4',
    b=>b.pages[1].choices=[],
    b=>b.pages[0].text='长'.repeat(301),
    b=>b.pages[0].illustration='https://example.invalid/image.jpg',
    b=>b.quiz=[],
    b=>b.quiz[0].options.forEach(o=>o.isCorrect=true),
    b=>b.quiz[0].options.forEach(o=>o.isCorrect=false),
    b=>b.quiz[0].options.forEach(o=>o.label='重复'),
  ]) {
    const book = structuredClone(sample);
    corrupt(book);
    assert.equal(validStory(book),false,String(corrupt));
    assert.throws(()=>parseBackup(JSON.stringify({...DEFAULT_STATE,aiStories:[book]})));
  }
});

test('接收地址预览与请求共用校验，拒绝包含凭证、片段、参数和非本机明文地址',()=>{
  for (const baseUrl of ['http://example.invalid','https://user@example.invalid','https://example.invalid?key=1',
    'https://example.invalid/#other','file:///tmp','invalid']) {
    assert.throws(()=>storyEndpoint({...config, baseUrl}));
  }
  assert.equal(storyEndpoint(config),'https://example.invalid/v1/chat/completions');
  assert.equal(storyEndpoint({...config,baseUrl:'http://localhost:8080'}),'http://localhost:8080/chat/completions');
});

test('两种服务协议使用匿名请求、禁止重定向，仅保留审核字段及本地插图',async t=>{
  for(const provider of ['openai','gemini']) {
    const settings = {...config,provider};
    const raw = structuredClone(sample);
    raw.pages[0].unreviewed='hidden';
    raw.pages[0].illustration='https://example.invalid/remote';
    const body = JSON.stringify(raw);
    const mock=t.mock.method(globalThis,'fetch',async (url,options)=>{
      assert.equal(url,storyEndpoint(settings));
      assert.equal(options.redirect,'error');
      assert.equal(options.credentials,'omit');
      assert.equal(options.referrerPolicy,'no-referrer');
      assert.doesNotMatch(options.body,/fake-test-key|不发昵称/);
      assert.match(options.body,/寻找彩虹/);
      if (provider==='gemini') assert.equal(options.headers['x-goog-api-key'],config.apiKey);
      else assert.equal(options.headers.Authorization,'Bearer '+config.apiKey);
      return Response.json(provider==='gemini' ? {candidates:[{content:{parts:[{text:body}]}}]} :
        {choices:[{message:{content:body}}]});
    });
    const book=await generateAiStory(settings,{theme:'寻找彩虹',targetChars:['日'],childName:'不发昵称'});
    assert.ok(validStory(book));
    assert.doesNotMatch(JSON.stringify(book),/hidden|example.invalid/);
    mock.mock.restore();
  }
});

import { bookAudio, cast, storyKey, storyLines, narration } from '../src/data/storyVoices.ts';
import { STORY_AUDIO } from '../src/data/storyAudio.ts';
import { readFileSync } from 'node:fs';

test('全部绘本按书名独立开场，所有页面、分支与问答都有可读取的角色配音',()=>{
  const files = new Set();
  const voices = new Set();
  const titles = new Set();
  for (const book of BUILTIN_STORIES) {
    assert.ok(validStory(book));
    const lines=bookAudio(book);
    assert.deepEqual(lines[0],narration(book.title));
    titles.add(STORY_AUDIO[storyKey(lines[0])]);
    assert.ok(storyLines(book,book.pages[0]).some(l=>l.speaker!=='旁白'));
    for (const page of book.pages) {
      const segments=storyLines(book,page);
      assert.equal(segments.map(l=>l.text).join(''),page.text);
      assert.equal(segments.filter(l=>l.speaker!=='旁白').map(l=>l.text).join(''),
        (page.text.match(/“[^”]+”/gu)??[]).join(''));
    }
    for(const line of lines) {
      voices.add(cast[line.speaker]);
      const file=STORY_AUDIO[storyKey(line)];
      assert.ok(file,storyKey(line));
      files.add(file);
      const bytes=readFileSync('public/audio/'+file);
      assert.equal(bytes.toString('ascii',4,8),'ftyp');
      assert.ok(bytes.includes('mdat') && bytes.includes('moov'));
    }
  }
  assert.equal(titles.size,32);
  assert.equal(voices.size,5);
  assert.equal(files.size,Object.keys(STORY_AUDIO).filter(k=>k.startsWith('story|')).length);
});

import { HANZI_MAP } from '../src/data/hanziData.ts';
import { CLASSIC_STORIES, classicGuides } from '../src/data/classicStories.ts';

test('28 本经典故事的 112 个场景各有独立插画、读后提问与分龄信息',()=>{
  assert.equal(CLASSIC_STORIES.length,28);
  const images = new Set();
  for (const book of CLASSIC_STORIES) {
    const [age,group,prompt] = classicGuides.get(book.id);
    assert.ok([5,6,7].includes(age) && ['童话','寓言','民间'].includes(group) && prompt.endsWith('？'));
    assert.equal(book.pages.length,4);
    assert.equal(book.coverImage,book.pages[0].illustration);
    assert.ok(book.targetChars.every(c=>HANZI_MAP[c] && book.pages.some(p=>p.text.includes(c))));
    for(const [i,p] of book.pages.entries()) {
      assert.equal(p.nextPageId,book.pages[i+1]?.id);
      assert.equal((p.text.match(/“/g)??[]).length,p.speaker ? 1 : 0);
      const jpg=readFileSync('public'+p.illustration);
      assert.equal(jpg.readUInt16BE(),0xffd8);
      assert.equal(jpg.readUInt16BE(jpg.length-2),0xffd9);
      images.add(p.illustration);
    }
  }
  assert.equal(images.size,112);
});

test('同文不同角色分开索引，自创书不借用原书角色，分句保留标点',()=>{
  assert.notEqual(storyKey({speaker:'绒绒',text:'晚安'}),storyKey(narration('晚安')));
  const text='“回家吗？”嗯！我们走吧';
  const lines=storyLines({...sample,isAiGenerated:true},{...sample.pages[0],text});
  assert.ok(lines.every(l=>l.speaker==='旁白'));
  assert.equal(lines.map(l=>l.text).join(''),text);
});

test('每条内置绘本路径都有展开的情节，分句可独立跟读',()=>{
  for (const book of BUILTIN_STORIES) {
    function visit(page, length) {
      const lines = storyLines(book,page);
      assert.ok(lines.length >= 3,book.title+' '+page.id);
      assert.ok(lines.every(line=>line.text.length <= 60), book.title+' '+page.id);
      const total = length + page.text.match(/\p{Script=Han}/gu).length;
      const targets = page.choices?.map(c=>c.nextPageId) ?? (page.nextPageId ? [page.nextPageId] : []);
      if (!targets.length) assert.ok(total>=280,book.title+' '+total);
      for (const id of targets) visit(book.pages.find(p=>p.id===id),total);
    }
    assert.ok(validStory(book));
    visit(book.pages[0],0);
  }
});
