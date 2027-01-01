// One atomic checkpoint per account/project key, independent of model caches.
const database='rappforge-workspace', store='drafts';
const pending=new Map();

function storageError(cause){
 let message;
 switch(cause?.name){
  case 'QuotaExceededError':
   message='Browser storage is full. Free some space on this device and retry. Keep this tab open or download your current files first.';
   break;
  case 'SecurityError':case 'NotAllowedError':case 'InvalidStateError':
   message='Draft storage is unavailable. Use a regular browser window and allow site data for RappForge.';
   break;
  case 'BlockedError':case 'VersionError':
   message='Draft storage is blocked. Close other RappForge tabs and reopen the studio.';
   break;
  case 'DataCloneError':
   message='This draft contains unsupported data. Save only project files and progress.';
   break;
  default:
   message='Could not access the draft. Check free disk space and browser storage permissions, then retry.';
 }
 return new Error(message,{cause});
}

function openStore(){
 return new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB)throw new DOMException('IndexedDB unavailable','SecurityError');
  const request=globalThis.indexedDB.open(database,1);
  let blocked=false;
  request.onblocked=()=>{
   blocked=true;
   reject(new DOMException('Upgrade blocked','BlockedError'));
  };
  request.onupgradeneeded=()=>request.result.createObjectStore(store);
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result;
   // The original request can succeed after the user closes another tab.
   if(blocked){db.close();return}
   db.onversionchange=()=>db.close();
   resolve(db);
  };
 });
}

async function transact(mode,action){
 let db;
 try{
  db=await openStore();
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction(store,mode);
   const request=action(tx.objectStore(store));
   // A successful put can still abort at commit, including on quota failure.
   tx.oncomplete=()=>resolve(request.result);
   tx.onabort=()=>reject(tx.error||request.error);
  });
 }catch(error){throw storageError(error)}
 finally{db?.close()}
}

// Keep calls in order even if a second save or a clear starts during open().
function queued(key,mode,action){
 if(typeof key!=='string'||!key.trim())return Promise.reject(new TypeError('An account and project key is required.'));
 const run=()=>transact(mode,action);
 const next=(pending.get(key)||Promise.resolve()).then(run,run);
 pending.set(key,next);
 const release=()=>{if(pending.get(key)===next)pending.delete(key)};
 next.then(release,release);
 return next;
}

export async function saveDraft(key,draft){
 if(draft==null)throw new TypeError('Provide a draft. Use clearDraft to remove it.');
 // Freeze the snapshot at the call site, before the next source file arrives.
 let snapshot;
 try{snapshot=structuredClone(draft)}catch(error){throw storageError(error)}
 await queued(key,'readwrite',s=>s.put(snapshot,key));
}
export async function loadDraft(key){
 return (await queued(key,'readonly',s=>s.get(key)))??null;
}
export async function clearDraft(key){
 await queued(key,'readwrite',s=>s.delete(key));
}
