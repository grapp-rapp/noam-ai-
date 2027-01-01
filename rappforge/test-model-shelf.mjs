import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
import {File} from 'node:buffer';
import vm from 'node:vm';
const source=readFileSync('model-shelf.mjs','utf8');
const pinned=vm.runInNewContext(source.replaceAll('export ','')+'\nMODELS');
const launcher=readFileSync('RappForge-Local.cmd','utf8');
for(const m of [pinned.tiny,pinned.balanced,pinned.ministral]){
 assert.ok(launcher.includes(m.url));
 assert.ok(launcher.includes(String(m.size)));
}
assert.ok(readFileSync('gguf-engine.mjs','utf8').includes(pinned.balanced.name));
assert.ok(launcher.includes(pinned.ministral.sha256));
for(const id of Object.keys(pinned)){
 assert.match(pinned[id].url,/^https:\/\/huggingface\.co\/[^ ]+\/resolve\/[a-f0-9]{40}\/[^ ]+\.gguf$/);
 assert.match(pinned[id].sha256,/^[a-f0-9]{64}$/);
 assert.match(pinned[id].blockDigest,/^[a-f0-9]{64}$/);
}
const fixtures={
 tiny:Buffer.from([71,71,85,70,3,0,0,0,...Array(111).fill(44)]),
 balanced:Buffer.from([71,71,85,70,3,0,0,0,...Array(120).fill(17)])
};
const sha256=b=>createHash('sha256').update(b).digest();
function expected(bytes){
 const digests=[];
 for(let i=0;i<bytes.length;i+=32)digests.push(sha256(bytes.subarray(i,i+32)));
 return sha256(Buffer.concat(digests)).toString('hex');
}
const files=new Map([['personal.gguf',new File(['mine'],'personal.gguf')]]);
const missing=()=>new DOMException('Not found','NotFoundError');
let quota=1e9,denyWrite=false,denyMerge=false,requests=[],calls=[],server=fixtures,respond;
function directory(folder=''){
 return {
  async getDirectoryHandle(name){
   return directory(folder===''&&name==='cache'?'':folder+name+'/');
  },
  async getFileHandle(name,options){
   const path=folder+name;
   if(!files.has(path)&&!options?.create)throw missing();
   return {
    async getFile(){return files.get(path)},
    async createWritable(){
     const blocks=[];
     return {
      async write(b){if(denyWrite||denyMerge&&name.endsWith('.gguf'))throw new DOMException('Disk full','QuotaExceededError');blocks.push(Buffer.from(b))},
      async close(){files.set(path,new File(blocks,name))},
      async abort(){blocks.length=0}
     };
    }
   };
  },
  async removeEntry(name){
   const path=folder+name;
   let found=false;
   for(const key of files.keys())if(key===path||key.startsWith(path+'/')){files.delete(key);found=true}
   if(!found)throw missing();
  }
 };
}
const navigator={storage:{
 async getDirectory(){return directory()},
 async estimate(){return {quota,usage:files.size}}
}};
function reply(data,start=0,ignoreRange=false){
 const n=ignoreRange?0:start;
 const bytes=data.subarray(n);
 return new Response(new ReadableStream({
  start(c){
   for(const part of [bytes.subarray(0,5),bytes.subarray(5,94),bytes.subarray(94)])if(part.length)c.enqueue(part);
   c.close()
  }
 }),n?{status:206,headers:{'Content-Range':'bytes '+n+'-'+(data.length-1)+'/'+data.length}}:{});
}
const scope=vm.createContext({
 navigator,AbortController,crypto:webcrypto,setTimeout,clearTimeout,File,Blob,
 async fetch(url,options){
  assert.equal(options.credentials,'omit');
  assert.equal(options.cache,'no-store');
  assert.equal(options.referrerPolicy,'no-referrer');
  const target=url.split('?')[0];
  const id=target===pinned.tiny.url?'tiny':'balanced';
  assert.equal(target,pinned[id].url);
  const range=options.headers.Range?.match(/^bytes=(\d+)-(\d+)$/);
  if(options.headers.Range)assert.ok(range);
  const start=Number(range?.[1]||0);
  calls.push({url,range:options.headers.Range});
  requests.push([id,start]);
  const data=server[id];
  if(respond)return respond(data,start,options.signal,range);
  if(!data)return new Response('offline',{status:503});
  return reply(data,start);
 }
});
let code=source.replace('Object.assign(MODELS,otherModels);','').replaceAll('export ','').replace('8*1024*1024','32')
 .replace('STORAGE_MS=8000','STORAGE_MS=65').replace('STALL_MS=45000','STALL_MS=40').replace('800*(2**retry)','1');
for(const [id,m] of Object.entries(pinned)){
 if(!fixtures[id])continue;
 code=code.replace(m.blockDigest,expected(fixtures[id])).replace(String(m.size),String(fixtures[id].length));
}
const moduleText=code+'\n({prepareBoth,prepareOne,startOne,importModel,modelURL,shelfStatus,shelfFile,clearShelf})';
const {prepareBoth,prepareOne,startOne,importModel,modelURL,shelfFile,shelfStatus,clearShelf}=vm.runInContext(moduleText,scope);
const restart=()=>vm.runInNewContext(moduleText,{navigator,AbortController,crypto:webcrypto,setTimeout,clearTimeout,File,fetch:scope.fetch});
const status=async()=>({...await shelfStatus()});
const reset=async()=>{await clearShelf();server=fixtures;respond=null;requests=[];calls=[];quota=1e9;denyMerge=false};
const contents=async id=>Buffer.from(await (await shelfFile(id)).arrayBuffer());
const partList=()=>[...files.keys()].filter(n=>n.includes('.parts/'));
assert.deepEqual(await status(),{tiny:false,balanced:false});
assert.equal(await shelfFile('__proto__'),null);
assert.throws(()=>modelURL('bad'),/Choose/);
await assert.rejects(prepareOne('__proto__'),/Choose/);
for(const id of ['tiny','balanced'])assert.equal(modelURL(id),pinned[id].url);
quota=2;
await assert.rejects(prepareBoth(),/Insufficient browser storage/);
quota=1e9;
assert.equal(requests.length,0);
denyWrite=true;
await assert.rejects(prepareBoth(),/storage is full/);
denyWrite=false;
const bad=Buffer.from(fixtures.tiny);bad[40]++;
for(const [tiny,why] of [[bad,/Integrity check/],[Buffer.alloc(119),/GGUF/],[bad.subarray(0,-1),/Incomplete/],[Buffer.concat([bad,Buffer.alloc(1)]),/size/]]){
 await reset();
 server={...fixtures,tiny};
 respond=data=>reply(data,0);
 await assert.rejects(prepareBoth(),why);
 assert.equal(await shelfFile('tiny'),null);
 if(tiny===bad)assert.equal(partList().length,0);
}
await reset();
server={tiny:fixtures.tiny};
await assert.rejects(prepareBoth(),/HTTP 503/);
assert.deepEqual(await status(),{tiny:true,balanced:false});
assert.equal(requests.length,4);
server=fixtures;
const log=[];
assert.deepEqual({...await prepareBoth({onProgress:m=>log.push(m)})},{tiny:true,balanced:true});
assert.ok(log.some(m=>m.includes('already saved')));
assert.ok(log.some(m=>m.includes('MB')&&m.includes('%')));
assert.equal(requests.length,5);
await prepareBoth();
assert.equal(requests.length,5);
assert.deepEqual(await contents('balanced'),fixtures.balanced);
files.set(pinned.tiny.name,new File([bad],pinned.tiny.name));
const cold=restart();
assert.equal(await cold.shelfFile('tiny'),null);
assert.equal((await cold.shelfStatus()).tiny,false);
await prepareBoth();assert.deepEqual(requests.at(-1),['tiny',0]);
assert.deepEqual(await contents('tiny'),fixtures.tiny);
await clearShelf();await clearShelf();assert.deepEqual([...files.keys()],['personal.gguf']);

// Simulate an interruption after two durable 32-byte fixture blocks. A
// fresh module in another realm gets only the mock OPFS, no in-memory state.
async function interrupt(){
 await reset();
 const controller=new AbortController();
 respond=(data,start,signal)=>new Response(new ReadableStream({
  start(c){c.enqueue(data.subarray(0,70));signal.addEventListener('abort',()=>c.error(signal.reason))}
 }));
 await assert.rejects(prepareOne('tiny',{signal:controller.signal,onProgress:m=>{if(m.includes('Downloading'))controller.abort()}}),e=>e.name==='AbortError');
 assert.equal(await shelfFile('tiny'),null);
 assert.equal(partList().length,2);
 respond=null;
}
await interrupt();
const reloaded=restart();
assert.deepEqual({...await reloaded.prepareOne('tiny')},{tiny:true,balanced:false});
assert.deepEqual(requests,[['tiny',0],['tiny',64]]);
assert.equal(partList().length,0);
assert.deepEqual(await contents('tiny'),fixtures.tiny);

await interrupt();
respond=(data,n)=>reply(data,n,true);
await prepareOne('tiny');
assert.deepEqual(requests,[['tiny',0],['tiny',64]]);
assert.deepEqual(await contents('tiny'),fixtures.tiny);

await interrupt();
respond=data=>new Response(data,{status:206,headers:{'Content-Range':'bytes 0-118/119'}});
await assert.rejects(prepareOne('tiny'),/Incorrect download range/);
assert.equal(partList().length,2);
await clearShelf();
assert.equal(partList().length,0);

await reset();
respond=(data,start,signal)=>requests.length===1?new Response(new ReadableStream({
 start(c){c.enqueue(data.subarray(0,70));signal.addEventListener('abort',()=>c.error(signal.reason))}
})):reply(data,start);
await prepareOne('tiny');
assert.deepEqual(requests,[['tiny',0],['tiny',64]]);
assert.deepEqual(await contents('tiny'),fixtures.tiny);
await reset();
respond=(_,__,signal)=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)));
await assert.rejects(prepareOne('balanced'),/stalled/);
assert.equal(requests.length,3);

function partial(data,n,end,tag='"cdn-identifier"'){
 return new Response(data.subarray(n,end),{status:206,headers:{
  'Content-Range':'bytes '+n+'-'+(end-1)+'/'+data.length,
  'Content-Length':String(end-n),'ETag':tag
 }});
}
// A stale signed CDN redirect must refresh the resolver URL. Cap each
// response at a non-aligned offset to exercise cross-response blocks.
await reset();
respond=(data,n,signal,range)=>{
 if(requests.length===1)return new Response('Expired',{status:403});
 return partial(data,n,Math.min(n+19,+range[2]+1));
};
await prepareOne('tiny');
assert.equal(calls[0].url,pinned.tiny.url);
assert.match(calls[1].url,/\?download=true&rf=\d+-0$/);
assert.equal(calls[1].range,'bytes=0-118');
assert.deepEqual(requests.map(r=>r[1]),[0,0,19,38,57,76,95,114]);
assert.deepEqual(await contents('tiny'),fixtures.tiny);
// Proxies can reject Range, return a cached offset or hide Content-Range
// from CORS. Retry from a fresh full stream and skip the committed prefix.
for(const response of [
 new Response('Range unavailable',{status:416}),
 new Response(fixtures.tiny.subarray(64),{status:206}),
 partial(fixtures.tiny,0,32)
]){
 await interrupt();
 respond=(data,n)=>requests.length===2?response:reply(data);
 await prepareOne('tiny');
 assert.equal(calls[1].range,'bytes=64-118');
 assert.equal(calls[2].range,undefined);
 assert.match(calls[2].url,/\?download=true&rf=/);
 assert.deepEqual(await contents('tiny'),fixtures.tiny);
}
await reset();
respond=(data,n)=>partial(data,n,n?data.length:64,n?'"changed"':'"original"');
await assert.rejects(prepareOne('tiny'),/changed during transfer/);
assert.equal(partList().length,2);
assert.equal(await shelfFile('tiny'),null);
await reset();
respond=data=>new Response(data,{headers:{'X-Linked-ETag':'"wrong"'}});
await assert.rejects(prepareOne('tiny'),/Unexpected model revision/);
assert.equal(requests.length,1);
await reset();
respond=data=>new Response(data,{headers:{'Content-Length':String(data.length-1)}});
await assert.rejects(prepareOne('tiny'),/Incorrect model size/);
assert.equal(requests.length,3);
assert.equal(partList().length,0);
await reset();
respond=()=>new Response('Too many requests',{status:429,headers:{'Retry-After':'60'}});
await assert.rejects(prepareOne('tiny'),/Try again in 60 seconds/);
assert.equal(requests.length,1);
await reset();
respond=()=>new Response('Gone',{status:404});
await assert.rejects(prepareOne('tiny'),/HTTP 404/);
assert.equal(requests.length,1);

// A device with room for only one copy can retain verified file-backed
// blocks. An optimistic space estimate and mid-merge failure also work.
for(const restricted of ['estimate','merge']){
 await interrupt();
 if(restricted==='estimate')quota=90;else denyMerge=true;
 await prepareOne('tiny');
 assert.deepEqual(await contents('tiny'),fixtures.tiny);
 assert.ok(partList().some(k=>k.includes('verified-')));
 assert.deepEqual({...await reloaded.prepareOne('tiny')},{tiny:true,balanced:false});
 assert.deepEqual(Buffer.from(await (await reloaded.shelfFile('tiny')).arrayBuffer()),fixtures.tiny);
 assert.equal(requests.length,2);
 const middle=partList().find(k=>k.endsWith('/32'));
 files.set(middle,new File([bad.subarray(32,64)],'32'));
 assert.equal(await restart().shelfFile('tiny'),null);
 quota=1e9;denyMerge=false;
 await prepareOne('tiny');
 assert.equal(requests.length,3);
 assert.deepEqual(await contents('tiny'),fixtures.tiny);
 assert.equal(partList().length,0);
}
await reset();
quota=150;
server={tiny:bad};
await assert.rejects(prepareOne('tiny'),/Integrity check/);
assert.equal(await shelfFile('tiny'),null);
assert.equal(partList().length,0);

await interrupt();
await assert.rejects(importModel(new File(['wrong'],'wrong.gguf')),/supported GGUF/);
await assert.rejects(importModel(new File([bad],'wrong.gguf')),/Integrity check/);
assert.equal(partList().length,2);
for(const id of ['tiny','balanced']){
 assert.equal(await importModel(new File([fixtures[id]],'renamed.bin')),id);
 assert.deepEqual(await contents(id),fixtures[id]);
}
assert.equal(partList().length,0);
assert.deepEqual(await status(),{tiny:true,balanced:true});
await assert.rejects(importModel(new File([bad],'wrong.gguf')),/Integrity check/);
assert.deepEqual(await contents('tiny'),fixtures.tiny);
assert.deepEqual(requests,[['tiny',0]]);
await reset();assert.deepEqual([...files.keys()],['personal.gguf']);
// Another tab must never cause an indefinite wait or a duplicate transfer.
const normalRoot=navigator.storage.getDirectory;
navigator.locks={request:async(name,opts,job)=>{
 assert.equal(name,'rappforge-models-v1');
 assert.equal(opts.ifAvailable,true);
 assert.ok(!('signal' in opts));
 return job(null)
}};
await assert.rejects(startOne('tiny'),/Another RappForge tab/);
assert.equal(requests.length,0);
let delayedGrant;
navigator.locks.request=(_,opts,job)=>new Promise(resolve=>{delayedGrant=()=>resolve(job({}))});
await assert.rejects(startOne('tiny'),/storage did not respond/);
delayedGrant();
await new Promise(r=>setTimeout(r,1));
assert.equal(requests.length,0);
let held=false;
navigator.locks.request=async(_,opts,job)=>{
 assert.equal(held,false);held=true;
 try{return await job({})}finally{held=false}
};
let delayed;
navigator.storage.getDirectory=()=>new Promise(resolve=>{delayed=resolve});
const phases=[];
await assert.rejects(startOne('tiny',{onStage:t=>phases.push(t)}),/storage did not respond/);
assert.match(phases.at(-1),/Opening browser storage/);
assert.equal(held,false);
delayed(directory());
const pauseStore=new AbortController();
const pending=startOne('tiny',{signal:pauseStore.signal});
pauseStore.abort();
await assert.rejects(pending,e=>e.name==='AbortError');
assert.equal(held,false);
assert.equal(requests.length,0);
navigator.storage.getDirectory=normalRoot;
respond=()=>new Promise(()=>{}); // even if fetch ignores its abort signal
await assert.rejects(startOne('tiny'),/stalled/);
assert.equal(requests.length,3);
assert.equal(held,false);
await reset();
console.log('PASS busy or stalled lock, stalled storage, late grant, safe Stop, unresponsive connection');
assert.equal(await startOne('tiny'),null);
assert.deepEqual(await contents('tiny'),fixtures.tiny);
await reset();
navigator.storage.getDirectory=async()=>{throw new DOMException('Blocked','InvalidStateError')};
const feedback=[];
respond=(data,n)=>partial(data,n,Math.min(n+19,data.length));
const ephemeral=await startOne('balanced',{onProgress:t=>feedback.push(t)});
assert.deepEqual(Buffer.from(await ephemeral.arrayBuffer()),fixtures.balanced);
assert.ok(feedback.every(t=>t.startsWith('This tab only')));
assert.deepEqual(await status(),{tiny:false,balanced:false});
assert.deepEqual([...files.keys()],['personal.gguf']);
respond=null;
server={tiny:bad};
await assert.rejects(startOne('tiny'),/Integrity check/);
server=fixtures;
const stopTemp=new AbortController();
await assert.rejects(startOne('tiny',{signal:stopTemp.signal,onProgress:()=>stopTemp.abort()}),/aborted/);
navigator.storage={};
assert.deepEqual(Buffer.from(await (await startOne('tiny')).arrayBuffer()),fixtures.tiny);
console.log('PASS tab-only download when browser storage fails, verified bytes, cancellation and corrupt model rejection');
await assert.rejects(prepareBoth(),/cannot save model files/);
console.log('PASS model downloads, signed link renewal, 206 resume across reload, capped ranges, 416/200 fallback, stall and HTTP retries, import, ETag/digest/size checks, cancellation, compact storage and cleanup');
