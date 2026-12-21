// ดัชนีน้ำในดิน SWI (Copernicus Land Monitoring Service, Metop ASCAT, 0.1°, รายวัน รุ่น 4) — ผู้ใช้สั่ง 19 ธ.ค. 69
// ฟังก์ชันบริสุทธิ์: ลายเซ็น S3 (SigV4), อ่าน GeoTIFF uint8 แบนด์เดียวทั้งไฟล์ (ไทล์หรือแถบ), ตัดกรอบประเทศไทย, รายการไฟล์ใน OData
const crypto = require('crypto'), zlib = require('zlib');
const { parseHeader } = require('./cog'), { lzw } = require('./tiff');
// กรอบประเทศไทย: ขอบซ้าย/บนตรงเส้นตาราง 0.1° · ช่องแรก = มุมตะวันตกเฉียงเหนือ
const G = { x0: 97, y0: 21, d: .1, nx: 90, ny: 160 };
// T = ค่าคงที่เวลา (วัน) ของตัวกรอง SWI: น้อย = ดินตื้นตอบสนองเร็ว มาก = ดินลึกเปลี่ยนช้า
const TS = [5, 20, 60];
const DSID = 'swi_global_12.5km_daily_v4';
const sha = s => crypto.createHash('sha256').update(s).digest('hex'), hm = (k, s) => crypto.createHmac('sha256', k).update(s).digest();

// หัวข้อ Authorization ของ AWS Signature V4 (GET ไม่มี query) · h = หัวข้อที่ลงลายเซ็น (ต้องมี host, x-amz-date, x-amz-content-sha256)
function sign({ key, secret, region, uri, h }) {
  const L = Object.entries(h).map(([k, v]) => [k.toLowerCase(), String(v).trim()]).sort((a, b) => a[0] < b[0] ? -1 : 1), H = Object.fromEntries(L);
  const names = L.map(x => x[0]).join(';'), dt = H['x-amz-date'], day = dt.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`;
  const canon = ['GET', uri, '', ...L.map(([k, v]) => k + ':' + v), '', names, H['x-amz-content-sha256']].join('\n');
  const k = ['' + region, 's3', 'aws4_request'].reduce((a, s) => hm(a, s), hm('AWS4' + secret, day));
  return `AWS4-HMAC-SHA256 Credential=${key}/${scope},SignedHeaders=${names},Signature=${hm(k, ['AWS4-HMAC-SHA256', dt, scope, sha(canon)].join('\n')).toString('hex')}`;
}

// GeoTIFF uint8 แบนด์เดียว พิกัดภูมิศาสตร์ → {w,h,x0,y0 (ขอบซ้าย/บน),d,v: Uint8Array}
function readTiff8(b) {
  const { T, val } = parseHeader(b), one = (t, def) => T[t] ? val(T[t])[0] : def;
  const w = one(256), h = one(257), comp = one(259, 1), pred = one(317, 1), sc = T[33550] && val(T[33550]), tie = T[33922] && val(T[33922]);
  if (one(258, 8) !== 8 || one(277, 1) !== 1) throw new Error('รองรับเฉพาะ uint8 แบนด์เดียว');
  if (pred !== 1 && pred !== 2) throw new Error('ไม่รองรับ predictor ' + pred);
  if (!sc || !tie) throw new Error('ไม่มีพิกัดใน TIFF');
  const til = !!T[322], tw = til ? one(322) : w, th = til ? one(323) : one(278, h), off = val(T[til ? 324 : 273]), cnt = val(T[til ? 325 : 279]), nx = Math.ceil(w / tw), v = new Uint8Array(w * h).fill(255);
  const un = r => comp === 1 ? r : comp === 5 ? lzw(r) : comp === 8 || comp === 32946 ? zlib.inflateSync(r) : comp === 50000 && zlib.zstdDecompressSync ? zlib.zstdDecompressSync(r) : (() => { throw new Error('ไม่รองรับการบีบอัดแบบ ' + comp) })();
  off.forEach((o, i) => {
    if (!cnt[i]) return; /* แผ่นว่าง = ไม่มีค่า */
    const X = i % nx * tw, Y = Math.floor(i / nx) * th, d = Buffer.from(un(b.subarray(o, o + cnt[i]))), rows = Math.min(th, h - Y), cols = Math.min(tw, w - X);
    if (d.length < rows * tw) throw new Error('แผ่นข้อมูลใน TIFF ไม่ครบ');
    for (let r = 0; r < rows; r++) { const p = r * tw; if (pred === 2) for (let x = 1; x < tw; x++) d[p + x] = (d[p + x] + d[p + x - 1]) & 255; for (let x = 0; x < cols; x++) v[(Y + r) * w + X + x] = d[p + x] }
  });
  return { w, h, d: sc[0], x0: tie[3] - tie[0] * sc[0], y0: tie[4] + tie[1] * sc[1], v };
}

// อ่านเฉพาะแผ่นที่คลุมกรอบ box {w,s,e,n} (องศา) ผ่าน get(ออฟเซ็ต, จำนวนไบต์) → Buffer — ใช้กับค่าปกติย้อนหลัง (build_swi_norm.js) ไม่ต้องดึงทั้งไฟล์
// คืน {x0,y0 (ขอบซ้าย/บนของกริดที่ตัด),d,nx,ny,v: Uint8Array ค่า×2, >200 = ไม่มีค่า}
async function readTiff8Win(get, box, head = 16384) {
  let b = await get(0, head), H;
  for (;;) { try { H = parseHeader(b); break } catch (e) { if (!/ยาวเกิน/.test(e.message) || b.length >= 1 << 22) throw e; b = await get(0, b.length * 4) } }
  const { T, val } = H, arr = async t => H.inl(t) ? val(t) : val(t, await get(t.at, H.bytes(t)), t.at), one = async (t, def) => T[t] ? (await arr(T[t]))[0] : def;
  const w = await one(256), h = await one(257), comp = await one(259, 1), pred = await one(317, 1), sc = await arr(T[33550]), tie = await arr(T[33922]);
  if (await one(258, 8) !== 8 || await one(277, 1) !== 1) throw new Error('รองรับเฉพาะ uint8 แบนด์เดียว');
  const til = !!T[322], tw = til ? await one(322) : w, th = til ? await one(323) : await one(278, h), off = await arr(T[til ? 324 : 273]), cnt = await arr(T[til ? 325 : 279]), ntx = Math.ceil(w / tw);
  const d = sc[0], X0 = tie[3] - tie[0] * d, Y0 = tie[4] + tie[1] * sc[1];
  const fl = x => Math.floor(x + 1e-9) /* 14.9 องศา = (90−14.9)/0.1 = 750.999… */, c0 = Math.max(0, fl((box.w - X0) / d)), c1 = Math.min(w - 1, fl((box.e - X0) / d)), r0 = Math.max(0, fl((Y0 - box.n) / d)), r1 = Math.min(h - 1, fl((Y0 - box.s) / d));
  const nx = c1 - c0 + 1, ny = r1 - r0 + 1, v = new Uint8Array(nx * ny).fill(255);
  for (let ty = Math.floor(r0 / th); ty <= Math.floor(r1 / th); ty++) for (let tx = Math.floor(c0 / tw); tx <= Math.floor(c1 / tw); tx++) {
    const i = ty * ntx + tx; if (!cnt[i]) continue;
    const t = Buffer.from(untile(comp, await get(off[i], cnt[i]))); if (t.length < tw * Math.min(th, h - ty * th)) throw new Error('แผ่นข้อมูลใน TIFF ไม่ครบ');
    for (let r = 0; r < th; r++) {
      const R = ty * th + r; if (R > r1) break; const p = r * tw;
      if (pred === 2) for (let x = 1; x < tw; x++) t[p + x] = (t[p + x] + t[p + x - 1]) & 255;
      if (R < r0) continue;
      for (let x = 0; x < tw; x++) { const C = tx * tw + x; if (C >= c0 && C <= c1) v[(R - r0) * nx + C - c0] = t[p + x] }
    }
  }
  return { x0: X0 + c0 * d, y0: Y0 - r0 * d, d, nx, ny, v };
}
const untile = (comp, r) => comp === 1 ? r : comp === 5 ? lzw(r) : comp === 8 || comp === 32946 ? zlib.inflateSync(r) : comp === 50000 && zlib.zstdDecompressSync ? zlib.zstdDecompressSync(r) : (() => { throw new Error('ไม่รองรับการบีบอัดแบบ ' + comp) })();

// ตัดกรอบประเทศไทย → Uint8Array (ค่า = SWI% × 2, 255 = ไม่มีค่า; 201–254 เป็นรหัสพิเศษของต้นทาง = ไม่มีค่า)
function crop(t) {
  if (Math.abs(t.d - G.d) > 1e-6) throw new Error('ความละเอียดต้นทางเปลี่ยนเป็น ' + t.d);
  const cx = Math.round((G.x0 - t.x0) / t.d), cy = Math.round((t.y0 - G.y0) / t.d), o = new Uint8Array(G.nx * G.ny);
  if (cx < 0 || cy < 0 || cx + G.nx > t.w || cy + G.ny > t.h) throw new Error('ไฟล์ไม่คลุมประเทศไทย');
  for (let j = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++) { const a = t.v[(cy + j) * t.w + cx + i]; o[j * G.nx + i] = a > 200 ? 255 : a }
  return o;
}

const listURL = (base, from, top) => base + '/odata/v1/Products?$filter=' + encodeURIComponent(`Collection/Name eq 'CLMS' and Attributes/OData.CSC.StringAttribute/any(att:att/Name eq 'datasetIdentifier' and att/OData.CSC.StringAttribute/Value eq '${DSID}') and ContentDate/Start ge ${from}T00:00:00.000Z and endswith(Name,'_cog')`) + '&$orderby=' + encodeURIComponent('ContentDate/Start desc') + '&$top=' + top;
// ผล OData → [{d 'YYYY-MM-DD', pub, f(T) → คีย์ S3 ของไฟล์}] ใหม่ก่อน วันละรายการ (ซ้ำ = เผยแพร่ล่าสุด)
function parseList(j) {
  const M = {};
  for (const p of j.value || []) {
    const m = /^c_gls_SWI_((\d{4})(\d\d)(\d\d)\d{4})_(.+)_cog$/.exec(p.Name); if (!m || !p.S3Path || p.Online === false) continue;
    const d = `${m[2]}-${m[3]}-${m[4]}`; if (M[d] && M[d].pub >= p.PublicationDate) continue;
    M[d] = { d, pub: p.PublicationDate, f: T => `${p.S3Path}/c_gls_SWI-SWI${String(T).padStart(3, '0')}_${m[1]}_${m[5]}.tiff` };
  }
  return Object.values(M).sort((a, b) => a.d < b.d ? 1 : -1);
}
module.exports = { G, TS, DSID, sign, readTiff8, readTiff8Win, crop, listURL, parseList };
