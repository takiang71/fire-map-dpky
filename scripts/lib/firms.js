// NASA FIRMS (VIIRS 375 ม. ชุดเดียวกับ API ไทย) — แหล่งสำรองเมื่อ API ไทยขัดข้อง และใช้ตรวจย้อนหลัง
//  - recent(): ไฟล์ CSV 7 วันล่าสุดแบบสาธารณะ (ไม่ต้องใช้ key)
//  - area(sat, d0, d1): ย้อนหลังได้ทั้งหมด ต้องมี MAP_KEY (env FIRMS_KEY หรือไฟล์ .firms_key ที่รากโปรเจกต์ — ignore ไว้แล้ว)
//    เลือกชุด NRT ถ้าครอบช่วงวัน ไม่งั้นใช้ SP (ชุดผ่านการตรวจแล้ว) ตาม /api/data_availability
//  วันที่/เวลาแปลงเป็นเวลาไทยแบบเดียวกับ API ไทย (d = วันนับจาก 1970-01-01, t = HHMM)
const fs = require('fs'), path = require('path');
const { where, watchAt } = require('./area');
const { admIndex } = require('./burnsum');

const ROOT = path.join(__dirname, '..', '..');
const BASE = process.env.FIRMS_BASE || 'https://firms.modaps.eosdis.nasa.gov'; /* FIRMS_BASE = เซิร์ฟเวอร์จำลองในเทสต์ (test/firms_audit.test.js) */
const BOX = [100.5, 13, 103.9, 15.2]; // กรอบกลุ่มป่า (ตะวันตก ใต้ ตะวันออก เหนือ)
const PUB = { SNPP: 'suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2', NOAA20: 'noaa-20-viirs-c2/csv/J1_VIIRS_C2', NOAA21: 'noaa-21-viirs-c2/csv/J2_VIIRS_C2' };
const SRC = { SNPP: 'VIIRS_SNPP', NOAA20: 'VIIRS_NOAA20', NOAA21: 'VIIRS_NOAA21' };
const isoOf = d => new Date(d * 864e5).toISOString().slice(0, 10);
const dayOf = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;

function key() {
  if (process.env.FIRMS_KEY) return process.env.FIRMS_KEY.trim();
  try { return fs.readFileSync(path.join(ROOT, '.firms_key'), 'utf8').trim() || null } catch (e) { return null }
}

// โควตา MAP_KEY 5,000 หน่วย/10 นาที คิดตามขนาดคำขอ (ตรวจทั้งปีงบ ~540 คำขอเกินโควตา) — เกินแล้ว FIRMS ตอบ "Invalid MAP_KEY"
// จึงเช็ก mapkey_status แล้วรอจนโควตาคืน (สูงสุด ~12 นาที) ก่อนลองใหม่
async function waitQuota(k, log) {
  for (let i = 0; i < 13; i++) {
    const s = await fetch(`${BASE}/mapserver/mapkey_status/?MAP_KEY=${k}`).then(r => r.json()).catch(() => null);
    if (!s || s.current_transactions == null) return false; // คีย์ผิดจริง
    if (s.current_transactions < s.transaction_limit * 0.9) return true;
    if (i === 0) (log || console.log)(`FIRMS ใช้โควตาครบ (${s.current_transactions}/${s.transaction_limit}) รอโควตาคืน…`);
    await new Promise(r => setTimeout(r, 60e3));
  }
  return false;
}

async function get(url, label, log) {
  for (let k = 1; ; k++) try {
    const r = await fetch(url, { signal: AbortSignal.timeout(180e3) });
    const t = await r.text();
    // เกินโควตา: FIRMS ตอบ "Invalid MAP_KEY" หรือ HTTP 400 "Exceeding allowed transaction limit" (พบ 11 พ.ย. 69 ตอนดึงย้อนหลังสองงานพร้อมกัน)
    if (/Invalid MAP_KEY|Exceeding allowed transaction limit/i.test(t) && key() && await waitQuota(key(), log)) { k--; continue }
    if (!r.ok || /^(Invalid|Error)/i.test(t)) throw new Error(`HTTP ${r.status} ${t.slice(0, 80).trim()}`);
    return t;
  } catch (e) {
    if (k >= 3) throw new Error(`${label}: ${e.message}`);
    await new Promise(r => setTimeout(r, 3000 * k));
  }
}

// CSV → จุดในแนวเขต (รูปแบบเดียวกับ fetchDay ใน sync_hotspots.js + src:'firms')
let ADM;
// stat (ไม่บังคับ) = { since: ms, n: {}, ok(sat, ms) ไม่บังคับ = นับเฉพาะรอบที่สนใจ (lib/passgap.js) } → นับจุดของดาวเทียมนี้ในกรอบ BOX ที่สแกนตั้งแต่ since ทั้งในและนอกแนวเขต (ใช้ตัดสินว่า API ไทยขาดดาวเทียมนี้จริง)
function parse(text, sat, stat) {
  if (ADM === undefined) ADM = admIndex();
  const L = text.split('\n'), h = L[0].split(','), c = n => h.indexOf(n), out = [];
  const iLa = c('latitude'), iLo = c('longitude'), iD = c('acq_date'), iT = c('acq_time'), iC = c('confidence');
  if (stat) stat.n[sat] = stat.n[sat] || 0;
  for (const l of L.slice(1)) {
    const v = l.split(','); if (v.length < h.length) continue;
    const la = +v[iLa], lo = +v[iLo]; if (!(lo > BOX[0] && lo < BOX[2] && la > BOX[1] && la < BOX[3])) continue;
    const tt = v[iT].padStart(4, '0'), utc = Date.parse(`${v[iD]}T${tt.slice(0, 2)}:${tt.slice(2, 4)}:00Z`);
    if (stat && utc >= stat.since && (!stat.ok || stat.ok(sat, utc))) stat.n[sat]++;
    const w = where(lo, la), wa = watchAt(lo, la); if (!w && !wa) continue;
    const x = new Date(utc + 7 * 36e5), a = ADM && ADM(lo, la);
    const cf = { n: 'nominal', l: 'low', h: 'high' }[v[iC]] || v[iC].trim();
    const r = { d: Math.floor(x / 864e5), t: x.getUTCHours() * 100 + x.getUTCMinutes(), la: Math.round(la * 1e5), lo: Math.round(lo * 1e5), sat, cf,
      pv: a ? a.p : 'ไม่ระบุ', am: a ? a.a : 'ไม่ระบุ', tm: a ? a.t : 'ไม่ระบุ', ...(w || {}), ...(wa ? { wa } : {}), src: 'firms' };
    r.uid = `firms|${r.d}|${r.t}|${r.la}|${r.lo}|${sat}`; out.push(r);
  }
  return out;
}

// sats = ดาวเทียมที่ต้องการ (ค่าเริ่มต้นทุกดวง) · stat ดู parse() · FIRMS_PUB = ปลายทางแทน (ทดสอบกับเซิร์ฟเวอร์จำลอง)
async function recent(sats = Object.keys(PUB), stat) {
  const out = [], base = process.env.FIRMS_PUB || `${BASE}/data/active_fire`;
  for (const sat of sats) if (PUB[sat]) out.push(...parse(await get(`${base}/${PUB[sat]}_SouthEast_Asia_7d.csv`, 'FIRMS ' + sat), sat, stat));
  return out;
}

// ช่วงวันที่ (UTC) ที่แต่ละชุดมีข้อมูล
let AV;
async function avail(k) {
  if (AV) return AV;
  AV = {};
  for (const l of (await get(`${BASE}/api/data_availability/csv/${k}/ALL`, 'FIRMS availability')).split('\n').slice(1)) {
    const [id, a, b] = l.split(','); if (id && a && b) AV[id.trim()] = [dayOf(a.trim()), dayOf(b.trim())];
  }
  return AV;
}

// วันไทย d0..d1 ของดาวเทียมหนึ่ง (วันไทย d = UTC d-1 17:00 ถึง d 17:00 จึงขอ UTC d0-1 .. d1)
// sp = true → เลือกชุด SP (ผ่านการตรวจ) ก่อน NRT — ใช้กับข้อมูลย้อนหลัง (NRT ของ NOAA-21 ย้อนถึง 17 ม.ค. 67 แต่ขาดบางรอบ เช่น 6 มี.ค. 67 มี 0 จุด SP มี 7)
// API ขอได้ครั้งละ ≤5 วัน UTC นับจาก DATE ไปข้างหน้า · ตัดช่วงตามรอยต่อ SP/NRT (เช่น SP ถึง 31 ก.ค. 69, NRT ตั้งแต่ 1 ส.ค. 69)
async function area(sat, d0, d1, log = () => {}, sp = false) {
  const k = key(); if (!k) throw new Error('ไม่มี FIRMS_KEY');
  const A = await avail(k), out = [];
  for (let u = d0 - 1; u <= d1;) {
    const id = (sp ? ['_SP', '_NRT'] : ['_NRT', '_SP']).map(x => SRC[sat] + x).find(i => A[i] && A[i][0] <= u && A[i][1] >= u);
    if (!id) { log(`FIRMS ไม่มีข้อมูล ${sat} ${isoOf(u)} (UTC)`); u++; continue }
    const e = Math.min(d1, u + 4, A[id][1]);
    const t = await get(`${BASE}/api/area/csv/${k}/${id}/${BOX.join(',')}/${e - u + 1}/${isoOf(u)}`, `FIRMS ${id} ${isoOf(u)}`, log);
    out.push(...parse(t, sat).filter(r => r.d >= d0 && r.d <= d1).map(r => (r.fid = id, r)));
    u = e + 1;
  }
  return out;
}

// จุดเดียวกัน: ดาวเทียมเดียวกัน วันเดียวกัน เวลาต่าง ≤10 นาที ห่าง <400 (หน่วย 1e-5 องศา ~440 ม.) — เกณฑ์เดียวกับการจับคู่ dnp
const mins = t => Math.floor(t / 100) * 60 + t % 100;
const same = (a, b, lim = 400) => a.d === b.d && a.sat === b.sat && Math.abs(mins(a.t) - mins(b.t)) <= 10 && Math.hypot(a.la - b.la, a.lo - b.lo) < lim;

// จับคู่หนึ่งต่อหนึ่ง (คู่ที่ใกล้สุดก่อน แบบเดียวกับ dnp) → [Set ดัชนีที่จับได้ใน A, Set ใน B, Map A→B]
function match(A, B, lim) {
  const P = [];
  A.forEach((a, i) => B.forEach((b, j) => { if (same(a, b, lim)) P.push([Math.hypot(a.la - b.la, a.lo - b.lo), i, j]) }));
  const uA = new Set(), uB = new Set(), m = new Map();
  for (const [, i, j] of P.sort((x, y) => x[0] - y[0])) if (!uA.has(i) && !uB.has(j)) { uA.add(i); uB.add(j); m.set(i, j) }
  return [uA, uB, m];
}

// จุด FIRMS ในที่เก็บที่ต้องลบเมื่อ API ไทยตอบดาวเทียมนั้นในวันนั้นแล้ว · จุดที่ตั้งใจเติม (fill, scripts/firms_fill.js) ลบเฉพาะเมื่อ API ส่งจุดเดียวกันมา
// sats = Set ดาวเทียมที่ API ตอบในวันนั้น (undefined = ไม่ได้ดึงวันนั้น) · recs = จุดทั้งหมดในที่เก็บ
// scans (ไม่บังคับ) = [[ดาวเทียม, ms], …] ที่ API ตอบในวันนั้น → ดาวเทียมมีแต่ขาดรอบของจุดนี้ = ยังไม่ลบ (เช่นรอบบ่าย 28 ธ.ค. 69, lib/passgap.js)
const scanMs = r => r.d * 864e5 + (Math.floor(r.t / 100) - 7) * 36e5 + r.t % 100 * 6e4;
const stale = (r, sats, recs, scans) => r.src === 'firms' && !!sats && sats.has(r.sat) && (!scans || !!r.fill || scans.some(([s, ms]) => s === r.sat && Math.abs(ms - scanMs(r)) <= 6e5)) && (!r.fill || recs.some(o => o.src !== 'firms' && same(o, r)));

// จุดใน F (FIRMS) ที่ B (ที่เก็บ) ไม่มีจริง: จับคู่เกณฑ์ปกติก่อน แล้วจับที่เหลือทั้งสองฝั่งด้วยเกณฑ์หลวม 550 หน่วย (~600 ม.)
// เพราะชุด SP คำนวณพิกัดใหม่ บางจุดขยับ ~450 ม. (24 ธ.ค. 67, 15 ก.พ. 68) — ไม่กันไว้จะเติมไฟเดียวกันซ้ำ → { add, near }
function missing(F, B) {
  const [f, b] = match(F, B), F1 = F.filter((r, i) => !f.has(i)), B1 = B.filter((r, i) => !b.has(i)), [n] = match(F1, B1, 550);
  return { add: F1.filter((r, i) => !n.has(i)), near: F1.filter((r, i) => n.has(i)), pair: f.size };
}

module.exports = { key, recent, area, same, match, missing, stale, isoOf, dayOf };
