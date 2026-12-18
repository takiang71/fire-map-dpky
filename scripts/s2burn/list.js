// ขั้น 1: รายการภาพ Sentinel-2 (Earth Search STAC) ปีงบ 2561–2569 ทุกกริด → scall.json ในโฟลเดอร์ที่ยืนอยู่
const S=require('../lib/s2.js');const fs=require('fs');
const G=['47PQR','47PQS','47PRR','47PRS','48PTA','48PTB','48PUA'];
async function q(col,g,a,b){const o=[];let body={collections:[col],query:{'grid:code':{eq:'MGRS-'+g}},datetime:a+'T00:00:00Z/'+b+'T23:59:59Z',limit:100};while(body){const r=await fetch(S.STAC,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error(col+r.status);const j=await r.json();for(const f of j.features){const A=f.assets,P=f.properties;if(!/^https/.test((A.scl||{}).href))continue;o.push({id:f.id,g:'x'+P['grid:code'],d:Math.floor(Date.parse(P.datetime)/864e5),t:P.datetime.slice(0,16),cc:P['eo:cloud_cover'],v0:col==='sentinel-2-l2a',bl:+P['s2:processing_baseline'],boa:P['earthsearch:boa_offset_applied'],epsg:P['proj:epsg']||P['proj:code'],a:{scl:A.scl.href,nir:A.nir08.href,sw:A.swir22.href,bl:A.blue.href,red:A.red.href,re:(A.rededge1||{}).href}})}const n=(j.links||[]).find(l=>l.rel==='next');body=n&&n.body||null}return o}
(async()=>{const {dayPick}=require('../lib/ba.js');const out={};
for(const [y,a,b] of [2561,2562,2563,2564,2565,2566,2567,2568,2569].map(y=>[y,(y-544)+'-09-25',(y-543)+'-07-15'])){out[y]={};await Promise.all(G.map(async g=>{const l=[...await q('sentinel-2-c1-l2a',g,a,b),...await q('sentinel-2-l2a',g,a,b)];const L=dayPick(l).sort((p,q)=>p.d-q.d);out[y][g]=L;const m={};L.forEach(s=>{const k=s.t.slice(0,7);m[k]=(m[k]||0)+(s.cc<70?1:0)});console.log(y,g,l.length,'→',L.length,'v0',L.filter(s=>s.v0).length,'bl',[...new Set(L.map(s=>s.bl))].join(),'cc<70/เดือน',JSON.stringify(m))}))}
fs.writeFileSync('scall.json',JSON.stringify(out));

})()
