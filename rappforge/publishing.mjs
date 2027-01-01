/* Publishing credentials are supplied per action. No token is part of a project. */
import {validateFiles} from './project-files.mjs?v=16';
const enc=new TextEncoder();
export function base64UTF8(text){
 const b=enc.encode(text);let s='';
 for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));
 return btoa(s)
}
const repoName=/^[A-Za-z0-9_.-]{1,100}$/,ownerName=/^[A-Za-z0-9-]{1,39}$/;
function staticEntries(html,files){
 if(files!=null){
  const entries=Object.entries(validateFiles(files));
  if(!entries.some(([path,content])=>path==='index.html'&&content.trim()))throw Error('Add content to index.html before publishing.');
  for(const [path] of entries){
   if(/(?:^|\/)(?:api|functions|node_modules|\.\S*|_next|_vercel)(?:\/|$)/i.test(path)||
     /(?:^|\/)(?:(?:middleware|proxy|instrumentation|_middleware)\.[cm]?js|(?:now|vercel|package|package-lock|tsconfig|jsconfig|deno)\.json|[^/]*\.config\.(?:[cm]?js|json))$/i.test(path))
    throw Error('Only static project files can be published. Remove '+path+' first.');
  }
  return entries;
 }
 if(typeof html!=='string'||!html.trim()||enc.encode(html).length>500000)throw Error('Project is empty or too large.');
 return [['index.html',html]];
}
const req=async(fetcher,url,token,method='GET',body,extra={})=>{
 let response;
 try{
  response=await fetcher(url,{method,headers:{Authorization:'Bearer '+token,Accept:'application/json',...(body!==undefined?{'Content-Type':'application/json'}:{}),...extra},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 }catch{throw Error('Network request failed. Check your connection, browser restrictions and provider access.')}
 let data={};try{data=await response.json()}catch{}
 return {ok:response.ok,status:response.status,data};
};
function fail(r,what,tip=''){
 const reason=String(r.data?.message||r.data?.error?.message||'Check your permissions and destination.').slice(0,250);
 throw Error(what+' (HTTP '+r.status+'). '+reason+(tip?' '+tip:''));
}
function gitFail(r,what,creating=false){
 const tip=r.status===401?'Check whether the token has expired.':r.status===403||r.status===404?
  (creating?'Check repository creation permissions or choose an existing repository.':'Check repository access, Contents read and write permission, and branch protection.'):
  r.status===409||r.status===422?'Check the branch and retry after reviewing changes.':'';
 fail(r,what,tip)
}
function sha(value){
 if(!/^[0-9a-f]{40}$/i.test(value||''))throw Error('GitHub returned no valid object ID.');
 return value;
}
function branchPath(name){
 if(typeof name!=='string'||name.split('/').some(s=>!s||s==='.'||s==='..'))throw Error('GitHub returned no valid branch.');
 return name.split('/').map(encodeURIComponent).join('/');
}

// Look up only directories actually touched by this publish. A directory,
// symlink or submodule must never be replaced by one of the generated files.
async function treeEntries(call,root,entries){
 const dirs=new Map(),existing=[],tree=[];
 for(const [path,content] of entries){
  const parts=path.split('/');
  let id=root,mode='100644';
  for(const [i,part] of parts.entries()){
   if(!dirs.has(id)){
    const data=await call('/git/trees/'+id,'Could not inspect existing files');
    if(data.truncated||!Array.isArray(data.tree))throw Error('GitHub returned a partial file listing. Use a dedicated game repository.');
    dirs.set(id,new Map(data.tree.map(item=>[item.path,item])));
   }
   const item=dirs.get(id).get(part);
   if(!item)break;
   if(i<parts.length-1&&item.type==='tree'){id=sha(item.sha);continue}
   if(i===parts.length-1&&item.type==='blob'&&['100644','100755'].includes(item.mode)){
    mode=item.mode;existing.push(path);break
   }
   throw Error('The repository contains a conflicting path for '+path+'. Choose a different filename.');
  }
  tree.push({path,mode,type:'blob',content});
 }
 return {existing,tree};
}

async function multiCommit(gh,base,branch,entries,approveOverwrite,progress){
 const branchURL=branchPath(branch);
 async function call(path,what,method='GET',body){
  const r=await gh(base+path,method,body);
  if(!r.ok)gitFail(r,what);
  return r.data;
 }
 progress('Checking '+branch+' for existing files…');
 const ref=await call('/git/ref/heads/'+branchURL,'Could not read the default branch. Empty repositories need an initial commit.');
 const head=sha(ref.object?.sha);
 const parent=await call('/git/commits/'+head,'Could not inspect the latest commit');
 const baseTree=sha(parent.tree?.sha);
 const {existing,tree}=await treeEntries(call,baseTree,entries);
 if(existing.length&&!await approveOverwrite(existing))throw Error('Cancelled. Existing files were preserved.');
 progress('Preparing '+entries.length+' files for one commit…');
 const next=await call('/git/trees','Could not prepare the files','POST',{base_tree:baseTree,tree});
 if(sha(next.sha)===baseTree){progress('All files are already up to date.');return head}
 const commit=await call('/git/commits','Could not create the commit','POST',{message:'Publish game from RappForge',tree:next.sha,parents:[head]});
 const newHead=sha(commit.sha);
 // No force push. A concurrent commit makes this update fail safely.
 progress('Updating '+branch+'…');
 const update=await gh(base+'/git/refs/heads/'+branchURL,'PATCH',{sha:newHead,force:false});
 if(!update.ok)gitFail(update,'Branch update refused. Review new commits and branch protection before retrying.');
 return newHead;
}
export async function publishGitHub({token,owner,repo,create=false,privateRepo=true,html,files,approveOverwrite=()=>false,approveExisting=()=>false,progress=()=>{},fetcher=fetch}){
 if(!token||!repoName.test(repo)||repo==='.'||repo==='..'||!create&&!ownerName.test(owner))throw Error('Enter a valid GitHub token, owner and repository name.');
 const entries=staticEntries(html,files);
 const gh=(path,method,body)=>req(fetcher,'https://api.github.com'+path,token,method,body,{'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'});
 let r,full;
 if(create){
  progress('Creating GitHub repository…');
  r=await gh('/user/repos','POST',{name:repo,private:privateRepo,description:'Game built in RappForge Game Lab',auto_init:true});
  if(!r.ok)gitFail(r,'Repository creation failed',true);
  full=r.data.full_name;
 }else{
  progress('Checking repository…');
  r=await gh('/repos/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo));
  if(!r.ok)gitFail(r,'Repository unavailable');
  if(!await approveExisting(r.data))throw Error('Cancelled. Repository unchanged.');
  full=r.data.full_name||owner+'/'+repo;
 }
 const [login,project,...extra]=typeof full==='string'?full.split('/'):[];
 if(!full||!login||!project||extra.length||!ownerName.test(login)||!repoName.test(project)||project==='.'||project==='..')throw Error('GitHub returned an unexpected repository.');
 const base='/repos/'+encodeURIComponent(login)+'/'+encodeURIComponent(project),branch=r.data.default_branch||'main';
 const info={repo:full,branch,url:'https://github.com/'+full};
 if(entries.length>1){
  try{return {...info,commit:await multiCommit(gh,base,branch,entries,approveOverwrite,progress)}}
  catch(e){if(create)throw Error('Created '+full+'. '+e.message+' Use the existing repository to retry.');throw e}
 }
 const path=base+'/contents/index.html';
 progress('Checking index.html…');
 const check=await gh(path+'?ref='+encodeURIComponent(branch));
 if(check.ok&&!await approveOverwrite(['index.html']))throw Error('Cancelled. Existing file was preserved.');
 if(!check.ok&&check.status!==404)gitFail(check,'Unable to read existing file');
 progress('Committing index.html…');
 const result=await gh(path,'PUT',{message:'Publish game from RappForge',content:base64UTF8(entries[0][1]),branch,...(check.ok?{sha:check.data.sha}:{})});
 if(!result.ok)gitFail(result,'Commit failed');
 return {...info,commit:result.data.commit?.sha||null};
}
export async function publishVercel({token,name,team,html,files,progress=()=>{},fetcher=fetch}){
 if(!token||!(/^[a-z0-9][a-z0-9-]{0,69}$/.test(name))||team&&!/^team_[A-Za-z0-9]+$/.test(team))throw Error('Enter a token, valid project name and optional team ID.');
 const entries=staticEntries(html,files);
 const q=team?'?teamId='+encodeURIComponent(team):'',api='https://api.vercel.com';
 const manifest=await Promise.all(entries.map(async([file,source])=>{
  const bytes=enc.encode(source);
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  return {file,sha,size:bytes.length};
 }));
 const uploads=[...new Map(manifest.map((item,i)=>[item.sha,[item,entries[i][1]]])).values()];
 let completed=0;
 progress('Uploading '+manifest.length+' project file'+(manifest.length===1?'':'s')+' to Vercel…');
 for(let i=0;i<uploads.length;i+=4){
  await Promise.all(uploads.slice(i,i+4).map(async([item,source])=>{
   let upload;
   try{upload=await fetcher(api+'/v2/files'+q,{method:'POST',headers:{Authorization:'Bearer '+token,'x-vercel-digest':item.sha,'Content-Type':'application/octet-stream'},body:enc.encode(source)})}
   catch{throw Error('Direct Vercel upload was blocked by the browser or network. Use GitHub and Vercel Import instead.')}
   if(!upload.ok)throw Error('Vercel upload failed for '+item.file+' (HTTP '+upload.status+'). Check the token and team.');
  }));
  completed+=Math.min(4,uploads.length-i);
  progress('Uploaded '+completed+' of '+uploads.length+' uploads.');
 }
 progress('Creating production deployment…');
 let r=await req(fetcher,api+'/v13/deployments'+q,token,'POST',{name,target:'production',files:manifest,projectSettings:{framework:null,buildCommand:null,installCommand:null,outputDirectory:null}});
 if(!r.ok)fail(r,'Deployment creation failed');
 const id=r.data.id;if(!id||!/^dpl_[A-Za-z0-9]+$/.test(id))throw Error('Vercel returned no deployment ID.');
 let state=r.data.readyState||r.data.state;
 for(let i=0;i<30&&!['READY','ERROR','CANCELED','BLOCKED'].includes(state);i++){
  progress('Vercel deployment · '+(state||'queued'));await new Promise(resolve=>setTimeout(resolve,2000));
  r=await req(fetcher,api+'/v13/deployments/'+id+q,token);if(!r.ok)fail(r,'Deployment status failed');
  state=r.data.readyState||r.data.state;
 }
 if(['ERROR','CANCELED','BLOCKED'].includes(state))throw Error('Vercel deployment '+state+'. Check the Vercel dashboard.');
 const host=r.data.alias?.find(a=>typeof a==='string'&&a.endsWith('.vercel.app'))||r.data.url;
 return {state:state||'UNKNOWN',url:typeof host==='string'&&/^[a-z0-9.-]+\.vercel\.app$/.test(host)?'https://'+host:null,id};
}
