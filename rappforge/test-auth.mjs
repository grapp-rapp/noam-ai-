import assert from 'node:assert/strict';
import {createAuth} from './server/auth-core.mjs';
import {createWorkspace} from './server/workspace-core.mjs';
const records=new Map();let version=0;
const store={async read(p){const r=records.get(p);return r?structuredClone(r):null},async write(p,data,{create,etag}={}){const old=records.get(p);if(create?old:old?.etag!==etag)return false;const v='v'+(++version);records.set(p,{data:structuredClone(data),etag:v});return v},async remove(p){records.delete(p)}};
const auth=createAuth({store,secret:'a'.repeat(64),hashCost:{N:1024,r:8,p:1,maxmem:16*1024*1024}});
const work=createWorkspace({store,auth});
const origin='https://rappforge-game-lab.vercel.app',headers={origin,'sec-fetch-site':'same-origin','content-type':'application/json'};
const post=(action,body={},cookie='',ip='test')=>auth.handle({method:'POST',headers:{...headers,cookie},body:{action,...body},ip});
const pass='test-password-strong',u={username:'testuser',password:pass};
let r=await post('signup',u);assert.equal(r.status,200);const first=r.data.user.id,cookie=r.headers['Set-Cookie'].split(';')[0];assert.match(r.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Strict/);
assert.equal((await post('signup',u)).status,409);assert.equal((await post('login',{...u,password:'wrong-password-123'})).status,401);
assert.equal((await auth.handle({method:'GET',headers:{cookie}})).data.user.id,first);
assert.equal((await auth.handle({method:'POST',headers:{...headers,origin:'https://evil.example'},body:{action:'logout'}})).status,403);
let second=await post('signup',{username:'seconduser',password:pass},'','test2');assert.equal(second.status,200);const cookie2=second.headers['Set-Cookie'].split(';')[0];
const get=c=>work({method:'GET',headers:{cookie:c}});
const put=(c,workspace,revision)=>work({method:'PUT',headers:{...headers,cookie:c},body:{workspace,revision}});
assert.equal((await get('')).status,401);
let workspace={projects:[{id:'a',name:'Game',html:'<html>hello</html>',messages:[],versions:[]}],currentId:'a'};
r=await put(cookie,workspace,null);assert.equal(r.status,200);const rev=r.data.revision;
assert.equal((await get(cookie)).data.workspace.projects[0].name,'Game');
assert.equal((await get(cookie2)).data.workspace,null);
assert.equal((await put(cookie,workspace,null)).status,409);
let logged=await post('login',u);assert.equal(logged.data.user.id,first);const other=logged.headers['Set-Cookie'].split(';')[0];
assert.equal((await get(other)).data.revision,rev);
assert.equal((await post('logout',{},cookie)).status,200);assert.equal((await get(cookie)).status,401);
assert.equal((await post('delete',{password:pass},other)).status,200);assert.equal((await get(other)).status,401);assert.ok(!records.has('workspace/v1/'+first+'.json'));
console.log('PASS: signup, session, wrong password, duplicate, CSRF, private workspace, cross-device read, conflict protection, logout, account deletion');
const {allowedOrigin}=await import('./server/origin.mjs');
assert.equal(allowedOrigin({host:'rappforge-game-lab-gershon-rapp-s-projects.vercel.app'}),'https://rappforge-game-lab-gershon-rapp-s-projects.vercel.app');
assert.equal(allowedOrigin({host:'attacker.example'}),'https://rappforge-game-lab.vercel.app');

// Quoted and unquoted revisions are interchangeable at the HTTP layer.
// Storage writes still receive the exact opaque tag that storage provided.
const quotedStore={
 ...store,
 async read(path){
  const existing=await store.read(path);
  if(existing&&path.startsWith('workspace/'))existing.etag='"'+existing.etag+'"';
  return existing;
 },
 async write(path,data,opts){
  if(!opts.create){
   assert.match(opts.etag,/^"v\d+"$/);
   opts={...opts,etag:opts.etag.slice(1,-1)};
  }
  return store.write(path,data,opts);
 }
};
const quoted=createWorkspace({store:quotedStore,auth});
const saveAsSecond=(data,revision,id=second.data.user.id)=>quoted({method:'PUT',headers:{...headers,cookie:cookie2,'x-rappforge-account':id},body:{workspace:data,revision}});
const base=await saveAsSecond(workspace,null);
assert.equal(base.status,200);
let changed=structuredClone(workspace);
changed.projects[0].name='Edited game';
const edited=await saveAsSecond(changed,base.data.revision);
assert.equal(edited.status,200);
assert.notEqual(edited.data.revision,base.data.revision);
const repeated=await saveAsSecond(changed,base.data.revision);
assert.equal(repeated.status,200);
assert.equal(repeated.data.revision,edited.data.revision);
assert.equal((await saveAsSecond(workspace,base.data.revision)).status,409);
assert.equal((await saveAsSecond(workspace,edited.data.revision,first)).status,403);
assert.equal((await quoted({method:'GET',headers:{cookie:cookie2,'x-rappforge-account':first}})).status,403);
assert.equal((await auth.handle({method:'POST',headers:{...headers,cookie:cookie2,'x-rappforge-account':first},body:{action:'delete',password:pass}})).status,403);
assert.equal((await saveAsSecond(workspace,'"'+edited.data.revision+'"')).status,200);
console.log('PASS: conditional writes, revision quoting, identical retry, active account changes across tabs');

import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
const loginScript=source('auth-client.mjs');
const appScript=source('app.js');
const sharedImport=src=>src.match(/from\s*['"](\.\/cloud-client\.mjs[^'"]*)['"]/)?.[1];
const shared=sharedImport(loginScript);
assert.ok(shared,'Auth and app need a shared session module.');
assert.equal(sharedImport(appScript),shared,'Both pages must share the same session module URL.');
assert.doesNotMatch(appScript,/from\s*['"]\.\/auth-client\.mjs/,'Loading the auth screen from the app can boot the login flow twice.');
const client=await import(shared);
const originalFetch=globalThis.fetch;
try{
 // Request layer must never treat network failure as a valid empty workspace.
 const user=second.data.user;
 client.setAccount(user);
 let sends=0;
 globalThis.fetch=async (url,options)=>{
  sends++;
  assert.equal(options.credentials,'same-origin');
  assert.equal(options.cache,'no-store');
  if(url==='/api/auth')return Response.json({user});
  assert.equal(options.headers['X-RappForge-Account'],user.id);
  return Response.json({workspace,revision:base.data.revision});
 };
 assert.equal((await client.authRequest()).user.id,user.id);
 assert.deepEqual((await client.cloudRequest()).workspace,workspace);
 client.setAccount({guest:true,username:'Guest',id:'local-guest'});
 await assert.rejects(client.cloudRequest(),/Sign in/);
 await assert.rejects(client.endAccount('delete'),/Guest mode/);
 assert.equal(sends,2);
 globalThis.fetch=async()=>new Response('unavailable');
 await assert.rejects(client.authRequest(),/unavailable/);
 globalThis.fetch=async(_url,options)=>new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(new Error('aborted'))));
 await assert.rejects(client.authRequest(undefined,{timeout:10}),/took too long/);
 console.log('PASS: shared account module, guest privacy, request timeout and malformed service responses');
}finally{
 globalThis.fetch=originalFetch;
 client.setAccount(null);
}

// Run the actual login controller against a small fake UI. The app import is
// a spy so this test needs neither a browser nor a network.
function loginPage(request) {
 const el=new Map(),starts=[];
 function field(id){
  if(!el.has(id))el.set(id,{value:'',hidden:false,classList:{toggle(){}},focus(){},setAttribute(){},addEventListener(){}});
  return el.get(id);
 }
 const ctx={document:{getElementById:field},setTimeout,clearTimeout,AbortController,console,
  authRequest:request,setAccount:client.setAccount,start:async()=>{starts.push(client.getAccount())}};
 const testSource=loginScript.replace(/^import\s+.*?;\s*/,'').replace(/await import\(['"]\.\/app\.js[^'"]*['"]\)/,"await start()");
 vm.runInNewContext(testSource,ctx);
 return {field,starts};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const savedPage=loginPage(async()=>({user:second.data.user}));
await flush();
assert.equal(savedPage.starts.length,1);
assert.equal(savedPage.starts[0].id,second.data.user.id);
assert.equal(savedPage.field('authPage').hidden,true);
client.setAccount(null);
let resolveCheck;
const slowPage=loginPage(()=>new Promise(resolve=>{resolveCheck=resolve}));
await slowPage.field('guestBtn').onclick();
resolveCheck({user:second.data.user});
await flush();
assert.equal(slowPage.starts.length,1);
assert.equal(slowPage.starts[0].guest,true);
assert.equal(client.getAccount().guest,true);
client.setAccount(null);
let submits=0;
const form=loginPage(async body=>{
 if(!body)return {user:null};
 if(++submits===1)throw Object.assign(Error('Incorrect username or password.'),{status:401});
 return {user:second.data.user};
});
await flush();
form.field('authUsername').value='seconduser';
form.field('authPassword').value='wrong-password';
await form.field('authForm').onsubmit({preventDefault(){}});
assert.match(form.field('authStatus').textContent,/Incorrect/);
assert.equal(form.field('authSubmit').disabled,false);
form.field('authPassword').value=pass;
await form.field('authForm').onsubmit({preventDefault(){}});
assert.equal(form.starts.length,1);
assert.equal(form.starts[0].id,second.data.user.id);
assert.equal(form.field('authPassword').value,'');
client.setAccount(null);
let signupCalls=0;
const signupPage=loginPage(async body=>{
 if(!body)return {user:null};
 assert.equal(body.action,'signup');
 signupCalls++;
 return {user:second.data.user};
});
await flush();
signupPage.field('signupTab').onclick();
assert.equal(signupPage.field('authPassword').minLength,12);
assert.equal(signupPage.field('authConfirm').disabled,false);
signupPage.field('authUsername').value='seconduser';
signupPage.field('authPassword').value=pass;
signupPage.field('authConfirm').value='mismatched-password';
await signupPage.field('authForm').onsubmit({preventDefault(){}});
assert.equal(signupCalls,0);
signupPage.field('authConfirm').value=pass;
await signupPage.field('authForm').onsubmit({preventDefault(){}});
assert.equal(signupCalls,1);
assert.equal(signupPage.starts[0].id,second.data.user.id);
assert.equal(signupPage.field('authConfirm').value,'');
client.setAccount(null);
console.log('PASS: session restore, guest selection while session is pending, bad password retry, login and signup');
