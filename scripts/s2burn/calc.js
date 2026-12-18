// ขั้น 2: node calc.js <ปีงบ> <กริด> — คู่ภาพก่อน/หลังต่อพิกเซล → E5_ (ไฟ) A5_ (นอกป่า) Q5_ ในโฟลเดอร์ที่ยืนอยู่ (ปีละ ~12 นาทีต่อ 6 กริด)
const R=require('path').resolve(__dirname,'../..')+'/',fs=require('fs');
const S=require(R+'scripts/lib/s2.js'),{utmToLL}=require(R+'scripts/lib/tiff'),{GEO}=require(R+'scripts/lib/area'),T=require(R+'scripts/lib/tamroypao'),{loadModel}=require(R+'scripts/lib/fmodel'),{addOff}=require(R+'scripts/lib/ba');
const [,,Y,G,LIM]=process.argv,W=S.W,TB=512,NB=S.NB,t0=Date.now();
const M=loadModel({GEO});M.setFT(JSON.parse(fs.readFileSync(R+'data/ftype/ftype.json','utf8')));
(async()=>{
 let L=JSON.parse(fs.readFileSync('scall.json'))[Y][G].filter(s=>s.cc<95);if(LIM)L=L.slice(20,20+ +LIM);
 const I=await S.gridInfo({nir:L[0].a.nir,epsg:+String(L[0].epsg).replace(/\D/g,'')}),zone=+G.slice(0,2),gs=T.GRIDS.map(g=>[g,T.gridCenter(g)]);
 const lab=T.rasterize(I,zone),idx=[],fo=[],need=new Uint8Array(NB*NB);let own=0,ow=new Map();
 for(let y=0;y<W;y++)for(let x=0;x<W;x++){const i=y*W+x;if(!lab.ar[i])continue;const k=(y>>2)*2000+(x>>2);let o=ow.get(k);
  if(o===undefined){const q=utmToLL(I.x0+((x&~3)+2)*20,I.y0-((y&~3)+2)*20,zone);o=T.owner(q[0],q[1],gs)===G;ow.set(k,o)}if(!o)continue;own++;
  const q=utmToLL(I.x0+x*20+10,I.y0-y*20-10,zone);idx.push(i);fo.push(M.ftAt(q[0],q[1])?1:0);need[(y>>9)*NB+(x>>9)]=1}
 ow=null;const N=idx.length,IX=Int32Array.from(idx),FO=Uint8Array.from(fo),tl=[];for(let k=0;k<NB*NB;k++)if(need[k])tl.push(k);
 console.log(G,'ภาพ',L.length,'ป่า',N*.25|0,'ไร่ / ในเขต',own*.25|0,'แผ่น',tl.length,((Date.now()-t0)/1e3|0)+'s');
 if(!N)return 0;
 const byT={};for(let k=0;k<N;k++){const i=IX[k],x=i%W,y=(i-x)/W,q=(y>>9)*NB+(x>>9);(byT[q]=byT[q]||[]).push(k)}for(const q in byT)byT[q]=Int32Array.from(byT[q]);
 idx.length=0;fo.length=0;
 /* จุดความร้อนต่อช่อง 500 ม. (รัศมี 3 กม.) */
 const EN=JSON.parse(fs.readFileSync(R+'data/hotspots_api.json','utf8')).enc,{llToUTM}=require(R+'scripts/lib/tiff'),HC=new Map(),y0=Date.UTC(+Y-544,8,1)/864e5,y1=Date.UTC(+Y-543,8,1)/864e5;
 for(const r of EN.r){if(r[0]<y0||r[0]>y1)continue;const u=llToUTM(r[3]/1e5,r[2]/1e5,zone),hx=(u[0]-I.x0)/20,hy=(I.y0-u[1])/20;if(hx<-200||hy<-200||hx>W+200||hy>W+200)continue;for(let a=Math.floor((hy-150)/25);a<=(hy+150)/25;a++)for(let b=Math.floor((hx-150)/25);b<=(hx+150)/25;b++){const k=a*1000+b;let l=HC.get(k);if(!l)HC.set(k,l=[]);l.push([r[0],hx,hy])}}
 const flag=(x,y,a,b)=>{const l=HC.get((y/25|0)*1000+(x/25|0));let f=0;if(l)for(const h of l){if((h[1]-x)**2+(h[2]-y)**2>22500)continue;if(h[0]>=a-1&&h[0]<=b+1)f|=1;if(h[0]-40>=a-1&&h[0]-40<=b+1)f|=2;if(h[0]+40>=a-1&&h[0]+40<=b+1)f|=4}return f};
 let EV=new Int16Array(10*200000),ne=0,AV=new Int16Array(16*200000),na=0;const qe=new Int32Array(N).fill(-1),qN=new Int16Array(N),qD=new Int16Array(N).fill(-1),qa=new Int16Array(N),qb=new Int16Array(N);const pe=new Int32Array(N).fill(-1);
 const pN=new Int16Array(N),pD=new Int16Array(N).fill(-1),nO=new Uint8Array(N),cov=new Uint16Array(N);
 const DS=Date.UTC(+Y-544,11,1)/864e5,DE=Date.UTC(+Y-543,3,30)/864e5,BASE=Date.UTC(+Y-544,0,1)/864e5;
 const pool=async(a,n,f)=>{let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<a.length)await f(a[i++])}))};
 async function load(s){const m=new Map();await pool(tl,12,async k=>{const bx=k%NB,by=(k-bx)/NB,scl=await S.tile(s.a.scl,bx,by);if(!scl)return;let ok=0;for(const p of byT[k]){const i=IX[p],x=i%W,y=(i-x)/W;const c=scl[(y&511)*TB+(x&511)];if(c===2||c===4||c===5||c===7)ok++}
   const o={scl};m.set(k,o);if(ok<50)return;const r=await Promise.all(['nir','sw','bl','red'].map(b=>S.tile(s.a[b],bx,by)));if(r.every(Boolean))[o.n,o.s,o.b,o.r]=r});return m}
 const bad=new Uint8Array(W*W);let err=[],used=0,nx=[];const next=j=>j<L.length?load(L[j]).catch(e=>({e})):null;nx[0]=next(0);nx[1]=next(1);
 for(let j=0;j<L.length;j++){const s=L[j],m=await nx[j];nx[j]=null;nx[j+2]=next(j+2);if(m.e){err.push(s.id+' '+m.e.message);continue}
  // เมฆ/เงา ขยาย 200 ม. (กล่อง 10 พิกเซล สองทิศ)
  bad.fill(0);const D=10;for(const [k,o] of m){const bx=k%NB*512,by=(k/NB|0)*512;for(let y=0;y<512;y++){let a=-1;for(let x=0;x<512;x++){const c=o.scl[y*512+x],b=c===3||c===8||c===9||c===10;if(b&&a<0)a=x;if(a>=0&&(!b||x===511)){const Y1=by+y;if(Y1<W){const X0=Math.max(0,bx+a-D),X1=Math.min(W,bx+x+D);bad.fill(1,Y1*W+X0,Y1*W+X1)}a=-1}}}}
  for(let x=0;x<W;x++)if(1){} 
  // แนวตั้ง: ระยะถึงแถวเสียล่าสุด
  const up=new Int16Array(W).fill(-99),o2=new Uint8Array(W*W);for(let y=0;y<W;y++){const r=y*W;for(let x=0;x<W;x++){if(bad[r+x])up[x]=y;if(y-up[x]<=D)o2[r+x]=1}}up.fill(30000);for(let y=W-1;y>=0;y--){const r=y*W;for(let x=0;x<W;x++){if(bad[r+x])up[x]=y;if(up[x]-y<=D)o2[r+x]=1}}
  let red=null,off;if(s.v0){off=1000;if(!s.boa&&s.bl>=4){let t=null;for(const [,o] of m)if(o.r&&o.r.filter(v=>v).length>5e4){t=o.r;break}off=t?addOff(s,t):1000}}else off=0;const sub=1000-off,d=s.d-BASE;let n=0;
  for(const [k,o] of m){if(!o.n)continue;for(const p of byT[k]){const i=IX[p];if(o2[i])continue;const x=i%W,y=(i-x)/W,t=(y&511)*TB+(x&511),c=o.scl[t];if(c!==2&&c!==4&&c!==5&&c!==7)continue;if(!o.n[t]||!o.s[t]||!o.b[t]||o.b[t]-sub>1500)continue;const a=o.n[t]-sub,b=o.s[t]-sub;if(a+b<=0)continue;const v=Math.max(-10000,Math.min(10000,Math.round((a-b)/(a+b)*1e4)));n++;
    if(nO[p]<255)nO[p]++;if(pD[p]>=0&&d-pD[p]<=30){const A=Math.max(pD[p]+BASE,DS),B=Math.min(s.d,DE);if(B>A)cov[p]+=B-A}
    if(!FO[p]){if(qe[p]>=0){const e=qe[p]*16;if(s.d-AV[e+3]<=30){AV[e+10]=a;AV[e+11]=b}qe[p]=-1}
     if(qD[p]>=0&&d>qD[p]&&d-qD[p]<=30&&a<2100&&v<500&&(qN[p]-v>=400)){if((na+1)*16>AV.length){const q=new Int16Array(AV.length*2);q.set(AV);AV=q}
      AV.set([x,y,qD[p]+BASE,s.d,qa[p],qb[p],a,b,o.r[t]-sub,o.b[t]-sub,-1,-1,lab.ar[i],0,0,0],na*16);qe[p]=na++}
     qN[p]=v;qD[p]=d;qa[p]=a;qb[p]=b}
    if(o.b[t]-sub>1200)continue;
    if(pe[p]>=0){const e=pe[p]*10;if(s.d-EV[e+3]<=30)EV[e+6]=v;pe[p]=-1}
    if(pD[p]>=0&&d>pD[p]&&d-pD[p]<=30&&pN[p]-v>=1500&&v<3000){const st=FO[p]&&pN[p]-v>2000&&v<1000,f=flag(x,y,pD[p]+BASE,s.d);if(f||st){if((ne+1)*10>EV.length){const q=new Int16Array(EV.length*2);q.set(EV);EV=q}
     EV.set([x,y,pD[p]+BASE,s.d,pN[p],v,-32768,f|(FO[p]?8:0)|(st?16:0),lab.ar[i],lab.st[i]],ne*10);pe[p]=ne++}}
    pN[p]=v;pD[p]=d}}
  used+=n>0;const bc=ne;console.log(G,j+1+'/'+L.length,s.t.slice(0,10),s.v0?'v0+'+off:'c1','ใส',(n/N*100|0)+'%','ไหม้สะสม',bc*.25,((Date.now()-t0)/1e3|0)+'s')}
 let cs=0,no=0;for(let p=0;p<N;p++){cs+=cov[p];no+=nO[p]}const C={};for(let p=0;p<N;p++){const a=lab.ar[IX[p]];(C[a]=C[a]||[0,0]);C[a][0]++;C[a][1]+=cov[p]/(DE-DS)}
 if(!LIM)fs.writeFileSync(`A5_${Y}_${G}.bin`,Buffer.from(AV.buffer,0,na*32));if(!LIM)fs.writeFileSync(`E5_${Y}_${G}.bin`,Buffer.from(EV.buffer,0,ne*20));if(!LIM)fs.writeFileSync(`Q5_${Y}_${G}.json`,JSON.stringify({G,zone,x0:I.x0,y0:I.y0,N,own,cov:cs/N/(DE-DS),nobs:no/N,C,err,ne}));
 console.log('เสร็จ',G,'ครอบคลุมวัน',(cs/N/(DE-DS)*100).toFixed(0)+'%','ภาพใสต่อพิกเซล',(no/N).toFixed(1),'ไร่ดิบ',ne*.25,'ผิดพลาด',err,((Date.now()-t0)/1e3|0)+'s')
})()
