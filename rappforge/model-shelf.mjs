// The same pinned official GGUFs used by RappForge-Local.cmd.
// The 1.5B name matches gguf-engine.mjs so an existing copy is reusable.
const MODELS={
 tiny:{
  label:'0.5B',size:675710848,
  name:'rappforge-qwen2.5-coder-0.5b-instruct-q8_0-v1.gguf',
  url:'https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/resolve/ebb2015119c907b064c512bf053e945850b5875f/qwen2.5-coder-0.5b-instruct-q8_0.gguf',
  sha256:'e1a77721fa97d412f121878223eec81fb4ae6f271e18f922d746711f67b344d1',
  blockDigest:'dc79ec6358bb70a18f718a76f475db1ead022cbd5fe4e76316371af777b54d4d'
 },
 balanced:{
  label:'1.5B',size:752880192,
  name:'rappforge-qwen2.5-coder-1.5b-instruct-q2_k-v1.gguf',
  url:'https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/f86cb2c1fa58255f8052cc32aeede1b7482d4361/qwen2.5-coder-1.5b-instruct-q2_k.gguf',
  sha256:'3ec56d48cc5acdb93c4323f0d01a3b5db0c73c54fe71831199223720d37f6fcd',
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
const storageHelp='This browser cannot save model files. Choose a single model to run it for this tab, or open a downloaded file.';
const STORAGE_MS=8000;
const blocked='Browser storage did not respond. Close other RappForge tabs and retry, or open the model from disk. Your saved files are still there.';
const otherTab='Another RappForge tab is using model storage. Continue there, or close it and click the download button here to resume.';
function bounded(task,signal,ms=STORAGE_MS,reason=blocked){
 // A browser storage request may outlive its tab's Stop button. Only wait
 // for this step. Never start a second download when a late read resolves.
 return new Promise((resolve,reject)=>{
  const done=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop)};
  const stop=()=>{done();reject(signal.reason)};
  const timer=setTimeout(()=>{done();reject(Error(reason))},ms);
  signal?.addEventListener('abort',stop,{once:true});
  if(signal?.aborted)stop();
  Promise.resolve(task).then(value=>{done();resolve(value)},e=>{done();reject(e)});
 });
}
async function exclusive(job,signal){
 signal?.throwIfAborted();
 if(!navigator.locks?.request)return job();
 // Never queue behind a suspended tab. ifAvailable and signal are mutually
 // exclusive in Web Locks. Only time out the grant, never a healthy transfer.
 let grant,expired=false;
 const granted=new Promise(resolve=>{grant=resolve});
 const request=navigator.locks.request('rappforge-models-v1',{ifAvailable:true},lock=>{
  if(expired)return;
  signal?.throwIfAborted();
  if(!lock)throw Error(otherTab);
  grant();
  return job();
 });
 try{await bounded(Promise.race([granted,request]),signal)}
 catch(e){expired=true;throw e}
 return request;
}
async function cache(create=false){
 const storage=globalThis.navigator?.storage;
 if(!storage?.getDirectory)throw Error(storageHelp);
 return (await storage.getDirectory()).getDirectoryHandle('cache',{create});
}
function header(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 return v.byteLength>=8&&v.getUint32(0)===0x47475546&&[2,3].includes(v.getUint32(4,true));
}
// With limited space keep the original OPFS blocks, and publish the marker
// only after verifying every byte. File accepts file-backed Blobs directly.
// Never materialize gigabytes of ArrayBuffers in the page.
const marker=m=>'verified-'+m.blockDigest;
async function entry(dir,name){
 try{return await (await dir.getFileHandle(name)).getFile()}
 catch(e){if(e?.name!=='NotFoundError')throw e;return null}
}
async function savedFile(dir,m){
 const file=await entry(dir,m.name);
 if(file?.size===m.size&&header(new Uint8Array(await file.slice(0,8).arrayBuffer())))return {file,stamp:'file-'+file.lastModified};
 let parts;
 try{parts=await dir.getDirectoryHandle(partDir(m))}
 catch(e){if(e?.name!=='NotFoundError')throw e;return null}
 if((await entry(parts,marker(m)))?.size!==1)return null;
 const blocks=[];
 for(let offset=0;offset<m.size;offset+=BLOCK){
  const block=await entry(parts,String(offset));
  if(block?.size!==Math.min(BLOCK,m.size-offset))return null;
  blocks.push(block);
 }
 if(!header(new Uint8Array(await blocks[0].slice(0,8).arrayBuffer())))return null;
 return {file:new File(blocks,m.name,{type:'application/octet-stream'}),split:true,stamp:'parts-'+blocks.map(b=>b.lastModified).join('-')};
}
// Status checks should not hash every multi-GB model on page load. On
// activation verify once per session and again if a backing file changed.
const verified=new Map(),damaged=new Set();
export async function shelfFile(id,{signal=new AbortController().signal,onProgress=()=>{}}={}){
 if(!Object.hasOwn(MODELS,id))return null;
 try{
  const m=MODELS[id],saved=await bounded(savedFile(await bounded(cache(),signal),m),signal);
  if(!saved)return null;
  if(verified.get(id)!==saved.stamp){
   if(!await verify(m,fromFile(saved.file),null,signal,onProgress)){
    damaged.add(id);
    return null;
   }
   verified.set(id,saved.stamp);
   damaged.delete(id);
  }
  return saved.file;
 }catch{}
 return null;
}
export async function shelfStatus(){
 let dir;
 try{dir=await bounded(cache(),null,3500)}catch{return Object.fromEntries(Object.keys(MODELS).map(id=>[id,false]))}
 return Object.fromEntries(await Promise.all(Object.keys(MODELS).map(async id=>{
  try{return [id,!damaged.has(id)&&!!await bounded(savedFile(dir,MODELS[id]),null,3500)]}
  catch{return [id,false]}
 })));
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
async function space(bytes,signal){
 // Estimates are advisory. If unavailable, keep just one copy in blocks.
 const estimate=await bounded(navigator.storage.estimate?.(),signal,1800).catch(()=>null);
 signal?.throwIfAborted();
 const free=estimate?.quota-estimate?.usage;
 if(free<bytes)throw Error('Insufficient browser storage. Need '+Math.ceil(bytes/1e6)+' MB free, '+Math.floor(Math.max(0,free)/1e6)+' MB available. Free space and resume or choose Use from disk.');
 return Number.isFinite(free)?free:bytes;
}
const quotaError=e=>e?.name==='QuotaExceededError'||/quota exceeded|not enough space/i.test(e.message);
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
   const n=Math.min(BLOCK,m.size-offset),part=await bounded(read(offset,n),signal,20000);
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

const STALL_MS=45000,MAX_RETRIES=2,MAX_FAILURES=8;
class NetworkError extends Error{
 constructor(message,delay=0){super(message);this.delay=delay}
}
// Signed CDN redirects expire. Always ask the pinned resolver, never replay
// the CDN URL. A fresh resolver query also avoids stale intermediary caches.
function transferURL(m,state,start){
 return !state.failures?m.url:m.url+'?download=true&rf='+Date.now()+'-'+start;
}
async function attempt(m,save,state,signal,report){
 const controller=new AbortController();
 const cancel=()=>controller.abort();
 let reader,response,last=0,received=false;
 signal.addEventListener('abort',cancel,{once:true});
 // Deadline only covers waiting for response headers or the next network
 // chunk. A long healthy download or slow local write has no total deadline.
 async function network(fn){
  try{return await bounded(fn(),signal,received?STALL_MS:Math.min(15000,STALL_MS),'Download stalled.')}
  catch(e){
   signal.throwIfAborted();
   cancel();
   throw new NetworkError(e.message==='Download stalled.'?e.message:'Could not reach Hugging Face. Check your connection.');
  }
 }
 try{
  signal.throwIfAborted();
  const start=state.offset+state.used;
  // Keep the fast streaming path. Bound resumed transfers to 64 MiB, then
  // 8 MiB if the network drops a request. A single range is CORS-safelisted.
  const ranged=!state.full&&(start>0||state.failures>0);
  const limit=ranged?Math.min(start+BLOCK*state.window,m.size):m.size;
  const headers=ranged?{Range:'bytes='+start+'-'+(limit-1)}:{};
  response=await network(()=>fetch(transferURL(m,state,start),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',headers,signal:controller.signal}));
  if(!response.ok||!response.body){
   const why='Could not download '+m.label+' (HTTP '+response.status+').';
   if(response.status===416&&ranged){
    state.full=true;
    throw new NetworkError('Server refused a partial download. Reconnecting.');
   }
   if([401,403,408,429].includes(response.status)||response.status>=500){
    const retry=response.headers.get('retry-after');
    const delay=retry?(/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now()):0;
    if(delay>15000)throw Error(why+' Try again in '+Math.ceil(delay/1000)+' seconds. Saved blocks are kept.');
    throw new NetworkError(why,delay||0);
   }
   throw Error(why+' Try downloading the model file and importing it.');
  }
  // X-Linked-ETag is the full LFS SHA. The CDN's own ETag can instead
  // identify Xet data, so only compare it across responses in this session.
  const linked=response.headers.get('x-linked-etag')?.replaceAll('"','');
  if(linked&&linked!==m.sha256)throw Error('Unexpected model revision for '+m.label+'. Check for a RappForge update.');
  const tag=response.headers.get('etag');
  if(tag&&!tag.startsWith('W/')){
   if(state.tag&&state.tag!==tag)throw Error('The model changed during transfer. Resume to request a fresh copy.');
   state.tag=tag;
  }
  let pos=0,end=m.size;
  if(response.status===206){
   const range=/^bytes (\d+)-(\d+)\/(\d+)$/i.exec(response.headers.get('content-range')||'');
   if(!range||+range[1]!==start||+range[3]!==m.size||+range[2]<start||+range[2]>=limit){
    state.full=true;
    throw new NetworkError('Incorrect download range. Reconnecting.');
   }
   pos=start;end=Number(range[2])+1;
  }else if(response.status!==200)throw Error('Unexpected download response. Import the model file.');
  else if(start)report('Server restarted the transfer. Keeping saved '+m.label+' blocks while it catches up.');
  const length=response.headers.get('content-length');
  if(length!==null&&Number(length)!==end-pos)
   throw new NetworkError('Incorrect model size for '+m.label+'.');
  // If the server ignores Range and returns 200, skip already committed
  // bytes in that full response. Never append a second copy of the prefix.
  const scratch=state.scratch;
  let used=state.used;
  reader=response.body.getReader();
  while(true){
   signal.throwIfAborted();
   const {done,value}=await network(()=>reader.read());
   if(done)break;
   if(value.length)received=true;
   if(pos+value.length>end)throw Error('Unexpected model size for '+m.label+'.');
   let i=Math.min(value.length,Math.max(0,start-pos));
   pos+=i;
   while(i<value.length){
    signal.throwIfAborted();
    const n=Math.min(BLOCK-used,value.length-i);
    scratch.set(value.subarray(i,i+n),used);i+=n;used+=n;pos+=n;
    if(used===BLOCK||pos===m.size){
     if(!state.offset&&!header(scratch.subarray(0,used)))throw Error('Invalid GGUF data for '+m.label+'.');
     await save(state.offset,scratch.subarray(0,used));
     state.offset+=used;used=0;
    }
   }
   if(Date.now()-last>350){
    progress(report,m,pos<start?'Reconnecting':'Downloading',pos);
    last=Date.now();
   }
  }
  if(pos!==end)throw new NetworkError('Incomplete '+m.label+' download.');
  // Some servers cap a valid 206 response below the requested range. Keep
  // the trailing partial block in RAM only until the next request.
  state.used=used;
 }finally{
  signal.removeEventListener('abort',cancel);controller.abort();
  if(reader){reader.cancel().catch(()=>{});try{reader.releaseLock()}catch{}}
  else response?.body?.cancel().catch(()=>{});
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
async function download(m,dir,signal,report,stage){
 stage('Looking for a partial '+m.label+' download…');
 const parts=await bounded(dir.getDirectoryHandle(partDir(m),{create:true}),signal);
 await bounded(remove(parts,marker(m)),signal);
 const offset=await bounded(savedPrefix(parts,m),signal,15000);
 const state={offset,scratch:new Uint8Array(BLOCK),used:0,failures:0,window:8};
 stage((offset?bytesMB(offset)+' MB found · ':'')+'Checking free space…');
 // Completed blocks survive refresh until the verified model is committed.
 const needed=m.size-state.offset;
 const free=await space(needed,signal);
 await receive(m,state,(n,data)=>checkpoint(parts,n,data),signal,report);
 // Large models don't need a second multi-GB copy for the merge.
 await commitDownload(m,parts,dir,m.size>=1e9||free<needed+m.size,signal,report);
}
async function receive(m,state,save,signal,report){
 let retry=0,segments=0;
 while(state.offset<m.size){
  signal.throwIfAborted();
  if(++segments>4*Math.ceil(m.size/BLOCK)+MAX_FAILURES)throw Error('The server is sending very small ranges. Resume or use a downloaded file.');
  progress(report,m,state.offset?'Resuming':'Connecting to download',state.offset);
  const before=state.offset;
  try{await attempt(m,save,state,signal,report);retry=0;state.window=Math.min(8,2*state.window)}
  catch(e){
   signal.throwIfAborted();
   if(!(e instanceof NetworkError))throw e;
   state.used=0;
   if(state.offset===m.size)break; // Final digest still required.
   if(state.offset>before)retry=0;
   if(before||retry)state.window=1;
   if(++state.failures>MAX_FAILURES||retry===MAX_RETRIES)throw Error(e.message+' Choose setup again to resume from '+bytesMB(state.offset)+' MB, or use a downloaded file.');
   report(e.message+' Retrying '+m.label+' from '+bytesMB(state.offset)+' MB ('+(retry+1)+'/'+MAX_RETRIES+')…');
   await pause(Math.max(e.delay,800*(2**retry)),signal);
   retry++;
  }
 }
}
async function commitDownload(m,parts,dir,compact,signal,report){
 let valid;
 try{valid=await verify(m,readPart(parts),compact?null:dir,signal,report)}
 catch(e){
  signal.throwIfAborted();
  if(compact||!quotaError(e))throw e;
  // Disk space estimates can be optimistic. A failed merge must not force
  // another network download or require a second full copy on disk.
  compact=true;
  valid=await verify(m,readPart(parts),null,signal,report);
 }
 if(!valid){
  await remove(dir,partDir(m));
  throw Error('Integrity check failed for '+m.label+'. Please retry the download.');
 }
 if(compact)await checkpoint(parts,marker(m),new Uint8Array([1]));
 else await remove(dir,partDir(m));
 report(m.label+' saved and verified.');
}
async function setup(options,run){
 const {signal=new AbortController().signal,onProgress=()=>{}}=options;
 try{
  signal.throwIfAborted();
  if(!globalThis.crypto?.subtle)throw Error('Open RappForge over HTTPS to verify model downloads.');
  const stage=options.onStage||(()=>{});
  stage('Checking for another download…');
  return await exclusive(async()=>{
   stage('Opening browser storage…');
   const dir=await bounded(cache(true),signal);
   signal.throwIfAborted();
   return run(dir,signal,onProgress,stage);
  },signal);
 }catch(e){
  signal.throwIfAborted();
  if(quotaError(e))throw Error('Browser storage is full. Free disk space and resume or try Use from disk. Saved blocks are kept.');
  if(['SecurityError','NotAllowedError','InvalidStateError','NotSupportedError'].includes(e?.name))throw Error(storageHelp);
  throw e;
 }
}
function prepare(ids,options){
 return setup(options,async(dir,signal,report,stage)=>{
  for(const id of ids){
   signal.throwIfAborted();
   const m=model(id);
   stage('Checking this device for '+m.label+'…');
   let saved=await bounded(savedFile(dir,m),signal);
   if(saved&&await verify(m,fromFile(saved.file),null,signal,report)){
    if(!saved.split)await remove(dir,partDir(m));
    report(m.label+' already saved and verified.');
   }else{
    signal.throwIfAborted();
    await bounded(remove(dir,m.name),signal);
    if(saved)await bounded(remove(dir,partDir(m)),signal);
    await download(m,dir,signal,report,stage);
    saved=await bounded(savedFile(dir,m),signal);
   }
   if(!saved)throw Error('Could not save '+m.label+'. Check browser storage and retry.');
   verified.set(id,saved.stamp);
   damaged.delete(id);
  }
  signal.throwIfAborted();
  const status=await shelfStatus();
  if(ids.some(id=>!status[id]))throw Error('Could not save the models. Check your browser storage and retry.');
  return status;
 });
}
export function prepareBoth(options={}){return prepare(['tiny','balanced'],options)}
export function prepareOne(id,options={}){return prepare([id],options)}
// An unavailable browser file system must not prevent a single-model
// launch. Never retry an interrupted persistent transfer as a fresh download.
export async function startOne(id,options={}){
 const {signal=new AbortController().signal,onProgress=()=>{}}=options;
 const m=model(id);
 let started=false;
 try{
  await prepareOne(id,{signal,onStage:options.onStage,onProgress:t=>{started=true;onProgress(t)}});
  return null;
 }catch(e){
  signal.throwIfAborted();
  if(started||e.message!==storageHelp)throw e;
 }
 options.onTemporary?.();
 const report=t=>onProgress('This tab only · '+t);
 report('Browser storage unavailable. Starting '+m.label+'…');
 const pieces=[];
 const state={offset:0,scratch:new Uint8Array(BLOCK),used:0,failures:0,window:8};
 await receive(m,state,(offset,data)=>{pieces[offset/BLOCK]=new Blob([data])},signal,report);
 const file=new File(pieces,m.name,{type:'application/octet-stream'});
 if(!await verify(m,fromFile(file),null,signal,report))throw Error('Integrity check failed for '+m.label+'. Please retry the download.');
 report(m.label+' verified. Reloading the page will unload it.');
 return file;
}
export async function importModel(file,options={}){
 const id=Object.keys(MODELS).find(id=>MODELS[id].size===file?.size);
 if(!id||typeof file.slice!=='function')throw Error('Choose a supported GGUF from the model links. For other files, use the disk option.');
 return setup(options,async(dir,signal,report)=>{
  const m=MODELS[id];
  if(!header(new Uint8Array(await file.slice(0,8).arrayBuffer())))throw Error('Not a valid GGUF model.');
  await space(m.size,signal);
  if(!await verify(m,fromFile(file),dir,signal,report))throw Error('Integrity check failed. Download the official '+m.label+' file and try again.');
  await remove(dir,partDir(m));
  verified.set(id,(await savedFile(dir,m)).stamp);
  damaged.delete(id);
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
  verified.clear();damaged.clear();
 };
 return exclusive(clear);
}
