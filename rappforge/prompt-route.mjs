// Keep the Instant game path fast. AI setup always requires a user action.
import {parseStarter} from './engine.mjs?v=13';
export function classifyPrompt(input, previous=null) {
 const text=String(input).trim();
 if (!text || text.length>12000) return 'instant';
 const ask=/^(?:what(?:'s| is| are| does| do| can| would| if)|why|when|where|who|which|how|explain|tell me|help me understand|is there|is it|are there|does|do you|hello|hi|hey|thanks|thank you)\b/i;
 const request=/^(?:(?:please|can you|could you|would you|will you|i want (?:you )?to)\s+)*(?:create|write|build|code|make|program|develop|implement|design|fix|add|change|remove|turn|upgrade|improve|update|generate)\b/i;
 if(!request.test(text)&&(ask.test(text)||/\?\s*$/.test(text)||/^[\d\s.+*/()÷×^=−-]+$/.test(text)))return 'chat';
 if(/\b(?:a website|an app|web app|landing page|html page|html file|calculator|click counter|javascript code|webpage)\b/i.test(text))return 'ai';
 if(parseStarter(text,previous).spec)return 'instant';
 if(request.test(text)||/\b(?:game|website|app|program|simulator|clicker|character)\b/i.test(text))return 'ai';
 return 'instant';
}
export function basicMath(input){
 const m=String(input).trim().match(/^(?:(?:what(?:'s| is)|calculate)\s+)?(-?\d{1,8})\s*([-+*×x÷/−])\s*(-?\d{1,8})\s*[?=]?$/i);
 if(!m)return null;
 const a=Number(m[1]), b=Number(m[3]), op=m[2].toLowerCase();
 const value=op==='+'?a+b:['-','−'].includes(op)?a-b:['/','÷'].includes(op)?a/b:a*b;
 return Number.isSafeInteger(value)?String(value):null
}
