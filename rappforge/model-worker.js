/* Real on-device model inference. No remote inference service. */
const modelIds={tiny:'onnx-community/Qwen2.5-Coder-0.5B-Instruct',balanced:'onnx-community/Qwen2.5-Coder-1.5B-Instruct'};
let library=null,generator=null,active=null,working=false,stopper=null,cancelled=false;
const report=(type,data={})=>self.postMessage({type,...data});
let lastProgress=0;
const progress=p=>{
 const file=(p.file||'model files').split('/').at(-1);
 if(p.status==='initiate')report('progress',{stage:'download',message:'Checking '+file+'…'});
 else if(p.status==='progress'){let now=Date.now(),n=Math.floor(p.progress||0);if(now-lastProgress>700||n===100){lastProgress=now;report('progress',{stage:'download',message:n>=100?'File downloaded · checking remaining files / initializing…':'Downloading '+file+' · '+n+'%',percent:Math.min(99,n)})}}
 else if(p.status==='done')report('progress',{stage:'initialize',message:'File downloaded · preparing model runtime…'});
 else if(p.status==='ready')report('progress',{stage:'initialize',message:'Files ready · initializing inference session…'});
};
async function runModel(messages,maxTokens,stream=false,choices=null,code=false,syntax=null,raw=false){
 let streamed='',last=0;
 const options={max_new_tokens:maxTokens,do_sample:false,return_full_text:false};
 // Traverse the token trie for each expression in sequence. Every valid
 // action retains its actual model logit. Multi-token names are supported.
 if(syntax){
  const groups=syntax.map(group=>group.map(word=>generator.tokenizer.encode(word,{add_special_tokens:false}).map(Number)));
  if(groups.some(g=>g.some(path=>!path.length)))throw Error('Could not encode the game library.');
  let rootLength;
  class SyntaxProcessor extends library.LogitsProcessor{
   _call(ids,logits){
    rootLength??=ids[0].length;
    let paths=groups[0], index=0;
    for(let i=rootLength;i<ids[0].length;i++){
     paths=paths.filter(x=>x[0]===Number(ids[0][i])).map(x=>x.slice(1));
     if(paths.some(p=>!p.length))paths=groups[++index]||[];
    }
    const allowed=index===groups.length?[Number(generator.tokenizer.eos_token_id)]:[...new Set(paths.map(x=>x[0]))];
    const v=logits.data, width=logits.dims.at(-1);
    if(!allowed.length||allowed.some(i=>!Number.isInteger(i)||i<0||i>=width))throw Error('Could not decode the game program.');
    for(let start=0;start<v.length;start+=width){
      const values=allowed.map(i=>v[start+i]);
      v.fill(-Infinity,start,start+width);
      allowed.forEach((id,i)=>{v[start+id]=values[i]});
    }
    return logits
   }
  }
  const list=new library.LogitsProcessorList();list.push(new SyntaxProcessor());options.logits_processor=list;
 }
 if(choices?.length){
  // Keep the model's relative probabilities, masking all tokens outside the
  // menu of valid designs. This is genuine model inference, not a canned pick.
  const ids=choices.flatMap(c=>[''+c,' '+c].map(v=>generator.tokenizer.encode(v,{add_special_tokens:false}))).filter(a=>a.length===1).map(a=>Number(a[0]));
  if(!ids.length)throw Error('Tokenizer could not encode design options.');
  const allowed=[...new Set(ids)];
  class ChoiceProcessor extends library.LogitsProcessor{
   _call(inputIds,logits){
    const vocab=logits.dims.at(-1),values=logits.data;
    for(let offset=0;offset<values.length;offset+=vocab){
     const kept=allowed.map(id=>values[offset+id]);
     values.fill(-Infinity,offset,offset+vocab);
     allowed.forEach((id,i)=>{if(id<vocab)values[offset+id]=kept[i]});
    }
    return logits
   }
  }
  let list=new library.LogitsProcessorList();list.push(new ChoiceProcessor());options.logits_processor=list;options.max_new_tokens=1;
 }
 if(stream&&library.InterruptableStoppingCriteria){stopper=new library.InterruptableStoppingCriteria();options.stopping_criteria=stopper;}
 if(stream)options.streamer=new library.TextStreamer(generator.tokenizer,{skip_prompt:true,skip_special_tokens:true,callback_function:chunk=>{
   streamed+=chunk;
   // No need to spend tokens on prose or repeated copies after a complete file.
   if(raw&&/\n\}|```/.test(streamed))stopper?.interrupt();
   if(code&&/<\/html\s*>/i.test(streamed))stopper?.interrupt();
   let now=Date.now();if(now-last>220){last=now;report('generating',{chars:streamed.length,text:streamed.slice(-12000)})}
 }});
 const output=await generator(messages,options);
 let text=output?.[0]?.generated_text;
 if(Array.isArray(text))text=text.filter(x=>x.role==='assistant').at(-1)?.content;
 return typeof text==='string'&&text.trim()?text:streamed;
}
async function load(id,choice){
 if(!modelIds[id])throw Error('Unknown model.');
 if(!library){report('progress',{stage:'library',message:'Starting inference runtime…'});try{library=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js')}catch{library=await import('https://unpkg.com/@huggingface/transformers@3.8.1/dist/transformers.min.js')};library.env.allowLocalModels=false;library.env.useBrowserCache=true;
  // Single-threaded WASM is compatible with ordinary non-isolated browser pages.
  if(library.env.backends?.onnx?.wasm){library.env.backends.onnx.wasm.numThreads=globalThis.crossOriginIsolated?Math.max(1,Math.min(4,navigator.hardwareConcurrency||1)):1;library.env.backends.onnx.wasm.proxy=false}
 }
 const adapter=choice!=='wasm'&&typeof navigator.gpu!=='undefined'?await navigator.gpu.requestAdapter().catch(()=>null):null;
 const useGPU=choice==='webgpu'||(choice==='auto'&&!!adapter);
 if(choice==='webgpu'&&!adapter)throw Error('WebGPU is unavailable. Select CPU fallback.');
 const tryDevice=async(device)=>{
   const dtype=device==='webgpu'?(adapter?.features.has('shader-f16')?'q4f16':'q4'):'q8';
   report('progress',{stage:'initialize',device,message:'Loading '+device.toUpperCase()+' model ('+dtype+')…'});
   generator=await library.pipeline('text-generation',modelIds[id],{device,dtype,progress_callback:progress});
   report('progress',{stage:'warmup',device,message:'Model runtime loaded · running a real one-token inference test…'});
   // A successful one-token generation proves the runtime can actually execute.
   const check=await runModel([{role:'user',content:'1+1?'}],1,false,['1','2','3']);if(!/^[123]$/.test(check?.trim()||''))throw Error('Model failed the one-token design check.');
   active={id,device,dtype};
 };
 try{await tryDevice(useGPU?'webgpu':'wasm')}
 catch(e){if(choice==='auto'&&useGPU){report('progress',{stage:'fallback',device:'wasm',message:'GPU initialization failed · trying CPU. Additional model files may download.'});try{await generator?.dispose()}catch{}generator=null;await tryDevice('wasm')}else throw e}
 report('ready',{...active,threads:library.env.backends?.onnx?.wasm?.numThreads||1});
}
self.onmessage=async({data})=>{
 if(data.type==='cancel'){cancelled=true;stopper?.interrupt();return}if(working){report('error',{message:'Model is busy.'});return}working=true;cancelled=false;
 try{
  if(data.type==='load'){if(generator)await generator.dispose();generator=null;active=null;await load(data.id,data.device)}
  else if(data.type==='generate'){
   if(!generator||!active)throw Error('Activate a model first.');
   report('generating',{chars:0,text:''});
   let text=await runModel(data.raw||data.messages,Math.min(3072,data.maxTokens||256),!data.choices?.length,data.choices,data.code===true,data.syntax,!!data.raw);
   if(cancelled){report('cancelled');return}
   if(typeof text!=='string'||!text.trim())throw Error('The model produced no text.');
   if(data.choices?.length&&!data.choices.map(String).includes(text.trim()))throw Error('Model returned an invalid design choice.');
   report('result',{text});
  }
 }catch(e){if(cancelled)report('cancelled');else report('error',{message:String(e?.message||e).slice(0,900)})}
 finally{working=false;stopper=null;cancelled=false}
};
