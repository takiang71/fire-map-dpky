// ค่าปกติ NDMI รายเดือนหลายปี (ผู้ใช้สั่ง 12 ธ.ค. 69 เฟส 2) — ใช้ทำชั้น "ต่างจากค่าปกติ" ใน sync_ndmi.js
// ใช้: node scripts/build_ndmi_base.js --grid 47PQS [--years 2019-<ปีที่แล้ว>] [--out <โฟลเดอร์ชั่วคราว>]   (ทีละกริด — workflow ndmi.yml รันขนานกริดละงาน)
//      node scripts/build_ndmi_base.js --merge <โฟลเดอร์ชั่วคราว>                               (รวมทุกกริด → data/ndmi_base/)
//  - ภาพ Sentinel-2 L2A (Earth Search sentinel-2-c1-l2a) ทุกภาพของเดือนนั้นในทุกปีที่เลือก (คอลเลกชันนี้ไม่มีปี 2565 เกือบทั้งปี — ตรวจ 12 ธ.ค. 69)
//    ใช้ภาพย่อ 80 ม. ของ COG (ชั้นกว้าง 1373 แผ่น 256) — ค่าปกติไม่ต้องละเอียดเท่าค่าปัจจุบัน และดึงข้อมูลน้อยกว่า 20 ม. 16 เท่า
//  - ค่าปกติของเดือน = มัธยฐานของ NDMI ทุกภาพใส (SCL 4/5) ของเดือนนั้นทุกปี · ต้องมีอย่างน้อย 3 ค่า
//  - ผลรายกริดสุ่มลงผืนภาพเมอร์เคเตอร์ซูม 11 (~76 ม.) เฉพาะพิกเซลที่กริดนั้นเป็นเจ้าของ → <out>/<กริด>.bin.gz (Int8 × 12 เดือน = NDMI × 100, −128 = ไม่มี)
//  - --merge: data/ndmi_base/mMM.bin.gz (Int8 W×H gzip) + index.json {z, x0, y0, W, H, years, n: {เดือน: จำนวนพิกเซล}, at}
//    ไม่คัดลอกขึ้นเว็บ (build_site คัดลอกเฉพาะ data/ndmi) — ใช้ตอน sync เท่านั้น
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const S2 = require('./lib/s2'), N = require('./lib/ndmi'), R = require('./lib/rcanvas');
const { GRIDS, rasterize, writeSafe } = require('./lib/tamroypao');
const { llToUTM } = require('./lib/tiff');

const AV = process.argv, arg = (k, d) => { const i = AV.indexOf(k); return i > 0 ? AV[i + 1] : d };
const ROOT = path.join(__dirname, '..'), BASE = path.join(ROOT, 'data', 'ndmi_base'), ZB = 11, WL = 1373, PX = S2.W * 20 / WL;
// ปีเริ่มต้น 2019 (คอลเลกชันเริ่มมีภาพครบราว มี.ค. 2562) ถึงปีที่แล้ว (ปีปัจจุบันไม่รวม — กันค่าปกติไปเหมือนค่าที่จะเทียบ) · กดรันใหม่ทุกต้นปีเพื่อเพิ่มปีล่าสุด
const [Y0, Y1] = arg('--years', '2019-' + (new Date(Date.now() + 7 * 36e5).getUTCFullYear() - 1)).split('-').map(Number);

async function grid(g, out) {
  const t0 = Date.now(), sc = [];
  for (let y = Y0; y <= Y1; y++) sc.push(...(await S2.search(g, y + '-01-01', y + '-12-31')).filter(x => x.sw && (x.cc == null || x.cc < 95)));
  if (!sc.length) throw new Error(g + ': ไม่พบภาพ');
  const i20 = await S2.gridInfo(sc[0]), zone = i20.epsg - 32600, info = { w: WL, h: WL, epsg: i20.epsg, px: [PX, PX], x0: i20.x0, y0: i20.y0 };
  const M = rasterize(info, zone), mi = new Int32Array(WL * WL).fill(-1);
  let nm = 0; for (let q = 0; q < WL * WL; q++) if (M.ar[q] || M.st[q]) mi[q] = nm++;
  const { tb, nb } = await S2.lvlW(sc[0].nir, WL), need = [];
  for (let by = 0; by < nb; by++) for (let bx = 0; bx < nb; bx++) {
    let any = false;
    for (let y = by * tb; y < Math.min(WL, by * tb + tb) && !any; y++) for (let x = bx * tb; x < Math.min(WL, bx * tb + tb); x++) if (mi[y * WL + x] >= 0) { any = true; break }
    if (any) need.push([bx, by]);
  }
  console.log(`${g}: ภาพ ${sc.length} (${Y0}–${Y1}) · พิกเซลในแนวเขต ${nm.toLocaleString()} (80 ม.) · แผ่นที่ใช้ ${need.length}/${nb * nb}`);
  const C = R.canvas(ZB), own = R.owners(C, GRIDS), gi = GRIDS.indexOf(g), OUT = new Int8Array(12 * C.W * C.H).fill(-128);
  for (let m = 1; m <= 12; m++) {
    const S = sc.filter(s => +s.dt.slice(4, 6) === m), V = S.map(() => new Int16Array(nm).fill(N.NONE)), jobs = [];
    S.forEach((s, k) => need.forEach(([bx, by]) => jobs.push([k, bx, by])));
    let nx = 0, used = 0;
    const work = async () => {
      while (nx < jobs.length) {
        const [k, bx, by] = jobs[nx++], s = S[k], scl = await S2.tileW(s.scl, WL, bx, by);
        if (!scl || !scl.some(c => N.OK[c])) continue;
        const [n, w] = await Promise.all([S2.tileW(s.nir, WL, bx, by), S2.tileW(s.sw, WL, bx, by)]);
        if (!n || !w) continue;
        used++;
        for (let y = 0; y < tb; y++) for (let x = 0; x < tb; x++) {
          const X = bx * tb + x, Y = by * tb + y; if (X >= WL || Y >= WL) continue;
          const j = mi[Y * WL + X], i = y * tb + x; if (j < 0 || !N.OK[scl[i]]) continue;
          V[k][j] = N.nd(n[i], w[i]);
        }
      }
    };
    await Promise.all(Array.from({ length: 16 }, work));
    const med = new Int16Array(nm), col = new Int16Array(S.length);
    let ok = 0;
    for (let j = 0; j < nm; j++) { for (let k = 0; k < S.length; k++) col[k] = V[k][j]; med[j] = N.median(Array.from(col)); if (med[j] !== N.NONE) ok++ }
    // ผืนภาพซูม 11: พิกเซลที่กริดนี้เป็นเจ้าของ → ค่าจากพิกเซล 80 ม. ที่ตรงกลาง
    const o = (m - 1) * C.W * C.H;
    for (let r = 0; r < C.H; r++) for (let c = 0; c < C.W; c++) {
      const k = r * C.W + c; if (own[k] !== gi) continue;
      const [E, No] = llToUTM(C.LON[c], C.LAT[r], zone), x = Math.floor((E - info.x0) / PX), y = Math.floor((info.y0 - No) / PX);
      if (x < 0 || y < 0 || x >= WL || y >= WL) continue;
      const j = mi[y * WL + x]; if (j < 0 || med[j] === N.NONE) continue;
      OUT[o + k] = Math.max(-127, Math.min(127, Math.round(med[j] / 10)));
    }
    console.log(`  ${g} เดือน ${m}: ภาพ ${S.length} · แผ่นใส ${used} · มีค่าปกติ ${(ok / nm * 100).toFixed(1)}% · ${((Date.now() - t0) / 6e4).toFixed(1)} นาที`);
  }
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, g + '.bin.gz'), zlib.gzipSync(Buffer.from(OUT.buffer), { level: 9 }));
  fs.writeFileSync(path.join(out, g + '.json'), JSON.stringify({ g, years: [...new Set(sc.map(s => +s.dt.slice(0, 4)))].sort(), n: sc.length, W: C.W, H: C.H, x0: C.x0, y0: C.y0 }));
}

function merge(dir) {
  const C = R.canvas(ZB), n = C.W * C.H, all = new Int8Array(12 * n).fill(-128), years = new Set(), got = [];
  for (const g of GRIDS) {
    const f = path.join(dir, g + '.bin.gz'); if (!fs.existsSync(f)) { console.log('ไม่มีผลของกริด', g); continue }
    const j = JSON.parse(fs.readFileSync(path.join(dir, g + '.json'), 'utf8'));
    if (j.W !== C.W || j.H !== C.H || j.x0 !== C.x0 || j.y0 !== C.y0) throw new Error(g + ': ผืนภาพไม่ตรง (แนวเขตเปลี่ยน?) — สร้างกริดนี้ใหม่');
    const b = new Int8Array(zlib.gunzipSync(fs.readFileSync(f)).buffer.slice(0));
    for (let i = 0; i < b.length; i++) if (b[i] !== -128) all[i] = b[i];
    j.years.forEach(y => years.add(y)); got.push(g);
  }
  if (!got.length) throw new Error('ไม่มีผลกริดใดใน ' + dir);
  fs.mkdirSync(BASE, { recursive: true });
  const cnt = {};
  for (let m = 1; m <= 12; m++) {
    const a = all.subarray((m - 1) * n, m * n); cnt[m] = a.reduce((s, v) => s + (v !== -128), 0);
    writeSafe(path.join(BASE, 'm' + String(m).padStart(2, '0') + '.bin.gz'), zlib.gzipSync(Buffer.from(a.buffer, a.byteOffset, a.length), { level: 9 }));
  }
  writeSafe(path.join(BASE, 'index.json'), JSON.stringify({ v: 1, src: 'มัธยฐาน NDMI ภาพ Sentinel-2 L2A ใส (Earth Search sentinel-2-c1-l2a) 80 ม. รายเดือนหลายปี', z: ZB, x0: C.x0, y0: C.y0, W: C.W, H: C.H, years: [...years].sort(), grids: got, n: cnt, at: new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10) }));
  console.log('บันทึก data/ndmi_base/ ·', got.length, 'กริด · ปี', [...years].sort().join(' '));
}

(async () => {
  if (arg('--merge')) return merge(path.resolve(arg('--merge')));
  const g = arg('--grid'); if (!GRIDS.includes(g)) throw new Error('--grid ต้องเป็นหนึ่งใน ' + GRIDS.join(' '));
  await grid(g, path.resolve(arg('--out', path.join(ROOT, 'tmp', 'ndmi_base'))));
})().catch(e => { console.error('ผิดพลาด:', e.stack || e); process.exit(1) });
