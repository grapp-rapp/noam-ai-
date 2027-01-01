// Sky game component library. startMission() contains the game's program.
(()=>{
'use strict';
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:false});
const go=document.getElementById('go'),pause=document.getElementById('pause');
const keys=new Set(),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const theme=document.body.dataset.theme;
const rand=(a,b)=>a+Math.random()*(b-a);
let state,mode='menu',last=0,age=0,pointer=null,systems,record=0,sector=1;
function reset(){
 state={theme,time:0,progress:0,player:{x:170,y:270,vx:0,vy:0,inv:0},entities:[],particles:[],score:0,hp:5,gems:0,kills:0,delay:0,power:0,drag:0,combo:0,notice:'',flash:0,noteTime:0};
 sector=1;keys.clear();pointer=null;
 startMission();
}
const note=(text)=>{state.notice=text;state.noteTime=1.25};
function spark(pos,color,n){
 for(let i=0;i<n&&state.particles.length<195;i++){
  const a=rand(0,6.284),v=rand(45,200);
  state.particles.push({x:pos.x,y:pos.y,vx:v*Math.cos(a)-55,vy:v*Math.sin(a),life:1,color});
 }
}
function entity(kind,y,offset=0,vy=0){
 const vyMax=kind==='mine'?0.6:0;
 state.entities.push({kind,x:995+offset,y:clamp(y,82,490),r:kind==='mine'?21:15,vx:-(215+sector*30)*rand(1-vyMax*.22,1),vy});
}
const axis=(a,b)=>+(keys.has(a)||keys.has(b));
function move(response,speed){
 return dt=>{
  const p=state.player;
  let x=axis('ArrowRight','KeyD')-axis('ArrowLeft','KeyA'),y=axis('ArrowDown','KeyS')-axis('ArrowUp','KeyW');
  if(pointer){x=(pointer.x-p.x)/30;y=(pointer.y-p.y)/30}
  const rate=speed*(state.drag>0?.58:1)/Math.max(1,Math.hypot(x,y)),pull=1-Math.exp(-dt*response);
  p.vx+=(x*rate-p.vx)*pull;p.vy+=(y*rate-p.vy)*pull;
  p.x=clamp(p.x+p.vx*dt,48,894);p.y=clamp(p.y+p.vy*dt,71,500);
 };
}
const smooth=move(16,400),direct=move(80,370),inertia=move(8,460);
function weapon(delay,angles){
 return ()=>{
  if(state.delay>0||!(keys.has('Space')||keys.has('KeyF')||pointer))return;
  const p=state.player;
  for(const a of angles)state.entities.push({kind:'bolt',x:p.x+32,y:p.y,vx:772,vy:a,r:5});
  state.delay=delay*(state.power>0?.48:1);
 };
}
const burst=weapon(.125,[0]),spread=weapon(.31,[-148,0,148]),pulse=weapon(.18,[-32,32]);
const every=(seconds,first,callback)=>{
 let remaining=first;
 return dt=>{if((remaining-=dt)<=0){callback();remaining=seconds/(.84+sector*.16)}};
};
const wave=n=>every(.72*n,.25,()=>{const y=rand(175,391);for(let i=0;i<3;i++)entity('mine',y+Math.sin(i*1.9)*90,i*90,rand(-42,42))});
const wall=n=>every(.45+n*.8,.3,()=>{
 const gap=Math.floor(rand(0,5));for(let i=0;i<6;i++)if(i!==gap&&i!==gap+1)entity('mine',100+i*74);
});
const storm=n=>every(n*.5,.1,()=>{entity('mine',rand(92,480),0,rand(-115,115));if(sector>1)entity('mine',rand(92,480),110,rand(-60,60))});
const trail=n=>every(n*.8,1,()=>{const y=rand(90,470);for(let i=0;i<4;i++)entity('gem',y,i*59)});
const arc=n=>every(n*.8,.75,()=>{const y=rand(180,460);for(let i=0;i<5;i++)entity('gem',y-77*Math.sin(i*Math.PI/4),i*62)});
const circle=n=>every(n*.8,.8,()=>{const y=rand(169,399);for(let i=0;i<6;i++)entity('gem',y+74*Math.sin(i*Math.PI/3),85+80*Math.cos(i*Math.PI/3))});
function gem(effect){return ()=>{state.gems++;state.score+=100;effect()}}
function kill(effect){return ()=>{state.kills++;state.score+=75;effect()}}
function hit(effect){return ()=>{state.hp--;state.combo=0;state.flash=.32;state.player.inv=1.6;effect()}}
function bonus(){state.score+=100;note('DOUBLE CRYSTAL')}
function shield(){state.player.inv=Math.max(1.9,state.player.inv);note('SHIELD')}
function boost(){state.power=2.8;note('RAPID FIRE')}
function combo(){state.combo=Math.min(8,state.combo+1);state.score+=state.combo*25;if(state.combo>2)note('COMBO ×'+state.combo)}
function charge(){state.power=Math.min(3,state.power+.65)}
function repair(){if(state.kills%6===0&&state.hp<5){state.hp++;note('HULL REPAIRED')}}
function damage(){state.score=Math.max(0,state.score-50);note('HULL HIT')}
function slow(){state.drag=1.1;note('ENGINES SLOWED')}
function shock(){state.power=0;state.delay=.9;note('GUNS JAMMED')}
const target=n=>({label:'Score',value:()=>state.score,total:n*500});
const collect=n=>({label:'Crystals',value:()=>state.gems,total:n*3});
const clear=n=>({label:'Mines',value:()=>state.kills,total:n*3});
function play(move,fire,hazards,pickups,gem,kill,hit,goal){
 systems={tick:[move,fire,hazards,pickups,every(11,9,()=>entity('heart',rand(112,430)))],gem,kill,hit,goal};
}
function startMission(){
 /* MISSION */
}
function setMode(next){
 if(next==='play'&&parent!==window)parent.postMessage({rfFlying:true},'*');mode=next;keys.clear();pointer=null;
 go.hidden=mode==='play';pause.hidden=mode!=='play';
 go.textContent=({menu:'Launch',won:'Fly again',lost:'Retry',pause:'Resume'})[mode]||'Launch';
 if(mode==='won'||mode==='lost')record=Math.max(record,state.score);
 canvas.dataset.mode=next;
}
function begin(){if(mode==='play')return;if(mode!=='pause')reset();setMode('play');canvas.focus({preventScroll:true})}
function toggle(){if(mode==='play')setMode('pause');else if(mode==='pause')begin()}
go.onclick=begin;pause.onclick=toggle;
const touching=(a,b)=>Math.abs(a.x-b.x)<a.r+b.r&&Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r;
function step(dt){
 if(mode!=='play')return;
 const s=state,p=s.player;
 s.time+=dt;
 for(const k of ['power','drag','delay','noteTime','flash'])s[k]=Math.max(0,s[k]-dt);
 p.inv=Math.max(0,p.inv-dt);
 for(const tick of systems.tick)tick(dt);
 const bolts=s.entities.filter(e=>e.kind==='bolt');
 for(const e of s.entities){
  e.x+=e.vx*dt;e.y+=e.vy*dt;
  if(e.kind==='mine'&&(e.y<78||e.y>497)){e.vy*=-1;e.y=clamp(e.y,78,497)}
  if(e.kind==='bolt')continue;
  if(e.kind==='mine'){
   const b=bolts.find(b=>!b.dead&&touching(e,b));
   if(b){e.dead=b.dead=true;spark(e,'#ff9585',20);systems.kill();continue}
  }
  if(touching(e,{x:p.x,y:p.y,r:19})){
   e.dead=true;
   if(e.kind==='mine'){if(!p.inv)systems.hit();spark(e,'#ff6d85',23)}
   else if(e.kind==='gem'){systems.gem();spark(e,'#fff280',9)}
   else{if(s.hp>=5)s.score+=150;else s.hp++;note('REPAIR CELL');spark(e,'#7afada',14)}
  }
 }
 s.entities=s.entities.filter(e=>!e.dead&&e.x> -45&&(e.kind!=='bolt'||(e.x<1010&&e.y>0&&e.y<550)));
 s.particles=s.particles.filter(q=>{q.x+=q.vx*dt;q.y+=q.vy*dt;return (q.life-=dt*1.76)>0});
 s.progress=clamp(systems.goal.value()/systems.goal.total,0,1);
 const current=Math.min(3,1+Math.floor(s.progress*3));
 if(current>sector){sector=current;note('SECTOR 0'+sector)}
 if(s.hp<=0)setMode('lost');else if(s.progress>=1)setMode('won');
}
function label(text,x,y,size,color='#fff',align='left',weight=700){
 ctx.fillStyle=color;ctx.font=weight+' '+size+'px "Segoe UI",Arial,sans-serif';ctx.textAlign=align;ctx.fillText(text,x,y);
}
function paint(){
 const s=state,g=systems.goal;
 ctx.save();
 if(s.flash>.18)ctx.translate(rand(-3,3),rand(-3,3));
 if(mode==='menu'){
  paintSky(ctx,{...s,time:age,player:{...s.player,x:650+Math.sin(age)*12,y:275+20*Math.cos(age*1.4)},entities:[
   {kind:'gem',x:770,y:247+5*Math.sin(age)},{kind:'gem',x:825,y:219+5*Math.sin(age+1)},{kind:'gem',x:880,y:247+5*Math.cos(age)},{kind:'mine',x:800,y:356+10*Math.sin(age)}
  ]});
 }else paintSky(ctx,s);
 ctx.restore();
 if(mode==='play'){
  const sky=ctx.createLinearGradient(0,0,0,92);sky.addColorStop(0,'#07132bdb');sky.addColorStop(1,'#07132b00');
  ctx.fillStyle=sky;ctx.fillRect(0,0,960,92);
  label('HULL',24,35,16);for(let i=0;i<5;i++){ctx.fillStyle=i<s.hp?'#73ffe3':'#ffffff45';ctx.fillRect(79+i*21,22,17,14)}
  label('SECTOR 0'+sector,214,35,16);
  label(g.label.toUpperCase()+'   '+g.value()+' / '+g.total,482,35,20,'white','center');
  label('SCORE  '+String(s.score).padStart(6,'0'),885,35,20,'#fff5b6','right');
  ctx.fillStyle='#ffffff42';ctx.fillRect(24,50,912,3);ctx.fillStyle='#6bf9df';ctx.fillRect(24,50,912*s.progress,3);
  if(s.noteTime>0){ctx.shadowColor='#10172e';ctx.shadowBlur=5;label(s.notice,480,92,18,'white','center',800);ctx.shadowBlur=0}
  if(s.time<5){ctx.fillStyle='#091c34cf';ctx.fillRect(234,496,492,34);label('WASD / arrows to fly     •     Hold Space or drag to shoot',480,519,16,'white','center')}
  if(s.flash>0){ctx.fillStyle='rgba(255,30,50,'+s.flash+')';ctx.fillRect(0,0,960,540)}
 }else{
  const shade=ctx.createLinearGradient(0,0,730,0);shade.addColorStop(0,'#08132df8');shade.addColorStop(.49,'#0e1737cb');shade.addColorStop(1,'#10163500');
  ctx.fillStyle=shade;ctx.fillRect(0,0,960,540);
  label('R A P P F O R G E    /    '+(theme==='dawn'?'0 1':'0 2'),65,108,16,'#85fce4');
  const heading=({menu:document.title,won:'Mission clear',lost:'Hull breached',pause:'Paused'})[mode];
  ctx.font='900 64px Arial';const size=Math.min(64,64*479/ctx.measureText(heading).width);
  label(heading,62,196,size,'white','left',900);
  const objective=g.label==='Score'?'Earn '+g.total+' points':g.label==='Crystals'?'Collect '+g.total+' crystals':'Destroy '+g.total+' mines';
  label(mode==='menu'||mode==='pause'?objective+' across three sectors.':'Score '+s.score+'    /    Best '+record+'    /    Sector '+sector,66,244,22,'#fff','left',600);
  label('Move with WASD or arrow keys. Hold Space to fire.',66,290,18,'#dbe3f8','left',500);
  label('Drag to fly and shoot on touch. Press P to pause.',66,317,18,'#dbe3f8','left',500);
  label('Avoid red mines. Green cells repair your ship.',66,472,17,'#cfdcf4','left',500);
 }
}
function frame(t){
 // Leave CPU time to the model during the animated title screen.
 if(mode==='menu'&&frame.prev==='menu'&&t-last<48){requestAnimationFrame(frame);return}
 const dt=clamp((t-last)/1000,0,.065);last=t;
 if(mode==='play'||mode==='menu'||mode!==frame.prev){
  age+=dt;
  const n=Math.max(1,Math.ceil(dt*100));
  for(let i=0;i<n;i++)step(dt/n);
  paint();frame.prev=mode;
 }
 requestAnimationFrame(frame);
}
function aim(e){const r=canvas.getBoundingClientRect();pointer={x:(e.clientX-r.left)*960/r.width,y:(e.clientY-r.top)*540/r.height}}
canvas.onpointerdown=e=>{if(mode!=='play'){begin();return}canvas.setPointerCapture(e.pointerId);aim(e)};
canvas.onpointermove=e=>{if(pointer)aim(e)};
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>pointer=null;
addEventListener('keydown',e=>{
 if(!/^(Arrow(Up|Down|Left|Right)|Space|Key[WASDFPR]|Enter|Escape)$/.test(e.code)||e.ctrlKey||e.metaKey||e.altKey)return;
 e.preventDefault();if(e.repeat)return;
 if(e.code==='KeyP'||e.code==='Escape')toggle();
 else if(e.code==='KeyR'){reset();setMode('play')}
 else if(mode!=='play'&&(e.code==='Enter'||e.code==='Space'))begin();
 keys.add(e.code);
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{keys.clear();pointer=null;if(mode==='play')setMode('pause')});
if(window.__RAPPFORGE_TEST__)window.__sky={step,get:()=>({state,mode,sector,goal:systems.goal}),paint};
reset();setMode('menu');requestAnimationFrame(frame);
})();
