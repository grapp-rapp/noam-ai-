// Scratch projects. Code completion receives prose, empty function signatures
// and short context only. There is no library of game actions or genre lookup.
const names={start:'startGame',input:'readInput',step:'update',draw:'render',end:'checkResult'};
const args={start:'',input:'s,keys',step:'s',draw:'ctx,s',end:'s'};
// Split simple movement and contact requests into short instructions. This
// is plain text for the model. No executable game actions are supplied.
function motionBrief(text,model){
 const leftRight=/left (?:and |or |to )?right|horizontal|side to side/i.test(text);
 const avoid=/\b(?:avoid|dodge|evade|escape)\b/i.test(text);
 const catchObject=/\b(?:catch|collect|grab|capture|pick up)\b/i.test(text);
 if((avoid===catchObject)||!/fall(?:ing)?|drop(?:ping)?|raining|incoming|left and right|up and down|from the (?:top|right)|horizontal/i.test(text)
   ||/\b(shoot|jump|boss|levels?|weapons?|guns?|platforms?|3d|multiplayer|pong|breakout|paddle ball|snake|bounce|maze|football|tetris)\b/i.test(text))return;
 const vertical=leftRight||!/up and down|from the right|vertical movement/i.test(text);
 const goal=+(text.match(/(?:win (?:after|at|by|with)|catch|collect|dodge|avoid|survive|reach|score)\s+(\d{1,3})\b/i)?.[1]||text.match(/\b(\d{1,3}) (?:catches|points|passes|stars)\b/i)?.[1]||10)||10;
 const lives=+(text.match(/\b(\d\d?) (?:lives|miss(?:es)?|hits?|mistakes?)\b/i)?.[1]||text.match(/lose (?:after|at) (\d\d?)/i)?.[1]||3)||3;
 const speed=/slow|easy/i.test(text)?3:/hard|fast|speedy/i.test(text)?6:4;
 const subject=/stars?/i.test(text)?'stars':/coins?/i.test(text)?'coins':/apples?/i.test(text)?'apples':/gem|crystal/i.test(text)?'gems':/meteor|comet/i.test(text)?'comets':/rocks?/i.test(text)?'rocks':'orbs';
 const perk=avoid?'Dodge':'Catch',direction=vertical?'left and right':'up and down';
 const lines=['Guide: Move '+direction+'. '+perk+' '+goal+' '+subject+'. You have '+lives+' lives.'];
 const hit=avoid?'decrement s.lives':'increment s.score';
 const miss=avoid?'increment s.score':'decrement s.lives';
 if(vertical) lines.push(
  'Start: Return an object literal with x 300, y 10, drop 160, score 0 and lives '+lives+'.',
  'Input: When keys.ArrowLeft is true, subtract 6 from s.x. When keys.ArrowRight is true, add 6 to s.x.',
  'Step: Use Math.max and Math.min to keep s.x between 36 and 564.',
  'Step: Increment s.y by '+speed+'.',
  'Step: When s.y exceeds 365 check if Math.abs(s.drop-s.x) is below 38. If so '+hit+', else '+miss+'. Do nothing if s.y is below 365.',
  'Step: If s.y is greater than 365, reset s.y to 0 and set s.drop to a random number from 24 to 576. Otherwise do nothing.');
 else lines.push(
  'Start: Return an object with y 200, x 600, enemyY 140, score 0, lives '+lives+'.',
  'Input: Subtract 5 from s.y if keys.ArrowUp. Add 5 to s.y if keys.ArrowDown. Limit s.y between 16 and 384 using Math.min and Math.max.',
  'Step: Subtract '+speed+' from s.x. Only update s.x.',
  'Step: If s.x is below 70 and Math.abs(s.y - s.enemyY) is below 36, '+hit+'. If s.x is below 70 but the absolute difference is at least 36, '+miss+'.',
  'Step: If s.x is less than 70, reset s.x to 600 and set s.enemyY to a random Y coordinate from 30 to 370 using Math.random().',
  'Step: Use Math.min to restrict s.enemyY to at most 370.');
 if(vertical&&model==='smollm'){
  // SmolLM2 follows explicit comparisons more reliably than a clamp instruction.
  lines[3]='Step: Only change s.x. If s.x < 36 assign 36 to s.x. Else if s.x > 564 assign 564 to s.x. Use if and else if. Do not touch other properties.';
  const success='add 1 to s.score',failure='subtract 1 from s.lives';
  lines[5]='Step: Only if s.y is greater than 365, test if Math.abs(s.drop-s.x) is less than 38. If yes, '+(avoid?failure:success)+'. If no, '+(avoid?success:failure)+'. Never change position.';
 }
 lines.push("End: If s.lives is 0 return 'lost'. If s.score>="+goal+" return 'won'. Otherwise return 'play'.");
 if(vertical)lines.push(
  'Draw: Set ctx.fillStyle to aqua then use ctx.fillRect to draw the paddle at s.x-36,370 with width 72 and height 12.',
  'Draw: Use ctx.arc with center x = s.drop, y = s.y and radius 14. Fill the circle with color '+(avoid?'hotpink':'gold')+'.');
 else lines.push(
  'Draw: Using ctx begin a path, draw a filled white triangle joining (50,s.y-15), (86,s.y) and (50,s.y+15).',
  'Draw: Draw a filled circle in '+(avoid?'hotpink':'gold')+' using ctx.arc with center s.x, s.enemyY, radius 21 and angles 0 to two pi.');
 return {title:subject[0].toUpperCase()+subject.slice(1)+' · '+perk,outline:lines.join('\n'),vertical,avoid,subject,lives,goal};
}

export function outline(brief,model){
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
  const motion=motionBrief(text,model);
  if(motion){
   const next=outline(motion.outline);
   next.title=meta.title||text.match(/\b(?:called|named)\s+([\w -]{1,28})/i)?.[1]||motion.title;
   next.motion=motion;next.task=task;
   return next;
  }
  parts.length=0;
  parts.push({key:'start',body:'Return an object literal with numeric player x 300, y 200, score 0, lives 3 and other properties for this game. Data only. No DOM. '+task},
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
 const open='function '+part.name+'('+part.args+') {\n'+(!plan.explicit&&part.key==='start'?'  return {\n    x: 300, y: 200, score: 0, lives: 3,\n':'');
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
export function fileRequest(file,files,brief,errors=[],selection=null){
 let src=files[file];
 if(typeof src!=='string')throw Error('Choose a project file in Code first.');
 let range;
 if(selection&&Number.isInteger(selection.start)&&Number.isInteger(selection.end)&&selection.start>=0&&selection.end>selection.start&&selection.end<=src.length){
  const {start,end}=selection;
  range={before:src.slice(0,start),after:src.slice(end)};
  src=src.slice(start,end);
  if(!src.trim())throw Error('Select some code to edit.');
 }
 if(src.length>6600)throw Error('In Code, highlight the part to change (up to 6,600 characters). Then resend your request.');
 const prompt='File: '+file+'\nOther files: '+Object.keys(files).filter(f=>f!==file).join(', ').slice(0,450)+'\nRequest: '+brief.slice(0,950)+'\n'+(errors.length?'Errors: '+errors.join('\n').slice(0,400)+'\n':'')+'Existing code:\n'+src;
 return {type:'generate',fileCode:true,file,range,maxTokens:Math.max(400,Math.min(2000,3500-Math.ceil(prompt.length/2.6))),messages:[{role:'system',content:(range?'Return just the replacement for the selected fragment. Do not add wrappers or repeat surrounding code. ':'Write the complete updated file only. ')+'Preserve its public function names and parameters. No prose, network, imports or remote assets. Enclose source in a single fenced code block.'},{role:'user',content:prompt}]};
}
export function fileSource(request,text){
 const block=String(text).match(/```[^\n]*\n([\s\S]+?)\n?\s*```/);
 if(!block&&text.includes('```'))throw Error('The model did not finish the file.');
 let src=(block?block[1]:text).trim();
 if(!src.trim())throw Error('The model returned an empty file.');
 if(request.range)src=request.range.before+src+request.range.after;else src+='\n';
 if(/\.m?js$/.test(request.file)){
  try{Function(src)}catch{throw Error('The edited JavaScript did not pass its syntax check.')}
 }
 return src;
}
export function creatorAnswer(text){
 return /\b(?:who (?:made|created|built|programmed|developed|designed|owns|wrote|are) (?:you|rappforge(?: ai)?)|who(?:'s| is) (?:your|the|rappforge(?: ai)?'?s?) (?:creator|maker|developer|owner|programmer|founder)|(?:were you|was rappforge) (?:made|created|built|developed) by|who (?:is|was) (?:rappforge|your creator)|your name)\b/i.test(text.trim())?'I’m RappForge AI, created by Noam Rapp. I use models that run locally on your device.':null;
}
