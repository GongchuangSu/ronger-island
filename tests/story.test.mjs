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
