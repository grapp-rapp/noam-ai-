// Portable canvas effects. These consume render state only and never change
// movement, collisions, timing, score, input or any other game rule.
export function scenery(kind,visual,rnd){
 const W=600,H=400,tau=2*Math.PI;
 const layer=()=>{const e=document.createElement('canvas');e.width=W;e.height=H;return e.getContext('2d')};
 const back=layer(),city=kind==='city',forest=kind==='forest';
 const particles=[];
 let lastScore,lastLives,prevTime=0;
 function glow(c,x,y,r,center,edge){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,center);g.addColorStop(1,edge);
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
 }
 function path(c,pts,fill){
  c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);c.closePath();c.fillStyle=fill;c.fill()
 }
 function line(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 if(city||forest){
  const sky=back.createLinearGradient(0,0,0,400);
  (forest?['#050f26','#13516a','#70c0be','#234e62','#071522']:['#170934','#512c88','#ea6e98','#6d306e','#100e26']).forEach((col,i)=>sky.addColorStop(i/4,col));
  line(back,0,0,W,H,sky);
  const mx=forest?405:158,my=125;
  glow(back,mx,my,160,forest?'#b9fffda1':'#ffbc8edb','#ffd1a900');
  back.save();back.beginPath();back.arc(mx,my,37,0,tau);back.clip();
  line(back,mx-37,my-37,74,74,forest?'#c7ffec':'#ffd9b3');
  for(let i=0;i<34;i++){
   back.beginPath();back.arc(mx+rnd()*70-35,my+rnd()*70-35,1+7*rnd(),0,tau);
   back.fillStyle='#47648c14';back.fill()
  }back.restore();
  for(let i=0;i<84;i++){const y=50+rnd()*135;line(back,rnd()*610-55,y,rnd()*115,1+rnd()*4,'#fff1e512')}
  for(let j=0;j<4;j++){
   const base=189+30*j;
   const ink=(forest?['#2e7085','#1e5366','#143850','#09263c']:['#a04e82','#593771','#2c2350','#161435'])[j];
   const ridge=x=>base-28*Math.sin(.013*x+j*5)-9*Math.cos(.047*x+j*13)-Math.abs(x-300)*.08;
   if(forest){
    for(let x=0;x<W;x+=2)line(back,x,ridge(x)-rnd()*3,2,200,ink);
    for(let k=0;k<175;k++){
     const x=rnd()*W,y=ridge(x)+4,h=(8+rnd()*34)*(j+1)/2.7;
     for(let t=0;t<4;t++){
      const w=h*(.06+.041*t),p=y-h+t*h*.21;
      path(back,[[x,p],[x-w,p+h*.45],[x+w,p+h*.45]],ink)
     }
    }
   }else{
    for(let x=-20;x<W;){
     const w=Math.floor(9+rnd()*25),y=base-Math.floor(rnd()*65)-25*Math.abs(x-300)/300;
     line(back,x,y,w,265,ink);line(back,x,y,1,120,'#ffc2df47');
     if(rnd()>.54){line(back,x+w/2,y-20,1,20,ink);line(back,x+w/2,y-21,2,2,'#feafcc')}
     for(let a=x+3;a<x+w-2;a+=5)for(let b=y+5;b<291;b+=7)if(rnd()>.6)line(back,a,b,2,3,rnd()>.5?'#fdcc9f94':'#96edff6e');
     x+=w+rnd()*2
    }
   }
  }
  const water=back.createLinearGradient(0,290,0,400);water.addColorStop(0,forest?'#2f7081':'#6e3974');water.addColorStop(1,'#081223');
  line(back,0,291,W,109,water);
  for(let i=0;i<770;i++){
   let x=rnd()*W,y=rnd()*108;
   if(i%3===0)x=mx+(.5-rnd())*(25+y);
   line(back,x,y+291,1+rnd()*22,1,i%3===0?(forest?'#afffe166':'#ffe7c463'):'#ffcfec1b')
  }
  const mask=back.createRadialGradient(300,195,75,300,200,360);
  mask.addColorStop(0,'#04062529');mask.addColorStop(1,'#040819c4');line(back,0,0,600,400,mask)
 }
 function landscape(c,t){
  if(!(city||forest))return false;
  c.drawImage(back.canvas,0,0);
  for(let i=0;i<65;i++){
   const x=(i*113+t*7)%600,y=23+(i*91)%345+4*Math.sin(t+i*.15);
   c.globalAlpha=.45+.38*Math.cos(t*2+i);
   if(forest&&i%4===0)glow(c,x,y,5,'#d4ff78ba','#d4ff7800');
   line(c,x,y,1.7,1.7,forest?'#e9ffd6':'#ffdcea')
  }
  c.globalAlpha=1;
  for(let i=0;i<17;i++){
   const y=294+i*5.5;
   line(c,((i*115+t*(4+i*.5))%640)-20,y,9+Math.sin(t+i)*4,.8,'#98fdff48')
  }
  return true
 }
 function accents(c,s,t){
  if(!visual)return;
  const x=visual.vertical?s.drop:s.x,y=visual.vertical?s.y:s.enemyY;
  if(!Number.isFinite(x+y))return;
  c.save();
  if(visual.subject==='stars'){
   c.translate(x,y);c.rotate(t*1.6);
   glow(c,0,0,33,'#ffe588b0','#ff790000');
   for(let j=0;j<10;j++){
    const a=j*tau/10,b=a+tau/10,r=j%2?10:21,h=j%2?21:10;
    path(c,[[0,0],[Math.cos(a)*r,Math.sin(a)*r],[Math.cos(b)*h,Math.sin(b)*h]],j%2?'#ffbb38':'#ffefa0')
   }
   glow(c,0,0,8,'#fff','#fffff500')
  }else{
   glow(c,x-4,y-5,9,'#fffffff0','#ffffff00');
   glow(c,x,y,24,visual.avoid?'#ff4a7338':'#ffdf5340','#ffffff00')
  }
  c.restore();
  if(visual.basket){
   c.save();c.translate(s.x,370);
   path(c,[[-35,1],[-28,19],[28,19],[35,1]],'#885035');
   path(c,[[-30,2],[-25,16],[24,16],[30,2]],'#cb7542');
   for(let i=-22;i<28;i+=8)line(c,i,3,4,13,'#f8b25e');
   line(c,-30,8,60,3,'#a4562e');line(c,-29,8,58,1,'#ffcf6e');
   line(c,-36,-1,72,5,'#ffcb68');line(c,-34,-1,68,1,'#fff7cf');c.restore()
  }
  if(lastScore!=null&&(s.score>lastScore||s.lives<lastLives)){
   for(let i=0;i<18;i++){
    const a=rnd()*tau,d=30+rnd()*130;
    particles.push({x:visual.vertical?s.x:70,y:visual.vertical?367:s.y,vx:Math.cos(a)*d,vy:Math.sin(a)*d-64,ttl:.65,col:s.score>lastScore?'#ffed9a':'#ff5079'})
   }
  }
  lastScore=s.score;lastLives=s.lives;
  const dt=Math.min(.05,t-prevTime);prevTime=t;
  for(let i=particles.length-1;i>=0;i--){
   const p=particles[i];p.ttl-=dt;if(p.ttl<=0){particles.splice(i,1);continue}
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=195*dt;c.globalAlpha=p.ttl/.65;
   line(c,p.x,p.y,3,3,p.col)
  }
  c.globalAlpha=1
 }
 return {landscape,accents,reset(){lastScore=lastLives=undefined;particles.length=0}}
}
