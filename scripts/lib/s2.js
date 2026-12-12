// แหล่งเชื้อเพลิง (SAVI) คำนวณเองจาก Sentinel-2 L2A — แทนการรอระบบตามรอยเผา (สสน.) ที่หยุดเผยแพร่หลัง ม.ค. 69
// ภาพ: Earth Search (Element84) คอลเลกชัน sentinel-2-c1-l2a · ไม่ต้องล็อกอิน · COG บน S3 อ่านเฉพาะแผ่นที่ต้องใช้ด้วย HTTP Range
//  - B8A (nir08, 20 ม.) · B04 (red) ใช้ภาพย่อชั้นที่ 1 ของ COG (20 ม. = ค่าเฉลี่ย 2×2 ของ 10 ม. — ตรวจแล้วเท่ากันทุกพิกเซล) · SCL 20 ม.
//  - แผ่น 512×512 ทั้งสามแบนด์ กริดพิกเซลตรงกับไฟล์ SAVI_<กริด>_20M ของตามรอยเผาเป๊ะ (x0/y0 เดียวกัน 5490×5490)
// สูตร (หาจากการเทียบไฟล์ ม.ค. 69 ของตามรอยเผา 3 กริด 589,810 พิกเซล — ระดับตรง 99.4%, ต่าง ±1 ระดับ 100%, MAE 0.0007):
//   ค่า = ค่ามากสุดในเดือนของ NDVI จากค่า DN ดิบ (ไม่หัก offset −1000 ของ baseline 04.00) ÷ 0.7 × 10000
//   นับเฉพาะพิกเซลที่ SCL = 2 เงามืด/ภูมิประเทศ, 4 พืช, 5 ไม่ใช่พืช, 6 น้ำ, 7 ไม่จัดประเภท (ตัดเมฆ/เงาเมฆ/ซีร์รัส/หิมะ/ข้อมูลเสีย)
const zlib = require('zlib');

const STAC = 'https://earth-search.aws.element84.com/v1/search', COL = 'sentinel-2-c1-l2a';
const OK_SCL = new Uint8Array(16); [2, 4, 5, 6, 7].forEach(c => { OK_SCL[c] = 1 });
const NONE = -32768, W = 5490, TB = 512, NB = Math.ceil(W / TB);
const val = (n, r) => n + r > 0 ? Math.round((n - r) / (n + r) / 0.7 * 1e4) : NONE;

async function req(url, opt = {}, tries = 5) {
  for (let k = 1; ; k++) try {
    const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(90e3) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r;
  } catch (e) {
    if (k >= tries) throw new Error(url.split('/').slice(-2).join('/') + ': ' + (e.cause && e.cause.code || e.message));
    await new Promise(r => setTimeout(r, 3000 * k));
  }
}
// อ่านช่วงไบต์ — ลองใหม่ทั้งคำขอและการรับเนื้อหา (12 ธ.ค. 69: TimeoutError ระหว่าง arrayBuffer() หลุดออกนอก req ทำให้ทั้งกริดล้ม)
async function range(url, a, n) {
  for (let k = 1; ; k++) try {
    return Buffer.from(await (await req(url, { headers: { range: `bytes=${a}-${a + n - 1}` } }, 1)).arrayBuffer());
  } catch (e) {
    if (k >= 5) throw new Error(url.split('/').slice(-2).join('/') + ' ช่วง ' + a + ': ' + (e.cause && e.cause.code || e.message));
    await new Promise(r => setTimeout(r, 3000 * k));
  }
}

// ภาพของกริด MGRS ในช่วงวันที่ (YYYY-MM-DD ทั้งสองข้าง) → [{id, dt: YYYYMMDD, cc, epsg, red, nir, scl, sw (B11 swir16 — ใช้กับ NDMI)}] เรียงตามเวลา
async function search(grid, d0, d1) {
  const out = new Map();
  let body = { collections: [COL], query: { 'grid:code': { eq: 'MGRS-' + grid } }, datetime: `${d0}T00:00:00Z/${d1}T23:59:59Z`, limit: 100 };
  for (let p = 0; p < 10 && body; p++) {
    const j = await (await req(STAC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
    for (const f of j.features || []) {
      const a = f.assets, P = f.properties;
      if (a.red && a.nir08 && a.scl) out.set(f.id, { id: f.id, dt: P.datetime.slice(0, 10).replace(/-/g, ''), cc: P['eo:cloud_cover'], epsg: P['proj:epsg'], red: a.red.href, nir: a.nir08.href, scl: a.scl.href, sw: a.swir16 ? a.swir16.href : null });
    }
    const nx = (j.links || []).find(l => l.rel === 'next');
    body = nx && nx.body ? nx.body : null;
  }
  return [...out.values()].sort((a, b) => a.dt < b.dt ? -1 : a.dt > b.dt ? 1 : a.id < b.id ? -1 : 1);
}

// IFD ทุกชั้นของ COG (ภาพเต็ม + ภาพย่อ) · TIFF little-endian เท่านั้น
function parseIFDs(b) {
  if (b.readUInt16LE(0) !== 0x4949 || b.readUInt16LE(2) !== 42) throw new Error('ไม่ใช่ TIFF LE');
  const S = { 1: 1, 2: 1, 3: 2, 4: 4, 12: 8 }, L = [];
  for (let o = b.readUInt32LE(4); o && o + 2 <= b.length;) {
    const n = b.readUInt16LE(o), T = {};
    for (let i = 0; i < n; i++) {
      const e = o + 2 + i * 12, t = b.readUInt16LE(e), ty = b.readUInt16LE(e + 2), c = b.readUInt32LE(e + 4), sz = (S[ty] || 1) * c, p = sz <= 4 ? e + 8 : b.readUInt32LE(e + 8);
      if (ty !== 3 && ty !== 4 && ty !== 12) continue;
      if (p + sz > b.length) return null;   /* หัวยาวกว่าที่อ่านมา */
      T[t] = Array.from({ length: c }, (_, k) => ty === 3 ? b.readUInt16LE(p + 2 * k) : ty === 4 ? b.readUInt32LE(p + 4 * k) : b.readDoubleLE(p + 8 * k));
    }
    L.push({ w: T[256][0], h: T[257][0], bits: T[258][0], comp: T[259][0], pred: (T[317] || [1])[0], tw: T[322] && T[322][0], th: T[323] && T[323][0], off: T[324], cnt: T[325], tie: T[33922], px: T[33550] });
    o = b.readUInt32LE(o + 2 + n * 12);
  }
  return L;
}
const HD = new Map();
function ifds(url) {
  if (!HD.has(url)) HD.set(url, (async () => { for (const n of [65536, 262144, 1048576]) { const L = parseIFDs(await range(url, 0, n)); if (L) return L } throw new Error('หัว TIFF ยาวเกิน 1 MB') })());
  return HD.get(url);
}
// ชั้นที่กว้าง W (20 ม.) ของไฟล์ — B04 คือภาพย่อชั้นที่ 1
async function lvl20(url) {
  const L = await ifds(url), I = L.find(x => x.w === W);
  if (!I) throw new Error('ไม่มีชั้น 20 ม. ใน ' + url.split('/').pop());
  if (I.tw !== TB || I.th !== TB || I.comp !== 8 || (I.bits !== 16 && I.bits !== 8)) throw new Error(`รูปแบบ COG ไม่รองรับ ${url.split('/').pop()} tw ${I.tw} comp ${I.comp} bits ${I.bits}`);
  return { ...I, tie: L[0].tie };
}
// แผ่นที่ (bx, by) → Uint16Array 512×512 (null = ไม่มีข้อมูลในแผ่น)
async function tile(url, bx, by) {
  const I = await lvl20(url), k = by * NB + bx;
  if (!I.cnt[k]) return null;
  const d = zlib.inflateSync(await range(url, I.off[k], I.cnt[k])), n = TB * TB;
  const v = I.bits === 16 ? new Uint16Array(d.buffer.slice(d.byteOffset, d.byteOffset + n * 2)) : Uint16Array.from(d.subarray(0, n));
  if (I.pred === 2) for (let y = 0; y < TB; y++) for (let x = 1; x < TB; x++) v[y * TB + x] = (v[y * TB + x] + v[y * TB + x - 1]) & (I.bits === 16 ? 65535 : 255);
  return v;
}

// ชั้นกว้าง w ใดๆ (ภาพเต็ม 5490 แผ่น 512 · ภาพย่อ 2745/1373/687 แผ่น 256) — ใช้กับค่าปกติ NDMI ที่ 80 ม. (scripts/build_ndmi_base.js)
// คืน { I: IFD ของชั้น, nb: จำนวนแผ่นต่อแถว, tb: ขนาดแผ่น } · tileW = แผ่น (bx, by) ของชั้นนั้น → Uint16Array tb×tb หรือ null
async function lvlW(url, w) {
  const L = await ifds(url), I = L.find(x => x.w === w);
  if (!I) throw new Error('ไม่มีชั้นกว้าง ' + w + ' ใน ' + url.split('/').pop());
  if (!I.tw || I.tw !== I.th || I.comp !== 8 || (I.bits !== 16 && I.bits !== 8)) throw new Error(`รูปแบบ COG ไม่รองรับ ${url.split('/').pop()} tw ${I.tw} comp ${I.comp} bits ${I.bits}`);
  return { I, tb: I.tw, nb: Math.ceil(w / I.tw) };
}
async function tileW(url, w, bx, by) {
  const { I, tb, nb } = await lvlW(url, w), k = by * nb + bx;
  if (!I.cnt[k]) return null;
  const d = zlib.inflateSync(await range(url, I.off[k], I.cnt[k])), n = tb * tb;
  const v = I.bits === 16 ? new Uint16Array(d.buffer.slice(d.byteOffset, d.byteOffset + n * 2)) : Uint16Array.from(d.subarray(0, n));
  if (I.pred === 2) for (let y = 0; y < tb; y++) for (let x = 1; x < tb; x++) v[y * tb + x] = (v[y * tb + x] + v[y * tb + x - 1]) & (I.bits === 16 ? 65535 : 255);
  return v;
}

// รวมแผ่นหนึ่งของภาพหนึ่งเข้าภาพรวม C (Int16Array W×W ค่า NONE = ไม่มีข้อมูล) — คืนจำนวนพิกเซลใสที่ใช้
function mergeTile(C, bx, by, scl, red, nir) {
  let n = 0;
  const x0 = bx * TB, y0 = by * TB, w = Math.min(TB, W - x0), h = Math.min(TB, W - y0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * TB + x;
    if (!OK_SCL[scl[i]] || !nir[i] || !red[i]) continue;
    const v = val(nir[i], red[i]), q = (y0 + y) * W + x0 + x;
    if (v > C[q]) C[q] = v;
    n++;
  }
  return n;
}

// ภาพรวมรายเดือนของกริด: scenes จาก search · need(bx,by) = ต้องใช้แผ่นนี้ไหม · conc = จำนวนแผ่นที่ดึงพร้อมกัน
async function composite(scenes, need, { conc = 8, log = () => {} } = {}) {
  const C = new Int16Array(W * W).fill(NONE), jobs = [], st = { tiles: 0, skip: 0, px: 0, bytes: 0 };
  for (const s of scenes) for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) if (need(bx, by)) jobs.push([s, bx, by]);
  let nx = 0;
  const work = async () => {
    while (nx < jobs.length) {
      const [s, bx, by] = jobs[nx++];
      const scl = await tile(s.scl, bx, by);
      let any = false;
      if (scl) for (let i = 0; i < scl.length; i++) if (OK_SCL[scl[i]]) { any = true; break }
      if (!any) { st.skip++; continue }
      const [red, nir] = await Promise.all([tile(s.red, bx, by), tile(s.nir, bx, by)]);
      if (!red || !nir) { st.skip++; continue }
      st.px += mergeTile(C, bx, by, scl, red, nir); st.tiles++;
      if (st.tiles % 200 === 0) log(`    … ${st.tiles + st.skip}/${jobs.length} แผ่น`);
    }
  };
  await Promise.all(Array.from({ length: conc }, work));
  return { C, st, jobs: jobs.length };
}

// วัตถุแบบเดียวกับ readTiff (lib/tiff) ให้ sync_fuel ใช้ร่วมกับไฟล์ตามรอยเผา — ค่าไม่มีข้อมูล = -9999
async function gridInfo(scene) {
  const I = await lvl20(scene.nir);
  return { w: W, h: W, epsg: scene.epsg, px: [20, 20], x0: I.tie[3], y0: I.tie[4] };
}
function asTiff(info, C) {
  return { ...info, band: () => { const o = new Int32Array(C.length); for (let i = 0; i < C.length; i++) o[i] = C[i] === NONE ? -9999 : C[i]; return o } };
}

module.exports = { STAC, COL, OK_SCL, NONE, W, TB, NB, val, search, parseIFDs, tile, tileW, lvlW, mergeTile, composite, gridInfo, asTiff };
