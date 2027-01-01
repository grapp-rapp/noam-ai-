// Both backends write JavaScript over the same small game API. The decoder
// enforces valid syntax and event coverage. No model text runs in the editor.
const pieces = [
 ['play('], ['smooth','direct','inertia'], [','], ['burst','spread','pulse'], [','],
 ['wave','wall','storm'], ['('], ['1','2','3'], ['),'],
 ['arc','trail','circle'], ['('], ['2','3','4'], ['),'],
 ['gem('], ['bonus','shield','boost'], ['),'],
 ['kill('], ['combo','charge','repair'], ['),'],
 ['hit('], ['damage','slow','shock'], ['),'],
 ['target','collect','clear'], ['('], ['6','7','8','9'], ['))']
];
export const skyPattern=pieces;
export function validSky(code){
 let rest=String(code);
 for(const choices of pieces){
  const item=choices.find(s=>rest.startsWith(s));
  if(!item)return false;
  rest=rest.slice(item.length);
 }
 return rest==='';
}
export function skyRequest(brief){
 const content='// '+String(brief).trim().slice(0,200).replace(/[\r\n]/g,' ')+'\n';
 return {type:'generate',messages:[{role:'user',content}],syntax:pieces,maxTokens:64};
}

// Exact results captured in Chromium with both local Qwen checkpoints.
// Demo links use these programs immediately, even without downloaded weights.
export const examples={
 tiny:{title:'Solar Run',model:'Qwen Coder 0.5B',theme:'dawn',ms:6555,
 brief:'Dawn jet game with smooth controls, spread fire, and bonus crystals. Collect 8 gems.',
 code:'play(smooth,spread,wall(1),circle(2),gem(bonus),kill(combo),hit(shock),collect(8))'},
 balanced:{title:'Vesper Flight',model:'Qwen Coder 1.5B',theme:'night',ms:44617,
 brief:'Night jet combat with burst fire, storm waves and a combo bonus. Clear 9 mines.',
 code:'play(inertia,burst,storm(1),circle(4),gem(bonus),kill(charge),hit(damage),clear(9))'}
};
export const skyPrompt=brief=>/\b(?:jet|jets|starfighter|airplane|air combat|fighter plane|plane shooter|flying game|sky shooter|flight game|fly a plane|vesper flight|solar run)\b/i.test(brief)&&!/\b(?:from scratch|no engine|no library|simulation|simulator|website|explain|landing page)\b/i.test(brief);
export function quickSky(brief){
 const night=/\b(night|moon|dark|midnight|vesper)\b/i.test(brief);
 const title=brief.match(/\b(?:named|called)\s+["']?([\w -]{1,27})/i)?.[1].trim()||(night?'Vesper Flight':'Solar Run');
 const code='play(direct,pulse,wave(2),trail(3),gem(boost),kill(repair),hit(slow),'+(/\b(?:gem|gems|collect|crystals)\b/i.test(brief)?'collect(7)':/\b(?:mines|destroy|shoot)\b/i.test(brief)?'clear(8)':'target(6)')+')';
 return {title,code,theme:night?'night':'dawn'};
}
let assets;
export function loadSky(){
 return assets??=Promise.all(['sky-art.js','sky-runtime.js'].map(async path=>{
  const r=await fetch('./'+path+'?v=15');if(!r.ok)throw Error('Could not load the flight engine. Check your connection.');
  return r.text()
 })).catch(e=>{assets=null;throw e});
}
export function skyHTML({title,code,theme},[art,runtime]){
 if(!validSky(code)||!['dawn','night'].includes(theme)||!runtime.includes('/* MISSION */'))throw Error('Incomplete flight program.');
 const name=title.replace(/[^\w -]/g,'').slice(0,27)||'RappForge';
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name}</title>
<style>*{box-sizing:border-box}body{margin:0;display:grid;min-height:100dvh;place-items:center;background:#080f22;color:white;overflow:hidden}main{position:relative;width:min(100vw,177.77777dvh);aspect-ratio:16/9;container-type:inline-size}canvas{display:block;width:100%;height:100%;outline:none;touch-action:none}button{position:absolute;cursor:pointer;border:0;font:bold 2.4cqw Arial;border-radius:3cqw;transition:filter .2s}button:hover{filter:brightness(1.12)}#go{top:67%;left:6.8%;width:25%;height:11%;background:#80ffdb;color:#0f1b3a;box-shadow:0 0 30px #64ffd333}#pause{right:2.4%;top:2%;width:4%;height:6%;font:bold 1.8cqw Arial;color:white;background:#ffffff30}</style></head>
<body data-theme="${theme}"><main><canvas tabindex="0" width="960" height="540" aria-label="Jet arcade game"></canvas><button id="go">Launch</button><button id="pause" hidden aria-label="Pause">Ⅱ</button></main>
<script>
${art}
${runtime.replace('/* MISSION */',()=>code+';')}
</script></body></html>`;
}

export function describeSky(code){
 if(!validSky(code))throw Error('The model returned incomplete flight rules.');
 const [,weapon,spawn,objective,count]=code.match(/^play\(\w+,(\w+),(\w+)\(.+,(clear|collect|target)\((\d)\)\)$/);
 return ({clear:'Destroy '+count*3+' mines',collect:'Collect '+count*3+' crystals',target:'Earn '+count*500+' points'})[objective]+' · '+weapon+' fire · '+spawn+' formation';
}
export function editSky(html,brief){
 const match=html.match(/function startMission\(\)\{\s*(play\([^;]+\));/);
 if(!match||!validSky(match[1])||brief.length>220)return null;
 const code=match[1];
 let next=code,source=html;
 const theme=/\b(day|daytime|sunrise|dawn|sunny)\b/i.test(brief)?'dawn':/\b(night|nighttime|moonlight|dark)\b/i.test(brief)?'night':null;
 if(theme)source=source.replace(/<body data-theme="(night|dawn)">/,'<body data-theme="'+theme+'">');
 for(const words of [pieces[1],pieces[3],pieces[5],pieces[9],pieces[14],pieces[17],pieces[20]]){
  const regex=new RegExp('\\b('+words.join('|')+')\\b','i');
  const word=brief.match(regex)?.[0]?.toLowerCase();
  if(word)next=next.replace(regex,word);
 }
 if(/\b(harder|hard|more mines)\b/i.test(brief))next=next.replace(/(wall|storm|wave)\(\d\)/,'storm(1)').replace(/\(\d\)\)$/,'(9))');
 else if(/\b(easier|easy|fewer mines)\b/i.test(brief))next=next.replace(/(wall|storm|wave)\(\d\)/,'wall(3)').replace(/\(\d\)\)$/,'(6))');
 if(/\b(collect|gather)\b/i.test(brief))next=next.replace(/(target|clear)\(/,'collect(');
 if(/\b(destroy|shoot|clear)\b.*\bmines\b/i.test(brief))next=next.replace(/(collect|target)\(/,'clear(');
 if(!validSky(next)||(next===code&&source===html))return null;
 return {html:source.replace(code,next),summary:describeSky(next)+(theme?' · '+theme:'')};
}
