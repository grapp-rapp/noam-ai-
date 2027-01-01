import {scenery} from './scenery.mjs?v=17';
// Build a portable canvas host. Gameplay lives exclusively in the generated
// source files, which are loaded by the exported page or sandboxed preview.
const escapeHTML = text => String(text).replace(/[<>&"']/g, c => ({
 '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&#39;'
})[c]);

export function shellFiles(plan) {
 const title=escapeHTML(plan.title || 'Untitled game'), guide=escapeHTML(plan.guide || '');
 const hooks={start:[],input:[],step:[],end:[],draw:[]};
 const task=plan.task||'';
 hooks.style=['city','forest','retro'].includes(plan.style)?plan.style:/city|cyber|neon|street/i.test(task)?'city':/forest|mountain|lake|trees|wood|stars/i.test(task)?'forest':'retro';
 if(plan.motion)hooks.visual={vertical:plan.motion.vertical,subject:plan.motion.subject,avoid:plan.motion.avoid,basket:plan.motion.vertical&&/basket/i.test(task)};
 const tags=plan.steps.map(({key,name,file})=>{
  if (!Object.hasOwn(hooks,key) || !/^[A-Za-z_]\w*$/.test(name) ||
      !/^(?:[\w-]+\/)*[\w-]+\.js$/.test(file)) throw Error('Invalid game source path or function name.');
  hooks[key].push(name);
  return '<script src="'+file+'"></script>';
 }).join('\n');
 if(hooks.start.length!==1)throw Error('A game needs one start function.');
 return {
 'index.html':`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title>
<link rel="stylesheet" href="style.css">
</head>
<body>
<main>
 <header>
  <div class="readout"><small>Score</small> <strong id="score">000000</strong></div>
  <div class="name" dir="auto">${title}</div>
  <div class="readout"><small id="healthLabel">Lives</small> <strong id="health">—</strong></div>
  <button id="pause" hidden aria-label="Pause"></button>
 </header>
 <section id="screen">
  <canvas width="600" height="400" tabindex="0" id="game" aria-label="${title}"></canvas>
  <div id="cover">
   <div class="ribbon">RAPPFORGE &nbsp; / &nbsp; BY NOAM RAPP</div>
   <h1 id="headline" dir="auto">${title}</h1>
   <p id="guide" dir="auto">${guide}</p>
   <button id="go">Launch</button>
  </div>
 </section>
 <footer><span id="hint" dir="auto">${guide}</span><span>P &nbsp; Pause</span></footer>
 <nav aria-label="Touch controls">
  <button data-code="ArrowLeft" aria-label="Left">←</button>
  <button data-code="ArrowRight" aria-label="Right">→</button>
  <button data-code="ArrowUp" aria-label="Up">↑</button>
  <button data-code="ArrowDown" aria-label="Down">↓</button>
  <button data-code="Space">Space</button>
 </nav>
</main>
${tags}
<script src="runtime.js"></script>
</body></html>`,
 'style.css':styles,
 'runtime.js':'('+runtime.toString()+')('+JSON.stringify(hooks,null,2)+','+scenery.toString()+');\n'
 };
}

const styles=`
:root{color-scheme:dark;--mint:#77ffdf;--bar:clamp(40px,7dvh,60px);--touch:0px;--foot:36px}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;display:grid;place-items:center;width:100%;min-height:100dvh;color:#f2fbff;background:radial-gradient(ellipse at 60% 50%,#152044,#05061a 76%);font:500 15px/1.35 system-ui,sans-serif}
main{width:min(100vw,calc((100dvh - var(--bar) - var(--touch) - var(--foot)) * 1.5),1440px);container-type:inline-size}
header,footer,nav,.readout,.ribbon{display:flex;align-items:center;justify-content:space-between}
header{height:var(--bar);gap:2.2cqw;padding:0 2cqw}
.readout{gap:1.3cqw;color:var(--mint)}
small,.ribbon,footer,.name{font-size:clamp(10px,1.55cqw,15px);font-weight:750;text-transform:uppercase;letter-spacing:.13em}
small,.name{color:#9badcb}
.name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
strong{font:bold clamp(14px,2.7cqw,27px) monospace;font-variant-numeric:tabular-nums}
#health{color:#ffbe9c}
#screen{position:relative;isolation:isolate;border-radius:2cqw;overflow:hidden;aspect-ratio:3/2;box-shadow:0 20px 90px #09091c88}
#screen:after{content:'';position:absolute;inset:0;border:1px solid #d8fdff3b;border-radius:inherit;pointer-events:none;background:repeating-linear-gradient(#18064600 0 3px,#18064619 3px 4px)}
canvas{display:block;width:100%;height:100%;outline:none}
#cover{position:absolute;z-index:1;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:radial-gradient(ellipse,#091029d9 0%,#08091b33 80%);padding:4cqw;gap:2.9cqw}
.ribbon{font-size:clamp(8px,1.6cqw,19px);letter-spacing:.28em;gap:2cqw;color:var(--mint)}
.ribbon:before,.ribbon:after{content:'';width:5cqw;height:1px;background:currentColor;box-shadow:0 0 12px currentColor}
h1{margin:0;max-width:94%;font:italic 1000 8.5cqw/.96 "Arial Black",system-ui,sans-serif;text-transform:uppercase;letter-spacing:-.055em;overflow-wrap:anywhere;text-wrap:balance;background:linear-gradient(#fff 25%,#cfdfff 54%,#b5e3ff 55%,#f6fffa);background-clip:text;color:transparent;filter:drop-shadow(0 .45cqw 0 #564190) drop-shadow(0 0 2cqw #5d50ef8c)}
p{font:550 clamp(10px,2.5cqw,25px)/1.38 system-ui,sans-serif;margin:.5cqw 0;max-width:78%;overflow-wrap:anywhere;text-wrap:balance;text-shadow:0 2px 8px #070620}
button{cursor:pointer;color:white;background:#a1cbfa22;border:1px solid #d3fff93b;border-radius:1.3cqw;touch-action:none;user-select:none;font:700 15px system-ui}
button:focus-visible{outline:2px solid #fff;outline-offset:3px}
#go{color:#081d31;border-radius:6cqw;padding:1.95cqw 8cqw;background:var(--mint);font-size:clamp(13px,2.6cqw,28px);font-weight:800;box-shadow:0 0 3cqw #44f9ff3b}
#go:hover,button:active{filter:brightness(1.16)}
#pause{width:clamp(29px,4.3cqw,43px);height:clamp(29px,4.3cqw,43px)}
footer{height:var(--foot);color:#a5b3d2;font-weight:500;text-transform:none;letter-spacing:0;padding:0 2cqw;gap:3cqw}
footer span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
footer span:last-child{flex-shrink:0}
#pause:before{content:"";display:inline-block;box-sizing:border-box;width:10px;height:12px;border-inline:3px solid currentColor}
nav{display:none;height:var(--touch);gap:1.6cqw;justify-content:center;padding:4px}
nav button{flex:1;height:100%;max-width:82px;font-size:21px}
nav button:last-child{color:var(--mint);font-size:14px}
@media(pointer:coarse),(max-width:540px){:root{--touch:clamp(45px,10dvh,65px);--foot:0px}nav{display:flex}footer{display:none}}
@media(max-width:540px){.name{display:none}header{gap:3cqw}}
@media(max-height:350px){:root{--bar:32px;--foot:0px}footer{display:none}}
`;

// This function is serialized as the standalone runtime file.
function runtime(hooks,scenery) {
 'use strict';
 const $=id=>document.getElementById(id),canvas=$('game'),screen=canvas.getContext('2d',{alpha:false});
 const W=600,H=400,title=document.title,guide=$('guide').textContent;
 const keys=Object.create(null),held=new Map();
 const canvasLayer=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}).getContext('2d');
 const art=canvasLayer(),trails=canvasLayer(),back=canvasLayer();
 const PI=Math.PI,tau=2*PI;
 const clamp=(v,a,b)=>Math.min(b,Math.max(v,a));
 if(typeof window.clamp!=='function')window.clamp=clamp;
 let s,mode='menu',previous=0,elapsed=0,anim=0;
 const headerSize=title.length>30?'5.2cqw':title.length>19?'6.5cqw':'8.5cqw';
 // Decorative artwork uses a separate random stream and never touches game state.
 let seed=509;
 for(const c of title)seed=(seed*31+c.charCodeAt(0))>>>0;
 const alternate=(seed>>>2)&1;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const stars=Array.from({length:128},()=>[random()*W,random()*286,random()*2,random()*tau]);
 const colors=alternate?['#080a28','#142562','#6360b8','#5ccfdd','#efa084']:['#0d0829','#351b69','#7c3792','#f6679e','#ffc991'];
 const grad=back.createLinearGradient(0,0,0,308);
 colors.forEach((color,i)=>grad.addColorStop(i/4,color));
 back.fillStyle=grad;back.fillRect(0,0,W,H);
 const disk=alternate?440:158,cy=186;
 const haze=back.createRadialGradient(disk,cy,30,disk,cy,207);
 haze.addColorStop(0,'#ffe6b8dd');haze.addColorStop(1,'#ff84c300');
 back.fillStyle=haze;back.fillRect(0,0,W,H);
 back.save();back.beginPath();back.arc(disk,cy,72,0,tau);back.clip();
 const sun=back.createLinearGradient(0,cy-72,0,cy+66);
 sun.addColorStop(0,alternate?'#a4fcff':'#ffef9c');sun.addColorStop(1,'#ff6c96');
 back.fillStyle=sun;back.fillRect(disk-72,cy-72,144,62);
 for(let j=0;j<8;j++)back.fillRect(disk-72,cy-10+j*10,144,9-j*.8);
 back.restore();
 for(let j=0;j<4;j++){
  const y=221+19*j;
  back.beginPath();back.moveTo(0,400);
  for(let x=0;x<=610;x+=5){
   const side=Math.abs(x-300)/300;
   back.lineTo(x,y-60*side+18*Math.sin(x*.034+j*2)+8*Math.cos(x*.083-j*2)+random()*8);
  }
  back.lineTo(610,400);back.closePath();
  back.fillStyle=['#6b51858f','#39255fa1','#171c4ecc','#0d1133'][j];back.fill();
  back.strokeStyle='#a89aff55';back.stroke();
 }
 const floor=back.createLinearGradient(0,290,0,H);
 floor.addColorStop(0,'#22215b');floor.addColorStop(1,'#040a22');back.fillStyle=floor;back.fillRect(0,290,W,110);
 back.strokeStyle=alternate?'#6df4ff33':'#d39aff40';back.beginPath();
 for(let x=-900;x<1510;x+=75){back.moveTo(300+(x-300)*.1,290);back.lineTo(x,400)}
 back.stroke();
 const vignette=back.createRadialGradient(300,180,25,300,180,375);
 vignette.addColorStop(0,'#08092135');vignette.addColorStop(1,'#0203149f');
 back.fillStyle=vignette;back.fillRect(0,0,W,H);
 const effects=scenery(hooks.style,hooks.visual,random);
 function background(){
  if(effects.landscape(screen,anim))return;
  screen.drawImage(back.canvas,0,0);
  for(const [x,y,r,p] of stars){
   const intensity=.45+.4*Math.sin(anim*(1+r)+p);
   screen.globalAlpha=intensity;screen.fillStyle='#fff9da';
   screen.fillRect((x+anim*(r+1)*2)%600,y,r,r);
  }
  screen.globalAlpha=1;screen.strokeStyle=alternate?'#76fbff20':'#c694ff30';
  screen.beginPath();
  for(let i=0;i<11;i++){const y=290+115*((i+anim*.75%1)/11)**2;screen.moveTo(0,y);screen.lineTo(W,y)}
  screen.stroke();
 }
 function fail(err){
  change('error');$('guide').textContent=String(err.message||err).slice(0,140);
  console.error(err.message||err);
 }
 function call(name,...args){
  const fn=window[name];
  if(typeof fn!=='function')throw Error('Missing function '+name+' in src/'+name+'.js');
  return fn(...args);
 }
 function paint(){
  background();
  if(!s||mode==='error')return;
  art.clearRect(0,0,W,H);
  for(const name of hooks.draw){
   art.save();art.beginPath();art.fillStyle='#fff';art.strokeStyle='#fff';
   try{call(name,art,s)}finally{art.restore()}
  }
  trails.globalCompositeOperation='destination-out';trails.fillStyle='rgba(0,0,0,.22)';trails.fillRect(0,0,W,H);
  trails.globalCompositeOperation='source-over';trails.drawImage(art.canvas,0,0);
  screen.globalAlpha=.45;screen.drawImage(trails.canvas,0,0);screen.globalAlpha=1;
  screen.save();screen.globalCompositeOperation='lighter';
  screen.globalAlpha=.24;screen.drawImage(art.canvas,-3,-3,W+6,H+6);screen.restore();
  screen.drawImage(art.canvas,0,0);effects.accents(screen,s,anim);
  $('score').textContent=String(s.score??0).slice(0,9).padStart(6,'0');
  $('healthLabel').textContent=s.lives!=null?'Lives':'HP';
  $('health').textContent=String(s.lives??s.hp??s.health??'—').slice(0,6);
 }
 function change(next){
  mode=next;elapsed=0;held.clear();
  for(const k of Object.keys(keys))keys[k]=false;
  canvas.dataset.mode=mode;
  $('cover').hidden=mode==='play';$('pause').hidden=mode!=='play';
  $('headline').style.fontSize=mode==='menu'?headerSize:'8.5cqw';
  $('headline').textContent=({menu:title,won:'Victory',lost:'Game over',pause:'Paused',error:'Check code'})[mode]||'';
  $('guide').textContent=['won','lost'].includes(mode)?'Score  '+(s?.score??0):guide;
  $('go').textContent=mode==='menu'?'Launch':mode==='pause'?'Resume':'Restart';
 }
 function begin(){
  try{
   if(mode!=='pause'){
    effects.reset();s=call(hooks.start[0]);trails.clearRect(0,0,W,H);
    if(s===null||typeof s!=='object')throw Error('startGame() must return a state object.');
   }
   change('play');canvas.focus({preventScroll:true});previous=performance.now();paint();
  }catch(e){fail(e)}
 }
 function tick(){
  if(mode!=='play')return;
  for(const f of hooks.input)call(f,s,keys);
  for(const f of hooks.step)call(f,s);
  for(const f of hooks.end){
   const result=call(f,s);
   if(result==='won'||result==='lost'){change(result);break}
  }
 }
 function frame(now){
  const delta=clamp((now-previous)/1000,0,.09);
  if(mode==='play'){
   previous=now;elapsed+=delta;anim+=delta;
   try{while(elapsed>=1/60&&mode==='play'){elapsed-=1/60;tick()}paint()}catch(e){fail(e)}
  }else if(mode==='menu'&&delta>=.04){previous=now;anim+=delta;background()}
  requestAnimationFrame(frame);
 }
 $('go').onclick=begin;
 $('pause').onclick=()=>{if(mode==='play')change('pause')};
 function keyboard(e,down){
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter'].includes(e.code))e.preventDefault();
  if(down&&!e.repeat){
   if(e.code==='KeyP'||e.code==='Escape'){if(mode==='play')change('pause');else if(mode==='pause')begin();return}
   if(mode!=='play'&&(e.code==='Enter'||e.code==='Space')){begin();return}
  }
  if(mode==='play'){keys[e.code]=down;keys[e.key]=down}
 }
 addEventListener('keydown',e=>keyboard(e,true));addEventListener('keyup',e=>keyboard(e,false));
 addEventListener('blur',()=>{if(mode==='play')change('pause')});
 for(const b of document.querySelectorAll('[data-code]')){
  const code=b.dataset.code;
  b.onpointerdown=e=>{
   e.preventDefault();if(mode!=='play')return;
   b.setPointerCapture(e.pointerId);held.set(e.pointerId,code);keys[code]=true;
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
   held.delete(e.pointerId);keys[code]=[...held.values()].includes(code)
  };
 }
 if(window.__RAPPFORGE_TEST__)window.__RF_SCRATCH_TEST__={state:()=>s,mode:()=>mode,tick,keys,paint};
 change('menu');background();requestAnimationFrame(frame);
}
