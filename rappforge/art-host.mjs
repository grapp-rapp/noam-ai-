import {scene3D,createWorld} from './world3d.mjs?v=19';
import {makeMeshes} from './mesh-kit.mjs?v=19';
import {createPaint} from './painting.mjs?v=18';
import {shellFiles} from './canvas-shell.mjs?v=17';
import {artFiles} from './art-code.mjs?v=18';
// All renderer code is included in the exported folder. No CDN needed.
export function visualFiles(plan){
 const files=shellFiles({title:plan.title,guide:'Arrow keys or WASD to move. Space for action.',steps:[
  {name:'startGame',file:artFiles[0],key:'start'},
  {name:'draw',file:artFiles[1],key:'draw'}
 ]});
 files['index.html']=files['index.html'].replace('width="600" height="400"','width="960" height="540"').replace('<script src="src/game.js">','<script src="painting.js"></script>\n<script src="src/game.js">');
 files['style.css']+='\nmain{width:min(100vw,calc((100dvh - var(--bar) - var(--touch) - var(--foot)) * 16 / 9),1920px)}#screen{aspect-ratio:16/9}#screen:after{pointer-events:none;background:radial-gradient(ellipse at center,transparent 48%,#02041844 100%)}#cover{background:radial-gradient(ellipse,#04081cde,#01071a50 86%);gap:1.8cqw}#headline{font-size:7cqw}#guide{font-size:clamp(11px,2.05cqw,19px);max-width:90%}.ribbon{font-size:clamp(8px,1.25cqw,15px)}#go{padding:1.5cqw 6.2cqw}canvas{touch-action:none}\n';
 files['brief.txt']=plan.task;
 if(plan.style==='3d'){
  files['mesh-kit.js']=makeMeshes.toString()+'\n';
  files['world.js']=scene3D.toString()+'\n'+createWorld.toString()+'\n';
  files['index.html']=files['index.html'].replace('<script src="painting.js">','<script src="mesh-kit.js"></script>\n<script src="world.js">').replace('RAPPFORGE &nbsp; / &nbsp; BY NOAM RAPP','RAPPFORGE &nbsp; / &nbsp; 3D').replace('P &nbsp; Pause','<b id="renderer"></b> &nbsp; P &nbsp; Pause');
  files['style.css']+='\nbody{background:#070d17}#cover{background:linear-gradient(90deg,#060d1cef 0%,#081224a3 33%,#0a16422b 67%,transparent);align-items:flex-start;text-align:left;padding:6cqw}#headline{font-size:8cqw;max-width:75%;color:white}#guide{max-width:42%;font-size:clamp(11px,1.9cqw,22px)}.ribbon{color:#69ffdf}#go{background:#71fbd9;color:#051b21;box-shadow:0 0 15px #2afabb36}#renderer{font-size:.9em;color:#82e9db}#screen{background:#172552} #screen:after{background:radial-gradient(ellipse at center,transparent 55%,#07041245 100%)}\n';
 }else files['painting.js']=createPaint.toString()+'\n';
 files['runtime.js']='('+visualRuntime.toString()+')();\n';
 return files;
}
function visualRuntime(){
 'use strict';
 const $=id=>document.getElementById(id),canvas=$('game');
 const spatial=typeof scene3D==='function',ctx=spatial?null:canvas.getContext('2d',{alpha:false});
 const art=spatial?createWorld(canvas):createPaint(ctx),keys={left:false,right:false,up:false,down:false,space:false,tap:false};
 const codes={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',Space:'space'};
 const held=new Map(),states={won:'Victory',lost:'Game over',pause:'Paused',error:'Code error'};
 let state,mode='',last=0,acc=0,t=0,help=$('guide').textContent;
 function change(next){
  mode=next;acc=0;held.clear();for(const key in keys)keys[key]=false;
  canvas.dataset.mode=mode;
  $('cover').hidden=mode==='play';$('pause').hidden=mode!=='play';
  $('headline').textContent=states[mode]||document.title;
  $('guide').textContent=['won','lost'].includes(mode)?'Score  '+(state?.score??0):help;
  $('go').textContent=mode==='menu'?'Launch':mode==='pause'?'Resume':'Restart';
 }
 function fail(error){change('error');$('guide').textContent=String(error.message||error).slice(0,150);console.error(error)}
 function paint(){
  if(spatial){
   art(scene3D(draw,state,t),state,mode!=='play');
   $('renderer').textContent=canvas.dataset.renderer==='webgl'?'WebGL':'CPU 3D';
  }else{
   ctx.save();ctx.beginPath();
   try{draw(ctx,state,art,t)}finally{ctx.restore()}
  }
  $('score').textContent=String(state.score??0).slice(0,9).padStart(6,'0');
  $('health').textContent=String(state.lives??'—').slice(0,6);
 }
 function reset(){
  state=startGame();t=0;
  if(!state||typeof state!=='object')throw Error('startGame must return a state object.');
  if(typeof state.title==='string'&&state.title.trim())document.title=state.title.trim().slice(0,60);
  if(typeof state.guide==='string'&&state.guide.trim())help=state.guide.trim().slice(0,160);
  document.querySelector('.name').textContent=document.title;
  $('hint').textContent=help;
 }
 function begin(){
  try{
   if(mode!=='pause'&&mode!=='menu')reset();
   change('play');canvas.focus({preventScroll:true});last=performance.now();paint()
  }catch(error){fail(error)}
 }
 function tick(){
  update(state,keys);keys.tap=false;
  if(state.status==='won'||state.status==='lost')change(state.status);
 }
 function frame(now){
  const dt=Math.min(Math.max((now-last)/1000,0),.09);
  try{
   if(mode==='play'){
    last=now;acc+=dt;t+=dt;
    while(acc>=1/60&&mode==='play'){acc-=1/60;tick()}
    paint()
   }else if(mode==='menu'&&dt>=.05){last=now;t+=dt;paint()}
  }catch(error){fail(error)}
  requestAnimationFrame(frame);
 }
 function key(id,kind,on){
  if(mode!=='play'||!kind)return;
  if(on){if(kind==='space'&&!keys.space)keys.tap=true;held.set(id,kind)}
  else held.delete(id);
  keys[kind]=[...held.values()].includes(kind)
 }
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(codes[e.code]||e.code==='Enter'||e.code==='KeyP')e.preventDefault();
  if(e.repeat)return;
  if(['KeyP','Escape'].includes(e.code)){if(mode==='play')change('pause');else if(mode==='pause')begin();return}
  if(mode!=='play'&&['Enter','Space'].includes(e.code)){begin();return}
  key(e.code,codes[e.code],true)
 });
 addEventListener('keyup',e=>key(e.code,codes[e.code],false));
 addEventListener('blur',()=>{if(mode==='play')change('pause')});
 for(const b of document.querySelectorAll('[data-code]')){
  const kind=codes[b.dataset.code];
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);key(e.pointerId,kind,true)};
  b.onpointerup=b.onlostpointercapture=b.onpointercancel=e=>key(e.pointerId,kind,false);
 }
 $('go').onclick=begin;$('pause').onclick=()=>change('pause');
 if(window.__RAPPFORGE_TEST__)window.__RF_SCRATCH_TEST__={state:()=>state,mode:()=>mode,tick,keys,paint};
 try{reset();change('menu');paint()}catch(error){fail(error)}
 requestAnimationFrame(frame)
}
