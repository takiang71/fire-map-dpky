// ผิวน้ำ 10 ม. ต่อกริด/ช่วง: node grid.js <กริด> <ช่วง> → st/<กริด>-<ช่วง>.gz (สถานะ 0 ไม่แน่ใจ 1 พื้นดิน 2 น้ำ 3 น้ำเห็นครั้งเดียว) + .json
const fs=require('fs'),zlib=require('zlib'),path=require('path'),R0=__dirname+'/../lib/';
const S2=require(R0+'s2'),{utmToLL}=require(R0+'tiff'),{GRIDS,rasterize,owner,gridCenter}=require(R0+'tamroypao');
const P={m67:['2024-03-01','2024-04-10',10],m68:['2025-03-01','2025-04-10',10],d68:['2025-11-20','2025-12-25',5],m69:['2026-03-08','2026-04-05',+(process.argv[4]||5)],d69:['2026-11-15','2026-12-20',8]};
const [,,g,p]=process.argv,OUT='D:/cache/s2water/st/',RAW='D:/cache/s2water/raw/',N=10980,H=5490,TB=512,NB=11,T0=Date.now();
const crypto=require('crypto');
async function cached(u,f){const k=RAW+crypto.createHash('md5').update(u).digest('hex');try{const b=fs.readFileSync(k);if(!b.length)return null;const d=zlib.inflateSync(b);return new Uint16Array(d.buffer.slice(d.byteOffset,d.byteOffset+d.length))}catch(e){if(e.code!=='ENOENT')throw e}
 const v=await f();fs.writeFileSync(k+'.t'+process.pid,v?zlib.deflateSync(Buffer.from(v.buffer,v.byteOffset,v.byteLength),{level:1}):Buffer.alloc(0));fs.renameSync(k+'.t'+process.pid,k);return v}
(async()=>{const[a,b,mx]=P[p];let S=(await S2.search(g,a,b)).filter(s=>s.cc<80).sort((x,y)=>x.cc-y.cc).slice(0,mx);if(!S.length)throw Error('ไม่มีภาพ');
const info=await S2.gridInfo(S[0]),z=info.epsg-32600,gg=GRIDS.map(x=>[x,gridCenter(x)]),M=rasterize(info,z);
/* แผ่นที่ต้องใช้: มีพิกเซลในแนวเขต+2 กม. ที่กริดนี้เป็นเจ้าของ (เผื่อขอบ 4 กม.) */
const need=new Uint8Array(NB*NB),B=10,bw=H/B,m=new Uint8Array(bw*bw);for(let y=0;y<H;y++)for(let x=0;x<H;x++){const q=y*H+x;if(M.ar[q]||M.st[q])m[(y/B|0)*bw+(x/B|0)]=1}
const mb=new Uint8Array(bw*bw);for(let y=0;y<bw;y++)for(let x=0;x<bw;x++)if(m[y*bw+x])for(let d=-10;d<=10;d++)for(let e=-10;e<=10;e++)if(d*d+e*e<=100){const Y=y+d,X=x+e;if(Y>=0&&X>=0&&Y<bw&&X<bw)mb[Y*bw+X]=1}
const ow=(x,y)=>{const[lo,la]=utmToLL(info.x0+x,info.y0-y,z);return owner(lo,la,gg)===g};
for(let y=0;y<bw;y+=2)for(let x=0;x<bw;x+=2)if(mb[y*bw+x]){const k=(y*B/TB|0)*NB+(x*B/TB|0);if(need[k])continue;const X=x*200+100,Y=y*200+100;if([[0,0],[4e3,0],[-4e3,0],[0,4e3],[0,-4e3]].some(([d,e])=>ow(X+d,Y+e)))need[k]=1}
const W=new Uint8Array(N*N),L=new Uint8Array(N*N),jobs=[];let sk=0,use=0;for(const s of S)for(let k=0;k<NB*NB;k++)if(need[k])jobs.push([s,k]);
if(!jobs.length){console.log(g,p,'ไม่มีแผ่นที่ต้องใช้');return}
const ten=async(s,n,bx,by)=>{const u=s.red.split('B04').join(n);return cached(u+bx+'_'+by,()=>S2.tileW(u,N,bx,by))};
let nx=0;const work=async()=>{while(nx<jobs.length){const[s,k]=jobs[nx++],bx=k%NB,by=k/NB|0;const scl=await cached(s.scl+bx+'_'+by,()=>S2.tile(s.scl,bx,by));if(!scl)continue;let c=0;for(const v of scl)if(v&&v<8||v===11)c++;if(c<scl.length*.03){sk++;continue}
 const[sw,G,I]=await Promise.all([cached(s.sw+bx+'_'+by,()=>S2.tile(s.sw,bx,by)),ten(s,'B03',bx,by),ten(s,'B08',bx,by)]);if(!sw||!G||!I)continue;if(G.length!==1048576)throw Error('แผ่น 10 ม. '+G.length);use++;
 /* เมฆ/เงาตาม SCL ขยาย 60 ม. */const bad=new Uint8Array(TB*TB);for(let i=0;i<scl.length;i++){const v=scl[i];if(v===3||v>=8&&v<=10){const x=i%TB,y=i/TB|0;for(let d=-3;d<=3;d++)for(let e=-3;e<=3;e++){const Y=y+d,X=x+e;if(Y>=0&&X>=0&&Y<TB&&X<TB)bad[Y*TB+X]=1}}}
 for(let y=0;y<1024;y++){const Y=by*1024+y;if(Y>=N)break;for(let x=0;x<1024;x++){const X=bx*1024+x;if(X>=N)break;const i=y*1024+x;if(!G[i]||!I[i])continue;const j=(y>>1)*TB+(x>>1),v=G[i]-1000,n=I[i]-1000,w=sw[j]-1000,g1=Math.max(1,v),n1=Math.max(1,n),w1=Math.max(1,w),q=Y*N+X;
  const mn=(g1-w1)/(g1+w1),turb=g1>n1&&mn>.25&&w<900&&v>400,dark=n<650&&w<600&&n+w<1100;
  if(bad[j]){if(turb&&mn>.5&&w<500)W[q]++;continue}
  if(turb||dark)W[q]++;else if(v<700&&n>1200||w>1800&&n>1800&&v<1600&&w>1.6*v||w>1000&&w>n&&v<700)L[q]++}}}};
await Promise.all(Array.from({length:8},work));
const st=new Uint8Array(N*N);let c=[0,0,0,0];for(let i=0;i<st.length;i++){const w=W[i],l=L[i];st[i]=w>=2&&w>=l?2:w===1&&!l?3:l>w?1:0}
let tot=0;for(let k=0;k<NB*NB;k++)if(need[k])for(let y=0;y<1024;y+=4)for(let x=0;x<1024;x+=4){const Y=(k/NB|0)*1024+y,X=k%NB*1024+x;if(Y<N&&X<N){c[st[Y*N+X]]++;tot++}}
fs.writeFileSync(OUT+g+'-'+p+'.gz',zlib.gzipSync(st,{level:1}));fs.writeFileSync(OUT+g+'-'+p+'.json',JSON.stringify({g,p,z,x0:info.x0,y0:info.y0,need:[...need],dt:S.map(s=>s.dt+':'+Math.round(s.cc))}));
console.log(g,p,'ภาพ',S.map(s=>s.dt.slice(4)+'('+Math.round(s.cc)+')').join(' '),'แผ่น',need.reduce((a,b)=>a+b,0),'ใช้',use,'ข้าม',sk,'| ไม่แน่ใจ/ดิน/น้ำ/น้ำครั้งเดียว %',c.map(v=>(100*v/tot).toFixed(2)).join('/'),((Date.now()-T0)/1e3|0)+' วิ')})().catch(e=>{console.error(g,p,'ล้ม',e);process.exit(1)})
