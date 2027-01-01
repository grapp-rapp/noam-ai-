// Kept self-contained so the same source works in exported games and in workers.
export function createPaint(ctx){
 let c=ctx;
 const W=960,H=540,pi=Math.PI,tau=pi*2;
 const n=(v,f=0)=>Number.isFinite(+v)?Math.max(-1e8,Math.min(+v,1e8)):f,lim=(v,m=1)=>Math.max(0,Math.min(v,m));
 const size=(r,d=12)=>Math.max(.01,Math.min(Math.abs(n(r,d)),4096));
 const tint=(v,f='#65efff')=>{
  c.fillStyle=f;
  if(typeof v==='string')c.fillStyle=v;
  return c.fillStyle;
 };
 const rng=seed=>{
  let a=Number(seed)|0;
  a=Math.imul(a^(a>>>16),0x7feb352d);
  a=Math.imul(a^(a>>>15),0x846ca68b);
  a^=a>>>16;
  return ()=>((a=(Math.imul(1664525,a)+1013904223)>>>0)/4294967296);
 };
 // Keep the caller's current path intact, including across a paint failure.
 const scoped=fn=>(...args)=>{c.save();try{fn(...args)}finally{c.restore()}};
 const colors=(g,stops)=>{
  for(let i=0;i<stops.length;i++)g.addColorStop(i/(stops.length-1),stops[i]);
  return g
 };
 const linear=(x,y,u,v,...stops)=>colors(c.createLinearGradient(x,y,u,v),stops);
 const radial=(x,y,r,...stops)=>colors(c.createRadialGradient(x,y,0,x,y,r),stops);
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 const fill=(p,col)=>{c.fillStyle=col;c.fill(p)};
 const stroke=(p,col,w)=>{c.strokeStyle=col;c.lineWidth=w;c.stroke(p)};
 const oval=(x,y,w,h=w,rot=0)=>{
  const p=new Path2D();p.ellipse(x,y,w,h,rot,0,tau);return p
 };
 const shape=(...pts)=>{
  const p=new Path2D();p.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)p.lineTo(pts[i],pts[i+1]);
  p.closePath();return p
 };
 const lights=new Map();
 const halo=(x,y,r,col,strength=1)=>{
  c.save();c.globalAlpha*=strength;c.globalCompositeOperation='lighter';
  if(r>14&&typeof OffscreenCanvas==='function'){
   let light=lights.get(col);
   if(!light){
    light=new OffscreenCanvas(112,112);
    const b=light.getContext('2d'),g=b.createRadialGradient(56,56,0,56,56,56);
    g.addColorStop(0,col);g.addColorStop(1,'transparent');
    b.fillStyle=g;b.fillRect(0,0,112,112);
    if(lights.size>=12)lights.delete(lights.keys().next().value);
    lights.set(col,light)
   }
   c.drawImage(light,x-r,y-r,2*r,2*r)
  }else rect(x-r,y-r,2*r,2*r,radial(x,y,r,col,'transparent'));
  c.restore()
 };
 const spark=(x,y,r,col)=>{
  halo(x,y,r*1.4,col,.45);
  const b=r*.125;
  fill(shape(x-r,y,x-b,y-b,x,y-r*1.5,x+b,y-b,x+r,y,x+b,y+b,x,y+r*1.5,x-b,y+b),'#fff');
 };
 // Repaint scrolling scenery only after a strip leaves the viewport.
 // The one-entry cache for each layer also bounds memory for animated colors.
 const strips={};
 function strip(key,ink,top,base,height,z,draw){
  if(typeof OffscreenCanvas!=='function'){draw(z,W);return}
  const l=key==='sky'?0:Math.floor(z/192)*192;
  const y=Math.max(0,Math.min(H-1,Math.floor(top))),w=key==='sky'?W:W+192;
  const tag=ink+'|'+[y,base,height,l].join();
  let item=strips[key];
  if(!item||item.tag!==tag){
   if(!item||item.canvas.height!==H-y)item=strips[key]={canvas:new OffscreenCanvas(w,H-y)};
   const screen=c;
   c=item.canvas.getContext('2d');
   c.save();
   try{c.clearRect(0,0,w,H-y);c.translate(0,-y);draw(l,w);item.tag=tag}
   finally{c.restore();c=screen}
  }
  c.drawImage(item.canvas,z-l,0,W,H-y,0,y,W,H-y)
 }
 // A reusable grain field gives the large shapes detail at low cost.
 const random=rng(4527431),grain=Float32Array.from({length:65536},random);
 function clouds(x,y){
  const u=Math.floor(x),v=Math.floor(y);
  let dx=x-u,dy=y-v;
  dx*=dx*(3-2*dx);dy*=dy*(3-2*dy);
  const i=(u+v*237)&65535;
  return (grain[i]*(1-dx)+grain[(i+1)&65535]*dx)*(1-dy)+(grain[(i+237)&65535]*(1-dx)+grain[(i+238)&65535]*dx)*dy
 }
 function haze(x,y){
  let a=0;
  for(let j=0;j<6;j++){
   a+=(clouds(x,y)-.5)*[1,.63,.39,.27,.16,.1][j];
   const next=1.7*x-1.2*y;y=1.2*x+1.7*y;x=next
  }
  return a
 }
 let nebula,track=0;
 const wakes=[];
 const starField=()=>{
  if(typeof OffscreenCanvas!=='function')return;
  if(!nebula){
   nebula=new OffscreenCanvas(W/2,H/2);
   const b=nebula.getContext('2d'),image=b.createImageData(W/2,H/2);
   for(let y=0;y<H/2;y++)for(let x=0;x<W/2;x++){
    const v=haze(x/72,y/36),n=haze(x/52+45,y/18+v);
    const band=Math.max(0,1-Math.abs(y-173+x*.32+v*25)/88);
    const light=lim((v*.54+n*.36+.52)*band)**2;
    const w=y/270,k=4*(x+480*y);
    image.data[k]=light*(55+x*.26)+w**3*55;
    image.data[k+1]=light*50+10*w;
    image.data[k+2]=light*(160-x*.13)+45*w;
    image.data[k+3]=185
   }
   b.putImageData(image,0,0);
   const seed=rng(672);
   for(let j=0;j<1500;j++){
    const x=seed()*480,y=seed()*205;
    b.fillStyle=seed()<.55?'#c6e3ff':'#ffe2e6';
    b.globalAlpha=seed()**3*.75;
    b.fillRect(x,y,seed()*.65+.2,.5)
   }
  }
  c.save();c.globalCompositeOperation='screen';
  c.drawImage(nebula,0,0,W,H);
  c.restore()
 };
 const sky=scoped((topColor,bottomColor)=>{
  track=0;
  const hi=tint(topColor,'#060f2b'),lo=tint(bottomColor,'#554b9f');
  strip('sky',hi+lo,0,0,0,0,()=>{
  rect(0,0,W,H,linear(0,0,0,H,hi,lo));
  const night=/^#[0-9a-f]{6}$/i.test(hi)&&parseInt(hi.slice(1,3),16)+parseInt(hi.slice(3,5),16)+parseInt(hi.slice(5),16)<225;
  if(night){
  starField();
  rect(0,0,W,H,linear(0,50,0,495,'transparent','#28069b1d','#902dd346','#ff685d85','#f8bd65df'));
  c.save();c.translate(W*.54,420);c.scale(1,.37);
  halo(0,0,545,'#ff8e48',.58);c.restore();
  }
  rect(0,0,W,H,radial(W*.47,H*.6,655,'transparent','#0c04250a','#08021969'));
  });
 });
 const stars=scoped((count,seed,time)=>{
  const random=rng(n(seed,73)),alpha=c.globalAlpha,t=n(time);
  for(let i=0,N=lim(n(count,160),2000)|0;i<N;i++){
   const x=random()*W,y=random()*H,a=random(),sz=.75+a**6*1.35;
   const color=['#a7deff','#fff1c6','#e6e9ff','#a8fff1'][(random()*4)|0];
   c.globalAlpha=alpha*(.23+.52*a+.2*Math.sin(2.35*t+75*x));
   if(a>.973)spark(x,y,sz*1.9,color);
   else if(a>.895)halo(x,y,sz*2.8,color,.42);
   rect(x-sz*.5,y-sz*.5,sz,sz,color)
  }
 });
 const hills=scoped((y,height,color,scroll)=>{
  y=Math.max(-540,Math.min(1080,n(y,H)));height=size(height,160);scroll=n(scroll);
  const ink=tint(color,'#284678'),alpha=c.globalAlpha;
  for(let j=0;j<3;j++){
   c.globalAlpha=alpha*[.47,.68,1][j];
   strip('h'+j,ink,y-height-8,y,height,scroll*(.42+.29*j)+j*373,(z,width)=>{
   const noise=i=>{const a=Math.sin(i*126.171+137.347)*43758.545;return a-Math.floor(a)};
   const val=u=>{const k=Math.floor(u);return noise(k)+(noise(k+1)-noise(k))*(u-k)};
   const get=x=>{
    const u=(x+z)/156;
    return y-height*(.45-.164*j+val(u)*.35+val(u*3)*.11+val(u*10)*.055+val(u*43)*.024);
   };
   const p=new Path2D(),face=new Path2D(),edges=new Path2D();
   let x0=-6,y0=get(x0);
   p.moveTo(x0,H);p.lineTo(x0,y0);edges.moveTo(x0,y0);
   for(let i=0;i<width/6+2;i++){
    const x=x0+6,v=get(x);p.lineTo(x,v);edges.lineTo(x,v);
    if(v>y0){
     const run=height*.38*(.5+noise(x+z)*.5);
     face.moveTo(x0,y0);face.lineTo(x,v);
     face.lineTo(x+run,y0+run*1.8);face.lineTo(x0+run*.65,y0+run*1.45);face.closePath()
    }
    x0=x;y0=v;
   }
   p.lineTo(x0,H);p.closePath();
   fill(p,ink);
   const base=y-height*(1-.166*j);
   fill(p,linear(0,base,0,y+25,'#e8fdff22','#1b274526','#060819a8'));
   fill(face,linear(0,base,0,y,'#ffe6bd47','transparent','transparent'));
   stroke(edges,'#fcdfc346',1);
   });
  }
 });
 const city=scoped((y,height,color,scroll)=>{
  y=Math.max(-540,Math.min(1080,n(y,H)));height=size(height,205);scroll=n(scroll);
  const ink=tint(color,'#1c2355'),alpha=c.globalAlpha;

  const warm='#ffd188',cool='#9bfaff',accent='#ff577f';
  for(let j=0;j<3;j++){
   c.globalAlpha=alpha*[.42,.74,1][j];
   strip('c'+j,ink,y-height*1.35-30,y,height,scroll*(.36+.32*j),(shift,width)=>{
   const steel=linear(0,y-height,0,y,'#8bdfff32','transparent','#06051694');
   const cell=17+j*16;
   for(let i=-1;i<=Math.ceil(width/cell);i++){
    const seed=i+Math.floor(shift/cell),rand=rng(Math.imul(seed,2654435761)^j*198763);
    const x=Math.floor(i*cell-((shift%cell)+cell)%cell),w=Math.round(cell*(.68+rand()*.38));
    const h=Math.max(1,Math.floor(height*(.18+rand()*.78)*(1-j*.195))),v=y-h;
    const neon=rand()>.44?cool:rand()>.35?warm:accent;
    rect(x,v,w,h+1,ink);rect(x,v,w,h+1,steel);
    rect(x,v,1,h,'#ffdcb148');rect(x+w*.7,v,w*.3,h,'#01051c57');
    if(rand()<.57){
     const top=Math.round(h*(.06+rand()*.22));
     rect(x+w*.2,v-top,w*.6,top,ink);
     rect(x+w*.2,v-top,w*.6,1,'#b8f6ff99');
     if(rand()<.47){
      rect(x+w*.48,v-top-15,1,15,ink);
      rect(x+w*.48,v-top-16,1.5,2,accent);halo(x+w*.48,v-top-16,5,accent,.6)
     }
    }
    if(!j)continue;
    if(rand()>.65){
     rect(x+2,v+2,w-4,1.6,neon);
     rect(x+3,v+4,w-6,14,linear(0,v+2,0,v+18,neon,'transparent'));
    }
    const step=Math.max(6,Math.ceil(h/26));
    for(let t=v+7;t<y-4;t+=step){
     c.fillStyle=rand()>.76?warm:neon;
     c.globalAlpha=.15+rand()*.66;
     if(rand()>.86)c.fillRect(x+3,t,w*.62,1.4);
     else for(let a=3;a<w-4;a+=6)if(rand()>.67)c.fillRect(x+a,t,2.9,2);
    }
    c.globalAlpha=1;
    if(rand()>.72)rect(x+w-4,v+5,1.5,h*.42,neon)
   }
   });
  }
  if(y<H)strip('river',ink,y,y,height,scroll,(shift,width)=>{
   rect(0,y,width,H-y,ink);
   rect(0,y,width,H-y,linear(0,y,0,H,'#040e2366','#080f23bf','#02041ce3'));
   rect(0,y,width,1.1,'#d5fffd85');
   const rows=Math.ceil(Math.min(180,H-y));
   for(let i=-1;i<width/49+1;i++){
    const x=i*49-((shift%49)+49)%49,rand=rng(Math.imul(i+Math.floor(shift/49),2654435761)^397526);
    rand();rand();const neon=rand()>.44?cool:rand()>.35?warm:accent;
    for(let k=0;k<rows/5;k++){
     const dist=rand()**2,w=1+rand()*20;
     c.globalAlpha=(1-dist)*(.05+rand()*.52);
     rect(x+18-w/2+(rand()-.5)*(30+50*dist),y+2+dist*(H-y),w,1+dist*1.3,neon)
    }
   }
  });
 });
 const glow=scoped((x,y,r,color)=>halo(n(x),n(y),size(r,72),tint(color)));
 // Cache small repeated painted objects at high resolution. Leave the
 // caller's transforms and dynamic bloom/blending on the main canvas.
 const icons=new Map();
 function sprite(kind,ink,extent,draw){
  if(typeof OffscreenCanvas!=='function'){draw();return}
  const key=kind+ink;
  let canvas=icons.get(key);
  if(!canvas){
   const dim=2*extent;
   canvas=new OffscreenCanvas(dim,dim);
   const screen=c;
   c=canvas.getContext('2d');
   try{c.translate(extent,extent);draw()}finally{c=screen}
   if(icons.size>=14)icons.delete(icons.keys().next().value);
   icons.set(key,canvas)
  }
  c.drawImage(canvas,-extent,-extent)
 }
 const orb=scoped((x,y,r,color)=>{
  const col=tint(color);c.translate(n(x),n(y));c.scale(size(r)/100,size(r)/100);
  halo(0,0,195,col,.47);
  if(size(r)>=45&&typeof OffscreenCanvas==='function'){
   sprite('planet',col,108,()=>{
    const pixels=c.createImageData(216,216);
    for(let y=-100;y<=100;y++)for(let x=-100;x<=100;x++){
     const d=(x*x+y*y)/10000;
     if(d>1)continue;
     const z=Math.sqrt(1-d),u=Math.atan2(x,100*z)*2.33,v=Math.asin(y/100)*2.7;
     const terrain=haze(u+32,v+21),ridges=haze(u*6+12,v*7);
     const l=lim(z*.63-.0046*x-.0066*y+.26),edge=(1-z)**2;
     const ocean=lim(.5+(terrain+.06*ridges)*4),shade=(.4+.6*ocean+.19*ridges+.22*terrain);
     const light=lim(l*shade,1.2);
     const k=4*(x+108+(y+108)*216);
     pixels.data[k]=46+light*179+94*edge;
     pixels.data[k+1]=23+light*176+127*edge;
     pixels.data[k+2]=94+light*151+156*edge;
     pixels.data[k+3]=255
    }
    c.putImageData(pixels,0,0);
    const disk=oval(0,0,100);
    c.save();c.globalCompositeOperation='soft-light';c.globalAlpha=.53;fill(disk,col);c.restore();
    stroke(disk,linear(-84,-78,89,70,'#fff','#ffe1f1','#cc96ff70'),2.6);
   });
   return
  }
  sprite('orb',col,105,()=>{
  const disk=oval(0,0,100);
  fill(disk,radial(-36,-47,160,'#fff',col,col,'#110d37'));
  fill(disk,radial(20,28,127,'#1608238c','#02071d3d','#0002213d','#ffffff8c'));
  const crescent=new Path2D();crescent.arc(0,0,91,.38,2.24);
  stroke(crescent,linear(-70,75,98,30,'transparent',col,'#fff4'),7);
  stroke(disk,'#dcffffc2',3);
  fill(oval(-36,-51,34,15,-.54),'#ffffff77');
  spark(-43,-49,17,col)
  });
 });
 const gem=scoped((x,y,r,color)=>{
  const col=tint(color,'#75f3cb');
  c.translate(n(x),n(y));c.scale(size(r)/100,size(r)/100);
  halo(0,0,154,col,.62);
  sprite('gem',col,115,()=>{
  const outline=shape(0,-110,78,-38,74,38,0,108,-74,38,-78,-38);
  fill(outline,linear(-47,-90,47,77,'#fff',col,col,'#342751'));
  fill(shape(0,-110,39,-42,6,-55,-78,-38),'#ffffff95');
  fill(shape(0,-110,78,-38,39,-42),'#0b04384d');
  fill(shape(-78,-38,6,-55,-39,28),'#ffffff62');
  fill(shape(6,-55,39,-42,26,33,-39,28),'#08052f54');
  fill(shape(6,-55,39,-42,26,33),'#f9ffff80');
  fill(shape(78,-38,39,-42,26,33),'#FFFFFFb3');
  fill(shape(78,-38,74,38,26,33),'#020a4f3b');
  fill(shape(-78,-38,-74,38,-39,28),'#1902444d');
  fill(shape(-74,38,-39,28,0,108),'#06053988');
  fill(shape(74,38,26,33,0,108),'#ffffff48');
  fill(shape(-39,28,26,33,0,108),linear(-8,30,0,105,'#000439a8','#ffffff88'));
  stroke(outline,'#f2ffffaa',3);
  spark(-38,-67,29,col)
  });
 });
 const ship=scoped((x,y,r,color,angle)=>{
  if(typeof color==='number'&&angle===undefined){angle=color;color='#53ffce'}
  const col=tint(color);
  c.translate(n(x),n(y));c.rotate(n(angle));c.scale(size(r,30)/100,size(r,30)/100);
  halo(0,38,126,col,.39);
  c.save();c.globalCompositeOperation='lighter';
  for(const side of [-1,1]){
   const u=side*28;
   fill(shape(u-23,59,u+23,59,u,456),linear(0,56,0,456,'#ffffffdb',col,'transparent'));
   fill(shape(u-8,60,u+8,60,u,295),linear(0,50,0,295,'white','#fff0'));
  }
  c.restore();
  sprite('ship',col,141,()=>{
  const metal=linear(-8,-66,16,82,'#f4ffff','#b1cbe4','#677797','#293656');
  const engine=linear(0,47,0,145,'#fff',col,'transparent');
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   fill(shape(14,51,45,56,28,139),engine);halo(28,57,50,col,.58);
   fill(shape(19,58,38,58,28,109),'#f3ffffdf');
   const wing=shape(12,-49,77,16,88,-3,98,83,53,58,14,48);
   fill(wing,'#10172e');stroke(wing,'#071322',5);
   fill(shape(18,-35,79,24,89,66,24,32),metal);
   fill(shape(32,0,84,43,87,54,31,14),col);
   fill(shape(8,-45,77,19,80,25,24,-15),'#ffffffa9');
   fill(shape(79,21,88,-3,90,47),col);
   fill(shape(80,20,87,12,95,68,90,59),'#ebf7ffba');
   fill(shape(13,41,45,40,43,60,15,60),'#0a1627');
   rect(18,54,22,4,col);rect(22,56,14,3,'#fafaff');
   fill(shape(22,-24,39,-13,49,35,32,62,17,31),metal);
   fill(shape(37,11,48,35,33,62,35,33),'#172337');
   fill(shape(44,19,48,34,43,38,41,23),col);
   for(let a=0;a<3;a++)rect(25,22+a*6,10,3,'#1d3153');
   spark(88,8,6,col);
   c.restore()
  }
  const hull=shape(0,-109,18,-55,30,12,14,64,-14,64,-30,12,-18,-55);
  fill(hull,linear(-28,0,28,0,'#476181','#dddfee','#fff','#b7c7da','#294060'));
  stroke(hull,'#e6faff81',2);
  fill(shape(0,-105,7,-66,0,-57,-7,-66),col);
  fill(shape(-28,12,0,44,28,12,14,64,-14,64),'#172941');
  fill(shape(0,-50,17,-21,14,5,0,23,-14,5,-17,-21),'#0b1429');
  fill(shape(0,-44,13,-19,9,0,0,11,-9,0,-13,-19),linear(0,-42,0,12,'#fff',col,'#082437','#03081c'));
  fill(shape(-10,-19,0,-42,-5,-20,-8,0),'#f3ffffb8');
  fill(shape(-11,39,0,48,11,39,0,57),col);
  halo(0,56,32,col,.68)
  });
 });
 const trail=scoped((x,y,dx,dy,r,color)=>{
  const col=tint(color),w=size(r,4),len=Math.hypot(n(dx),n(dy));
  // Layer a fading motion trail behind short emitters. Ignore teleport jumps.
  const slot=track++%24;
  const points=wakes[slot]??=[];
  if(points.length&&(points[0].color!==col||Math.hypot(x-points[0].x,y-points[0].y)>180))points.length=0;
  points.unshift({x:n(x),y:n(y),color:col});points.length=Math.min(17,points.length);
  const alpha=c.globalAlpha;
  c.globalCompositeOperation='lighter';
  if(len<45&&points.length>1){
   for(let i=1;i<points.length;i++){
    const p=points[i],f=1-i/points.length;
    c.globalAlpha=alpha*.54*f*f;
    if(Math.hypot(x-p.x,y-p.y)<2)continue;
    halo(p.x,p.y,w*f*1.5,col,.65);
    fill(oval(p.x,p.y,w*f*.32),col);
    rect(p.x+Math.sin(i*87)*w*(1-f),p.y+Math.cos(i*99)*w,i%3+1,1.5,'#fff8')
   }
  }
  c.globalAlpha=alpha;
  c.translate(n(x),n(y));c.rotate(Math.atan2(n(dy),n(dx)));
  if(len>.01){
   const width=Math.min(w,len*.24);
   fill(shape(0,-width,len,0,0,width),linear(0,0,len,0,col,'transparent'));
   fill(shape(0,-width*.4,len*.67,0,0,width*.4),linear(0,0,len*.67,0,'#fff','transparent'));
  }
  halo(0,0,w*2.5,col,.42);
  if(len>w*.75){fill(oval(0,0,w*.42),radial(0,0,w*.42,'white',col))}
 });
 const ring=scoped((x,y,r,color,width)=>{
  const p=oval(n(x),n(y),size(r)),col=tint(color),w=size(width,2);
  c.globalCompositeOperation='lighter';
  c.globalAlpha*=.12;stroke(p,col,w*5);stroke(p,col,w*2.7);
  c.globalAlpha*=8;stroke(p,col,w);stroke(p,'#ffffffba',w*.35)
 });
 const burst=scoped((x,y,r,color,progress)=>{
  const p=lim(n(progress,.45)),u=1-(1-p)**3,R=size(r,60),col=tint(color,'#ffab44');
  if(p>=1)return;
  c.translate(n(x),n(y));c.globalAlpha*=1-p;
  c.globalCompositeOperation='lighter';
  halo(0,0,R*(.28+.44*u),col,.9-p*.9);
  const rand=rng(177);
  for(let i=0;i<22;i++){
   const a=i*2.4+rand()*.28,d=R*(.29+.71*rand()),m=d*u;
   const x1=Math.sin(a),y1=Math.cos(a);
   const path=new Path2D();path.moveTo(m*x1,m*y1);
   const tail=m*Math.pow(u,rand()*.72+.3);
   path.lineTo(x1*tail,y1*tail);stroke(path,rand()<.33?'#fff5c0':col,1+2*rand());
   if(i%4===0)spark(x1*m,y1*m,3,col)
  }
 });
 const text=scoped((value,x,y,size,color)=>{
  c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.max(1,n(size,22))+'px system-ui,sans-serif';
  c.fillStyle=tint(color,'#fff');c.fillText(String(value??''),n(x),n(y))
 });
 const box=scoped((x,y,w,h,color,radius)=>{
  const p=new Path2D();
  p.roundRect(n(x),n(y),n(w,80),n(h,40),lim(n(radius,6),2048));
  fill(p,tint(color,'#132342'))
 });
 return {sky,stars,hills,city,glow,orb,gem,ship,trail,ring,burst,text,box}
}
