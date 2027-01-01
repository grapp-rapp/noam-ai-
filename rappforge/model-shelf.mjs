// The same pinned official GGUFs used by RappForge-Local.cmd.
// The 1.5B name matches gguf-engine.mjs so an existing copy is reusable.
const MODELS={
 tiny:{
  label:'0.5B',size:675710848,
  name:'rappforge-qwen2.5-coder-0.5b-instruct-q8_0-v1.gguf',
  url:'https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/resolve/ebb2015119c907b064c512bf053e945850b5875f/qwen2.5-coder-0.5b-instruct-q8_0.gguf',
  // Full file SHA-256 e1a77721fa97d412f121878223eec81fb4ae6f271e18f922d746711f67b344d1
  blockDigest:'dc79ec6358bb70a18f718a76f475db1ead022cbd5fe4e76316371af777b54d4d'
 },
 balanced:{
  label:'1.5B',size:752880192,
  name:'rappforge-qwen2.5-coder-1.5b-instruct-q2_k-v1.gguf',
  url:'https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/f86cb2c1fa58255f8052cc32aeede1b7482d4361/qwen2.5-coder-1.5b-instruct-q2_k.gguf',
  // Full file SHA-256 3ec56d48cc5acdb93c4323f0d01a3b5db0c73c54fe71831199223720d37f6fcd
  blockDigest:'d599d24703d1e31041941e0b90d9017ec6725b16805662b21c90e9e4a7c0606e'
 }
};
const BLOCK=8*1024*1024;
const storageHelp='This browser cannot save model files. Try a regular Chrome or Edge window with storage enabled.';
async function cache(create=false){
 const storage=globalThis.navigator?.storage;
 if(!storage?.getDirectory)throw Error(storageHelp);
 return (await storage.getDirectory()).getDirectoryHandle('cache',{create});
}
function header(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 return v.byteLength>=8&&v.getUint32(0)===0x47475546&&[2,3].includes(v.getUint32(4,true));
}
export async function shelfFile(id){
 if(!Object.hasOwn(MODELS,id))return null;
 const m=MODELS[id];
 try{
  const file=await (await (await cache()).getFileHandle(m.name)).getFile();
  if(file.size===m.size&&header(new Uint8Array(await file.slice(0,8).arrayBuffer())))return file;
 }catch{}
 return null;
}
export async function shelfStatus(){
 const [tiny,balanced]=await Promise.all([shelfFile('tiny'),shelfFile('balanced')]);
 return {tiny:!!tiny,balanced:!!balanced};
}

// Web Crypto's digest() is single-shot. To avoid holding 750 MB in memory,
// verify SHA256(concat(SHA256(block0), ..., SHA256(lastBlock))) against
// constants precomputed from copies checked against the full hashes above.
async function verify(stream,model,writer,signal,report){
 const reader=stream.getReader(),scratch=new Uint8Array(BLOCK);
 const sums=new Uint8Array(32*Math.ceil(model.size/BLOCK));
 let bytes=0,used=0,offset=0,last=0;
 const flush=async()=>{
  const part=scratch.subarray(0,used);
  if(!offset&&!header(part))throw Error('Invalid GGUF data for '+model.label+'.');
  sums.set(new Uint8Array(await crypto.subtle.digest('SHA-256',part)),offset);
  offset+=32;
  signal.throwIfAborted();
  if(writer)await writer.write(part);
  used=0;
 };
 try{
  while(true){
   signal.throwIfAborted();
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>model.size)throw Error('Unexpected model size for '+model.label+'.');
   let i=0;
   while(i<value.length){
    const n=Math.min(BLOCK-used,value.length-i);
    scratch.set(value.subarray(i,i+n),used);i+=n;used+=n;
    if(used===BLOCK)await flush();
   }
   if(Date.now()-last>450){
    report((writer?'Downloading ':'Checking ')+model.label+' · '+Math.min(99,Math.floor(bytes/model.size*100))+'%');
    last=Date.now();
   }
  }
  if(bytes!==model.size)throw Error('Incomplete '+model.label+' file. Retry setup.');
  if(used)await flush();
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',sums));
  return Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')===model.blockDigest;
 }finally{
  try{await reader.cancel()}catch{}
  reader.releaseLock();
 }
}

async function prepare({signal,onProgress}){
 signal.throwIfAborted();
 if(!globalThis.crypto?.subtle)throw Error('Open RappForge over HTTPS to verify model downloads.');
 const dir=await cache(true),needed=[];
 for(const [id,m] of Object.entries(MODELS)){
  const file=await shelfFile(id);
  if(file&&await verify(file.stream(),m,null,signal,onProgress)){onProgress(m.label+' already saved and verified.');continue}
  needed.push(m);
 }
 const bytes=needed.reduce((sum,m)=>sum+m.size,0);
 if(bytes){
  const estimate=await navigator.storage.estimate?.().catch(()=>null);
  if(estimate&&estimate.quota-estimate.usage<bytes)throw Error('Insufficient browser storage. Allow '+Math.ceil(bytes/1e6)+' MB for the remaining models.');
 }
 for(const m of needed){
  signal.throwIfAborted();
  onProgress('Starting '+m.label+' · '+Math.ceil(m.size/1e6)+' MB…');
  const response=await fetch(m.url,{cache:'no-store',credentials:'omit',signal});
  if(!response.ok||!response.body)throw Error('Could not download '+m.label+' (HTTP '+response.status+'). Retry when connected.');
  let writer;
  try{
   writer=await (await dir.getFileHandle(m.name,{create:true})).createWritable();
   if(!await verify(response.body,m,writer,signal,onProgress))throw Error('Integrity check failed for '+m.label+'. Please retry the download.');
   signal.throwIfAborted();
   await writer.close();
  }catch(error){
   try{await writer?.abort()}catch{}
   if(!writer)try{await response.body.cancel()}catch{}
   throw error;
  }
  onProgress(m.label+' saved and verified.');
 }
 signal.throwIfAborted();
 const status=await shelfStatus();
 if(!status.tiny||!status.balanced)throw Error('Could not save both models. Check your browser storage and retry.');
 return status;
}
export async function prepareBoth({signal=new AbortController().signal,onProgress=()=>{}}={}){
 try{return await prepare({signal,onProgress})}
 catch(e){
  signal.throwIfAborted();
  if(e?.name==='QuotaExceededError'||/quota exceeded|not enough space/i.test(e.message))throw Error('Browser storage is full. Free some space and retry. Previously verified downloads are kept.');
  if(['SecurityError','NotAllowedError'].includes(e?.name))throw Error(storageHelp);
  if(e?.name==='TypeError'&&/fetch/i.test(e.message))throw Error('Could not reach Hugging Face. Check your connection and retry.');
  throw e;
 }
}
export async function clearShelf(){
 if(!globalThis.navigator?.storage?.getDirectory)return;
 let dir;
 try{dir=await cache()}catch(e){if(e?.name==='NotFoundError')return;throw e}
 for(const m of Object.values(MODELS)){
  try{await dir.removeEntry(m.name)}catch(e){if(e?.name!=='NotFoundError')throw e}
 }
}
