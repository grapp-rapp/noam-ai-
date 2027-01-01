import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
let messages=[],calls=0,allow;
const wait=new Promise(r=>allow=r);
const mock={env:{backends:{onnx:{wasm:{}}}},pipeline:async(kind,id,opts)=>{opts.progress_callback({status:'progress',progress:100,file:'model.onnx'});opts.progress_callback({status:'done',file:'model.onnx'});const generator=async(_,options)=>{calls++;if(calls===1)await wait;return [{generated_text:options.logits_processor?'2':'OK'}]};generator.tokenizer={encode:v=>[Number(v.trim())]};generator.dispose=async()=>{};return generator},TextStreamer:class{}};
mock.LogitsProcessor=class{};
mock.LogitsProcessorList=class{constructor(){this.items=[]}push(x){this.items.push(x)}};
const context=vm.createContext({self:{postMessage:m=>messages.push(m)},navigator:{},mock,Date,Math,Error,console});
let src=readFileSync('model-worker.js','utf8').replace(/await import\('[^']+'\)/,'mock');
vm.runInContext(src,context);
let running=context.self.onmessage({data:{type:'load',id:'tiny',device:'wasm'}});
await new Promise(r=>setTimeout(r,0));assert.equal(calls,1);assert.ok(messages.some(m=>m.stage==='warmup'));assert.ok(!messages.some(m=>m.type==='ready'));assert.ok(!messages.some(m=>/100%/.test(m.message||'')));
allow();await running;assert.ok(messages.some(m=>m.type==='ready'&&m.device==='wasm'));await context.self.onmessage({data:{type:'generate',messages:[{role:'user',content:'hello'}]}});assert.ok(messages.some(m=>m.type==='result'&&m.text==='OK'));
console.log('PASS: file download is not ready; warmup required before model activation; generation result');
// Verify a constrained processor preserves the model's scores for valid options.
let generatedOptions;
mock.pipeline=async()=>{const g=async(_messages,opts)=>{
 if(opts.logits_processor){generatedOptions=opts;let logits={dims:[1,8],data:new Float32Array([9,2,5,3,8,8,7,6])};opts.logits_processor.items[0]._call([],logits);assert.equal(logits.data[0],-Infinity);assert.equal(logits.data[2],5);assert.equal(logits.data[4],-Infinity);return [{generated_text:'2'}]}
 return [{generated_text:'OK'}]
};g.tokenizer={encode:v=>[Number(v.trim())]};g.dispose=async()=>{};return g};
await context.self.onmessage({data:{type:'load',id:'tiny',device:'wasm'}});
await context.self.onmessage({data:{type:'generate',messages:[{role:'user',content:'pick'}],maxTokens:1,choices:['1','2','3']}});
assert.equal(generatedOptions.max_new_tokens,1);assert.ok(messages.some(m=>m.type==='result'&&m.text==='2'));
console.log('PASS: model scores preserved for constrained one-token game choices');

// When coding, stop after a complete HTML document. A normal chat response
// can mention the same tag without being cut short. User cancellation discards
// partial text even if the underlying runtime returns a partial completion.
let stopped=0;
mock.InterruptableStoppingCriteria=class{interrupt(){stopped++}};
mock.TextStreamer=class{constructor(_tok,opts){this.write=opts.callback_function}};
let release;
mock.pipeline=async()=>{
 const generator=async(msg,opts)=>{
  if(opts.logits_processor)return [{generated_text:'1'}];
  if(msg[0].content==='hold')await new Promise(resolve=>{release=resolve});
  opts.streamer.write('<html><script>1</script></ht');opts.streamer.write('ml>');
  return [{generated_text:[{role:'assistant',content:'<html><script>1</script></html>'}]}];
 };
 generator.tokenizer={encode:v=>[Number(v.trim())]};return generator
};
await context.self.onmessage({data:{type:'load',id:'tiny',device:'wasm'}});
const request=(code,content='build')=>context.self.onmessage({data:{type:'generate',messages:[{role:'user',content}],maxTokens:200,code}});
await request(true);
assert.equal(messages.at(-1).text,'<html><script>1</script></html>');
assert.equal(stopped,1);
await request(false);
assert.equal(stopped,1);
const active=request(false,'hold');
await context.self.onmessage({data:{type:'cancel'}});release();await active;
assert.equal(messages.at(-1).type,'cancelled');
console.log('PASS: compact model streamed code auto-stop, regular chat and cancellation');
await import('./test-gguf.mjs');
