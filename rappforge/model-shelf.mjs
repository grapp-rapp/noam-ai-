// The same pinned official GGUFs used by RappForge-Local.cmd.
// The 1.5B name matches gguf-engine.mjs so an existing copy is reusable.
const MODELS={
 tiny:{
  label:'0.5B',size:675710848,
  name:'rappforge-qwen2.5-coder-0.5b-instruct-q8_0-v1.gguf',
  url:'https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/resolve/ebb2015119c907b064c512bf053e945850b5875f/qwen2.5-coder-0.5b-instruct-q8_0.gguf',
  // Full file SHA-256 e1a77721fa97d412f121878223eec81fb4ae6f271e18f922d746711f67b344d1
  blockDigest:'dc79ec6358bb70a18f718a76f475db1ead022cbd5fe4e76316371af777b54d4d'
 },
 balanced:{
  label:'1.5B',size:752880192,
  name:'rappforge-qwen2.5-coder-1.5b-instruct-q2_k-v1.gguf',
  url:'https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/f86cb2c1fa58255f8052cc32aeede1b7482d4361/qwen2.5-coder-1.5b-instruct-q2_k.gguf',
  // Full file SHA-256 3ec56d48cc5acdb93c4323f0d01a3b5db0c73c54fe71831199223720d37f6fcd
  blockDigest:'d599d24703d1e31041941e0b90d9017ec6725b16805662b21c90e9e4a7c0606e'
 }
};
export const otherModels={
 "ministral": {
  "label": "Ministral 3 3B",
  "size": 2147023008,
  "url": "https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512-GGUF/resolve/eb599d408350ea2bb60452cb86be7c7b2fc28227/Ministral-3-3B-Instruct-2512-Q4_K_M.gguf",
  "name": "rappforge-ministral-3-3b-instruct-2512-q4_k_m.gguf",
  "sha256": "9ed150d4367e68df0ac8e1540f6ddc65b42d0ee26378329d1ecbca60f93fc5f8",
  "blockDigest": "9fd825a145f9fe73fcf31089cd635cd5bf67e6b0b84ee8dce2633f740e889b39"
},
 "deepseek": {
  "label": "DeepSeek Coder 1.3B",
  "size": 873455136,
  "url": "https://huggingface.co/mradermacher/deepseek-coder-1.3b-instruct-GGUF/resolve/20fc0b20bfc2ef6f6d128cccc9370a859895edb0/deepseek-coder-1.3b-instruct.Q4_K_M.gguf",
  "sha256": "3f4c972b552376d2519e74f269e6ae3ba0852fb73204252d74f5c94da6b74b94",
  "name": "rappforge-deepseek-coder-1.3b-instruct.Q4_K_M.gguf",
  "blockDigest": "e04e88c2a1e5abcea3f2c3f61777516fa6b776d53715e5719e1aaa7e561b68d2"
 },
 "smollm": {
  "label": "SmolLM2 1.7B",
  "size": 1055609536,
  "url": "https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF/resolve/2d4a76a30b4af41ecd395c35725ac11688d4cfe4/smollm2-1.7b-instruct-q4_k_m.gguf",
  "sha256": "decd2598bc2c8ed08c19adc3c8fdd461ee19ed5708679d1c54ef54a5a30d4f33",
  "name": "rappforge-smollm2-1.7b-instruct-q4_k_m.gguf",
  "blockDigest": "e087768132fdc106eae100e933edcc761b9525b57c0a8747af21fffd8992b459"
 },
 "granite": {
  "label": "Granite 3.3 2B",
  "size": 1545303328,
  "url": "https://huggingface.co/ibm-granite/granite-3.3-2b-instruct-GGUF/resolve/7cdf86ccd1f1bb3491c9b7017b033f2e51367397/granite-3.3-2b-instruct-Q4_K_M.gguf",
  "sha256": "ac71e9e32c0bea919b409c5918f69ca74339854b0319c5065e4e9fb6d95c4852",
  "name": "rappforge-granite-3.3-2b-instruct-Q4_K_M.gguf",
  "blockDigest": "74ccefd9dbbec402ac5eb49615f964e41fbf97b87cda6e47e637b772c3ecf04f"
 }
};
Object.assign(MODELS,otherModels);
const BLOCK=8*1024*1024;
const storageHelp='This browser cannot save model files. Try a regular Chrome or Edge window with storage enabled.';
async function cache(create=false){
 const storage=globalThis.navigator?.storage;
 if(!storage?.getDirectory)throw Error(storageHelp);
 return (await storage.getDirectory()).getDirectoryHandle('cache',{create});
}
function header(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 return v.byteLength>=8&&v.getUint32(0)===0x47475546&&[2,3].includes(v.getUint32(4,true));
}
export async function shelfFile(id){
 if(!Object.hasOwn(MODELS,id))return null;
 const m=MODELS[id];
 try{
  const file=await (await (await cache()).getFileHandle(m.name)).getFile();
  if(file.size===m.size&&header(new Uint8Array(await file.slice(0,8).arrayBuffer())))return file;
 }catch{}
 return null;
}
export async function shelfStatus(){
 return Object.fromEntries(await Promise.all(Object.keys(MODELS).map(async id=>[id,!!await shelfFile(id)])));
}

function model(id){
 if(!Object.hasOwn(MODELS,id))throw Error('Choose a listed model.');
 return MODELS[id];
}
export function modelURL(id){return model(id).url}
const partDir=m=>m.name+'.parts';
const bytesMB=n=>(n/1e6).toFixed(1);
function progress(report,m,action,n){
 report(action+' '+m.label+' · '+bytesMB(n)+' / '+bytesMB(m.size)+' MB · '+Math.floor(100*n/m.size)+'%');
}
async function remove(dir,name){
 try{await dir.removeEntry(name,{recursive:true})}catch(e){if(e?.name!=='NotFoundError')throw e}
}
async function space(bytes){
 const estimate=await navigator.storage.estimate?.().catch(()=>null);
 if(estimate&&estimate.quota-estimate.usage<bytes)throw Error('Insufficient browser storage. Allow '+Math.ceil(bytes/1e6)+' MB free, including temporary files, or import the model directly.');
}
const fromFile=file=>async (offset,size)=>new Uint8Array(await file.slice(offset,offset+size).arrayBuffer());
const readPart=dir=>async offset=>new Uint8Array(await (await (await dir.getFileHandle(String(offset))).getFile()).arrayBuffer());

// Web Crypto's digest() is single-shot. Check SHA256(concat(SHA256(block0),
// ..., SHA256(lastBlock))) against constants derived from the full files.
// Do not publish unverified bytes. createWritable().close() commits atomically.
async function verify(m,read,dir,signal,report){
 const sums=new Uint8Array(32*Math.ceil(m.size/BLOCK));
 let writer,last=0;
 try{
  if(dir)writer=await (await dir.getFileHandle(m.name,{create:true})).createWritable();
  for(let offset=0;offset<m.size;offset+=BLOCK){
   signal.throwIfAborted();
   const n=Math.min(BLOCK,m.size-offset),part=await read(offset,n);
   if(part.length!==n||(!offset&&!header(part)))return false;
   sums.set(new Uint8Array(await crypto.subtle.digest('SHA-256',part)),32*(offset/BLOCK));
   if(writer)await writer.write(part);
   if(Date.now()-last>350){progress(report,m,'Verifying',offset+n);last=Date.now()}
  }
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',sums));
  signal.throwIfAborted();
  if(Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')!==m.blockDigest)return false;
  if(writer){await writer.close();writer=null}
  return true;
 }finally{if(writer)try{await writer.abort()}catch{}}
}

// Use separate, atomically closed blocks. A cancelled write, network failure
// or closed tab loses at most the unfinished 8 MiB. Zero-byte placeholders
// from interrupted createWritable calls are overwritten on the next attempt.
async function savedPrefix(dir,m){
 let n=0;
 while(n<m.size){
  const expected=Math.min(BLOCK,m.size-n);
  try{
   const part=await (await dir.getFileHandle(String(n))).getFile();
   if(part.size!==expected)break;
   if(!n&&!header(new Uint8Array(await part.slice(0,8).arrayBuffer())))break;
   n+=expected;
  }catch(e){if(e?.name==='NotFoundError')break;throw e}
 }
 return n;
}
async function checkpoint(dir,n,data){
 const w=await (await dir.getFileHandle(String(n),{create:true})).createWritable();
 try{await w.write(data);await w.close()}
 catch(e){try{await w.abort()}catch{}throw e}
}

const STALL_MS=45000,MAX_RETRIES=2;
class NetworkError extends Error{}
async function attempt(m,dir,state,signal,report){
 const controller=new AbortController();
 const cancel=()=>controller.abort();
 let timer,reader,response,last=0;
 signal.addEventListener('abort',cancel,{once:true});
 // Deadline only covers waiting for response headers or the next network
 // chunk. A long healthy download or slow local write has no total deadline.
 async function network(fn){
  timer=setTimeout(cancel,STALL_MS);
  try{return await fn()}
  catch(e){
   signal.throwIfAborted();
   throw new NetworkError(controller.signal.aborted?'Download stalled.':'Could not reach Hugging Face. Check your connection.');
  }finally{clearTimeout(timer)}
 }
 try{
  signal.throwIfAborted();
  const start=state.offset;
  const headers=start?{Range:'bytes='+start+'-'}:{};
  response=await network(()=>fetch(m.url,{cache:'no-store',credentials:'omit',headers,signal:controller.signal}));
  if(!response.ok||!response.body){
   const why='Could not download '+m.label+' (HTTP '+response.status+').';
   if([408,429].includes(response.status)||response.status>=500)throw new NetworkError(why);
   throw Error(why+' Try downloading the model file and importing it.');
  }
  let pos=0,end=m.size;
  if(response.status===206){
   const range=/^bytes (\d+)-(\d+)\/(\d+)$/i.exec(response.headers.get('content-range')||'');
   if(!range||+range[1]!==start||+range[3]!==m.size||+range[2]<start||+range[2]>=m.size)
    throw Error('Incorrect download range. Retry or import the model file.');
   pos=start;end=Number(range[2])+1;
  }else if(response.status!==200)throw Error('Unexpected download response. Import the model file.');
  else if(start)report('Server restarted the transfer. Keeping saved '+m.label+' blocks while it catches up.');
  // If the server ignores Range and returns 200, skip already committed
  // bytes in that full response. Never append a second copy of the prefix.
  const scratch=new Uint8Array(BLOCK);
  let used=0;
  reader=response.body.getReader();
  while(true){
   signal.throwIfAborted();
   const {done,value}=await network(()=>reader.read());
   if(done)break;
   if(pos+value.length>end)throw Error('Unexpected model size for '+m.label+'.');
   let i=Math.min(value.length,Math.max(0,start-pos));
   pos+=i;
   while(i<value.length){
    signal.throwIfAborted();
    const n=Math.min(BLOCK-used,value.length-i);
    scratch.set(value.subarray(i,i+n),used);i+=n;used+=n;pos+=n;
    if(used===BLOCK||pos===m.size){
     if(!state.offset&&!header(scratch.subarray(0,used)))throw Error('Invalid GGUF data for '+m.label+'.');
     await checkpoint(dir,state.offset,scratch.subarray(0,used));
     state.offset+=used;used=0;
    }
   }
   if(Date.now()-last>350){
    progress(report,m,pos<start?'Reconnecting':'Downloading',pos);
    last=Date.now();
   }
  }
  if(pos!==m.size)throw new NetworkError('Incomplete '+m.label+' download.');
 }finally{
  signal.removeEventListener('abort',cancel);controller.abort();
  if(reader){try{await reader.cancel()}catch{}reader.releaseLock()}
  else try{await response?.body?.cancel()}catch{}
 }
}
function pause(ms,signal){
 return new Promise((resolve,reject)=>{
  const stop=()=>{clearTimeout(timer);reject(signal.reason)};
  const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve()},ms);
  signal.addEventListener('abort',stop,{once:true});
  if(signal.aborted)stop()
 });
}
async function download(m,dir,signal,report){
 const parts=await dir.getDirectoryHandle(partDir(m),{create:true});
 const state={offset:await savedPrefix(parts,m)};
 // Completed blocks survive refresh until the verified model is committed.
 await space(2*m.size-state.offset);
 for(let retry=0;state.offset<m.size;retry++){
  progress(report,m,state.offset?'Resuming':'Starting',state.offset);
  try{await attempt(m,parts,state,signal,report)}
  catch(e){
   signal.throwIfAborted();
   if(!(e instanceof NetworkError))throw e;
   if(retry===MAX_RETRIES)throw Error(e.message+' Choose setup again to resume from '+bytesMB(state.offset)+' MB, or import a downloaded file.');
   report(e.message+' Retrying '+m.label+' from '+bytesMB(state.offset)+' MB ('+(retry+1)+'/'+MAX_RETRIES+')…');
   await pause(800*(2**retry),signal);
  }
 }
 if(!await verify(m,readPart(parts),dir,signal,report)){
  await remove(dir,partDir(m));
  throw Error('Integrity check failed for '+m.label+'. Please retry the download.');
 }
 await remove(dir,partDir(m));
 report(m.label+' saved and verified.');
}
async function setup(options,run){
 const {signal=new AbortController().signal,onProgress=()=>{}}=options;
 try{
  signal.throwIfAborted();
  if(!globalThis.crypto?.subtle)throw Error('Open RappForge over HTTPS to verify model downloads.');
  const job=async()=>run(await cache(true),signal,onProgress);
  // One writer per origin. A second tab reuses the first tab's result.
  if(navigator.locks?.request)return await navigator.locks.request('rappforge-models-v1',{signal},job);
  return await job();
 }catch(e){
  signal.throwIfAborted();
  if(e?.name==='QuotaExceededError'||/quota exceeded|not enough space/i.test(e.message))throw Error('Browser storage is full. Use a regular Chrome or Edge window outside private browsing, free disk space and retry. Saved blocks are kept.');
  if(['SecurityError','NotAllowedError'].includes(e?.name))throw Error(storageHelp);
  throw e;
 }
}
function prepare(ids,options){
 return setup(options,async(dir,signal,report)=>{
  for(const id of ids){
   signal.throwIfAborted();
   const m=model(id),file=await shelfFile(id);
   if(file&&await verify(m,fromFile(file),null,signal,report)){
    await remove(dir,partDir(m));
    report(m.label+' already saved and verified.');
   }else{
    if(file)await remove(dir,m.name);
    await download(m,dir,signal,report);
   }
  }
  signal.throwIfAborted();
  const status=await shelfStatus();
  if(ids.some(id=>!status[id]))throw Error('Could not save the models. Check your browser storage and retry.');
  return status;
 });
}
export function prepareBoth(options={}){return prepare(['tiny','balanced'],options)}
export function prepareOne(id,options={}){return prepare([id],options)}
export async function importModel(file,options={}){
 const id=Object.keys(MODELS).find(id=>MODELS[id].size===file?.size);
 if(!id||typeof file.slice!=='function')throw Error('Choose a supported GGUF from the model links. For other files, use the disk option.');
 return setup(options,async(dir,signal,report)=>{
  const m=MODELS[id];
  if(!header(new Uint8Array(await file.slice(0,8).arrayBuffer())))throw Error('Not a valid GGUF model.');
  await space(m.size);
  if(!await verify(m,fromFile(file),dir,signal,report))throw Error('Integrity check failed. Download the official '+m.label+' file and try again.');
  await remove(dir,partDir(m));
  report(m.label+' imported and verified.');
  return id;
 });
}
export async function clearShelf(){
 if(!globalThis.navigator?.storage?.getDirectory)return;
 const clear=async()=>{
  let dir;
  try{dir=await cache()}catch(e){if(e?.name==='NotFoundError')return;throw e}
  for(const m of Object.values(MODELS)){
   await remove(dir,m.name);await remove(dir,partDir(m));
  }
 };
 if(navigator.locks?.request)return navigator.locks.request('rappforge-models-v1',clear);
 return clear();
}
