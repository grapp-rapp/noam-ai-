import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {fastPlanPrompt,fastPlanResult,buildInstantPlan,availableRefinement} from './fast-plan.mjs';
const instant=buildInstantPlan('Create a forest platform game with 3 levels called Wild Path');
assert.equal(instant.spec.genre,'platform');assert.equal(instant.spec.title,'Wild Path');
const model=fastPlanResult('{"title":"wrong","theme":"desert","difficulty":"hard","seed":123}', 'Create a forest platform game with 3 levels called Wild Path',instant.spec);
assert.equal(model.spec.title,'Wild Path');assert.equal(model.spec.theme,'forest');assert.equal(model.spec.levels,3);assert.equal(model.spec.seed,123);assert.equal(model.source,'assisted');
assert.equal(fastPlanResult('bad text','create a racer',instant.spec).source,'instant');
assert.ok(fastPlanPrompt('a'.repeat(10000),instant.spec)[1].content.length<750);
assert.ok(availableRefinement({projectId:'a',baseHtml:'v1',spec:model.spec},{id:'a',html:'v1'}));
assert.ok(!availableRefinement({projectId:'a',baseHtml:'v1',spec:model.spec},{id:'a',html:'v2'}));
assert.equal(buildInstantPlan('Create a football game with three matches called Floodlight League').spec.genre,'sports');
console.log('PASS: immediate game plan, bounded refinement, explicit user constraints, stale-edit protection, football genre');
// Exercise the actual embedded runtime with deterministic input and graphics API.
const code=readFileSync('starter-runtime.js','utf8');
for(const genre of ['platform','arena','space','racing','dungeon','sports']){
 const grad={addColorStop(){}},canvasCtx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad},{get(t,p){return t[p]??(()=>{})}});
 let elements=new Map();
 const document={getElementById(id){if(!elements.has(id))elements.set(id,{getContext:()=>canvasCtx,focus(){},hidden:false,textContent:''});return elements.get(id)},querySelectorAll(){return[]}};
 let context=vm.createContext({document,console,performance:{now:()=>0},addEventListener(){},requestAnimationFrame(){},__RAPPFORGE_TEST__:true});
 vm.runInContext(code,context);
 vm.runInContext('RFGame('+JSON.stringify({genre,title:genre,theme:'neon',difficulty:'normal',levels:3,seed:42})+')',context);
 const api=context.__RF_TEST_API__;api.start();assert.equal(api.info().state,'play');
 for(let i=0;i<15;i++){api.step(.016,['d','space']);api.render()}
 assert.equal(api.info().level,1);assert.ok(api.info().time>0);assert.ok(elements.get('hud').textContent.includes('Stage 1/3'));
 api.advance();assert.equal(api.info().state,'next');api.start();assert.equal(api.info().level,2);api.render();
 console.log('PASS: '+genre+' runtime, render, input, stage transition');
}

const {fastChoicePrompt,fastChoiceResult}=await import('./fast-plan.mjs');
assert.equal(fastChoiceResult('2','Create a forest platform game with 3 levels called Wild Path',instant.spec).spec.theme,'forest');
assert.notEqual(fastChoiceResult('2','Create a forest platform game with 3 levels called Wild Path',instant.spec).spec.seed,instant.spec.seed);
assert.equal(fastChoiceResult('1','Create a forest platform game',instant.spec).source,'confirmed');
assert.equal(fastChoiceResult('6','make a sport game',null).spec.genre,'sports');
assert.ok(fastChoicePrompt('x'.repeat(5000),instant.spec)[1].content.length<400);
console.log('PASS: 4-token neural selection of validated alternatives');
