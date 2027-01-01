/* Only first-party game logic runs on this page. No raw HTML or JS accepted. */
'use strict';
(function(){
 let input={};try{input=JSON.parse(decodeURIComponent(location.hash.slice(1)))}catch{}
 let x=input?.spec||{},token=typeof input?.token==='string'?input.token.slice(0,100):'';
 let choose=(v,list,fallback)=>list.includes(v)?v:fallback;
 let spec={genre:choose(x.genre,['racing','platform','arena','space','dungeon','sports'],'racing'),theme:choose(x.theme,['neon','forest','desert','frost'],'neon'),difficulty:choose(x.difficulty,['easy','normal','hard'],'normal'),levels:Number.isInteger(x.levels)?Math.max(1,Math.min(8,x.levels)):3,seed:Number.isInteger(x.seed)?x.seed>>>0:42,title:typeof x.title==='string'?x.title.slice(0,80):'RappForge Game'};
 if(typeof x.rules==='string'&&x.rules.length<=70)spec.rules=x.rules;
 const report=e=>{if(parent!==window)parent.postMessage({rfPreview:token,error:String(e).slice(0,700)},location.origin)};
 addEventListener('error',e=>report(e.message));addEventListener('unhandledrejection',e=>report(e.reason?.message||e.reason));
 document.title=spec.title;
 if(spec.genre!=='dungeon'){document.getElementById('tl').hidden=true;document.getElementById('tr').hidden=true}
 RFGame(spec);
})();
