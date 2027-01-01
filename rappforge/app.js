import {ideas3D,request3D,check3DSource,kit3D} from './three-code.mjs?v=19';
import {quick3D} from './quick-3d.mjs?v=19';
import {artPlan,artFiles,artRequest,artSource,artPrompts,toolkit} from './art-code.mjs?v=18';
import {visualFiles} from './art-host.mjs?v=19';
import {saveDraft,loadDraft,clearDraft} from './workspace-store.mjs?v=17';
import {checkGame} from './quality-check.mjs?v=19';
import {sessionModel} from './compact-model.mjs?v=17';
import {bundleFiles,validateFiles,fileEditor} from './project-files.mjs?v=17';
import {outline,requestFunction,functionSource,fileRequest,fileSource,creatorAnswer} from './project-gen.mjs?v=17';
import {shellFiles} from './canvas-shell.mjs?v=17';
import {LocalEngine} from './local-engine.mjs?v=18';
import {otherModels,prepareBoth,startOne,importModel,modelURL,shelfStatus,shelfFile,clearShelf} from './model-shelf.mjs?v=21';
import {skyPrompt,quickSky,skyRequest,describeSky,loadSky,skyHTML,editSky} from './sky-code.mjs?v=15';
import {fastEdit} from './patch-code.mjs?v=15';
import {classifyPrompt,basicMath} from './prompt-route.mjs?v=14';
import {parseStarter,compileStarter,extractHTML,reviewProgram,makePrompt,buildPreview,labels,slug,makeGamePlanPrompt,resolveGamePlan} from './engine.mjs?v=17';
import {publishGitHub,publishVercel} from './publishing.mjs?v=17';
import {makeZip} from './zip.mjs';
import {getAccount,endAccount,cloudRequest} from './cloud-client.mjs?v=13';
import {GGUFEngine,clearModelDownloads} from './gguf-engine.mjs?v=18';
import {ruleRequest,ruleResult,fastChoicePrompt,fastChoiceResult,buildInstantPlan,availableRefinement,samePlan} from './fast-plan.mjs?v=15';
const account=getAccount();
if(!account)throw Error('Sign in first.');
const $=id=>document.getElementById(id), MAX=1150000, LEGACY_KEY='rappforge-web-v1', KEY='rappforge-web-account-v1:'+account.id;
const svgIcon=name=>{const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS('http://www.w3.org/2000/svg','use');svg.setAttribute('class','ico');svg.setAttribute('aria-hidden','true');use.setAttribute('href','#ico-'+name);svg.append(use);return svg};
const tabModels=new WeakSet();
let modelFile=null,queued=null,cancelBuildTimer=null;
let legacyImported=false,revision=null,dirty=false,cloudReady=false,cloudTimer=null,syncing=false,cloudConflict=false,accountDeleted=false,change=0,lastCloudText=null,cloudRetries=0;
const uid=()=>crypto.randomUUID?crypto.randomUUID():Math.random().toString(36).slice(2)+Date.now();
const USAGE=KEY+':usage';function countUsage(){try{localStorage.setItem(USAGE,String(Math.min(999999999,(Number(localStorage.getItem(USAGE))||0)+1)))}catch{}}
let projects=[],currentId=null,activeModel=null,worker=null,busy=false,loading=false,operation=null,token='',errors=[],view='preview',starterPromise=null,epoch=0,saveTimer=null,progressStart=0;
let modelTimer=null,modelStart=0,lastModelEvent=0,loadChoice=null,loadId=null,loadDevice=null,loadStage='',loadMessage='',generationTimer=null,lastGenerationEvent=0,attachment=null,publishing=false,studioOpen=true;
let bgJob=null,bgTimer=null,waitingRefinement=null,pendingRefinement=null,cancelTimer=null;
let shelfBusy=null,shelfReady={tiny:false,balanced:false},shelfChoice='',buildIssue='';
const editor=fileEditor({host:$('projectFiles'),textarea:$('source'),onChange(files,key){
 const p=current();if(!p||busy||!p.files)return;
 if(!p.editing){snapshot();p.editing=true;setTimeout(()=>{p.editing=false},1500)}
 p.files=files;p.selected=key;rebuild(p);save();buttons();
},onSelect(key){if(current())current().selected=key}});
function rebuild(p){
 buildIssue='';
 if(p.files)try{p.html=bundleFiles(p.files)}catch(e){buildIssue=e.message}
}
function chooseSource(p){
 if(p.files){try{p.files=validateFiles(p.files)}catch{p.files=null}}
 rebuild(p);editor.show(p.files,p.selected);
 if(!p.files)$('source').value=p.html
}
function blank(name='Untitled project'){return{id:uid(),name,html:'',spec:null,messages:[],versions:[],updated:Date.now()}}
function current(){return projects.find(p=>p.id===currentId)}
function usable(p){return p&&typeof p.id==='string'&&typeof p.html==='string'&&p.html.length<=MAX&&typeof p.name==='string'}
function applyWorkspace(s){if(s&&Array.isArray(s.projects)){projects=s.projects.filter(usable).slice(0,12);for(const p of projects)if(p.files&&!p.html){try{p.html=bundleFiles(validateFiles(p.files))}catch{}}currentId=s.currentId;legacyImported=!!s.legacyImported}if(!projects.length){let p=blank();projects=[p];currentId=p.id}if(!current())currentId=projects[0].id}
async function loadStore(){
 let s;
 try{s=JSON.parse(localStorage.getItem(KEY)||'null')}catch{}
 if(!s||s.large)try{s=await loadDraft(KEY+':large')}catch{}
 if(s?.projects){revision=s.revision||null;dirty=!!s.dirty;applyWorkspace(s)}
 if(!projects.length)applyWorkspace(null)
}
function snapshotWorkspace(){return {projects:projects.map(({editing,...p})=>p.files&&!buildIssue?{...p,html:''}:p),currentId,legacyImported}}
function persist(){clearTimeout(saveTimer);if(accountDeleted)return;const data={...snapshotWorkspace(),revision,dirty};try{
 const wasLarge=localStorage.getItem(KEY)?.startsWith('{"large":true}');
 localStorage.setItem(KEY,JSON.stringify(data));if(wasLarge)clearDraft(KEY+':large').catch(()=>{});
 }catch{
 const savedChange=change;
 saveDraft(KEY+':large',data).then(()=>{
  if(savedChange!==change||accountDeleted)return;
  try{localStorage.setItem(KEY,'{"large":true}')}catch{if(localStorage.getItem(KEY))throw Error('Could not update local pointer')}
  if(!cloudReady)$('saveStatus').textContent='Saved on this device';
 }).catch(()=>{$('saveStatus').textContent='Storage full · download the project ZIP now'});return
 }if(cloudConflict)$('saveStatus').textContent='Sync conflict · open Account';else if(!cloudReady)$('saveStatus').textContent=account.guest?'Saved on this device':'Saved locally';}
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
  }else{$('saveStatus').textContent=e.status===413?'Saved locally · cloud full (3.5 MB)':'Local copy · cloud sync failed'}
  persist()
 }finally{syncing=false;if(retry){clearTimeout(cloudTimer);cloudTimer=setTimeout(syncCloud,2000*cloudRetries)}else if(dirty&&change!==pending&&!cloudConflict)queueCloud()}
}
async function initCloud(){try{let data=await cloudRequest();
 lastCloudText=data.workspace?JSON.stringify(data.workspace):null;
 if(data.workspace){if(dirty&&lastCloudText===JSON.stringify(snapshotWorkspace())){dirty=false;revision=data.revision;persist()}else if(dirty&&revision?.replace(/^\"|\"$/g,'')!==data.revision?.replace(/^\"|\"$/g,'')){cloudConflict=true;$('saveStatus').textContent='Sync conflict · resolve in Account'}else if(!dirty){const draft=$('prompt').value;applyWorkspace(data.workspace);revision=data.revision;renderProject();$('prompt').value=draft;buttons();persist();$('saveStatus').textContent='Synced to cloud'}}
 else if(!dirty){revision=null;dirty=projects.some(p=>p.html||p.messages?.length)}
 cloudReady=true;if(!cloudConflict){if(dirty)queueCloud();else $('saveStatus').textContent='Synced to cloud'}
 }catch(e){$('saveStatus').textContent='Local copy · cloud unavailable'}
 updateLegacyButton()
}
async function resolveCloud(){if(busy||syncing)return;try{const data=await cloudRequest();if(dirty&&data.revision!==revision){const take=confirm('A different cloud version exists. OK: load cloud version (your current local changes will be discarded). Cancel: keep your local version.');if(take){applyWorkspace(data.workspace);dirty=false;renderProject()}else if(!confirm('Replace the cloud workspace with this local copy? Other devices will get this version.'))return;}else if(!dirty&&data.workspace){applyWorkspace(data.workspace);renderProject()}
 revision=data.revision;lastCloudText=data.workspace?JSON.stringify(data.workspace):null;cloudReady=true;cloudConflict=false;cloudRetries=0;persist();if(dirty)await syncCloud();else $('saveStatus').textContent='Synced to cloud';$('accountStatus').textContent=cloudConflict?'A cloud conflict is still present. Keep your local copy and retry later.':'Cloud status refreshed.';updateLegacyButton()
 }catch(e){$('accountStatus').textContent=e.message}}
function updateLegacyButton(){if(account.guest)return;try{$('legacyImport').hidden=legacyImported||!JSON.parse(localStorage.getItem(LEGACY_KEY)||'null')?.projects?.some(p=>usable(p)&&(p.html||p.messages?.length))}catch{$('legacyImport').hidden=true}}
function importLegacy(){if(busy)return;try{const old=JSON.parse(localStorage.getItem(LEGACY_KEY)||'null')?.projects?.filter(p=>usable(p)&&(p.html||p.messages?.length))||[];if(!old.length)return;if(!confirm('Copy old projects from this browser into your signed-in account? The original local copy will remain.'))return;if(projects.length===1&&!current().html&&!current().messages.length)projects=[];const items=old.slice(0,12-projects.length).map(p=>({...p,id:uid()}));if(!items.length)return alert('Export and remove an existing project first.');projects.unshift(...items);currentId=items[0].id;legacyImported=true;renderProject();updateLegacyButton();save()}catch(e){alert(e.message)}}
function setStudio(open){open=!!open&&!!current()?.html;studioOpen=open;document.querySelector('.work').classList.toggle('chat-only',!open);$('studioToggle').setAttribute('aria-pressed',String(open))}
function setView(v){setStudio(true);view=v;for(let id of ['preview','code','console'])$(id+'Tab').hidden=id!==v;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('selected',b.dataset.view===v))}
function codeButton(caption,fn){
 const button=document.createElement('button');button.type='button';button.className='code-action';button.textContent=caption;button.onclick=fn;return button;
}
function saveText(value,name){
 download(new Blob([value],{type:'text/plain;charset=utf-8'}),name.split('/').pop())
}
function sourceCard(p){
 const card=document.createElement('div'),bar=document.createElement('div'),select=document.createElement('select'),pre=document.createElement('pre');
 card.className='code-output';bar.className='code-tools';select.setAttribute('aria-label','Source file in chat');pre.dir='ltr';
 const files=p.files||{'index.html':p.html};
 for(const name of Object.keys(files))select.add(new Option(name,name));
 select.value=Object.hasOwn(files,p.selected)?p.selected:'index.html';
 const source=()=>p.files?.[select.value]??p.html;
 select.onchange=()=>{pre.textContent=source();pre.scrollTop=0};select.onchange();
 bar.append(select,codeButton('Copy code',()=>copyText(source())),codeButton('Download file',()=>saveText(source(),select.value)));
 if(p.files)bar.append(codeButton('Download ZIP',()=>download(makeZip(p.files),slug(p.name)+'.zip')));
 card.append(bar,pre);return card
}
function liveCode(text,name='index.html'){
 const scroll=$('chatScroll'),pre=$('streamText');
 const stick=scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<130||$('streamBox').hidden;
 $('streamBox').hidden=false;$('streamName').textContent=name;pre.textContent=text;
 pre.scrollTop=pre.scrollHeight;
 if(stick)scroll.scrollTop=scroll.scrollHeight;
}
$('streamDownload').onclick=()=>saveText($('streamText').textContent,$('streamName').textContent||'code.txt');
$('liveZip').onclick=()=>{
 const o=operation;if(!o?.files)return;
 const files={...o.files};
 if($('streamText').textContent)files['unfinished.txt']=$('streamText').textContent;
 download(makeZip(files),'rappforge-draft.zip')
};
$('saveSelected').onclick=()=>saveText($('source').value,current().files?editor.selected():'index.html');
const draftKey=(id=currentId)=>KEY+':draft:'+id;
let recovery=null,pendingResume=null;
const liveDrafts=new Map();
function selectionInCode(file){
 const el=$('source');
 if(view!=='code'||!studioOpen||current().files&&editor.selected()!==file||el.selectionEnd<=el.selectionStart)return null;
 return {start:el.selectionStart,end:el.selectionEnd}
}
function continueHTML(o){
 const tail=o.continuation.slice(-3500);
 return {type:'generate',messages:[{role:'system',content:'Continue the unfinished HTML exactly where it ends. Return only the missing suffix through </html>. No repetition or Markdown.'},{role:'user',content:'Request: '+o.brief.slice(0,380)+'\nEnd of source:\n'+tail}],code:true,maxTokens:1450}
}
function stash(o,partial=''){
 if(!o||o.edit||o.repairing)return;
 const single=o.mode==='ai';
 if(single?(!partial||!/<(?:html|!doctype)\b/i.test(partial)):(!o.plan||o.index>=o.total))return;
 const d=single?{single:true,brief:o.brief,index:0,total:1,partial,files:{}}:{brief:o.brief,index:o.index,files:{...o.files},partial,visual:!!o.plan.visual,style:o.plan.style,model:o.planner,total:o.total};
 liveDrafts.set(o.id,d);
 saveDraft(draftKey(o.id),d).catch(()=>{
  if(operation===o)$('draftWarning').hidden=false;
 })
}
function dropDraft(id){
 liveDrafts.delete(id);clearDraft(draftKey(id)).catch(()=>{});
}
async function findDraft(){
 const id=currentId;
 $('recovery').hidden=true;recovery=null;
 if(busy||!id)return;
 let d=liveDrafts.get(id);
 try{d??=await loadDraft(draftKey(id))}catch{}
 if(id!==currentId||busy||!d)return;
 if(d.index<0||d.index>=d.total||!d.files||!d.brief)return;
 recovery=d;
 $('recoverText').textContent=d.single?'Your page stopped at '+d.partial.length.toLocaleString()+' characters. Resume writing or download your code.':d.index+' of '+d.total+' code files finished. Resume at file '+(d.index+1)+' or download the draft.';
 $('recovery').hidden=false;
 $('chatScroll').scrollTop=$('chatScroll').scrollHeight
}
$('draftZip').onclick=()=>{
 if(!recovery)return;
 const files={...recovery.files};
 if(recovery.partial)files[recovery.single?'index.html':'unfinished.txt']=recovery.partial;
 download(makeZip(files),'rappforge-draft.zip')
};
$('resumeBuild').onclick=()=>{
 if(!recovery||busy||bgJob)return;
 pendingResume={project:currentId,draft:recovery};
 clearAttachment();$('mode').value=recovery.single?'ai':'project';syncEngine();$('prompt').value=recovery.brief;buttons();build(recovery.brief);
};
$('discardDraft').onclick=()=>{
 if(!confirm('Remove this unfinished draft? Your finished game will stay.'))return;
 dropDraft(currentId);$('recovery').hidden=true;recovery=pendingResume=null;
};

function append(role,text,label='',error=false){
 const sourceRef=role==='assistant'&&current().html&&/^(AI PROJECT · (?:LOCAL|CHECK FAILED)|AI CODER · LOCAL|INSTANT GAME)$/.test(label)?current().codeRef:undefined;
 current().messages.push({role,text,label,error,sourceRef});current().messages=current().messages.slice(-36);renderMessages();save()}
function renderMessages(){let p=current();$('messages').replaceChildren();const empty=!p.messages.length&&!p.html;
 document.querySelector('.conversation').classList.toggle('empty-chat',empty);
 $('welcome').hidden=!empty;
 $('inspire').hidden=!empty||['chat','ai','project'].includes($('mode').value);$('scratchIdeas').hidden=!empty||$('mode').value!=='project';
 for(let [index,m] of p.messages.entries()){let el=document.createElement('div');el.className='message '+m.role+(m.error?' error':'');if(m.label){let small=document.createElement('small');small.textContent=m.label==='INSTANT BUILDER'?'EARLIER VERSION · INSTANT GAME':m.label;el.append(small)}let span=document.createElement('span');span.dir='auto';
 if(m.role==='assistant'&&m.text.includes('```')){
  for(let [n,chunk] of m.text.split('```').entries()){
   if(n%2===0)span.append(document.createTextNode(chunk));
   else{let pre=document.createElement('pre');pre.dir='ltr';pre.textContent=chunk.replace(/^[a-z0-9_+#.-]*\n/i,'');span.append(pre);
    const ext=({html:'html',css:'css',json:'json',js:'js',javascript:'js',python:'py',py:'py',cpp:'cpp',typescript:'ts',java:'java',bash:'sh'})[chunk.split('\n')[0]?.trim().toLowerCase()];
    span.append(codeButton('Download code',()=>saveText(pre.textContent,'code.'+(typeof ext==='string'?ext:'txt'))))}
  }
 }else span.textContent=m.text;el.append(span);
 if(m.sourceRef&&m.sourceRef===p.codeRef&&p.html)el.append(sourceCard(p));
 let actions=document.createElement('div');actions.className='message-actions';
 const button=(label,fn)=>{let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;actions.append(b)};
 button('Copy',()=>copyText(m.text));
 if(m.role==='user')button('Edit prompt',()=>{$('prompt').value=m.text;$('prompt').focus();buttons()});
 if(m.role==='assistant'&&index===p.messages.length-1){button('Edit & retry',()=>{const previous=p.messages.slice(0,index).reverse().find(x=>x.role==='user');if(previous&&!busy){$('prompt').value=previous.text;buttons();$('prompt').focus()}});if(p.html)button('Open program',()=>setView('preview'));if(m.label==='INSTANT GAME'&&!p.html)button('Try AI coding',()=>{let q=p.messages.slice(0,index).reverse().find(v=>v.role==='user');if(!q||busy)return;$('mode').value='ai';$('prompt').value=q.text;syncEngine();$('prompt').focus();if(!activeModel&&!loading)settings()})}
 el.append(actions);$('messages').append(el)}requestAnimationFrame(()=>{$('chatScroll').scrollTop=$('chatScroll').scrollHeight})}
function renderProjects(){let el=$('projectList'),query=$('projectSearch').value.trim().toLowerCase();el.replaceChildren();for(let p of projects){if(query&&!p.name.toLowerCase().includes(query))continue;let b=document.createElement('button');b.className='project-item'+(p.id===currentId?' current':'');b.disabled=busy;let icon=svgIcon(p.spec?'Gamepad2':p.html?'FileCode2':p.messages?.length?'MessageSquare':'Folder');let name=document.createElement('span');name.textContent=p.name;b.append(icon,name);b.onclick=()=>switchProject(p.id);el.append(b)}
 if(!el.children.length){let msg=document.createElement('div');msg.className='no-results';msg.textContent='No matching projects';el.append(msg)}}
function switchProject(id){if(busy)return;persist();queued=null;pendingResume=null;currentId=id;$('mode').value=current().files?'project':current().spec?'instant':current().html?'ai':current().messages.at(-1)?.label==='AI CHAT · LOCAL'?'chat':'project';syncEngine();errors=[];clearAttachment();renderProject();$('sidebar').classList.remove('open');save()}
function newProject(){if(busy)return;queued=null;pendingResume=null;$('mode').value='project';syncEngine();
 document.querySelector('.suggestions').classList.remove('expanded');$('allGames').setAttribute('aria-expanded','false');$('allGames').replaceChildren(document.createTextNode('View all'),svgIcon('ChevronRight'));$('sidebar').classList.remove('open');if(!current().html&&!current().messages.length&&current().name==='Untitled project'){$('prompt').value='';clearAttachment();buttons();$('prompt').focus();return}persist();if(projects.length>=12){alert('You have 12 projects. Export and remove an old project before creating another.');return}let p=blank();projects.unshift(p);currentId=p.id;clearAttachment();$('projectSearch').value='';renderProject();save();$('prompt').focus();$('sidebar').classList.remove('open')}
function snapshot(){let p=current();if(p.html){p.versions.push({codeRef:p.codeRef,html:p.files?'':p.html,spec:p.spec,name:p.name,files:p.files||null,selected:p.selected||null});p.versions=p.versions.slice(-3)}}
function replaceGame(html,spec,name,files=null,selected=null){if(typeof html!=='string'||html.length>MAX)throw Error('Game exceeds the maximum source size.');snapshot();let p=current();p.codeRef=uid();p.html=html;p.files=files;p.selected=selected;p.editing=false;p.spec=spec||null;p.name=name||'Custom game';p.updated=Date.now();chooseSource(p);renderProjects();$('projectTitle').textContent=p.name;run();setView('preview');save();buttons()}
function renderProject(){findDraft();let p=current();if(!Array.isArray(p.messages))p.messages=[];if(!Array.isArray(p.versions))p.versions=[];$('projectTitle').textContent=p.name;chooseSource(p);renderProjects();renderMessages();if(p.html){run();setView('preview')}else{stopPreview();setStudio(false)}buttons();refineUI();$('prompt').value='';$('prompt').focus()}
function updateConsole(){let msg=errors.length?errors.join('\n\n'):current().html?'No runtime errors reported by the preview.':'Run a game to inspect errors.';$('consoleOutput').textContent=msg;$('errorCount').textContent=errors.length?'('+errors.length+')':'';buttons()}
function stopPreview(){$('openGame').hidden=true;const frame=document.createElement('iframe');frame.id='preview';frame.hidden=true;frame.setAttribute('sandbox','allow-scripts');$('preview').replaceWith(frame);$('empty').hidden=false;token='';errors=[];updateConsole()}
function run(){if(buildIssue){errors=[buildIssue];updateConsole();setView('console');return}if(!current().html)return;token=uid();errors=[];const p=current(),frame=document.createElement('iframe');frame.id='preview';frame.title='Game preview';frame.referrerPolicy='no-referrer';
 // Never allow custom/imported HTML same-origin privileges. The trusted starter
 // page only accepts a validated game configuration, not executable source.
 if(p.spec){const url='./play.html#'+encodeURIComponent(JSON.stringify({spec:p.spec,token}));frame.src=url;$('openGame').href=url;$('openGame').hidden=false;$('previewStatus').textContent='Built-in game engine'}
 else{frame.setAttribute('sandbox','allow-scripts');frame.srcdoc=buildPreview(p.html,token);$('openGame').hidden=true;$('previewStatus').textContent='Browser sandbox'}
 $('preview').replaceWith(frame);$('empty').hidden=true;updateConsole()}
window.addEventListener('message',e=>{
 if(e.source===$('preview').contentWindow&&e.data?.rfFlying===true){
  for(const job of [bgJob,waitingRefinement])if(job?.sky&&job.projectId===currentId)job.played=true;
 }
 if(e.source!==$('preview').contentWindow||e.data?.rfPreview!==token||typeof e.data.error!=='string')return;if(errors.length<25&&!errors.includes(e.data.error)){errors.push(e.data.error);updateConsole()}});
function buttons(){let has=!!current().html,ai=$('mode').value!=='instant';
 for(const id of ['exportBtn','publishBtn','studioToggle'])$(id).hidden=!has;
 $('prompt').style.height='auto';$('prompt').style.height=Math.min(170,$('prompt').scrollHeight+3)+'px';
 $('send').setAttribute('aria-label',$('mode').value==='chat'?'Send':'Build');
 for(const el of document.querySelectorAll('.sample'))el.disabled=busy;
 for(let id of ['exportBtn','publishBtn','play','fullscreen','copyCode','copyView'])$(id).disabled=!has;
 $('undo').disabled=!current().versions.length||busy;$('repair').disabled=!errors.length||!activeModel||busy;$('send').disabled=busy||!$('prompt').value.trim();$('newProject').disabled=busy;$('deleteProject').disabled=busy;$('importBtn').disabled=busy;$('renameBtn').disabled=busy;$('clearThread').disabled=busy;$('mode').disabled=busy;$('source').readOnly=busy;$('fileStatus').textContent=has?'index.html · '+(new Blob([current().html]).size/1024).toFixed(1)+' KB':'No program yet';editor.setBusy(busy);if(current().files)$('fileStatus').textContent=buildIssue||Object.keys(current().files).length+' files · '+(new Blob([current().html]).size/1024).toFixed(1)+' KB';
 $('downloadHTML').disabled=!!buildIssue;$('publishBtn').disabled=!!buildIssue;
 $('send').title=ai&&!activeModel?'Set up AI or switch to Instant':'Send prompt'}
function showProgress(message){
 const first=$('buildProgress').hidden;
 $('buildProgress').hidden=false;$('progressText').textContent=message;
 if(first)requestAnimationFrame(()=>{$('chatScroll').scrollTop=$('chatScroll').scrollHeight});
}
function hideProgress(){$('draftWarning').hidden=true;$('buildProgress').hidden=true;$('streamBox').hidden=true;$('streamText').textContent=''}
function titleFrom(html){return html.match(/<title[^>]*>([^<]{1,80})<\/title\s*>/i)?.[1].trim()||'Custom program'}
function refineUI(){
 const currentProject=current(),has=availableRefinement(pendingRefinement,currentProject),waiting=!!waitingRefinement,working=!!bgJob;
 $('refineBanner').hidden=!(working||waiting||has);
 $('applyRefinement').hidden=!has||working||waiting;
 $('stopRefinement').hidden=!(working||waiting);
 $('refineMessage').textContent=working?(bgJob.cancelling?'Stopping background AI…':(bgJob.sky?'AI coding ':'AI refining ')+(projects.find(p=>p.id===bgJob.projectId)?.name||'game')+' in the background · '+Math.floor((Date.now()-bgJob.started)/1000)+'s. You can play or build another instant game.') :waiting?'Game is playable. Model setup is still running; AI refinement will start when ready.':has?'AI refinement ready. Apply it when you want; your running game will not be interrupted.':'';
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
 bgJob={...job,started:Date.now(),budget:job.sky?Infinity:activeModel.id==='balanced'?150:75,cancelling:false};waitingRefinement=null;countUsage();refineUI();modelUI();
 worker.postMessage(job.sky?skyRequest(job.brief):job.base?ruleRequest(job.brief,job.base):{type:'generate',messages:fastChoicePrompt(job.brief,job.base,job.previous),maxTokens:1,choices:job.base?['1','2','3']:['1','2','3','4','5','6']});
 bgTimer=setInterval(()=>{if(!bgJob)return;if(Date.now()-bgJob.started>bgJob.budget*1000&&!bgJob.cancelling)cancelBackground('AI refinement reached its '+bgJob.budget+'-second background budget. Your complete instant game is still playable.');refineUI()},1000);
 return true
}
function modelLabel(id){return otherModels[id]?.label||({custom:'Local GGUF',tiny:'Qwen 0.5B',balanced:'Qwen 1.5B'})[id]||'Local GGUF'}
const spatialRequest=brief=>$('sceneStyle').value==='3d'||/\b3[ -]?d\b|three[- ]dimensional|webgl/i.test(brief);
function artEnabled(){return spatialRequest('')||activeModel?.id==='ministral'||(modelFile?.size===2147023008&&/ministral/i.test(modelFile.name))||$('sceneStyle').value==='art'}
$('sceneStyle').onchange=syncEngine;
function syncEngine(){
 const m=$('mode').value;
 const label=activeModel?(modelFile&&!shelfChoice&&activeModel.id!=='tiny'?'Local GGUF':modelLabel(activeModel.id)):loading?'Loading AI':'Set up AI';
 $('topEngine').textContent=label;$('modelButton').setAttribute('aria-label',label);
 $('topLed').style.background=activeModel?'#16a079':loading?'#e5932d':'#9eaba5';
 const options={project:['CodeXml','What game should we build?','Describe the game, controls and how to win…',current()?.files?'Choose a file in Code to edit it with AI.':'AI writes new JavaScript files. Choose a sample to see a detailed brief.'],instant:['Gamepad2','What do you want to build?','Describe a game or ask a question…',''],game:['Sparkles','What game should we make?','Describe a game and its goals…','Try “Build a jet game at night.” Play while local AI writes the flight rules.'],ai:['CodeXml','What should I code?','Describe a game, app or website…','AI writes a custom web page or edits your selected file.'],chat:['MessageSquare','What’s on your mind?','Ask a question…','']};
 const [icon,title,placeholder,hint]=options[m];
 const visuals=artEnabled(),three=spatialRequest('');
 $('spaceIdeas').hidden=!three;$('choose3D').hidden=three;$('quick3dRow').hidden=!three;
 $('scratchDemos').textContent=three?'Play AI sample ↗':'Play AI demos ↗';
 $('scratchDemos').href=three?'./coast?model=qwen':visuals?'./projects?model=ministral':'./projects';
 $('standardIdeas').hidden=visuals;$('visualIdeas').hidden=!visuals||three;
 $('styleName').textContent=$('sceneStyle').value==='auto'?(visuals?'AI art':'Scene'):$('sceneStyle').selectedOptions[0].textContent;
 $('stylePicker').hidden=m!=='project';$('modeName').textContent=$('mode').selectedOptions[0].textContent;
 document.querySelector('.mode-icon').replaceChildren(svgIcon(icon));
 $('welcomeTitle').textContent=title;$('prompt').placeholder=placeholder;
 $('footnote').textContent=three&&m==='project'?(current()?.files?'Choose a game or scene file in Code to ask for changes.':'Describe what to do, how to steer and how to win. Try Sunflight for a tested prompt.'):visuals&&m==='project'?(current()?.files?'Choose a file in Code or describe a change to the art or gameplay.':'Describe the look, controls and goal. AI writes the rules and draws the scene.'):hint;
 $('inspire').hidden=$('welcome').hidden||['chat','ai','project'].includes(m);$('scratchIdeas').hidden=$('welcome').hidden||m!=='project';
 buttons()
}
async function storageInfo(){try{let {quota,usage}=await navigator.storage.estimate();$('modelStorage').textContent='Browser storage estimate: '+(usage/1e9).toFixed(2)+' GB used · '+(Math.max(0,quota-usage)/1e9).toFixed(2)+' GB available.'}catch{$('modelStorage').textContent='Browser storage estimate unavailable.'}}
function settings(){modelUI();
 $('setupDescription').textContent=queued?.mode==='project'?'Choose a model to build your project. Your message is queued.':queued?.mode==='chat'?'Activate a model to answer your question. Your message is queued.':queued?.mode==='ai'?'This request needs custom code. Activate a model to write it. Your message is queued.':waitingRefinement?.sky?'Your jet is ready to fly. Choose a model to write the game rules.':waitingRefinement?'Your game is playable. Choose a model to write rules for movement, scoring and power-ups.':'Choose one model to run on this computer.';
 if(!$('settings').open)$('settings').showModal();storageInfo()}
let clearingModels=false;
async function clearDownloads(){if(busy||loading||clearingModels||bgJob)return;if(!confirm('Remove cached AI model downloads on this device? Saved games, conversations and your account will remain. You can download models again.'))return;clearingModels=true;terminate('Clearing only AI downloads…');modelUI();try{await clearShelf();await clearModelDownloads();saveShelfChoice('');await checkShelf();modelStatus('AI downloads cleared. Download one model when ready.')}catch(e){modelStatus('Could not remove all downloads: '+(e.message||e))}finally{clearingModels=false;modelUI();storageInfo()}}

function selectedLabel(){
 const value=document.querySelector('[name=model]:checked')?.value;
 return loading?(loadStage==='warmup'?'Checking AI…':'Loading AI…'):shelfBusy?'Setup in progress…':shelfReady[value]?'Activate saved model':otherModels[value]?'Save & start '+modelLabel(value):({native:'Connect to PC',tiny:'Save & start 0.5B',balanced:'Save & start 1.5B',compat:'Start earlier engine',file:'Run local file'})[value]||'Start AI';
}
function modelUI(){
 const locked=loading||busy||clearingModels||!!bgJob||!!shelfBusy;
 for(const name of ['bothBtn','quickLoad','importBtnAI','useFile','clearModels','loadModel','rememberModel','device','ggufFile'])$(name).disabled=locked;
 $('unloadModel').hidden=!worker;
 $('unloadModel').disabled=!worker||busy&&operation?.mode!=='instant'||!!shelfBusy;
 document.querySelectorAll('[name=model]').forEach(x=>x.disabled=locked);
 $('loadModel').textContent=selectedLabel();
 $('modelMeter').hidden=!loading;
 $('transferBox').hidden=!shelfBusy;
 $('modelBanner').hidden=!(loading||shelfBusy);
 $('modelBannerCancel').textContent=shelfBusy?'Stop download':'Stop setup';
 $('instantInstead').disabled=busy;
}
function modelStatus(message){$('modelStatus').classList.remove('problem');loadMessage=message;$('modelStatus').textContent=message;$('modelBannerText').textContent=message+(loading&&queued?' · Your message is queued.':'')}
function stopModelTimer(){clearInterval(modelTimer);modelTimer=null}
function stopGenerationTimer(){clearInterval(generationTimer);generationTimer=null}
function finishBuild(){clearTimeout(cancelBuildTimer);stopGenerationTimer();busy=false;operation=null;hideProgress();modelUI();buttons();renderProjects();findDraft()}
function terminate(reason='AI unloaded.'){queued=null;modelFile=null;epoch++;finishBackground();waitingRefinement=null;refineUI();worker?.terminate();worker=null;activeModel=null;shelfChoice='';loading=false;stopModelTimer();if(busy&&operation?.mode!=='instant')finishBuild();modelStatus(reason);modelUI();syncEngine();renderProjects()}
function beginModel(id,choice,file=null){modelFile=file;epoch++;worker?.terminate();worker=null;activeModel=null;loading=true;loadId=id;loadChoice=choice;loadDevice=null;loadStage='library';modelStart=lastModelEvent=Date.now();$('modelMeterBar').style.width='12%';$('modelBannerTitle').textContent='Preparing AI';modelStatus('Opening the AI engine…');createWorker();modelUI();syncEngine();renderProjects();worker.postMessage({type:'load',id,device:choice,file:modelFile,savedId:shelfChoice,transient:modelFile?.name==='qwen2.5-coder-0.5b-instruct-q4_k_m.gguf'&&modelFile.size===491400064,remember:!modelFile&&id==='balanced'&&$('rememberModel').checked});
 stopModelTimer();modelTimer=setInterval(()=>{if(!loading)return;let now=Date.now(),seconds=Math.floor((now-modelStart)/1000);$('modelBannerTitle').textContent='AI setup · '+seconds+'s';$('modelStatus').textContent=loadMessage+' ('+seconds+'s)';if(now-lastModelEvent>(loadStage==='library'?45000:loadDevice==='webgpu'?120000:loadStage==='download'?1800000:300000)){if(loadId!=='native'&&loadChoice==='auto'&&loadDevice!=='wasm'){beginModel(loadId,'wasm',modelFile);modelStatus('GPU did not become ready · retrying with CPU…')}else{terminate('AI setup stopped after a long period without progress. Try 0.5B CPU, keep this tab open, or use Instant.');settings()}}},1000)
}
function createWorker(){const workerEpoch=++epoch;worker=loadId==='native'?new LocalEngine($('runnerKey').value):loadId==='balanced'?new GGUFEngine():new Worker('./model-worker.js?v=17',{type:'module'});if(loadId==='native')$('runnerKey').value='';worker.onmessage=async({data})=>{if(workerEpoch!==epoch)return;switch(data.type){
 case'progress':lastModelEvent=Date.now();loadDevice=data.device||loadDevice;loadStage=data.stage||loadStage;$('loadModel').textContent=selectedLabel();modelStatus(data.message);$('modelMeterBar').style.width=(data.stage==='warmup'?94:data.stage==='initialize'?84:data.stage==='fallback'?25:data.stage==='download'?Math.max(15,Math.floor((data.percent||0)*.65)) :12)+'%';break;
 case'ready':if(shelfChoice&&!tabModels.has(modelFile))saveShelfChoice(shelfChoice);activeModel={id:shelfChoice||data.id,device:data.device,dtype:data.dtype};loading=false;stopModelTimer();modelStatus('Ready · real inference check passed · '+data.device.toUpperCase()+' · '+data.dtype+(data.threads?' · '+data.threads+' CPU threads':'')+({unavailable:' · Using temporary memory. Storage unavailable.',saved:' · Saved on this device',cached:' · Loaded from this device',temporary:' · Temporary download'}[tabModels.has(modelFile)?'temporary':data.storage]||''));modelUI();syncEngine();renderProjects();if($('settings').open)$('settings').close();
 if(queued){const q=queued;queued=null;if(q.id===currentId&&q.mode===$('mode').value&&q.text===$('prompt').value&&q.attachment===attachment&&!busy){await build(q.text);break}}
 if(waitingRefinement){let job=waitingRefinement;waitingRefinement=null;if(!startBackground(job))refineUI()}break;
 case'generating':if(operation?.mode==='chat'){lastGenerationEvent=Date.now();showProgress('Thinking…');break}
 if(operation?.mode==='project'){lastGenerationEvent=Date.now();fileProgress(data.text);break}
 if(bgJob){refineUI();break}if(busy&&operation?.mode!=='instant'){lastGenerationEvent=Date.now();showProgress((data.chars?'Writing · '+data.chars+' characters':data.progress?.total?'Reading prompt · '+Math.min(100,Math.round(100*(data.progress.processed||0)/data.progress.total))+'%':'Starting inference')+' · '+Math.floor((Date.now()-progressStart)/1000)+'s');if(data.text){
   $('liveZip').hidden=true;liveCode((operation?.continuation||'')+data.text);
   if(!operation.lastSave||Date.now()-operation.lastSave>2000){operation.lastSave=Date.now();stash(operation,$('streamText').textContent)}
  }}break;
 case'result':if(operation?.mode==='project'){receiveCode(data.text);break}
 if(operation?.mode==='ai'&&!operation.stopping&&!bgJob){
  const o=operation, joined=o.edit?data.text:(o.continuation||'')+data.text;
  if(!o.edit&&!/<\/html\s*>/i.test(joined)&&/<(?:html|!doctype)\b/i.test(joined)&&data.text.length>180&&(o.extra||0)<3){
   o.extra=(o.extra||0)+1;o.continuation=joined;lastGenerationEvent=Date.now();
   showProgress('Continuing index.html · part '+(o.extra+1));
   stash(o,joined);worker.postMessage(continueHTML(o));
   break
  }
  data.text=joined;if(!o.edit)stash(o,joined);
 }
 if(bgJob){
  const job=bgJob;try{if(!job.cancelling){
   const target=projects.find(p=>p.id===job.projectId);
   if(!target||target.html!==job.baseHtml)noteToProject(job.projectId,'AI refinement completed, but a newer edit exists. Your latest game is preserved.','AI GAME BUILDER');
   else if(job.sky){
    const code=data.text.trim(),description=describeSky(code),spec={...job.sky,code};
    const secs=((Date.now()-job.started)/1000).toFixed(1);
    const text=description+'. The model wrote the flight rules in '+secs+'s using the RappForge library.';
    const source=skyHTML(spec,job.assets);
    // Do not interrupt a flight or overwrite a newer edit.
    if(job.projectId===currentId&&!busy&&!job.played&&view==='preview'&&document.activeElement!==$('preview')){
     replaceGame(source,null,spec.title);
     noteToProject(job.projectId,text+' Press Launch to play.','LOCAL AI · FLIGHT');
    }else{
     pendingRefinement={projectId:job.projectId,baseHtml:job.baseHtml,sky:true,spec,source};
     noteToProject(job.projectId,text+' Choose Apply AI refinement to play it.','LOCAL AI · FLIGHT');
    }
   }else if(job.base){
    const spec=ruleResult(data.text,job.base);
    if(samePlan(spec,job.base))noteToProject(job.projectId,'The model chose the rules already in your game.','FAST AI GAME');
    else{
     pendingRefinement={projectId:job.projectId,baseHtml:job.baseHtml,spec};
     noteToProject(job.projectId,'Your model wrote '+spec.rules+'. These control movement, points and power-ups. Choose Apply AI refinement to try them.','FAST AI GAME');
    }
   }else{const plan=fastChoiceResult(data.text,job.brief,job.base,job.previous);
    if(plan.source==='instant')noteToProject(job.projectId,'The AI returned an invalid design choice. Your instant game is kept.','AI GAME BUILDER');
    else if(samePlan(job.base,plan.spec))noteToProject(job.projectId,'AI chose the original game design. Your current game already matches the brief.','AI GAME BUILDER');
    else{pendingRefinement={projectId:job.projectId,baseHtml:job.baseHtml,spec:plan.spec};noteToProject(job.projectId,'AI refinement is ready: '+plan.spec.title+' · '+labels[plan.spec.genre]+' · '+plan.spec.theme+' · '+plan.spec.difficulty+'. Click Apply AI refinement above the composer when ready.','AI GAME BUILDER')}
   }
  }}catch(e){noteToProject(job.projectId,'AI refinement was not usable. Your game remains playable. '+e.message,'AI GAME BUILDER')}finally{finishBackground()}break;
 }if(busy&&operation&&operation.mode!=='instant'){try{if(operation.mode==='game'){const op=operation,plan=resolveGamePlan(data.text,op.brief,op.previous),spec=plan.spec;let [shell,runtime]=await starterAssets();if(operation!==op)return;replaceGame(compileStarter(shell,runtime,spec),spec,spec.title);append('assistant','Built '+spec.title+'. '+labels[spec.genre]+' · '+spec.levels+' stages · '+spec.difficulty+' difficulty. '+(plan.source==='instant'?'The model returned an unusable plan, so the Instant engine built your request instead.':plan.source==='assisted'?'AI-assisted plan: RappForge corrected invalid fields and honored your explicit instructions. The tested engine supplies gameplay and graphics.':'Your AI designed the game; RappForge’s tested engine provides the gameplay, graphics and controls.')+' Press Start game in the preview.',plan.source==='instant'?'INSTANT FALLBACK':'AI GAME BUILDER')}else if(operation.mode==='chat'){append('assistant',data.text,'AI CHAT · LOCAL')}else{let html=extractHTML(operation.edit?fileSource(operation.edit,data.text):data.text),name=titleFrom(html);
 const checks=reviewProgram(html,operation.brief);
 if(/\b(arrow keys?|keyboard|wasd|spacebar)\b/i.test(operation.brief)&&!/(keydown|keyup|keypress)/i.test(html))checks.push('keyboard controls');
 if(/\b(arcade|survival|falling|animation|shooter|platformer)\b/i.test(operation.brief)&&!/(requestAnimationFrame|setInterval|setTimeout|@keyframes)/i.test(html))checks.push('animation loop');
 replaceGame(html,null,name);if(!operation.edit)dropDraft(operation.id);append('assistant',name+' is open in the preview.'+(checks.length?'\n\nCheck '+checks.join(' and ')+'. I couldn’t confirm these in the generated code.':' You can edit the code or ask for a change.'),'AI CODER · LOCAL')}}catch(e){append('assistant',e.message+' Your previous program is unchanged.'+(operation?.mode==='ai'&&data.text&&!liveDrafts.has(operation.id)?'\n\nUnfinished code\n```html\n'+data.text.slice(0,14000)+'\n```':''),'AI CODER',true)}finally{finishBuild()}}break;
 case'cancelled':if(bgJob)finishBackground();else if(busy){append('assistant','Generation stopped. Your project is unchanged.','RAPPFORGE');finishBuild()}break;
 case'error':if(bgJob){noteToProject(bgJob.projectId,'Background AI stopped: '+data.message+'. Your playable game is kept.','AI GAME BUILDER');finishBackground();break}if(loading){if(loadId!=='native'&&loadChoice==='auto'&&loadDevice!=='wasm'){beginModel(loadId,'wasm',modelFile);modelStatus('GPU initialization failed · trying CPU…')}else{terminate('AI could not initialize: '+data.message+(/space|quota|storage/i.test(data.message)?' · Try Run 0.5B once or Use from disk.':' · Try 0.5B CPU or Instant builder.'));settings()}}else if(busy&&operation?.mode!=='instant'){append('assistant','Generation failed: '+data.message+' Your saved program is unchanged.','AI CODER',true);finishBuild()}break;
 }};worker.onerror=e=>{if(workerEpoch!==epoch)return;let wasBusy=busy&&operation?.mode!=='instant';terminate('AI runtime could not start. '+String(e.message||'')+' Try CPU fallback.');if(wasBusy)append('assistant','The model worker stopped. Your program is unchanged.','AI CODER',true)}}
async function loadModel(){
 if(loading||busy||clearingModels||bgJob||shelfBusy)return;
 let id=document.querySelector('[name="model"]:checked')?.value||'tiny',device=$('device').value;
 const file=id==='file'?$('ggufFile').files?.[0]:null;
 if(id==='file'&&!file){modelStatus('Choose your local GGUF file first.');return}
 shelfChoice='';
 if(id==='native'&&!/^[a-f0-9]{32}$/i.test($('runnerKey').value.trim())){modelStatus('Paste the 32-character key from the launcher.');return}
 if(shelfReady[id]){await activateSaved(id,device);return}
 if(id==='tiny'||id==='balanced'||otherModels[id]){await transfer(id);return}
 if(id==='file')id='balanced';else if(id==='compat')id='tiny';
 try{beginModel(id,device,file);$('settings').close()}catch(e){terminate('Could not start the model: '+e.message);settings()}
}
for(const r of document.querySelectorAll('[name=model]'))r.onchange=()=>{
 const isFile=r.value==='file'&&r.checked;
 $('localSetup').hidden=r.value!=='native';$('device').closest('label').hidden=r.value==='native';
 $('fileModel').hidden=!isFile;
 $('otherEngines').open=['native','file','compat'].includes(r.value);
 $('licenseInfo').hidden=r.value!=='deepseek';
 const entry=otherModels[r.value];
 $('artDetails').hidden=r.value!=='ministral';
 const retryID=['tiny','balanced',...Object.keys(otherModels)].includes(r.value)?r.value:'tiny';
 $('manualModel').href=modelURL(retryID)+'?download=true';
 $('manualModel').textContent='Download '+modelLabel(retryID)+' in browser ↗';
 if(!shelfBusy&&r.value!==$('retrySetup').dataset.forModel){$('downloadRecovery').hidden=true;$('retrySetup').hidden=true}
 if(entry)$('extraModels').open=r.value!=='ministral';
 $('modelSize').textContent=entry&&!shelfReady[r.value]?'Allow '+(entry.size*(entry.size>=1e9?1.1:2)/1e9).toFixed(2)+' GB free while saving. You can also use a downloaded file directly.':'';
 $('bothSetup').hidden=!!entry;
 $('loadModel').textContent=selectedLabel();
};
$('settings').addEventListener('close',()=>{if(!loading&&!activeModel&&!shelfBusy){queued=null;waitingRefinement=null;refineUI()}});
async function starterAssets(){if(!starterPromise)starterPromise=Promise.all(['./starter-shell.txt','./starter-runtime.js?v=15'].map(url=>fetch(url).then(r=>{if(!r.ok)throw Error('Starter engine could not load.');return r.text()}))).catch(e=>{starterPromise=null;throw e});return starterPromise}
async function build(text){
 if(busy||!text.trim())return;
 let mode=$('mode').value;
 if(mode==='project'&&spatialRequest(text)&&!current().files&&!pendingResume){
  $('sceneStyle').value='3d';syncEngine()
 }
 if(!attachment&&creatorAnswer(text)&&!(/^(create|write|build|make|code|add|edit)\b/i.test(text))){
  append('user',text);$('prompt').value='';append('assistant',creatorAnswer(text)+(activeModel?' Current model: '+modelLabel(activeModel.id)+'.':''),'RAPPFORGE');buttons();return
 }
 if(!pendingResume&&!attachment&&mode==='project'&&!artEnabled()&&!spatialRequest(text)&&!current().files&&classifyPrompt(text,current().spec)==='chat'&&!/^(title|start):/im.test(text)){mode='instant';$('mode').value=mode;syncEngine()}
 if(!pendingResume&&mode==='project'&&!current().files&&/\b(website|webpage|landing page|calculator|html page|click counter)\b/i.test(text)){mode='ai';$('mode').value=mode;syncEngine()}
 if(mode==='ai'&&current().files){mode='project';$('mode').value=mode;syncEngine()}
 const instantSpace=mode==='instant'&&!attachment&&/\b3[ -]?d\b/i.test(text);
 const flight=!attachment&&['instant','game'].includes(mode)&&skyPrompt(text)&&classifyPrompt(text,current().spec)!=='chat';
 if(!pendingResume&&!selectionInCode('index.html')&&!attachment&&current().html&&!current().spec&&!current().files&&mode!=='project'&&mode!=='chat'&&classifyPrompt(text,null)!=='chat'){
  const patch=fastEdit(current().html,text)||editSky(current().html,text);
  if(patch){
   append('user',text);$('prompt').value='';replaceGame(patch.html,null,titleFrom(patch.html));append('assistant',patch.summary+' You can undo this edit.','QUICK EDIT · LOCAL');refineUI();return
  }
 }
 if(instantSpace||flight){/* Explicit starter modes only. */}
 else if(mode==='game'&&!attachment&&classifyPrompt(text,current().spec)==='chat'){mode='chat';$('mode').value=mode;syncEngine()}
 else if(mode==='instant'&&!attachment){
  const next=classifyPrompt(text,current().spec);
  if(next==='chat'&&!activeModel&&!loading){
   const value=basicMath(text);
   if(value!==null){
    const project=current();
    if(!project.html&&project.name==='Untitled project'){project.name=text.trim().slice(0,48);$('projectTitle').textContent=project.name;renderProjects()}
    append('user',text);$('prompt').value='';append('assistant',value,'CALCULATOR · LOCAL');buttons();return
   }
  }
  if(next!==mode){mode=next;$('mode').value=next;syncEngine()}
 }
 const engineMode=mode==='instant'||mode==='game';
 if(!engineMode&&!activeModel){
  queued={text,id:currentId,mode,attachment};
  if(!loading&&!shelfBusy)settings();else $('modelBannerText').textContent='Your request will run when the model is ready.';
  return
 }
 if(!engineMode&&bgJob){alert('AI is refining another game. Stop that refinement or wait; Instant game is always available.');return}
 let p=current();
 if(!engineMode&&!p.html&&p.name==='Untitled project'){p.name=text.trim().split('\n')[0].slice(0,48);$('projectTitle').textContent=p.name}
 if(engineMode&&p.html&&!p.spec&&!confirm('Game builder creates an engine-based game and will replace custom source. Continue?'))return;
 let attached=attachment,expanded=text+(attached?'\n\nAttached file '+attached.name+':\n'+attached.text:'');
 const previous=p.spec,brief=expanded.slice(0,12000);
 if(pendingResume&&(pendingResume.project!==currentId||pendingResume.draft.brief!==brief))pendingResume=null;
 if(!pendingResume&&recovery&&(mode==='ai'||(mode==='project'&&(!p.files||/^\s*(?:title:|start:|new game|start over|start from scratch)/im.test(brief))))){
  if(!confirm('Replace the unfinished draft with a new build? Choose Cancel to resume or download it first.'))return;
  dropDraft(currentId);recovery=null;$('recovery').hidden=true;
 }
 if(!pendingResume)append('user',text+(attached?'\n[Attached: '+attached.name+']':''));$('prompt').value='';clearAttachment();
 busy=true;operation={id:p.id,mode,brief,previous};buttons();modelUI();renderProjects();progressStart=lastGenerationEvent=Date.now();
 if(engineMode){
  showProgress('Compiling a playable game…');let job=null;
  try{
   if(instantSpace){
    const {plan,files}=quick3D(brief);
    replaceGame(bundleFiles(files),null,plan.title,files,'src/game.js');
    $('mode').value='project';$('sceneStyle').value='3d';syncEngine();
    append('assistant',plan.title+' is ready. Press Launch to play, or open Code to change the game. This editable 3D starter runs without an AI model.','INSTANT 3D · LOCAL');
   }else if(flight){
    const sky=quickSky(brief),assets=await loadSky();if(operation?.id!==p.id)return;
    replaceGame(skyHTML(sky,assets),null,sky.title);
    append('assistant',sky.title+' is ready. Press Launch, use WASD or arrows to move and hold Space to shoot.'+(mode==='game'?' You can play now while the model writes its own flight rules.':' Use Fast AI game to generate rules with a local model.'),'INSTANT GAME');
    if(mode==='game')job={projectId:p.id,baseHtml:p.html,brief,sky,assets};
   }else{
   const result=buildInstantPlan(brief,previous);
   if(result.spec){
    let [shell,runtime]=await starterAssets();if(operation?.id!==p.id)return;
    let spec=result.spec;
    replaceGame(compileStarter(shell,runtime,spec),spec,spec.title);
    append('assistant',spec.title+' is ready to play. '+labels[spec.genre]+' · '+spec.levels+(spec.levels===1?' stage':' stages')+' · '+spec.difficulty+' difficulty.','INSTANT GAME');
    if(mode==='game')job={projectId:p.id,baseHtml:p.html,base:spec,brief,previous};
   }else if(mode==='game'&&!previous&&activeModel&&!bgJob){job={projectId:p.id,baseHtml:p.html,base:null,brief,previous};append('assistant','This request needs AI to choose a supported game genre. Existing program is preserved while the local AI works.','RAPPFORGE')}
   else append('assistant',result.clarification||'Try a supported game genre or choose AI coding.','INSTANT GAME');
  }
  }catch(e){append('assistant',e.message,'INSTANT GAME',true)}
  finally{finishBuild()}
  if(job){
   if(activeModel&&!bgJob){if(!startBackground(job))noteToProject(p.id,'Instant game is ready. AI refinement is not available right now.')}
   else if(loading){waitingRefinement=job;refineUI()}
   else if(bgJob)noteToProject(p.id,'Another AI refinement is running. This game is playable now.');
   else{waitingRefinement=job;refineUI();settings()}
  }
  return
 }
 if(mode==='project'){beginProject(brief,p);return}
 showProgress(mode==='chat'?'Thinking…':'Starting local inference…');
 try{
  let messages,maxTokens,request;
  if(mode==='chat'){
   const detailed=/\b(explain in detail|detailed|step by step|comprehensive)\b/i.test(brief);
   const history=[];let older=p.messages.slice(0,-1);for(let i=Math.max(1,older.length-8);i<older.length;i++)if(older[i].label==='AI CHAT · LOCAL'&&older[i-1].role==='user')history.push({role:'user',content:String(older[i-1].text).slice(0,300)},{role:'assistant',content:String(older[i].text).slice(0,400)});
   messages=[{role:'system',content:'You are RappForge AI, created by Noam Rapp. Your local model is '+modelLabel(activeModel.id)+'. Answer everyday questions clearly and briefly. Be honest about uncertainty. You cannot browse or execute programs.'},...history.slice(-4),{role:'user',content:brief.slice(0,1600)}];maxTokens=/\b(reply|answer|respond) (?:with )?(?:only|just)\b/i.test(brief)?12:detailed?384:160;
  }else{
   const range=selectionInCode('index.html');
   if(pendingResume?.draft.single){
    operation.continuation=pendingResume.draft.partial;pendingResume=null;$('recovery').hidden=true;
    liveCode(operation.continuation);$('liveZip').hidden=true;request=continueHTML(operation);
   }else if(range){
    operation.edit=fileRequest('index.html',{'index.html':p.html},brief,errors,range);
    request={...operation.edit,range:undefined}
   }else{
   let ctx=p.spec?null:p.html,instruction=brief;
   if(p.spec&&p.html)instruction+='\nUse this game specification as the starting point for a standalone program: '+JSON.stringify(p.spec);
   if(activeModel.id==='balanced'&&ctx&&ctx.length>5000)throw Error('This source is too large for the compact model context. In Code, highlight the part to change and send your request again.');
   messages=makePrompt(instruction,ctx,errors);maxTokens=activeModel.id==='balanced'?Math.max(640,Math.min(2400,3400-Math.ceil(messages.reduce((n,m)=>n+m.content.length,0)/2.6))):2048;
  }
  }
  countUsage();worker.postMessage(request||{type:'generate',messages,maxTokens,code:mode==='ai'});
  generationTimer=setInterval(()=>{if(!busy)return;let elapsed=Math.floor((Date.now()-progressStart)/1000);if(Date.now()-lastGenerationEvent>(activeModel?.id==='balanced'?185000:120000)){terminate('Generation stalled. Try a smaller request or CPU/GPU fallback.');append('assistant','Local inference stopped responding. Your program is unchanged.','RAPPFORGE',true)}else if(operation?.mode!=='chat'&&$('streamBox').hidden&&Date.now()-lastGenerationEvent>1100)showProgress('Running local inference · '+elapsed+'s · Cancel anytime')},1000);return
 }catch(e){append('assistant',e.message,'AI CODER',true);finishBuild()}
}
$('composer').onsubmit=e=>{e.preventDefault();build($('prompt').value)};
$('prompt').oninput=()=>{queued=null;pendingResume=null;buttons()};$('prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();build($('prompt').value)}};
document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{if(busy)return;$('mode').value=activeModel?'game':'instant';syncEngine();$('prompt').value=b.dataset.prompt;build(b.dataset.prompt)});
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
$('settingsBtn').onclick=$('modelButton').onclick=settings;$('closeSettings').onclick=()=>$('settings').close();$('loadModel').onclick=loadModel;$('clearModels').onclick=clearDownloads;$('unloadModel').onclick=$('modelBannerCancel').onclick=()=>{if(shelfBusy){shelfBusy.abort();return}saveShelfChoice('');terminate('AI unloaded. Saved models are still available.')};$('cancelBtn').onclick=()=>{if(busy&&['chat','ai','project'].includes(operation?.mode)){if(!$('streamBox').hidden)stash(operation,$('streamText').textContent);operation.stopping=true;worker?.postMessage({type:'cancel'});showProgress('Stopping generation…');cancelBuildTimer=setTimeout(()=>{if(busy)terminate('Generation stopped. Reload the model to resume AI.')},6000)}else if(busy)finishBuild()};
$('mode').onchange=()=>{queued=null;pendingResume=null;syncEngine();$('prompt').focus();if(['ai','chat'].includes($('mode').value)&&!activeModel&&!loading)settings()};
$('allGames').onclick=()=>{const b=$('allGames'),expanded=document.querySelector('.suggestions').classList.toggle('expanded');b.setAttribute('aria-expanded',String(expanded));b.replaceChildren(document.createTextNode(expanded?'Show less':'View all'),svgIcon(expanded?'ChevronLeft':'ChevronRight'))};
$('dismissStudio').onclick=()=>setStudio(false);
$('collapseSide').onclick=()=>{if(window.innerWidth<=900)$('sidebar').classList.remove('open');else $('appShell').classList.add('collapsed')};
$('navScrim').onclick=()=>$('sidebar').classList.remove('open');
document.addEventListener('click',e=>{if(!e.target.closest('#projectMenu')||e.target.closest('#projectMenu button'))$('projectMenu').open=false});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('projectMenu').open=false;$('sidebar').classList.remove('open')}});
$('stopRefinement').onclick=()=>cancelBackground();
$('applyRefinement').onclick=async()=>{let r=pendingRefinement,p=current();if(!availableRefinement(r,p))return;if(r.sky){replaceGame(r.source,null,r.spec.title);pendingRefinement=null;append('assistant','Flight rules applied. Press Launch to play.','LOCAL AI · FLIGHT');refineUI();return}try{let [shell,runtime]=await starterAssets();if(!availableRefinement(r,current()))return;replaceGame(compileStarter(shell,runtime,r.spec),r.spec,r.spec.title);pendingRefinement=null;append('assistant','Applied AI refinement. Your previous game version can be restored with Undo.','AI GAME BUILDER');refineUI()}catch(e){alert(e.message)}};
$('newProject').onclick=newProject;$('mobileNav').onclick=()=>{if(window.innerWidth<=900)$('sidebar').classList.toggle('open');else $('appShell').classList.remove('collapsed')};
$('clearThread').onclick=()=>{if(!busy&&confirm('Clear this conversation? The game and versions will be preserved.')){current().messages=[];renderMessages();save()}};
$('play').onclick=()=>{run();if(!buildIssue)setView('preview')};$('fullscreen').onclick=()=>{$('previewTab').requestFullscreen?.().catch(()=>{})};
$('source').oninput=()=>{if(current().files)return;if($('source').value.length>MAX){$('source').value=current().html;return}let p=current();if(!p.editing){snapshot();p.editing=true;setTimeout(()=>{p.editing=false},1500)}p.html=$('source').value;p.spec=null;save();buttons()};
$('undo').onclick=()=>{let p=current(),v=p.versions.pop();if(!v)return;Object.assign(p,{files:null,selected:null,editing:false},v);renderProject();save()};
$('copyCode').onclick=$('copyView').onclick=async()=>{try{await navigator.clipboard.writeText(view==='code'?$('source').value:current().html);$('copyCode').textContent='Copied';setTimeout(()=>$('copyCode').textContent='Copy code',1200)}catch{$('source').select()}};
$('repair').onclick=()=>{$('mode').value=current().files?'project':'ai';syncEngine();build('Fix the reported runtime errors while keeping the original gameplay.')};
function copyText(text){return navigator.clipboard.writeText(text).catch(()=>alert('Clipboard unavailable; select the text and copy manually.'))}
function download(blob,name){let a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),4000)}
$('exportBtn').onclick=()=>$('downloadDialog').showModal();$('closeDownload').onclick=()=>$('downloadDialog').close();
$('downloadHTML').onclick=()=>{download(new Blob([current().html],{type:'text/html;charset=utf-8'}),slug(current().name)+'.html');$('downloadDialog').close()};
$('downloadZip').onclick=()=>{download(makeZip(current().files||{'index.html':current().html,'README.txt':'RappForge project\nOpen index.html in a browser. To host, upload this folder to GitHub or a static host such as Vercel. Review generated code before running or publishing.'}),slug(current().name)+'.zip');$('downloadDialog').close()};
$('studioToggle').onclick=()=>setStudio(!studioOpen);$('projectSearch').oninput=renderProjects;
$('renameBtn').onclick=()=>{$('projectNameInput').value=current().name;$('renameDialog').showModal();$('projectNameInput').select()};
$('cancelRename').onclick=()=>$('renameDialog').close();
$('renameForm').onsubmit=e=>{e.preventDefault();let n=$('projectNameInput').value.trim();if(n){current().name=n.slice(0,80);$('projectTitle').textContent=current().name;renderProjects();save();$('renameDialog').close()}};
function clearAttachment(){attachment=null;$('attachmentChip').hidden=true;$('attachInput').value=''}
$('attachBtn').onclick=()=>$('attachInput').click();$('clearAttachment').onclick=clearAttachment;$('attachInput').onchange=async()=>{let f=$('attachInput').files[0];if(!f)return;if(f.size>12000){alert('Choose a text/code file under 12 KB.');clearAttachment();return}attachment={name:f.name,text:await f.text()};$('attachmentName').textContent=f.name;$('attachmentChip').hidden=false;if($('mode').value==='instant'){$('mode').value='ai';syncEngine()}};
function publishTab(which){$('gitPanel').hidden=which!=='git';$('vercelPanel').hidden=which!=='vercel';$('tabGit').classList.toggle('selected',which==='git');$('tabVercel').classList.toggle('selected',which==='vercel');$('copyRepoURL').disabled=!current().github?.url}
function publishNotice(message){$('publishStatus').textContent=message}
function publishResult(message,url){let div=$('publishResult');div.replaceChildren();let txt=document.createElement('span');txt.textContent=message;div.append(txt);if(url){let a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=url;div.append(a)}div.hidden=false}
function publishBusy(value){publishing=value;for(let id of ['publishGit','publishVercel','closePublish','tabGit','tabVercel'])$(id).disabled=value}
function publishOpen(){if(!current().html)return;let p=current();$('publishName').textContent=p.name+' · '+(p.files?Object.keys(p.files).length+' files':'index.html');$('gitRepo').value=p.github?.repo?.split('/')[1]||slug(p.name);$('gitOwner').value=p.github?.repo?.split('/')[0]||'';$('createRepo').checked=!p.github;$('ownerField').hidden=$('createRepo').checked;$('privateField').hidden=!$('createRepo').checked;$('vercelProject').value=p.vercelName||slug(p.name).slice(0,70);$('gitToken').value=$('vercelToken').value='';$('publishResult').hidden=true;publishNotice('');publishTab('git');$('publishDialog').showModal()}
$('publishBtn').onclick=publishOpen;$('closePublish').onclick=()=>{if(!publishing)$('publishDialog').close()};$('publishDialog').addEventListener('cancel',e=>{if(publishing)e.preventDefault()});$('publishDialog').addEventListener('close',()=>{$('gitToken').value=$('vercelToken').value=''});
$('tabGit').onclick=()=>publishTab('git');$('tabVercel').onclick=()=>publishTab('vercel');$('createRepo').onchange=()=>{$('ownerField').hidden=$('createRepo').checked;$('privateField').hidden=!$('createRepo').checked};$('copyRepoURL').onclick=()=>copyText(current().github?.url||'');
$('publishGit').onclick=async()=>{if(publishing)return;let token=$('gitToken').value.trim(),repo=$('gitRepo').value.trim(),owner=$('gitOwner').value.trim(),create=$('createRepo').checked,privateRepo=$('privateRepo').checked;if(!token){publishNotice('Paste a GitHub access token first.');return}if(!confirm('Publish '+(current().files?Object.keys(current().files).length+' files':'index.html')+' '+(create?'to a new '+(privateRepo?'private':'public')+' repository '+repo:'to '+owner+'/'+repo)+'? The source will be sent to GitHub.'))return;
 $('gitToken').value='';publishBusy(true);$('publishResult').hidden=true;try{let result=await publishGitHub({token,repo,owner,create,privateRepo,files:current().files,html:current().html,approveExisting:r=>confirm('Target: '+r.full_name+' ('+(r.private?'private':'public')+'). Continue?'),approveOverwrite:(paths=['index.html'])=>confirm('Replace these existing files?\n\n'+paths.join('\n')+'\n\nOther files will be kept.'),progress:publishNotice});current().github=result;save();publishNotice('GitHub commit completed.');publishResult('Repository published. To host it, select Vercel and import this repository.',result.url);$('copyRepoURL').disabled=false;$('createRepo').checked=false;$('gitOwner').value=result.repo.split('/')[0];$('ownerField').hidden=false;$('privateField').hidden=true}catch(e){publishNotice(e.message)}finally{token='';publishBusy(false)}};
$('publishVercel').onclick=async()=>{if(publishing)return;let token=$('vercelToken').value.trim(),name=$('vercelProject').value.trim(),team=$('vercelTeam').value.trim();if(!token){publishNotice('Paste a Vercel access token or use the GitHub import option.');return}if(!confirm('Create or update production deployment '+name+'? Your source will be uploaded to Vercel and may be publicly accessible.'))return;$('vercelToken').value='';publishBusy(true);$('publishResult').hidden=true;try{let result=await publishVercel({token,name,team,files:current().files,html:current().html,progress:publishNotice});current().vercelName=name;current().deployment=result;save();publishNotice(result.state==='READY'?'Deployment ready.':'Deployment submitted; check status in Vercel.');publishResult(result.state==='READY'?'Live deployment':'Deployment status: '+result.state,result.url||'https://vercel.com/dashboard')}catch(e){publishNotice(e.message)}finally{token='';publishBusy(false)}};
$('importBtn').onclick=()=>$('importInput').click();$('importInput').onchange=async()=>{let f=$('importInput').files[0];$('importInput').value='';if(!f)return;if(f.size>MAX)return alert('Choose an HTML file below 1.15 million characters.');try{replaceGame(await f.text(),null,f.name.replace(/\.html?$/i,''));append('assistant','Loaded '+f.name+' in the sandbox. You can edit the source or revise it with AI coder.','IMPORT')}catch(e){alert(e.message)}};
function removeProject(p){if(busy||!p)return;if(confirm('Delete "'+p.name+'" from your workspace? Download it first if you want to keep it.')){dropDraft(p.id);projects=projects.filter(x=>x.id!==p.id);if(!projects.length)projects.push(blank());if(!current())currentId=projects[0].id;renderProject();save()}}
$('deleteProject').onclick=()=>removeProject(current());
$('legacyImport').onclick=importLegacy;
if(account.guest){
 $('syncNow').hidden=true;document.querySelector('.delete-details').hidden=true;
 $('accountCaption').textContent='Sign in for cloud saves';$('signOut').textContent='Go to sign in';
 $('storageInfo').querySelector('small').textContent='Guest projects stay in this browser. Download your work before clearing browser data.'
}
$('accountName').textContent=account.username;$('accountAvatar').textContent=account.username[0].toUpperCase();
$('accountButton').onclick=()=>{$('accountDetail').textContent=account.guest?'Guest · this browser only':'Signed in as '+account.username;$('accountProjectCount').textContent=projects.length+' / 12 projects';$('usageCount').textContent=(Number(localStorage.getItem(USAGE))||0)+' AI requests on this device';$('accountStatus').textContent='';$('accountDialog').showModal()};
$('closeAccount').onclick=()=>$('accountDialog').close();
$('syncNow').onclick=resolveCloud;
$('signOut').onclick=async()=>{if(busy&&!confirm('Stop generation and sign out?'))return;try{persist();if(!account.guest&&dirty&&!cloudConflict)await syncCloud();if(!account.guest&&dirty&&!confirm('Some changes have not synced. Sign out and keep a local copy?'))return;await endAccount('logout','',()=>worker?.terminate())}catch(e){$('accountStatus').textContent=e.message}};
$('deleteAccount').onclick=async()=>{if(busy||syncing){$('accountStatus').textContent='Wait for the current operation.';return}const pwd=$('deletePassword').value;if(!pwd||!confirm('Permanently delete your account and cloud projects?'))return;$('deleteAccount').disabled=true;try{await endAccount('delete',pwd,()=>{accountDeleted=true;for(const p of projects)dropDraft(p.id);clearDraft(KEY+':large').catch(()=>{});clearTimeout(cloudTimer);worker?.terminate();localStorage.removeItem(KEY)})}catch(e){$('accountStatus').textContent=e.message;$('deleteAccount').disabled=false}};
// Keep the previous project intact until every generated file is ready.
function fileProgress(text){
 const o=operation;
 if(!o?.request||o.stopping||o.testing)return;
 const n=Math.floor((Date.now()-progressStart)/1000);
 showProgress('Writing '+o.request.file+' · '+(o.index+1)+'/'+o.total+' · '+n+'s');
 if(text){
  $('liveZip').hidden=false;
  liveCode((o.request.open||'')+(o.prefix||'')+text,o.request.file);
  if(!o.lastSave||Date.now()-o.lastSave>3000){o.lastSave=Date.now();stash(o,$('streamText').textContent)}
 }
}
function askVisual(plan,index,files,issue){
 return (plan.style==='3d'?request3D:artRequest)(plan,index,files,issue)
}
function nextFile(){
 const o=operation;
 if(!o||o.stopping)return;
 o.lastSave=0;o.prefix='';o.more=0;o.request=o.edit||(!o.plan.visual?requestFunction(o.plan,o.plan.steps[o.index],o.files):askVisual(o.plan,o.index,o.files));
 $('streamName').textContent=o.request.file;$('streamText').textContent='';lastGenerationEvent=Date.now();fileProgress('');
 liveCode(o.request.open||'',o.request.file);$('liveZip').hidden=false;stash(o);
 worker.postMessage({...o.request,range:undefined});
}
function beginProject(brief,p){
 try{
  let edit=null,files={},plan=null,index=0;
  const resume=pendingResume?.project===currentId&&pendingResume.draft.brief===brief?pendingResume.draft:null;
  pendingResume=null;$('recovery').hidden=true;
  if(resume){
   plan=resume.visual?artPlan(brief):outline(brief,resume.model);plan.style=resume.style;
   if(plan.steps.length!==resume.total)throw Error('The file plan has changed. Download the draft and start a new build.');
   files=validateFiles(resume.files);index=resume.index;
  }else
  if(p.files&&!/^\s*(?:title|start):/im.test(brief)&&!/^\s*(?:new game|start over|start from scratch)\b/i.test(brief)){
   files={...p.files};
   const target=Object.keys(files).find(f=>brief.includes(f))||
    (view==='code'&&studioOpen?editor.selected():null)||
    (files[artFiles[0]]&&files[artFiles[1]]?artFiles[/look|artwork|draw|colou?r|scene|light|shadow|style|graphic|background|appearance|visual|glow|particle/i.test(brief)?1:0]:null)||
    Object.keys(files).find(f=>/render/i.test(f)&&/color|appearance|look|draw|style|graphics/.test(brief))||
    Object.keys(files).find(f=>/readInput/i.test(f)&&/move|control|arrows|key|speed/.test(brief))||
    Object.keys(files).find(f=>/update/i.test(f))||'index.html';
   edit=fileRequest(target,files,brief,errors,selectionInCode(target));
   if(artFiles.includes(target)&&(files['painting.js']||files['world.js'])){
    edit.artCode=true;
    edit.messages[0].content+=files['world.js']?' Keep startGame(), update(s,k), draw(a,s,t) and the existing game data properties.':' This game uses startGame() and update(s,k) for rules and draw(ctx,s,a,t) for the scene. Keep their interfaces and existing state keys.';
    if(target===artFiles[1])edit.messages[0].content+=' '+(files['world.js']?kit3D:toolkit);
   }
  }else{
   const visual=(artEnabled()||spatialRequest(brief))&&!/^\s*start:/im.test(brief);
   plan=visual?artPlan(brief):outline(brief,activeModel.id);
   plan.style=visual&&spatialRequest(brief)?'3d':$('sceneStyle').value;
   files=visual?visualFiles(plan):shellFiles(plan);files['brief.txt']=brief;
   if(plan.motion)files['plan.txt']=plan.motion.outline;
  }
  Object.assign(operation,{edit,files,plan,index,planner:resume?resume.model:activeModel.id,total:edit?1:plan.steps.length,retries:0});
  countUsage();nextFile();
  generationTimer=setInterval(()=>{
   if(operation?.mode!=='project')return;
   if(Date.now()-lastGenerationEvent>240000){terminate('The current file stopped responding. Your saved version was kept.');return}
   fileProgress('')
  },1000)
 }catch(e){append('assistant',e.message,'AI PROJECT',true);finishBuild()}
}
async function receiveCode(text){
 const o=operation;
 if(o.stopping){append('assistant','Stopped. Your previous files are unchanged.','AI PROJECT');finishBuild();return}
 try{
  const path=o.request.file;
  if(o.prefix)text=o.prefix+text;
  if(!o.edit&&!o.plan.visual&&!text.trimEnd().endsWith('}')&&!text.includes('```')&&o.more<2&&text.length>50){
   o.prefix=text;o.more++;lastGenerationEvent=Date.now();
   stash(o,o.request.open+text);
   worker.postMessage({...o.request,raw:o.request.raw+text.slice(-3800),maxTokens:360});
   return
  }
  o.files[path]=o.edit?fileSource(o.request,text):o.plan.visual?artSource(o.index,text,o.plan):functionSource(o.request,text);
  if(o.plan?.style==='3d'&&o.plan.visual)check3DSource(o.index,o.files[path],o.plan);
  if(o.plan?.visual&&o.index===0&&o.repairing){
   o.repairing=false;o.retries=0;delete o.files[artFiles[1]];
  }
  if(!o.repairing&&++o.index<o.total){o.retries=0;nextFile();return}
  let test=null;
  const visualEdit=o.edit&&artFiles.includes(path)&&(o.files['world.js']||o.files['painting.js'])&&artFiles.every(f=>o.files[f]);
  if(!o.edit||visualEdit){
   o.testing=true;$('streamBox').hidden=true;showProgress('Testing the generated game…');
   test=await checkGame(visualEdit?artPlan(o.files['brief.txt']||'Game'):o.plan,o.files);
   if(operation!==o)return;
   o.testing=false;
   if(o.stopping){append('assistant','Stopped. Your previous files are unchanged.','AI PROJECT');finishBuild();return}
   if(!o.edit&&test.problem&&test.path&&!o.repairing&&!o.didRepair){
    o.didRepair=true;
    o.prefix='';o.more=0;o.repairing=true;o.index=o.plan.steps.findIndex(x=>x.file===test.path);o.retries=1;
    const step=o.plan.steps[o.index];
    if(o.plan.visual){
     o.request=askVisual(o.plan,o.index,o.files,test.problem);lastGenerationEvent=Date.now();
     liveCode('',test.path);showProgress('Redrawing '+test.path+'…');worker.postMessage(o.request);return
    }
    const req=requestFunction(o.plan,step,o.files);
    o.request={...req,raw:'// Fix the JS function. '+test.problem.replace(/[\r\n]/g,' ')+'\n'+req.raw};
    lastGenerationEvent=Date.now();$('streamText').textContent='';showProgress('Retrying '+test.path+'…');
    worker.postMessage(o.request);return
   }
  }
  if(test?.problem&&(o.plan?.visual||visualEdit)){
   // Never auto-launch a failed visual build, particularly a worker timeout.
   if(!o.edit){
    o.index=Math.max(0,artFiles.indexOf(test.path));o.repairing=false;
    stash(o)
   }
   append('assistant',test.problem+' '+(o.edit?'Kept your previous files. Try a smaller edit.':'Preview paused. Download the draft, or use Resume to try again.'),'AI PROJECT · CHECK FAILED',true);
   finishBuild();return
  }
  if(o.id!==currentId)throw Error('The selected project changed.');
  const html=bundleFiles(o.files),count=Object.keys(o.files).length;
  replaceGame(html,null,o.edit?current().name:o.plan.title,o.files,path);
  const sec=((Date.now()-progressStart)/1000).toFixed(1);
  if(test?.problem){
   setView('code');
   append('assistant','Saved a draft for review. '+(test.path?test.path+' · ':'')+test.problem+' Select the file in Code and ask for a fix, or undo this draft.','AI PROJECT · CHECK FAILED',true);
  }else append('assistant',o.edit?'Updated '+path+' in '+sec+'s. Check the preview or undo the change.':'The model wrote '+o.total+' JavaScript files in '+sec+'s. '+(test?.summary||'')+' Press Launch to play or download all '+count+' files as a ZIP.','AI PROJECT · LOCAL');
  if(!o.edit)dropDraft(o.id);finishBuild();syncEngine()
 }catch(e){
  if(o.plan?.visual&&o.index<o.total&&o.retries++===0){
   o.request=askVisual(o.plan,o.index,o.files,e.message);lastGenerationEvent=Date.now();liveCode('',o.request.file);worker.postMessage(o.request);return
  }
  if(!o.edit&&!o.plan?.visual&&o.index<o.total&&o.retries++===0){
   o.prefix='';o.more=0;o.request={...o.request,raw:'// Complete one short function. Use plain JavaScript only.\n'+o.request.raw};
   worker.postMessage(o.request);return
  }
  stash(o,(o.request.open||'')+text);append('assistant',e.message+' Your previous version is unchanged.'+(o.edit?' Select a smaller section to edit.':' Download the draft or resume at this file.'),'AI PROJECT',true);finishBuild()
 }
}
const PREF='rf-model-shelf-v1';
function saveShelfChoice(value){try{if(value)localStorage.setItem(PREF,value);else localStorage.removeItem(PREF)}catch{}}
async function checkShelf(){
 try{shelfReady=await shelfStatus()}catch{shelfReady={}}
 const both=shelfReady.tiny&&shelfReady.balanced;
 $('shelfStatus').textContent=both?'Both saved · choose either model below':shelfReady.balanced?'1.5B saved · add 0.5B for 676 MB':shelfReady.tiny?'0.5B saved · add 1.5B for 753 MB':'1.43 GB · allow 2.2 GB for setup';
 $('bothBtn').textContent=both?'Saved ✓':'Prepare both';$('bothBtn').hidden=!!both;
 for(const id of ['tiny','balanced',...Object.keys(otherModels)]){
  const desc=document.querySelector('[name=model][value='+id+']').parentElement.querySelector('small');
  desc.dataset.original??=desc.textContent;
  desc.textContent=shelfReady[id]?'On this device · ready to load':desc.dataset.original;
 }
 document.querySelector('[name=model]:checked')?.onchange()
 modelUI()
}
async function activateSaved(id,device='auto'){
 if(busy||loading||shelfBusy||bgJob)return;
 const controller=shelfBusy=new AbortController();
 $('modelBannerTitle').textContent='Checking saved AI';
 $('retrySetup').hidden=true;$('downloadRecovery').hidden=true;
 transferProgress('Checking the saved model on this device…');modelUI();
 const file=await shelfFile(id,{signal:controller.signal,onProgress:transferProgress});
 shelfBusy=null;modelUI();
 if(controller.signal.aborted){modelStatus('Stopped. Your saved model is still available.');return}
 if(busy||loading||bgJob)return;
 if(!file){
  modelStatus('Could not read the saved model. Check your browser storage or open the model from disk.');
  if(!$('settings').open)settings();
  await checkShelf();return
 }
 const radio=document.querySelector('[name=model][value='+id+']');
 radio.checked=true;radio.onchange();
 // If loading exhausts the tab's memory, don't repeat the same failed
 // automatic start on the next visit. Keep all verified files on disk.
 shelfChoice=id;saveShelfChoice('');
 try{beginModel('balanced',device,file);$('settings').close()}
 catch(e){terminate('Could not start the saved model. '+e.message);settings()}
}
function transferProgress(t){
 $('transferText').textContent=t;
 $('modelBannerText').textContent=t;
 const pct=t.match(/(\d+)%/);
 if(pct)$('transferBar').value=Math.min(100,Number(pct[1]));
 else $('transferBar').removeAttribute('value');
}
async function transfer(id,manual=null){
 if(loading||busy||bgJob||shelfBusy||clearingModels)return;
 const controller=shelfBusy=new AbortController();
 let stepAt=Date.now(),last='';
 const step=text=>{
  if(controller.signal.aborted||shelfBusy!==controller)return;
  stepAt=Date.now();last=text;transferProgress(text);
 };
 const clock=setInterval(()=>{
  const elapsed=Math.floor((Date.now()-stepAt)/1000);
  if(elapsed>0&&shelfBusy===controller&&!controller.signal.aborted){
   $('transferText').textContent=last+' · '+elapsed+'s';
   $('modelBannerText').textContent=$('transferText').textContent;
  }
 },1000);
 const options={signal:controller.signal,onProgress:step,onStage:step};
 $('modelStatus').classList.remove('problem');$('modelStatus').textContent='';
 $('modelBannerTitle').textContent='Preparing local AI';
 $('downloadRecovery').hidden=true;$('retrySetup').hidden=true;
 step(manual?'Checking your model file…':id==='session'?'Connecting for a temporary download…':'Checking this device…');modelUI();$('settings').scrollTop=0;
 let target='',file=null,temporary=id==='session',device=$('device').value;
 try{
  if(manual)target=await importModel(manual,options);
  else if(id==='session')file=await sessionModel(options);
  else if(id==='both'){await prepareBoth(options);target='tiny'}
  else{
   file=await startOne(id,{...options,onTemporary:()=>{temporary=true}});
   if(file)tabModels.add(file);else target=id;
  }
  controller.signal.throwIfAborted();
 }catch(e){
  target='';file=null;
  const stopped=controller.signal.aborted;
  const message=stopped?(temporary?'Stopped. Start again to load a temporary model.':'Paused. Use the same button to resume your saved download.'):String(e.message||'Could not load the model.');
  modelStatus(message);$('modelStatus').classList.toggle('problem',!stopped);
  if(!manual&&id!=='session'&&id!=='both'){
   $('retrySetup').dataset.forModel=id;$('retrySetup').hidden=false;
   $('retrySetup').textContent=stopped&&!temporary?'Resume download':'Try again';
   $('downloadRecovery').hidden=stopped||message.includes('Another RappForge tab');
  }else if(!stopped)$('modelHelp').open=true;
  if(!$('settings').open&&!busy&&!stopped)settings();
  $('settings').scrollTop=0;
 }finally{
  clearInterval(clock);
  if(target||id==='both'&&!controller.signal.aborted)await checkShelf();
  if(controller.signal.aborted){target='';file=null}
  shelfBusy=null;modelUI();storageInfo();
 }
 if(busy||bgJob){modelStatus('Finish your game, then choose a model.');return}
 if(file){shelfChoice=tabModels.has(file)?id:'';beginModel('balanced',device,file);$('settings').close()}
 else if(target)await activateSaved(target,device);
}
$('bothBtn').onclick=()=>transfer('both');
$('quickLoad').onclick=()=>transfer('session');
$('stopTransfer').onclick=()=>shelfBusy?.abort();
$('retrySetup').onclick=loadModel;
for(const [id,m] of Object.entries(otherModels)){
 const a=document.createElement('a');a.target='_blank';a.rel='noopener noreferrer';a.href=modelURL(id)+'?download=true';a.textContent=m.label+' ↗';$('moreFiles').append(a)
}
$('getTiny').href=modelURL('tiny')+'?download=true';
$('getBalanced').href=modelURL('balanced')+'?download=true';
$('importBtnAI').onclick=()=>$('importModelFile').click();
$('importModelFile').onchange=()=>{
 const file=$('importModelFile').files[0];$('importModelFile').value='';
 if(file)transfer('import',file)
};
$('useFile').onclick=()=>{
 const r=document.querySelector('[name=model][value=file]');
 r.checked=true;r.onchange();$('ggufFile').click()
};
$('ggufFile').onchange=()=>{if($('ggufFile').files.length){
 modelStatus('File selected. Click Run local file to open it without another download.');$('loadModel').focus()
}};
$('instantInstead').onclick=()=>{
 if(busy)return;
 queued=null;$('mode').value='instant';syncEngine();$('settings').close();$('prompt').focus()
};
async function initChoices(){
 const params=new URL(location.href).searchParams;
 const local=params.get('local')==='1';
 if(params.get('cpu')==='1')$('device').value='wasm';
 if(params.get('studio')==='3d'){
  $('mode').value='project';$('sceneStyle').value='3d';
  const radio=document.querySelector('[name=model][value=balanced]');radio.checked=true;radio.onchange();syncEngine()
 }
 if(params.get('models')==='1'){
  const id=Object.hasOwn(otherModels,params.get('pick'))?params.get('pick'):'deepseek';
  const radio=document.querySelector('[name=model][value='+id+']');radio.checked=true;radio.onchange();
  await checkShelf();
  if(busy||shelfBusy||loading||activeModel||!radio.checked)return;
  if(shelfReady[id]&&params.get('cpu')!=='1')await activateSaved(id,$('device').value);else settings();return
 }
 await checkShelf();
 if(local){const radio=document.querySelector('[name=model][value=native]');radio.checked=true;radio.onchange();settings();return}
 let choice;try{choice=localStorage.getItem(PREF)}catch{}
 if(!(params.get('prepare')==='1'&&!(shelfReady.tiny&&shelfReady.balanced))&&choice&&shelfReady[choice]&&!busy&&!loading&&!activeModel&&!$('settings').open){
  const radio=document.querySelector('[name=model][value='+choice+']');radio.checked=true;radio.onchange();await activateSaved(choice,$('device').value)
 }
 if(params.get('prepare')==='1'&&!(shelfReady.tiny&&shelfReady.balanced))settings();
 if(params.get('quick')==='1'&&!loading&&!activeModel){settings();$('quickLoad').focus()}
}
async function fillBrief(id){
 if(id==='ministral'&&!busy){
  $('sceneStyle').value='art';
  document.querySelector('[data-art="0"]').click();return
 }
 if(busy||!['tiny','balanced','granite','deepseek','smollm'].includes(id))return;
 const {runs}=await import('./project-runs.mjs?v=17');
 if(busy)return;
 $('mode').value='project';syncEngine();$('prompt').value=runs[id].brief;buttons();$('prompt').focus();$('prompt').scrollTop=0
}
$('try3D').onclick=()=>{
 if(busy)return;
 const text=$('prompt').value.trim()||'Fly a jet through 12 rings over sunset islands';
 const brief=/\b3[ -]?d\b/i.test(text)?text:'3D '+text;
 $('mode').value='instant';$('prompt').value=brief;build(brief)
};
$('choose3D').onclick=()=>{
 if(busy)return;
 $('mode').value='project';$('sceneStyle').value='3d';syncEngine();$('prompt').focus()
};
document.querySelectorAll('[data-space]').forEach(b=>b.onclick=()=>{
 if(busy)return;
 $('mode').value='project';$('sceneStyle').value='3d';$('prompt').value=ideas3D[Number(b.dataset.space)];syncEngine();$('prompt').focus();$('prompt').scrollTop=0
});
$('manualOpen').onclick=()=>$('useFile').click();
document.querySelectorAll('[data-art]').forEach(b=>b.onclick=()=>{
 if(busy)return;
 $('mode').value='project';$('prompt').value=artPrompts[Number(b.dataset.art)];syncEngine();$('prompt').focus()
});
document.querySelectorAll('[data-brief]').forEach(b=>b.onclick=()=>fillBrief(b.dataset.brief));
if(account.provider==='google'){
 const input=$('deletePassword');
 input.parentNode.firstChild.textContent='Sign in again with Google, then type DELETE within five minutes. ';
 input.type='text';input.autocomplete='off'
}

function checkpoint(){
 if(busy&&!$('streamBox').hidden)stash(operation,$('streamText').textContent);
 persist()
}
window.addEventListener('pagehide',checkpoint);
document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint()});
window.addEventListener('online',()=>{if(!account.guest&&dirty)resolveCloud()});
await loadStore();renderProject();syncEngine();modelUI();updateLegacyButton();if(!account.guest)initCloud();else $('saveStatus').textContent='Saved on this device';starterAssets().catch(()=>{});

initChoices().catch(()=>modelStatus('Choose a model in AI settings.'));
const fromDemo=new URL(location.href).searchParams.get('brief');
if(fromDemo)fillBrief(fromDemo);
