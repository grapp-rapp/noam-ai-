import assert from 'node:assert/strict';
import {LocalEngine} from './local-engine.mjs';
const runner = new LocalEngine('0'.repeat(32));
const sequence=[];
runner.call=async(path,body)=>{
 if(path==='v1/models')return Response.json({data:[{id:'rappforge-tiny'}]});
 if(!body.stream)return Response.json({content:'1'});
 return new Response('data: {"content":"return 4;"}\n\ndata: {"stopping_word":"\\n}"}\n\ndata: [DONE]\n');
};
await new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('No completion after queued request')),2000);
 runner.onmessage=({data})=>{
  if(data.type==='error'){reject(Error(data.message));return}
  if(!['ready','result'].includes(data.type))return;
  try{
   assert.equal(runner.busy,false);
   if(data.type==='result')assert.equal(data.text,'return 4;\n}');
   sequence.push(data.type);
   if(sequence.length===4){clearTimeout(timer);resolve();return}
   runner.postMessage({type:'generate',raw:'function value() {\n'});
  }catch(e){reject(e)}
 };
 runner.postMessage({type:'load'});
});
assert.deepEqual(sequence,['ready','result','result','result']);
runner.terminate();
console.log('PASS native runner queued requests and streaming code completion');

const art = new LocalEngine('c'.repeat(32));
const code = ['```js\nfunction paint() {\n/*'+'x'.repeat(12450)+'*/\n}', '\nfunction draw() {}\n```'];
const messages=[{role:'user',content:'Draw an original landscape.'}];
let model='ministral',captured,progress=[];
art.call=async(path,body)=>{
 if(path==='v1/models')return Response.json({data:[{id:'rappforge-'+model}]});
 if(path==='completion'&&!body.stream)return Response.json({content:'2'});
 captured={path,body};
 const events=code.map(content=>'data: '+JSON.stringify({choices:[{delta:{content}}]}));
 return new Response(events.join('\r\n\r\n')+'\r\n\r\ndata: [DONE]\r\n');
};
art.onmessage=({data})=>{if(data.type==='generating')progress.push(data.text)};
assert.deepEqual(await art.load(),{id:'ministral',device:'native',dtype:'GGUF Q4_K_M'});
const actual=await art.generate({artCode:true,fileCode:true,messages,maxTokens:5500});
assert.equal(captured.path,'v1/chat/completions');
assert.equal(captured.body.model,'rappforge-ministral');
assert.equal(captured.body.max_tokens,5000);
assert.equal(captured.body.stream,true);
assert.equal(captured.body.stop,undefined);
assert.deepEqual(captured.body.messages,messages);
assert.equal(actual.text,code.join(''));
assert.ok(progress.includes(code[0]));
await art.generate({fileCode:true,messages,maxTokens:5000});
assert.equal(captured.body.max_tokens,3072);
model='balanced';
assert.deepEqual(await art.load(),{id:'balanced',device:'native',dtype:'GGUF Q2_K'});
model='unknown';
await assert.rejects(art.load(),/official RappForge Local launcher/);
art.terminate();
console.log('PASS Ministral native graphics generation, full stream and model allowlist');
