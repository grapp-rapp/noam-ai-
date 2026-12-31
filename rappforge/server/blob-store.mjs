import {get,put,del} from '@vercel/blob';
const readOptions={access:'private',useCache:false};
export const blobStore={
 async read(path){let result=await get(path,readOptions);if(!result)return null;if(result.statusCode!==200||!result.stream)throw Error('Private read failed');return {data:await new Response(result.stream).json(),etag:result.blob.etag}},
 async write(path,data,{etag,create=false,ttlDays}={}){
  if(!create&&!etag)throw Error('Conditional write requires an ETag');
  try{const result=await put(path,JSON.stringify(data),{access:'private',addRandomSuffix:false,contentType:'application/json',allowOverwrite:!create,...(etag?{ifMatch:etag}:{}),...(ttlDays?{ttlDays}:{})});return result.etag||true}
  catch(error){if(error?.name==='BlobPreconditionFailedError'||/already exists|overwrite|precondition/i.test(String(error?.message||'')))return false;throw error}
 },
 async remove(path){await del(path)}
};
