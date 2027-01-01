// The model builds two scripts from a blank project. It sees only the brief,
// the scene API and its own previous output, never a template or a saved run.
export const ideas3D=[
 'Make a 3D game called Sunflight. Pass through 8 rings.\nStart with title "Sunflight", guide "Steer left and right through 8 rings", status "play", x 0, gateX 2, gateZ -60, score 0, lives 3.\nIn update(s,k) do the following in order:\n1. If s.score >= 8 set s.status to "won" and return. If s.lives <= 0 set s.status to "lost" and return.\n2. If k.left and s.x > -4.8 decrease s.x by 0.12. If k.right and s.x < 4.8 increase s.x by 0.12.\n3. Increase s.gateZ by 0.44. If s.gateZ < 0 return immediately.\n4. If Math.abs(s.x - s.gateX) is less than 1.5 increment s.score else decrement s.lives.\n5. Reset s.gateZ to -60. Set s.gateX to Math.random() times 8 minus 4.\nArt: First call a.world with theme "sunset" and distance t times 26. Then call a.jet at s.x, 2, 0 with size 1. Finally call a.ring at s.gateX, 2, s.gateZ with size 2.',
 'Make a 3D driving game called Outrun the Storm. Use Left and Right to steer a rover along a highway between x=-4 and x=4. The rover stays at z=0. Dodge a boulder moving from z=-80 towards you. Each safe pass is worth a point. Randomize the rock position after a pass. Win after 12 points. Three collisions end the game.\nArt: A highway under the northern lights. Make the road scroll with time. Show the rover and rolling rock.'
];
export const kit3D='a.world(theme,distance) sets scenery, distance in meters, theme is "sunset", "lagoon", "aurora", "road" or "nightroad". Objects: a.jet(x,y,z,size), a.rover(x,y,z,size), a.ring(x,y,z,size), a.gem(x,y,z,size), a.rock(x,y,z,size), a.tower(x,y,z,size), a.pine(x,y,z,size), a.box(x,y,z,width,height,depth,"#rrggbb"). Optional last parameters after size are yaw, pitch, roll in radians. All objects centered. Camera starts at (0,4,7) looking toward (0,2,-4). Optional a.camera(x,y,z) moves the camera. X right, Y up, Z towards player. Sea at y=0. Road width 12. No other API.';
export function request3D(plan,index,files,issue=''){
 const [brief,art]=plan.task.split(/\n(?:art|graphics|visuals|style)\s*:/i);
 const controls=/\b(?:up|down|jump|space|shoot|boost|tap|fire|brake)\b/i.test(brief)?'k.left, k.right, k.up, k.down and k.space':'k.left and k.right';
 const guide=/\bstatus\s*[:=]?\s*["']play["']/i.test(brief)?'':
  'Start score at 0 with status "play". Set status to "won" for victory or "lost" for defeat. Include controls in guide. Update runs 60 times per second. Positions in meters. Camera looks down negative Z. Player at z=0, positive x is right. No drawing.\n';
 const state=[...new Set((files?.['src/game.js']||'').match(/\bs\.\w+/g))].join(', ');
 const scene=art&&/\ba\.world\b/.test(art)?art:
  kit3D+'\nCall a.world first. Use time t in seconds for distance. Draw player and objects using the current state positions. The only game properties are '+state+'.\n'+brief.slice(0,600)+(art?'\n'+art:'');
 const job=index===0?
  'Write JavaScript. Define two functions. startGame() returns a flat object including title, guide, score, lives, status and all numeric fields. update(s,k) changes the state s in place. '+controls+' are keys. No other functions.\n'+guide+brief.slice(0,1350):
  'Write just one JavaScript function draw(a,s,t) calling these methods of a in order. No other statements.\n'+scene.slice(0,1800);
 return {type:'generate',fileCode:true,artCode:true,file:plan.steps[index].file,maxTokens:index===0?1200:800,messages:[{role:'system',content:'Return only complete JavaScript functions. No prose, HTML, imports, DOM, dependencies or game loop. Use a single code block.'},{role:'user',content:job+(issue?'\nCorrect this error and return the entire file: '+issue.slice(0,240):'')}]}
}

// Reject unusable scenes before they reach the preview. The host parses
// the file first and exercises it separately in the isolated game worker.
export function check3DSource(index,source,plan){
 const body=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');
 if(index===0){
  if(!/["'`]play["'`]/.test(body))throw Error('Return the initial status "play" from startGame().');
  if(!/\b(?:left|right|up|down|tap|space)\b/.test(body))throw Error('In update(s,k) read the arrow keys from k.left, k.right, k.up or k.down.');
 }else{
  if(!/\.\s*world\s*\(/.test(body)||!/\.\s*(?:jet|rover|ring|rock|gem|tower|pine|box)\s*\(/.test(body))
   throw Error('Use draw(a,s,t). Call a.world(theme,distance) first and then draw at least one 3D object with a.');
  const bad=[...body.matchAll(/\ba\s*\.\s*(\w+)\s*\(/g)].find(m=>!kit3D.includes('a.'+m[1]+'('));
  if(bad)throw Error('a.'+bad[1]+' is unavailable. Use only a.world, a.camera, a.jet, a.rover, a.ring, a.gem, a.rock, a.tower, a.pine or a.box.');
 }
 return source;
}
