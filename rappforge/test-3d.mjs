import assert from 'node:assert/strict';
import {makeMeshes} from './mesh-kit.mjs';
import {scene3D} from './world3d.mjs';
import {quick3D} from './quick-3d.mjs';
import {artSource} from './art-code.mjs?v=18';
import {request3D,check3DSource,ideas3D} from './three-code.mjs';
import {visualFiles} from './art-host.mjs?v=19';
import {run} from './sunflight.mjs';
import {bundleFiles} from './project-files.mjs?v=17';
const meshes=makeMeshes();
for(const name of ['jet','ring','rover','tower','rock','gem','pine']){
 const data=meshes[name];assert.ok(data.length>0&&data.length%30===0);
 assert.ok(data.every(Number.isFinite));
 for(let j=0;j<data.length;j+=10){
  assert.ok(Math.abs(Math.hypot(...data.subarray(j+3,j+6))-1)<.01);
 }
}
assert.equal(run.plan.task,ideas3D[0]);
const visual=visualFiles(run.plan);
assert.equal(visual['src/game.js'],undefined);
assert.equal(visual['src/scene.js'],undefined);
for(let i=0;i<2;i++){
 const req=request3D(run.plan,i,visual);
 const src=run.files[req.file];
 assert.ok(!req.messages.some(m=>m.content.includes(src)));
 assert.equal(check3DSource(i,artSource(i,src,run.plan),run.plan),src);
 visual[req.file]=src;
}
const program=bundleFiles(visual);
assert.ok(!/<script src=|https?:\/\//.test(program));
assert.ok(program.includes('function makeMeshes')&&program.includes('function createWorld'));
assert.throws(()=>scene3D(()=>{}, {},0),/empty/);
assert.throws(()=>scene3D(a=>a.jet(NaN,2,0), {},0),/finite/);
assert.throws(()=>check3DSource(1,'function draw(){}',run.plan),/3D object/);
for(const name of ['lagoon','sunset','aurora','nightroad','road']){
 const {plan,files}=quick3D('Make a 3D '+name+' game');
 assert.equal(plan.style,'3d');
 // Test only the studio-owned instant starter. External code runs in the separate browser sandbox.
 const hooks=Function(files['src/game.js']+'\n'+files['src/scene.js']+'\nreturn {update,draw,startGame}')();
 for(const pass of [true,false]){
  const state=hooks.startGame();
  assert.equal(scene3D(hooks.draw,state,0).theme,name);
  for(let i=0;i<4000&&state.status==='play';i++){
   const o=state.course[0];
   const target=state.drive===pass?(o.x<0?4:-4):o.x;
   hooks.update(state,{left:state.x>target+.1,right:state.x<target-.1,up:state.y<o.y-.1,down:state.y>o.y+.1,space:false});
  }
  assert.equal(state.status,pass?'won':'lost',name);
 }
}
console.log('PASS 3D scene, original assets, Qwen sample, portable export, five instant 3D win/loss cases');
