/* Server-only authentication. No secrets or account records are included in source. */
import {createHmac,randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {googleEnabled,verifyGoogle,googleChallenge,readChallenge,googleIdentity} from './google-auth.mjs';
const derive=promisify(scrypt), cookieName='__Host-rappforge-session', week=7*86400000;
const hashOptions={N:131072,r:8,p:1,maxmem:192*1024*1024};
const norm=v=>typeof v==='string'?v.trim().toLowerCase():'';
const validName=v=>/^[a-z0-9][a-z0-9_-]{2,23}$/.test(v);
const validPassword=v=>typeof v==='string'&&v.length>=12&&v.length<=128&&Buffer.byteLength(v,'utf8')<=512;
const tokenValid=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);
const readCookie=header=>String(header||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'';
const cookie=(token='',maxAge=0)=>cookieName+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+maxAge;
const response=(status,data,headers={})=>({status,data,headers:{'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff',...headers}});
class HttpError extends Error {constructor(status,message){super(message);this.status=status}}
export function createAuth({store,secret,origin='https://rappforge-game-lab.vercel.app',now=Date.now,hashCost=hashOptions,googleClientId='',verifyGoogleToken=verifyGoogle}){
 if(typeof secret!=='string'||secret.length<64)throw Error('Authentication configuration unavailable');
 const mac=(kind,value)=>createHmac('sha256',secret).update(kind+'\0'+value).digest('hex');
 const google=googleEnabled(googleClientId)?{mac,origin,clientId:googleClientId,now}:null;
 const googlePath=key=>'auth/v1/google/'+key+'.json';
 const accountPath=name=>'auth/v1/accounts/'+mac('account',name)+'.json';
 const sessionPath=token=>'auth/v1/sessions/'+mac('session',token)+'.json';
 const ratePath=(kind,value)=>'auth/v1/rates/'+mac(kind,value)+'.json';
 const publicUser=a=>({id:a.id,username:a.username,...(a.provider==='google'?{provider:'google'}:{})});
 async function passwordHash(password,salt){let peppered=createHmac('sha256',secret).update('password\0'+password).digest();return (await derive(peppered,Buffer.from(salt,'hex'),64,hashCost)).toString('hex')}
 async function verifyPassword(password,a){const actual=Buffer.from(await passwordHash(password,a?.salt||'0'.repeat(32)),'hex'),expected=Buffer.from(a?.hash||'0'.repeat(128),'hex');return actual.length===expected.length&&timingSafeEqual(actual,expected)&&!!a}
 async function limit(kind,value,max,ms){
  let path=ratePath(kind,value),window=Math.floor(now()/ms);
  for(let attempt=0;attempt<4;attempt++){
   let old=await store.read(path),count=old?.data?.window===window?old.data.count:0;
   if(count>=max){
    const wait=Math.max(1,Math.ceil(((window+1)*ms-now())/60000));
    throw new HttpError(429,'Too many attempts. Try again in '+wait+' minute'+(wait===1?'':'s')+', or continue as a guest.');
   }
   let ok=await store.write(path,{window,count:count+1},{etag:old?.etag,create:!old,ttlDays:1});
   if(ok)return;
  }
  throw new HttpError(503,'Please retry in a moment.');
 }
 async function createSession(account){
  const token=randomBytes(32).toString('base64url');
  const identity=account.provider==='google'?{provider:'google',googleKey:account.googleKey,authenticatedAt:now()}:{username:account.username};
  const session={id:account.id,...identity,expires:now()+week};
  if(!await store.write(sessionPath(token),session,{create:true,ttlDays:7}))throw new HttpError(503,'Could not start a session. Please sign in again.');
  return response(200,{user:publicUser(account)},{'Set-Cookie':cookie(token,604800)});
 }
 async function getSession(header){
  const token=readCookie(header);if(!tokenValid(token))return null;
  const p=sessionPath(token),v=await store.read(p);
  if(!v||v.data.expires<=now())return null;
  let accountFile;
  if(v.data.provider==='google'){
   if(!/^[0-9a-f]{64}$/.test(v.data.googleKey))return null;
   accountFile=googlePath(v.data.googleKey);
  }else{
   if(!validName(v.data.username))return null;
   accountFile=accountPath(v.data.username);
  }
  const a=await store.read(accountFile);
  if(!a||a.data.id!==v.data.id||a.data.provider!==v.data.provider)return null;
  return {token,path:p,account:a.data,accountFile,authenticatedAt:v.data.authenticatedAt};
 }
 async function googleLogin(credential,ip,header){
  if(!google)return response(503,{error:'Google sign-in is not configured. Use a RappForge username or continue as a guest.'});
  const denied=()=>response(401,{error:'Google sign-in could not be verified. Reload and try again.'});
  const nonce=readChallenge(google,header);
  if(!nonce||typeof credential!=='string'||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(credential))return denied();
  await limit('google-ip',String(ip).slice(0,128),20,900000);
  let payload;
  try{payload=await verifyGoogleToken({credential,clientId:google.clientId})}
  catch{return denied()}
  const identity=googleIdentity(google,payload,nonce);
  if(!identity)return denied();
  // Atomic create consumes a signed challenge once, even on concurrent POSTs.
  const used='auth/v1/google-nonces/'+mac('google-nonce',nonce)+'.json';
  if(!await store.write(used,{used:now()},{create:true,ttlDays:1}))return denied();
  const path=googlePath(identity.key);
  let record=await store.read(path);
  if(!record){
   const account={id:randomUUID(),provider:'google',googleKey:identity.key,username:identity.username,created:now()};
   if(await store.write(path,account,{create:true}))return createSession(account);
   record=await store.read(path);
  }
  if(record?.data.provider!=='google'||record.data.googleKey!==identity.key)throw new HttpError(503,'Could not open your Google account. Please retry.');
  return createSession(record.data);
 }
 async function handle({method,headers={},body={},ip='unknown'}){
  try{
   method=String(method).toUpperCase();
   if(method==='GET'){
    const session=await getSession(headers.cookie),user=session?publicUser(session.account):null;
    if(!google||user||headers.origin&&headers.origin!==origin||headers['sec-fetch-site']&&headers['sec-fetch-site']!=='same-origin')return response(200,{user});
    const challenge=googleChallenge(google);
    return response(200,{user,googleClientId:google.clientId,googleNonce:challenge.nonce},{'Set-Cookie':challenge.cookie});
   }
   if(method!=='POST')return response(405,{error:'Method not allowed'},{Allow:'GET, POST'});
   if(headers.origin!==origin||headers['sec-fetch-site']&&headers['sec-fetch-site']!=='same-origin')return response(403,{error:'Request origin not allowed'});
   if(!String(headers['content-type']||'').startsWith('application/json'))return response(415,{error:'Expected JSON'});
   if(typeof body==='string'){if(body.length>4096)return response(413,{error:'Request too large'});try{body=JSON.parse(body)}catch{return response(400,{error:'Invalid request'})}}
   if(!body||typeof body!=='object'||Array.isArray(body)||JSON.stringify(body).length>4096)return response(400,{error:'Invalid request'});
   const action=body.action;
   if(action==='google')return await googleLogin(body.credential,ip,headers.cookie);
   if(action==='logout'){
    const session=await getSession(headers.cookie);
    if(session&&headers['x-rappforge-account']&&headers['x-rappforge-account']!==session.account.id)return response(403,{error:'Your signed-in account changed. Reload this tab.'});
    if(session)await store.remove(session.path);
    return response(200,{user:null},{'Set-Cookie':cookie()});
   }
   if(action==='delete'){
    const session=await getSession(headers.cookie);if(!session)return response(401,{error:'Sign in first'});
    if(headers['x-rappforge-account']&&headers['x-rappforge-account']!==session.account.id)return response(403,{error:'Your signed-in account changed. Reload this tab.'});
    if(session.account.provider==='google'){
     if(body.password!=='DELETE')return response(400,{error:'Type DELETE to confirm account deletion.'});
     const age=now()-session.authenticatedAt;
     if(!Number.isFinite(age)||age<0||age>300000)return response(401,{error:'For security, sign out and sign in with Google again. Then delete your account within five minutes.'});
    }else{
     if(!validPassword(body.password))return response(400,{error:'Enter your current password'});
     await limit('delete',session.account.id,5,900000);
     if(!await verifyPassword(body.password,session.account))return response(401,{error:'Password is incorrect'});
    }
    await store.remove('workspace/v1/'+session.account.id+'.json');await store.remove(session.accountFile);await store.remove(session.path);
    return response(200,{user:null},{'Set-Cookie':cookie()});
   }
   if(!['signup','login'].includes(action))return response(400,{error:'Unknown action'});
   let username=norm(body.username),password=body.password;
   if(!validName(username)||!validPassword(password))return response(400,{error:'Use a username of 3–24 letters, numbers, _ or -, and a password of 12–128 characters.'});
   await limit('ip',String(ip).slice(0,128),20,900000);
   await limit('username',username,8,900000);
   let path=accountPath(username),existing=await store.read(path);
   if(action==='signup'){
    if(existing)return response(409,{error:'That username is taken. Sign in or choose another.'});
    let salt=randomBytes(16).toString('hex'),account={id:randomUUID(),username,salt,hash:await passwordHash(password,salt),created:now()};
    if(!await store.write(path,account,{create:true}))return response(409,{error:'That username is taken. Sign in or choose another.'});
    return await createSession(account);
   }
   if(!await verifyPassword(password,existing?.data))return response(401,{error:'Incorrect username or password.'});
   return await createSession(existing.data);
  }catch(e){if(e instanceof HttpError)return response(e.status,{error:e.message});return response(503,{error:'Account service is temporarily unavailable. Please try again.'})}
 }
 return {handle,getSession};
}
