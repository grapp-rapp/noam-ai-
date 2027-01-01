// Browser-local GGUF inference. Model files are consumed as Blobs, never uploaded.
const CDN=typeof location==='undefined'?'./vendor/wllama':location.origin+'/vendor/wllama';
const MODEL='https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/main/qwen2.5-coder-1.5b-instruct-q2_k.gguf';
const EXPECTED=752880192;
const SAVED_MODEL='rappforge-qwen2.5-coder-1.5b-instruct-q2_k-v1.gguf';
const runtimeModule=()=>import(CDN+'/index.min.js');

// Wllama 3 uses a llama.cpp grammar. It no longer exposes runtime.tokenize.
// Restrict the output alphabet while letting the model choose the actual digit.
function designGrammar(choices){
 if(!Array.isArray(choices)||!choices.length||!choices.every(c=>/^[1-9]$/.test(String(c))))throw Error('Invalid game design options.');
 return 'root ::= ['+[...new Set(choices)].join('')+']';
}

async function validateGGUF(file,name=file.name){
 if(!(file instanceof Blob)||file.size<24||!name?.toLowerCase().endsWith('.gguf'))throw Error('Choose a single .gguf language model file.');
 if(/-\d{5}-of-\d{5}\.gguf$/i.test(name))throw Error('Choose a single-file GGUF model. Split files are unsupported.');
 const header=new DataView(await file.slice(0,8).arrayBuffer());
 if(header.getUint32(0)!==0x47475546||![2,3].includes(header.getUint32(4,true)))throw Error('This file is not a supported GGUF v2 or v3 model.');
}

// Only the built-in 1.5B weights may be persisted. Never copy a user's
// selected GGUF, prompts or workspaces to this origin-private directory.
async function savedWeights(){
 try{
  const root=await navigator.storage.getDirectory();
  const cache=await root.getDirectoryHandle('cache');
  const file=await (await cache.getFileHandle(SAVED_MODEL)).getFile();
  if(file.size!==EXPECTED)return null;
  await validateGGUF(file);
  return file;
 }catch{return null}
}
async function saveWeights(blob,signal){
 let writer;
 try{
  const estimate=await navigator.storage.estimate?.();
  if(estimate?.quota-estimate?.usage<EXPECTED+64000000)return 'unavailable';
  signal.throwIfAborted();
  const root=await navigator.storage.getDirectory();
  const cache=await root.getDirectoryHandle('cache',{create:true});
  const file=await cache.getFileHandle(SAVED_MODEL,{create:true});
  writer=await file.createWritable();
  signal.throwIfAborted();
  await writer.write(blob);
  signal.throwIfAborted();
  await writer.close();
  return 'saved';
 }catch{
  try{await writer?.abort()}catch{}
  // Storage quotas and private browsing must not prevent inference.
  return 'unavailable';
 }
}

async function checkInference(runtime,signal,custom){
 const options={grammar:designGrammar(['1','2','3']),max_tokens:1,temperature:0,stream:false,abortSignal:signal};
 // Avoid evaluating an entire chat template for the built-in startup test.
 // Still require a real generated token. Validate custom chat templates too.
 if(!custom&&runtime.createCompletion){
  try{
   const result=await runtime.createCompletion({...options,prompt:'1'});
   if(/^[123]$/.test(result?.choices?.[0]?.text?.trim()||''))return;
  }catch{signal.throwIfAborted()}
 }
 signal.throwIfAborted();
 const result=await runtime.createChatCompletion({...options,messages:[{role:'user',content:'1+1?'}]});
 if(!/^[123]$/.test(result?.choices?.[0]?.message?.content?.trim()||''))throw Error('Model failed the one-token design check.');
}

export class GGUFEngine {
 constructor(){this.closed=false;this.runtime=null;this.onmessage=null;this.onerror=null;this.busy=false;this.controller=null;this.loaded=false}
 emit(type,data={}){
  // Match Worker semantics. The app starts queued requests from the ready
  // callback. Synchronous dispatch used to drop those while load was busy.
  queueMicrotask(()=>{if(!this.closed)this.onmessage?.({data:{type,...data}})});
 }
 async download(signal,device){
  this.emit('progress',{stage:'download',device,message:'Downloading 1.5B (753 MB)…'});
  const response=await fetch(MODEL,{cache:'no-store',signal});
  if(!response.ok)throw Error('Model download HTTP '+response.status);
  if(!response.body)throw Error('No model data was received. Retry the download.');
  const total=Number(response.headers.get('content-length'))||EXPECTED;
  // Let the browser spool the body directly into a Blob. Keeping every
  // Uint8Array in a JS array and copying it again can exhaust laptop memory.
  let loaded=0,last=0;
  const body=response.body.pipeThrough(new TransformStream({transform:(value,controller)=>{
   signal.throwIfAborted();
   loaded+=value.byteLength;
   if(loaded>EXPECTED)throw Error('Unexpected model size.');
   const now=Date.now();
   if(now-last>600){last=now;const percent=Math.min(99,Math.floor(loaded/total*100));this.emit('progress',{stage:'download',device,percent,message:'Downloading model · '+percent+'%'})}
   controller.enqueue(value);
  }}),{signal});
  const blob=await new Response(body,{headers:{'Content-Type':'application/octet-stream'}}).blob();
  if(blob.size!==EXPECTED)throw Error('Incomplete model download ('+blob.size+' bytes).');
  await validateGGUF(blob,SAVED_MODEL);
  return blob;
 }
 async load(data,signal){
  if(data.file)await validateGGUF(data.file);
  signal.throwIfAborted();
  this.emit('progress',{stage:'library',message:'Starting compact GGUF runtime…'});
  const {Wllama}=await runtimeModule();
  signal.throwIfAborted();
  const adapter=data.device!=='wasm'&&navigator.gpu?await navigator.gpu.requestAdapter().catch(()=>null):null;
  if(data.device==='webgpu'&&!adapter)throw Error('WebGPU unavailable on this device. Use CPU.');
  const compact=data.savedId==='ministral'||data.file?.size===2147023008;
  const threads=globalThis.crossOriginIsolated?Math.max(1,Math.min(compact?2:4,navigator.hardwareConcurrency||1)):1;
  const saved=!data.file&&await savedWeights();
  signal.throwIfAborted();
  if(saved)this.emit('progress',{stage:'initialize',message:'Using saved 1.5B model on this device…'});
  const weights=data.file||saved||await this.download(signal,adapter?'webgpu':'wasm');
  signal.throwIfAborted();
  // Overlap an optional first-time write with initialization on the worker.
  const storage=data.transient?'temporary':data.savedId?'cached':data.file?'file':saved?'cached':data.remember?saveWeights(weights,signal):'temporary';
  // Reuse downloaded bytes when the graphics adapter fails initialization.
  const tryDevice=async(device)=>{
   const gpu=device==='webgpu';
   const runtime=new Wllama({default:CDN+'/wasm/wllama.wasm'},{suppressNativeLog:true});
   this.runtime=runtime;
   this.emit('progress',{stage:'initialize',device,message:'Loading model on '+(gpu?'GPU':threads+' CPU thread(s)')+'…'});
   // One request at a time. Skip the native warmup and run a real check below.
   // Keep the memory footprint below the per-process limit on more laptops.
   this.smallContext=compact&&!gpu;
   await runtime.loadModel([weights],this.smallContext?
    {n_ctx:3072,n_parallel:1,n_batch:32,n_ubatch:32,n_threads:threads,n_gpu_layers:0,warmup:false,flash_attn:true,cache_type_k:'q8_0',cache_type_v:'q8_0'}:
    {n_ctx:4096,n_parallel:1,n_batch:128,n_ubatch:128,n_threads:threads,n_gpu_layers:gpu?9999:0,warmup:false});
   signal.throwIfAborted();
   this.emit('progress',{stage:'warmup',device,message:'Checking local inference…'});
   await checkInference(runtime,signal,!!data.file&&!data.savedId&&!data.transient);
   signal.throwIfAborted();
   return {id:data.savedId||(data.transient?'tiny':'balanced'),device,storage:await storage,dtype:data.transient||['deepseek','smollm','granite','ministral'].includes(data.savedId)?'GGUF Q4_K_M':data.savedId==='tiny'?'GGUF Q8_0':data.file&&!data.savedId?'Local GGUF':'GGUF Q2_K',threads:runtime.isMultithread()?runtime.getNumThreads():1};
  };
  try{return await tryDevice(adapter?'webgpu':'wasm')}
  catch(e){
   if(data.device!=='auto'||!adapter||signal.aborted)throw e;
   this.emit('progress',{stage:'fallback',device:'wasm',message:'GPU setup failed · retrying CPU with the same file…'});
   try{await this.runtime?.exit()}catch{}
   signal.throwIfAborted();
   return await tryDevice('wasm');
  }
 }
 async generate(data,signal){
  if(!this.loaded||!this.runtime)throw Error('Activate a model first.');
  const options={messages:data.messages,max_tokens:Math.min(3072,data.maxTokens||256),temperature:0,cache_prompt:true,abortSignal:signal};
  if(this.smallContext&&data.artCode){
   // Reserve room for chat formatting and a useful completion. Never truncate a file edit in-place.
   const used=options.messages.reduce((n,m)=>n+new TextEncoder().encode(m.content).length,0);
   const room=2910-Math.ceil(used/2.35);
   if(room<420)throw Error('This selection is too large for the browser model. Highlight a smaller section in Code or use the Windows runner.');
   options.max_tokens=Math.min(options.max_tokens,room);
  }
  if(data.choices?.length){options.grammar=designGrammar(data.choices);options.max_tokens=1}
  this.emit('generating',{chars:0,text:''});
  let text='',last=0;
  if(data.syntax){
   // The compact game API needs no chat wrapper or markdown. Use native
   // constrained decoding, then validate the complete program in the editor.
   const grammar='root ::= '+data.syntax.map(group=>'('+group.map(x=>JSON.stringify(x)).join(' | ')+')').join(' ');
   const answer=await this.runtime.createCompletion({prompt:data.messages[0].content,grammar,max_tokens:options.max_tokens,temperature:0,cache_prompt:true,stream:false,abortSignal:signal});
   text=answer?.choices?.[0]?.text;
  }else if(options.max_tokens<=12){
   const answer=await this.runtime.createChatCompletion({...options,stream:false});
   text=answer?.choices?.[0]?.message?.content;
  }else{
   // Some models append long explanations after an already complete page.
   // Cancel only that completion, then wait until the worker slot is free.
   const endOfFile=new AbortController();
   const cancel=()=>endOfFile.abort();
   signal.addEventListener('abort',cancel,{once:true});
   try{
    const common={...options,abortSignal:endOfFile.signal,stream:true,return_progress:true,temperature:data.raw||data.artCode?0:0.1};
    const stream=data.raw?await this.runtime.createCompletion({...common,messages:undefined,prompt:data.raw}):await this.runtime.createChatCompletion(common);
    for await(const event of stream){
     if(endOfFile.signal.aborted)continue;
     const content=data.raw?event?.choices?.[0]?.text:event?.choices?.[0]?.delta?.content;
     if(typeof content==='string')text+=content;
     const now=Date.now();
     if(now-last>220){last=now;this.emit('generating',{chars:text.length,text:data.artCode?text:text.slice(-12000),progress:event?.prompt_progress})}
     if(data.raw&&/\n\}|```/.test(text))endOfFile.abort();
     if(data.code&&/<\/html\s*>/i.test(text))endOfFile.abort();
    }
   }catch(e){
    if(e?.name!=='AbortError'||!endOfFile.signal.aborted)throw e;
   }finally{signal.removeEventListener('abort',cancel)}
  }
  signal.throwIfAborted();
  if(!text?.trim())throw Error('No text generated. Try a shorter prompt.');
  if(data.choices?.length&&!data.choices.map(String).includes(text.trim()))throw Error('Model returned an invalid design choice.');
  return {text};
 }
 async postMessage(data){
  if(data.type==='cancel'){this.controller?.abort();return}
  if(this.closed)return;
  if(this.busy){this.emit('error',{message:'The model is busy.'});return}
  this.busy=true;
  this.controller=new AbortController();
  const signal=this.controller.signal;
  try{
   if(data.type==='load'){
    const ready=await this.load(data,signal);
    signal.throwIfAborted();
    this.loaded=true;this.emit('ready',ready);
   }else if(data.type==='generate'){
    const result=await this.generate(data,signal);
    signal.throwIfAborted();this.emit('result',result);
   }else throw Error('Unknown request.');
  }catch(e){
   if(signal.aborted)this.emit('cancelled');
   else this.emit('error',{message:String(e?.message||e).slice(0,900)});
  }finally{this.busy=false;this.controller=null}
 }
 terminate(){this.closed=true;this.loaded=false;this.controller?.abort();try{Promise.resolve(this.runtime?.exit()).catch(()=>{})}catch{}}
}

export async function clearModelDownloads(){
 if(globalThis.caches)await caches.delete('transformers-cache');
 // Older builds used Wllama's OPFS cache. Only remove its downloaded
 // GGUF model entries and matching metadata, even when offline.
 if(!globalThis.navigator?.storage?.getDirectory)return;
 try{
  const root=await navigator.storage.getDirectory();
  const directory=await root.getDirectoryHandle('cache');
  for await(const [name,entry] of directory.entries()){
   if(entry.kind==='file'&&(name===SAVED_MODEL||/^(?:__metadata__)?[a-f0-9]{40}_[^/]+\.gguf$/i.test(name)))await directory.removeEntry(name);
  }
 }catch(e){if(e?.name!=='NotFoundError')throw Error('Model cache cleanup failed. '+e.message)}
}
