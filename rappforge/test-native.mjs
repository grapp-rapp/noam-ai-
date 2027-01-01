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
