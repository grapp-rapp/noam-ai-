// Test the browser cache and startup flow with a miniature GGUF header and
// runtime double. No real or persistent model weights are needed for this test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {File} from 'node:buffer';

const fixture = Uint8Array.from([71,71,85,70,3,0,0,0,...new Uint8Array(32)]);
const files = new Map();
let quota = 2e9, downloads = 0, responseBytes = fixture, rejectWrites = false;
let userChecks = 0, rawChecks = 0;
const disk = {
 async getDirectoryHandle(name){assert.equal(name,'cache');return disk},
 async getFileHandle(name,opts){
  if(!files.has(name) && !opts?.create)throw Error('Missing file');
  return {
   async getFile(){return files.get(name)},
   async createWritable(){
    let data;
    return {
     async write(blob){if(rejectWrites)throw Error('Quota exceeded');data=blob},
     async close(){files.set(name,new File([data],name))},
     async abort(){data=null}
    };
   }
  };
 },
 async *entries(){for(const name of files.keys())yield [name,{kind:'file'}]},
 async removeEntry(name){files.delete(name)}
};
class Wllama {
 async loadModel([blob]){assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),fixture)}
 async createChatCompletion(){userChecks++;return {choices:[{message:{content:'2'}}]}}
 async createCompletion(params){
  rawChecks++;assert.equal(params.max_tokens,1);assert.equal(params.prompt.length,1);
  return {choices:[{text:'1'}]};
 }
 isMultithread(){return false}
}
const scope=vm.createContext({
  Response,TransformStream,Blob,File,AbortController,queueMicrotask,
  navigator:{storage:{async getDirectory(){return disk},async estimate(){return {quota,usage:256}}}},
  async fetch(){downloads++;return new Response(responseBytes)},
  localRuntime:{Wllama}
});
const source=readFileSync(new URL('gguf-engine.mjs',import.meta.url),'utf8')
 .replaceAll('export ','')
 .replace("import(CDN+'/index.min.js')","Promise.resolve(localRuntime)")
 .replace('const EXPECTED=752880192;', 'const EXPECTED='+fixture.length+';');
const {GGUFEngine,clearModelDownloads}=vm.runInContext(source+'\n({GGUFEngine,clearModelDownloads})',scope);
async function start(opts={}){
 const engine=new GGUFEngine();
 return (await engine.load({device:'wasm',...opts},new AbortController().signal)).storage;
}
assert.equal(await start(),'temporary');
assert.equal(files.size,0);
assert.equal(await start({remember:true}),'saved');
assert.equal(files.size,1);
assert.equal(await start(),'cached');
assert.equal(downloads,2);
assert.equal(rawChecks,3);
assert.equal(userChecks,0);
assert.equal(await start({remember:true,file:new File([fixture],'personal.gguf')}),'file');
assert.equal(userChecks,1);
assert.equal(files.size,1);
assert.equal(downloads,2);
const [key]=files.keys();
files.set(key,new File([new Uint8Array(fixture.length)],key));
assert.equal(await start({remember:true}),'saved');
assert.equal(downloads,3);
files.set('personal.gguf',new File([fixture],'personal.gguf'));
await clearModelDownloads();
assert.deepEqual([...files.keys()],['personal.gguf']);
quota=1024;
assert.equal(await start({remember:true}),'unavailable');
quota=2e9;rejectWrites=true;
assert.equal(await start({remember:true}),'unavailable');
rejectWrites=false;
responseBytes=fixture.slice(0,-2);
await assert.rejects(start({remember:true}),/Incomplete model/);
responseBytes=new Uint8Array(fixture.length+1);
await assert.rejects(start({remember:true}),/Unexpected model size/);
assert.deepEqual([...files.keys()],['personal.gguf']);
console.log('PASS: opt-in GGUF storage, reuse, corruption recovery, cleanup, private files, quota fallback and download validation');
