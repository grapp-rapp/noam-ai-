const patterns = {
  platform:/\b(platform(?:er|ing)?|side[- ]?scroll(?:er|ing)?|jump(?:ing)?|parkour|adventure|crystals?)\b/i,
  arena:/\b(arena|surviv(?:al|e)|waves?|drones?|zombies?|shooter|top[- ]?down)\b/i,
  racing:/\b(rac(?:e|er|ing)|driv(?:e|ing)|cars?|tracks?|rally|speedway)\b/i,
  space:/\b(space|spaceships?|starships?|asteroids?|galaxy|spacecraft)\b/i,
  sports:/\b(football|soccer|sports?|goalkeeper|penalty|pitch)\b/i,
  dungeon:/\b(first[- ]?person|maze|dungeon|labyrinth|exploration|explor(?:e|ing)|3d|rpg|open[- ]?world)\b/i
};
const themes={neon:/\b(neon|cyberpunk|futuristic|cyber|sci[- ]?fi)\b/i,forest:/\b(forest|jungle|woods|woodland|green|nature|medieval)\b/i,desert:/\b(desert|sand|dunes?|canyon|wasteland|sunset)\b/i,frost:/\b(frost|ice|icy|snow(?:y)?|winter|arctic|frozen)\b/i};
const titles={platform:'Crystal Horizon',arena:'Drone Outpost',racing:'Velocity Break',space:'Orbital Drift',dungeon:'Echo Labyrinth',sports:'Floodlight League'};
export const labels={platform:'Platform adventure',arena:'Arena survival',racing:'Arcade racing',space:'Space combat',dungeon:'First-person exploration',sports:'Arcade football'};
const words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const number=s=>words[s.toLowerCase()]??Number(s);
const bound=(v,min,max)=>Math.min(max,Math.max(min,v));
function findFirst(text,dict){return Object.entries(dict).map(([key,re])=>[key,text.search(re)]).filter(x=>x[1]>=0).sort((a,b)=>a[1]-b[1])[0]?.[0]}
export function parseStarter(prompt,previous){
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>12000)throw Error('Describe your game in 1–12000 characters.');
 let text=prompt.trim(),old=/\b(new game|start over|from scratch|another game)\b/i.test(text)?null:previous;
 let genre=findFirst(text,patterns),theme=findFirst(text,themes),changes=[];
 // Specific genre disambiguation: space combat and first-person descriptions precede generic words.
 if(/\b(first[- ]?person|maze|dungeon|labyrinth)\b/i.test(text))genre='dungeon';
 else if(/\b(space|spaceship|starship|asteroid)\b/i.test(text))genre='space';
 else if(/\b(rac(?:e|er|ing)|cars?|rally)\b/i.test(text))genre='racing';
 else if(/\b(football|soccer|goalkeeper|penalty)\b/i.test(text))genre='sports';
 else if(/\b(platform(?:er|ing)?|parkour)\b/i.test(text))genre='platform';
 if(!old&&!genre)return {clarification:'Instant builder supports racing, platform adventures, arena survival, space combat, arcade football and first-person mazes. Choose one of those, or use AI coding to write a custom program.'};
 let spec={...(old||{genre,title:titles[genre],theme:'neon',difficulty:'normal',levels:3,seed:42})};
 if(genre&&genre!==spec.genre){spec.genre=genre;spec.title=titles[genre];changes.push(labels[genre])}
 if(theme&&theme!==spec.theme){spec.theme=theme;changes.push(theme+' theme')}
 let difficulty;
 if(/\b(harder|more difficult|more challenging|more enemies|faster enemies)\b/i.test(text))difficulty={easy:'normal',normal:'hard',hard:'hard'}[spec.difficulty];
 else if(/\b(easier|less difficult|fewer enemies|slower enemies)\b/i.test(text))difficulty={hard:'normal',normal:'easy',easy:'easy'}[spec.difficulty];
 else if(/\b(hard|expert|challenging|difficult)\b/i.test(text))difficulty='hard';
 else if(/\b(easy|beginner|casual)\b/i.test(text))difficulty='easy';
 else if(/\b(normal|medium) difficulty\b/i.test(text))difficulty='normal';
 if(difficulty&&difficulty!==spec.difficulty){spec.difficulty=difficulty;changes.push(difficulty+' difficulty')}
 let re='(\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)', stage='(?:levels?|stages?|waves?|tracks?)';
 let add=text.match(new RegExp('\\b(add|remove|subtract)\\s+'+re+'\\s+(?:more\\s+)?'+stage+'\\b','i')),explicit=text.match(new RegExp('\\b'+re+'\\s+'+stage+'\\b','i'));
 let levels=add?bound(spec.levels+(add[1].toLowerCase()==='add'?1:-1)*number(add[2]),1,8):explicit?bound(number(explicit[1]),1,8):/\b(more|extra)\s+(levels?|stages?|waves?|tracks?)\b/i.test(text)?Math.min(8,spec.levels+1):/\b(fewer|less)\s+(levels?|stages?|waves?|tracks?)\b/i.test(text)?Math.max(1,spec.levels-1):spec.levels;
 if(levels!==spec.levels){spec.levels=levels;changes.push(levels+' stages')}
 let seed=text.match(/\bseed\s*[:=]?\s*(\d{1,10})\b/i);
 if(seed&&Number(seed[1])<=4294967295&&Number(seed[1])!==spec.seed){spec.seed=Number(seed[1]);changes.push('new seed')}
 else if(/\b(new map|random map|different map|new layout|different layout|randomize)\b/i.test(text)){spec.seed=(Math.imul(spec.seed,1664525)+1013904223)>>>0;changes.push('new map')}
 let title=text.match(/\b(?:call it|name it|called|named|title\s*:)\s*(?:"([^"]+)"|“([^”]+)”|([^\n.!?;,]+))/i);
 if(title){let name=title.slice(1).find(Boolean).trim().slice(0,80);if(name&&name!==spec.title){spec.title=name;changes.push('title: '+name)}}
 if(old&&!changes.length)return{clarification:'I can change the genre, theme, difficulty, stages, name or map. For a new mechanic, select AI coding. Try “make it harder” or “add two stages”.'};
 return {spec,changes};
}
export function compileStarter(shell,runtime,spec){
 let json=JSON.stringify(spec).replace(/[<>&]/g,c=>({'<':'\\u003c','>':'\\u003e','&':'\\u0026'}[c]));
 return shell.replace('__RF_RUNTIME__',()=>runtime).replace('__RF_SPEC__',()=>json);
}
export function extractHTML(text){
 if(typeof text!=='string')throw Error('The model returned no code.');
 let start=text.search(/<!doctype\s+html\b[^>]*>|<html\b[^>]*>/i);
 if(start<0)throw Error('The AI did not return a complete HTML game. Try a smaller, clearer prompt.');
 let tail=text.slice(start),end=tail.search(/<\/html\s*>/i);
 if(end<0)throw Error('The model ran out of space before finishing the file. Try a simpler game or split the task.');
 let output=tail.slice(0,end+tail.slice(end).match(/<\/html\s*>/i)[0].length);
 if(output.length>250000||!/<(?:body|script)\b/i.test(output))throw Error('The response is too large or has no page content.');
 return output;
}
// These are reminders, never a claim that runtime behavior is verified.
export function reviewProgram(html,brief){
 const scripts=Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi),x=>x[1]).join('\n');
 const needs=[];
 if(/\b(game|clicker|win|score|counter|button|interactive)\b/i.test(brief)&&!scripts.trim()&&!/\son(click|input|submit)\s*=/i.test(html))needs.push('interactivity');
 if(/\b(win|victory|game over|winner|lose|winning)\b/i.test(brief)&&!/(?:\bif\s*\(|>=|===|<=|\bswitch\s*\()/.test(scripts))needs.push('the end condition');
 if(/\b(restart|reset|play again)\b/i.test(brief)&&!/(?:restart|reset|reload|again)/i.test(html))needs.push('restart');
 return needs;
}
export function makePrompt(prompt,source,errors=[]){
 const system='Write one short complete HTML file only. Use inline CSS and JavaScript. No external assets, network or music. Use original designs. For games implement controls, scoring, win or loss checks and restart. Finish with </html>.';
 if(source&&source.length>13000)throw Error('This project is too long for a small local model. Use a shorter custom game or export and edit the source.');
 return [{role:'system',content:system},{role:'user',content:source?'Revise this complete program per the request, preserving existing features. Return the entire updated HTML.\nRequest: '+prompt+'\nPreview errors: '+errors.slice(0,8).join('\n').slice(0,1500)+'\nCurrent HTML:\n'+source:'Create a complete original browser program based on this brief:\n'+prompt.slice(0,10000)}];
}
export function buildPreview(html, token){
 let csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; worker-src blob:; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'";
 let code='(function(){const send=e=>parent.postMessage({rfPreview:'+JSON.stringify(token)+',error:String(e).slice(0,700)},"*");addEventListener("error",e=>send(e.message||"Resource load failed"));addEventListener("unhandledrejection",e=>send(e.reason?.message||e.reason));const old=console.error;console.error=(...a)=>{send(a.map(String).join(" "));old.apply(console,a)};})();';
 // Put the restrictive policy and error bridge inside an existing head, or prepend a head.
 const inject='<meta http-equiv="Content-Security-Policy" content="'+csp+'"><script>'+code+'<\/script>';
 const clean=html.replace(/^\s*<!doctype[^>]*>/i,'');
 if(/<head(?:\s[^>]*)?>/i.test(clean))return '<!doctype html>'+clean.replace(/<head(?:\s[^>]*)?>/i,m=>m+inject);
 if(/<html(?:\s[^>]*)?>/i.test(clean))return '<!doctype html>'+clean.replace(/<html(?:\s[^>]*)?>/i,m=>m+'<head>'+inject+'</head>');
 return '<!doctype html><html><head>'+inject+'</head><body>'+clean+'</body></html>';
}
export const slug=s=>String(s||'game').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'game';

// The model chooses a compact game specification; the tested original runtime
// supplies complete game rules, animated rendering, menus, levels and controls.
export function makeGamePlanPrompt(brief,previous){
 const system='Return ONLY one JSON object. Design an original playable game from the request. Keys: genre (platform, arena, racing, space, dungeon, sports), title (short original name), theme (neon, forest, desert, frost), difficulty (easy, normal, hard), levels (1-8), seed (integer). Select the nearest genre and follow requested theme, difficulty, stages. No markdown. Example: {"genre":"racing","title":"Dust Runner","theme":"desert","difficulty":"normal","levels":3,"seed":42}';
 return [{role:'system',content:system},{role:'user',content:(previous?'Current game: '+JSON.stringify(previous)+'\nChange request: ':'Create: ')+String(brief).slice(0,1800)}];
}
export function parseGamePlan(text){
 const m=String(text).match(/\{[^{}]*\}/g)||[];
 for(const item of m){try{const s=JSON.parse(item);
  if(!Object.hasOwn(labels,s.genre)||!Object.hasOwn(themes,s.theme)||!['easy','normal','hard'].includes(s.difficulty)||typeof s.title!=='string'||!s.title.trim()||!Number.isInteger(s.levels)||s.levels<1||s.levels>8)continue;
  return {genre:s.genre,title:s.title.trim().slice(0,80),theme:s.theme,difficulty:s.difficulty,levels:s.levels,seed:Number.isInteger(s.seed)?s.seed>>>0:42};
 }catch{}}
 throw Error('The model did not return a usable game plan. Try asking for racing, space, platform, arena, football or a first-person maze, or use Instant.');
}

// Local small models sometimes return a partially valid plan. Use their valid
// fields, preserve the user's explicit constraints, and report deterministic
// repairs. Never execute model text or invent an inference result.
export function resolveGamePlan(text,brief,previous=null){
 let raw=null,strict=false;
 try{raw=parseGamePlan(text);strict=true}catch{
  for(const m of String(text).match(/\{[^{}]*\}/g)||[]){try{const x=JSON.parse(m);if(x&&typeof x==='object'&&['genre','title','theme','difficulty','levels','seed'].some(k=>Object.hasOwn(x,k))){raw=x;break}}catch{}}
 }
 let requested=parseStarter(brief,previous),base=requested.spec||previous;
 if(!raw){if(base)return {spec:base,source:'instant'};throw Error('The model returned no usable plan. Choose a supported genre or try Custom code.')}
 const validGenre=Object.hasOwn(labels,raw.genre)?raw.genre:findFirst(String(raw.genre||''),patterns);
 const genre=validGenre||base?.genre;
 if(!genre)throw Error('The model did not choose a supported game genre. Ask for racing, platform adventure, arena survival, space or a first-person maze.');
 let spec={genre,title:typeof raw.title==='string'&&raw.title.trim()?raw.title.trim().slice(0,80):base?.title||titles[genre],theme:Object.hasOwn(themes,raw.theme)?raw.theme:base?.theme||'neon',difficulty:['easy','normal','hard'].includes(raw.difficulty)?raw.difficulty:base?.difficulty||'normal',levels:Number.isFinite(Number(raw.levels))&&Number(raw.levels)>0?bound(Math.round(Number(raw.levels)),1,8):base?.levels||3,seed:Number.isInteger(raw.seed)?raw.seed>>>0:base?.seed??42};
 const initial=JSON.stringify(spec);
 if(previous&&requested.spec){
  // A follow-up's explicit edits are computed once against its previous state.
  for(const k of Object.keys(spec))if(requested.spec[k]!==previous[k])spec[k]=requested.spec[k];
 }else if(!previous){
  // Direct requirements (e.g. a forest theme and 3 levels) beat model guesses.
  const req=parseStarter(brief,spec);
  if(req.spec)spec=req.spec;
 }
 // A genre mistake must not discard the actual title specified in the prompt.
 return {spec,source:strict&&JSON.stringify(spec)===initial?'model':'assisted'};
}
