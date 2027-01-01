// Exercise generated code only in a time-limited worker inside an opaque-origin
// sandbox. It has no studio storage and the policy forbids external connections.
function playtest(steps,motion){
 let path='';
 const invoke=(kind,...args)=>{
  let result;
  for(const step of steps.filter(p=>p.key===kind)){
   path=step.file;result=self[step.name](...args)
  }
  return result
 };
 const check=(ok,problem)=>{if(!ok)throw Error(problem)};
 try{
  const state=invoke('start');
  check(state&&typeof state==='object','Start did not return a game state.');
  const keys={ArrowLeft:false,ArrowRight:false,ArrowUp:false,ArrowDown:false,Space:false};
  const ctx=new OffscreenCanvas(600,400).getContext('2d');
  if(!motion){
   for(let i=0;i<12;i++){
    keys.ArrowLeft=i>4;
    invoke('input',state,keys);invoke('step',state);invoke('end',state);
    if(i===0||i===11)invoke('draw',ctx,state);
    for(const v of Object.values(state))check(typeof v!=='number'||Number.isFinite(v),'A value became invalid during the first 12 frames.');
   }
   return {summary:'Startup and 12 test frames passed.'}
  }
  const {vertical,goal,lives,avoid}=motion,axis=vertical?'x':'y';
  const target=vertical?'drop':'enemyY',fall=vertical?'y':'x';
  check(state.score===0&&state.lives===lives&&[axis,target,fall].every(k=>Number.isFinite(state[k])),'The starting positions, lives or score are incorrect.');
  const start=state[axis];
  invoke('input',state,{[vertical?'ArrowLeft':'ArrowUp']:true});
  check(state[axis]<start,'The first arrow key did not move the player.');
  invoke('input',state,{[vertical?'ArrowRight':'ArrowDown']:true});
  check(state[axis]===start,'The second arrow key did not return the player.');
  invoke('draw',ctx,state);
  check(ctx.getImageData(0,0,600,400).data.some(v=>v),'The game objects did not draw.');
  const previous=state[fall];
  invoke('step',state);
  if(state[axis]!==start){
   path='src/update.js';throw Error('Player position changed without input. Keep it finite and unchanged when inside the play area.')
  }
  check(vertical?state.y>previous:state.x<previous,'The moving object stalled or reset too soon.');
  for(const success of [true,false]){
   const s=invoke('start');
   for(let turn=1;turn<=(success?goal:lives);turn++){
    s[target]=success!==avoid?s[axis]:s[axis]+100;
    s[fall]=vertical?365:70;
    invoke('step',s);
    if(s.score!==(success?turn:0)||s.lives!==(success?lives:lives-turn)){
     path='src/'+(vertical?'update3':'update2')+'.js';throw Error('The collision did not produce the requested score or lives.')
    }
    check(vertical?s.y<40:s.x>550,'The moving object did not reset.');
    check(s[target]>=0&&s[target]<=(vertical?600:400),'The object moved off screen.');
    const result=invoke('end',s);
    check(result===(success?(turn>=goal?'won':'play'):(turn>=lives?'lost':'play')),'The win or loss condition was incorrect.')
   }
  }
  return {summary:'Movement, drawing, scoring, winning and losing passed the simulation.'}
 }catch(e){return {path,problem:String(e.message||e).slice(0,180)}}
}
// This runs inside the isolated worker, never in the editor context.
function testVisual(spatial){
 let path='src/game.js';
 try{
  const s=startGame();
  if(!s||typeof s!=='object')throw Error('startGame must return an object.');
  const ctx=spatial?null:new OffscreenCanvas(960,540).getContext('2d');
  const a=spatial?null:createPaint(ctx);
  let frames=0,painted=false,previous=JSON.stringify(s),changed=false;
  for(let i=0;i<121;i++){
   if(i%30===0){
    path='src/scene.js';const before=JSON.stringify(s);
    if(spatial){
     const {items,eye}=scene3D(draw,s,i/60);
     painted ||= items.some(o=>o.z<(eye?.[2]??6)&&o.z> -190);
    }else{ctx.save();ctx.beginPath();draw(ctx,s,a,i/60);ctx.restore()}
    if(JSON.stringify(s)!==before)throw Error('draw must not change s, movement belongs in update.');
    if(!spatial&&!painted){
     const pixels=new Uint32Array(ctx.getImageData(0,0,960,540).data.buffer);
     for(let j=0;j<pixels.length;j+=23)if(pixels[j]!==pixels[0]){painted=true;break}
    }
   }
   if(s.status==='won'||s.status==='lost')break;
   path='src/game.js';
   update(s,{left:i>60,right:i<=60,up:i<30,down:i>=30&&i<50,space:i%45<15,tap:i%45===0});frames++;
   if(!changed)changed=JSON.stringify(s)!==previous;
   for(const v of Object.values(s))if(typeof v==='number'&&!Number.isFinite(v))throw Error('A position or counter became invalid.');
  }
  if(!changed)throw Error('The game state never changed. Mutate s in update(s,k).');
  if(frames<30)throw Error('Game ended in '+frames+' frames. Check comparisons. Only count points or damage once the target reaches the player. Start with a clear path.');
  path='src/scene.js';
  if(!painted)throw Error(spatial?'Place objects in front of the camera in draw(a,s,t).':'The scene is blank. Draw visible objects in draw(ctx,s,a,t).');
  if(spatial)return {summary:'3D scene commands and '+frames+' simulation frames passed.'};
  return {summary:'The game drew a scene and ran for '+frames+' test frames.'}
 }catch(e){return {path,problem:String(e.message||e).slice(0,180)}}
}
function isolate(code){
 const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
 const send=result=>{worker.terminate();URL.revokeObjectURL(url);parent.postMessage(result,'*')};
 const worker=new Worker(url);
 worker.onmessage=e=>send(e.data);worker.onerror=()=>send({problem:'The test worker could not run the generated code.'});
}
export function checkGame(plan,files){
 return new Promise(resolve=>{
  const iframe=document.createElement('iframe');
  iframe.hidden=true;iframe.setAttribute('sandbox','allow-scripts');
  const finish=result=>{
   clearTimeout(timer);window.removeEventListener('message',receive);iframe.remove();resolve(result)
  };
  const receive=e=>{
   if(e.source!==iframe.contentWindow||!e.data)return;
   const p=plan.steps.find(x=>x.file===e.data.path);
   finish({path:p?.file,problem:String(e.data.problem||'').slice(0,180),summary:String(e.data.summary||'').slice(0,150)})
  };
  const timer=setTimeout(()=>finish({problem:'The simulation timed out. Review the code before playing.'}),4500);
  window.addEventListener('message',receive);
  const steps=plan.steps.map(({file,key,name})=>({file,key,name}));
  const code=plan.visual?[files['world.js']||files['painting.js'],...steps.map(s=>files[s.file]),'self.postMessage(('+testVisual.toString()+')('+!!files['world.js']+'));'].join('\n'):
    steps.map(s=>files[s.file]).join('\n')+'\nself.postMessage(('+playtest.toString()+')('+JSON.stringify(steps)+','+JSON.stringify(plan.motion||null)+'));';
  iframe.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src \'none\'; script-src \'unsafe-inline\'; worker-src blob:; base-uri \'none\'"><script>('+isolate.toString()+')('+JSON.stringify(code).replace(/</g,'\\u003c')+');<\/script>';
  document.body.append(iframe);
 })
}
