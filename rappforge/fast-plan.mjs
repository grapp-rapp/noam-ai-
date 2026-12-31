// Short, validated neural refinement. The instant compiler already constructs the
// playable program; this bounded model request only chooses design refinements.
import {parseStarter,labels,resolveGamePlan} from './engine.mjs';
const themes=['neon','forest','desert','frost'],difficulties=['easy','normal','hard'];
export function fastPlanPrompt(brief,base,previous=null){
 if(!base)return [{role:'system',content:'Choose a playable game. Return only JSON with genre (platform,arena,racing,space,dungeon,sports), title, theme (neon,forest,desert,frost), difficulty (easy,normal,hard), levels (1-8), seed (integer). No explanation.'},{role:'user',content:String(brief).slice(0,600)}];
 return [{role:'system',content:'You design games. Refine the game using ONLY a short JSON object with fields title, theme (neon,forest,desert,frost), difficulty (easy,normal,hard), seed (integer). Respect user requests. No prose.'},{role:'user',content:'Game: '+JSON.stringify(base)+'\nRequest: '+String(brief).slice(0,500)}];
}
export function fastPlanResult(output,brief,base,previous=null){
 if(!base)return resolveGamePlan(output,brief,previous);
 let raw;for(let match of String(output).match(/\{[^{}]*\}/g)||[]){try{let x=JSON.parse(match);if(x&&typeof x==='object'){raw=x;break}}catch{}}
 if(!raw)return {source:'instant',spec:base};
 let spec={...base};const initial=JSON.stringify(spec);
 // Keep requested genre and level count. For an existing game, explicit edits
 // must not be undone by a weak model; preserve title/theme/difficulty if asked.
 const old=previous;
 if(typeof raw.title==='string'&&raw.title.trim()&&!/\b(call it|name it|called|named|title\s*:)/i.test(brief)&&!old)spec.title=raw.title.trim().slice(0,80);
 if(themes.includes(raw.theme)&&!(/\b(neon|cyberpunk|futuristic|forest|jungle|woods|woodland|medieval|desert|sand|dunes?|canyon|wasteland|sunset|frost|ice|icy|snow|winter|arctic|frozen)\b/i.test(brief))&&!old)spec.theme=raw.theme;
 if(difficulties.includes(raw.difficulty)&&!(/\b(hard|easy|normal|medium|harder|easier|difficult|challenging|beginner|expert)\b/i.test(brief))&&!old)spec.difficulty=raw.difficulty;
 // Seed changes are useful only for a new map or initial design.
 if(Number.isInteger(raw.seed)&&!(/\bseed\b/i.test(brief))&&(!old||/\b(new map|random|layout)\b/i.test(brief)))spec.seed=raw.seed>>>0;
 return {spec,source:JSON.stringify(spec)===initial?'confirmed':'assisted'};
}
export function buildInstantPlan(brief,previous){
 const result=parseStarter(brief,previous);return result.spec?{...result,source:'instant'}:result;
}
export const samePlan=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function availableRefinement(job,project){return !!job&&!!project&&job.projectId===project.id&&job.baseHtml===project.html&&!!job.spec}
