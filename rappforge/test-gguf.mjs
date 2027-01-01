// No model downloads or remote APIs. The real runtime is covered separately by
// a browser smoke test. This isolates the Worker boundary and generation logic.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {File} from 'node:buffer';
import vm from 'node:vm';
let requests=[],loads=[],downloads=0,exits=0,failGpu=true;
let failWarmup=false,hold=false;
class MockRuntime {
 async loadModel([file],params){
  loads.push({file,params});
  if(failGpu&&params.n_gpu_layers)throw Error('GPU setup failed.');
 }
 async createChatCompletion(options){
  requests.push(options);
  if(hold)return new Promise((resolve,reject)=>options.abortSignal.addEventListener('abort',()=>reject(Error('cancel'))));
  if(options.stream)return (async function*(){
   yield{prompt_progress:{processed:2,total:3},choices:[]};
   for(const content of ['<html>','demo','</html>'])yield{choices:[{delta:{content}}]}
  })();
  const value=options.grammar?(failWarmup?'':'2'):'4';
  return {choices:[{message:{content:value}}]};
 }
 async exit(){exits++}
 isMultithread(){return true}
 getNumThreads(){return 4}
}
const scope=vm.createContext({browserRuntime:{Wllama:MockRuntime},navigator:{hardwareConcurrency:8,gpu:{async requestAdapter(){return {}}}},Blob,File,AbortController,queueMicrotask,crossOriginIsolated:true,fetch:async()=>{downloads++;throw Error('Unexpected weight download')}});
const source=readFileSync(new URL('gguf-engine.mjs',import.meta.url),'utf8').replaceAll('export ','').replace("import(CDN+'/index.min.js')","Promise.resolve(browserRuntime)");
const Engine=vm.runInContext(source+'\nGGUFEngine',scope);
const file=new File([Uint8Array.from([71,71,85,70,3,0,0,0,...Array(20).fill(0)])],'qwen.gguf');
const engine=new Engine(),events=[];
let completed;
const done=new Promise(resolve=>{completed=resolve});
const timer=setTimeout(()=>completed('timed out'),2000);
engine.onmessage=({data})=>{
 events.push(data);
 if(data.type==='ready'){
  assert.equal(engine.busy,false);
  engine.postMessage({type:'generate',messages:[{role:'user',content:'design?'}],choices:['1','2','3'],maxTokens:1});
 }
 if(data.type==='result'){
  assert.equal(engine.busy,false);
  if(data.text==='2')engine.postMessage({type:'generate',messages:[{role:'user',content:'2+2?'}],maxTokens:12});
  else if(data.text==='4')engine.postMessage({type:'generate',messages:[{role:'user',content:'app'}],maxTokens:2048,code:true});
  else completed(data.text);
 }
};
await engine.postMessage({type:'load',id:'balanced',device:'auto',file});
assert.equal(await done,'<html>demo</html>');clearTimeout(timer);
assert.equal(downloads,0);
assert.equal(loads.length,2);
assert.equal(loads[0].file,loads[1].file);
assert.ok(loads[0].params.n_gpu_layers>0);
assert.equal(loads[1].params.n_gpu_layers,0);
assert.equal(loads[1].params.n_ctx,4096);
assert.equal(loads[1].params.n_parallel,1);
assert.equal(events.find(m=>m.type==='ready').device,'wasm');
assert.equal(requests[1].grammar,'root ::= [123]');
assert.equal(requests[1].max_tokens,1);
assert.equal(requests[3].max_tokens,2048);
assert.equal(requests[3].stream,true);
assert.equal(exits,1);
hold=true;
const work=engine.postMessage({type:'generate',messages:[],maxTokens:12});
await engine.postMessage({type:'cancel'});
await work;assert.equal(events.at(-1).type,'cancelled');assert.equal(engine.busy,false);
engine.terminate();assert.equal(exits,2);
hold=false;
const bad=new Engine();let failure=[];
bad.onmessage=({data})=>failure.push(data);
await bad.postMessage({type:'load',file:new File(['this is not a model at all'],'bad.gguf'),device:'wasm'});
assert.equal(failure.at(-1).type,'error');assert.equal(loads.length,2);
failWarmup=true;
await bad.postMessage({type:'load',file,device:'wasm'});
assert.equal(failure.at(-1).type,'error');assert.ok(!failure.some(e=>e.type==='ready'));
console.log('PASS: GGUF queued first request, local file, grammar, chat, streamed code, fallback, cancellation and failed model checks');
const clear=vm.runInContext('clearModelDownloads',scope);
const removed=[],cacheNames=[];
scope.caches={async delete(name){cacheNames.push(name)}};
const modelName='a'.repeat(40)+'_Qwen.gguf';
const metadata='__metadata__'+modelName;
const directory={
 async *entries(){for(const name of ['readme.txt',modelName,metadata,'saved-local-file.gguf'])yield [name,{kind:'file'}]},
 async removeEntry(name){removed.push(name)}
};
scope.navigator.storage={async getDirectory(){return {async getDirectoryHandle(name){assert.equal(name,'cache');return directory}}}};
await clear();
assert.deepEqual(cacheNames,['transformers-cache']);assert.deepEqual(removed,[modelName,metadata]);
console.log('PASS: offline AI cache clearing preserves other files');
