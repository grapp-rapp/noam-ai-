import assert from 'node:assert/strict';
import {publishGitHub,publishVercel,base64UTF8} from './publishing.mjs';
import {makeZip} from './zip.mjs';
import {writeFileSync} from 'node:fs';
const response=(status,data={})=>({ok:status>=200&&status<300,status,json:async()=>data});
let calls=[];
const fetcher=async(url,options)=>{calls.push([url,options]);if(url.endsWith('/user/repos'))return response(201,{full_name:'test/demo',owner:{login:'test'},default_branch:'main'});if(url.includes('?ref='))return response(404);if(url.endsWith('/contents/index.html'))return response(201,{commit:{sha:'abc'}});throw Error('unexpected request')};
let result=await publishGitHub({token:'test-token',repo:'demo',create:true,html:'<h1>✓</h1>',fetcher});
assert.equal(result.url,'https://github.com/test/demo');assert.equal(calls.length,3);assert.equal(JSON.parse(calls[2][1].body).content,base64UTF8('<h1>✓</h1>'));assert.ok(JSON.parse(calls[0][1].body).private);
let replaced=false;await assert.rejects(publishGitHub({token:'test-token',repo:'demo',owner:'test',html:'x',approveExisting:()=>true,approveOverwrite:()=>false,fetcher:async(url,o)=>{if(o.method==='PUT'){replaced=true;return response(200)}return response(200,{full_name:'test/demo',default_branch:'main',sha:'old'})}}),/Cancelled/);assert.equal(replaced,false);
const vercel=await publishVercel({token:'sample',name:'demo',html:'<h1>test</h1>',fetcher:async(url,o)=>{if(url.includes('/v2/files')){assert.equal(o.headers['x-vercel-digest'].length,40);return response(200)}assert.equal(JSON.parse(o.body).target,'production');return response(200,{id:'dpl_abc123',readyState:'READY',url:'demo.vercel.app'})}});
assert.equal(vercel.url,'https://demo.vercel.app');assert.equal(vercel.state,'READY');
const zip=makeZip({'index.html':'<h1>test</h1>','README.txt':'ready'});const bytes=new Uint8Array(await zip.arrayBuffer());assert.deepEqual(Array.from(bytes.slice(0,4)),[80,75,3,4]);writeFileSync('/tmp/rappforge-test.zip',bytes);
console.log('PASS: GitHub create/commit, overwrite protection, Vercel file/deployment request, ZIP generation');

// Both providers receive the unbundled sources, never the preview shell.
const project={'index.html':'<script src="./src/main.js"></script>','src/main.js':'const ship="🚀"','src/motion.js':'function step(){}','style.css':'body{background:#123}'};
const publishedFiles={...project,'src/copy.js':project['src/main.js']};
const ids=['1','2','3','4','5'].map(x=>x.repeat(40));
const [head,rootTree,folderTree,tree,commit]=ids;
const root='/repos/test/demo',branch='games/main';
function repo({handle=()=>null}={}){
 const requests=[];
 const fetcher=async(url,opts)=>{
  const path=url.slice(('https://api.github.com'+root).length);
  const body=opts.body&&JSON.parse(opts.body);
  requests.push({path,body,method:opts.method});
  const handled=handle(path,body,opts);
  if(handled)return handled;
  if(path==='')return response(200,{full_name:'test/demo',default_branch:branch});
  if(path==='/git/ref/heads/'+branch)return response(200,{object:{sha:head}});
  if(path==='/git/commits/'+head)return response(200,{tree:{sha:rootTree}});
  if(path==='/git/trees/'+rootTree)return response(200,{tree:[
   {type:'blob',mode:'100644',path:'index.html'},
   {type:'tree',path:'src',sha:folderTree},
   {type:'blob',mode:'100644',path:'unrelated.md'}
  ]});
  if(path==='/git/trees/'+folderTree)return response(200,{tree:[{type:'blob',mode:'100755',path:'main.js'}]});
  if(path==='/git/trees')return response(201,{sha:tree});
  if(path==='/git/commits')return response(201,{sha:commit});
  if(path==='/git/refs/heads/'+branch)return response(200,{object:{sha:commit}});
  return response(404);
 };
 return {requests,fetcher};
}
const publishArgs={token:'test-token',repo:'demo',owner:'test',html:'PREVIEW ONLY',files:project,approveExisting:()=>true,approveOverwrite:()=>true};
const multi=repo();
let collisions;
const info=await publishGitHub({...publishArgs,fetcher:multi.fetcher,approveOverwrite:async paths=>{collisions=paths;return true}});
assert.deepEqual(collisions,['index.html','src/main.js']);
assert.equal(info.commit,commit);
assert.equal(info.branch,branch);
assert.equal(multi.requests.filter(r=>r.path==='/git/trees/'+folderTree).length,1,'reuse directory listings');
const writes=multi.requests.filter(r=>r.method!=='GET');
assert.deepEqual(writes.map(r=>r.method),['POST','POST','PATCH']);
assert.deepEqual(writes[0].body,{base_tree:rootTree,tree:Object.entries(project).map(([path,content])=>({path,mode:path==='src/main.js'?'100755':'100644',type:'blob',content}))});
assert.deepEqual(writes[1].body.parents,[head]);
assert.equal(writes[1].body.tree,tree);
assert.deepEqual(writes[2].body,{sha:commit,force:false});
const fresh=repo();
const createRequest=async(url,opts)=>url.endsWith('/user/repos')?response(201,{full_name:'test/demo',default_branch:branch}):fresh.fetcher(url,opts);
assert.equal((await publishGitHub({...publishArgs,create:true,fetcher:createRequest})).commit,commit);
for(const key of ['approveExisting','approveOverwrite']){
 const declined=repo();
 await assert.rejects(publishGitHub({...publishArgs,fetcher:declined.fetcher,[key]:async()=>false}),/Cancelled/);
 assert.ok(declined.requests.every(r=>r.method==='GET'));
}
const rejectUpdate=repo({handle:p=>p.startsWith('/git/refs/heads/')?response(422,{message:'Not a fast forward'}):null});
await assert.rejects(publishGitHub({...publishArgs,fetcher:rejectUpdate.fetcher}),/Branch update refused/);
assert.equal(rejectUpdate.requests.filter(r=>r.method==='PATCH').length,1);
const noScope=repo({handle:p=>p==='/git/trees'?response(403,{message:'Forbidden'}):null});
await assert.rejects(publishGitHub({...publishArgs,fetcher:noScope.fetcher}),/Contents read and write/);
assert.ok(!noScope.requests.some(r=>r.method==='PATCH'));
for(const listing of [{tree:[],truncated:true},{tree:[{path:'src',type:'blob',mode:'120000'}]},{tree:[{path:'index.html',type:'tree'}]}]){
 const blocked=repo({handle:p=>p==='/git/trees/'+rootTree?response(200,listing):null});
 await assert.rejects(publishGitHub({...publishArgs,fetcher:blocked.fetcher}),/partial|conflicting/);
 assert.ok(blocked.requests.every(r=>r.method==='GET'));
}
const uploaded=new Map(),vercelArgs={token:'test-token',name:'demo',team:'team_abc',files:publishedFiles,html:'PREVIEW ONLY'};
let deployment;
await publishVercel({...vercelArgs,fetcher:async(url,opts)=>{
 if(url==='https://api.vercel.com/v2/files?teamId=team_abc'){
  const digest=opts.headers['x-vercel-digest'];
  uploaded.set(digest,opts.body);
  return response(200);
 }
 if(url==='https://api.vercel.com/v13/deployments?teamId=team_abc'){
  deployment=JSON.parse(opts.body);
  return response(200,{id:'dpl_ok',readyState:'READY',url:'demo.vercel.app'});
 }
 return response(404);
}});
assert.equal(uploaded.size,4);
assert.equal(deployment.target,'production');
assert.equal(deployment.files.length,5);
for(const {file,sha,size} of deployment.files){
 assert.equal(sha.length,40);
 assert.equal(uploaded.get(sha).length,size);
 assert.equal(new TextDecoder().decode(uploaded.get(sha)),publishedFiles[file]);
}
let deployed=false;
await assert.rejects(publishVercel({...vercelArgs,fetcher:async url=>{
 if(url.includes('/deployments'))deployed=true;
 return response(403);
}}),/upload failed/);
assert.equal(deployed,false);
let attempts=0;
const forbidden=async()=>{attempts++;return response(400)};
for(const bad of ['../x.js','/x.js','.github/workflows/pr.yml','.env','src/../main.js','api/game.js','functions/game.js','middleware.js','vercel.json','package.json','node_modules/dependency.js','now.json','build.config.js','src\\game.js']){
 const files={...project,[bad]:'danger'};
 await assert.rejects(publishGitHub({...publishArgs,create:true,files,fetcher:forbidden}));
 await assert.rejects(publishVercel({...vercelArgs,files,fetcher:forbidden}));
}
assert.equal(attempts,0);
console.log('PASS: atomic multi-file GitHub commits, cancellation, conflicts, scopes, Vercel manifest, invalid path rejection');
