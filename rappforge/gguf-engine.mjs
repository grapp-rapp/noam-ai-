// Qwen's official GGUF weights, running through llama.cpp/WebAssembly on-device.
// The runtime manages its own worker and caches the model in the browser.
const CDN='https://cdn.jsdelivr.net/npm/@wllama/wllama@3.8.1/esm';
const MODEL='https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/main/qwen2.5-coder-1.5b-instruct-q3_k_m.gguf';
export class GGUFEngine {
 constructor(){this.closed=false;this.runtime=null;this.onmessage=null;this.onerror=null;this.busy=false;this.controller=null}
 emit(type,data={}){if(!this.closed)this.onmessage?.({data:{type,...data}})}
 async postMessage(data){
  if(this.closed||this.busy)return;this.busy=true;
  try{
   if(data.type==='load'){
    this.emit('progress',{stage:'library',message:'Starting the compact GGUF runtime…'});
    const {Wllama}=await import(CDN+'/index.min.js');
    if(this.closed)return;
    const runtime=new Wllama({default:CDN+'/wasm/wllama.wasm'});
    this.runtime=runtime;
    const useGPU=data.device!=='wasm'&&!!(await navigator.gpu?.requestAdapter().catch(()=>null));
    if(data.device==='webgpu'&&!useGPU)throw Error('WebGPU unavailable on this device. Use CPU.');
    const device=useGPU?'webgpu':'wasm';
    this.emit('progress',{stage:'initialize',device,message:'Preparing 1.5B Q3_K_M · compact local inference…'});
    const progressCallback=({loaded,total})=>{
      const percent=total?Math.min(99,Math.round(loaded/total*100)):0;
      this.emit('progress',{stage:loaded>=total&&total>0?'initialize':'download',device,percent,message:loaded>=total&&total>0?'GGUF downloaded · loading runtime…':'Downloading GGUF · '+percent+'%'});
    };
    await runtime.loadModelFromUrl(MODEL,{n_ctx:2048,n_threads:globalThis.crossOriginIsolated?Math.max(1,Math.min(4,navigator.hardwareConcurrency||1)):1,n_gpu_layers:useGPU?9999:0,progressCallback});
    if(this.closed){await runtime.exit();return}
    this.emit('progress',{stage:'warmup',device,message:'Running a real inference self-test…'});
    const result=await runtime.createChatCompletion({messages:[{role:'user',content:'Reply OK.'}],max_tokens:4,temperature:0,stream:false});
    const text=result?.choices?.[0]?.message?.content;
    if(typeof text!=='string'||!text.trim())throw Error('Inference self-test produced no output.');
    this.emit('ready',{id:'balanced',device,dtype:'GGUF Q3_K_M'});
   }else if(data.type==='generate'){
    if(!this.runtime)throw Error('Activate a model first.');
    let text='',last=0;this.controller=new AbortController();
    this.emit('generating',{chars:0,text:''});
    const stream=await this.runtime.createChatCompletion({messages:data.messages,max_tokens:Math.min(3072,data.maxTokens||1024),temperature:0.1,stream:true,abortSignal:this.controller.signal});
    for await(const event of stream){if(this.closed)break;const content=event?.choices?.[0]?.delta?.content;if(typeof content==='string')text+=content;let now=Date.now();if(now-last>400){last=now;this.emit('generating',{chars:text.length,text:text.slice(-12000)})}}
    if(!this.closed){if(!text.trim())throw Error('No text generated.');this.emit('result',{text})}
   }
  }catch(e){this.emit('error',{message:String(e?.message||e).slice(0,900)})}
  finally{this.busy=false;this.controller=null}
 }
 terminate(){this.closed=true;this.controller?.abort();try{Promise.resolve(this.runtime?.exit()).catch(()=>{})}catch{}}
}

export async function clearModelDownloads(){
 const {Wllama}=await import(CDN+'/index.min.js');
 const cacheRuntime=new Wllama({default:CDN+'/wasm/wllama.wasm'});
 await cacheRuntime.cacheManager.clear();
 if(globalThis.caches)await caches.delete('transformers-cache');
}
