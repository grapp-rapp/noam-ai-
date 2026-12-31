import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
let messages=[],calls=0,allow;
const wait=new Promise(r=>allow=r);
const mock={env:{backends:{onnx:{wasm:{}}}},pipeline:async(kind,id,opts)=>{opts.progress_callback({status:'progress',progress:100,file:'model.onnx'});opts.progress_callback({status:'done',file:'model.onnx'});const generator=async()=>{calls++;if(calls===1)await wait;return [{generated_text:'OK'}]};generator.tokenizer={};generator.dispose=async()=>{};return generator},TextStreamer:class{}};
const context=vm.createContext({self:{postMessage:m=>messages.push(m)},navigator:{},mock,Date,Math,Error,console});
let src=readFileSync('model-worker.js','utf8').replace(/await import\('[^']+'\)/,'mock');
vm.runInContext(src,context);
let running=context.self.onmessage({data:{type:'load',id:'tiny',device:'wasm'}});
await new Promise(r=>setTimeout(r,0));assert.equal(calls,1);assert.ok(messages.some(m=>m.stage==='warmup'));assert.ok(!messages.some(m=>m.type==='ready'));assert.ok(!messages.some(m=>/100%/.test(m.message||'')));
allow();await running;assert.ok(messages.some(m=>m.type==='ready'&&m.device==='wasm'));await context.self.onmessage({data:{type:'generate',messages:[{role:'user',content:'hello'}]}});assert.ok(messages.some(m=>m.type==='result'&&m.text==='OK'));
console.log('PASS: file download is not ready; warmup required before model activation; generation result');
// Verify a constrained processor preserves the model's scores for valid options.
let generatedOptions;
mock.LogitsProcessor=class{};
mock.LogitsProcessorList=class{constructor(){this.items=[]}push(x){this.items.push(x)}};
mock.pipeline=async()=>{const g=async(_messages,opts)=>{
 if(opts.logits_processor){generatedOptions=opts;let logits={dims:[1,8],data:new Float32Array([9,2,5,3,8,8,7,6])};opts.logits_processor.items[0]._call([],logits);assert.equal(logits.data[0],-Infinity);assert.equal(logits.data[2],5);assert.equal(logits.data[4],-Infinity);return [{generated_text:'2'}]}
 return [{generated_text:'OK'}]
};g.tokenizer={encode:v=>[Number(v.trim())]};g.dispose=async()=>{};return g};
await context.self.onmessage({data:{type:'load',id:'tiny',device:'wasm'}});
await context.self.onmessage({data:{type:'generate',messages:[{role:'user',content:'pick'}],maxTokens:1,choices:['1','2','3']}});
assert.equal(generatedOptions.max_new_tokens,1);assert.ok(messages.some(m=>m.type==='result'&&m.text==='2'));
console.log('PASS: model scores preserved for constrained one-token game choices');
