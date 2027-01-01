const maxBytes=3500000;
const response=(status,data)=>({status,data,headers:{'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8'}});
// ETags from the write API and read responses can differ in HTTP quoting.
// Keep the storage provider's raw ETag for the conditional write.
const version=tag=>typeof tag==='string'?tag.replace(/^"([^"]+)"$/,'$1'):null;
const snapshot=saved=>({workspace:saved?.data??null,revision:version(saved?.etag)});
export function createWorkspace({store,auth,origin='https://rappforge-game-lab.vercel.app'}){
 return async ({method,headers={},body})=>{
  try {
   const session=await auth.getSession(headers.cookie);
   if(!session)return response(401,{error:'Sign in again to sync.'});
   if(headers['x-rappforge-account']&&headers['x-rappforge-account']!==session.account.id)return response(403,{error:'Another tab changed the signed-in account. Reload before syncing.'});
   const path='workspace/v1/'+session.account.id+'.json';
   if(method==='GET')return response(200,snapshot(await store.read(path)));
   if(method!=='PUT')return response(405,{error:'Method not allowed.'});
   if(headers.origin!==origin||headers['sec-fetch-site']&&headers['sec-fetch-site']!=='same-origin')return response(403,{error:'Request origin not allowed.'});
   if(!String(headers['content-type']||'').startsWith('application/json'))return response(415,{error:'Expected JSON.'});
   if(typeof body==='string'){if(Buffer.byteLength(body)>maxBytes)return response(413,{error:'Workspace is too large.'});try{body=JSON.parse(body)}catch{return response(400,{error:'Invalid JSON.'})}}
   if(!body||typeof body!=='object'||Buffer.byteLength(JSON.stringify(body))>maxBytes)return response(413,{error:'Cloud workspace exceeds 3.5 MB. Export old projects to free space.'});
   const {workspace:w,revision}=body;
   if(!w||!Array.isArray(w.projects)||w.projects.length>12||typeof w.currentId!=='string'||!(revision===null||typeof revision==='string'&&revision.length<=256))return response(400,{error:'Invalid workspace.'});
   const ids=new Set();
   for(const p of w.projects){
    if(!p||typeof p.id!=='string'||p.id.length>100||ids.has(p.id)||typeof p.name!=='string'||p.name.length>80||typeof p.html!=='string'||p.html.length>1150000||!Array.isArray(p.messages)||p.messages.length>36||!Array.isArray(p.versions)||p.versions.length>3)return response(400,{error:'Invalid project data.'});
    ids.add(p.id);
   }
   if(!ids.has(w.currentId))return response(400,{error:'Select a valid project.'});
   const old=await store.read(path);
   if(old&&revision!==null&&JSON.stringify(old.data)===JSON.stringify(w))return response(200,{revision:version(old.etag)});
   if(version(old?.etag)!==version(revision))return response(409,{error:'Another device saved a newer workspace. Reload or choose which version to keep.',...snapshot(old)});
   const written=await store.write(path,w,{create:!old,etag:old?.etag});
   if(typeof written==='string'&&written)return response(200,{revision:version(written)});
   // A failed precondition or missing write receipt must not attach another
   // device's revision to our copy. Only acknowledge byte-identical retries.
   const fresh=await store.read(path);
   if(fresh?.etag&&JSON.stringify(fresh.data)===JSON.stringify(w))return response(200,{revision:version(fresh.etag)});
   return response(409,{error:'Another device saved at the same time. Reload to compare.',...snapshot(fresh)});
  }catch{return response(503,{error:'Cloud sync temporarily unavailable. Your local copy is retained.'})}
 };
}
