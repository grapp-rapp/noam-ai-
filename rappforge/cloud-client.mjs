export async function cloudRequest(method='GET',body){
 const r=await fetch('/api/workspace',{method,cache:'no-store',credentials:'same-origin',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const d=await r.json().catch(()=>({error:'Cloud sync unavailable.'}));
 if(!r.ok){const e=Error(d.error||'Cloud sync unavailable.');e.status=r.status;e.data=d;throw e}
 return d;
}
