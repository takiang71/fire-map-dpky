// ค่าปกติของดัชนีน้ำในดิน SWI (Copernicus, Metop ASCAT 0.1°) รายพื้นที่อนุรักษ์ → data/swi/norm.json (ผู้ใช้สั่ง 21 ธ.ค. 69)
// ต้องมีคีย์ CDSE_S3_KEY / CDSE_S3_SECRET → รันบน Actions (.github/workflows/swinorm.yml) · อ่านเฉพาะแผ่นของไฟล์ที่คลุมกลุ่มป่า (Range) ไม่ดึงทั้งไฟล์
// ทุกวันตั้งแต่ 2007-01-01 ถึงสิ้นปีฐาน (ค่าเริ่มต้น = ปีที่แล้ว) · ค่ารายวันเก็บที่ SWIN_CACHE (Actions เก็บด้วย actions/cache) รันซ้ำดึงเฉพาะที่ยังไม่มี
// คิดแบบเดียวกับหน้าเว็บ: ค่าที่จุดกลางพิกเซล z6 ในแนวเขต แทรกเชิงเส้นสองทางจากช่อง 0.1° (lmwAt)
// ใช้: node scripts/build_swi_norm.js [ปีสุดท้ายของฐาน] [--budget นาที]   (env CDSE_OD / CDSE_S3 ทดสอบ)
const fs = require('fs'), path = require('path');
const W = require('./lib/swi'), L = require('./lib/lsmnorm');
const OD = process.env.CDSE_OD || 'https://catalogue.dataspace.copernicus.eu', S3 = process.env.CDSE_S3 || 'https://eodata.dataspace.copernicus.eu';
const KEY = (process.env.CDSE_S3_KEY || '').trim(), SEC = (process.env.CDSE_S3_SECRET || '').trim(), CI = !!process.env.GITHUB_ACTIONS;
const A = process.argv.slice(2), bi = A.indexOf('--budget'), BUDGET = bi >= 0 ? +A[bi + 1] * 6e4 : Infinity, END = +(A.find(x => /^\d{4}$/.test(x)) || new Date().getUTCFullYear() - 1);
const Z = 6, PAR = +(process.env.SWIN_PAR || 6), FROM = +(process.env.SWIN_FROM || 2007);
const CACHE = process.env.SWIN_CACHE || path.join(__dirname, '..', '.cache', 'swi_norm.json'), OUT = process.env.SWIN_OUT || path.join(__dirname, '..', 'data', 'swi', 'norm.json');
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)';
async function retry(f) { for (let k = 0; ; k++) try { return await f() } catch (e) { if (e.stop || k === 3) throw e; await new Promise(r => setTimeout(r, 3e3 * (k + 1))) } }
const getS3 = (p, a, n) => retry(async () => {
  const u = new URL(S3 + p), h = { host: u.host, 'x-amz-content-sha256': 'UNSIGNED-PAYLOAD', 'x-amz-date': new Date().toISOString().replace(/[-:]|\.\d{3}/g, '') };
  const { host, ...send } = h;
  const r = await fetch(u, { headers: { ...send, Range: `bytes=${a}-${a + n - 1}`, Authorization: W.sign({ key: KEY, secret: SEC, region: 'default', uri: u.pathname, h }), 'User-Agent': UA }, signal: AbortSignal.timeout(60e3) });
  if (r.status === 403 || r.status === 401) { const e = new Error(`S3 HTTP ${r.status} — ตรวจ Secrets CDSE_S3_KEY/CDSE_S3_SECRET`); e.stop = true; throw e }
  if (r.status !== 206 && r.status !== 200) throw new Error('S3 HTTP ' + r.status);
  const b = Buffer.from(await r.arrayBuffer()); return r.status === 200 ? b.subarray(a, a + n) : b;
});
const odata = (y, skip) => OD + '/odata/v1/Products?$filter=' + encodeURIComponent(`Collection/Name eq 'CLMS' and Attributes/OData.CSC.StringAttribute/any(att:att/Name eq 'datasetIdentifier' and att/OData.CSC.StringAttribute/Value eq '${W.DSID}') and ContentDate/Start ge ${y - 1}-12-31T00:00:00.000Z and ContentDate/Start lt ${y}-12-31T00:00:00.000Z and endswith(Name,'_cog')`) + `&$orderby=${encodeURIComponent('ContentDate/Start asc')}&$top=500&$skip=${skip}`;

(async () => {
  if (!KEY || !SEC) return console.log((CI ? '::notice title=swi norm::' : '') + 'ยังไม่ได้ตั้ง CDSE_S3_KEY / CDSE_S3_SECRET — ข้าม');
  const t0 = Date.now(), Ar = L.areaPixels(L.loadCons(), Z), n = 256 * 2 ** Z;
  /* กรอบที่ต้องอ่าน = กรอบพิกเซลทั้งหมด + ขอบ 0.2° (แทรกค่าใช้ช่องข้างเคียง) */
  let box = { w: 1e9, e: -1e9, s: 1e9, n: -1e9 };
  for (const k in Ar.P) for (const [x, y] of Ar.P[k]) { const lo = L.lon(x + .5, n), la = L.lat(y + .5, n); box = { w: Math.min(box.w, lo), e: Math.max(box.e, lo), s: Math.min(box.s, la), n: Math.max(box.n, la) } }
  box = { w: box.w - .2, e: box.e + .2, s: box.s - .2, n: box.n + .2 };
  console.log(`พิกเซล z${Z}:`, Object.entries(Ar.P).map(([k, v]) => k + ' ' + v.length).join(' · '), '· กรอบ', JSON.stringify(box));
  let S = {}; try { S = JSON.parse(fs.readFileSync(CACHE, 'utf8')) } catch (e) { }
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  const save = () => fs.writeFileSync(CACHE, JSON.stringify(S));
  /* รายการไฟล์ทีละปี (OData ไม่ต้องล็อกอิน) */
  const Q = [];
  for (let y = FROM; y <= END; y++) {
    const yl = []; for (let sk = 0; ; sk += 500) { const j = await retry(async () => { const r = await fetch(odata(y, sk), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60e3) }); if (!r.ok) throw new Error('OData HTTP ' + r.status); return r.json() }); yl.push(...(j.value || [])); if ((j.value || []).length < 500) break }
    const list = W.parseList({ value: yl }).filter(x => x.d.startsWith(y + '-'));
    for (const x of list) if (!(x.d in S)) Q.push(x);
    console.log(`${y}: ${list.length} วัน · ต้องดึง ${list.filter(x => !(x.d in S)).length}`);
  }
  let done = 0, bad = [], last = Date.now(), stop = false;
  const work = async () => {
    for (let x; !stop && (x = Q.shift());) {
      if (Date.now() - t0 > BUDGET) { stop = true; break }
      try {
        const o = {};
        for (const T of W.TS) { const G = await W.readTiff8Win((a, m) => getS3(x.f(T), a, m), box); o[T] = L.compact(L.dayStat(Ar.P, (X, Y) => L.swiAt(G, G.v, L.lon(X + .5, n), L.lat(Y + .5, n)))) }
        S[x.d] = o; done++;
      } catch (e) { if (e.stop) { stop = true; throw e } bad.push(x.d + ': ' + e.message) }
      if (Date.now() - last > 60e3) { last = Date.now(); save(); console.log(`${done} วัน · ${x.d} · เหลือ ${Q.length} · ${((Date.now() - t0) / 6e4).toFixed(0)} นาที`) }
    }
  };
  try { await Promise.all(Array.from({ length: PAR }, work)) } finally { save() }
  if (bad.length) console.log((CI ? '::warning title=swi norm::' : '! ') + `ดึงไม่ได้ ${bad.length} วัน · ${bad.slice(0, 3).join(' · ')}`);
  if (Q.length || stop) { console.log((CI ? '::notice title=swi norm::' : '') + `หมดเวลา: ได้แล้ว ${Object.keys(S).length} วัน เหลือ ${Q.length} — รันซ้ำเพื่อทำต่อ (ยังไม่เขียน norm.json)`); return }
  const days = Object.keys(S).filter(d => d < `${END + 1}-01-01`).sort();
  const N = Object.fromEntries(W.TS.map(T => [T, L.norms(Object.fromEntries(days.map(d => [d, S[d][T]])), { half: 7, minCov: .5, minN: 20, dp: 0 })]));
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ v: 1, src: 'Copernicus CLMS ' + W.DSID + ' · พิกเซล z6 ในแนวเขต แทรกค่าจากช่อง 0.1°', from: days[0], to: days[days.length - 1], years: new Set(days.map(d => d.slice(0, 4))).size, days: days.length, half: 7, upd: new Date().toISOString(), n: N }));
  console.log(`เขียน ${OUT}: ${days.length} วัน ${days[0]} – ${days[days.length - 1]} · ตัวอย่าง T=20 all 20 ธ.ค. =`, JSON.stringify(N[20].all[L.doy('2024-12-20')]));
})().catch(e => { console.error((CI ? '::error title=swi norm::' : '') + e.message); process.exitCode = 1 /* ไม่ใช้ process.exit: Windows ล้มเมื่อยังมี fetch ค้าง */ });
