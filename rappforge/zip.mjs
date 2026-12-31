/* Small standards-compliant uncompressed ZIP writer, no dependencies. */
const enc=new TextEncoder();
function crc32(bytes){let c=0xffffffff;for(let b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
export function makeZip(files){
 let chunks=[],central=[],offset=0,centralSize=0;
 const buff=n=>new Uint8Array(n),u16=(a,p,v)=>new DataView(a.buffer).setUint16(p,v,true),u32=(a,p,v)=>new DataView(a.buffer).setUint32(p,v,true);
 for(let [name,content] of Object.entries(files)){
  let n=enc.encode(name),b=typeof content==='string'?enc.encode(content):content,c=crc32(b),h=buff(30),d=buff(46);
  u32(h,0,0x04034b50);u16(h,4,20);u16(h,6,0x800);u16(h,12,33);u32(h,14,c);u32(h,18,b.length);u32(h,22,b.length);u16(h,26,n.length);
  u32(d,0,0x02014b50);u16(d,4,20);u16(d,6,20);u16(d,8,0x800);u16(d,14,33);u32(d,16,c);u32(d,20,b.length);u32(d,24,b.length);u16(d,28,n.length);u32(d,42,offset);
  chunks.push(h,n,b);central.push(d,n);offset+=h.length+n.length+b.length;centralSize+=d.length+n.length;
 }
 let end=buff(22),count=Object.keys(files).length;u32(end,0,0x06054b50);u16(end,8,count);u16(end,10,count);u32(end,12,centralSize);u32(end,16,offset);
 return new Blob([...chunks,...central,end],{type:'application/zip'});
}
