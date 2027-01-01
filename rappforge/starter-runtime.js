/* RappForge original game runtime, dependency-free. */
function RFGame(spec){
'use strict';
const C=document.getElementById('game'),g=C.getContext('2d',{alpha:false}),W=960,H=540;
const title=document.getElementById('gameTitle'),message=document.getElementById('message'),overlay=document.getElementById('overlay'),go=document.getElementById('go'),hud=document.getElementById('hud'),hint=document.getElementById('hint');
const themes={
 neon:{sky:'#101e42',low:'#0a101d',accent:'#62ecff',alt:'#fb76ca',wall:'#29445c',ground:'#14293b',light:'#e9fbff'},
 forest:{sky:'#355a64',low:'#122928',accent:'#e9d381',alt:'#ff9467',wall:'#527052',ground:'#253f31',light:'#fff7e6'},
 desert:{sky:'#ae7255',low:'#322731',accent:'#ffdb8d',alt:'#f19864',wall:'#8f604a',ground:'#543c32',light:'#fff1d2'},
 frost:{sky:'#697eaa',low:'#1c2c46',accent:'#b4eeff',alt:'#ff9aad',wall:'#698299',ground:'#2a465d',light:'#f3faff'}
},T=themes[spec.theme]||themes.neon,difficulty={easy:.78,normal:1,hard:1.3}[spec.difficulty]||1;
let state='menu',level=1,score=0,hp=100,time=0,last=0,phase=0,player,entities=[],items=[],particles=[],terrain=[],keys=new Set(),pressed=new Set(),touches=new Map(),seed=spec.seed>>>0,rng,mode=spec.genre,shake=0,flash=0,world={},frame=0;
const levels=spec.levels||3, maxHP=100, clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),lerp=(a,b,t)=>a+(b-a)*t;
function random(s){let a=s>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
const rand=(a,b)=>a+(b-a)*rng();
function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
function circle(x,y,r,color){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill()}
function glow(x,y,r,c){let q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,c+'88');q.addColorStop(1,c+'00');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)}
function line(x,y,a,b,color,width=1){g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()}
function poly(points,c){g.fillStyle=c;g.beginPath();g.moveTo(...points[0]);points.slice(1).forEach(p=>g.lineTo(...p));g.closePath();g.fill()}
function txt(s,x,y,size=15,color=T.light,align='left'){g.font='600 '+size+'px system-ui,sans-serif';g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y)}
function rounded(x,y,w,h,r,c){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
function gradient(x1,y1,x2,y2,a,b){let q=g.createLinearGradient(x1,y1,x2,y2);q.addColorStop(0,a);q.addColorStop(1,b);return q}
function sparks(x,y,color,n=12){for(let i=0;i<n;i++){let a=rand(0,Math.PI*2),s=rand(30,220);particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rand(.25,.75),c:color})}if(particles.length>360)particles.splice(0,particles.length-360)}
// AI modifiers have named effects. A project cannot supply executable code.
const mods=typeof spec.rules==='string'&&spec.rules.match(/^rules\((turbo|steady|cruise),(combo|double|repair),(shield|bonus|boost)\)$/);
let streak=0,lastPoint=-99,boostUntil=0;
function speedFactor(){return (mods?.[1]==='turbo'?1.15:mods?.[1]==='cruise'?.93:1)*(time<boostUntil?1.14:1)}
function award(points){
 if(!mods){score+=points;return}
 if(mods[2]==='double')points*=2;
 if(mods[2]==='repair')hp=Math.min(100,hp+6);
 if(mods[2]==='combo'){streak=time-lastPoint<4?Math.min(5,streak+1):1;lastPoint=time;points*=streak}
 if(mods[3]==='shield'){player.inv=Math.max(player.inv,.5);if(mode==='dungeon')world.battery+=4}
 if(mods[3]==='bonus')points+=75;
 if(mods[3]==='boost')boostUntil=time+2.5;
 score+=points;
}
function hurt(n){if(player.inv>0)return;hp=Math.max(0,hp-n);player.inv=.7;shake=5;flash=.15;if(hp<=0)end(false)}
function down(...names){return names.some(x=>keys.has(x)||[...touches.values()].includes(x))}
function hit(...names){return names.some(x=>pressed.has(x))}
const instructions={
 platform:'Move A/D or arrows · W / Space to jump · collect every crystal and reach the gate',
 arena:'Move WASD / arrows · Space fires at the closest drone · survive each wave',
 racing:'Steer A/D or arrows · W boosts · S brakes · avoid other vehicles',
 space:'Move WASD / arrows · Space to fire · dodge drones and collect energy',
 sports:'Move WASD / arrows · Space to shoot or tackle · score more goals than your rival',
 dungeon:'W/S move · A/D turn · Q/E strafe · collect all beacons, then reach the exit'
};
title.textContent=spec.title;
hint.textContent=instructions[mode]+(mods?' · '+mods[1]+' / '+mods[2]+' / '+mods[3]:'');
const keyName=e=>e.code==='Space'?'space':e.key.toLowerCase();
addEventListener('keydown',e=>{let k=keyName(e);if(['arrowup','arrowdown','arrowleft','arrowright','space'].includes(k))e.preventDefault();if(!keys.has(k))pressed.add(k);keys.add(k);if(k==='escape'||k==='p'){if(state==='play')pause();else if(state==='pause')resume()}if((k==='enter'||k==='space')&&['menu','over','win','next'].includes(state)){e.preventDefault();go.click()}});
addEventListener('keyup',e=>keys.delete(keyName(e)));
addEventListener('blur',()=>{keys.clear();touches.clear();if(state==='play')pause()});
document.querySelectorAll('[data-key]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touches.set(e.pointerId,b.dataset.key);pressed.add(b.dataset.key)});const clear=e=>touches.delete(e.pointerId);b.addEventListener('pointerup',clear);b.addEventListener('pointercancel',clear);b.addEventListener('lostpointercapture',clear)});
document.getElementById('pause').onclick=()=>state==='play'?pause():state==='pause'?resume():null;
function show(text,button){message.textContent=text;go.textContent=button;overlay.hidden=false}
function pause(){state='pause';show('Paused — take a breath.','Resume')}
function resume(){state='play';overlay.hidden=true;last=performance.now()}
function end(won){state=won?'win':'over';show(won?'Mission complete! Final score: '+score:'Run ended. Score: '+score,'Play again')}
function advance(){score+=Math.round(1000*level+hp*3);if(level>=levels){end(true)}else{state='next';show('Stage '+level+' complete! Prepare for stage '+(level+1)+'.','Next stage')}}
go.onclick=()=>{if(state==='pause'){resume();return}if(state==='next'){level++;hp=Math.min(100,hp+25)}else{level=1;score=0;hp=100}init();state='play';overlay.hidden=true;C.focus()};
function init(){
 streak=0;lastPoint=-99;boostUntil=0;
 rng=random(seed+level*9973);time=0;particles=[];entities=[];items=[];terrain=[];world={};shake=0;flash=0;player={x:W/2,y:H*.7,inv:0,vx:0,vy:0,cool:0};
 if(mode==='platform'){
  world.width=2800+level*350;world.cam=0;player.x=80;player.y=260;player.grounded=false;
  let x=0;
  while(x<world.width){let w=x===0?370:rand(150,280),y=x===0?420:rand(335,455);terrain.push({x,y,w,h:H-y+100});let gap=rand(48,95)*difficulty;for(let i=0;i<Math.floor(w/90);i++)items.push({x:x+45+i*82,y:y-48,got:false});if(x>350&&rng()<.7)entities.push({x:x+w*.6,y:y-22,w:30,h:24,left:x+18,right:x+w-18,vx:rand(45,75)*difficulty});x+=w+gap}
  let end=terrain.at(-1);world.exit={x:end.x+end.w-48,y:end.y-85};world.required=Math.max(1,Math.floor(items.length*.72));world.collected=0;
 }else if(mode==='arena'){
  player.x=W/2;player.y=H/2;world.goal=14+level*7;world.spawned=0;world.kills=0;world.timer=.2;world.shots=[];world.obstacles=[];for(let i=0;i<5;i++){let x=rand(100,860),y=rand(100,440);if(Math.hypot(x-player.x,y-player.y)>130)world.obstacles.push({x,y,w:rand(45,85),h:rand(32,65)})}
 }else if(mode==='racing'){
  player.x=0;world.speed=70;world.distance=0;world.goal=2400+level*600;world.spawn=.8;world.curve=0;world.cars=[];world.lanes=[-.65,0,.65];world.passed=0;
 }else if(mode==='space'){
  player.x=W/2;player.y=H-90;world.goal=15+level*8;world.kills=0;world.spawned=0;world.timer=.1;world.shots=[];world.enemyShots=[];world.stars=Array.from({length:120},()=>({x:rand(0,W),y:rand(0,H),z:rand(.3,1.6)}));
 }else if(mode==='sports'){
  player.x=245;player.y=H/2;world.scoreA=0;world.scoreB=0;world.target=3;world.clock=90;world.ball={x:W/2,y:H/2,vx:0,vy:0};world.rival={x:W*.72,y:H*.5,cool:0};world.keeper={x:W-68,y:H*.5};world.lastTouch='';world.kick=0;
 }else{
  let size=15,grid=Array.from({length:size},()=>Array(size).fill(1)),stack=[[1,1]];grid[1][1]=0;
  while(stack.length){let [x,y]=stack.at(-1),neighbors=[[2,0],[-2,0],[0,2],[0,-2]].filter(([dx,dy])=>x+dx>0&&y+dy>0&&x+dx<size-1&&y+dy<size-1&&grid[y+dy][x+dx]===1);if(!neighbors.length){stack.pop();continue}let [dx,dy]=neighbors[Math.floor(rng()*neighbors.length)];grid[y+dy/2][x+dx/2]=0;grid[y+dy][x+dx]=0;stack.push([x+dx,y+dy])}
  player.x=1.5;player.y=1.5;player.angle=grid[1][2]===0?0:Math.PI/2;world.grid=grid;world.exit={x:size-1.5,y:size-1.5};world.collected=0;world.required=3+Math.min(level,4);
  let free=[];for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++)if(grid[y][x]===0&&Math.hypot(x-1,y-1)>3&&Math.hypot(x+0.5-world.exit.x,y+.5-world.exit.y)>1)free.push({x:x+.5,y:y+.5});for(let i=0;i<world.required;i++){let k=Math.floor(rng()*free.length);items.push({...free.splice(k,1)[0],got:false})}world.battery=150/difficulty+level*15;
 }
}
function axes(){return[(down('d','arrowright')?1:0)-(down('a','arrowleft')?1:0),(down('s','arrowdown')?1:0)-(down('w','arrowup')?1:0)]}
function movePlayer(dt,speed){speed*=speedFactor();let [x,y]=axes(),d=Math.hypot(x,y)||1;player.x=clamp(player.x+x/d*speed*dt,24,W-24);player.y=clamp(player.y+y/d*speed*dt,35,H-25)}
function step(dt){
 if(state!=='play')return;time+=dt;phase+=dt;player.inv=Math.max(0,player.inv-dt);player.cool=Math.max(0,player.cool-dt);shake=Math.max(0,shake-dt*18);flash=Math.max(0,flash-dt);
 for(let p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}particles=particles.filter(p=>p.life>0);
 if(mode==='platform'){
  const speed=255*speedFactor();let [ax]=axes();player.vx=lerp(player.vx,ax*speed,Math.min(1,dt*14));player.x=clamp(player.x+player.vx*dt,16,world.width+200);if(hit('space','w','arrowup')&&player.grounded){player.vy=-560;player.grounded=false;sparks(player.x,player.y+18,T.accent,7)}let prev=player.y+18;player.vy+=1250*dt;player.y+=player.vy*dt;player.grounded=false;
  for(let t of terrain)if(player.x+12>t.x&&player.x-12<t.x+t.w&&player.vy>=0&&prev<=t.y+4&&player.y+18>=t.y){player.y=t.y-18;player.vy=0;player.grounded=true}
  for(let e of entities){e.x+=e.vx*dt;if(e.x<e.left||e.x>e.right)e.vx*=-1;if(Math.abs(e.x-player.x)<24&&Math.abs(e.y-player.y)<32){if(player.vy>80&&player.y<e.y){e.dead=true;player.vy=-300;award(120);sparks(e.x,e.y,T.alt)}else{hurt(22);player.vy=-250;player.x-=Math.sign(e.x-player.x)*35}}}entities=entities.filter(e=>!e.dead);
  for(let i of items)if(!i.got&&dist(player,i)<29){i.got=true;world.collected++;award(100);sparks(i.x,i.y,T.accent,8)}
  if(player.y>H+100){hurt(35);if(state==='play'){let t=terrain.filter(t=>t.x<player.x-40).at(-1)||terrain[0];player.x=t.x+t.w*.5;player.y=t.y-70;player.vy=0}}
  if(world.collected>=world.required&&Math.abs(player.x-world.exit.x)<32&&Math.abs(player.y-world.exit.y)<100)advance();world.cam=lerp(world.cam,clamp(player.x-W*.35,0,Math.max(0,world.width-W+400)),dt*7);
 }else if(mode==='arena'){
  movePlayer(dt,240);world.timer-=dt;
  if(world.spawned<world.goal&&world.timer<=0){let edge=Math.floor(rand(0,4)),x=edge===0?-20:edge===1?W+20:rand(0,W),y=edge===2?-20:edge===3?H+20:rand(0,H);entities.push({x,y,hp:level>2&&rng()<.25?3:2,speed:rand(64,110)*difficulty+level*6});world.spawned++;world.timer=rand(.45,.95)/difficulty}
  if(down('space')&&player.cool<=0&&entities.length){let e=entities.reduce((a,b)=>dist(player,a)<dist(player,b)?a:b),a=Math.atan2(e.y-player.y,e.x-player.x);world.shots.push({x:player.x,y:player.y,vx:Math.cos(a)*500,vy:Math.sin(a)*500,life:1.5});player.cool=.15}
  for(let e of entities){let a=Math.atan2(player.y-e.y,player.x-e.x);e.x+=Math.cos(a)*e.speed*dt;e.y+=Math.sin(a)*e.speed*dt;if(dist(e,player)<28){hurt(14);e.x-=Math.cos(a)*28;e.y-=Math.sin(a)*28}}
  for(let b of world.shots){b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;for(let e of entities)if(e.hp>0&&b.life>0&&dist(b,e)<17){e.hp--;b.life=0;sparks(e.x,e.y,T.alt,5);if(e.hp<=0){award(100);world.kills++;sparks(e.x,e.y,T.accent);if(rng()<.15)items.push({x:e.x,y:e.y})}}}
  for(let i of items)if(dist(i,player)<24){i.got=true;hp=Math.min(100,hp+14);award(20)}items=items.filter(i=>!i.got);world.shots=world.shots.filter(b=>b.life>0);entities=entities.filter(e=>e.hp>0);if(world.kills>=world.goal)advance();
 }else if(mode==='space'){
  movePlayer(dt,260);world.timer-=dt;
  if(world.spawned<world.goal&&world.timer<=0){entities.push({x:rand(70,W-70),y:-30,vx:rand(-30,30),speed:rand(45,100)*difficulty+level*7,hp:2,cool:rand(.8,2.3)});world.spawned++;world.timer=rand(.48,1.05)/difficulty}
  if(down('space')&&player.cool<=0){for(let off of [-9,9])world.shots.push({x:player.x+off,y:player.y-22,vy:-650,life:1.5});player.cool=.17}
  for(let e of entities){e.y+=e.speed*dt;e.x+=Math.sin(e.y*.02)*e.vx*dt;e.cool-=dt;if(e.cool<=0&&e.y>0){let a=Math.atan2(player.y-e.y,player.x-e.x);world.enemyShots.push({x:e.x,y:e.y,vx:Math.cos(a)*155*difficulty,vy:Math.sin(a)*155*difficulty,life:4});e.cool=rand(1.4,2.8)}if(dist(e,player)<30){hurt(25);e.hp=0}if(e.y>H+40){e.hp=0;hurt(10)}}
  for(let b of world.shots){b.y+=b.vy*dt;b.life-=dt;for(let e of entities)if(e.hp>0&&b.life>0&&dist(b,e)<22){e.hp--;b.life=0;award(30);if(e.hp<=0){award(100);sparks(e.x,e.y,T.accent)}}}
  for(let b of world.enemyShots){b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(dist(b,player)<16&&b.life>0){hurt(16);b.life=0}}
  entities=entities.filter(e=>e.hp>0);world.shots=world.shots.filter(b=>b.life>0);world.enemyShots=world.enemyShots.filter(b=>b.life>0);if(world.spawned>=world.goal&&!entities.length)advance();
 }else if(mode==='racing'){
  let boost=down('w','arrowup'),brake=down('s','arrowdown');world.speed=lerp(world.speed,brake?45:(boost?180:125)*speedFactor(),dt*1.5);let [ax]=axes();player.x=clamp(player.x+ax*dt*1.7,-1.1,1.1);world.distance+=world.speed*dt;world.curve=Math.sin(world.distance*.002)*.4+Math.sin(world.distance*.006)*.12;player.x=clamp(player.x-world.curve*dt*.26,-1.1,1.1);if(Math.abs(player.x)>.98){world.speed*=1-dt*.55}
  world.spawn-=dt;if(world.spawn<=0){world.cars.push({lane:world.lanes[Math.floor(rand(0,3))],z:1,color:rng()>.5?T.alt:'#f4d77a'});world.spawn=rand(.65,1.25)/difficulty}
  for(let e of world.cars){e.z-=world.speed*dt/640;if(e.z<.10&&e.z>-.015&&Math.abs(e.lane-player.x)<.31&&!e.hit){e.hit=true;hurt(25);world.speed*=.55;sparks(W/2+player.x*270,H-70,T.alt)}if(e.z<-.05&&!e.passed){award(100);e.passed=true;world.passed++}}world.cars=world.cars.filter(e=>e.z>-.15);if(world.distance>=world.goal)advance();
 }else if(mode==='sports'){
  world.clock-=dt;world.kick=Math.max(0,world.kick-dt);movePlayer(dt,240);player.x=clamp(player.x,58,W-58);player.y=clamp(player.y,58,H-58);
  let ball=world.ball,r=world.rival,k=world.keeper;r.cool=Math.max(0,r.cool-dt);
  let dx=ball.x-r.x,dy=ball.y-r.y,d=Math.hypot(dx,dy)||1,rs=(135+level*12)*difficulty;
  r.x=clamp(r.x+dx/d*rs*dt,75,W-75);r.y=clamp(r.y+dy/d*rs*dt,58,H-58);k.y=lerp(k.y,clamp(ball.y,H/2-65,H/2+65),dt*3.3);
  const kick=(x,y,power,who)=>{let vx=x-ball.x,vy=y-ball.y,mag=Math.hypot(vx,vy)||1;ball.vx=vx/mag*power;ball.vy=vy/mag*power;world.lastTouch=who;sparks(ball.x,ball.y,T.light,6)};
  if(dist(player,ball)<34&&player.cool<=0){
   if(down('space')){kick(W-20,H/2+(ball.y-H/2)*.18,650,'home');player.cool=.35;world.kick=.22}
   else if(Math.hypot(ball.vx,ball.vy)<260){let [ax,ay]=axes();ball.vx=ax*210;ball.vy=ay*210;world.lastTouch='home';}
  }
  if(dist(r,ball)<28&&r.cool<=0){kick(25,H/2+Math.sin(time*2)*48,430*difficulty,'away');r.cool=.7}
  if(dist(k,ball)<24&&ball.vx>0){kick(W*.38,ball.y< H/2?H*.68:H*.34,380,'away')}
  ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.vx*=Math.pow(.43,dt);ball.vy*=Math.pow(.43,dt);
  if(ball.y<47||ball.y>H-47){ball.y=clamp(ball.y,47,H-47);ball.vy*=-.8}
  if(ball.x<46||ball.x>W-46){
   if(Math.abs(ball.y-H/2)<78){if(ball.x>W/2){world.scoreA++;award(400);sparks(ball.x,ball.y,T.accent,28)}else{world.scoreB++;hp=Math.max(0,hp-22)}ball.x=W/2;ball.y=H/2;ball.vx=ball.vy=0;player.x=245;player.y=H/2;r.x=W*.72;r.y=H/2;
   }else{ball.x=clamp(ball.x,46,W-46);ball.vx*=-.78}
  }
  if(world.scoreA>=world.target||world.clock<=0&&world.scoreA>world.scoreB)advance();else if(world.scoreB>=3||world.clock<=0)end(false);
 }else{
  world.battery-=dt;if(world.battery<0){hp=Math.max(0,hp-dt*7);if(hp<=0)end(false)}
  let rot=(down('d','arrowright')?1:0)-(down('a','arrowleft')?1:0);player.angle+=rot*dt*2.25;
  let f=(down('w','arrowup')?1:0)-(down('s','arrowdown')?1:0),s=(down('e')?1:0)-(down('q')?1:0),dx=(Math.cos(player.angle)*f-Math.sin(player.angle)*s)*dt*2.25*speedFactor(),dy=(Math.sin(player.angle)*f+Math.cos(player.angle)*s)*dt*2.25*speedFactor();
  const walk=(x,y)=>[[x-.16,y-.16],[x+.16,y-.16],[x-.16,y+.16],[x+.16,y+.16]].every(([a,b])=>world.grid[Math.floor(b)]?.[Math.floor(a)]===0);
  if(walk(player.x+dx,player.y))player.x+=dx;if(walk(player.x,player.y+dy))player.y+=dy;
  for(let i of items)if(!i.got&&dist(i,player)<.40){i.got=true;world.collected++;award(200);world.battery+=20}
  if(world.collected>=world.required&&dist(world.exit,player)<.45)advance();
 }
}
const scenery=Array.from({length:42},(_,i)=>({x:i*69,h:45+(Math.sin(i*91.7)*.5+.5)*145,w:38+(Math.cos(i*21.9)*.5+.5)*36}));
function skyline(cam=0){
 rect(0,0,W,H,gradient(0,0,0,H,T.sky,T.low));
 let sunset=spec.theme==='desert'||spec.theme==='forest';let sx=W*.73,sy=H*.21;
 glow(sx,sy,210,T.accent);circle(sx,sy,sunset?46:33,T.accent+'99');circle(sx-7,sy-8,sunset?41:27,T.light+'44');
 if(!sunset){for(let i=0;i<55;i++){let x=(i*193.73)%W,y=(i*47.37)%Math.floor(H*.35);circle(x,y,i%7===0?1.8:.7,T.light+'86')}}
 for(let l=0;l<3;l++){let p=[[0,H],[0,330-l*40]];for(let x=-50;x<W+120;x+=65){let v=Math.sin((x+cam*(.08+l*.06))*.008+l*2),y=320-l*35+v*(33+l*18);p.push([x,y])}p.push([W,H]);poly(p,[T.wall+'65',T.ground+'b5',T.low][l]);}
 for(let d=0;d<2;d++)for(let b of scenery){let x=((b.x-cam*(.11+d*.11))%2898+2898)%2898-100;if(x>W+80)continue;let y=340+d*26,h=b.h*(.6+d*.42),w=b.w*(.7+d*.3);
  if(spec.theme==='neon'){rect(x,y-h,w,h,d?'#101a29':'#20334d');rect(x+2,y-h,w-4,3,T.accent+'66');for(let yy=y-h+9;yy<y-6;yy+=13)for(let xx=x+6;xx<x+w-5;xx+=12)if((Math.floor(xx+yy)%5<2))rect(xx,yy,6,4,d?T.accent+'55':T.alt+'33');if(b.h>145)line(x+w/2,y-h,x+w/2,y-h-20,T.alt+'88');}
  else if(spec.theme==='forest'||spec.theme==='frost'){rect(x+w*.45,y-h*.85,w*.1,h*.85,T.low);for(let t=0;t<3;t++){let yy=y-h+t*h*.24;poly([[x+w/2,yy],[x-w*.16+t*2,yy+h*.56],[x+w*1.16-t*2,yy+h*.56]],d?T.low:T.ground+'da');if(spec.theme==='frost')poly([[x+w/2,yy],[x+w*.23,yy+h*.27],[x+w*.72,yy+h*.27]],T.light+'88')}}
  else{poly([[x-w,y],[x+w*.25,y-h*.55],[x+w*.62,y-h],[x+w*1.4,y-h*.72],[x+w*2,y]],d?T.ground:T.wall+'aa');}
 }
}
function raycast(grid,px,py,dx,dy){let mx=Math.floor(px),my=Math.floor(py),sx=dx<0?-1:1,sy=dy<0?-1:1,ddx=Math.abs(1/(dx||1e-9)),ddy=Math.abs(1/(dy||1e-9)),tx=(dx<0?px-mx:mx+1-px)*ddx,ty=(dy<0?py-my:my+1-py)*ddy,side=0,d=0;for(let i=0;i<64;i++){if(tx<ty){mx+=sx;d=tx;tx+=ddx;side=0}else{my+=sy;d=ty;ty+=ddy;side=1}if(grid[my]?.[mx]!==0)break}return{d:Math.max(.01,d),u:side===0?(py+dy*d)%1:(px+dx*d)%1,side,mx,my}}
function crystal(x,y,s=12){glow(x,y,s*4,T.accent);poly([[x,y-s*1.4],[x+s,y],[x,y+s*1.4],[x-s,y]],T.accent);poly([[x,y-s*1.4],[x+s,y],[x,y+s*1.4]],T.light+'bb')}
function bot(x,y,r=15,color=T.alt){glow(x,y,r*2.1,color);rounded(x-r,y-r*.72,r*2,r*1.44,5,'#1c2633');rect(x-r*.6,y-r*.48,r*1.2,r*.28,color);circle(x-r*.52,y+r*.72,r*.28,'#0a1019');circle(x+r*.52,y+r*.72,r*.28,'#0a1019');line(x-r*.4,y-r*.68,x-r*.75,y-r*1.2,T.light,2)}
function pilot(x,y,ship=false){
 if(player.inv>0&&Math.floor(player.inv*16)%2)return;
 glow(x,y,38,T.accent);g.save();g.translate(x,y);
 if(ship){poly([[0,-27],[20,18],[6,13],[0,23],[-6,13],[-20,18]],'#b9d8e6');poly([[0,-24],[7,5],[0,16],[-7,5]],T.accent);poly([[-12,12],[0,33],[12,12]],T.alt+'a0')}
 else{
  g.save();g.scale(1,.38);circle(0,62,21,'#05091180');g.restore();
  let stride=state==='play'&&Math.abs(player.vx)>20?Math.sin(phase*17)*4:0;
  rounded(-11,8+stride,9,17,3,gradient(-11,0,0,0,'#26374a','#657a8e'));rounded(2,8-stride,9,17,3,gradient(2,0,12,0,'#29394a','#73879b'));
  rounded(-17,-3,7,19,3,'#3b5267');rounded(10,-3,7,19,3,'#435b70');
  rounded(-13,-12,26,28,6,gradient(-13,-20,13,18,'#d8eef6','#506a83'));
  poly([[-10,-9],[0,-3],[10,-9],[10,8],[0,12],[-10,8]],'#203a51');rect(-7,0,14,3,T.accent+'aa');rect(-6,8,12,2,'#b8d6df');
  rounded(-11,-24,22,18,6,gradient(-11,-24,11,-8,'#c7e0e9','#3d566d'));rounded(-8,-20,16,8,3,'#0c182a');rect(-6,-18,12,2,T.accent);circle(9,-15,2,T.alt);
 }
 g.restore()
}
function render(){
 g.save();if(shake)g.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
 if(mode==='platform'){
  skyline(world.cam||0);g.save();g.translate(-world.cam,0);
  for(let t of terrain){if(t.x+t.w<world.cam-40||t.x>world.cam+W+40)continue;rect(t.x,t.y,t.w,t.h,gradient(t.x,t.y,t.x,t.y+140,T.wall,T.ground));rect(t.x,t.y,t.w,5,T.accent);rect(t.x,t.y-3,t.w,3,T.light+'b0');for(let yy=t.y+23;yy<t.y+Math.min(t.h,180);yy+=22){line(t.x,yy,t.x+t.w,yy,T.low+'45',1);for(let xx=t.x+(yy%40);xx<t.x+t.w;xx+=41)line(xx,yy,xx,yy+22,T.low+'35',1)}for(let x=t.x+8;x<t.x+t.w-10;x+=30){line(x,t.y+18,x+12,t.y+48,T.low+'99',3);rect(x,t.y+7,16,4,T.light+'45')}rect(t.x,t.y+5,t.w,13,T.low+'aa')}
  for(let i of items)if(!i.got&&i.x>world.cam-50&&i.x<world.cam+W+50)crystal(i.x,i.y+Math.sin(phase*3+i.x)*4,10);for(let e of entities)bot(e.x,e.y,15);
  let e=world.exit;glow(e.x,e.y+30,75,world.collected>=world.required?T.accent:T.alt);rounded(e.x-22,e.y-17,44,93,8,T.low);g.strokeStyle=world.collected>=world.required?T.accent:T.alt;g.lineWidth=3;g.strokeRect(e.x-20,e.y-15,40,90);txt('EXIT',e.x,e.y+10,10,T.light,'center');pilot(player.x,player.y);g.restore();
 }else if(mode==='arena'){
  rect(0,0,W,H,gradient(0,0,W,H,T.low,T.ground));for(let x=0;x<W;x+=48)line(x,0,x,H,T.wall+'55');for(let y=0;y<H;y+=48)line(0,y,W,y,T.wall+'55');g.strokeStyle=T.accent+'55';g.lineWidth=3;g.strokeRect(8,8,W-16,H-16);
  for(let o of world.obstacles){rect(o.x-o.w/2,o.y-o.h/2,o.w,o.h,T.wall+'66');for(let k=0;k<o.w;k+=12)line(o.x-o.w/2+k,o.y-o.h/2,o.x-o.w/2+k,o.y+o.h/2,T.low+'55')}
  for(let i of items)crystal(i.x,i.y,8);for(let e of entities)bot(e.x,e.y);for(let b of world.shots){glow(b.x,b.y,12,T.accent);circle(b.x,b.y,4,T.accent)}pilot(player.x,player.y);
 }else if(mode==='space'){
  rect(0,0,W,H,gradient(0,0,0,H,T.low,T.sky));for(let a of world.stars){let y=(a.y+phase*35*a.z)%H;circle(a.x,y,a.z,T.light+'70')}glow(W*.76,H*.22,190,T.alt);circle(W*.76,H*.22,42,T.wall);g.strokeStyle=T.accent+'55';g.lineWidth=2;g.beginPath();g.ellipse(W*.76,H*.22,68,15,-.2,0,Math.PI*2);g.stroke();
  for(let e of entities){glow(e.x,e.y,30,T.alt);poly([[e.x,e.y+20],[e.x+22,e.y-11],[e.x+6,e.y-4],[e.x,e.y-20],[e.x-6,e.y-4],[e.x-22,e.y-11]],T.wall);rect(e.x-10,e.y-2,20,5,T.alt)}for(let b of world.shots){line(b.x,b.y,b.x,b.y+20,T.accent,4)}for(let b of world.enemyShots){glow(b.x,b.y,13,T.alt);circle(b.x,b.y,4,T.alt)}pilot(player.x,player.y,true)
 }else if(mode==='racing'){
  skyline(world.distance*2);let horizon=H*.38;rect(0,horizon,W,H-horizon,T.ground);
  const road=(z)=>{let p=1-z,yy=horizon+(H-horizon)*p*p,half=20+W*.53*p,center=W*.5+world.curve*W*.53*z*z;return{yy,half,center}};
  for(let i=55;i>=0;i--){let z=i/56,z2=Math.min(1,(i+1)/56),a=road(z),b=road(z2),alt=(Math.floor((world.distance/7)+i*.7)%2)?'#27313c':'#303946';poly([[a.center-a.half,a.yy],[a.center+a.half,a.yy],[b.center+b.half,b.yy],[b.center-b.half,b.yy]],alt);for(let side of [-1,1])poly([[a.center+side*a.half,a.yy],[a.center+side*(a.half+8),a.yy],[b.center+side*(b.half+8),b.yy],[b.center+side*b.half,b.yy]],(Math.floor(world.distance/5+i)%2)?T.light:T.alt);if(Math.floor(world.distance/6+i*.7)%3===0)for(let lane of [-.33,.33])line(a.center+a.half*lane,a.yy,b.center+b.half*lane,b.yy,T.light,Math.max(1,(1-z)*5))}
  for(let e of [...world.cars].sort((a,b)=>b.z-a.z)){let p=road(clamp(e.z,0,1)),x=p.center+e.lane*p.half,y=p.yy,s=Math.max(5,70*(1-e.z));rounded(x-s*.65,y-s*.55,s*1.3,s*.62,4,e.color);rect(x-s*.43,y-s*.48,s*.86,s*.18,'#132536');rect(x-s*.5,y-s*.04,s*.28,s*.10,'#ff826a');rect(x+s*.22,y-s*.04,s*.28,s*.10,'#ff826a')}
  for(let j=0;j<12;j++){let z=1-((j/12+world.distance*.004)%1),p=road(z),h=(1-z)*76+3;for(let side of [-1,1]){let xx=p.center+side*(p.half+13);rect(xx-2,p.yy-h,4,h,'#182133');rect(xx-3,p.yy-h,6,3,T.accent);if(z<.6)glow(xx,p.yy-h,7+(1-z)*10,T.accent)}}let x=W/2+player.x*270,y=H-36;glow(x,y,70,T.accent);poly([[x-48,y-5],[x-42,y-53],[x-28,y-72],[x+28,y-72],[x+42,y-53],[x+48,y-5]],gradient(x-40,y-65,x+40,y,'#b0c4d5','#283d52'));poly([[x-27,y-66],[x+27,y-66],[x+34,y-41],[x-34,y-41]],'#14283b');rect(x-41,y-12,26,6,T.alt);rect(x+15,y-12,26,6,T.alt);glow(x-28,y-8,23,T.alt);glow(x+28,y-8,23,T.alt);rect(x-16,y-4,32,5,T.accent);rounded(x-47,y-10,8,12,3,'#0b111b');rounded(x+39,y-10,8,12,3,'#0b111b');line(x-37,y-33,x+37,y-33,'#f7fbff58',2);
 }else if(mode==='sports'){
  rect(0,0,W,H,gradient(0,0,0,H,'#102b26','#0a1d20'));
  rounded(24,22,W-48,H-44,14,'#163832');rect(46,46,W-92,H-92,'#235646');
  for(let i=0;i<12;i++)rect(46+(W-92)*i/12,46,(W-92)/12,H-92,i%2?'#28624d':'#245641');
  for(let i=0;i<10;i++){let y=52+i*45;line(50,y,W-50,y,'#d0ead013',1)}
  g.strokeStyle='#d8ecadba';g.lineWidth=2;g.strokeRect(46,46,W-92,H-92);line(W/2,46,W/2,H-46,'#d8ecadba',2);g.beginPath();g.arc(W/2,H/2,62,0,7);g.stroke();
  for(let side of [0,1]){let x=side?W-46:46,sign=side?-1:1;g.strokeRect(side?x-122:x, H/2-117,122,234);g.strokeRect(side?x-48:x,H/2-55,48,110);rect(side?x:x-25,H/2-78,25,156,'#c8e3e33a');for(let i=0;i<11;i++)line(side?x:x-25,H/2-78+i*15.6,side?x+25:x,H/2-78+i*15.6,'#b7d6dc88')}
  function athlete(p,c,number){g.save();g.translate(p.x,p.y);g.scale(1,.42);circle(0,24,21,'#05150b80');g.restore();circle(p.x,p.y,17,gradient(p.x-15,p.y-15,p.x+10,p.y+15,c,'#102c31'));circle(p.x,p.y-13,7,'#e8c3a3');txt(number,p.x,p.y+6,12,'#fff','center')}
  athlete(world.rival,'#e55d77','9');athlete(world.keeper,'#f4ba5d','1');athlete(player,'#43dbdc','10');
  let b=world.ball;circle(b.x+4,b.y+6,10,'#10261999');circle(b.x,b.y,10,gradient(b.x-7,b.y-7,b.x+8,b.y+8,'#ffffff','#92a4a9'));poly([[b.x,b.y-4],[b.x+4,b.y-1],[b.x+3,b.y+4],[b.x-3,b.y+4],[b.x-4,b.y-1]],'#172730'); 
  rounded(W/2-100,8,200,44,10,'#07171bd9');txt('HOME '+world.scoreA+'  :  '+world.scoreB+' AWAY',W/2,35,18,'#ebfcf8','center');
  for(let side of [-1,1]){glow(W/2+side*390,35,140,'#a8ddc8');}
 }else{
  rect(0,0,W,H/2,gradient(0,0,0,H/2,T.low,T.sky));rect(0,H/2,W,H/2,gradient(0,H/2,0,H,T.ground,T.low));
  // DDA traverses grid boundaries instead of marching hundreds of tiny steps per ray.
  const grid=world.grid,cols=320,depth=new Float32Array(cols),fov=1.12,base=T.wall.match(/[\da-f]{2}/gi).map(v=>parseInt(v,16)),width=W/cols;
  for(let i=1;i<=18;i++){let y=H/2+H*.5/(1+i*.42);line(0,y,W,y,T.wall+'38',1);line(0,H-y,W,H-y,T.wall+'22',1)}
  for(let i=-5;i<=5;i++){line(W/2+i*21,H/2,W/2+i*170,H,T.wall+'24',1);line(W/2+i*21,H/2,W/2+i*170,0,T.wall+'20',1)}
  for(let c=0;c<cols;c++){
   let a=player.angle-fov/2+(c+.5)/cols*fov,dx=Math.cos(a),dy=Math.sin(a),hit=raycast(grid,player.x,player.y,dx,dy),k=hit.d*Math.cos(a-player.angle);depth[c]=k;let hh=Math.min(H*3,H/(k+.0001)),top=(H-hh)/2;
   let u=hit.u,lit=clamp(1/(1+k*.32),.12,1)*(hit.side?.78:1),grain=.89+.11*Math.sin(u*110+hit.mx*17+hit.my*23),brick=Math.floor(u*12)%6===0?.72:1,col='rgb('+base.map(v=>Math.round(v*lit*grain*brick)).join(',')+')',x=c*width;
   rect(x,top,width+1,hh,col);rect(x,top,width+1,hh*.08,'#08131eb0');rect(x,top+hh*.91,width+1,hh*.09,'#061019ac');rect(x,top+hh*.1,width+1,hh*.016,T.accent+'70');rect(x,top+hh*.88,width+1,hh*.012,T.accent+'40');
   for(let j=1;j<5;j++)rect(x,top+hh*j/5,width+1,Math.max(1,hh*.009),'#040c166a');
   if(u<.035||u>.965)rect(x,top+hh*.12,width+1,hh*.77,'#07141e95');if((hit.mx+hit.my)%4===0&&u>.28&&u<.33){rect(x,top+hh*.26,width+1,hh*.35,T.accent+'9c')}
  }
  let sprites=items.filter(i=>!i.got).map(i=>({...i,kind:'beacon'}));sprites.push({...world.exit,kind:'exit'});sprites.sort((a,b)=>dist(player,b)-dist(player,a));
  for(let i of sprites){let a=Math.atan2(i.y-player.y,i.x-player.x)-player.angle;while(a>Math.PI)a-=Math.PI*2;while(a<-Math.PI)a+=Math.PI*2;let d=dist(i,player)*Math.cos(a),screen=(a/fov+.5)*W,ci=Math.floor(screen/W*cols);if(d<=.1||ci<0||ci>=cols||d>depth[ci]+.12)continue;let size=clamp(105/d,9,135);if(i.kind==='beacon')crystal(screen,H/2+size*.25,size*.42);else{let col=world.collected>=world.required?T.accent:T.alt;glow(screen,H/2,size,col);g.strokeStyle=col;g.lineWidth=4;g.strokeRect(screen-size*.35,H/2-size*.65,size*.7,size*1.3)}}
  line(W/2-7,H/2,W/2+7,H/2,T.light+'99');line(W/2,H/2-7,W/2,H/2+7,T.light+'99');
  // Automap makes navigation practical, including on touch devices.
  const s=7,mapX=W-15-grid.length*s,mapY=15;rounded(mapX-6,mapY-6,grid.length*s+12,grid.length*s+12,5,'#090e17c9');for(let y=0;y<grid.length;y++)for(let x=0;x<grid.length;x++)rect(mapX+x*s,mapY+y*s,s-1,s-1,grid[y][x]?'#385065':'#12212b');for(let i of items)if(!i.got)circle(mapX+i.x*s,mapY+i.y*s,2,T.accent);circle(mapX+world.exit.x*s,mapY+world.exit.y*s,2,T.alt);circle(mapX+player.x*s,mapY+player.y*s,3,T.light);line(mapX+player.x*s,mapY+player.y*s,mapX+(player.x+Math.cos(player.angle))*s,mapY+(player.y+Math.sin(player.angle))*s,T.light,2)
 }
 for(let p of particles){let x=p.x-(mode==='platform'?world.cam:0);g.globalAlpha=Math.min(1,p.life*2);circle(x,p.y,Math.max(1,p.life*5),p.c)}g.globalAlpha=1;
 let vignette=g.createRadialGradient(W/2,H*.48,H*.26,W/2,H*.48,W*.6);vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,'#060b18a0');rect(0,0,W,H,vignette);if(flash)rect(0,0,W,H,'#ff7960'+Math.floor(flash*450).toString(16).padStart(2,'0'));g.restore();
 let objective=mode==='platform'?world.collected+'/'+world.required+' crystals':mode==='arena'?world.kills+'/'+world.goal+' drones':mode==='space'?world.spawned-entities.length+'/'+world.goal+' cleared':mode==='sports'?world.scoreA+'–'+world.scoreB+' goals · '+Math.max(0,Math.ceil(world.clock))+'s':mode==='racing'?Math.min(100,Math.floor(world.distance/world.goal*100))+'% · '+Math.round(world.speed)+' km/h':world.collected+'/'+world.required+' beacons · '+Math.max(0,Math.ceil(world.battery))+'s energy';
 hud.textContent='Stage '+level+'/'+levels+'  ·  '+objective+'  ·  HP '+Math.ceil(hp)+'  ·  Score '+score;
}
let lastRenderedState='';
function loop(t){let dt=Math.min(.05,Math.max(0,(t-last)/1000||0));last=t;if(state==='play'){step(dt);pressed.clear()}if(state==='play'||frame===0||lastRenderedState!==state){render();lastRenderedState=state}frame++;requestAnimationFrame(loop)}
// Optional deterministic test hooks only when the explicit test flag is set.
if(globalThis.__RAPPFORGE_TEST__){globalThis.__RF_TEST_API__={start:()=>go.onclick(),step:(dt,input=[])=>{keys=new Set(input);pressed=new Set(input);step(dt)},render,info:()=>({state,level,score,hp,time,player:{...player},entities:entities.length,items:items.length,world}),advance}}
init();show(instructions[mode],'Start game');requestAnimationFrame(loop);
}
