// ขอบแหล่งน้ำจาก 3 ช่วงแรก (d68 m69 d69) · m67 m68 นับน้ำในขอบเดิม (ไม่หาแหล่งใหม่)
// รวมเป็นแหล่งน้ำรายแห่ง: node obj.js <กริด> → st/<กริด>-obj.json
const fs=require('fs'),zlib=require('zlib'),path=require('path'),RT=__dirname+'/../../',R0=RT+'scripts/lib/';
const{utmToLL,llToUTM}=require(R0+'tiff'),{GRIDS,rasterize,owner,gridCenter,ARN,STN}=require(R0+'tamroypao'),{readPNG}=require(R0+'png'),{lon2t,lat2t}=require(R0+'rcanvas');
const g=process.argv[2],D='D:/cache/s2water/st/',N=10980,H=5490,PS=['d68','m69','d69','m67','m68'];
const J=JSON.parse(fs.readFileSync(D+g+'-d69.json')),z=J.z,S=PS.map(p=>zlib.gunzipSync(fs.readFileSync(D+g+'-'+p+'.gz')));
const M=rasterize({w:H,h:H,epsg:32600+z,px:[20,20],x0:J.x0,y0:J.y0},z),gg=GRIDS.map(x=>[x,gridCenter(x)]);
/* แนวเขต + ระยะเผื่อ 2 กม. (ช่อง 200 ม.) */
const B=10,bw=H/B,m=new Uint8Array(bw*bw),mb=new Uint8Array(bw*bw);for(let q=0;q<H*H;q++)if(M.ar[q]||M.st[q])m[(q/H/B|0)*bw+(q%H/B|0)]=1;
for(let y=0;y<bw;y++)for(let x=0;x<bw;x++)if(m[y*bw+x])for(let d=-10;d<=10;d++)for(let e=-10;e<=10;e++)if(d*d+e*e<=100){const Y=y+d,X=x+e;if(Y>=0&&X>=0&&Y<bw&&X<bw)mb[Y*bw+X]=1}
/* OSM → ราสเตอร์ 10 ม. (หมายเลขรูป) */
const OS=JSON.parse(fs.readFileSync('D:/cache/s2water/osm.json')).elements,oid=new Uint16Array(N*N),OL=[null];
for(const e of OS){if(e.type==='way'?!e.geometry:!e.members)continue;const ws=e.type==='way'?[e.geometry]:e.members.filter(v=>v.geometry).map(v=>v.geometry);const segs=[];let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const w of ws){const p=w.map(q=>{const u=llToUTM(q.lon,q.lat,z);return[(u[0]-J.x0)/10,(J.y0-u[1])/10]});for(const q of p){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}for(let i=1;i<p.length;i++)segs.push([p[i-1],p[i]])}
 if(x1<0||y1<0||x0>=N||y0>=N)continue;const id=OL.length;let n=0,sx=0,sy=0;for(let y=Math.max(0,Math.floor(y0));y<=Math.min(N-1,Math.ceil(y1));y++){const c=[];for(const[a,b]of segs)if((a[1]>y+.5)!==(b[1]>y+.5))c.push(a[0]+(y+.5-a[1])*(b[0]-a[0])/(b[1]-a[1]));c.sort((a,b)=>a-b);for(let i=0;i+1<c.length;i+=2)for(let x=Math.max(0,Math.ceil(c[i]-.5));x<Math.min(N,c[i+1]-.5);x++){oid[y*N+x]=id;n++;sx+=x;sy+=y}}
 if(n)OL.push({n,x:sx/n,y:sy/n,k:e.tags.water||e.tags.landuse||'',nm:e.tags['name:th']||e.tags.name||'',c:0,cw:[0,0,0],cu:[0,0,0]})}
const dem={};const el=(lo,la)=>{const X=lon2t(lo,12),Y=lat2t(la,12),k=Math.floor(X)+'/'+Math.floor(Y);if(!(k in dem)){const f=RT+'data/dem15/12/'+k+'.png';dem[k]=fs.existsSync(f)?readPNG(fs.readFileSync(f)):null}const T=dem[k];if(!T)return null;const i=(Math.floor(Y%1*256)*T.w+Math.floor(X%1*256))*4;return T.rgba[i]*256+T.rgba[i+1]+T.rgba[i+2]/256-32768};
const ll=(x,y)=>utmToLL(J.x0+x*10+5,J.y0-y*10-5,z);
const isW=i=>{let a=0,b=0;for(const s of S.slice(0,3)){if(s[i]===2)a++;else if(s[i]===3)b++}return a>0||b>1};
const seen=new Uint8Array(N*N),O=[],PX={},rsv=JSON.parse(fs.readFileSync(RT+'data/rsv/index.json')).r;
for(let i=0;i<N*N;i++){if(seen[i]||!(S[0][i]>1||S[1][i]>1||S[2][i]>1)||!isW(i))continue;const P=[i];seen[i]=1;for(let h=0;h<P.length;h++){const p=P[h],x=p%N,y=p/N|0;for(let d=-1;d<2;d++)for(let e=-1;e<2;e++){const X=x+e,Y=y+d;if(X<0||Y<0||X>=N||Y>=N)continue;const q=Y*N+X;if(!seen[q]&&isW(q)){seen[q]=1;P.push(q)}}}
 const n=P.length;if(n<4)continue;let sx=0,sy=0,near=0,A={},Z={},w=[0,0,0,0,0],l=[0,0,0,0,0],u=[0,0,0,0,0],os={},x0=N,x1=0,y0=N,y1=0;
 for(const p of P){const x=p%N,y=p/N|0;sx+=x;sy+=y;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);const q=(y>>1)*H+(x>>1);if(mb[(y/20|0)*bw+(x/20|0)])near++;if(M.ar[q])A[M.ar[q]]=(A[M.ar[q]]||0)+1;if(M.st[q])Z[M.st[q]]=(Z[M.st[q]]||0)+1;for(let k=0;k<5;k++){const s=S[k][p];s>1?w[k]++:s===1?l[k]++:u[k]++}if(oid[p])os[oid[p]]=(os[oid[p]]||0)+1}
 if(!near)continue;const cx=sx/n,cy=sy/n,c=ll(cx,cy);if(owner(c[0],c[1],gg)!==g)continue;
 const es=[];for(let k=0;k<n;k+=Math.max(1,n/60|0)){const v=el(...ll(P[k]%N,P[k]/N|0));if(v!=null)es.push(v)}es.sort((a,b)=>a-b);const rg=es.length>3?es[Math.floor(es.length*.9)]-es[Math.floor(es.length*.1)]:null;
 const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1])[0],a=top(A),s=top(Z),o=top(os);let rs='';for(const r of rsv){const t=llToUTM(r.lo,r.la,z),X=(t[0]-J.x0)/10,Y=(J.y0-t[1])/10;if(X>x0-40&&X<x1+40&&Y>y0-40&&Y<y1+40&&n>160&&P.some(p=>Math.hypot(p%N-X,(p/N|0)-Y)<40))rs=r.id}
 if(a&&a[1]/n>=.5)PX[+c[0].toFixed(5)+','+(+c[1].toFixed(5))]=n>400?P.filter((_,i)=>i%Math.ceil(n/400)===0):P;
 O.push({lo:+c[0].toFixed(5),la:+c[1].toFixed(5),n,w,l,u,ar:a?ARN[a[0]]:'',ina:a?+(a[1]/n).toFixed(2):0,st:s?STN[s[0]]:'',rg:rg==null?null:+rg.toFixed(1),dg:Math.round(Math.hypot(x1-x0+1,y1-y0+1)*10),os:o?OL[o[0]].k||'น้ำ':'',on:o?OL[o[0]].nm:'',rs})}
/* OSM ที่อยู่ในพื้นที่ → ตรวจพบไหม */
for(let i=0;i<N*N;i++){const d=oid[i];if(!d)continue;const o=OL[d];o.c++;for(let k=0;k<3;k++){if(S[k][i]>1)o.cw[k]++;else if(!S[k][i])o.cu[k]++}}
const OO=OL.slice(1).filter(o=>{const x=Math.round(o.x),y=Math.round(o.y);if(!mb[(y/20|0)*bw+(x/20|0)]||o.n<4)return false;const c=ll(o.x,o.y);o.lo=+c[0].toFixed(5);o.la=+c[1].toFixed(5);const q=(y>>1)*H+(x>>1);o.in=M.ar[q]?1:0;return owner(c[0],c[1],gg)===g});
fs.writeFileSync(D+g+'-obj.json',JSON.stringify({O,OO}));fs.writeFileSync(D+g+'-px.json',JSON.stringify(PX));console.log(g,'แหล่งน้ำ',O.length,'ในพื้นที่อนุรักษ์',O.filter(o=>o.ina>.5).length,'OSM',OO.length)
