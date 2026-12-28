// อ่านภาพ Sentinel-2 (COG บน S3 ผ่าน Earth Search) เฉพาะหน้าต่างที่ใช้ + เขียน BMP/JPEG — แยกจาก build_ba.js 28 ธ.ค. 69 ใช้ร่วมกับ ba_more.js
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), { execFileSync } = require('child_process'), { llToUTM } = require('./tiff'), { dayPick } = require('./ba');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d };
const CA = arg('--cache', path.join(process.env.FM_CACHE || os.tmpdir(), 'ba-cache'));
const iso = d => new Date(d * 864e5).toISOString().slice(0, 10), key = s => path.join(CA, crypto.createHash('md5').update(s).digest('hex')), sleep = t => new Promise(r => setTimeout(r, t));
/* S3 us-west-2 บางช่วงเหลือ ~20 KB/วินาทีต่อการเชื่อมต่อ (17 ธ.ค. 69) → แบ่งชิ้นละ 32 KB ดึงพร้อมกันไม่เกิน 100 ชิ้น (วัด 28 ธ.ค. 69: 40 = 2.6 · 120 = 4.2 · 240 = 0.9 MB/วิ) */
const PART=32768;let slot=100;const wait=[];
const take=()=>slot>0?(slot--,Promise.resolve()):new Promise(r=>wait.push(r)),give=()=>{const w=wait.shift();if(w)w();else slot++};
async function part(u,a,n){for(let t=0;;t++){await take();try{const r=await fetch(u,{headers:{range:`bytes=${a}-${a+n-1}`},signal:AbortSignal.timeout(20000)});if(r.status!==206)throw Error("HTTP "+r.status);return Buffer.from(await r.arrayBuffer())}catch(e){if(t>=7)throw e}finally{give()}await sleep(1500*(t+1))}}
async function get(u,a,n){const f=key(u+a+"|"+n);try{return fs.readFileSync(f)}catch(e){}const q=[];for(let o=0;o<n;o+=PART)q.push(part(u,a+o,Math.min(PART,n-o)));const b=Buffer.concat(await Promise.all(q));fs.writeFileSync(f,b);return b}
const HD=new Map();
const head=u=>{if(!HD.has(u))HD.set(u,(async()=>{const b=await get(u,0,65536);if(b.readUInt16LE(2)!==42)throw Error("tiff");const o=b.readUInt32LE(4),n=b.readUInt16LE(o),T={},Z={1:1,2:1,3:2,4:4,12:8};for(let i=0;i<n;i++){const e=o+2+i*12,t=b.readUInt16LE(e),y=b.readUInt16LE(e+2),c=b.readUInt32LE(e+4),z=Z[y]*c,p=z<=4?e+8:b.readUInt32LE(e+8);if(![3,4,12].includes(y))continue;if(p+z>b.length)throw Error("hdr");T[t]=Array.from({length:c},(_,k)=>y===3?b.readUInt16LE(p+2*k):y===4?b.readUInt32LE(p+4*k):b.readDoubleLE(p+8*k))}
return{w:T[256][0],h:T[257][0],by:T[258][0]/8,comp:T[259][0],pred:(T[317]||[1])[0],tw:T[322][0],th:T[323][0],off:T[324],cnt:T[325],x0:T[33922][3],y0:T[33922][4],px:T[33550][0]}})());return HD.get(u)};
async function win(u,X,Y,m){const t=await head(u),n=Math.round(m/t.px),cx=Math.round((X-t.x0)/t.px),cy=Math.round((t.y0-Y)/t.px),o=new Uint16Array(n*n),na=Math.ceil(t.w/t.tw);if(t.comp!==8)throw Error("comp "+t.comp);const jobs=[];
for(let ty=Math.floor(cy/t.th);ty<=Math.floor((cy+n-1)/t.th);ty++)for(let tx=Math.floor(cx/t.tw);tx<=Math.floor((cx+n-1)/t.tw);tx++){if(tx<0||ty<0||tx>=na||ty*t.th>=t.h)continue;const k=ty*na+tx;if(!t.cnt[k])continue;jobs.push((async()=>{const d=zlib.inflateSync(await get(u,t.off[k],t.cnt[k])),v=t.by===2?new Uint16Array(d.buffer.slice(d.byteOffset,d.byteOffset+t.tw*t.th*2)):Uint8Array.from(d);if(t.pred===2)for(let y=0;y<t.th;y++)for(let x=1;x<t.tw;x++)v[y*t.tw+x]+=v[y*t.tw+x-1];
for(let y=Math.max(cy,ty*t.th);y<Math.min(cy+n,(ty+1)*t.th,t.h);y++)for(let x=Math.max(cx,tx*t.tw);x<Math.min(cx+n,(tx+1)*t.tw,t.w);x++)o[(y-cy)*n+x-cx]=v[(y-ty*t.th)*t.tw+x-tx*t.tw]})())}await Promise.all(jobs);return{v:o,n}}
async function search(c,a,b,col){const body=JSON.stringify({collections:[col],intersects:{type:"Point",coordinates:[c[1],c[0]]},datetime:`${iso(a)}T00:00:00Z/${iso(b)}T23:59:59Z`,limit:100}),f=key(body);let j;try{j=JSON.parse(fs.readFileSync(f))}catch(e){for(let t=0;;t++)try{const r=await fetch("https://earth-search.aws.element84.com/v1/search",{method:"POST",headers:{"content-type":"application/json"},body,signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error("STAC "+r.status);j=await r.json();break}catch(e){if(t>=3)throw e;await sleep(3000)}fs.writeFileSync(f,JSON.stringify(j))}
return j.features.filter(x=>/^https/.test((x.assets.scl||{}).href)).map(x=>({id:x.id,t:x.properties.datetime,d:Math.floor(Date.parse(x.properties.datetime)/864e5),g:x.properties["grid:code"],cc:x.properties["eo:cloud_cover"],a:x.assets,v0:col==="sentinel-2-l2a",bl:+x.properties["s2:processing_baseline"],boa:x.properties["earthsearch:boa_offset_applied"]}))}
// 24-bit BMP (สีดิบ) → แปลงเป็น JPEG ทีหลัง
function bmp(f,n,px){const row=n*3+3&~3,b=Buffer.alloc(54+row*n);b.write("BM");b.writeUInt32LE(b.length,2);b.writeUInt32LE(54,10);b.writeUInt32LE(40,14);b.writeInt32LE(n,18);b.writeInt32LE(-n,22);b.writeUInt16LE(1,26);b.writeUInt16LE(24,28);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const[r,g,bl]=px(y*n+x),o=54+y*row+x*3;b[o]=bl;b[o+1]=g;b[o+2]=r}fs.writeFileSync(f,b)}
const st=(v,hi,gm)=>{const r=(v-1000)/1e4;return Math.round(255*Math.pow(Math.max(0,Math.min(1,r/hi)),gm))};
/* กริดที่กรอบกว้าง M รอบ c อยู่ลึกสุด: X/Y = มุมซ้ายบน UTM ปัดเข้ากริด 20 ม. · m = ระยะจากกรอบถึงขอบไทล์ (ลบ = กรอบล้นไทล์) */
async function place(c, M, q, scl) { const z = +q.slice(5, 7), u = llToUTM(c[1], c[0], z), t = await head(scl); return { q, z, m: Math.min(u[0] - M / 2 - t.x0, t.x0 + t.w * t.px - u[0] - M / 2, t.y0 - u[1] - M / 2, u[1] - M / 2 - (t.y0 - t.h * t.px)), X: Math.round((u[0] - M / 2) / 20) * 20, Y: Math.round((u[1] + M / 2) / 20) * 20 } }
/* ภาพคู่เดิมของเหตุการณ์ (e.a/e.b) ที่กรอบกว้าง M */
async function pairOf(e, M = e.m) {
  const day = t => Math.floor(Date.parse(t + ':00Z') / 864e5), S = [];
  for (const col of ['sentinel-2-c1-l2a', 'sentinel-2-l2a']) for (const d of [day(e.a), day(e.b)]) S.push(...await search(e.c, d, d, col));
  const L = dayPick(S), at = (s, t) => s.t.slice(0, 16) === t; let best;
  for (const q of new Set(L.map(s => s.g))) { const a = L.find(s => s.g === q && at(s, e.a)), b = L.find(s => s.g === q && at(s, e.b)); if (!a || !b) continue; const p = await place(e.c, M, q, a.a.scl.href); if (!best || p.m > best.m) best = { ...p, a, b } }
  return best }
/* BMP ทุกไฟล์ใน TMP → JPEG ใน OUT */
function jpegs(TMP, OUT, q = 85) {
  const PS = `Add-Type -AssemblyName System.Drawing;$c=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|?{$_.MimeType -eq 'image/jpeg'};$p=New-Object Drawing.Imaging.EncoderParameters 1;$p.Param[0]=New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality,[long]${q});foreach($f in Get-ChildItem $env:BA_IN -Filter *.bmp){$b=[Drawing.Image]::FromFile($f.FullName);$b.Save((Join-Path $env:BA_OUT ($f.BaseName+'.jpg')),$c,$p);$b.Dispose()}`;
  if (process.platform === 'win32') execFileSync('powershell', ['-NoProfile', '-Command', PS], { env: { ...process.env, BA_IN: TMP, BA_OUT: OUT }, stdio: 'inherit' });
  else { const im = (() => { try { execFileSync('magick', ['-version'], { stdio: 'ignore' }); return ['magick'] } catch (e) { return ['convert'] } })()[0];
    for (const b of fs.readdirSync(TMP).filter(x => x.endsWith('.bmp'))) execFileSync(im, [path.join(TMP, b), '-quality', String(q), path.join(OUT, b.replace(/\.bmp$/, '.jpg'))], { stdio: 'inherit' }) }
}
module.exports = { CA, iso, get, head, win, search, bmp, st, place, pairOf, jpegs };
