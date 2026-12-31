import {parseStarter,compileStarter,extractHTML,makePrompt,buildPreview,labels,slug,makeGamePlanPrompt,resolveGamePlan} from './engine.mjs?v=9';
import {publishGitHub,publishVercel} from './publishing.mjs';
import {makeZip} from './zip.mjs';
import {getAccount,endAccount} from './auth-client.mjs?v=9';
import {cloudRequest} from './cloud-client.mjs';
import {GGUFEngine,clearModelDownloads} from './gguf-engine.mjs?v=11';
import {fastChoicePrompt,fastChoiceResult,buildInstantPlan,availableRefinement,samePlan} from './fast-plan.mjs?v=12';
const account=getAccount();
if(!account)throw Error('Sign in first.');
const $=id=>document.getElementById(id), MAX=250000, LEGACY_KEY='rappforge-web-v1', KEY='rappforge-web-account-v1:'+account.id;
let legacyImported=false,revision=null,dirty=false,cloudReady=false,cloudTimer=null,syncing=false,cloudConflict=false,accountDeleted=false,change=0,lastCloudText=null,cloudRetries=0;
const uid=()=>crypto.randomUUID?crypto.randomUUID():Math.random().toString(36).slice(2)+Date.now();
const USAGE=KEY+':usage';function countUsage(){try{localStorage.setItem(USAGE,String(Math.min(999999999,(Number(localStorage.getItem(USAGE))||0)+1)))}catch{}}
let projects=[],currentId=null,activeModel=null,worker=null,busy=false,loading=false,operation=null,token='',errors=[],view='preview',starterPromise=null,epoch=0,saveTimer=null,progressStart=0;
let modelTimer=null,modelStart=0,lastModelEvent=0,loadChoice=null,loadId=null,loadDevice=null,loadStage='',loadMessage='',generationTimer=null,lastGenerationEvent=0,attachment=null,publishing=false,studioOpen=true;
let bgJob=null,bgTimer=null,waitingRefinement=null,pendingRefinement=null,cancelTimer=null;
function blank(name='Untitled project'){return{id:uid(),name,html:'',spec:null,messages:[],versions:[],updated:Date.now()}}
function current(){return projects.find(p=>p.id===currentId)}
function usable(p){return p&&typeof p.id==='string'&&typeof p.html==='string'&&p.html.length<=MAX&&typeof p.name==='string'}
function applyWorkspace(s){if(s&&Array.isArray(s.projects)){projects=s.projects.filter(usable).slice(0,12);currentId=s.currentId;legacyImported=!!s.legacyImported}if(!projects.length){let p=blank();projects=[p];currentId=p.id}if(!current())currentId=projects[0].id}
function loadStore(){try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s){revision=s.revision||null;dirty=!!s.dirty;applyWorkspace(s)}}catch{}if(!projects.length)applyWorkspace(null)}
function snapshotWorkspace(){return {projects:projects.map(({editing,...p})=>p),currentId,legacyImported}}
function persist(){clearTimeout(saveTimer);if(accountDeleted)return;try{localStorage.setItem(KEY,JSON.stringify({...snapshotWorkspace(),revision,dirty}));}catch{$('saveStatus').textContent='Local storage full · export your game';return}if(!cloudReady)$('saveStatus').textContent='Saved locally';}
function save(){dirty=true;change++;clearTimeout(saveTimer);$('saveStatus').textContent='Saving…';saveTimer=setTimeout(persist,160);queueCloud()}
function queueCloud(){clearTimeout(cloudTimer);if(cloudReady&&!cloudConflict)cloudTimer=setTimeout(syncCloud,2200)}
async function syncCloud(){
 if(!dirty||!cloudReady||syncing||cloudConflict||accountDeleted)return;
 syncing=true;const pending=change,data=snapshotWorkspace(),sent=JSON.stringify(data);let retry=false;
 try{const result=await cloudRequest('PUT',{workspace:data,revision});revision=result.revision;lastCloudText=sent;cloudRetries=0;dirty=change!==pending;persist();$('saveStatus').textContent=dirty?'Saving…':'Synced to cloud'}
 catch(e){
  if(e.status===409){
   // Treat only a provably identical saved state as a benign retry; never
   // overwrite a different device's data without explicit user approval.
   let remote=e.data?.workspace!==undefined?e.data:null;
   if(!remote)try{remote=await cloudRequest()}catch{}
   let remoteText=remote?.workspace?JSON.stringify(remote.workspace):null;
   if(remote&&remoteText===sent){revision=remote.revision;lastCloudText=sent;dirty=change!==pending;cloudRetries=0;$('saveStatus').textContent=dirty?'Saving…':'Synced to cloud'}
   else if(remote&&remoteText===lastCloudText&&cloudRetries<3){revision=remote.revision;cloudRetries++;retry=true;$('saveStatus').textContent='Saved locally · syncing again…'}
   else{cloudConflict=true;$('saveStatus').textContent='Sync conflict · resolve in Account'}
  }else{$('saveStatus').textContent='Local copy · cloud sync failed'}
  persist()
 }finally{syncing=false;if(retry){clearTimeout(cloudTimer);cloudTimer=setTimeout(syncCloud,2000*cloudRetries)}else if(dirty&&change!==pending&&!cloudConflict)queueCloud()}
}
async function initCloud(){try{let data=await cloudRequest();
 lastCloudText=data.workspace?JSON.stringify(data.workspace):null;
 if(data.workspace){if(dirty&&revision!==data.revision){cloudConflict=true;$('saveStatus').textContent='Sync conflict · resolve in Account'}else if(!dirty){applyWorkspace(data.workspace);revision=data.revision;renderProject();persist();$('saveStatus').textContent='Synced to cloud'}}
 else if(!dirty){revision=null;dirty=true}
 cloudReady=true;if(!cloudConflict){if(dirty)queueCloud();else $('saveStatus').textContent='Synced to cloud'}
 }catch(e){$('saveStatus').textContent='Local copy · cloud unavailable'}
 updateLegacyButton()
}
async function resolveCloud(){if(busy||syncing)return;try{const data=await cloudRequest();if(dirty&&data.revision!==revision){const take=confirm('A different cloud version exists. OK: load cloud version (your current local changes will be discarded). Cancel: keep your local version.');if(take){applyWorkspace(data.workspace);dirty=false;renderProject()}else if(!confirm('Replace the cloud workspace with this local copy? Other devices will get this version.'))return;}else if(!dirty&&data.workspace){applyWorkspace(data.workspace);renderProject()}
 revision=data.revision;lastCloudText=data.workspace?JSON.stringify(data.workspace):null;cloudReady=true;cloudConflict=false;cloudRetries=0;persist();if(dirty)await syncCloud();else $('saveStatus').textContent='Synced to cloud';$('accountStatus').textContent=cloudConflict?'A cloud conflict is still present. Keep your local copy and retry later.':'Cloud status refreshed.';updateLegacyButton()
 }catch(e){$('accountStatus').textContent=e.message}}
function updateLegacyButton(){try{$('legacyImport').hidden=legacyImported||!JSON.parse(localStorage.getItem(LEGACY_KEY)||'null')?.projects?.some(p=>usable(p)&&(p.html||p.messages?.length))}catch{$('legacyImport').hidden=true}}
function importLegacy(){if(busy)return;try{const old=JSON.parse(localStorage.getItem(LEGACY_KEY)||'null')?.projects?.filter(p=>usable(p)&&(p.html||p.messages?.length))||[];if(!old.length)return;if(!confirm('Copy old projects from this browser into your signed-in account? The original local copy will remain.'))return;if(projects.length===1&&!current().html&&!current().messages.length)projects=[];const items=old.slice(0,12-projects.length).map(p=>({...p,id:uid()}));if(!items.length)return alert('Export and remove an existing project first.');projects.unshift(...items);currentId=items[0].id;legacyImported=true;renderProject();updateLegacyButton();save()}catch(e){alert(e.message)}}
function setStudio(open){studioOpen=open;document.querySelector('.work').classList.toggle('chat-only',!open);$('studioToggle').setAttribute('aria-pressed',String(open))}
function setView(v){setStudio(true);view=v;for(let id of ['preview','code','console'])$(id+'Tab').hidden=id!==v;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('selected',b.dataset.view===v))}
function append(role,text,label='',error=false){current().messages.push({role,text,label,error});current().messages=current().messages.slice(-36);renderMessages();save()}
function renderMessages(){let p=current();$('messages').replaceChildren();$('welcome').hidden=p.messages.length>0;
 for(let [index,m] of p.messages.entries()){let el=document.createElement('div');el.className='message '+m.role+(m.error?' error':'');if(m.label){let small=document.createElement('small');small.textContent=m.label;el.append(small)}let span=document.createElement('span');span.textContent=m.text;el.append(span);
 let actions=document.createElement('div');actions.className='message-actions';
 const button=(label,fn)=>{let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;actions.append(b)};
 button('Copy',()=>copyText(m.text));
 if(m.role==='user')button('Edit prompt',()=>{$('prompt').value=m.text;$('prompt').focus();buttons()});
 if(m.role==='assistant'&&index===p.messages.length-1){button('Retry',()=>{const previous=p.messages.slice(0,index).reverse().find(x=>x.role==='user');if(previous&&!busy){$('prompt').value=previous.text;buttons();$('prompt').focus()}});if(p.html)button('Open program',()=>setView('preview'))}
 el.append(actions);$('messages').append(el)}requestAnimationFrame(()=>{$('chatScroll').scrollTop=$('chatScroll').scrollHeight})}
function renderProjects(){let el=$('projectList'),query=$('projectSearch').value.trim().toLowerCase();el.replaceChildren();for(let p of projects){if(query&&!p.name.toLowerCase().includes(query))continue;let b=document.createElement('button');b.className='project-item'+(p.id===currentId?' current':'');b.disabled=busy;let icon=document.createElement('i');icon.textContent='▧';let name=document.createElement('span');name.textContent=p.name;b.append(icon,name);b.onclick=()=>switchProject(p.id);el.append(b)}}
function switchProject(id){if(busy)return;persist();currentId=id;errors=[];clearAttachment();renderProject();$('sidebar').classList.remove('open');save()}
function newProject(){if(busy)return;persist();if(projects.length>=12){alert('You have 12 projects. Export and remove an old project before creating another.');return}let p=blank();projects.unshift(p);currentId=p.id;clearAttachment();$('projectSearch').value='';renderProject();save();$('prompt').focus();$('sidebar').classList.remove('open')}
function snapshot(){let p=current();if(p.html){p.versions.push({html:p.html,spec:p.spec,name:p.name});p.versions=p.versions.slice(-3)}}
function replaceGame(html,spec,name){if(typeof html!=='string'||html.length>MAX)throw Error('Game exceeds the maximum source size.');snapshot();let p=current();p.html=html;p.spec=spec||null;p.name=name||'Custom game';p.updated=Date.now();$('source').value=html;renderProjects();$('projectTitle').textContent=p.name;run();setView('preview');save();buttons()}
function renderProject(){let p=current();if(!Array.isArray(p.messages))p.messages=[];if(!Array.isArray(p.versions))p.versions=[];$('projectTitle').textContent=p.name;$('source').value=p.html;renderProjects();renderMessages();if(p.html){run();setView('preview')}else{stopPreview();setStudio(false)}buttons();refineUI();$('prompt').value='';$('prompt').focus()}
function updateConsole(){let msg=errors.length?errors.join('\n\n'):current().html?'No runtime errors reported by the preview.':'Run a game to inspect errors.';$('consoleOutput').textContent=msg;$('errorCount').textContent=errors.length?'('+errors.length+')':'';buttons()}
function stopPreview(){$('openGame').hidden=true;const frame=document.createElement('iframe');frame.id='preview';frame.hidden=true;frame.setAttribute('sandbox','allow-scripts');$('preview').replaceWith(frame);$('empty').hidden=false;token='';errors=[];updateConsole()}
function run(){if(!current().html)return;token=uid();errors=[];const p=current(),frame=document.createElement('iframe');frame.id='preview';frame.title='Game preview';frame.referrerPolicy='no-referrer';
 // Never allow custom/imported HTML same-origin privileges. The trusted starter
 // page only accepts a validated game configuration, not executable source.
 if(p.spec){const url='./play.html#'+encodeURIComponent(JSON.stringify({spec:p.spec,token}));frame.src=url;$('openGame').href=url;$('openGame').hidden=false;$('previewStatus').textContent='Built-in game engine'}
 else{frame.setAttribute('sandbox','allow-scripts');frame.srcdoc=buildPreview(p.html,token);$('openGame').hidden=true;$('previewStatus').textContent='Browser sandbox'}
 $('preview').replaceWith(frame);$('empty').hidden=true;updateConsole()}
window.addEventListener('message',e=>{if(e.source!==$('preview').contentWindow||e.data?.rfPreview!==token||typeof e.data.error!=='string')return;if(errors.length<25&&!errors.includes(e.data.error)){errors.push(e.data.error);updateConsole()}});
function buttons(){let has=!!current().html,ai=$('mode').value!=='instant';for(let id of ['exportBtn','publishBtn','play','fullscreen','copyCode','copyView'])$(id).disabled=!has;
 $('undo').disabled=!current().versions.length||busy;$('repair').disabled=!errors.length||!activeModel||busy;$('send').disabled=busy||!$('prompt').value.trim();$('newProject').disabled=busy;$('deleteProject').disabled=busy;$('importBtn').disabled=busy;$('renameBtn').disabled=busy;$('clearThread').disabled=busy;$('mode').disabled=busy;$('source').readOnly=busy;$('fileStatus').textContent=has?'index.html · '+(new Blob([current().html]).size/1024).toFixed(1)+' KB':'No program yet';$('send').title=ai&&!activeModel?'Set up AI or switch to Instant':'Send prompt'}
function showProgress(message){$('buildProgress').hidden=false;$('progressText').textContent=message}
function hideProgress(){$('buildProgress').hidden=true;$('streamBox').hidden=true;$('streamText').textContent=''}
function titleFrom(html){return html.match(/<title[^>]*>([^<]{1,80})<\/title\s*>/i)?.[1].trim()||'Custom program'}
function refineUI(){
 const currentProject=current(),has=availableRefinement(pendingRefinement,currentProject),waiting=!!waitingRefinement,working=!!bgJob;
 $('refineBanner').hidden=!(working||waiting||has);
 $('applyRefinement').hidden=!has||working||waiting;
 $('stopRefinement').hidden=!(working||waiting);
 $('refineMessage').textContent=working?(bgJob.cancelling?'Stopping background AI…':'AI refining '+(projects.find(p=>p.id===bgJob.projectId)?.name||'game')+' in the background · '+Math.floor((Date.now()-bgJob.started)/1000)+'s. You can play or build another instant game.') :waiting?'Game is playable. Model setup is still running; AI refinement will start when ready.':has?'AI refinement ready. Apply it when you want; your running game will not be interrupted.':'';
}
function noteToProject(id,text,label='RAPPFORGE',error=false){
 let p=projects.find(p=>p.id===id);if(!p)return;
 p.messages.push({role:'assistant',text,label,error});p.messages=p.messages.slice(-36);if(id===currentId)renderMessages();save();
}
function finishBackground(){clearInterval(bgTimer);clearTimeout(cancelTimer);bgTimer=cancelTimer=null;bgJob=null;modelUI();refineUI();buttons()}
function cancelBackground(reason='Background refinement stopped. Your playable game is kept.'){
 if(waitingRefinement){let id=waitingRefinement.projectId;waitingRefinement=null;noteToProject(id,reason);refineUI()}
 if(!bgJob||bgJob.cancelling)return;
 bgJob.cancelling=true;noteToProject(bgJob.projectId,reason);worker?.postMessage({type:'cancel'});
 cancelTimer=setTimeout(()=>{if(bgJob?.cancelling)terminate('AI stopped. The playable game is kept; reload the model to use AI again.')},7000);
 refineUI()
}
function startBackground(job){
 if(!activeModel||!worker||busy||bgJob||!projects.some(p=>p.id===job.projectId&&p.html===job.baseHtml))return false;
 bgJob={...job,started:Date.now(),budget:activeModel.id==='balanced'?150:75,cancelling:false};waitingRefinement=null;countUsage();refineUI();modelUI();
 worker.postMessage({type:'generate',messages:fastChoicePrompt(job.brief,job.base,job.previous),maxTokens:1,choices:job.base?['1','2','3']:['1','2','3','4','5','6']});
 bgTimer=setInterval(()=>{if(!bgJob)return;if(Date.now()-bgJob.started>bgJob.budget*1000&&!bgJob.cancelling)cancelBackground('AI refinement reached its '+bgJob.budget+'-second background budget. Your complete instant game is still playable.');refineUI()},1000);
 return true
}
function syncEngine(){let mode=$('mode').value,ai=mode!=='instant',label=activeModel?(activeModel.id==='tiny'?'Qwen Coder 0.5B':'Qwen Coder 1.5B'):'AI not ready';$('sideEngine').textContent=loading?'AI setup running':ai?label:'Instant builder';$('engineSub').textContent=loading?'You can keep building':ai?(activeModel?activeModel.device.toUpperCase()+' · on this device':'Choose or load a model'):'Ready · no download';$('chatMode').textContent=ai?(activeModel?label+(mode==='chat'?' · chat':' · local inference'):loading?'AI initializing · use Instant while waiting':'AI not loaded'):'Instant builder · no AI';$('topEngine').textContent=loading?'Initializing AI':activeModel?label:'Set up AI';$('modelButton').setAttribute('aria-label',$('topEngine').textContent);$('topLed').style.background=activeModel?'#69d0a7':'#f6b971';$('footnote').textContent=mode==='chat'?'Ask ordinary questions, get explanations or coding help. Local model needed.':mode==='game'?'Play immediately; AI proposes refinements in the background.':ai?'Custom HTML, CSS and JavaScript. Longer code can take minutes.':'Unlimited instant game programming. No model or download required.';$('prompt').placeholder=mode==='chat'?'Ask anything…':'Describe your game, app, website or change…';buttons()}
async function storageInfo(){try{let {quota,usage}=await navigator.storage.estimate();$('modelStorage').textContent='Browser storage estimate: '+(usage/1e9).toFixed(2)+' GB used · '+(Math.max(0,quota-usage)/1e9).toFixed(2)+' GB available.'}catch{$('modelStorage').textContent='Browser storage estimate unavailable.'}}
function settings(){if(!$('settings').open)$('settings').showModal();storageInfo()}
let clearingModels=false;
async function clearDownloads(){if(busy||loading||clearingModels||bgJob)return;if(!confirm('Remove cached AI model downloads on this device? Saved games, conversations and your account will remain. You can download models again.'))return;clearingModels=true;terminate('Clearing only AI downloads…');modelUI();try{await clearModelDownloads();modelStatus('AI downloads cleared. Download one model when ready.')}catch(e){modelStatus('Could not remove all downloads: '+(e.message||e))}finally{clearingModels=false;modelUI();storageInfo()}}

function modelUI(){let isBusy=loading||busy||clearingModels||!!bgJob;$('clearModels').disabled=isBusy;$('loadModel').disabled=isBusy;$('unloadModel').disabled=!worker||busy&&operation?.mode!=='instant';$('device').disabled=isBusy;document.querySelectorAll('[name="model"]').forEach(x=>x.disabled=isBusy);$('loadModel').textContent=loading?'Initializing…':activeModel?'Switch / reload model':'Download & activate';$('modelMeter').hidden=!loading;$('modelBanner').hidden=!loading}
function modelStatus(message){loadMessage=message;$('modelStatus').textContent=message;$('modelBannerText').textContent=message}
function stopModelTimer(){clearInterval(modelTimer);modelTimer=null}
function stopGenerationTimer(){clearInterval(generationTimer);generationTimer=null}
function finishBuild(){stopGenerationTimer();busy=false;operation=null;hideProgress();modelUI();buttons();renderProjects()}
function terminate(reason='AI unloaded.'){epoch++;finishBackground();waitingRefinement=null;refineUI();worker?.terminate();worker=null;activeModel=null;loading=false;stopModelTimer();if(busy&&operation?.mode!=='instant')finishBuild();if($('mode').value!=='instant')$('mode').value='instant';modelStatus(reason);modelUI();syncEngine();renderProjects()}
function beginModel(id,choice){epoch++;worker?.terminate();worker=null;activeModel=null;loading=true;loadId=id;loadChoice=choice;loadDevice=null;loadStage='library';modelStart=lastModelEvent=Date.now();$('modelMeterBar').style.width='12%';$('modelBannerTitle').textContent='Preparing AI';modelStatus('Starting inference runtime…');createWorker();modelUI();syncEngine();renderProjects();worker.postMessage({type:'load',id,device:choice});
 stopModelTimer();modelTimer=setInterval(()=>{if(!loading)return;let now=Date.now(),seconds=Math.floor((now-modelStart)/1000);$('modelBannerTitle').textContent='AI setup · '+seconds+'s';$('modelStatus').textContent=loadMessage+' ('+seconds+'s)';if(now-lastModelEvent>(loadDevice==='webgpu'?600000:1800000)){if(loadChoice==='auto'&&loadDevice!=='wasm'){beginModel(loadId,'wasm');modelStatus('GPU did not become ready · retrying with CPU…')}else{terminate('AI setup stopped after a long period without progress. Try 0.5B CPU, keep this tab open, or use Instant.');settings()}}},1000)
}
function createWorker(){const workerEpoch=++epoch;worker=loadId==='balanced'?new GGUFEngine():new Worker('./model-worker.js?v=11',{type:'module'});worker.onmessage=async({data})=>{if(workerEpoch!==epoch)return;switch(data.type){
 case'progress':lastModelEvent=Date.now();loadDevice=data.device||loadDevice;loadStage=data.stage||loadStage;modelStatus(data.message);$('modelMeterBar').style.width=(data.stage==='warmup'?94:data.stage==='initialize'?84:data.stage==='fallback'?25:data.stage==='download'?Math.max(15,Math.floor((data.percent||0)*.65)) :12)+'%';break;
 case'ready':activeModel={id:data.id,device:data.device,dtype:data.dtype};loading=false;stopModelTimer();modelStatus('Ready · real inference check passed · '+data.device.toUpperCase()+' · '+data.dtype+(data.threads?' · '+data.threads+' CPU threads':''));modelUI();syncEngine();renderProjects();if($('settings').open)$('settings').close();if(waitingRefinement){let job=waitingRefinement;waitingRefinement=null;if(!startBackground(job))refineUI()}break;
 case'generating':if(bgJob){refineUI();break}if(busy&&operation?.mode!=='instant'){lastGenerationEvent=Date.now();showProgress((data.chars?'Writing · '+data.chars+' characters':'Starting inference')+' · '+Math.floor((Date.now()-progressStart)/1000)+'s');if(data.text){$('streamBox').hidden=false;$('streamText').textContent=data.text;$('streamBox').scrollTop=$('streamBox').scrollHeight}}break;
 case'result':if(bgJob){
  const job=bgJob;try{if(!job.cancelling){
   const target=projects.find(p=>p.id===job.projectId);
   if(!target||target.html!==job.baseHtml)noteToProject(job.projectId,'AI refinement completed, but a newer edit exists. Your latest game is preserved.','AI GAME BUILDER');
   else{const plan=fastChoiceResult(data.text,job.brief,job.base,job.previous);
    if(plan.source==='instant')noteToProject(job.projectId,'The AI returned an invalid design choice. Your instant game is kept.','AI GAME BUILDER');
    else if(samePlan(job.base,plan.spec))noteToProject(job.projectId,'AI chose the original game design. Your current game already matches the brief.','AI GAME BUILDER');
    else{pendingRefinement={projectId:job.projectId,baseHtml:job.baseHtml,spec:plan.spec};noteToProject(job.projectId,'AI refinement is ready: '+plan.spec.title+' · '+labels[plan.spec.genre]+' · '+plan.spec.theme+' · '+plan.spec.difficulty+'. Click Apply AI refinement above the composer when ready.','AI GAME BUILDER')}
   }
  }}catch(e){noteToProject(job.projectId,'AI refinement was not usable. Your game remains playable. '+e.message,'AI GAME BUILDER')}finally{finishBackground()}break;
 }if(busy&&operation&&operation.mode!=='instant'){try{if(operation.mode==='game'){const op=operation,plan=resolveGamePlan(data.text,op.brief,op.previous),spec=plan.spec;let [shell,runtime]=await starterAssets();if(operation!==op)return;replaceGame(compileStarter(shell,runtime,spec),spec,spec.title);append('assistant','Built '+spec.title+'. '+labels[spec.genre]+' · '+spec.levels+' stages · '+spec.difficulty+' difficulty. '+(plan.source==='instant'?'The model returned an unusable plan, so the Instant engine built your request instead.':plan.source==='assisted'?'AI-assisted plan: RappForge corrected invalid fields and honored your explicit instructions. The tested engine supplies gameplay and graphics.':'Your AI designed the game; RappForge’s tested engine provides the gameplay, graphics and controls.')+' Press Start game in the preview.',plan.source==='instant'?'INSTANT FALLBACK':'AI GAME BUILDER')}else if(operation.mode==='chat'){append('assistant',data.text,'AI CHAT · LOCAL')}else{let html=extractHTML(data.text),name=titleFrom(html);replaceGame(html,null,name);append('assistant','I generated '+name+'. Open the program in the Studio, edit the source, download it or publish it. Generated code can contain mistakes.','AI CODER · LOCAL')}}catch(e){append('assistant',e.message+' Your previous program is unchanged. Try a shorter brief, or use Instant builder.','AI CODER',true)}finally{finishBuild()}}break;
 case'cancelled':if(bgJob)finishBackground();else if(busy){append('assistant','Generation stopped. Your project is unchanged.','RAPPFORGE');finishBuild()}break;
 case'error':if(bgJob){noteToProject(bgJob.projectId,'Background AI stopped: '+data.message+'. Your playable game is kept.','AI GAME BUILDER');finishBackground();break}if(loading){if(loadChoice==='auto'&&loadDevice!=='wasm'){beginModel(loadId,'wasm');modelStatus('GPU initialization failed · trying CPU…')}else{terminate('AI could not initialize: '+data.message+(/space|quota|storage/i.test(data.message)?' · Use Clear AI downloads, then retry with one model.':' · Try 0.5B CPU or Instant builder.'));settings()}}else if(busy&&operation?.mode!=='instant'){append('assistant','Generation failed: '+data.message+' Your saved program is unchanged.','AI CODER',true);finishBuild()}break;
 }};worker.onerror=e=>{if(workerEpoch!==epoch)return;let wasBusy=busy&&operation?.mode!=='instant';terminate('AI runtime could not start. '+String(e.message||'')+' Try CPU fallback.');if(wasBusy)append('assistant','The model worker stopped. Your program is unchanged.','AI CODER',true)}}
function loadModel(){if(loading||busy||clearingModels||bgJob)return;let id=document.querySelector('[name="model"]:checked')?.value||'tiny',device=$('device').value;if(!confirm('Download or reuse the selected model? It may use up to '+(id==='tiny'?'0.9 GB':'0.75 GB')+' plus runtime/cache space. No paid inference API.'))return;try{beginModel(id,device)}catch(e){terminate('Could not start the model: '+e.message)}}
async function starterAssets(){if(!starterPromise)starterPromise=Promise.all(['./starter-shell.txt','./starter-runtime.js?v=9'].map(url=>fetch(url).then(r=>{if(!r.ok)throw Error('Starter engine could not load.');return r.text()}))).catch(e=>{starterPromise=null;throw e});return starterPromise}
async function build(text){
 if(busy||!text.trim())return;
 const mode=$('mode').value,engineMode=mode==='instant'||mode==='game';
 if(!engineMode&&!activeModel){settings();return}
 if(!engineMode&&bgJob){alert('AI is refining another game. Stop that refinement or wait; Instant game is always available.');return}
 let p=current();
 if(engineMode&&p.html&&!p.spec&&!confirm('Game builder creates an engine-based game and will replace custom source. Continue?'))return;
 let attached=attachment,expanded=text+(attached?'\n\nAttached file '+attached.name+':\n'+attached.text:'');
 const previous=p.spec,brief=expanded.slice(0,12000);
 append('user',text+(attached?'\n[Attached: '+attached.name+']':''));$('prompt').value='';clearAttachment();
 busy=true;operation={id:p.id,mode,brief,previous};buttons();modelUI();renderProjects();progressStart=lastGenerationEvent=Date.now();
 if(engineMode){
  showProgress('Compiling a playable game…');let job=null;
  try{
   const result=buildInstantPlan(brief,previous);
   if(result.spec){
    let [shell,runtime]=await starterAssets();if(operation?.id!==p.id)return;
    let spec=result.spec;
    replaceGame(compileStarter(shell,runtime,spec),spec,spec.title);
    append('assistant','Built '+spec.title+' · '+labels[spec.genre]+' · '+spec.levels+' stages. Play now, edit the code, download or publish. '+(mode==='game'?'The game is ready before AI refinement.':'This uses the original instant game compiler, without neural inference.'),'INSTANT GAME');
    if(mode==='game')job={projectId:p.id,baseHtml:p.html,base:spec,brief,previous};
   }else if(mode==='game'&&activeModel&&!bgJob){job={projectId:p.id,baseHtml:p.html,base:null,brief,previous};append('assistant','This request needs AI to choose a supported game genre. Existing program is preserved while the local AI works.','RAPPFORGE')}
   else append('assistant',result.clarification||'Choose a supported game genre. Try Custom code for arbitrary games or apps.','INSTANT GAME');
  }catch(e){append('assistant',e.message,'INSTANT GAME',true)}
  finally{finishBuild()}
  if(job){
   if(activeModel&&!bgJob){if(!startBackground(job))noteToProject(p.id,'Instant game is ready. AI refinement is not available right now.')}
   else if(loading){waitingRefinement=job;refineUI()}
   else noteToProject(p.id,bgJob?'Another AI refinement is running. This game is already playable without waiting.':'Activate a local model to add an AI refinement. The instant game remains playable.');
  }
  return
 }
 showProgress('Starting local inference…');
 try{
  let messages,maxTokens;
  if(mode==='chat'){
   const detailed=/\b(explain in detail|detailed|step by step|comprehensive)\b/i.test(brief);
   const history=[];let older=p.messages.slice(0,-1);for(let i=Math.max(1,older.length-8);i<older.length;i++)if(older[i].label==='AI CHAT · LOCAL'&&older[i-1].role==='user')history.push({role:'user',content:String(older[i-1].text).slice(0,300)},{role:'assistant',content:String(older[i].text).slice(0,400)});
   messages=[{role:'system',content:'You are a helpful general assistant. Answer everyday questions clearly and briefly. Be honest about uncertainty. You cannot browse or execute programs.'},...history.slice(-4),{role:'user',content:brief.slice(0,1600)}];maxTokens=/\b(reply|answer|respond) (?:with )?(?:only|just)\b/i.test(brief)?12:detailed?384:160;
  }else{
   let ctx=p.spec?null:p.html,request=brief;
   if(p.spec&&p.html)request+='\nExisting game: '+JSON.stringify(p.spec);
   if(activeModel.id==='balanced'&&ctx&&ctx.length>5000)throw Error('This source is too large for the compact model context. Use guided game edits or a smaller program.');
   messages=makePrompt(request,ctx,errors);maxTokens=activeModel.id==='balanced'?1150:2048;
  }
  countUsage();worker.postMessage({type:'generate',messages,maxTokens});
  generationTimer=setInterval(()=>{if(!busy)return;let elapsed=Math.floor((Date.now()-progressStart)/1000);if(Date.now()-lastGenerationEvent>120000){terminate('Generation stalled. Try a smaller request or CPU/GPU fallback.');append('assistant','Local inference stopped responding. Your program is unchanged.','RAPPFORGE',true)}else if($('streamBox').hidden)showProgress('Running local inference · '+elapsed+'s · Cancel anytime')},1000);return
 }catch(e){append('assistant',e.message,'AI CODER',true);finishBuild()}
}
$('composer').onsubmit=e=>{e.preventDefault();build($('prompt').value)};
$('prompt').oninput=buttons;$('prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();build($('prompt').value)}};
document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{if(busy)return;$('mode').value=activeModel?'game':'instant';syncEngine();$('prompt').value=b.dataset.prompt;build(b.dataset.prompt)});
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
$('settingsBtn').onclick=$('modelButton').onclick=settings;$('closeSettings').onclick=()=>$('settings').close();$('loadModel').onclick=loadModel;$('clearModels').onclick=clearDownloads;$('unloadModel').onclick=$('modelBannerCancel').onclick=()=>terminate('AI setup stopped. Cached files may remain. Instant is ready.');$('cancelBtn').onclick=()=>{if(busy&&['chat','ai'].includes(operation?.mode)){worker?.postMessage({type:'cancel'});showProgress('Stopping generation…')}else if(busy)finishBuild()};
$('mode').onchange=()=>{syncEngine();if(['ai','chat'].includes($('mode').value)&&!activeModel&&!loading)settings()};
$('stopRefinement').onclick=()=>cancelBackground();
$('applyRefinement').onclick=async()=>{let r=pendingRefinement,p=current();if(!availableRefinement(r,p))return;try{let [shell,runtime]=await starterAssets();if(!availableRefinement(r,current()))return;replaceGame(compileStarter(shell,runtime,r.spec),r.spec,r.spec.title);pendingRefinement=null;append('assistant','Applied AI refinement. Your previous game version can be restored with Undo.','AI GAME BUILDER');refineUI()}catch(e){alert(e.message)}};
$('projectList').oncontextmenu=e=>{e.preventDefault();let b=e.target.closest('button.project-item');if(!b||busy)return;let p=projects.find(p=>p.name===b.querySelector('span')?.textContent);if(p&&confirm('Delete project "'+p.name+'"? Export it first if you want to keep it.')){projects=projects.filter(x=>x.id!==p.id);if(!projects.length)projects.push(blank());if(!current())currentId=projects[0].id;renderProject();save()}};
$('newProject').onclick=newProject;$('workspaceNav').onclick=()=>{$('sidebar').classList.remove('open');$('prompt').focus()};$('mobileNav').onclick=()=>$('sidebar').classList.toggle('open');
$('clearThread').onclick=()=>{if(!busy&&confirm('Clear this conversation? The game and versions will be preserved.')){current().messages=[];renderMessages();save()}};
$('play').onclick=()=>{run();setView('preview')};$('fullscreen').onclick=()=>{$('previewTab').requestFullscreen?.().catch(()=>{})};
$('source').oninput=()=>{if($('source').value.length>MAX){$('source').value=current().html;return}let p=current();if(!p.editing){snapshot();p.editing=true;setTimeout(()=>{p.editing=false},1500)}p.html=$('source').value;p.spec=null;save();buttons()};
$('undo').onclick=()=>{let p=current(),v=p.versions.pop();if(!v)return;Object.assign(p,v);renderProject();save()};
$('copyCode').onclick=$('copyView').onclick=async()=>{try{await navigator.clipboard.writeText(current().html);$('copyCode').textContent='Copied';setTimeout(()=>$('copyCode').textContent='Copy code',1200)}catch{$('source').select()}};
$('repair').onclick=()=>{$('mode').value='ai';syncEngine();build('Fix the reported runtime errors while keeping the original gameplay.')};
function copyText(text){return navigator.clipboard.writeText(text).catch(()=>alert('Clipboard unavailable; select the text and copy manually.'))}
function download(blob,name){let a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),4000)}
$('exportBtn').onclick=()=>$('downloadDialog').showModal();$('closeDownload').onclick=()=>$('downloadDialog').close();
$('downloadHTML').onclick=()=>{download(new Blob([current().html],{type:'text/html;charset=utf-8'}),slug(current().name)+'.html');$('downloadDialog').close()};
$('downloadZip').onclick=()=>{download(makeZip({'index.html':current().html,'README.txt':'RappForge project\nOpen index.html in a browser. To host, upload this folder to GitHub or a static host such as Vercel. Review generated code before running or publishing.'}),slug(current().name)+'.zip');$('downloadDialog').close()};
$('studioToggle').onclick=()=>setStudio(!studioOpen);$('projectSearch').oninput=renderProjects;
$('renameBtn').onclick=()=>{let n=prompt('Project name',current().name);if(n?.trim()){current().name=n.trim().slice(0,80);$('projectTitle').textContent=current().name;renderProjects();save()}};
function clearAttachment(){attachment=null;$('attachmentChip').hidden=true;$('attachInput').value=''}
$('attachBtn').onclick=()=>$('attachInput').click();$('clearAttachment').onclick=clearAttachment;$('attachInput').onchange=async()=>{let f=$('attachInput').files[0];if(!f)return;if(f.size>12000){alert('Choose a text/code file under 12 KB.');clearAttachment();return}attachment={name:f.name,text:await f.text()};$('attachmentName').textContent=f.name;$('attachmentChip').hidden=false;if($('mode').value==='instant'){$('mode').value='ai';syncEngine()}};
function publishTab(which){$('gitPanel').hidden=which!=='git';$('vercelPanel').hidden=which!=='vercel';$('tabGit').classList.toggle('selected',which==='git');$('tabVercel').classList.toggle('selected',which==='vercel');$('copyRepoURL').disabled=!current().github?.url}
function publishNotice(message){$('publishStatus').textContent=message}
function publishResult(message,url){let div=$('publishResult');div.replaceChildren();let txt=document.createElement('span');txt.textContent=message;div.append(txt);if(url){let a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=url;div.append(a)}div.hidden=false}
function publishBusy(value){publishing=value;for(let id of ['publishGit','publishVercel','closePublish','tabGit','tabVercel'])$(id).disabled=value}
function publishOpen(){if(!current().html)return;let p=current();$('publishName').textContent=p.name+' · index.html';$('gitRepo').value=p.github?.repo?.split('/')[1]||slug(p.name);$('gitOwner').value=p.github?.repo?.split('/')[0]||'';$('createRepo').checked=!p.github;$('ownerField').hidden=$('createRepo').checked;$('privateField').hidden=!$('createRepo').checked;$('vercelProject').value=p.vercelName||slug(p.name).slice(0,70);$('gitToken').value=$('vercelToken').value='';$('publishResult').hidden=true;publishNotice('');publishTab('git');$('publishDialog').showModal()}
$('publishBtn').onclick=publishOpen;$('closePublish').onclick=()=>{if(!publishing)$('publishDialog').close()};$('publishDialog').addEventListener('cancel',e=>{if(publishing)e.preventDefault()});$('publishDialog').addEventListener('close',()=>{$('gitToken').value=$('vercelToken').value=''});
$('tabGit').onclick=()=>publishTab('git');$('tabVercel').onclick=()=>publishTab('vercel');$('createRepo').onchange=()=>{$('ownerField').hidden=$('createRepo').checked;$('privateField').hidden=!$('createRepo').checked};$('copyRepoURL').onclick=()=>copyText(current().github?.url||'');
$('publishGit').onclick=async()=>{if(publishing)return;let token=$('gitToken').value.trim(),repo=$('gitRepo').value.trim(),owner=$('gitOwner').value.trim(),create=$('createRepo').checked,privateRepo=$('privateRepo').checked;if(!token){publishNotice('Paste a GitHub access token first.');return}if(!confirm('Publish index.html '+(create?'to a new '+(privateRepo?'private':'public')+' repository '+repo:'to '+owner+'/'+repo)+'? The source will be sent to GitHub.'))return;
 $('gitToken').value='';publishBusy(true);$('publishResult').hidden=true;try{let result=await publishGitHub({token,repo,owner,create,privateRepo,html:current().html,approveExisting:r=>confirm('Target: '+r.full_name+' ('+(r.private?'private':'public')+'). Continue?'),approveOverwrite:()=>confirm('Replace the existing index.html? Other repository files will not be changed.'),progress:publishNotice});current().github=result;save();publishNotice('GitHub commit completed.');publishResult('Repository published. To host it, select Vercel and import this repository.',result.url);$('copyRepoURL').disabled=false;$('createRepo').checked=false;$('gitOwner').value=result.repo.split('/')[0];$('ownerField').hidden=false;$('privateField').hidden=true}catch(e){publishNotice(e.message)}finally{token='';publishBusy(false)}};
$('publishVercel').onclick=async()=>{if(publishing)return;let token=$('vercelToken').value.trim(),name=$('vercelProject').value.trim(),team=$('vercelTeam').value.trim();if(!token){publishNotice('Paste a Vercel access token or use the GitHub import option.');return}if(!confirm('Create or update production deployment '+name+'? Your source will be uploaded to Vercel and may be publicly accessible.'))return;$('vercelToken').value='';publishBusy(true);$('publishResult').hidden=true;try{let result=await publishVercel({token,name,team,html:current().html,progress:publishNotice});current().vercelName=name;current().deployment=result;save();publishNotice(result.state==='READY'?'Deployment ready.':'Deployment submitted; check status in Vercel.');publishResult(result.state==='READY'?'Live deployment':'Deployment status: '+result.state,result.url||'https://vercel.com/dashboard')}catch(e){publishNotice(e.message)}finally{token='';publishBusy(false)}};
$('importBtn').onclick=()=>$('importInput').click();$('importInput').onchange=async()=>{let f=$('importInput').files[0];$('importInput').value='';if(!f)return;if(f.size>MAX)return alert('Choose an HTML file under 250 KB.');try{replaceGame(await f.text(),null,f.name.replace(/\.html?$/i,''));append('assistant','Loaded '+f.name+' in the sandbox. You can edit the source or revise it with AI coder.','IMPORT')}catch(e){alert(e.message)}};
function removeProject(p){if(busy||!p)return;if(confirm('Delete "'+p.name+'" from your workspace? Download it first if you want to keep it.')){projects=projects.filter(x=>x.id!==p.id);if(!projects.length)projects.push(blank());if(!current())currentId=projects[0].id;renderProject();save()}}
$('deleteProject').onclick=()=>removeProject(current());
$('legacyImport').onclick=importLegacy;
$('quickAI').onclick=()=>{$('mode').value='game';syncEngine();if(activeModel)$('prompt').focus();else settings()};
$('quickInstant').onclick=()=>{$('mode').value='instant';syncEngine();$('prompt').focus()};
$('accountName').textContent=account.username;$('accountAvatar').textContent=account.username[0].toUpperCase();
$('accountButton').onclick=()=>{$('accountDetail').textContent='Signed in as '+account.username;$('accountProjectCount').textContent=projects.length+' / 12 projects';$('usageCount').textContent=(Number(localStorage.getItem(USAGE))||0)+' AI requests on this device';$('accountStatus').textContent='';$('accountDialog').showModal()};
$('closeAccount').onclick=()=>$('accountDialog').close();
$('syncNow').onclick=resolveCloud;
$('signOut').onclick=async()=>{if(busy&&!confirm('Stop generation and sign out?'))return;try{persist();if(dirty&&!cloudConflict)await syncCloud();if(dirty&&!confirm('Some changes have not synced. Sign out and keep a local copy?'))return;await endAccount('logout','',()=>worker?.terminate())}catch(e){$('accountStatus').textContent=e.message}};
$('deleteAccount').onclick=async()=>{if(busy||syncing){$('accountStatus').textContent='Wait for the current operation.';return}const pwd=$('deletePassword').value;if(!pwd||!confirm('Permanently delete your account and cloud projects?'))return;$('deleteAccount').disabled=true;try{await endAccount('delete',pwd,()=>{accountDeleted=true;clearTimeout(cloudTimer);worker?.terminate();localStorage.removeItem(KEY)})}catch(e){$('accountStatus').textContent=e.message;$('deleteAccount').disabled=false}};
window.addEventListener('pagehide',persist);
window.addEventListener('online',()=>{if(dirty)resolveCloud()});
loadStore();renderProject();syncEngine();modelUI();updateLegacyButton();initCloud();starterAssets().catch(()=>{});
