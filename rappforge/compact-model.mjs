// Session-only GGUF. No OPFS, Cache Storage or IndexedDB writes. The browser
// may use temporary disk space to back a Blob. Verify in 8 MiB blocks.
export const compactURL='https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/resolve/ebb2015119c907b064c512bf053e945850b5875f/qwen2.5-coder-0.5b-instruct-q4_k_m.gguf';
const size=491400064, block=8*1024*1024;
const digest='0dfc46fc8cd64137085ed58797ef04ee174b1a1439181e1a3c03bf02215ea4ea';
export async function sessionModel({signal,onProgress}){
 const pieces=[],hashes=new Uint8Array(32*Math.ceil(size/block));
 let count=0,failures=0,last=0;
 while(count<size){
  signal.throwIfAborted();
  const controller=new AbortController(),cancel=()=>controller.abort();
  signal.addEventListener('abort',cancel,{once:true});
  let timer,reader;
  const arm=()=>{clearTimeout(timer);timer=setTimeout(cancel,45000)};
  try{
   arm();
   const r=await fetch(compactURL,{signal:controller.signal,credentials:'omit',cache:'no-store',headers:count?{Range:'bytes='+count+'-'}:{}});
   if(!r.ok||!r.body)throw Error('HTTP '+r.status);
   if(r.status===206){
    const range=r.headers.get('content-range');
    if(range&&!range.startsWith('bytes '+count+'-'))throw Error('Server sent the wrong file segment.');
   }else if(count){pieces.length=0;count=0}
   reader=r.body.getReader();
   let buffer=new Uint8Array(block),offset=0;
   while(true){
    arm();
    const {done,value}=await reader.read();
    if(done)break;
    if(count+offset+value.length>size)throw Error('Unexpected file size.');
    for(let i=0;i<value.length;){
     const n=Math.min(value.length-i,block-offset);
     buffer.set(value.subarray(i,i+n),offset);i+=n;offset+=n;
     if(offset===block||count+offset===size){
      const part=buffer.subarray(0,offset);
      hashes.set(new Uint8Array(await crypto.subtle.digest('SHA-256',part)),pieces.length*32);
      pieces.push(new Blob([part]));count+=offset;offset=0;
     }
    }
    if(Date.now()-last>300){
     onProgress('Loading 0.5B · '+Math.floor((count+offset)/1e6)+' / 491 MB · '+Math.floor(100*(count+offset)/size)+'%');
     last=Date.now()
    }
   }
   if(count!==size)throw Error('Download interrupted.');
  }catch(error){
   signal.throwIfAborted();
   if(++failures>=3)throw Error('The temporary download stopped. Choose a downloaded GGUF file below or use Instant game.');
   onProgress('Reconnecting · '+Math.floor(count/1e6)+' MB received…')
  }finally{
   clearTimeout(timer);signal.removeEventListener('abort',cancel);cancel();
   try{await reader?.cancel()}catch{}
  }
 }
 signal.throwIfAborted();
 const checksum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',hashes)),n=>n.toString(16).padStart(2,'0')).join('');
 if(checksum!==digest)throw Error('Model verification failed. Please try again.');
 return new File(pieces,'qwen2.5-coder-0.5b-instruct-q4_k_m.gguf');
}
