// ความมืดของช่องที่มืดที่สุดในแต่ละแหล่งน้ำ รายช่วงแล้ง (ใช้แคชภาพ) → D:/cache/s2water/dark.json · กันลำห้วยแคบ/บ่อเล็กที่ช่องปนป่าถูกตัดสินว่าแห้ง
// ค่าต่อช่วง [NIR ต่ำสุด, SWIR ที่ช่องนั้น, จำนวนวันถ่าย, NIR รอบนอก, NDWI สูงสุด×100] = มัธยฐานของวันที่ไม่มีเมฆ/เงา (ค่าสะท้อน ×10000)
const fs=require('fs'),zlib=require('zlib'),crypto=require('crypto'),S2=require('../lib/s2'),{GRIDS}=require('../lib/tamroypao');
const C='D:/cache/s2water/',D={m67:['2024-03-01','2024-04-10'],m68:['2025-03-01','2025-04-10'],m69:['2026-03-08','2026-04-05']},N=10980;
const med=a=>a.sort((x,y)=>x-y)[a.length>>1];
const get=k=>{try{const b=fs.readFileSync(C+'raw/'+crypto.createHash('md5').update(k).digest('hex'));if(!b.length)return null;const d=zlib.inflateSync(b);return new Uint16Array(d.buffer.slice(d.byteOffset,d.byteOffset+d.length))}catch(e){if(e.code!=='ENOENT')throw e;return null}};
/* NIR มัธยฐานของวงรอบ 50–80 ม. นอกขอบ */
function ring(I,v){let x0=1e9,x1=0,y0=1e9,y1=0;for(const i of v){const x=i&1023,y=i>>10;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}const o=[];for(let y=y0-8;y<=y1+8;y+=2)for(let x=x0-8;x<=x1+8;x+=2){if(x>x0-5&&x<x1+5&&y>y0-5&&y<y1+5||x<0||y<0||x>1023||y>1023)continue;if(I[y*1024+x])o.push(I[y*1024+x])}return o.length?med(o):1000}
async function grid(g){const PX=JSON.parse(fs.readFileSync(C+'st/'+g+'-px.json')),by=new Map(),R={};
 for(const k in PX){R[k]={};const t=new Map();for(const p of PX[k]){const x=p%N,y=p/N|0,q=(x>>10)+'_'+(y>>10);(t.get(q)||t.set(q,[]).get(q)).push((y&1023)*1024+(x&1023))}const[q,v]=[...t].sort((a,b)=>b[1].length-a[1].length)[0];(by.get(q)||by.set(q,[]).get(q)).push([k,v])}
 for(const p in D){const S=(await S2.search(g,...D[p])).filter(s=>s.cc<80),V={};for(const s of S)for(const[q,L]of by){const scl=get(s.scl+q);if(!scl)continue;const I=get(s.red.split('B04').join('B08')+q),W=get(s.sw+q),G=get(s.red.split('B04').join('B03')+q);if(!I||!W||!G)continue;
  for(const[k,v]of L){let bad=0,mn=1e9,w=0,nd=-1;const rb=[];for(const i of v){const j=(i>>11)*512+((i&1023)>>1),c=scl[j];if(!c||c===3||c>7||!I[i]){bad++;continue}const a=Math.max(1,G[i]-1000),b=Math.max(1,I[i]-1000);nd=Math.max(nd,(a-b)/(a+b));if(I[i]<mn){mn=I[i];w=W[j]}}if(bad>v.length*.1)continue;((V[k]=V[k]||[])).push([mn-1000,w-1000,ring(I,v)-1000,Math.round(nd*100)])}}
  for(const k in V)R[k][p]=[med(V[k].map(a=>a[0])),med(V[k].map(a=>a[1])),V[k].length,med(V[k].map(a=>a[2])),med(V[k].map(a=>a[3]))]}
 return R}
(async()=>{const a=process.argv[2];if(a){fs.writeFileSync(C+'st/'+a+'-dark.json',JSON.stringify(await grid(a)));return console.log(a)}})();
