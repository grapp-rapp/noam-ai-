// All functions are exported as source with each game, so index.html also
// works from disk. Scene collection runs independently of graphics hardware.
export function scene3D(render,state,time){
 const items=[],frame={items,theme:'sunset',distance:time*20,t:time};
 function number(x,defaultValue){
  if(x==null)return defaultValue;
  if(!Number.isFinite(+x))throw Error('Use finite numbers for every 3D coordinate.');
  return Math.max(-1000000,Math.min(1000000,+x))
 }
 const api={
  world(theme,meters){
   frame.theme=['sunset','lagoon','aurora','road','nightroad'].includes(theme)?theme:'sunset';
   frame.distance=number(meters,frame.distance)
  },
  camera(x,y,z){frame.eye=[number(x,0),number(y,4),number(z,7)]},
  box(x,y,z,w,h,d,color){
   if(items.length>=150)throw Error('Limit the scene to 150 visible objects.');
   items.push({kind:'box',x:number(x,0),y:number(y,1),z:number(z,0),size:1,dimensions:[number(w,1),number(h,1),number(d,1)],color:typeof color==='string'&&/^#[a-f0-9]{6}$/i.test(color)?color:'#508abb',yaw:0,pitch:0,roll:0})
  }
 };
 for(const kind of ['jet','rover','rock','ring','gem','pine','tower']){
  api[kind]=(x,y,z,size,yaw,pitch,roll)=>{
   if(items.length>=150)throw Error('Limit the scene to 150 visible objects.');
   if([x,y,z].some(q=>q==null))throw Error('Missing '+kind+' coordinate. Check the property names in startGame.');
   items.push({kind,x:number(x,0),y:number(y,1),z:number(z,0),size:Math.max(.01,number(size,1)),yaw:number(yaw,0),pitch:number(pitch,0),roll:number(roll,0)})
  }
 }
 render(api,state,time);
 if(!items.length)throw Error('The scene is empty. Use a.jet, a.rover, a.gem or a.box in draw(a,s,t).');
 return frame
}
export function createWorld(canvas){
 const W=1280,H=720,focus=1.89,horizon=.355;
 const models=makeMeshes(),{sin,cos,max,min,sqrt,abs,floor,PI}=Math,tau=2*PI;
 const clamp=x=>max(0,min(1,x)),fract=x=>x-floor(x);
 const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const lerp=(a,b,k)=>a+(b-a)*k,mix=(a,b,k)=>a.map((x,i)=>lerp(x,b[i],k));
 const rgb=(v,a=1)=>'rgba('+v.map(x=>Math.round(clamp(x)*255)).join(',')+','+a+')';
 const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
 function layer(id){
  const c=document.createElement('canvas');c.id=id;c.width=W;c.height=H;
  c.style.cssText='position:absolute;inset:0;pointer-events:none;width:100%;height:100%';
  return c
 }
 canvas.width=W;canvas.height=H;
 const sky=layer('scenery'),fx=layer('light');
 canvas.before(sky);canvas.after(fx);
 canvas.style.position='relative';
 const bg=sky.getContext('2d',{alpha:false}),overlay=fx.getContext('2d');
 const settings={
  sunset:['#231a66','#9951a5','#ff8e74','#ffdaa0','#ffcfaa','#0a264a','#993b52','#ffe2c9'],
  lagoon:['#095198','#299dda','#81d3ea','#ffebc5','#ecfaff','#087b90','#206b80','#ffffd9'],
  aurora:['#070829','#1a2567','#723b91','#f791ac','#f6cfea','#131d57','#3e3677','#dcfaff'],
  road:['#162963','#795291','#ff7963','#ffecb5','#fed5ac','#29283a','#783744','#ffe0b4'],
  nightroad:['#040d2b','#11316b','#5058b4','#f77f9e','#fbd0ed','#1c1a35','#37356f','#bdffff']
 };
 let rand=rng(41293);
 const seeds=Float32Array.from({length:65536},rand);
 function noise2(x,y){
  let a=floor(x),b=floor(y),i=(a+241*b)&65535;
  x-=a;y-=b;x*=x*(3-2*x);y*=y*(3-2*y);
  return lerp(lerp(seeds[i],seeds[(i+1)&65535],x),lerp(seeds[(i+241)&65535],seeds[(i+242)&65535],x),y)
 }
 function noise(x,y){
  let a=0,b=.49;
  for(let i=0;i<6;i++){
   a+=noise2(x,y)*b;b*=.529;
   const w=x*1.76-y*1.13;y=x*1.13+y*1.76;x=w
  }
  return a
 }
 function path(c,pts,col,closed=true){
  c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  if(closed){c.closePath();c.fillStyle=col;c.fill()}else{c.strokeStyle=col;c.stroke()}
 }
 function glow(c,x,y,r,color,alpha=1){
  if(r<.3||r>5000)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rgb(color,alpha));g.addColorStop(.28,rgb(color,alpha*.36));g.addColorStop(1,rgb(color,0));
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 let last='',skyColor,water,haze,sun,night,road;
 function atmosphere(theme){
  if(last===theme)return;
  last=theme;const p=settings[theme];rand=rng(23345);
  night=theme==='aurora'||theme==='nightroad';road=theme.includes('road');
  [skyColor,water,haze,sun]=p.slice(4).map(hex);
  const sy=H*horizon,sx=W*.585,cy=sy-(night?115:theme==='lagoon'?155:81);
  const grd=bg.createLinearGradient(0,0,0,sy);
  for(const [i,stop] of [0,.42,.8,1].entries())grd.addColorStop(stop,p[i]);
  bg.fillStyle=grd;bg.fillRect(0,0,W,H);
  if(night){
   for(let i=0;i<700;i++){bg.fillStyle=rgb([1,1,1],rand()*.88);bg.fillRect(rand()*W,rand()*sy,rand()*1.8,1)}
  }
  bg.save();bg.globalCompositeOperation='screen';
  glow(bg,sx,cy,285,sun,night?.2:.64);glow(bg,sx,cy,115,[1,.7,.33],night?.1:.8);
  bg.restore();bg.fillStyle=p[7];bg.beginPath();bg.arc(sx,cy,night?39:37,0,tau);bg.fill();
  const cloud=bg.createImageData(W,Math.ceil(sy)),cl=cloud.data;
  for(let y=0;y<sy;y++)for(let x=0;x<W;x++){
   const u=x/W,v=y/sy,k=(y*W+x)*4;
   const q=noise(u*5,v*4+1.2),r=noise(u*7+47,14*v+q*1.5);
   const sunlit=clamp(1-abs(x-sx)/540),light=clamp((.7*q+.3*r-.46)*9);
   if(night){
    const line=sin(7*u+1.6*q)*.19+.38+.05*sin(27*u)+.06*q;
    const b=max(0,1-(line-v)*2.2)*clamp((line-v+.03)*11)*(.2+noise2(120*u,1)*.8);
    cl[k]=75;cl[k+1]=248;cl[k+2]=236;cl[k+3]=b*155
   }else{
    cl[k]=130+115*sunlit+v*100;cl[k+1]=71+88*sunlit+v*74;cl[k+2]=138+v*26+60*sunlit;
    if(theme==='lagoon'){cl[k]=235;cl[k+1]=251;cl[k+2]=255}
    cl[k+3]=175*light*clamp((.945-v)*9)*clamp((r-.28)*3)
   }
  }
  const tmp=document.createElement('canvas');tmp.width=W;tmp.height=cloud.height;
  tmp.getContext('2d').putImageData(cloud,0,0);bg.drawImage(tmp,0,0);
  for(let j=0;j<4;j++){
   let pts=[0,sy+3];
   for(let x=0;x<=W;x+=3){
    const u=x/W,ht=(.36+abs(u-.52)*1.65)*(118-j*21);
    pts.push(x,sy+1-ht*(.12+noise(x*.004,61+j*5)**1.65+noise(x*.027,57+j*4)*.27))
   }
   pts.push(W,sy+3);path(bg,pts,rgb(mix(haze,skyColor,.74-.14*j)))
  }
  bg.save();bg.globalCompositeOperation='screen';glow(bg,sx,cy,215,[1,.57,.23],night?.07:.42);bg.restore()
 }
 function tri(a,b,c,d,col,em=0){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
  const i=y*w-z*v,j=z*u-x*w,k=x*v-y*u,m=1/(sqrt(i*i+j*j+k*k)||1);
  for(const t of [a,b,c])d.push(...t,i*m,j*m,k*m,...col,em)
 }
 function cube(){
  const d=[];
  for(let i=0;i<3;i++)for(const s of [-.5,.5]){
   const point=(u,v)=>{const p=[];p[i]=s;p[(i+1)%3]=u;p[(i+2)%3]=v;return p};
   let [a,b,c,e]=[point(-.5,-.5),point(s<0?-.5:.5,s<0?.5:-.5),point(.5,.5),point(s<0?.5:-.5,s<0?-.5:.5)];
   tri(a,b,c,d,[1,1,1]);tri(a,c,e,d,[1,1,1])
  }
  return d
 }
 models.box=cube();
 function island(id){
  const mesh=[],rand=rng(2013+id*500),N=30;
  const profiles=Array.from({length:N},(_,j)=>{
   const a=tau*j/N;
   return [cos(a),sin(a),rand()*.21+.81,rand()*.26+.81]
  });
  const levels=[[-.08,1.13],[.015,1.07],[.06,.93],[.19,.89],[.46,.69],[.64,.64],[.94,.3],[1,.03]];
  const fields=levels.map(([y,r],j)=>profiles.map(([x,z,u,v])=>[x*r*u+(y*.16),y*v*(j>2?.86+.25*rand():1),z*r*u+.15*y]));
  const palette=['#455f63','#ffe1a6','#56404d','#684954','#473b51','#35574a','#61945b'].map(hex);
  for(let j=0;j<levels.length-1;j++)for(let i=0;i<N;i++){
   const a=fields[j],b=fields[j+1],n=(i+1)%N;
   const col=palette[j].map(v=>v*(.76+.36*rand()));
   tri(a[i],b[i],a[n],mesh,col);tri(a[n],b[i],b[n],mesh,col);
  }
  for(let i=0;i<46;i++){
   const [x,y,z]=fields[i%3===0?4:6][floor(rand()*N)],h=.06+.15*rand();
   for(let k=0;k<5;k++){
    const q=k*tau/5,w=(k+1)*tau/5;
    tri([x+cos(q)*h*.38,y-.03,z+sin(q)*h*.38],[x,y+h,z],[x+cos(w)*h*.38,y-.03,z+sin(w)*h*.38],mesh,[.076,.24+.18*rand(),.19])
   }
  }
  return mesh
 }
 for(let i=0;i<4;i++)models['isle'+i]=island(i);
 let eye=[0,4.2,6.35],bank=0,lastX=0,lastT=0;
 function point(x,y,z){
  const depth=eye[2]-z;
  if(depth<.15)return null;
  const f=H*focus*.5/depth;
  return [W*.5+(x-eye[0])*f,H*horizon-(y-eye[1])*f,f]
 }
 function matrix(yaw,pitch,roll){
  const y=cos(yaw),u=sin(yaw),p=cos(pitch),v=sin(pitch),r=cos(roll),w=sin(roll);
  return [y*r+u*v*w,p*w,y*v*w-u*r,u*v*r-y*w,p*r,y*v*r+u*w,u*p,-v,y*p]
 }
 function transform(m,x,y,z){return [x*m[0]+y*m[3]+z*m[6],x*m[1]+y*m[4]+z*m[7],x*m[2]+y*m[5]+z*m[8]]}
 const one=[1,1,1],identity=matrix(0,0,0);
 function geometry(frame){
  const batch=[],distance=frame.distance;
  const hero=frame.items.find(v=>v.kind==='jet'||v.kind==='rover');
  const x=hero?.x||0;
  const dt=frame.t-lastT;
  if(dt>0&&dt<.15)bank=lerp(bank,clamp(.5-(x-lastX)/dt*.042)*1.35-.675,1-Math.exp(-dt*12));else if(dt<0)bank=0;
  lastX=x;lastT=frame.t;
  eye=frame.eye||[x*.56,road?2.7:4.12,road?5.25:6.3];
  if(!frame.eye&&hero)eye[1]+=max(-.55,min(8,(hero.y-(road?.5:2))*.65));
  const layerNight=night?[.43,.47,.75]:one;
  for(let side of [-1,1])for(let i=-1;i<9;i++){
   const k=i+floor(distance/31),id=((k*side%4)+4)%4;
   const seed=fract(sin(8426*(k*4+side))*37261);
   const z=distance-31*k-14*side;
   const r=9+seed*10;
   if(z-r>8||z< -194)continue;
   const x=(r+8+4*seed)*side;
   batch.push(['isle'+id,[x,-.15,z],[r,6+seed*20,12+seed*7],identity,layerNight]);
   if(road){
    const x=side*6.65;
    batch.push(['box',[x,.45,z],[.18,.24,31.2],identity,night?[.35,.86,1]:[.72,.66,.67]]);
    if(z<6)batch.push([id%2?'tower':'pine',[side*9,2.2,z],[2.5,3.1,2.5],identity,layerNight])
   }
  }
  for(const o of frame.items){
   const r=o.size;
   const lean=o.kind==='jet'?bank:0;
   batch.push([o.kind,[o.x,o.y,o.z],o.dimensions||[r,r,r],matrix(o.yaw,o.pitch,o.roll+lean),o.color?hex(o.color):one,o]);
  }
  return batch
 }
 
 const meshVertex=`
 attribute vec3 p,n,col;
 attribute float emit;
 uniform mat3 rot;
 uniform vec3 pos,eye,size,tint;
 varying vec3 vNormal,vCol,vWorld;
 varying float vEmit;
 void main(){
  vWorld=rot*(p*size)+pos;
  vec3 v=vWorld-eye;
  float dist=-v.z;
  gl_Position=vec4(v.x*1.063125,v.y*1.89+0.29*dist,dist*1.0015-0.32,dist);
  vNormal=rot*normalize(n/size);vCol=col*tint;vEmit=emit;
 }`;
 const meshFrag=`
 precision highp float;
 uniform vec3 fog,eye,sun;
 uniform float island;
 varying vec3 vNormal,vCol,vWorld;
 varying float vEmit;
 void main(){
  vec3 N=normalize(vNormal),L=normalize(vec3(.55,.57,-.61)),V=normalize(eye-vWorld);
  float d=length(eye-vWorld);
  float diffuse=max(0.,dot(N,L)),sky=.5+.5*N.y;
  vec3 base=vCol*(vec3(.4,.37,.51)+sky*vec3(.34,.46,.5)+sun*diffuse*.59);
  vec3 H=normalize(V+L);
  float rim=pow(1.-abs(dot(N,V)),3.);
  base+=sun*(pow(max(0.,dot(N,H)),36.)*.76+rim*.16)*(1.-island);
  base+=vec3(.38,.7,1.)*max(0.,dot(N,normalize(vec3(-.8,.52,.34))))*.16;
  if(island>.5){
    if(vWorld.y<0.) discard;
    base*=.75+.29*smoothstep(.1,5.,vWorld.y);
    float rock=sin(vWorld.y*3.+vWorld.x*.8+sin(vWorld.z*.8)*.55);
    base+=vec3(.07,.041,.042)*smoothstep(.27,.93,rock)*(.8-abs(N.y)*.76);
    base+=sun*.08*smoothstep(5.,13.,vWorld.y);
    base+=vec3(.58,.79,.83)*(1.-smoothstep(0.,.24,vWorld.y));
  }
  base=mix(base,vCol*1.23+vec3(.09,.09,.12),min(vEmit,1.));
  gl_FragColor=vec4(mix(base,fog,smoothstep(8.,193.,d)*.91),1.);
 }`;
 const waterVertex=`attribute vec2 corner;varying vec2 xy;
 void main(){xy=corner;gl_Position=vec4(corner,.99999,1.);}`;
 const waterFrag=`
 precision highp float;
 varying vec2 xy;
 uniform float travel,time,road,dark;
 uniform vec3 water,light,sky,eye;
 uniform sampler2D tex;
 void main(){
  float h=.29-xy.y;
  if(h<.0005)discard;
  float depth=1.89*eye.y/h;
  vec2 g=vec2(eye.x+depth*xy.x/1.063125, depth-eye.z+travel);
  float x=abs(g.x),fog=smoothstep(9.,156.,depth);
  vec3 c;
  if(road>.5){
    vec3 q=texture2D(tex,g*.4).rgb;
    c=mix(water,vec3(.15,.16,.21),.7)+.091*(q.r-.5);
    c+=light*.085*pow(max(0.,1.-abs(x-2.)*.47),3.);
    float line=(1.-smoothstep(.044,.09,abs(x-2.)))*step(.53,fract(g.y*.14));
    line+=1.-smoothstep(.06,.105,abs(x-5.4));
    c=mix(c,vec3(.93,.9,.74),min(1.,line));
    if(x>5.55)c=mix(vec3(.88,.22,.1),vec3(.9),step(.5,fract(g.y*.28)));
    if(x>6.)c=water*.53+q.g*.07;
    if(dark>.5)c+=vec3(.04,.71,1.)*exp(-abs(x-5.7)*4.)*.8;
  }else{
    vec2 uv=g*vec2(.056,.13);
    vec3 q=texture2D(tex,uv*.32+vec2(.01,.031)*time).rgb;
    vec3 p=texture2D(tex,uv+q.rr*.038-vec2(.025,.04)*time).rgb;
    float wave=(q.g-.49)*.57+(p.r-.52)*.44+(p.b-.5)*.21;
    float fres=pow(1.-clamp(h*.43,0.,1.),4.);
    c=mix(water,sky*.78,.05+.6*fres);
    c+=vec3(.09,.21,.24)*wave;
    c+=vec3(.01,.23,.2)*exp(-abs(x-9.)*.42)*(1.-dark);
    float shine=exp(-abs(xy.x-.17+wave*.13)*6.6);
    c+=light*shine*(.28+wave*.74+.22*fres);
    c+=light*shine*smoothstep(.14,.23,wave)*1.36;
    c+=vec3(.26,.39,.45)*smoothstep(.24,.31,wave);
    c*=1.-smoothstep(6.,14.,x)*.31;
  }
  gl_FragColor=vec4(mix(c,sky,fog*.94),1.);
 }`;
 function gpu(gl){
  const program=(vert,frag)=>{
   const pr=gl.createProgram();
   for(const [kind,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
    const sh=gl.createShader(kind);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(pr,sh)
   }
   gl.linkProgram(pr);
   if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
   const cache={};const loc=k=>cache[k]??=gl.getUniformLocation(pr,k);
   return {use:()=>gl.useProgram(pr),num:(k,n)=>gl.uniform1f(loc(k),n),vec:(k,v)=>gl.uniform3fv(loc(k),v),mat:(k,m)=>gl.uniformMatrix3fv(loc(k),false,m),
    attr(name,length,stride,off){const i=gl.getAttribLocation(pr,name);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,length,gl.FLOAT,false,stride,off)}}
  };
  const sea=program(waterVertex,waterFrag),shape=program(meshVertex,meshFrag);
  function buf(list){
   const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(list),gl.STATIC_DRAW);return b
  }
  const quad=buf([-1,-1,1,-1,-1,1,1,1]),buffers={};let all=[];
  for(const [key,vs] of Object.entries(models)){
   buffers[key]=[all.length/10,vs.length/10];
   for(const v of vs)all.push(v)
  }
  const meshes=buf(all),tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  const noiseTex=new Uint8Array(256*256*4);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const k=4*(y*256+x);
   noiseTex[k]=255*noise2(x/5,y/5);noiseTex[k+1]=255*noise2(x/13,y/14);noiseTex[k+2]=255*seeds[k/4];noiseTex[k+3]=255
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,noiseTex);
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  return (frame,batch)=>{
   gl.viewport(0,0,canvas.width,canvas.height);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.disable(gl.DEPTH_TEST);
   sea.use();gl.bindBuffer(gl.ARRAY_BUFFER,quad);sea.attr('corner',2,0,0);
   sea.num('travel',frame.distance);sea.num('time',frame.t);sea.num('road',+road);sea.num('dark',+night);
   sea.vec('eye',eye);sea.vec('sky',skyColor);sea.vec('water',water);sea.vec('light',sun);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   gl.enable(gl.DEPTH_TEST);
   shape.use();shape.vec('eye',eye);shape.vec('fog',skyColor);shape.vec('sun',sun);
   gl.bindBuffer(gl.ARRAY_BUFFER,meshes);
   shape.attr('p',3,40,0);shape.attr('n',3,40,12);shape.attr('col',3,40,24);shape.attr('emit',1,40,36);
   for(const [id,pos,size,rot,tint] of batch){
    shape.vec('pos',pos);shape.vec('size',size);shape.mat('rot',rot);shape.vec('tint',tint);shape.num('island',+id.startsWith('isle'));
    gl.drawArrays(gl.TRIANGLES,...buffers[id])
   }
  }
 }
 // CPU path projects the same world triangles and sorts them back to front.
 function cpu(c){
  const rows=Array.from({length:720},(_,i)=>[fract(sin(i*1773)*44071),fract(sin(i*3147)*42392)]);
  return (frame,batch)=>{
   c.clearRect(0,0,W,H);
   const y=H*horizon,g=c.createLinearGradient(0,y,0,H);
   g.addColorStop(0,rgb(skyColor));g.addColorStop(.23,rgb(mix(water,skyColor,.22)));g.addColorStop(1,rgb(water));
   c.fillStyle=g;c.fillRect(0,y,W,H);
   if(road){
    for(const x of [-5.5,-2,2,5.5]){
     for(let j=0;j<20;j++){
      const z=eye[2]-6*j-7+frame.distance%6;
      const a=point(x-.065,0,z),b=point(x+.065,0,z),d=point(x+.065,0,z-(abs(x)>3?6:3)),e=point(x-.065,0,z-(abs(x)>3?6:3));
      path(c,[a[0],a[1],b[0],b[1],d[0],d[1],e[0],e[1]],'#ffe9c6')
     }
    }
   }else{
    glow(c,W*.585,y,335,sun,.52);
    for(const [u,v] of rows){
     const depth=2+fract(u-frame.distance*.016)*62,x=v*W,h=y+H*.94*eye[1]/depth;
     c.fillStyle=rgb(abs(v-.585)<.08?sun:skyColor,.12+u*.42);
     c.fillRect(x,h,8+215/depth,.52+7/depth)
    }
   }
   batch.sort((a,b)=>a[1][2]-b[1][2]);
   for(const [key,pos,size,m,tint] of batch){
    if(pos[2]>eye[2]+2||pos[2]<-106)continue;
    const p=point(...pos);
    if(p&&abs(p[0]-W*.5)>W*.5+max(...size)*p[2]*1.1)continue;
    const vs=models[key],polys=[],mist=clamp(-pos[2]/136);
    for(let k=0;k<vs.length;k+=30){
     let d=0,pts=[];
     for(let j=k;j<k+30;j+=10){
      const v=transform(m,vs[j]*size[0],vs[j+1]*size[1],vs[j+2]*size[2]);
      const z=v[2]+pos[2],pr=point(v[0]+pos[0],v[1]+pos[1],z);if(!pr)break;
      d+=z;pts.push(pr[0],pr[1])
     }
     if(pts.length!==6||Math.max(pts[0],pts[2],pts[4])<0||Math.min(pts[0],pts[2],pts[4])>W)continue;
     const [nx,ny,nz]=transform(m,vs[k+3],vs[k+4],vs[k+5]);
     const lum=.67+.26*ny+.53*max(0,.53*nx+.52*ny-.68*nz)+.75*vs[k+9];
     const co=[0,1,2].map(i=>lerp(vs[k+6+i]*tint[i]*lum,skyColor[i],mist));
     polys.push([d,pts,rgb(co)])
    }
    polys.sort((a,b)=>a[0]-b[0]);
    c.lineWidth=.65;
    for(const [,pts,col] of polys){path(c,pts,col);c.strokeStyle=col;c.stroke()}
   }
  }
 }
 let speed=0,burst=0,red=0,points,hp,prevTime=-1,ticks=0;
 function effects(frame,batch,state){
  const c=overlay,t=frame.t,dt=max(0,min(.1,t-prevTime));
  if(t<prevTime||t===0){burst=red=0;points=state.score;hp=state.lives}
  if(state.score>points)burst=1;
  if(state.lives<hp)red=1;
  points=state.score;hp=state.lives;prevTime=t;
  burst=max(0,burst-1.45*dt);red=max(0,red-2*dt);
  c.clearRect(0,0,W,H);c.save();
  for(const [id,pos,size,m,,o] of batch){
   if(!o)continue;
   const q=point(...pos);if(!q)continue;
   const [x,y,f]=q,r=f*size[0];if(r>H*1.6)continue;
   if(id==='jet'){
    const sh=point(pos[0],.01,pos[2]);
    c.save();c.translate(sh[0],sh[1]);c.scale(1,.16);glow(c,0,0,r*1.1,[.02,.05,.1],.58);c.restore();
    c.save();c.globalCompositeOperation='lighter';
    for(const side of [-1,1]){
     const at=(z)=>{
      const v=transform(m,side*.285,0,z);
      return point(...pos.map((a,i)=>a+size[0]*v[i]))
     };
     const tip=at(.964),tail=at(1.73+sin(t*127)*.16);
     if(!tip||!tail)continue;
     const [u,v]=tip;
     const grad=c.createLinearGradient(u,v,tail[0],tail[1]);grad.addColorStop(0,'#fbffff');grad.addColorStop(.26,'#16c6fa');grad.addColorStop(1,'#296cfa00');
     path(c,[u-r*.074,v,tail[0],tail[1],u+r*.074,v],grad);
     glow(c,u,v,r*.31,[.12,.57,1],.65);glow(c,u,v,r*.105,[.74,1,1],1)
    }
    c.restore()
   }else if(id==='ring'||id==='gem'){
    c.save();c.globalCompositeOperation='lighter';
    if(id==='ring'){
     c.lineWidth=r*.042;c.strokeStyle='#4afff9a6';c.shadowColor='#04d8ff';c.shadowBlur=min(22,r*.22);
     c.beginPath();c.arc(x,y,r*.849,0,tau);c.stroke();
     for(let j=0;j<8;j++)glow(c,x+r*.94*cos(t+j*PI/4),y+r*.94*sin(t+j*PI/4),.105*r,[.2,.9,1],.46)
    }else glow(c,x,y,r*1.9,[.3,.8,1],.32);
    c.restore()
   }
  }
  if(burst>0||red>0){
   c.globalCompositeOperation='screen';
   const color=red>0?[1,.08,.07]:[.22,1,.87],power=max(red,burst);
   const g=c.createRadialGradient(W/2,H/2,80,W/2,H/2,W*.59);
   g.addColorStop(0,rgb(color,0));g.addColorStop(1,rgb(color,power*.72));c.fillStyle=g;c.fillRect(0,0,W,H)
  }
  if(burst>0){
   for(let i=0;i<58;i++){
    const a=i*2.39,d=(1-burst)*900+90+sin(i*365)*52;
    const x=W*.5+cos(a)*d,y=H*.55+sin(a)*d;
    c.lineWidth=1+i%3;path(c,[x,y,x+cos(a)*35,y+sin(a)*35],rgb([.7,1,.94],burst),false)
   }
  }
  c.restore()
 }
 let paint,software,gl;
 function fallback(){
  if(software)return;
  software=layer('software');canvas.after(software);paint=cpu(software.getContext('2d'));
  canvas.dataset.renderer='software';canvas.style.opacity=0
 }
 try{
  gl=canvas.getContext('webgl',{antialias:true,alpha:true,powerPreference:'high-performance',premultipliedAlpha:true});
  if(!gl)throw Error('WebGL unavailable');
  paint=gpu(gl);canvas.dataset.renderer='webgl';
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
 }catch(e){console.info('Using CPU rendering',e.message);fallback()}
 let stamp=-1,prev=-1;
 return (frame,state,force=false)=>{
  if(!force&&frame.t>prev&&frame.t-prev<(software?.029:.012))return;
  prev=frame.t;
  atmosphere(frame.theme);
  const batch=geometry(frame);
  paint(frame,batch);effects(frame,batch,state);
  const time=performance.now();
  if(gl&&!software&&stamp>=0){
   speed=lerp(speed,min(105,time-stamp),.1);
   if(++ticks>38&&speed>39&&canvas.width===W){canvas.width=960;canvas.height=540}
   if(ticks>95&&speed>61&&canvas.width===960){canvas.width=768;canvas.height=432}
  }
  stamp=time
 }
}
