// เรดาร์ฝนคอมโพสิททั้งประเทศของกรมอุตุนิยมวิทยา → _site/data/radar/ (ผู้ใช้ขอ 16 ธ.ค. 69)
//   ต้นทาง https://weather.tmd.go.th/composite/ : images_composite.list (25 รอบ ทุก 15 นาที เวลา UTC) + images/zr/NN.png
//   PCAPPI 2 กม. แปลงเป็นความเข้มฝน มม./ชม. (Z = 200 R^1.6) · ไม่เปิด CORS หน้าเว็บดึงตรงไม่ได้ จึงฝากไว้บนเว็บเรา
//   ผล: index.json {src, upd, last, c:[มุมภาพ], f:[เวลา UTC YYYYMMDDHHMM เก่า→ใหม่], err?, since?} + <เวลา>.png (พาเลต ~30 KB)
// รันใน workflow site ทุกรอบ (~5 นาที) ต่อจาก build_site.js · ไม่ commit เข้า repo (ภาพเปลี่ยนทุก 15 นาที ประวัติ git จะโต)
//   ภาพที่เว็บเรามีแล้วดึงจากเว็บเราเอง → ต้นทางโดนถามแค่รายการ 1 ครั้ง + ภาพใหม่
//   ต้นทางล้ม = คงภาพชุดเดิมที่ยังไม่เกิน KEEP ชม. พร้อม err
// ใช้: node scripts/sync_radar.js [--out _site/data/radar]   ทดสอบในเครื่องกับ serve.js 8000: --out data/radar (อยู่ใน .gitignore)
// Longdo Weather (25 ธ.ค. 69 แหล่งหลัก): ไม่ดึงภาพมาฝาก (ข้อกำหนดของเขา) — ตรวจคีย์กับรายการภาพทุก ~15 นาที แล้วใส่ lk ใน index.json ให้เบราว์เซอร์เรียกตรง · ใช้ไม่ได้ = lde
// env LONGDO_KEY (Repository variable — คีย์ฝั่งหน้าเว็บ มองเห็นได้อยู่แล้ว · ไม่ตั้ง = ไม่ใช้ Longdo), TMD_RADAR (ฐาน URL ต้นทาง), SITE_URL
'use strict';
const fs = require('fs'), path = require('path');
const R = require('./lib/radar'), { readPNG, palettePNG } = require('./lib/png');
const ROOT = path.join(__dirname, '..'), ai = process.argv.indexOf('--out');
const OUT = ai > 0 ? path.resolve(process.argv[ai + 1]) : path.join(ROOT, '_site', 'data', 'radar');
const BASE = process.env.TMD_RADAR || 'https://weather.tmd.go.th/composite/', SITE = (process.env.SITE_URL || 'https://takiang71.github.io/fire-map-dpky/') + 'data/radar/';
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)';
const N = 13, KEEP = 6 * 36e5; /* 13 ภาพ = 3 ชม. */

async function get(u, t = 20e3) {
  const r = await fetch(u, { headers: { 'User-Agent': UA }, cache: 'no-store', signal: AbortSignal.timeout(t) });
  if (!r.ok) throw new Error('HTTP ' + r.status + (r.headers.get('cf-mitigated') ? ' (Cloudflare ของต้นทางปฏิเสธ)' : ''));
  return r;
}
const list = async () => { const L = R.parseList(await (await get(BASE + 'images_composite.list')).text()); if (!L.length) throw new Error('อ่าน images_composite.list ไม่ได้ (รูปแบบเปลี่ยน?)'); return L };
const isPNG = b => b.length > 100 && b.readUInt32BE(0) === 0x89504e47;
const save = (t, b) => fs.writeFileSync(path.join(OUT, t + '.png'), b);
async function reuse(t) { /* ภาพที่เคยแปลงแล้ว: ในโฟลเดอร์ผล หรือบนเว็บเรา */
  if (fs.existsSync(path.join(OUT, t + '.png'))) return true;
  try { const b = Buffer.from(await (await get(SITE + t + '.png')).arrayBuffer()); if (!isPNG(b)) return false; save(t, b); return true } catch (e) { return false }
}
async function longdo(old, now = Date.now()) {
  const raw = process.env.LONGDO_KEY || '', key = R.okKey(raw); if (!raw.trim()) return {};
  if (!key) return { lde: 'LONGDO_KEY ผิดรูปแบบ' };
  if (old && old.lk === key && new Date(now).getUTCMinutes() % 15 >= 5) return { lk: key }; /* ผ่านแล้ว = ตรวจซ้ำราว 1 ใน 3 รอบ ประหยัดโควตา */
  const r = {};
  try {
    const q = await fetch(R.LONGDO + '?key=' + encodeURIComponent(key), { headers: { 'User-Agent': UA, Referer: 'https://takiang71.github.io/fire-map-dpky/' }, cache: 'no-store', signal: AbortSignal.timeout(20e3) });
    r.status = q.status; if (q.ok) r.last = R.lgLast(await q.json(), now);
  } catch (e) { r.status = 0; r.err = String(e.cause && e.cause.code || e.name || 'error') }
  return R.lgState(key, r, old, now);
}
async function fresh(x) {
  const b = Buffer.from(await (await get(BASE + 'images/' + x.f, 40e3)).arrayBuffer()), p = readPNG(b), q = R.toPal(p.rgba);
  return q ? palettePNG(p.w, p.h, q.px, q.pal, q.alpha) : b;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let old = null; try { old = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')) } catch (e) { try { old = await (await get(SITE + 'index.json?t=' + Date.now())).json() } catch (e2) { } }
  const lg = await longdo(old);
  const had = new Set(old && old.f || []), ok = []; let err = null, nNew = 0;
  try {
    const L = (await list()).slice(-N), got = [];
    for (const x of L) {
      if (had.has(x.t) && await reuse(x.t)) { ok.push(x.t); continue }
      try { got.push([x.t, await fresh(x)]) } catch (e) { err = `ภาพ ${x.t}: ${e.message}` }
    }
    /* ต้นทางหมุนชื่อไฟล์ระหว่างที่ดึง = เวลาอาจไม่ตรงภาพ → ทิ้งภาพที่เพิ่งดึง รอรอบหน้า */
    if (got.length) {
      const L2 = new Map((await list()).map(x => [x.t, x.f]));
      if (L.every(x => L2.get(x.t) === x.f)) for (const [t, b] of got) { save(t, b); ok.push(t); nNew++ }
      else err = 'ต้นทางเปลี่ยนชุดภาพระหว่างดึง — ลองใหม่รอบหน้า';
    }
  } catch (e) { err = String(e.cause && e.cause.code || e.message) }
  if (err) for (const t of had) if (!ok.includes(t) && Date.now() - R.ms(t) < KEEP && await reuse(t)) ok.push(t);
  const f = ok.sort().slice(-N), o = { src: 'กรมอุตุนิยมวิทยา ' + BASE, upd: new Date().toISOString(), last: f.at(-1) || null, c: R.COORDS, f, ...lg };
  if (err) { o.err = err.slice(0, 200); o.since = old && old.err && old.since || o.upd }
  for (const n of fs.readdirSync(OUT)) if (/^\d{12}\.png$/.test(n) && !f.includes(n.slice(0, 12))) fs.unlinkSync(path.join(OUT, n));
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(o));
  console.log(`เรดาร์กรมอุตุฯ: ${f.length} ภาพ (ใหม่ ${nNew}) ล่าสุด ${o.last || '-'} UTC${err ? ' · ' + err : ''}`);
  console.log('Longdo: ' + (lg.lk ? 'ใช้ได้' : lg.lde || 'ยังไม่ตั้ง LONGDO_KEY'));
  if (lg.lde) console.log('::warning title=longdo::' + lg.lde);
  if (err) console.log('::warning title=radar::' + o.err);
})().catch(e => { console.error('sync_radar:', e.message); process.exit(1) });
