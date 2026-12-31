/* Real client-side model inference. No inference API endpoints. */
const modelIds={tiny:'onnx-community/Qwen2.5-Coder-0.5B-Instruct',balanced:'onnx-community/Qwen2.5-Coder-1.5B-Instruct'};
let library=null,generator=null,active=null,working=false;
const report=(type,data={})=>self.postMessage({type,...data});
const progress=p=>{
 if(p.status==='progress')report('progress',{message:(p.file||'Model')+' · '+Math.floor(p.progress||0)+'%',percent:p.progress||0});
 else if(p.status==='initiate')report('progress',{message:'Preparing '+(p.file||'model')});
};
async function load(id,choice){
 if(!modelIds[id])throw Error('Unknown model.');
 if(!library){report('progress',{message:'Loading inference library…'});library=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js');library.env.allowLocalModels=false;library.env.useBrowserCache=true}
 const adapter=typeof navigator.gpu!=='undefined'?await navigator.gpu.requestAdapter().catch(()=>null):null;
 const useGPU=choice==='webgpu'||(choice==='auto'&&adapter);
 if(choice==='webgpu'&&!adapter)throw Error('WebGPU is unavailable. Choose automatic or CPU fallback.');
 const tryDevice=async(device)=>{
   const dtype=device==='webgpu'?(adapter?.features.has('shader-f16')?'q4f16':'q4'):'q8';
   report('progress',{message:'Loading '+device.toUpperCase()+' model ('+dtype+')…'});
   generator=await library.pipeline('text-generation',modelIds[id],{device,dtype,progress_callback:progress});
   active={id,device,dtype};
 };
 try{await tryDevice(useGPU?'webgpu':'wasm')}
 catch(e){
   if(choice==='auto'&&useGPU){report('progress',{message:'GPU unavailable; trying CPU model. This can require an additional download.'});await tryDevice('wasm')}
   else throw e;
 }
 report('ready',active);
}
self.onmessage=async({data})=>{
 if(working){report('error',{message:'Model is busy.'});return}working=true;
 try{
  if(data.type==='load'){if(generator)await generator.dispose();generator=null;active=null;await load(data.id,data.device)}
  else if(data.type==='generate'){
   if(!generator)throw Error('Activate a model first.');
   let count=0,last=0,streamer=new library.TextStreamer(generator.tokenizer,{skip_prompt:true,skip_special_tokens:true,callback_function:chunk=>{
      count+=chunk.length;let now=Date.now();if(now-last>700){last=now;report('generating',{chars:count})}
   }});
   const output=await generator(data.messages,{max_new_tokens:Math.min(4096,data.maxTokens||2048),do_sample:false,return_full_text:false,streamer});
   let text=output?.[0]?.generated_text;
   if(Array.isArray(text))text=text.filter(x=>x.role==='assistant').at(-1)?.content;
   if(typeof text!=='string'||!text.trim())throw Error('The model produced no text.');
   report('result',{text});
  }
 }catch(e){report('error',{message:String(e?.message||e).slice(0,900)})}
 finally{working=false}
};
