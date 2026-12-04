// วันแล้งต่อเนื่อง (CDD — Consecutive Dry Days) ของกรมอุตุนิยมวิทยา: ถอดภาพ GIF รายวันเป็นตารางระดับ (ผู้ใช้ขอ 4 ธ.ค. 69)
// ต้นทาง http://www.arcims.tmd.go.th/dailydata/DryDays.php → ภาพ AUTORUN/GIFMAP3hrs/DrySpellDDMMYY.gif (320×650, ค.ศ. 2 หลัก)
//   นิยามของกรมอุตุฯ (DetaiDryDays.html): จำนวนวันที่ฝนรายวัน < 3 มม. ติดต่อกัน ถึงวันที่ในชื่อไฟล์ · ภาพออก ~09:10 น. ของวันถัดไป · มีย้อนหลังถึง ม.ค. 2564
// ภาพเป็นแผนที่ไล่สีตามช่วง 15 ระดับ (ป้าย 0 1 2 5 7 10 15 20 25 30 35 40 50 60 100 = ค่าต่ำสุดของช่วง) ไม่มีพิกัดแนบ:
//   พิกัด = ละติจูด/ลองจิจูดตรง (equirectangular) หาจากกรอบสี่เหลี่ยมสถานีบนภาพ 79 จุด เทียบพิกัดสถานีของ API กรมอุตุฯ (RMS 0.85 px ≈ 2.5 กม.)
//   ตรวจกับภาพปี 2564–2569 แล้วตำแหน่งตรงกันทุกปี · สีในพาเลตแต่ละไฟล์ต่างกันเล็กน้อย (บีบสี GIF) → อ่านสีของแถบคำอธิบายจากภาพทุกครั้ง
const { readGIF } = require('./gif');
const GA = 36.2537, GB = -3521.629, GC = -36.3554, GD = 806.190; /* x = GA·lon + GB, y = GC·lat + GD (กลางพิกเซล) */
const LB = [0, 1, 2, 5, 7, 10, 15, 20, 25, 30, 35, 40, 50, 60, 100];
/* สีมาตรฐานของระดับ 0…14 (ตามแถบคำอธิบายในภาพปัจจุบัน) ใช้ระบายบนเว็บ */
const COL = ['#006300', '#317b00', '#42a500', '#63d600', '#cee700', '#e7f700', '#ffff00', '#ffde00', '#ffbd00', '#ffa500', '#ff8400', '#ff6300', '#ff4200', '#d60000', '#b50000'];
/* กรอบที่ตัดเก็บ: ทั้งประเทศไทย (x 5–311, y 58–607) */
const X0 = 5, Y0 = 58, NX = 307, NY = 550;
const GRID = { x0: +((X0 - GB) / GA).toFixed(5), y0: +((Y0 - GD) / GC).toFixed(5), dx: +(1 / GA).toFixed(6), dy: +(1 / GC).toFixed(6), nx: NX, ny: NY };
const MK = ['ff0000', '008400', '0000ff']; /* สีกรอบสถานี */
const hex = c => c.map(v => v.toString(16).padStart(2, '0')).join('');

function legend(g) { // แถบคำอธิบาย 15 ช่อง (บนลงล่าง = ระดับ 14…0) → {mode: สีที่พบมากสุด, avg: สีเฉลี่ย} ของระดับ 0…14
  const out = [], avg = [];
  for (let k = 0; k < 15; k++) {
    const t = Math.round(360 + k * 14.6), cnt = new Map(), a = [0, 0, 0, 0];
    for (let y = t + 2; y <= t + 11; y++) for (let x = 252; x <= 265; x++) {
      const i = g.idx[y * g.w + x], c = g.pal[i]; if (c[0] + c[1] + c[2] < 60) continue;
      cnt.set(i, (cnt.get(i) || 0) + 1); a[0] += c[0]; a[1] += c[1]; a[2] += c[2]; a[3]++;
    }
    const best = [...cnt].sort((a, b) => b[1] - a[1])[0];
    if (!best) throw new Error('อ่านแถบคำอธิบายช่อง ' + k + ' ไม่ได้');
    out[14 - k] = g.pal[best[0]]; avg[14 - k] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]];
  }
  return { mode: out, avg };
}

/* ถอด GIF → {cls: Uint8Array NX*NY, mg: [[ระดับต่ำ, ระดับสูง]…] ระดับที่สีซ้ำกันในภาพ, leg, fill, n}
   ค่าใน cls: 0–14 = ระดับ · 20+k = ช่วงรวมที่เริ่มจากระดับ k (สีของระดับ k…hi ในภาพเหมือนกันจนแยกไม่ได้) · 255 = ไม่มีข้อมูล */
function decode(buf) {
  const g = readGIF(buf);
  if (g.w !== 320 || g.h !== 650) throw new Error(`ขนาดภาพเปลี่ยน ${g.w}×${g.h} (เดิม 320×650) — ต้องหาพิกัดใหม่`);
  const L = legend(g), U = 254, N = 255, lh = L.mode.map(hex);
  /* ระดับติดกันที่สีเฉลี่ยในแถบคำอธิบายแทบเท่ากัน (ภาพบีบสีจนเหลือสีเดียว — พบราว 1 ใน 10 วัน มักเป็น 10–14 กับ 15–19 วัน) = ช่วงรวม */
  const lo = [...Array(15).keys()];
  for (let k = 1; k < 15; k++) if (Math.hypot(...L.avg[k].map((v, i) => v - L.avg[k - 1][i])) < 8) lo[k] = lo[k - 1];
  const mg = []; for (let k = 0; k < 15; k++) if (lo[k] !== k) { const m = mg.find(x => x[0] === lo[k]); if (m) m[1] = k; else mg.push([lo[k], k]) }
  const code = k => mg.some(m => m[0] === lo[k]) ? 20 + lo[k] : k;
  const at = (x, y) => g.idx[y * g.w + x];
  /* ภาพบีบสีแบบ dither (จุดสีต่างกันวางสลับ) และบางวันสีเหลืองหลายระดับถูกรวมเป็นสีเดียวในพาเลต → อ่านทีละพิกเซลไม่ได้
     จึงใช้สีเฉลี่ย 5×5 ของพิกเซลที่เป็นสีแผนที่ (ไม่นับขาว/เส้นเขต/ตัวอักษร/กรอบสถานี) เทียบสีเฉลี่ยของแถบคำอธิบายในภาพเดียวกัน
     (ตรวจกับภาพกลางเดือน 69 ภาพ ปี 2564–2569: แถบคำอธิบายจัดระดับตัวเองถูก ยกเว้นคู่ที่สีซ้ำ — ใช้สีมาตรฐาน COL ผิด 23/1035)
     ชนิดพิกเซล: 0 = สีแผนที่ · N = ขาว (ไม่มีข้อมูล) · U = อื่นๆ (เส้นเขต ตัวอักษร กรอบสถานี — เติมจากรอบข้างภายหลัง) */
  const CR = COL.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  const near = c => { let b = -1, bd = 1e9; CR.forEach((l, k) => { const d = (c[0] - l[0]) ** 2 + (c[1] - l[1]) ** 2 + (c[2] - l[2]) ** 2; if (d < bd) { bd = d; b = k } }); return [b, bd] };
  const kind = g.pal.map(c => {
    if (c[0] > 230 && c[1] > 230 && c[2] > 230) return N;
    if (MK.includes(hex(c)) && !lh.includes(hex(c))) return U; /* สีกรอบสถานี (ซ้อนกันจนหาเป็นกรอบไม่เจอ) — ยกเว้นปีที่สีตรงกับแถบคำอธิบาย */
    return near(c)[1] <= 70 * 70 ? 0 : U;
  });
  const W = g.w, K = new Uint8Array(W * g.h);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < W; x++) K[y * W + x] = (x >= 245 && y >= 355 && y <= 585) || (x < 70 && y > 580) || y < 56 ? N : kind[g.idx[y * W + x]];
  /* กรอบสถานี 3×3 (ขอบ 8 พิกเซลสีเดียวกัน กลางต่างสี) → U */
  const mk = g.pal.map(c => MK.includes(hex(c)));
  for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < W - 1; x++) {
    const c = at(x - 1, y - 1); if (!mk[c] || at(x, y) === c) continue;
    let ok = true; for (const [dx, dy] of [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) if (at(x + dx, y + dy) !== c) { ok = false; break }
    if (ok) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) K[(y + dy) * W + x + dx] = U;
  }
  const cls = new Uint8Array(NX * NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i, y = Y0 + j, k0 = K[y * W + x];
    if (k0) { cls[j * NX + i] = k0; continue }
    let r = 0, gg = 0, b = 0, n = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= g.h || K[yy * W + xx]) continue;
      const c = g.pal[g.idx[yy * W + xx]]; r += c[0]; gg += c[1]; b += c[2]; n++;
    }
    const c = [r / n, gg / n, b / n]; let bk = 0, bd = 1e9;
    L.avg.forEach((l, k) => { const d = (c[0] - l[0]) ** 2 + (c[1] - l[1]) ** 2 + (c[2] - l[2]) ** 2; if (d < bd) { bd = d; bk = k } });
    cls[j * NX + i] = code(bk);
  }
  /* เติมช่องไม่ทราบด้วยระดับที่พบมากที่สุดใน 8 ช่องรอบข้าง (สูงสุด 6 รอบ) · ที่เหลือ = ไม่มีข้อมูล */
  let fill = 0;
  for (let pass = 0; pass < 6; pass++) {
    const upd = [];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      if (cls[j * NX + i] !== U) continue;
      const c = new Uint8Array(35); let best = -1, bn = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const ii = i + dx, jj = j + dy; if (ii < 0 || jj < 0 || ii >= NX || jj >= NY) continue;
        const v = cls[jj * NX + ii]; if (v < 35 && ++c[v] > bn) { bn = c[v]; best = v }
      }
      if (best >= 0) upd.push(j * NX + i, best);
    }
    if (!upd.length) break;
    for (let k = 0; k < upd.length; k += 2) cls[upd[k]] = upd[k + 1];
    fill += upd.length / 2;
  }
  let n = 0; for (let p = 0; p < cls.length; p++) { if (cls[p] === U) cls[p] = N; if (cls[p] < 35) n++ }
  return { cls, mg, leg: lh, fill, n };
}

/* ตารางเป็นข้อความ 1 ตัวอักษร/ช่อง: a–o = ระดับ 0–14 · A–O = ช่วงรวมที่เริ่มจากระดับนั้น · . = ไม่มีข้อมูล */
const enc = cls => Array.from(cls, v => v < 15 ? String.fromCharCode(97 + v) : v < 35 ? String.fromCharCode(45 + v) : '.').join('');
const dec = s => Uint8Array.from(s, ch => ch === '.' ? 255 : ch >= 'a' ? ch.charCodeAt(0) - 97 : ch.charCodeAt(0) - 45);
const low = v => v < 15 ? v : v < 35 ? v - 20 : -1; /* ระดับต่ำสุดของช่อง */
const high = (v, mg) => v < 15 ? v : v < 35 ? ((mg || []).find(m => m[0] === v - 20) || [0, v - 20])[1] : -1;
const cell = (lon, lat) => { const i = Math.round((lon - GRID.x0) / GRID.dx), j = Math.round((lat - GRID.y0) / GRID.dy); return i < 0 || j < 0 || i >= NX || j >= NY ? -1 : j * NX + i };
const label = (v, mg) => { const a = low(v), b = high(v, mg); return a < 0 ? 'ไม่มีข้อมูล' : b === 14 ? LB[a] + ' วันขึ้นไป' : a === b && a <= 1 ? LB[a] + ' วัน' : `${LB[a]}–${LB[b + 1] - 1} วัน` };

/* ชื่อไฟล์ต้นทางของวันที่ (YYYY-MM-DD) */
const fileOf = d => `DrySpell${d.slice(8, 10)}${d.slice(5, 7)}${d.slice(2, 4)}.gif`;

/* สถิติรายพื้นที่: [มัธยฐาน, สูงสุด] เป็นค่าต่ำสุดของช่วง (วัน — ช่วงรวมใช้ค่าต่ำสุดของระดับแรก) — จุดกลางพิกเซลในแนวเขต (lib/area.js where) */
const AR = [['กลุ่มป่าฯ', null], ['เขาใหญ่', 'อุทยานแห่งชาติเขาใหญ่'], ['ทับลาน', 'อุทยานแห่งชาติทับลาน'], ['ปางสีดา', 'อุทยานแห่งชาติปางสีดา'], ['ตาพระยา', 'อุทยานแห่งชาติตาพระยา']];
let AP = null;
function areaCells() {
  if (AP) return AP;
  const { where } = require('./area');
  AP = AR.map(() => []);
  for (let j = 0; j < NY; j++) { const la = GRID.y0 + j * GRID.dy; if (la < 13.7 || la > 14.8) continue;
    for (let i = 0; i < NX; i++) { const lo = GRID.x0 + i * GRID.dx; if (lo < 100.8 || lo > 103.3) continue;
      const w = where(lo, la); if (!w || w.ar === 'นอกพื้นที่อนุรักษ์') continue;
      AP[0].push(j * NX + i); const k = AR.findIndex(a => a[1] === w.ar); if (k > 0) AP[k].push(j * NX + i) } }
  return AP;
}
function areaStats(cls) {
  return areaCells().map(P => { const v = P.map(p => low(cls[p])).filter(k => k >= 0).sort((a, b) => a - b); return v.length ? [LB[v[v.length >> 1]], LB[v[v.length - 1]]] : null });
}
/* จำนวนวันแล้งรายสถานี: DryDay.xls ของกรมอุตุฯ (AUTORUN/RAINRT/, เขียนทับทุกวัน ~09:00 น., ไม่มีวันที่ในไฟล์)
   แถวแรก STN_LONG | STN_LAT | DryDays | STNCODE → [{code, lon, lat, n}] · ตรวจหัวตารางกันรูปแบบเปลี่ยน */
function stations(rows) {
  const h = (rows[0] || []).map(x => String(x).trim().toUpperCase()), ix = k => h.indexOf(k);
  const io = ix('STN_LONG'), ia = ix('STN_LAT'), id = ix('DRYDAYS'), ic = ix('STNCODE');
  if ([io, ia, id, ic].some(i => i < 0)) throw new Error('หัวตาราง DryDay.xls เปลี่ยน: ' + h.join(' | '));
  const out = [];
  for (const r of rows.slice(1)) {
    const lon = +r[io], lat = +r[ia], n = r[id], code = String(r[ic]).replace(/.0+$/, '').trim();
    if (!code || !(lon > 90 && lon < 110 && lat > 4 && lat < 22) || n === '' || !(+n >= 0) || +n > 400) continue;
    out.push({ code, lon: +lon.toFixed(4), lat: +lat.toFixed(4), n: Math.round(+n) });
  }
  return out;
}

module.exports = { stations, decode, enc, dec, low, high, cell, label, fileOf, areaStats, areaCells, GRID, LB, COL, AR };
