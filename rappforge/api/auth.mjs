import {createAuth} from '../server/auth-core.mjs';
import {allowedOrigin} from '../server/origin.mjs';
import {blobStore} from '../server/blob-store.mjs';
export default async function handler(req,res){
 let outcome;
 try{
  if(Number(req.headers['content-length']||0)>4096)outcome={status:413,data:{error:'Request too large'},headers:{'Cache-Control':'no-store'}};
  else{
   const auth=createAuth({store:blobStore,secret:process.env.RAPPFORGE_AUTH_SECRET,googleClientId:process.env.RAPPFORGE_GOOGLE_CLIENT_ID,origin:allowedOrigin(req.headers)});
   outcome=await auth.handle({method:req.method,headers:req.headers,body:req.body,ip:req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||'unknown'});
  }
 }catch{outcome={status:503,data:{error:'Account service is temporarily unavailable. Please try again.'},headers:{'Cache-Control':'no-store'}}}
 for(const [key,value] of Object.entries(outcome.headers||{}))res.setHeader(key,value);
 res.status(outcome.status).json(outcome.data);
}
