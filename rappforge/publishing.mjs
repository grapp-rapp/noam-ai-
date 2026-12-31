/* Publishing credentials are supplied per action; never persisted or passed to model code. */
const enc=new TextEncoder();
export function base64UTF8(text){let b=enc.encode(text),s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}
const repoName=/^[A-Za-z0-9_.-]{1,100}$/,ownerName=/^[A-Za-z0-9-]{1,39}$/;
const req=async(fetcher,url,token,method='GET',body,extra={})=>{
 let response;try{response=await fetcher(url,{method,headers:{Authorization:'Bearer '+token,Accept:'application/json',...(body!==undefined?{'Content-Type':'application/json'}:{}),...extra},...(body!==undefined?{body:JSON.stringify(body)}:{})})}catch{throw Error('Network request failed. Check your connection, browser restrictions and provider access.')}
 let data={};try{data=await response.json()}catch{}return {ok:response.ok,status:response.status,data};
};
const fail=(r,what)=>{throw Error(what+' (HTTP '+r.status+'): '+String(r.data?.message||r.data?.error?.message||'Check your permissions and destination.').slice(0,250))};
export async function publishGitHub({token,owner,repo,create=false,privateRepo=true,html,approveOverwrite=()=>false,approveExisting=()=>false,progress=()=>{},fetcher=fetch}){
 if(!token||!repoName.test(repo)||repo==='.'||repo==='..'||!create&&!ownerName.test(owner))throw Error('Enter a valid GitHub token, owner and repository name.');
 if(!html||enc.encode(html).length>500000)throw Error('Project is empty or too large.');
 const gh=(path,method,body)=>req(fetcher,'https://api.github.com'+path,token,method,body,{'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'});
 let r,full;
 if(create){progress('Creating GitHub repository…');r=await gh('/user/repos','POST',{name:repo,private:privateRepo,description:'Game built in RappForge Game Lab',auto_init:true});if(!r.ok)fail(r,'Repository creation failed');full=r.data.full_name;owner=r.data.owner?.login||full?.split('/')[0]}
 else{progress('Checking repository…');r=await gh('/repos/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo));if(!r.ok)fail(r,'Repository unavailable');if(!approveExisting(r.data))throw Error('Cancelled; repository unchanged.');full=r.data.full_name||owner+'/'+repo}
 if(!full||!ownerName.test(owner)||!repoName.test(full.split('/')[1]||''))throw Error('GitHub returned an unexpected repository.');
 const path='/repos/'+full.split('/').map(encodeURIComponent).join('/')+'/contents/index.html';
 const branch=r.data.default_branch||'main';progress('Checking index.html…');
 let check=await gh(path+'?ref='+encodeURIComponent(branch));
 if(check.ok&&!approveOverwrite())throw Error('Cancelled; existing file was preserved.');
 if(!check.ok&&check.status!==404)fail(check,'Unable to read existing file');
 progress('Committing index.html…');let result=await gh(path,'PUT',{message:'Publish game from RappForge',content:base64UTF8(html),branch,...(check.ok?{sha:check.data.sha}:{})});
 if(!result.ok)fail(result,'Commit failed');
 return {repo:full,branch,url:'https://github.com/'+full,commit:result.data.commit?.sha||null};
}
export async function publishVercel({token,name,team,html,progress=()=>{},fetcher=fetch}){
 if(!token||!(/^[a-z0-9][a-z0-9-]{0,69}$/.test(name))||team&&!/^team_[A-Za-z0-9]+$/.test(team))throw Error('Enter a token, valid project name and optional team ID.');
 if(!html||enc.encode(html).length>500000)throw Error('Project is empty or too large.');
 const q=team?'?teamId='+encodeURIComponent(team):'',api='https://api.vercel.com',bytes=enc.encode(html);
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 progress('Uploading game source to Vercel…');
 let upload;try{upload=await fetcher(api+'/v2/files'+q,{method:'POST',headers:{Authorization:'Bearer '+token,'x-vercel-digest':sha,'Content-Type':'application/octet-stream'},body:bytes})}catch{throw Error('Direct Vercel upload was blocked by the browser or network. Use GitHub and Vercel Import instead.')}
 if(!upload.ok)throw Error('Vercel file upload failed (HTTP '+upload.status+'). Check the token and team.');
 progress('Creating production deployment…');
 let r=await req(fetcher,api+'/v13/deployments'+q,token,'POST',{name,target:'production',files:[{file:'index.html',sha,size:bytes.length}],projectSettings:{framework:null,buildCommand:null,installCommand:null,outputDirectory:null}});
 if(!r.ok)fail(r,'Deployment creation failed');
 const id=r.data.id;if(!id||!/^dpl_[A-Za-z0-9]+$/.test(id))throw Error('Vercel returned no deployment ID.');
 let state=r.data.readyState||r.data.state;
 for(let i=0;i<30&&!['READY','ERROR','CANCELED','BLOCKED'].includes(state);i++){progress('Vercel deployment · '+(state||'queued'));await new Promise(resolve=>setTimeout(resolve,2000));r=await req(fetcher,api+'/v13/deployments/'+id+q,token);if(!r.ok)fail(r,'Deployment status failed');state=r.data.readyState||r.data.state}
 if(['ERROR','CANCELED','BLOCKED'].includes(state))throw Error('Vercel deployment '+state+'. Check the Vercel dashboard.');
 const host=r.data.alias?.find(a=>typeof a==='string'&&a.endsWith('.vercel.app'))||r.data.url;
 return {state:state||'UNKNOWN',url:typeof host==='string'&&/^[a-z0-9.-]+\.vercel\.app$/.test(host)?'https://'+host:null,id};
}
