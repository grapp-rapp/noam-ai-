const maxBytes=3500000;
const response=(status,data)=>({status,data,headers:{'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8'}});
export function createWorkspace({store,auth,origin='https://rappforge-game-lab.vercel.app'}){
 return async ({method,headers={},body})=>{
  try {
   const session=await auth.getSession(headers.cookie);
   if(!session)return response(401,{error:'Sign in again to sync.'});
   const path='workspace/v1/'+session.account.id+'.json';
   if(method==='GET'){const saved=await store.read(path);return response(200,{workspace:saved?.data||null,revision:saved?.etag||null})}
   if(method!=='PUT')return response(405,{error:'Method not allowed.'});
   if(headers.origin!==origin||headers['sec-fetch-site']&&headers['sec-fetch-site']!=='same-origin')return response(403,{error:'Request origin not allowed.'});
   if(!String(headers['content-type']||'').startsWith('application/json'))return response(415,{error:'Expected JSON.'});
   if(typeof body==='string'){if(Buffer.byteLength(body)>maxBytes)return response(413,{error:'Workspace is too large.'});try{body=JSON.parse(body)}catch{return response(400,{error:'Invalid JSON.'})}}
   if(!body||typeof body!=='object'||Buffer.byteLength(JSON.stringify(body))>maxBytes)return response(413,{error:'Cloud workspace exceeds 3.5 MB. Export old projects to free space.'});
   const {workspace:w,revision}=body;
   if(!w||!Array.isArray(w.projects)||w.projects.length>12||typeof w.currentId!=='string'||!(revision===null||typeof revision==='string'&&revision.length<=256))return response(400,{error:'Invalid workspace.'});
   const ids=new Set();
   for(const p of w.projects){
    if(!p||typeof p.id!=='string'||p.id.length>100||ids.has(p.id)||typeof p.name!=='string'||p.name.length>80||typeof p.html!=='string'||p.html.length>250000||!Array.isArray(p.messages)||p.messages.length>36||!Array.isArray(p.versions)||p.versions.length>3)return response(400,{error:'Invalid project data.'});
    ids.add(p.id);
   }
   if(!ids.has(w.currentId))return response(400,{error:'Select a valid project.'});
   const old=await store.read(path);
   if((old?.etag||null)!==revision)return response(409,{error:'Another device saved a newer workspace. Reload or choose which version to keep.',revision:old?.etag||null,workspace:old?.data||null});
   const written=await store.write(path,w,{create:!old,etag:old?.etag});if(!written)return response(409,{error:'Another device saved at the same time. Reload to compare.'});
   return response(200,{revision:typeof written==='string'?written:(await store.read(path))?.etag||null});
  }catch{return response(503,{error:'Cloud sync temporarily unavailable. Your local copy is retained.'})}
 };
}
