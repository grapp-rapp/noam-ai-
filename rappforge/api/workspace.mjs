import {createAuth} from '../server/auth-core.mjs';
import {createWorkspace} from '../server/workspace-core.mjs';
import {allowedOrigin} from '../server/origin.mjs';
import {blobStore} from '../server/blob-store.mjs';
export default async function handler(req,res){
 let result;
 try{
  if(Number(req.headers['content-length']||0)>3500000)result={status:413,data:{error:'Workspace exceeds 3.5 MB cloud limit.'}};
  else{const auth=createAuth({store:blobStore,secret:process.env.RAPPFORGE_AUTH_SECRET,origin:allowedOrigin(req.headers)});result=await createWorkspace({store:blobStore,auth,origin:allowedOrigin(req.headers)})({method:req.method,headers:req.headers,body:req.body})}
 }catch{result={status:503,data:{error:'Cloud sync temporarily unavailable.'}}}
 res.setHeader('Cache-Control','no-store');for(const [k,v] of Object.entries(result.headers||{}))res.setHeader(k,v);res.status(result.status).json(result.data);
}
