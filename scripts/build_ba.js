// ภาพก่อน/หลังไฟ (BA, ผู้ใช้สั่ง 16 ธ.ค. 69) — รวมจุดความร้อนในพื้นที่อนุรักษ์เป็นเหตุการณ์ แล้วตัดภาพ Sentinel-2 ก่อน/หลัง (รันมือบน Windows)
// ใช้: node scripts/build_ba.js [--fy 2569] [--min 2] [--only 0,5] [--cache <โฟลเดอร์>] | --meta (ไม่ดึงภาพ: ใส่ป้ายผลจาก verdict.json ลง index.json)
//  --auto [--max 40] [--budget 50] = เหตุการณ์ใหม่อัตโนมัติ (workflow ba.yml รายวัน, ผู้ใช้สั่ง 18 ธ.ค. 69) · ทดสอบ: --today YYYY-MM-DD --redo id,id (ทำซ้ำเหตุการณ์ที่มีแล้ว): ปีงบนี้+ปีก่อน · จุดสุดท้ายผ่านมา ≥3 วัน (ไม่มีจุดมาต่อกลุ่มได้แล้ว) และ ≤70 วัน
//    ยังไม่มีภาพหลังที่ใส → รอรอบหน้า · ภาพหลังมีเมฆบางส่วน (ผ่อนเกณฑ์) รับเมื่อผ่านไป ≥20 วันแล้ว (รอภาพใสก่อน) · พ้น 60 วัน/ไม่มีภาพก่อน → skip.json ไม่ลองอีก
//    เหตุการณ์อัตโนมัติไม่มีป้ายผล (หน้าเว็บขึ้น "รอตรวจภาพ") จนกว่าจะดูภาพแล้วกรอก verdict.json + --meta
//  - เหตุการณ์ = จุดทุกดาวเทียม (data/hotspots_api.json + บล็อก wadata ใน index.html) ห่างกัน ≤1 กม. และ ≤3 วัน ต่อกันเป็นกลุ่ม · ไม่รวมนอกพื้นที่อนุรักษ์ · อย่างน้อย --min จุด
//    --grp s1,dy,wa (ค่าเริ่มต้นทั้งหมด): s1 = พื้นที่อนุรักษ์ สบอ.1 · dy = ขสป.ดงใหญ่ · wa = พื้นที่เฝ้าระวังพิเศษ (18 ธ.ค. 69) — ต่อกลุ่มแยกกัน รหัสเหตุการณ์เดิมไม่เปลี่ยน
//    รันมือข้ามเหตุการณ์ที่มีใน index.json แล้ว (ทำซ้ำใช้ --redo)
//  - ภาพก่อน = ภาพใสล่าสุดก่อนวันแรก · ภาพหลัง = ภาพใสแรกหลังวันสุดท้าย (±60 วัน เมฆ+เงา <10% ในกรอบ และ <5% ในรัศมี 800 ม. · ไม่มี = ผ่อนเป็น 35%/20% ใส่ธง cl)
//  - คลังภาพ: c1 ก่อน · วันที่ c1 ไม่มี (ปีงบ 2561/2562/2565) ใช้ sentinel-2-l2a (v0) ปรับค่าให้เท่า c1 ด้วย addOff · ตัวบอกเมฆของ v0 รุ่นเก่าพลาด → ตรวจซ้ำด้วยสัดส่วนแถบน้ำเงิน >0.12 (ใส ≤10%, ผ่อน ≤35%)
//  - อินฟราเรด = B12/B8A/B04 · สีจริง = B04/B03/B02 ยืดสีคงที่ทุกภาพ (เทียบก่อน/หลังได้) · กรอบ 3.36 กม. ขึ้นไปตามขนาดกลุ่ม · 10 ม./พิกเซล
//  - ผล data/ba/<id>-{a,b}{i,c}.jpg (a ก่อน b หลัง · i อินฟราเรด c สีจริง) + index.json · ป้ายผล (ชัด/จาง/ไม่เห็น) = คนดูภาพแล้วกรอก data/ba/verdict.json ({id:[ระดับ,ข้อความ]})
//  - ไร่จากภาพ (--area) เผยแพร่เฉพาะที่ตรวจเส้นขอบแล้ว (areaok.json) · รอบทดลองแรกเกณฑ์ไม่ผูกกับจุดและไม่กรองหมอก ได้ค่าเชื่อไม่ได้ จึงเปลี่ยนเป็น burnMask
//  - JPEG: Windows ใช้ System.Drawing ผ่าน PowerShell · Linux (Actions) ใช้ ImageMagick (magick/convert) คุณภาพ 85 เท่ากัน
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), { execFileSync } = require('child_process');
const { llToUTM } = require('./lib/tiff'), { events, addOff, dayPick, fyOf, autoPick, withWA, BP, burnMask, edge } = require('./lib/ba');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d };
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'data', 'ba'), IDX = path.join(DIR, 'index.json'), VER = path.join(DIR, 'verdict.json'), SKIP = path.join(DIR, 'skip.json'), AREA = path.join(DIR, 'area.json'), AOK = path.join(DIR, 'areaok.json');
const AUTO = process.argv.includes('--auto'), MAXN = +arg('--max', 40), BUDGET = +arg('--budget', 50) * 6e4, T0 = Date.now(), TODAY = arg('--today') ? Date.parse(arg('--today') + 'T00:00:00Z') / 864e5 : Math.floor(Date.now() / 864e5), REDO = new Set(arg('--redo', '').split(',').filter(Boolean));
const GRPS = arg('--grp', 's1,dy,wa').split(',');
const CA = arg('--cache', path.join(process.env.FM_CACHE || os.tmpdir(), 'ba-cache')), ONLY = arg('--only', ''), FY = +arg('--fy', 2569), MIN = +arg('--min', 2);
const iso = d => new Date(d * 864e5).toISOString().slice(0, 10), key = s => path.join(CA, crypto.createHash('md5').update(s).digest('hex')), sleep = t => new Promise(r => setTimeout(r, t));
const readJ = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { if (e.code === 'ENOENT') return d; throw e } };
/* ไร่จากภาพ (--area) แสดงเมื่อ Claude ตรวจภาพซ้อนขอบเขตแล้วเท่านั้น: areaok.json {id: 'o' ขอบเขตตรงรอยไหม้ | 'x' ไม่ใช่รอยไหม้ (แปลงเกษตร เมฆ หมอก)} → e.ra ไร่ · e.re 1 = รอยเกินกรอบภาพ · e.rq ผลตรวจ */
function meta(I) { const V = readJ(VER, {}), AR = readJ(AREA, {}), AQ = readJ(AOK, {}); for (const e of I.ev) { const v = V[e.id]; if (v) { e.v = v[0]; e.n = v[1] } else { delete e.v; delete e.n }
  delete e.ra; delete e.re; delete e.rq; const a = AR[e.id], q = AQ[e.id]; if (q && (a || q === 'x')) { e.rq = q;   /* x ไม่ต้องมีค่าใน area.json (หาภาพคู่เดิมไม่พบ) */ if (q === 'o') { e.ra = a[0]; if (a[3]) e.re = 1 } } } fs.writeFileSync(IDX, JSON.stringify(I)); console.log('index.json', I.ev.length, 'เหตุการณ์ · ไม่มีป้าย', I.ev.filter(e => !e.v).length, '· ไร่ผ่านตรวจ', I.ev.filter(e => e.ra != null).length, 'ไม่ใช้', I.ev.filter(e => e.rq === 'x').length) }
/* S3 us-west-2 บางช่วงเหลือ ~20 KB/วินาทีต่อการเชื่อมต่อ (17 ธ.ค. 69) → แบ่งชิ้นละ 32 KB ดึงพร้อมกันไม่เกิน 40 ชิ้น */
const PART=32768;let slot=40;const wait=[];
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

// --area [--only id,id] [--redo id,id] [--max N] (18 ธ.ค. 69 ผู้ใช้สั่ง "ให้คำนวณพื้นที่โดย AI แทนรายงานดับไฟ อส. ใกล้เคียง")
//  ภาพคู่เดียวกับที่แสดง (e.a/e.b · กริดและกรอบเดียวกับตอนสร้าง) → NBR 20 ม. (เมฆ/เงา/น้ำ/ไม่มีข้อมูล = ใช้ไม่ได้) → burnMask (lib/ba.js)
//  → data/ba/area.json {id: [ไร่, พิกเซล 20 ม., สัดส่วนพิกเซลใช้ได้รอบจุด, 1 = รอยชนขอบภาพ (ไร่จริงมากกว่านี้)]} + <id>-m.png ขอบเขตซ้อนภาพ (กริด 20 ม. โปร่งใส)
//  ค่าประมาณ: Claude ตรวจภาพซ้อนขอบเขตแล้วบันทึกผลตรวจก่อนแสดงบนเว็บ
async function areaRun(I) {
  const { palettePNG } = require('./lib/png'), out = readJ(AREA, {}), want = ONLY ? new Set(ONLY.split(',')) : null;
  const Lv = I.ev.filter(e => want ? want.has(e.id) : !(e.id in out || readJ(AOK, {})[e.id] === 'x') || REDO.has(e.id)).slice(0, process.argv.includes('--max') ? MAXN : Infinity), day = t => Math.floor(Date.parse(t + ':00Z') / 864e5);
  console.log('คำนวณพื้นที่', Lv.length, 'เหตุการณ์'); let k = 0;
  const nw = {}, save = () => { const o = Object.assign(readJ(AREA, {}), nw); fs.writeFileSync(AREA, '{' + Object.keys(o).sort().map(i => JSON.stringify(i) + ':' + JSON.stringify(o[i])).join(',\n') + '}\n') };   /* อ่านไฟล์ใหม่ก่อนเขียน: รันหลายโปรเซสแบ่ง --only พร้อมกันได้ */
  for (const e of Lv) {
    const M = e.m, S = [];
    for (const col of ['sentinel-2-c1-l2a', 'sentinel-2-l2a']) for (const d of [day(e.a), day(e.b)]) S.push(...await search(e.c, d, d, col));
    const L = dayPick(S), at = (s, t) => s.t.slice(0, 16) === t; let best;
    for (const q of new Set(L.map(s => s.g))) {
      const a = L.find(s => s.g === q && at(s, e.a)), b = L.find(s => s.g === q && at(s, e.b)); if (!a || !b) continue;
      const z = +q.slice(5, 7), u = llToUTM(e.c[1], e.c[0], z), t = await head(a.a.scl.href), m = Math.min(u[0] - M / 2 - t.x0, t.x0 + t.w * t.px - u[0] - M / 2, t.y0 - u[1] - M / 2, u[1] - M / 2 - (t.y0 - t.h * t.px));
      if (!best || m > best.m) best = { m, a, b, X: Math.round((u[0] - M / 2) / 20) * 20, Y: Math.round((u[1] + M / 2) / 20) * 20 } }
    if (!best) { console.log('✗', e.id, 'หาภาพคู่เดิมไม่พบ'); continue }
    const nbr = async s => {
      const [sc, ni, sw, bl] = await Promise.all(['scl', 'nir08', 'swir22', 'blue'].map(q => win(s.a[q].href, best.X, best.Y, M))), off = s.v0 ? addOff(s, (await win(s.a.red.href, best.X, best.Y, M)).v) : 0, n = sc.n, o = new Float32Array(n * n);
      /* หมอก/ควันบาง (SCL ไม่จับ): แถบน้ำเงิน 10 ม. เฉลี่ย 2×2 สะท้อน > 0.12 = ใช้ไม่ได้ (เกณฑ์เดียวกับ hazy) */
      const hz = i => { const x = i % n, y = (i - x) / n, N2 = bl.n; let t = 0; for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) t += bl.v[(2 * y + a) * N2 + 2 * x + b] + off; return t / 4 > 2200 };
      for (let i = 0; i < n * n; i++) { if (![2, 4, 5, 7].includes(sc.v[i]) || !ni.v[i] || !sw.v[i] || hz(i)) { o[i] = NaN; continue } const N = (ni.v[i] + off - 1000) / 1e4, W = (sw.v[i] + off - 1000) / 1e4; o[i] = N + W > 0 ? (N - W) / (N + W) : NaN }
      return { o, n } };
    const A = await nbr(best.a), B = await nbr(best.b), n = A.n, r = burnMask(n, A.o, B.o, e.p.map(p => [p[5] / 100 * n, p[6] / 100 * n]), { ...BP, ...JSON.parse(arg('--bp', '{}')) });
    fs.writeFileSync(path.join(DIR, e.id + '-m.png'), palettePNG(n, n, edge(r.m, n), ['#000000', '#00e5ff', '#00e5ff'], [0, 60, 255]));
    let ed = 0; for (let i = 0; i < n; i++) ed += r.m[i] + r.m[(n - 1) * n + i] + r.m[i * n] + r.m[i * n + n - 1];
    nw[e.id] = [Math.round(r.c / 4), r.c, +r.v.toFixed(2), ed ? 1 : 0]; console.log('✓', e.id, nw[e.id][0] + ' ไร่', 'ใช้ได้', nw[e.id][2]); if (++k % 10 === 0) save() }
  save(); console.log('เสร็จ', k, 'เหตุการณ์');
}

async function main() {
  fs.mkdirSync(DIR, { recursive: true }); if (process.argv.includes('--meta')) return meta(readJ(IDX));
  fs.mkdirSync(CA, { recursive: true }); if (process.argv.includes('--area')) return areaRun(readJ(IDX));
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ba-'));
  const H = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), wa = JSON.parse(H.match(/<script type="application\/json" id="wadata">([\s\S]*?)<\/script>/)[1]), names = Object.fromEntries(readJ(path.join(ROOT, 'data', 'watch.json'), { areas: [] }).areas.map(a => [a.id, a.n]));
  const enc = withWA(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'hotspots_api.json'), 'utf8')).enc, wa, names), old = readJ(IDX, { ev: [] }), done = new Map(old.ev.map(e => [e.id, e])), skip = readJ(SKIP, {}), FYS = new Set(old.fy || []);
  let all, pick;
  if (AUTO) { const fn = fyOf(TODAY); all = [fn - 1, fn].flatMap(y => GRPS.flatMap(k => events(enc, y, MIN, k))); pick = autoPick(all, TODAY, new Map([...done].filter(([k]) => !REDO.has(k))), skip).slice(0, MAXN); console.log('อัตโนมัติ: เหตุการณ์ที่ต้องทำ', pick.length) }
  else { all = GRPS.flatMap(k => events(enc, FY, MIN, k)); pick = ONLY ? ONLY.split(',').map(i => all[+i]) : all.filter(g => !done.has(g.id) || REDO.has(g.id)); FYS.add(FY); console.log('ปีงบ', FY, 'เหตุการณ์ทั้งหมด', all.length, 'ต้องทำ', pick.length) }
  let nNew = 0;
  for (const g of pick) {
    if (AUTO && Date.now() - T0 > BUDGET) { console.log('หมดเวลา เหลือไว้รอบหน้า'); break }
    const M = Math.max(3360, Math.ceil((Math.max(...g.ext) * 1000 + 1400) / 40) * 40), gs = {}; let best;
    const all2 = []; for (const c of ['sentinel-2-c1-l2a', 'sentinel-2-l2a']) all2.push(...await search(g.c, g.d0 - 60, Math.min(g.d1 + 60, TODAY), c));
    for (const s of dayPick(all2)) (gs[s.g] = gs[s.g] || []).push(s);
    for (const q in gs) { const z = +q.slice(5, 7), u = llToUTM(g.c[1], g.c[0], z), t = await head(gs[q][0].a.scl.href), m = Math.min(u[0] - M / 2 - t.x0, t.x0 + t.w * t.px - u[0] - M / 2, t.y0 - u[1] - M / 2, u[1] - M / 2 - (t.y0 - t.h * t.px)); if (!best || m > best.m) best = { q, m, z, X: Math.round((u[0] - M / 2) / 20) * 20, Y: Math.round((u[1] + M / 2) / 20) * 20 } }
    const L = gs[best.q].sort((a, b) => a.d - b.d);
    for (const s of L) { let w; try { w = await win(s.a.scl.href, best.X, best.Y, M) } catch (e) { s.nd = 1; console.log('  ข้ามภาพ', s.id, e.message); continue } const n = w.n; let c = 0, nd = 0, cc = 0, ct = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = w.v[y * n + x], bad = [3, 8, 9, 10].includes(v); if (bad) c++; if (!v) nd++; if (Math.hypot(x - n / 2, y - n / 2) < 40) { ct++; if (bad || !v) cc++ } } s.cl = c / n / n; s.nd = nd / n / n; s.cc = cc / ct }
    const hazy = async s => { if (!s.v0) return 0; if (s.hz == null) { const r = await win(s.a.red.href, best.X, best.Y, M), b = await win(s.a.blue.href, best.X, best.Y, M); s.off = addOff(s, r.v); let k = 0; for (const v of b.v) if (v + s.off > 2200) k++; s.hz = k / b.v.length } return s.hz };
    const sel = async (after, a, b, h) => { const R = L.filter(s => (after ? s.d > g.d1 : s.d < g.d0) && s.nd < .02 && s.cl < a && s.cc < b); if (!after) R.reverse(); for (const s of R) if (await hazy(s) <= h) return s };
    const A = await sel(0, .1, .05, .1) || await sel(0, .35, .2, .35), B = await sel(1, .1, .05, .1) || (!AUTO || TODAY - g.d1 >= 20 ? await sel(1, .35, .2, .35) : null);
    if (!A || !B) { const gone = !A || TODAY - g.d1 > 60; console.log('✗', g.id, g.ar, 'ไม่มีภาพใส', !A ? 'ก่อน' : '', !B ? 'หลัง' : '', AUTO ? (gone ? '→ skip.json' : '→ รอรอบหน้า') : ''); if (AUTO && gone) skip[g.id] = !A ? 'ไม่มีภาพก่อนที่ใส' : 'ไม่มีภาพหลังที่ใสภายใน 60 วัน'; continue }
    for (const [k, s] of [['a', A], ['b', B]]) { const z = {}; await Promise.all(['red', 'green', 'blue', 'nir08', 'swir22'].map(async q => { z[q] = await win(s.a[q].href, best.X, best.Y, M); if (s.off) z[q].v = z[q].v.map(v => v ? v + s.off : v) })); const n = z.red.n, n2 = z.nir08.n, h = p => ((p - p % n) / n >> 1) * n2 + (p % n >> 1);
      bmp(path.join(TMP, g.id + '-' + k + 'c.bmp'), n, p => [st(z.red.v[p], .28, .65), st(z.green.v[p], .28, .65), st(z.blue.v[p], .28, .65)]);
      bmp(path.join(TMP, g.id + '-' + k + 'i.bmp'), n, p => [st(z.swir22.v[h(p)], .4, .8), st(z.nir08.v[h(p)], .45, .8), st(z.red.v[p], .28, .8)]) }
    const xy = (la, lo) => { const u = llToUTM(lo, la, best.z); return [+((u[0] - best.X) / M * 100).toFixed(1), +((best.Y - u[1]) / M * 100).toFixed(1)] };
    const e = { id: g.id, d0: iso(g.d0), d1: iso(g.d1), c: g.c.map(v => +v.toFixed(5)), ar: g.ar, st: g.st, tm: g.tm, pv: g.pv, m: M, a: A.t.slice(0, 16), b: B.t.slice(0, 16), p: g.pts.map(p => [p.d, p.t, p.la, p.lo, p.s, ...xy(p.la, p.lo)]) };
    if (Math.max(A.cl, B.cl) >= .1 || Math.max(A.hz || 0, B.hz || 0) > .1) e.cl = 1; done.set(e.id, e); FYS.add(fyOf(g.d0)); nNew++; console.log('✓', all.indexOf(g), g.id, g.n + ' จุด', g.ar, e.a, e.b, A.cl.toFixed(2), B.cl.toFixed(2), A.v0 ? 'v0' : 'c1', B.v0 ? 'v0' : 'c1') }
  if (AUTO) fs.writeFileSync(SKIP, JSON.stringify(skip, null, 0).split(',"').join(',\n"') + '\n');
  if (!nNew) { fs.rmSync(TMP, { recursive: true }); console.log('ไม่มีเหตุการณ์ใหม่'); return }
  const PS = `Add-Type -AssemblyName System.Drawing;$c=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|?{$_.MimeType -eq 'image/jpeg'};$p=New-Object Drawing.Imaging.EncoderParameters 1;$p.Param[0]=New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality,[long]85);foreach($f in Get-ChildItem $env:BA_IN -Filter *.bmp){$b=[Drawing.Image]::FromFile($f.FullName);$b.Save((Join-Path $env:BA_OUT ($f.BaseName+'.jpg')),$c,$p);$b.Dispose()}`;
  if (process.platform === 'win32') execFileSync('powershell', ['-NoProfile', '-Command', PS], { env: { ...process.env, BA_IN: TMP, BA_OUT: DIR }, stdio: 'inherit' });
  else { const im = (() => { try { execFileSync('magick', ['-version'], { stdio: 'ignore' }); return ['magick'] } catch (e) { return ['convert'] } })()[0];
    for (const b of fs.readdirSync(TMP).filter(x => x.endsWith('.bmp'))) execFileSync(im, [path.join(TMP, b), '-quality', '85', path.join(DIR, b.replace(/\.bmp$/, '.jpg'))], { stdio: 'inherit' }) }
  fs.rmSync(TMP, { recursive: true });
  meta({ v: 1, fy: [...FYS].sort(), min: MIN, upd: iso(Date.now() / 864e5), ev: [...done.values()].sort((a, b) => a.d0 < b.d0 ? 1 : a.d0 > b.d0 ? -1 : b.p.length - a.p.length) })
}
main().catch(e => { console.error(e); process.exit(1) });
