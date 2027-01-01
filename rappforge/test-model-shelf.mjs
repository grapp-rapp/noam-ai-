import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
import {File} from 'node:buffer';
import vm from 'node:vm';
const source=readFileSync('model-shelf.mjs','utf8');
const pinned=vm.runInNewContext(source.replaceAll('export ','')+'\nMODELS');
const launcher=readFileSync('RappForge-Local.cmd','utf8');
for(const m of Object.values(pinned)){
 assert.ok(launcher.includes(m.url));
 assert.ok(launcher.includes(String(m.size)));
}
assert.ok(readFileSync('gguf-engine.mjs','utf8').includes(pinned.balanced.name));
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
let quota=1e9,denyWrite=false,requests=[],server=fixtures;
const directory={
 async getDirectoryHandle(name){assert.equal(name,'cache');return this},
 async getFileHandle(name,options){
  if(!files.has(name)&&!options?.create)throw missing();
  return {
   async getFile(){return files.get(name)},
   async createWritable(){
    const blocks=[];
    return {
     async write(b){if(denyWrite)throw new DOMException('Disk full','QuotaExceededError');blocks.push(Buffer.from(b))},
     async close(){files.set(name,new File(blocks,name))},
     async abort(){blocks.length=0}
    };
   }
  };
 },
 async removeEntry(name){if(!files.delete(name))throw missing()}
};
const navigator={storage:{
 async getDirectory(){return directory},
 async estimate(){return {quota,usage:files.size}}
}};
const scope=vm.createContext({
 navigator,AbortController,crypto:webcrypto,
 async fetch(url,options){
  assert.equal(options.credentials,'omit');
  const id=url===pinned.tiny.url?'tiny':'balanced';
  assert.equal(url,pinned[id].url);
  requests.push(id);
  const data=server[id];
  if(!data)return new Response('offline',{status:503});
  return new Response(new ReadableStream({
   start(c){for(const part of [data.subarray(0,5),data.subarray(5,94),data.subarray(94)])c.enqueue(part);c.close()}
  }));
 }
});
let code=source.replaceAll('export ','').replace('8*1024*1024','32');
for(const [id,m] of Object.entries(pinned)){
 code=code.replace(m.blockDigest,expected(fixtures[id])).replace(String(m.size),String(fixtures[id].length));
}
const {prepareBoth,shelfFile,shelfStatus,clearShelf}=vm.runInContext(code+'\n({prepareBoth,shelfStatus,shelfFile,clearShelf})',scope);
const status=async()=>({...await shelfStatus()});
assert.deepEqual(await status(),{tiny:false,balanced:false});
assert.equal(await shelfFile('__proto__'),null);
quota=2;
await assert.rejects(prepareBoth(),/Insufficient browser storage/);
quota=1e9;
assert.equal(requests.length,0);
const abort=new AbortController();
await assert.rejects(prepareBoth({signal:abort.signal,onProgress:m=>{if(m.includes('Downloading'))abort.abort()}}),e=>e.name==='AbortError');
assert.equal(await shelfFile('tiny'),null);
denyWrite=true;
await assert.rejects(prepareBoth(),/storage is full/);
denyWrite=false;
const bad=Buffer.from(fixtures.tiny);bad[40]++;
for(const [tiny,why] of [[bad,/Integrity check/],[Buffer.alloc(119),/GGUF/],[bad.subarray(0,-1),/Incomplete/],[Buffer.concat([bad,Buffer.alloc(1)]),/size/]]){
 server={...fixtures,tiny};
 await assert.rejects(prepareBoth(),why);
 assert.equal(await shelfFile('tiny'),null);
}
requests=[];
server={tiny:fixtures.tiny};
await assert.rejects(prepareBoth(),/HTTP 503/);
assert.deepEqual(await status(),{tiny:true,balanced:false});
server=fixtures;
const log=[];
assert.deepEqual({...await prepareBoth({onProgress:m=>log.push(m)})},{tiny:true,balanced:true});
assert.ok(log.some(m=>m.includes('already saved')));
assert.deepEqual(requests,['tiny','balanced','balanced']);
await prepareBoth();
assert.equal(requests.length,3);
assert.deepEqual(Buffer.from(await (await shelfFile('balanced')).arrayBuffer()),fixtures.balanced);
files.set(pinned.tiny.name,new File([bad],pinned.tiny.name));
await prepareBoth();assert.deepEqual(requests,['tiny','balanced','balanced','tiny']);
await clearShelf();await clearShelf();assert.deepEqual([...files.keys()],['personal.gguf']);
navigator.storage={};
await assert.rejects(prepareBoth(),/cannot save model files/);
console.log('PASS model downloads, digest and GGUF checks, cancellation, cache reuse, storage limits and safe cleanup');
