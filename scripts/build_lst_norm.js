// ค่าปกติของอุณหภูมิผิวดินกลางวัน (VIIRS NOAA-20, NASA GIBS) รายพื้นที่อนุรักษ์ → data/lst_norm.json (ผู้ใช้สั่ง 21 ธ.ค. 69)
// รันมือบนเครื่อง (GIBS ไม่ต้องใช้คีย์): node scripts/build_lst_norm.js [ปีสุดท้ายของฐาน]   ค่าเริ่มต้น = ปีที่แล้ว
// ดึงทุกวันตั้งแต่ 2018-01-05 (วันแรกของชุดใน GIBS) ถึงสิ้นปีฐาน · ค่ารายวันเก็บที่ LST_CACHE (ค่าเริ่มต้น D:/cache/lsmnorm/lst.json) รันซ้ำดึงเฉพาะวันที่ยังไม่มี
// คิดแบบเดียวกับหน้าเว็บ: ไทล์ z7 → สีใกล้สุดในตารางสี MODIS_Land_Surface_Temp (K) → °C · พิกเซลโปร่งใส (เมฆ) = ไม่มีค่า
const fs = require('fs'), path = require('path');
const L = require('./lib/lsmnorm'), { readPNG } = require('./lib/png');
const G = 'https://gibs.earthdata.nasa.gov/', ID = 'VIIRS_NOAA20_Land_Surface_Temp_Day', Z = 7, PAR = 4;
const END = +(process.argv[2] || new Date().getUTCFullYear() - 1), FROM = '2018-01-05';
const CACHE = process.env.LST_CACHE || 'D:/cache/lsmnorm/lst.json', OUT = path.join(__dirname, '..', 'data', 'lst_norm.json');
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)';
const get = async (u, k = 0) => { try { const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60e3) }); if (r.status === 404 || r.status === 400) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()) } catch (e) { if (k >= 3) throw e; await new Promise(r => setTimeout(r, 4e3 * (k + 1))); return get(u, k + 1) } };

(async () => {
  const CM = L.parseColormap((await get(G + 'colormaps/v1.3/MODIS_Land_Surface_Temp.xml')).toString());
  const A = L.areaPixels(L.loadCons(), Z), T = []; for (let y = A.ty0; y <= A.ty1; y++) for (let x = A.tx0; x <= A.tx1; x++) T.push([x, y]);
  console.log(`พิกเซล z${Z}:`, Object.entries(A.P).map(([k, v]) => k + ' ' + v.length).join(' · '), `· ไทล์ ${T.length} แผ่น/วัน`);
  let S = {}; try { S = JSON.parse(fs.readFileSync(CACHE, 'utf8')) } catch (e) { }
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  const days = []; for (let t = Date.parse(FROM); t < Date.UTC(END + 1, 0, 1); t += 864e5) { const d = new Date(t).toISOString().slice(0, 10); if (!(d in S)) days.push(d) }
  console.log(`ต้องดึง ${days.length} วัน (มีแล้ว ${Object.keys(S).length})`);
  let n = 0, t0 = Date.now(), last = Date.now();
  const save = () => fs.writeFileSync(CACHE, JSON.stringify(S));
  const work = async () => {
    for (let d; (d = days.shift());) {
      const tiles = {}; let any = false;
      for (const [x, y] of T) { const b = await get(`${G}wmts/epsg3857/best/${ID}/default/${d}/GoogleMapsCompatible_Level${Z}/${Z}/${y}/${x}.png`); if (b) { tiles[x + ',' + y] = readPNG(b).rgba; any = true } }
      if (!any) { S[d] = null; n++; continue }   /* ไม่มีภาพวันนั้น (ช่องว่างของชุด) */
      const val = (X, Y) => { const p = tiles[(X >> 8) + ',' + (Y >> 8)]; if (!p) return NaN; const j = ((Y & 255) * 256 + (X & 255)) * 4; return p[j + 3] < 128 ? NaN : L.nearest(CM, p[j], p[j + 1], p[j + 2]) - 273.15 };
      S[d] = L.compact(L.dayStat(A.P, val)); n++;
      if (Date.now() - last > 60e3) { last = Date.now(); save(); console.log(`${n} วัน · ${d} · ${((Date.now() - t0) / n / 1e3).toFixed(2)} วิ/วัน · เหลือ ${days.length}`) }
    }
  };
  await Promise.all(Array.from({ length: PAR }, work)); save();
  const ser = Object.fromEntries(Object.entries(S).filter(([d, v]) => v && d < `${END + 1}-01-01`));
  const N = L.norms(ser, { half: 7, minCov: .5, minN: 20, dp: 1 });
  const yrs = [...new Set(Object.keys(ser).map(d => d.slice(0, 4)))].sort();
  fs.writeFileSync(OUT, JSON.stringify({ v: 1, src: 'NASA GIBS ' + ID + ' (VJ121) ค่าอ่านจากสี · พิกเซล z7 ในแนวเขต', from: Object.keys(ser).sort()[0], to: Object.keys(ser).sort().pop(), years: yrs.length, days: Object.keys(ser).length, half: 7, minCov: .5, upd: new Date().toISOString(), n: N }));
  console.log(`เขียน ${OUT}: ${Object.keys(ser).length} วัน ${yrs[0]}–${yrs[yrs.length - 1]} · ตัวอย่าง all 20 ธ.ค. =`, JSON.stringify(N.all[L.doy('2024-12-20')]));
})().catch(e => { console.error(e); process.exit(1) });
