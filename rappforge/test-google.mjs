import assert from 'node:assert/strict';
import {createAuth} from './server/auth-core.mjs';
import {createWorkspace} from './server/workspace-core.mjs';
const origin='https://rappforge-game-lab.vercel.app';
const clientId='1234567890-example.apps.googleusercontent.com';
const headers={origin,'sec-fetch-site':'same-origin','content-type':'application/json'};
const rows=new Map();
let version=0,clock=Date.UTC(2027,0,1),verified=0;
const store={
 async read(path){const old=rows.get(path);return old?structuredClone(old):null},
 async write(path,data,{create,etag}={}){
  const old=rows.get(path);if(create?old:old?.etag!==etag)return false;
  const revision='v'+ ++version;
  rows.set(path,{data:structuredClone(data),etag:revision});return revision;
 },
 async remove(path){rows.delete(path)}
};
const config={store,secret:'x'.repeat(64),origin,now:()=>clock,hashCost:{N:1024,r:8,p:1,maxmem:16*1024*1024}};
const claims=new Map();
const auth=createAuth({...config,googleClientId:clientId,verifyGoogleToken:async input=>{
 verified++;assert.equal(input.clientId,clientId);
 if(!claims.has(input.credential))throw Error('No verified ID token');
 return claims.get(input.credential);
}});
const passwordAuth=createAuth(config);
const workspace=createWorkspace({store,auth:passwordAuth,origin});
const get=(cookie='',a=auth,extra={})=>a.handle({method:'GET',headers:{...headers,cookie,...extra}});
const post=(body,cookie='',extra={},a=auth)=>a.handle({method:'POST',headers:{...headers,cookie,...extra},body,ip:'local'});
const cookieOf=result=>result.headers['Set-Cookie'].split(';')[0];
const challenge=async()=>{
 const start=await get();assert.equal(start.status,200);assert.equal(start.data.user,null);
 assert.equal(start.data.googleClientId,clientId);
 assert.match(start.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Strict; Max-Age=900/);
 assert.match(start.data.googleNonce,/^[\w-]{43}$/);
 return {cookie:cookieOf(start),nonce:start.data.googleNonce}
};
let count=0;
const token=(start,fields={})=>{
 const id='fake.token.'+(++count);
 const now=Math.floor(clock/1000);
 claims.set(id,{iss:'https://accounts.google.com',aud:clientId,sub:'100000000001',email:'testuser@example.com',email_verified:true,iat:now,exp:now+3600,nonce:start.nonce,...fields});
 return {action:'google',credential:id};
};
assert.deepEqual((await get('',passwordAuth)).data,{user:null});
assert.equal((await post({action:'google',credential:'none'},'',{},passwordAuth)).status,503);
assert.equal((await get('',auth,{'sec-fetch-site':'cross-site'})).headers['Set-Cookie'],undefined);
const a=await challenge(),b=await challenge();
const request=token(a);
assert.equal((await post(request,a.cookie,{origin:'https://unrelated.example'})).status,403);
assert.equal((await post(request,a.cookie,{'sec-fetch-site':'cross-site'})).status,403);
assert.equal((await post(request,a.cookie,{'content-type':'text/plain'})).status,415);
assert.equal((await post(request)).status,401);
assert.equal((await post(request,a.cookie+'z')).status,401);
assert.equal(verified,0);
assert.equal((await post(request,b.cookie)).status,401);
assert.equal((await post({action:'google',credential:'invalid.invalid.invalid'},a.cookie)).status,401);
for(const fields of [{aud:'different'},{iss:'invalid'},{azp:'different'},{exp:1},{iat:clock/1000+600},{email_verified:false},{sub:''},{nonce:''}]){
 assert.equal((await post(token(a,fields),a.cookie)).status,401)
}
const oldLogin={username:'testuser',password:'long-password-1234'};
const old=await post({action:'signup',...oldLogin});assert.equal(old.status,200);
const concurrent=await Promise.all([post(request,a.cookie),post(request,a.cookie)]);
assert.deepEqual(concurrent.map(x=>x.status).sort(),[200,401]);
const logged=concurrent.find(x=>x.status===200),user=logged.data.user,session=cookieOf(logged);
assert.equal(user.provider,'google');
assert.equal(user.username,old.data.user.username);
assert.notEqual(user.id,old.data.user.id);
assert.deepEqual((await get(session,passwordAuth)).data,{user});
assert.equal((await post({action:'login',...oldLogin})).data.user.id,old.data.user.id);
const saved={projects:[{id:'id',name:'Saved',html:'<html/>',messages:[],versions:[]}],currentId:'id'};
const write=await workspace({method:'PUT',headers:{...headers,cookie:session},body:{workspace:saved,revision:null}});
assert.equal(write.status,200);
const read=cookie=>workspace({method:'GET',headers:{...headers,cookie}});
assert.equal((await read(cookieOf(old))).data.workspace,null);
const again=await post(token(b,{email:'renamed@example.com'}),b.cookie);
assert.equal(again.data.user.id,user.id);
assert.deepEqual((await read(cookieOf(again))).data.workspace,saved);
const c=await challenge(),other=await post(token(c,{sub:'200000000002'}),c.cookie);
assert.notEqual(other.data.user.id,user.id);
assert.equal((await read(cookieOf(other))).data.workspace,null);
const stored=JSON.stringify([...rows.entries()]);
assert(!stored.includes(request.credential));
assert(!stored.includes('testuser@example.com'));
assert(!stored.includes('100000000001'));
assert.equal((await post({action:'delete',password:'bad'},session)).status,400);
assert.equal((await post({action:'delete',password:'DELETE'},session,{'x-rappforge-account':old.data.user.id})).status,403);
const expired=await challenge();
clock+=16*60*1000;
assert.equal((await post(token(expired),expired.cookie)).status,401);
assert.equal((await post({action:'delete',password:'DELETE'},session)).status,401);
const fresh=await challenge(),recent=await post(token(fresh),fresh.cookie);
assert.equal((await post({action:'delete',password:'DELETE'},cookieOf(recent))).status,200);
assert.equal((await read(session)).status,401);
assert.equal((await read(cookieOf(old))).status,200);
assert.equal((await read(cookieOf(other))).status,200);
console.log('PASS: Google auth callback with injected verifier, nonce, expiry, origin, audience, provider isolation, cross-device sync, deletion and rollback to username-only mode');
