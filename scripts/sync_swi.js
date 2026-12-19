// ดึงดัชนีน้ำในดิน SWI รายวันของ Copernicus (CLMS, 0.1°) → data/swi/ (ผู้ใช้สั่ง 19 ธ.ค. 69 "ใช้ Copernicus")
// รายการไฟล์: OData ของ CDSE (ไม่ต้องล็อกอิน) · ตัวไฟล์: S3 eodata ต้องใช้คีย์ฟรีของผู้ใช้ → GitHub Secrets CDSE_S3_KEY / CDSE_S3_SECRET
// ไฟล์ของวันที่ D = สังเกต 12:00 UTC วันก่อน – 12:00 UTC วันที่ D (19:00 น.) เผยแพร่ราว 23:30–24:00 น. ไทยคืนเดียวกัน
//   data/swi/index.json {src, upd, last, pub, grid {x0,y0 ขอบซ้าย/บน,d,nx,ny}, ts [T วัน], days [ใหม่ก่อน]}
//   data/swi/<YYYYMMDD>.json {d, v:{<T>: base64 Uint8 ค่า×2, 255 = ไม่มีค่า, แถวเหนือ→ใต้}}
// เก็บ KEEP วัน · ครั้งแรกเติมย้อนหลังให้ครบเอง · ไม่มีคีย์ = จบเฉยๆ (exit 0)
// ใช้: node scripts/sync_swi.js   (env CDSE_OD / CDSE_S3 ทดสอบ, SWI_DIR โฟลเดอร์ผล, SWI_NOW จำลองเวลา)
const fs = require('fs'), path = require('path');
const W = require('./lib/swi');
const DIR = process.env.SWI_DIR || path.join(__dirname, '..', 'data', 'swi'), IDX = path.join(DIR, 'index.json');
const OD = process.env.CDSE_OD || 'https://catalogue.dataspace.copernicus.eu', S3 = process.env.CDSE_S3 || 'https://eodata.dataspace.copernicus.eu';
const KEY = (process.env.CDSE_S3_KEY || '').trim(), SEC = (process.env.CDSE_S3_SECRET || '').trim();
const KEEP = 40, PAR = 4, NOW = process.env.SWI_NOW ? Date.parse(process.env.SWI_NOW) : Date.now();
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)', CI = !!process.env.GITHUB_ACTIONS;
const fileOf = d => path.join(DIR, d.replace(/-/g, '') + '.json');
async function retry(f) { for (let k = 0; ; k++) try { return await f() } catch (e) { if (e.stop || k === 2) throw e; await new Promise(r => setTimeout(r, 3e3 * (k + 1))) } }
const getS3 = p => retry(async () => {
  const u = new URL(S3 + p), h = { host: u.host, 'x-amz-content-sha256': 'UNSIGNED-PAYLOAD', 'x-amz-date': new Date().toISOString().replace(/[-:]|\.\d{3}/g, '') };
  const { host, ...send } = h;
  const r = await fetch(u, { headers: { ...send, Authorization: W.sign({ key: KEY, secret: SEC, region: 'default', uri: u.pathname, h }), 'User-Agent': UA }, signal: AbortSignal.timeout(60e3) });
  if (!r.ok) { const c = /<Code>(\w+)/.exec(await r.text()), e = new Error(`S3 HTTP ${r.status} ${c ? c[1] : ''}` + (r.status === 403 ? ' — ตรวจ Secrets CDSE_S3_KEY/CDSE_S3_SECRET (ผิดหรือหมดอายุ)' : '')); e.stop = r.status === 403; throw e }
  return Buffer.from(await r.arrayBuffer());
});
(async () => {
  if (!KEY || !SEC) return console.log((CI ? '::notice title=sync_swi::' : '') + 'ยังไม่ได้ตั้ง CDSE_S3_KEY / CDSE_S3_SECRET — ข้าม SWI');
  fs.mkdirSync(DIR, { recursive: true });
  const from = new Date(NOW - (KEEP + 1) * 864e5).toISOString().slice(0, 10);
  const list = W.parseList(await retry(async () => { const r = await fetch(W.listURL(OD, from, 100), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60e3) }); if (!r.ok) throw new Error('OData HTTP ' + r.status); return r.json() })).slice(0, KEEP);
  if (!list.length) throw new Error('OData ไม่มีไฟล์ SWI ใน ' + KEEP + ' วัน — ต้นทางอาจเปลี่ยนชื่อชุดข้อมูล');
  const Q = list.filter(x => !fs.existsSync(fileOf(x.d))), bad = []; let n = 0;
  const work = async () => {
    for (let x; (x = Q.shift());) try {
      const v = {}; for (const T of W.TS) { const o = W.crop(W.readTiff8(await getS3(x.f(T)))); if (o.filter(a => a < 255).length < o.length * .2) throw new Error('ค่าว่างผิดปกติ T=' + T); v[T] = Buffer.from(o).toString('base64') }
      fs.writeFileSync(fileOf(x.d), JSON.stringify({ d: x.d, v })); n++;
    } catch (e) { if (e.stop) { Q.length = 0; throw e } bad.push(x.d + ': ' + e.message) }
  };
  await Promise.all(Array.from({ length: PAR }, work));
  const days = list.filter(x => fs.existsSync(fileOf(x.d)));
  if (bad.length) console.log((CI ? '::warning title=sync_swi::' : '! ') + `ดึงไม่ได้ ${bad.length} วัน · ${bad[0]}`);
  if (!days.length) throw new Error('ไม่ได้ข้อมูลเลย');
  if (!n) return console.log('SWI ไม่มีวันใหม่ · ล่าสุด', days[0].d);
  const keep = new Set(days.map(x => path.basename(fileOf(x.d))));
  for (const f of fs.readdirSync(DIR)) if (/^\d{8}\.json$/.test(f) && !keep.has(f)) fs.unlinkSync(path.join(DIR, f));
  fs.writeFileSync(IDX, JSON.stringify({ src: 'Copernicus Land Monitoring Service — Soil Water Index 0.1° daily V4 (Metop ASCAT)', upd: new Date(NOW).toISOString(), last: days[0].d, pub: days[0].pub, grid: W.G, ts: W.TS, days: days.map(x => x.d) }));
  console.log(`SWI ใหม่ ${n} วัน · มี ${days.length} วัน · ล่าสุด ${days[0].d}`);
})().catch(e => { console.error('sync_swi:', e.message); if (CI) console.log('::error title=sync_swi::' + String(e.message).slice(0, 300)); process.exitCode = 1 });
