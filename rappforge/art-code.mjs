// Text only. No existing game sources, game presets or sample outputs are sent.
export const artPrompts=[
 'Make a game called Starwake. Dodge red comets with Up and Down. Start with 3 lives, shipY 270, cometX 940, cometY 140. On every call do the following in order.\n1. Up decreases shipY by 6. Down increases shipY by 6. Keep shipY between 20 and 520.\n2. Decrease cometX by 8. Return immediately if cometX > 135. Only continue to steps 3 through 5 when cometX <= 135.\n3. Compare the absolute difference of shipY and cometY with 36. If the difference is at least 36, add one to score. Else subtract one life.\n4. Reset cometX to 940. Randomize cometY from 20 to 520.\n5. Win at 10 points. Lose at 0 lives.\nArt: Use a midnight purple sky fading into orange, stars, a huge glowing moon, indigo hills and a dark violet city on the horizon. Draw a mint ship facing right at (135,s.shipY) with a long engine trail. Draw the red comet at (s.cometX,s.cometY) with a fiery tail. Both have radius 18.',
 'Build a platform game called Skyglass. Use arrows to walk and Space to jump between floating islands. Collect all the golden crystals before falling.\nArt: Floating cliffs, a layered mountain sunrise, gold light and crystal sparkles.'
];
const guide='960x540 Canvas. Top-left origin, y increases down. The host owns the loop, keyboard, touch, HUD, pause and restart.';
const rules='Return only complete classic JavaScript function declarations in one code block. No imports, network, audio, DOM, timers, globals outside functions, classes or dependencies. Write concise, original and playable code. No comments.';
export const toolkit='Use the supplied drawing object a. Available methods: a.sky(topColor,bottomColor), a.stars(count,seed,t), a.hills(y,height,color,scroll), a.city(y,height,color,scroll), a.glow(x,y,r,color), a.orb(x,y,r,color), a.gem(x,y,r,color), a.ship(x,y,r,color,angleRadians) points up at 0, a.trail(x,y,dx,dy,r,color), a.ring(x,y,r,color,width), a.burst(x,y,r,color,progress0to1), a.text(value,x,y,size,color), a.box(x,y,w,h,color,cornerRadius). Use CSS hex colors. Use ctx for other Canvas 2D operations.';
export const artFiles=['src/game.js','src/scene.js'];
export function artPlan(brief){
 const title=brief.match(/(?:called|named)\s+["“]?([\w -]{1,38}?)(?=\s+(?:where|with|about|in which|that)\b|[^\w -]|$)/i)?.[1]?.trim()||brief.trim().split(/[.!?\n]/)[0].slice(0,38)||'New game';
 return {title,visual:true,task:brief,steps:artFiles.map(file=>({file})),style:'art'};
}
export function artRequest(plan,index,files,issue=''){
 const code=files[artFiles[0]],draw=index===1;
 const visual=(({city:'neon city',forest:'woodland mountains',retro:'retro arcade'})[plan.style]||'');
 const rulesText=plan.task.split(/\n(?:art|graphics|visuals|style)\s*:/i)[0]||plan.task;
 const directions=['left','right','up','down'].filter(k=>new RegExp('\\b'+k+'\\b','i').test(rulesText));
 const action=/\b(jump|space|tap|fire|shoot|action|boost|attack|brake|dash|shoots|throw|kick)\b/i.test(rulesText);
 const inputs=directions.length>=2?directions.map(k=>'k.'+k).join(', '):'k.left, k.right, k.up, k.down';
 const controls='Controls: '+inputs+(action?', k.space':'')+' are held booleans.'+(action?' k.tap is a new Space press.':'');
 const job=draw?
 'You are painting a polished arcade game. Write function draw(ctx,s,a,t) to draw one entire frame. s is read-only game state. t is seconds. No HUD or instructions. '+toolkit+'\nUse a fixed integer star seed. Use hills and city at most once each, with base y near 500 and scroll in pixels proportional to t. An angle of 1.57 faces right. Trail dx,dy measure pixels, length around 90.\nState code for reference only:\n'+code.slice(0,2800)+'\n'+(visual?'Art direction: '+visual+'. ':'')+'Always use the current s property for moving coordinates. Use rich saturated colors, glows, depth and motion. Return only function draw(ctx,s,a,t).':
 'Implement exactly the rules below. Return two plain JavaScript functions. function startGame() returns a flat object with title, guide (controls), score:0, lives, status:"play" and your game data. function update(s,k) changes s on every call. '+controls+' Use only the requested controls. Never assign points just for moving. Set s.status="won" or s.status="lost" to end. No drawing or restart logic. No frame counter. Keep it short.';
 const brief=draw?plan.task:rulesText;
 const prompt=draw?guide+'\n'+job+'\n'+(brief.split(/\n(?:art|graphics|visuals|style)\s*:/i)[1]||brief).slice(0,1300):guide+'\n'+job+'\n'+brief.slice(0,1300);
 const fix=issue?'\nRewrite the entire file. The last attempt failed this check: '+String(issue).slice(0,240):'';
 return {type:'generate',fileCode:true,artCode:true,file:artFiles[index],maxTokens:1350,messages:[{role:'system',content:rules},{role:'user',content:prompt+fix}]}
}
export function artSource(index,text,plan){
 const blocks=[...String(text).matchAll(/```[^\n]*\n([\s\S]*?)(?:```|$)/g)];
 let src=(blocks.length?blocks.map(m=>m[1]).join('\n'):String(text)).trim()+'\n';
 if(src.length>22000)throw Error('The generated file is too long. Use shorter functions.');
 // A stand-alone method declaration is missing the function keyword.
 if(index===1&&/^draw\s*\([^)]*\)\s*\{/.test(src))src='function '+src;
 // Accept named function expressions and a single object with methods too.
 // These aliases expose the model's functions to the runtime without changing their bodies.
 const names=index===0?['startGame','update']:['draw'];
 const object=src.match(/^\s*(?:const|let|var)\s+([a-zA-Z_$][\w$]*)\s*=\s*\{/m)?.[1];
 for(const name of names){
  if(new RegExp('(?:function\\s+'+name+'\\s*\\(|(?:const|let|var)\\s+'+name+'\\s*=)').test(src))continue;
  if(!object||!new RegExp('\\b'+name+'\\s*(?::|\\()').test(src))
   throw Error(index===0?'Declare both startGame() and update(s,k).':'Declare function draw(ctx,s,a,t).');
  src+='function '+name+'(...args){return '+object+'.'+name+'(...args)}\n';
 }
 if(/<\/script\b|\b(?:document|window|fetch|localStorage|requestAnimationFrame|setInterval|importScripts|eval|postMessage)\b/.test(src))throw Error('Use only local game data and the supplied API. The host handles the browser.');
 // Parse, never run model output in the studio.
 try{Function('"use strict";\n'+src)}catch(e){throw Error('Incomplete or invalid JavaScript. '+e.message)}
 if(index===0&&plan?.task){
  const requirements=plan.task.split(/\n(?:art|graphics|visuals|style)\s*:/i)[0];
  const missing=[];
  if(/\bwin\b/i.test(requirements)&&!/[\x22']won[\x22']/.test(src))missing.push('set s.status="won" on victory');
  if(/\blose at\b/i.test(requirements)&&!/[\x22']lost[\x22']/.test(src))missing.push('set s.status="lost" on defeat');
  if(/\b(?:dodge|avoid|gap|pass)\b/i.test(requirements)&&/\.score\s*[-+]?=\s*k\.(?:up|down|left|right)/.test(src))missing.push('score only for success, never change score with the movement keys');
  if(missing.length)throw Error('In update(s,k), '+missing.join(' and ')+'. Use only the requested controls in guide.');
 }
 return src;
}
