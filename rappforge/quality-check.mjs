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
  const code=steps.map(s=>files[s.file]).join('\n')+'\nself.postMessage(('+playtest.toString()+')('+JSON.stringify(steps)+','+JSON.stringify(plan.motion||null)+'));';
  iframe.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src \'none\'; script-src \'unsafe-inline\'; worker-src blob:; base-uri \'none\'"><script>('+isolate.toString()+')('+JSON.stringify(code).replace(/</g,'\\u003c')+');<\/script>';
  document.body.append(iframe);
 })
}
