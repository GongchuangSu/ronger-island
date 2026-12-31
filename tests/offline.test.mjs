import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../scripts/offline-worker.js',import.meta.url),'utf8');

// Exercise the shipped worker with deterministic browser storage failures.
function island() {
  const scope='https://example.invalid/island/';
  const manifest={version:'test',shell:['index.html'],extra:['a','b','c'],sizes:[10,20,30],bytes:60};
  const listeners={};
  const shell=new Set([scope+'index.html']);
  const courses=new Set([scope+'b']);
  const requests=[];
  const faults=new Map();
  const caches={
    async open(name){
      const store=name.endsWith(':courses')?courses:shell;
      return {
        async keys(){return [...store].map(url=>({url}));},
        async put(url){
          if(faults.has(url)) throw new DOMException('storage failure',faults.get(url));
          store.add(url);
        },
      };
    },
    async delete(){courses.clear();},
  };
  runInNewContext(source,{
    URL,manifest,caches,
    self:{registration:{scope},addEventListener:(key,handler)=>listeners[key]=handler},
    async fetch(url){
      requests.push(url);
      if (faults.get(url)==='network') throw new TypeError('offline');
      return {ok:true,headers:new Headers()};
    },
  });
  async function send(data){
    let result,work;
    const port={postMessage(value){result=structuredClone(value);}};
    listeners.message({data,ports:[port],source:{url:scope},waitUntil(p){work=p;}});
    await work;
    port.onmessage();
    return result;
  }
  return {scope,requests,send,faults,courses,shell};
}

test('离线包按缺失文件计算剩余大小，断网重试只请求上次失败的文件',async()=>{
  const {scope,requests,send,faults}=island();
  const first=await send('connect');
  assert.equal(first.remainingBytes,40);
  assert.equal(first.paused,true);
  faults.set(scope+'a','network');
  const failed=await send('download');
  assert.equal(failed.error,'failed');
  assert.equal(failed.done,2);
  assert.equal(failed.remainingBytes,10);
  assert.equal(failed.busy,false);
  faults.clear();
  requests.length=0;
  const done=await send('download');
  assert.deepEqual(requests,[scope+'a']);
  assert.equal(done.remainingBytes,0);
  assert.equal(done.error,null);
  assert.equal(done.done,done.total);
});

test('存储配额与权限错误分开报告，删除课程包保留首页',async()=>{
  for(const [name,reason] of [['QuotaExceededError','quota'],['SecurityError','permission']]){
    const {send,faults,scope,shell}=island();
    faults.set(scope+'a',name);
    const status=await send('download');
    assert.equal(status.error,reason);
    assert.equal(status.remainingBytes,10);
    const cleared=await send('remove');
    assert.equal(cleared.done,0);
    assert.equal(cleared.remainingBytes,60);
    assert.equal(cleared.paused,false);
    assert.equal(cleared.shellReady,true);
    assert.ok(shell.has(scope+'index.html'));
  }
});

test('课程包已完整也要检查启动文件，修复时不重复下载课程',async()=>{
  const {send,requests,shell,scope}=island();
  await send('download');
  requests.length=0;
  shell.clear();
  const broken=await send('connect');
  assert.equal(broken.done,broken.total);
  assert.equal(broken.shellReady,false);
  assert.equal((await send('download')).shellReady,true);
  assert.deepEqual(requests,[scope+'index.html']);
});
