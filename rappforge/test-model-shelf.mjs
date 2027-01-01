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
for(const id of ['deepseek','smollm','granite','ministral']){
 assert.match(pinned[id].url,/^https:\/\/huggingface\.co\/[^ ]+\/resolve\/[a-f0-9]{40}\/[^ ]+\.gguf$/);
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
let quota=1e9,denyWrite=false,requests=[],server=fixtures,respond;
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
      async write(b){if(denyWrite)throw new DOMException('Disk full','QuotaExceededError');blocks.push(Buffer.from(b))},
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
 navigator,AbortController,crypto:webcrypto,setTimeout,clearTimeout,
 async fetch(url,options){
  assert.equal(options.credentials,'omit');
  const id=url===pinned.tiny.url?'tiny':'balanced';
  assert.equal(url,pinned[id].url);
  const start=Number(options.headers.Range?.match(/^bytes=(\d+)-$/)?.[1]||0);
  requests.push([id,start]);
  const data=server[id];
  if(respond)return respond(data,start,options.signal);
  if(!data)return new Response('offline',{status:503});
  return reply(data,start);
 }
});
let code=source.replace('Object.assign(MODELS,otherModels);','').replaceAll('export ','').replace('8*1024*1024','32')
 .replace('STALL_MS=45000','STALL_MS=40').replace('800*(2**retry)','1');
for(const [id,m] of Object.entries(pinned)){
 if(!fixtures[id])continue;
 code=code.replace(m.blockDigest,expected(fixtures[id])).replace(String(m.size),String(fixtures[id].length));
}
const moduleText=code+'\n({prepareBoth,prepareOne,importModel,modelURL,shelfStatus,shelfFile,clearShelf})';
const {prepareBoth,prepareOne,importModel,modelURL,shelfFile,shelfStatus,clearShelf}=vm.runInContext(moduleText,scope);
const status=async()=>({...await shelfStatus()});
const reset=async()=>{await clearShelf();server=fixtures;respond=null;requests=[]};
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
const reloaded=vm.runInNewContext(moduleText,{navigator,AbortController,crypto:webcrypto,setTimeout,clearTimeout,fetch:scope.fetch});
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
navigator.storage={};
await assert.rejects(prepareBoth(),/cannot save model files/);
console.log('PASS model downloads, 206 resume across reload, 200 fallback, stalled stream and HTTP retries, import, digest/size checks, cancellation, storage and safe cleanup');
