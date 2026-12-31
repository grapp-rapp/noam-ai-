// Qwen's official compressed open weights. The direct byte path avoids the
// browser's OPFS cache, which may reject writes even when quota looks available.
const CDN='https://cdn.jsdelivr.net/npm/@wllama/wllama@3.8.1/esm';
const MODEL='https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/main/qwen2.5-coder-1.5b-instruct-q2_k.gguf';
const EXPECTED=753000000;
export class GGUFEngine {
 constructor(){this.closed=false;this.runtime=null;this.onmessage=null;this.onerror=null;this.busy=false;this.controller=null;this.loadController=null}
 emit(type,data={}){if(!this.closed)this.onmessage?.({data:{type,...data}})}
 async postMessage(data){
  if(data.type==='cancel'){this.controller?.abort();return}
  if(this.closed||this.busy)return;this.busy=true;
  try{
   if(data.type==='load'){
    this.emit('progress',{stage:'library',message:'Starting compact GGUF runtime…'});
    const {Wllama}=await import(CDN+'/index.min.js');
    if(this.closed)return;
    const runtime=new Wllama({default:CDN+'/wasm/wllama.wasm'});
    this.runtime=runtime;
    const useGPU=data.device!=='wasm'&&!!(await navigator.gpu?.requestAdapter().catch(()=>null));
    if(data.device==='webgpu'&&!useGPU)throw Error('WebGPU unavailable on this device. Use CPU.');
    const device=useGPU?'webgpu':'wasm';
    const threads=globalThis.crossOriginIsolated?Math.max(1,Math.min(4,navigator.hardwareConcurrency||1)):1;
    this.emit('progress',{stage:'download',device,message:'Downloading 1.5B (753 MB) · temporary memory…'});
    this.loadController=new AbortController();
    const response=await fetch(MODEL,{cache:'no-store',signal:this.loadController.signal});
    if(!response.ok)throw Error('Model download HTTP '+response.status);
    const total=Number(response.headers.get('content-length'))||EXPECTED;
    const reader=response.body.getReader();let loaded=0,parts=[],last=0;
    while(true){const {done,value}=await reader.read();if(done)break;if(this.closed){await reader.cancel();return}parts.push(value);loaded+=value.byteLength;const now=Date.now();if(now-last>600){last=now;const percent=Math.min(99,Math.floor(loaded/total*100));this.emit('progress',{stage:'download',device,percent,message:'Downloading model · '+percent+'%'})}}
    if(loaded<700000000||loaded>800000000)throw Error('Incomplete or unexpected model download ('+loaded+' bytes).');
    const blob=new Blob(parts,{type:'application/octet-stream'});parts=[];
    this.emit('progress',{stage:'initialize',device,message:'Weights received · loading '+threads+' CPU thread(s)'+(useGPU?' + GPU':'')+'…'});
    await runtime.loadModel([blob],{n_ctx:1536,n_batch:128,n_threads:threads,n_gpu_layers:useGPU?9999:0});
    if(this.closed){await runtime.exit();return}
    this.emit('progress',{stage:'warmup',device,message:'Running a real inference self-test…'});
    const result=await runtime.createChatCompletion({messages:[{role:'user',content:'Say OK.'}],max_tokens:3,temperature:0,stream:false});
    const text=result?.choices?.[0]?.message?.content;
    if(typeof text!=='string'||!text.trim())throw Error('Inference self-test produced no output.');
    this.emit('ready',{id:'balanced',device,dtype:'GGUF Q2_K',threads});
   }else if(data.type==='generate'){
    if(!this.runtime)throw Error('Activate a model first.');
    let text='',last=0;this.controller=new AbortController();
    this.emit('generating',{chars:0,text:''});
    const maxTokens=Math.min(1536,data.maxTokens||256);
    if(data.choices?.length){
     const bias=[];for(let c of data.choices){for(let str of [String(c),' '+c]){let ids=await this.runtime.tokenize(str,{addSpecial:false});if(ids.length===1)bias.push([ids[0],100])}}
     if(!bias.length)throw Error('Could not tokenize game design choices.');
     const answer=await this.runtime.createChatCompletion({messages:data.messages,max_tokens:1,temperature:0,stream:false,logit_bias:bias,abortSignal:this.controller.signal});
     if(this.controller.signal.aborted){this.emit('cancelled');return}text=answer?.choices?.[0]?.message?.content;
     if(!text?.trim())throw Error('No design choice generated.');this.emit('result',{text});return
    }
    // A short design choice behaves exactly like the proven non-streaming
    // self-test, avoiding streaming overhead on compact CPUs.
    if(maxTokens<=12){const answer=await this.runtime.createChatCompletion({messages:data.messages,max_tokens:maxTokens,temperature:0,stream:false,abortSignal:this.controller.signal});if(this.controller.signal.aborted){this.emit('cancelled');return}text=answer?.choices?.[0]?.message?.content;if(!text?.trim())throw Error('No text generated.');this.emit('result',{text});return}
    const stream=await this.runtime.createChatCompletion({messages:data.messages,max_tokens:maxTokens,temperature:0.1,stream:true,abortSignal:this.controller.signal});
    for await(const event of stream){if(this.closed||this.controller.signal.aborted)break;const content=event?.choices?.[0]?.delta?.content;if(typeof content==='string')text+=content;let now=Date.now();if(now-last>250){last=now;this.emit('generating',{chars:text.length,text:text.slice(-12000)})}}
    if(!this.closed){if(this.controller.signal.aborted){this.emit('cancelled');return}if(!text.trim())throw Error('No text generated.');this.emit('result',{text})}
   }
  }catch(e){if(this.controller?.signal.aborted)this.emit('cancelled');else this.emit('error',{message:String(e?.message||e).slice(0,900)})}
  finally{this.busy=false;this.controller=null;this.loadController=null}
 }
 terminate(){this.closed=true;this.controller?.abort();this.loadController?.abort();try{Promise.resolve(this.runtime?.exit()).catch(()=>{})}catch{}}
}
export async function clearModelDownloads(){
 if(globalThis.caches)await caches.delete('transformers-cache');
 try{const {Wllama}=await import(CDN+'/index.min.js');const runtime=new Wllama({default:CDN+'/wasm/wllama.wasm'});await runtime.cacheManager.clear()}catch(e){throw Error('Small model cache removed; GGUF cleanup: '+e.message)}
}
