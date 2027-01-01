import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {saveDraft,loadDraft,clearDraft} from './workspace-store.mjs';

const key='alice:game1', other='bob:game1';
const draft={files:{'src/start.js':'start();','style.css':'body{}'},next:2};
await assert.rejects(loadDraft(' '),/project key/);
await assert.rejects(saveDraft(key,null),/clearDraft/);
await assert.rejects(saveDraft(key,{fn(){}}),/unsupported/);

// Simulate storage denial, a delayed unblock, and abort after a successful put.
const previous=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
const records=new Map();
let fail=false,blocked=false,closed=0;
const db={
 close(){closed++},
 transaction(){
  const tx={objectStore:()=>({
   put(value,k){return finish(k,()=>records.set(k,value))},
   get(k){return finish(structuredClone(records.get(k)))},
   delete(k){return finish(undefined,()=>records.delete(k))}
  })};
  function finish(result,commit){
   const request={result};
   queueMicrotask(()=>{
    request.onsuccess?.();
    if(fail&&commit){
     tx.error=new DOMException('Full','QuotaExceededError');
     tx.onabort();
    }else{commit?.();tx.oncomplete()}
   });
   return request;
  }
  return tx;
 }
};
try{
 Object.defineProperty(globalThis,'indexedDB',{configurable:true,get(){throw new DOMException('Denied','SecurityError')}});
 await assert.rejects(loadDraft(key),/allow site data/);
 Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:{
  open(){
   const req={result:db};
   queueMicrotask(()=>{if(blocked)req.onblocked();req.onsuccess()});
   return req;
  }
 }});
 blocked=true;
 await assert.rejects(loadDraft(key),/blocked/);
 assert.equal(closed,1);
 blocked=false;
 assert.equal(await loadDraft(key),null);
 const first=saveDraft(key,draft);
 draft.next++;
 const snapshot=loadDraft(key);
 await Promise.all([first,saveDraft(key,draft),saveDraft(other,draft)]);
 assert.equal((await snapshot).next,2);
 assert.deepEqual(await loadDraft(key),draft);
 fail=true;
 await assert.rejects(saveDraft(key,{next:4}),/storage is full/);
 await assert.rejects(clearDraft(key),/storage is full/);
 assert.deepEqual(await loadDraft(key),draft);
 fail=false;
 await Promise.all([saveDraft(key,{next:5}),clearDraft(key)]);
 assert.equal(await loadDraft(key),null);
 assert.deepEqual(await loadDraft(other),draft);
}finally{
 if(previous)Object.defineProperty(globalThis,'indexedDB',previous);
 else delete globalThis.indexedDB;
}
console.log('PASS draft snapshots, per-project order, isolation, denied storage, blocked upgrade and rollback on quota failure');

// Optional integration test with Playwright installed. No external requests.
if(process.argv.includes('--browser')){
 const {chromium}=createRequire(import.meta.url)('playwright');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage();
  const source=await readFile(new URL('./workspace-store.mjs',import.meta.url),'utf8');
  let origin='http://127.0.0.1:17358';
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(url===origin+'/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Draft test</title>'});
   if(url===origin+'/workspace-store.mjs')return route.fulfill({contentType:'text/javascript',body:source});
   return route.abort();
  });
  await page.goto(origin);
  await page.evaluate(async()=>{
   const {saveDraft}=await import('/workspace-store.mjs');
   // This checkpoint exceeds a typical localStorage quota.
   const files=Object.fromEntries(Array.from({length:36},(_,i)=>['src/'+i+'.js','x'.repeat(180000)]));
   await Promise.all([saveDraft('a:1',{files,next:36}),saveDraft('b:1',{next:2})]);
  });
  await page.reload();
  const result=await page.evaluate(async()=>{
   const {loadDraft,clearDraft}=await import('/workspace-store.mjs');
   const loaded=await loadDraft('a:1');
   await clearDraft('a:1');
   return [loaded.next,loaded.files['src/35.js'].length,await loadDraft('a:1'),await loadDraft('b:1'),localStorage.length];
  });
  assert.deepEqual(result,[36,180000,null,{next:2},0]);
  console.log('PASS real Chromium IndexedDB, 6.48 MB across 36 files, reload, isolated clear and empty localStorage');
  // Restrict just this throwaway origin and force a real failed commit.
  origin='http://127.0.0.1:17359';
  await page.goto(origin);
  const session=await page.context().newCDPSession(page);
  await session.send('Storage.overrideQuotaForOrigin',{origin,quotaSize:512*1024});
  const rollback=await page.evaluate(async()=>{
   const {saveDraft,loadDraft}=await import('/workspace-store.mjs');
   await saveDraft('b:1',{next:2});
   const bytes=new Uint8Array(1500000);
   for(let i=0;i<bytes.length;i+=60000)crypto.getRandomValues(bytes.subarray(i,i+60000));
   const message=await saveDraft('b:1',{next:3,bytes}).then(()=>'',error=>error.message);
   return [message,(await loadDraft('b:1')).next,localStorage.length];
  });
  assert.match(rollback[0],/storage is full/);
  assert.deepEqual(rollback.slice(1),[2,0]);
  console.log('PASS real Chromium quota error preserves the previous checkpoint');
 }finally{await browser.close()}
}
