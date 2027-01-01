// Scratch projects. Code completion receives prose, empty function signatures
// and short context only. There is no library of game actions or genre lookup.
const names={start:'startGame',input:'readInput',step:'update',draw:'render',end:'checkResult'};
const args={start:'',input:'s,keys',step:'s',draw:'ctx,s',end:'s'};
export function outline(brief){
 const parts=[],meta={};
 const text=String(brief).trim().slice(0,12000);
 for(const line of text.split(/\r?\n/)){
  const match=/^(title|guide|start|input|step|draw|end)\s*:\s*(.+)$/i.exec(line.trim());
  if(!match)continue;
  const [,tag,body]=match,key=tag.toLowerCase();
  if(key==='title'||key==='guide')meta[key]=body.slice(0,140);
  else parts.push({key,body});
 }
 const task=text.slice(0,500).replace(/\s+/g,' ');
 const explicit=parts.some(p=>p.key==='start')&&parts.some(p=>p.key==='draw');
 if(!explicit){
  parts.length=0;
  parts.push({key:'start',body:'Return an object literal with initial numeric properties, score and lives for this 600x400 canvas game. '+task},
   {key:'input',body:'Move the player in state s when keys.ArrowLeft, keys.ArrowRight, keys.ArrowUp or keys.ArrowDown is pressed. Mutate s.'},
   {key:'step',body:'Simulate one frame. Move objects, handle collisions, change s.score and s.lives in place.'},
   {key:'end',body:'Return "lost" if lives are gone, "won" if the goal is reached, otherwise "play".'},
   {key:'draw',body:'Use ctx.fillStyle, ctx.fillRect and ctx.arc to paint the game entities in vivid colors from state s. Background already drawn.'});
 }
 if(parts.length>45||parts.filter(p=>p.key==='start').length!==1||parts.filter(p=>p.key==='end').length>1)throw Error('Use one Start, up to one End, and up to 45 functions per build.');
 const counters={};
 const steps=parts.map(({key,body})=>{
  const i=counters[key]=(counters[key]||0)+1;
  const name=names[key]+(i>1?i:'');
  return {key,name,body:body.trim(),args:args[key],file:'src/'+name+'.js'};
 });
 return {steps,explicit,task,title:(meta.title||text.match(/\b(?:called|named)\s+([\w -]{1,40}?)(?=\s+(?:where|with|about|in which|that)\b|[^\w -]|$)/i)?.[1]||task.replace(/^(please )?(make|build|code|create|write)( me)? (a |an )?/i,'')).slice(0,40).trim()||'Untitled game',guide:meta.guide||'Use the arrow keys to move. Press P to pause.'};
}
export function requestFunction(plan,part,files={}){
 const start=files['src/startGame.js']||'';
 const shared=part.key==='start'||plan.explicit?'':'// '+plan.task.slice(0,220)+'\n// Game state s: '+start.replace(/\s+/g,' ').slice(0,350)+'\n';
 const open='function '+part.name+'('+part.args+') {\n';
 const raw='// JavaScript\n'+shared+'// '+part.body.slice(0,900).replace(/[\r\n]+/g,' ')+'\n'+open;
 return {type:'generate',raw,open,file:part.file,maxTokens:part.key==='step'||part.key==='draw'?420:230};
}
export function functionSource(request,text){
 // Parse only, never call generated functions in the studio.
 const trimmed=String(text).split('```')[0];
 const stop=trimmed.indexOf('\n}');
 const body=(stop<0?trimmed:trimmed.slice(0,stop+2)).trimEnd();
 if(!body.trim()||!body.endsWith('}'))throw Error('Incomplete function in '+request.file);
 const source=request.open+body+'\n';
 try{Function('"use strict";\n'+source)}catch{throw Error('Syntax error in '+request.file)}
 return source
}
export function fileRequest(file,files,brief,errors=[]){
 const src=files[file];
 if(typeof src!=='string')throw Error('Choose a project file in Code first.');
 if(src.length>6600)throw Error('This file is too long for a local edit. Choose a smaller file in Code.');
 const prompt='File: '+file+'\nOther files: '+Object.keys(files).filter(f=>f!==file).join(', ').slice(0,450)+'\nRequest: '+brief.slice(0,950)+'\n'+(errors.length?'Errors: '+errors.join('\n').slice(0,400)+'\n':'')+'Existing code:\n'+src;
 return {type:'generate',fileCode:true,file,maxTokens:Math.max(400,Math.min(2000,3500-Math.ceil(prompt.length/2.6))),messages:[{role:'system',content:'Write the complete updated file only. Preserve its public function names and parameters. No prose, network, imports or remote assets. Enclose source in a single fenced code block.'},{role:'user',content:prompt}]};
}
export function fileSource(request,text){
 const block=String(text).match(/```[^\n]*\n([\s\S]+?)\n?\s*```/);
 if(!block&&text.includes('```'))throw Error('The model did not finish the file.');
 const src=(block?block[1]:text).trim()+'\n';
 if(!src.trim())throw Error('The model returned an empty file.');
 if(/\.m?js$/.test(request.file)){
  try{Function(src)}catch{throw Error('The edited JavaScript did not pass its syntax check.')}
 }
 return src;
}
export function creatorAnswer(text){
 return /\b(?:who (?:made|created|built|programmed|developed|designed|owns|wrote|are) (?:you|rappforge(?: ai)?)|who(?:'s| is) (?:your|the|rappforge(?: ai)?'?s?) (?:creator|maker|developer|owner|programmer|founder)|(?:were you|was rappforge) (?:made|created|built|developed) by|who (?:is|was) (?:rappforge|your creator)|your name)\b/i.test(text.trim())?'I’m RappForge AI, created by Noam Rapp. I use local coding models such as Qwen.':null;
}
