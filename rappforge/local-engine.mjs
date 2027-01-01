// Optional Windows runner. Credentials stay in this object for one session.
// Refuse redirects, cookies and non-loopback destinations.
const base='http://127.0.0.1:16947/';
export class LocalEngine{
 #key;
 constructor(key){this.#key=String(key).trim();this.closed=false;this.busy=false;this.controller=null}
 emit(type,payload={}){queueMicrotask(()=>{if(!this.closed)this.onmessage?.({data:{type,...payload}})})}
 async call(path,body){
  let response;
  try{
   response=await fetch(base+path,{method:body?'POST':'GET',credentials:'omit',referrerPolicy:'no-referrer',mode:'cors',redirect:'error',cache:'no-store',
    headers:{authorization:'Bearer '+this.#key,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:this.controller.signal});
  }catch{throw Error('Could not reach RappForge Local. Leave its window open and allow local network access if prompted.')}
  if(!response.ok)throw Error(response.status===401?'Incorrect temporary key. Copy it from the running RappForge Local window.':'Local runner returned HTTP '+response.status+'. Try a shorter request.');
  return response
 }
 async load(){
  if(!/^[a-f0-9]{32}$/i.test(this.#key))throw Error('Copy the 32-character key from RappForge Local.');
  this.emit('progress',{stage:'initialize',device:'native',message:'Connecting to your PC…'});
  const json=await (await this.call('v1/models')).json();
  const model=json?.data?.[0]?.id;
  if(!/^rappforge-(tiny|balanced|ministral)$/.test(model))throw Error('Start the official RappForge Local launcher first.');
  this.model=model;
  const check=await (await this.call('completion',{prompt:'1',n_predict:1,temperature:0,grammar:'root ::= [123]'})).json();
  if(!/^[123]$/.test(check.content?.trim()||''))throw Error('The local model did not complete its startup check.');
  const id=model.split('-')[1];
  return {id,device:'native',dtype:{tiny:'GGUF Q8',balanced:'GGUF Q2_K',ministral:'GGUF Q4_K_M'}[id]}
 }
 async generate(data){
  if(!this.model)throw Error('Connect RappForge Local first.');
  const raw=!data.artCode&&!!(data.raw||data.syntax),limit=Math.min(data.artCode?5000:3072,data.maxTokens||256);
  let grammar;
  if(data.syntax)grammar='root ::= '+data.syntax.map(g=>'('+g.map(v=>JSON.stringify(v)).join(' | ')+')').join(' ');
  else if(data.choices)grammar='root ::= '+data.choices.map(v=>JSON.stringify(String(v))).join(' | ');
  const options=raw?{prompt:data.raw||data.messages[0].content,n_predict:limit,stop:data.raw?['\n}','```']:undefined}:
    {model:this.model,messages:data.messages,max_tokens:limit,stop:data.code&&!data.artCode?['</html>']:undefined};
  this.emit('generating',{chars:0,text:''});
  const res=await this.call(raw?'completion':'v1/chat/completions',{...options,temperature:0,grammar,cache_prompt:true,stream:true});
  const stream=res.body.pipeThrough(new TextDecoderStream()).getReader();
  let text='',pending='',last=0;
  for(;;){
   const {value,done}=await stream.read();
   pending+=value||'';
   const lines=pending.split('\n');pending=done?'':lines.pop();
   for(const l of lines){
    if(!l.startsWith('data:'))continue;
    const line=l.slice(5).trim();if(!line||line==='[DONE]')continue;
    const item=JSON.parse(line);
    if(item.error)throw Error('The model stopped unexpectedly. Try a shorter prompt.');
    text+=raw?(item.content||''):(item.choices?.[0]?.delta?.content||'');
    if(data.raw&&item.stopping_word==='\n}')text+='\n}';
    if(data.code&&!data.artCode&&item.choices?.[0]?.finish_reason==='stop'&&/<html\b/i.test(text)&&/<\/body>/i.test(text)&&!/<\/html>/i.test(text))text+='</html>';
    if(Date.now()-last>180){last=Date.now();this.emit('generating',{chars:text.length,text:data.artCode?text:data.code||data.raw||data.fileCode?text.slice(-12000):''})}
   }
   if(done)break
  }
  if(!text.trim())throw Error('No code returned. Try a more specific description.');
  return {text}
 }
 async postMessage(data){
  if(this.closed)return;
  if(data.type==='cancel'){this.controller?.abort();return}
  if(this.busy){this.emit('error',{message:'Local model busy.'});return}
  this.controller=new AbortController();this.busy=true;
  // Post only after the runner slot is released. The app can request the
  // next source file directly in a 'ready' or 'result' handler.
  try{
   const loading=data.type==='load';
   const payload=loading?await this.load():await this.generate(data);
   if(this.controller.signal.aborted)this.emit('cancelled');
   else this.emit(loading?'ready':'result',payload)
  }
  catch(e){if(this.controller.signal.aborted)this.emit('cancelled');else this.emit('error',{message:e.message})}
  finally{this.busy=false}
 }
 terminate(){this.closed=true;this.controller?.abort();this.#key=''}
}
