// Browser-local Qwen inference. Model files are consumed as Blobs, never uploaded.
const CDN='https://cdn.jsdelivr.net/npm/@wllama/wllama@3.8.1/esm';
const MODEL='https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/main/qwen2.5-coder-1.5b-instruct-q2_k.gguf';
const EXPECTED=752880192;
const runtimeModule=()=>import(CDN+'/index.min.js');

// Wllama 3 uses a llama.cpp grammar. It no longer exposes runtime.tokenize.
// Restrict the output alphabet while letting the model choose the actual digit.
function designGrammar(choices){
 if(!Array.isArray(choices)||!choices.length||!choices.every(c=>/^[1-9]$/.test(String(c))))throw Error('Invalid game design options.');
 return 'root ::= ['+[...new Set(choices)].join('')+']';
}

async function validateGGUF(file){
 if(!(file instanceof Blob)||file.size<24||!file.name?.toLowerCase().endsWith('.gguf'))throw Error('Choose a single .gguf language model file.');
 if(/-\d{5}-of-\d{5}\.gguf$/i.test(file.name))throw Error('Choose a single-file GGUF model. Split files are unsupported.');
 const header=new DataView(await file.slice(0,8).arrayBuffer());
 if(header.getUint32(0)!==0x47475546||![2,3].includes(header.getUint32(4,true)))throw Error('This file is not a supported GGUF v2 or v3 model.');
}

export class GGUFEngine {
 constructor(){this.closed=false;this.runtime=null;this.onmessage=null;this.onerror=null;this.busy=false;this.controller=null;this.loaded=false}
 emit(type,data={}){
  // Match Worker semantics. The app starts queued requests from the ready
  // callback. Synchronous dispatch used to drop those while load was busy.
  queueMicrotask(()=>{if(!this.closed)this.onmessage?.({data:{type,...data}})});
 }
 async download(signal,device){
  this.emit('progress',{stage:'download',device,message:'Downloading 1.5B (753 MB) · temporary memory…'});
  const response=await fetch(MODEL,{cache:'no-store',signal});
  if(!response.ok)throw Error('Model download HTTP '+response.status);
  if(!response.body)throw Error('No model data was received. Retry the download.');
  const total=Number(response.headers.get('content-length'))||EXPECTED;
  const reader=response.body.getReader();let loaded=0,parts=[],last=0;
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   if(signal.aborted){await reader.cancel();signal.throwIfAborted()}
   parts.push(value);loaded+=value.byteLength;
   if(loaded>800000000){await reader.cancel();throw Error('Unexpected model size.')}
   const now=Date.now();
   if(now-last>600){last=now;const percent=Math.min(99,Math.floor(loaded/total*100));this.emit('progress',{stage:'download',device,percent,message:'Downloading model · '+percent+'%'})}
  }
  if(loaded<700000000)throw Error('Incomplete model download ('+loaded+' bytes).');
  return new Blob(parts,{type:'application/octet-stream'});
 }
 async load(data,signal){
  if(data.file)await validateGGUF(data.file);
  signal.throwIfAborted();
  this.emit('progress',{stage:'library',message:'Starting compact GGUF runtime…'});
  const {Wllama}=await runtimeModule();
  signal.throwIfAborted();
  const adapter=data.device!=='wasm'&&navigator.gpu?await navigator.gpu.requestAdapter().catch(()=>null):null;
  if(data.device==='webgpu'&&!adapter)throw Error('WebGPU unavailable on this device. Use CPU.');
  const threads=globalThis.crossOriginIsolated?Math.max(1,Math.min(4,navigator.hardwareConcurrency||1)):1;
  const weights=data.file||await this.download(signal,adapter?'webgpu':'wasm');
  signal.throwIfAborted();
  // Reuse downloaded bytes when the graphics adapter fails initialization.
  const tryDevice=async(device)=>{
   const gpu=device==='webgpu';
   const runtime=new Wllama({default:CDN+'/wasm/wllama.wasm'},{suppressNativeLog:true});
   this.runtime=runtime;
   this.emit('progress',{stage:'initialize',device,message:'Loading model on '+(gpu?'GPU':threads+' CPU thread(s)')+'…'});
   // One request at a time. Skip the native warmup and run a real check below.
   await runtime.loadModel([weights],{n_ctx:4096,n_parallel:1,n_batch:128,n_ubatch:128,n_threads:threads,n_gpu_layers:gpu?9999:0,warmup:false});
   signal.throwIfAborted();
   this.emit('progress',{stage:'warmup',device,message:'Checking local inference…'});
   const result=await runtime.createChatCompletion({messages:[{role:'user',content:'1+1?'}],grammar:designGrammar(['1','2','3']),max_tokens:1,temperature:0,stream:false,abortSignal:signal});
   signal.throwIfAborted();
   const text=result?.choices?.[0]?.message?.content?.trim();
   if(!/^[123]$/.test(text||''))throw Error('Model failed the one-token design check.');
   return {id:'balanced',device,dtype:data.file?'Local GGUF':'GGUF Q2_K',threads:runtime.isMultithread()?runtime.getNumThreads():1};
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
  if(data.choices?.length){options.grammar=designGrammar(data.choices);options.max_tokens=1}
  this.emit('generating',{chars:0,text:''});
  let text='',last=0;
  if(options.max_tokens<=12){
   const answer=await this.runtime.createChatCompletion({...options,stream:false});
   text=answer?.choices?.[0]?.message?.content;
  }else{
   // Some models append long explanations after an already complete page.
   // Cancel only that completion, then wait until the worker slot is free.
   const endOfFile=new AbortController();
   const cancel=()=>endOfFile.abort();
   signal.addEventListener('abort',cancel,{once:true});
   try{
    const stream=await this.runtime.createChatCompletion({...options,abortSignal:endOfFile.signal,stream:true,return_progress:true,temperature:0.1});
    for await(const event of stream){
     if(endOfFile.signal.aborted)continue;
     const content=event?.choices?.[0]?.delta?.content;
     if(typeof content==='string')text+=content;
     const now=Date.now();
     if(now-last>220){last=now;this.emit('generating',{chars:text.length,text:text.slice(-12000),progress:event?.prompt_progress})}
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
   if(entry.kind==='file'&&/^(?:__metadata__)?[a-f0-9]{40}_[^/]+\.gguf$/i.test(name))await directory.removeEntry(name);
  }
 }catch(e){if(e?.name!=='NotFoundError')throw Error('Model cache cleanup failed. '+e.message)}
}
