// Instant 3D is an editable local starter. The AI path never receives this code.
import {artPlan} from './art-code.mjs?v=18';
import {visualFiles} from './art-host.mjs?v=19';
function update(s,k){
 if(s.status!=='play')return;
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
 const ease=s.drive?.155:.14;
 s.vx+=(Number(k.right)-Number(k.left)-s.vx)*ease;
 s.vy+=(Number(k.up)-Number(k.down)-s.vy)*ease;
 s.x=clamp(s.x+s.vx*.134,-5.15,5.15);
 if(!s.drive)s.y=clamp(s.y+s.vy*.085,.94,3.45);
 const bonus=k.space?1.46:1;
 const speed=s.pace*(1+s.score*.033)*bonus;
 s.meters+=speed;
 for(const o of s.course){o.z+=speed}
 const current=s.course[0];
 if(current.z>=0){
  const hit=Math.hypot(s.x-current.x,s.y-current.y)<(s.drive?1.32:1.63);
  if(hit!==s.drive)s.score++;else s.lives--;
  if(s.score>=s.goal)s.status='won';
  if(s.lives<=0)s.status='lost';
  s.course.shift();
  const seed=s.seed+ ++s.step*2.657;
  s.course.push({x:Math.sin(seed)*4.1,y:s.drive?.7:2.2+Math.cos(seed*3.63)*.89,z:s.course.at(-1).z-43});
 }
}
function draw(a,s,t){
 a.world(s.theme,s.meters);
 if(s.drive)a.rover(s.x,s.y,0,1.09,-s.vx*.12,0,0);
 else a.jet(s.x,s.y+Math.sin(t*3.1)*.025,0,1.15,-s.vx*.085,s.vy*.18);
 for(const q of s.course){
  if(s.drive)a.rock(q.x,q.y,q.z,1,t,-t*1.9);
  else a.ring(q.x,q.y,q.z,2.02,0,0,t*.29);
 }
}
export function quick3D(brief){
 const drive=/road|car\b|rover|truck|driv|highway|asphalt|racing|racer/i.test(brief);
 const dark=/aurora|night|neon|galaxy|dark|moon/i.test(brief);
 const plan=artPlan(brief);plan.style='3d';
 const theme=drive?(dark?'nightroad':'road'):dark?'aurora':/sunny|day|ocean|tropic|lagoon/i.test(brief)?'lagoon':'sunset';
 if(!/\b(called|named)\b/i.test(brief))plan.title=drive?'Rushline':'Rift Run';
 const goal=Math.min(40,Math.max(3,+brief.match(/\b(\d{1,2})\s*(?:gates|rings|rocks|points|passes)\b/i)?.[1]||12));
 const start={title:plan.title,guide:(drive?'Dodge '+goal+' rocks. ← → to steer.':'Fly through '+goal+' rings. Arrows or WASD to steer.')+' Space to boost.',drive,theme,goal,x:0,y:drive?.7:2,vx:0,vy:0,meters:0,pace:/hard|fast|expert/i.test(brief)?.54:/slow|easy/i.test(brief)?.25:.388,
  score:0,lives:3,status:'play',step:0,seed:[...brief].reduce((n,c)=>(n+c.charCodeAt(0))%329,0),course:[0,1,2,3].map(i=>({x:[1.6,-2.8,3.5,0][i],y:drive?.7:[2.33,1.83,2.77,1.76][i],z:-23-i*43}))};
 const files=visualFiles(plan);
 files['src/game.js']='function startGame(){return '+JSON.stringify(start,null,2)+'}\n'+update.toString()+'\n';
 files['src/scene.js']=draw.toString()+'\n';
 return {plan,files}
}
