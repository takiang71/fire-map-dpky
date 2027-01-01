// F3 รายงานประจำเดือนอัตโนมัติ — workflow sync (วันที่ 1–3 ของเดือน เวลาไทย) สร้างรายงานเดือนก่อน → reports/<ปี พ.ศ.>-<เดือน>.html + .pdf + reports/index.json
// build_site.js คัดลอกโฟลเดอร์ reports/ → _site/reports/ · telegram_notify.js / line_notify.js ส่งลิงก์เมื่อมีรายงานใหม่ (scripts/lib/mrep.js)
// ใช้:
//   (ระดับอันตรายไฟป่ารายวันสะสมโดย scripts/sync_dnpfwi.js → data/dfr/daily.json — FDRS กรมอุทยานฯ แทน TFDRS ตั้งแต่ 2 ธ.ค. 69 · --acc ไม่ทำอะไรแล้ว)
//   node scripts/monthly_report.js                  วันที่ 1–3 ของเดือนและยังไม่มีรายงานเดือนก่อน = สร้าง (ไม่ใช่ช่วงนั้น/มีแล้ว = ข้าม)
//   node scripts/monthly_report.js --month 2026-10  สร้าง/สร้างทับเดือนที่ระบุ (ค.ศ.) · --no-pdf = ไม่เปิด Chrome · RM_NOW = จำลองเวลา (ms)
// ตัวเลข (ไม่รวม ขสป.ดงใหญ่ (สบอ.7) ตามค่าเริ่มต้นของหน้าเว็บ — กติกา dyAS):
//   ตัวชี้วัดกรมอุทยานฯ = hdata (Excel) ของปีงบที่มีข้อมูล · ปีงบที่ยังไม่มี Excel = adata ดาวเทียมตัวชี้วัด (SNPP → NOAA-20 ตั้งแต่ 2 พ.ย. 69) แบบเดียวกับ hdFill/fyNow
//   ทุกดาวเทียม = adata · พื้นที่เผาไหม้ = รอบ 7 วันของตามรอยเผา (data/burn/index.json) ที่กึ่งกลางรอบอยู่ในเดือน 
//   การดับไฟ = ชุดเดียวกับการ์ด "ไฟป่าที่ตรวจพบ" บนเว็บ (1 ม.ค. 70 ผู้ใช้สั่ง): Excel อส. + แบบรับแจ้งเหตุ กรมอุทยานฯ (dnpform.json) + บันทึกผ่านเว็บ (reports.json) → scripts/lib/fxrows.js
//     ดึงจากเว็บไม่ได้: โหมดอัตโนมัติวันที่ 1–2 = ไม่สร้าง รอรอบถัดไป · วันที่ 3 หรือ --month = สร้างพร้อมคำเตือนว่าตัวเลขไม่ครบ
//   ขสป.ดงใหญ่ (สบอ.7) = แถวสีเทา "ไม่นับรวม" ใต้แถวรวมในตารางเดียวกับ สบอ.1 + แผนที่สีเทา ไม่รวมในยอดใดๆ (1 ม.ค. 70 ผู้ใช้สั่ง)
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const { block } = require('./lib/area'), FXR = require('./lib/fxrows');
const DEV = (require('./lib/area').html.match(/const RPT_DEV=`<div class="dv">([^`]*?)<\/div>`/) || [])[1] || ''; /* เครดิตผู้พัฒนา ข้อความเดียวกับท้ายรายงานบนเว็บ */
const ROOT = path.join(__dirname, '..'), RD = process.env.RM_DIR || path.join(ROOT, 'reports'), DAILY = path.join(ROOT, 'data', 'dfr', 'daily.json');
const SITE = process.env.SITE_URL || 'https://takiang71.github.io/fire-map-dpky/';
const A0 = process.argv.slice(2), arg = k => { const i = A0.indexOf(k); return i >= 0 ? A0[i + 1] : null };
const NOW = +process.env.RM_NOW || Date.now();
const MTH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const MTS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const IND_SW = Date.UTC(2026, 10, 2) / 864e5, indSat = d => d < IND_SW ? 'SNPP' : 'NOAA20';
const fyOf = d => { const t = new Date(d * 864e5); return t.getUTCFullYear() + 543 + (t.getUTCMonth() >= 9 ? 1 : 0) };
const iso = d => new Date(d * 864e5).toISOString().slice(0, 10);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nf = v => (+v || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }), nf1 = v => (+v || 0).toLocaleString('en-US', { maximumFractionDigits: 1 });
const dy = (ar, st) => /ดงใหญ่/.test(ar || '') || ((!ar || ar === 'นอกพื้นที่อนุรักษ์') && /ดงใหญ่/.test(st || ''));
const arS = a => String(a || 'นอกพื้นที่อนุรักษ์').replace(/^อุทยานแห่งชาติ/, 'อช.').replace(/^เขตรักษาพันธุ์สัตว์ป่า/, 'ขสป.').replace(/^(เตรียมประกาศเป็น)?เขตห้ามล่าสัตว์ป่า/, 'ขหล.');
const stS = s => !s || s === 'ไม่มี' ? 'ไม่มีสถานีฯ รับผิดชอบ' : String(s).replace(/^สถานีควบคุมไฟป่า/, 'สถานีฯ ');
const dPct = (c, p) => !p ? (c ? 'ใหม่' : '–') : c === p ? 'เท่าเดิม' : `${c > p ? '▲' : '▼'} ${Math.abs(Math.round((c - p) / p * 100))}%`;

// ---------- (เดิม: เก็บ FWI รายวันของ TFDRS — เลิก 2 ธ.ค. 69 · sync_dnpfwi.js สะสม data/dfr/daily.json เอง) ----------
function acc() { console.log('--acc: ไม่ต้องทำแล้ว (data/dfr/daily.json สะสมโดย sync_dnpfwi.js)') }

// ---------- ข้อมูล ----------
function data() {
  const H = JSON.parse(block('hdata')[1]), A = JSON.parse(block('adata')[1]), G = JSON.parse(block('geo')[1]);
  let X = null; try { X = JSON.parse(block('fxdata')[1]) } catch (e) { }
  const hdA = H.r.map(r => ({ d: r[0], la: r[2] / 1e5, lo: r[3] / 1e5, ar: H.ar[r[7]], st: H.st[r[10]], tm: H.tm[r[6]], sat: 'SNPP' }));
  const adA = A.r.map(r => ({ d: r[0], la: r[2] / 1e5, lo: r[3] / 1e5, ar: A.ar[r[9]], st: A.st[r[10]], tm: A.tm[r[8]], sat: A.sat[r[4]] }));
  const hdFY = new Set(H.r.map(r => fyOf(r[0])));
  // ตัวชี้วัด: ปีงบที่มี Excel = hdata · ไม่มี = adata ดาวเทียมตัวชี้วัดของวันนั้น · set(true) = เฉพาะ ขสป.ดงใหญ่, set(false) = สบอ.1
  const set = k => {
    const hd = hdA.filter(x => dy(x.ar, x.st) === k), ad = adA.filter(x => dy(x.ar, x.st) === k);
    const ind = (d0, d1) => { const out = []; for (let fy = fyOf(d0); fy <= fyOf(d1); fy++) { const src = hdFY.has(fy) ? hd : ad.filter(x => x.sat === indSat(x.d)); out.push(...src.filter(x => x.d >= d0 && x.d <= d1 && fyOf(x.d) === fy)) } return out };
    return { ad, ind };
  };
  const indSrc = fy => hdFY.has(fy) ? 'Excel กรมอุทยานฯ' : 'API ไทย/NASA FIRMS ดาวเทียมตัวชี้วัด (ยังไม่มี Excel ของปีงบนี้)';
  return { ...set(false), dy: set(true), G, X, indSrc, aTo: A.to };
}

function svgMap(G, pts, ipts, dpts) {
  const W = 760, isD = f => /ดงใหญ่/.test(f.properties.name), cons = G.cons.features.filter(f => !isD(f)).concat(G.cons.features.filter(isD)), all = []; /* ดงใหญ่ท้ายสุด = ไม่ใช้สีของ สบอ.1 */
  const rings = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]);
  cons.forEach(f => rings(f).forEach(r => r.forEach(c => all.push(c))));
  const lo0 = Math.min(...all.map(c => c[0])), lo1 = Math.max(...all.map(c => c[0])), la0 = Math.min(...all.map(c => c[1])), la1 = Math.max(...all.map(c => c[1]));
  const k = Math.cos((la0 + la1) / 2 * Math.PI / 180), s = (W - 20) / ((lo1 - lo0) * k), Hh = Math.round((la1 - la0) * s + 30);
  const P = c => [10 + (c[0] - lo0) * k * s, 10 + (la1 - c[1]) * s];
  const path = r => { let o = '', last = null; for (const c of r) { const p = P(c); if (last && Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 0.8) continue; o += (o ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); last = p } return o + 'Z' };
  const COL = ['#2e7d32', '#1565c0', '#6a1b9a', '#ef6c00', '#00838f', '#5d4037', '#ad1457'];
  const shp = cons.map((f, i) => isD(f) ? `<path d="${rings(f).map(path).join('')}" fill="#607080" fill-opacity=".14" stroke="#607080" stroke-width="1.2" stroke-linejoin="round"/>` : `<path d="${rings(f).map(path).join('')}" fill="${COL[i % COL.length]}" fill-opacity=".08" stroke="${COL[i % COL.length]}" stroke-width="1.2"/>`);
  const poly = shp.slice(-1).concat(shp.slice(0, -1)).join(''); /* ดงใหญ่อยู่ล่างสุด แนวเขตร่วมเห็นเป็นเส้นของ สบอ.1 เส้นเดียว */
  const cen = r => { let a = 0, x = 0, y = 0; r.forEach((c, i) => { const n = r[(i + 1) % r.length], k = (c[0] - r[0][0]) * (n[1] - r[0][1]) - (n[0] - r[0][0]) * (c[1] - r[0][1]); a += k; x += k * (c[0] + n[0] + r[0][0]) / 3; y += k * (c[1] + n[1] + r[0][1]) / 3 }); return [Math.abs(a), [x / a, y / a]] };
  /* ป้ายชื่อ: พื้นที่ใหญ่ = กลางพื้นที่ · ดงใหญ่ = เหนือแนวเขต · ขหล. (เล็ก) = ใต้แนวเขต ไม่ให้ทับรูปและจุด */
  const lab = cons.map(f => { const n = f.properties.name, q = rings(f).flat().map(P), ys = q.map(c => c[1]), p = P(rings(f).map(cen).sort((a, b) => b[0] - a[0])[0][1]);
    if (isD(f)) { p[0] = (Math.min(...q.map(c => c[0])) + Math.max(...q.map(c => c[0]))) / 2 + 12; p[1] = Math.min(...ys) - 7 } else if (/ห้ามล่า/.test(n)) p[1] = Math.max(...ys) + 13; else if (/ตาพระยา/.test(n)) p[0] += 28;
    return `<text x="${p[0].toFixed(0)}" y="${p[1].toFixed(0)}" text-anchor="middle">${esc(arS(n))}</text>` }).join('');
  const dot = (x, r, c, o) => { const p = P([x.lo, x.la]); return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}" fill="${c}" ${o || ''}/>` };
  return `<svg viewBox="0 0 ${W} ${Hh}" class="map" role="img" aria-label="แผนที่จุดความร้อน">${poly}<g class="lab">${lab}</g>${dpts.map(x => dot(x, 3, '#607080', 'stroke="#fff" stroke-width=".7"')).join('')}${pts.map(x => dot(x, 2.6, '#ff8a00', 'fill-opacity=".85"')).join('')}${ipts.map(x => dot(x, 3.4, '#d32f2f', 'stroke="#fff" stroke-width=".8"')).join('')}</svg>`;
}
function svgDays(d0, d1, a, b) {
  const n = d1 - d0 + 1, ca = new Array(n).fill(0), cb = new Array(n).fill(0); a.forEach(x => ca[x.d - d0]++); b.forEach(x => cb[x.d - d0]++);
  const mx = Math.max(1, ...ca), W = 760, H = 150, bw = (W - 40) / n;
  let o = `<svg viewBox="0 0 ${W} ${H + 24}" class="bars" role="img" aria-label="จุดความร้อนรายวัน"><line x1="30" y1="${H}" x2="${W - 6}" y2="${H}" stroke="#999"/><text x="26" y="12" text-anchor="end">${mx}</text><text x="26" y="${H}" text-anchor="end">0</text>`;
  for (let i = 0; i < n; i++) {
    const x = 32 + i * bw, h = ca[i] / mx * (H - 10), h2 = cb[i] / mx * (H - 10);
    o += `<rect x="${x.toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${h.toFixed(1)}" fill="#ffb74d"/>`;
    if (cb[i]) o += `<rect x="${x.toFixed(1)}" y="${(H - h2).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${h2.toFixed(1)}" fill="#d32f2f"/>`;
    if (i % 5 === 0 || i === n - 1) o += `<text x="${(x + bw / 2).toFixed(1)}" y="${H + 16}" text-anchor="middle">${i + 1}</text>`;
  }
  return o + '</svg>';
}

// ข้อมูลการดับไฟที่หน้าเว็บใช้อยู่ (ไฟล์เดียวกับที่ผู้ใช้เปิดเห็น) → {df, rep, at} · ไฟล์ใดดึงไม่ได้ = null
async function webFx() {
  const get = async (f, k) => {
    for (let i = 0; ; i++) {
      try { const r = await fetch(SITE + f + '?t=' + Date.now(), { signal: AbortSignal.timeout(20e3) }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); if (!Array.isArray(j[k]) || j.src === 'none') throw new Error('ไม่มีข้อมูล'); return j }
      catch (e) { if (i >= 2) { console.log(f, 'ดึงไม่ได้:', e.message); return null } await new Promise(r => setTimeout(r, 5e3)) }
    }
  };
  const [a, b] = await Promise.all([get('dnpform.json', 'rows'), get('reports.json', 'reports')]);
  return { df: a && a.rows, rep: b && b.reports, at: a && Date.parse(a.generated) || null, ok: !!(a && b) };
}

// สัดส่วนพื้นที่ ขสป.ดงใหญ่ ต่อทั้งกลุ่มป่า (จากแนวเขต) — ใช้หักดงใหญ่ออกจาก FWI "all" ของ sync_dnpfwi.js (สุ่มจุดทุก 0.02° ในพื้นที่อนุรักษ์ = ถ่วงตามพื้นที่)
function dyW(G) {
  const ar = r => Math.abs(r.reduce((a, c, i) => { const n = r[(i + 1) % r.length]; return a + c[0] * n[1] - n[0] * c[1] }, 0) / 2);
  const A = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).reduce((a, p) => a + ar(p[0]) - p.slice(1).reduce((b, h) => b + ar(h), 0), 0);
  let d = 0, t = 0; G.cons.features.forEach(f => { const a = A(f); t += a; if (/ดงใหญ่/.test(f.properties.name)) d += a }); return d / t;
}

function build(m, D, WX) {
  const [y, mo] = m.split('-').map(Number), d0 = Date.UTC(y, mo - 1, 1) / 864e5, d1 = Date.UTC(y, mo, 1) / 864e5 - 1, p0 = Date.UTC(y - 1, mo - 1, 1) / 864e5, p1 = Date.UTC(y - 1, mo, 1) / 864e5 - 1;
  const fy = fyOf(d0), fs0 = Date.UTC(y - (mo >= 10 ? 0 : 1), 9, 1) / 864e5, ps0 = Date.UTC(y - (mo >= 10 ? 1 : 2), 9, 1) / 864e5;
  const id = `${y + 543}-${String(mo).padStart(2, '0')}`, title = `${MTH[mo - 1]} ${y + 543}`;
  const I = D.ind(d0, d1), Ip = D.ind(p0, p1), Ic = D.ind(fs0, d1), Ipc = D.ind(ps0, p1), Al = D.ad.filter(x => x.d >= d0 && x.d <= d1);
  const DI = D.dy.ind(d0, d1), DIp = D.dy.ind(p0, p1), DIc = D.dy.ind(fs0, d1), DIpc = D.dy.ind(ps0, p1), DA = D.dy.ad.filter(x => x.d >= d0 && x.d <= d1); /* ขสป.ดงใหญ่ — แสดงในตารางเดียวกัน ไม่นับรวม */
  const DYL = 'ขสป.ดงใหญ่ (สบอ.7) ไม่นับรวม';
  const partial = D.aTo && D.aTo < iso(d1);
  const cnt = (L, f) => { const o = {}; L.forEach(x => { const k = f(x); o[k] = (o[k] || 0) + 1 }); return o };
  const table = (f, lab) => {
    const a = cnt(I, f), b = cnt(Ip, f), c = cnt(Al, f), e = cnt(Ic, f), g = cnt(Ipc, f), keys = [...new Set([...Object.keys(a), ...Object.keys(b), ...Object.keys(c), ...Object.keys(e), ...Object.keys(g)])].sort((p, q) => (a[q] || 0) - (a[p] || 0) || (e[q] || 0) - (e[p] || 0) || (c[q] || 0) - (c[p] || 0));
    const row = (k, A, B, C, E, G2, cls) => `<tr${cls ? ' class="' + cls + '"' : ''}><td>${esc(k)}</td><td>${nf(A)}</td><td>${nf(B)}</td><td>${dPct(A, B)}</td><td>${nf(C)}</td><td>${nf(E)}</td><td>${nf(G2)}</td><td>${dPct(E, G2)}</td></tr>`;
    return `<table><thead><tr><th rowspan="2">${lab}</th><th colspan="3">ตัวชี้วัดกรมอุทยานฯ เดือนนี้</th><th rowspan="2">ทุกดาวเทียม<br>เดือนนี้</th><th colspan="3">ตัวชี้วัด สะสมปีงบ (ต.ค.–${MTS[mo - 1]})</th></tr><tr><th>${y + 543}</th><th>${y + 542}</th><th>เทียบ</th><th>${fy}</th><th>${fy - 1}</th><th>เทียบ</th></tr></thead><tbody>`
      + keys.map(k => row(lab === 'สถานีควบคุมไฟป่า' ? stS(k) : arS(k), a[k] || 0, b[k] || 0, c[k] || 0, e[k] || 0, g[k] || 0)).join('')
      + row('รวม สบอ.1', I.length, Ip.length, Al.length, Ic.length, Ipc.length, 'sum') + row(DYL, DI.length, DIp.length, DA.length, DIc.length, DIpc.length, 'nc') + '</tbody></table>';
  };
  const satS = L => Object.entries(cnt(L, x => x.sat)).map(([k, v]) => `${{ SNPP: 'SNPP', NOAA20: 'N20', NOAA21: 'N21' }[k] || k} ${v}`).join(' · ');
  const tmTop = Object.entries(cnt(Al, x => x.tm || '-')).sort((a, b) => b[1] - a[1]).slice(0, 10), tmDy = Object.entries(cnt(DA, x => x.tm || '-')).sort((a, b) => b[1] - a[1]);
  // พื้นที่เผาไหม้
  let burn = '<p class="mut">ไม่มีข้อมูลพื้นที่เผาไหม้</p>', dyBurn = null, BP = null, NOB = () => '';
  const OB_MIN = 50; /* % พื้นที่ที่มีภาพเฉลี่ยต่อรอบ ต่ำกว่านี้และได้ 0 ไร่ = แสดง "ไม่มีภาพพอ" ไม่ใช่ 0 */
  try {
    const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'burn', 'index.json'), 'utf8')), dd = s => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) / 864e5;
    BP = (B.periods || []).map(p => { const o = { p, a: dd(p.d0), b: dd(p.d1), c: Math.floor((dd(p.d0) + dd(p.d1)) / 2), t: 0, dy: 0, ob: p.ob }; for (const k in p.ar || {}) { const nm = B.ar[+k] != null ? B.ar[+k] : k; o[/ดงใหญ่/.test(nm) ? 'dy' : 't'] += p.ar[k] } return o });
    const DYI = B.ar.findIndex(n => /ดงใหญ่/.test(n)), obA = (L, i) => { const q = L.filter(o => o.ob); return q.length && q.length === L.length ? q.reduce((a, o) => a + (o.ob[i] || 0), 0) / q.length : null }; /* % พื้นที่ที่มีภาพ เฉลี่ยทุกรอบ · ไม่มีข้อมูล ob = null */
    NOB = (L, v) => { const c = obA(L, DYI); return !v && c != null && c < OB_MIN ? 'ไม่มีภาพพอ' : nf1(v) };
    const PO = BP.filter(o => o.c >= d0 && o.c <= d1), obT = k => obA(PO, k), pcS = c => c == null ? '–' : c > 0 && c < 1 ? '<1%' : Math.round(c) + '%';
    const P = BP.filter(o => o.c >= d0 && o.c <= d1).map(o => o.p);
    const ar = {}; let t = 0; P.forEach(p => { for (const k in p.ar || {}) { const nm = B.ar[+k] != null ? B.ar[+k] : k; if (/ดงใหญ่/.test(nm)) dyBurn = (dyBurn || 0) + p.ar[k]; else { ar[nm] = (ar[nm] || 0) + p.ar[k]; t += p.ar[k] } } });
    if (P.length && dyBurn == null) dyBurn = 0;
    const last = (B.periods || []).slice(-1)[0];
    burn = P.length ? `<p>ตามรอยเผา (GISTDA/สสน.) รอบ 7 วัน ${P.length} รอบ (${P.map(p => `${+p.d0.slice(6)}/${+p.d0.slice(4, 6)}–${+p.d1.slice(6)}/${+p.d1.slice(4, 6)}`).join(', ')}) รวม <b>${nf1(t)} ไร่</b> (ผลรวมรายรอบ พิกเซลที่ไหม้ซ้ำนับซ้ำ)</p><p class="mut">ค่าประมาณจากดาวเทียม ระบบต้นทางยังไม่ได้ประเมินความถูกต้องในพื้นที่ป่า โปรดใช้อย่างระมัดระวัง</p>`
      + (t || dyBurn || PO.some(o => o.ob) ? '<table class="sm"><thead><tr><th>พื้นที่</th><th>เผาไหม้</th><th>มีภาพ</th></tr></thead><tbody>' + B.ar.map((n, i) => [n, i, ar[n] || 0]).filter(x => x[1] && x[1] !== DYI && (x[2] || (obT(x[1]) != null && obT(x[1]) < OB_MIN))).sort((a, b) => b[2] - a[2]).concat([['รวม สบอ.1', -1, t], [DYL, DYI, dyBurn]]).map(([n, i, v]) => { const c = i < 0 ? null : obT(i), no = !v && c != null && c < OB_MIN; return `<tr${i < 0 ? ' class="sum"' : i === DYI ? ' class="nc"' : ''}><td>${esc(i < 0 || i === DYI ? n : arS(n))}</td><td>${no ? 'ไม่มีภาพพอ' : nf1(v) + ' ไร่'}</td><td>${i < 0 ? '' : pcS(c)}</td></tr>` }).join('') + '</tbody></table>' + (PO.every(o => o.ob) ? `<p class="mut">"มีภาพ" = สัดส่วนพื้นที่ที่ดาวเทียมมองเห็นพื้นดินได้ เฉลี่ยต่อรอบ ส่วนที่ไม่มีภาพจะไม่ถูกนับ ตัวเลขไร่จึงอาจต่ำกว่าที่ไหม้จริง · "ไม่มีภาพพอ" = ไม่พบรอยเผา แต่มองเห็นไม่ถึง ${OB_MIN}% จึงสรุปไม่ได้ว่าไม่มีไฟไหม้</p>` : '') : '')
      : `<p class="mut">ยังไม่มีรอบพื้นที่เผาไหม้ที่อยู่ในเดือนนี้ (รอบล่าสุดของต้นทาง ${last ? `${+last.d0.slice(6)} ${MTS[+last.d0.slice(4, 6) - 1]}–${+last.d1.slice(6)} ${MTS[+last.d1.slice(4, 6) - 1]} ${+last.d1.slice(0, 4) + 543}` : '-'})</p>`;
  } catch (e) { }
  // ดับไฟ
  const XA = FXR.rows(D.X, WX.df, WX.rep), inD = (L, a, b) => L.filter(r => r.d >= a && r.d <= b), sumR = L => L.reduce((a, r) => a + r.rai, 0), nr = L => `${nf(L.length)} ครั้ง ${nf1(sumR(L))} ไร่`;
  const X1 = XA.filter(r => !r.dy), Xd = XA.filter(r => r.dy), F = inD(X1, d0, d1), Fp = inD(X1, p0, p1), Fc = inD(X1, fs0, d1), Fpc = inD(X1, ps0, p1), Fd = inD(Xd, d0, d1), Fdp = inD(Xd, p0, p1), Fdc = inD(Xd, fs0, d1), Fdpc = inD(Xd, ps0, p1);
  const miss = WX.ok ? '' : '<p class="warn">⚠ สร้างรายงานขณะดึงข้อมูลการดับไฟจากหน้าเว็บได้ไม่ครบ ตัวเลขการดับไฟในฉบับนี้อาจน้อยกว่าหน้าเว็บ</p>';
  const fxT = (f, lab, nm) => {
    const keys = [...new Set([...F, ...Fc].map(f))], g = (L, k) => L.filter(r => f(r) === k), c2 = L => `<td>${nf(L.length)}</td><td>${nf1(sumR(L))}</td>`;
    keys.sort((a, b) => g(F, b).length - g(F, a).length || sumR(g(F, b)) - sumR(g(F, a)) || g(Fc, b).length - g(Fc, a).length);
    const row = (k, q, cls) => `<tr${cls ? ` class="${cls}"` : ''}><td>${esc(k)}</td>${[F, Fp, Fc, Fpc].map(L => c2(q(L))).join('')}</tr>`;
    return `<table><thead><tr><th rowspan="2">${lab}</th><th colspan="2">${MTS[mo - 1]} ${y + 543}</th><th colspan="2">${MTS[mo - 1]} ${y + 542}</th><th colspan="2">สะสมปีงบ ${fy}</th><th colspan="2">ปีงบ ${fy - 1} ช่วงเดียวกัน</th></tr><tr>${'<th>ครั้ง</th><th>ไร่</th>'.repeat(4)}</tr></thead><tbody>`
      + keys.map(k => row(nm(k), L => g(L, k))).join('') + (() => { const o = [Fp, Fpc].some(L => L.some(r => !keys.includes(f(r)))); return o ? row('อื่นๆ (มีเฉพาะปีก่อน)', L => L.filter(r => !keys.includes(f(r)))) : '' })() + row('รวม สบอ.1', L => L, 'sum') + `<tr class="nc"><td>${DYL}</td>${[Fd, Fdp, Fdc, Fdpc].map(c2).join('')}</tr></tbody></table>`;
  };
  const hm = t => t >= 0 ? ' ' + String(Math.floor(t / 100)).padStart(2, '0') + ':' + String(t % 100).padStart(2, '0') : '', rpS = v => /ดาวเทียม/.test(v) ? 'ดาวเทียม' : /จุดตรวจ/.test(v) ? 'จุดตรวจ/เฝ้าระวัง' : /อส\.อส/.test(v) ? 'เครือข่าย อส.อส.' : String(v || 'ไม่ระบุ').replace(/\s*\(.*\)$/, '');
  const fxList = L => '<table class="ls"><thead><tr><th>วันที่ เวลา</th><th>พื้นที่</th><th>ตำบล/อำเภอ</th><th>หน่วยงาน</th><th>แจ้งจาก</th><th>สาเหตุ</th><th>ไร่</th></tr></thead><tbody>'
    + L.slice().sort((a, b) => a.d - b.d || a.t - b.t).map(r => { const [t, a] = String(r.tm).split('|'), dt = new Date(r.d * 864e5); return `<tr${r.dy ? ' class="nc"' : ''}><td>${dt.getUTCDate()} ${MTS[dt.getUTCMonth()]}${hm(r.t)}</td><td>${esc(arS(r.ar))}${r.dy ? ' (ไม่นับรวม)' : ''}</td><td>ต.${esc(t)} อ.${esc(a)}</td><td>${esc(arS(stS(r.st)))}</td><td>${esc(rpS(r.rp))}</td><td>${esc(r.cs)}</td><td>${nf1(r.rai)}</td></tr>` }).join('') + '</tbody></table>';
  const SN = { xl: 'Excel อส.', df: 'แบบรับแจ้งเหตุไฟป่า กรมอุทยานฯ', vf: 'บันทึกผ่านเว็บ' }, sc = cnt(F, r => r.src);
  const fx = miss + `<p>ดับไฟป่า <b>${nr(F)}</b> (${MTS[mo - 1]} ${y + 542}: ${nr(Fp)}) · สะสมปีงบ ${fy} <b>${nr(Fc)}</b> (ปีก่อนช่วงเดียวกัน ${nr(Fpc)})</p>`
    + (F.length || Fc.length || Fd.length || Fdc.length ? fxT(r => r.ar, 'พื้นที่', arS) + fxT(r => r.st, 'หน่วยงานที่ดำเนินการ', k => arS(stS(k))) : '')
    + (F.length || Fd.length ? `<h3>รายการดับไฟในเดือนนี้</h3>${fxList(F.concat(Fd))}` : '')
    + `<p class="mut">ชุดข้อมูลเดียวกับการ์ด "ไฟป่าที่ตรวจพบ" บนเว็บ${F.length ? ': ' + Object.keys(SN).filter(k => sc[k]).map(k => SN[k] + ' ' + nf(sc[k]) + ' ครั้ง').join(' + ') : ''}${WX.at ? ' · ข้อมูล ณ ' + new Date(WX.at).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' }) + ' น.' : ''} · หน้าเว็บอาจมากกว่านี้เมื่อมีการบันทึกย้อนหลัง</p>`;
  // ผลตรวจสอบจากหน้างาน (F1) เอาออกจากรายงาน 20 พ.ย. 69 (ผู้ใช้ขอ)
  // FWI
  let dyFwi = '', fwi = '<p class="mut">ไม่มีข้อมูลระดับอันตรายไฟป่ารายวันของเดือนนี้ (FDRS กรมอุทยานฯ เริ่มเก็บ 2 ธ.ค. 2569)</p>';
  try { /* ระดับอันตรายไฟป่า FWI ของ FDRS กรมอุทยานฯ (ชั้น 4 ระดับ ไม่มีตัวเลข) — สัดส่วนพื้นที่แต่ละระดับ วันของรอบ · all ในไฟล์รวมดงใหญ่ → หักออกตามสัดส่วนพื้นที่ (dyW) */
    const FD = JSON.parse(fs.readFileSync(DAILY, 'utf8')), ks = Object.keys(FD).filter(k => k >= iso(d0) && k <= iso(d1) && FD[k].all && FD[k].all.FWI);
    if (ks.length) {
      const N = ['ต่ำ', 'ปานกลาง', 'สูง', 'รุนแรง'], w = dyW(D.G), V = k => { const a = FD[k].all.FWI, d = FD[k].dy && FD[k].dy.FWI; return d ? a.map((x, q) => Math.max(0, (x - w * d[q]) / (1 - w))) : a }, avg = (L, g) => [0, 1, 2, 3].map(q => L.reduce((a, k) => a + g(k)[q], 0) / L.length);
      const m = avg(ks, V), hi = ks.filter(k => V(k)[2] + V(k)[3] >= .5).length, kd = ks.filter(k => FD[k].dy && FD[k].dy.FWI), pc = m => N.map((n, q) => n + ' ' + Math.round(m[q] * 100) + '%').join(' · ');
      if (kd.length) dyFwi = pc(avg(kd, k => FD[k].dy.FWI));
      fwi = `<p>ระดับอันตรายไฟป่า FWI (FDRS กรมอุทยานฯ) สัดส่วนพื้นที่เฉลี่ยทั้งเดือน (ไม่รวมดงใหญ่): ${pc(m)} · วันที่พื้นที่ครึ่งหนึ่งขึ้นไปอยู่ระดับสูง/รุนแรง <b>${hi}</b> วัน · มีข้อมูล ${ks.length}/${d1 - d0 + 1} วัน</p>`;
    }
  } catch (e) { }
  if (dyFwi) fwi += `<p class="mut">ขสป.ดงใหญ่ (สบอ.7) ไม่นับรวม: ${dyFwi}</p>`;
  // สรุปสะสมปีงบ (ต.ค. → เดือนของรายงาน) รายเดือน + ปีก่อนช่วงเดียวกัน (1 ม.ค. 70 ผู้ใช้สั่ง)
  const fyBox = (() => {
    const inB = (a, b) => BP && BP.length && BP[0].a <= a + 6 ? BP.filter(o => o.c >= a && o.c <= b) : [], sb = (L, k) => L.length ? L.reduce((x, o) => x + o[k], 0) : null, n0 = v => v == null ? '–' : nf1(v);
    const all = (S, a, b) => S.ad.filter(x => x.d >= a && x.d <= b).length, dTh = d => { const t = new Date(d * 864e5); return `${t.getUTCDate()} ${MTS[t.getUTCMonth()]} ${t.getUTCFullYear() + 543}` };
    const Bc = inB(fs0, d1), bEnd = Bc.length ? Math.max(...Bc.map(o => o.b)) : null, short = bEnd != null && bEnd < d1 && !BP.some(o => o.c > d1), Bp = inB(ps0, p1), len = L => [...new Set(L.map(o => o.b - o.a + 1))].sort((a, b) => a - b).join('/'), difL = Bc.length && Bp.length && len(Bc) !== len(Bp); /* ข้อมูลยังไม่ครบเดือน หรือความยาวรอบต่างกัน (ปี 2568 รอบละ 15 วัน) = แสดงค่า แต่ไม่คิด % */
    const row = (k, v, cls) => `<tr${cls ? ` class="${cls}"` : ''}><td>${esc(k)}</td>${v.map(x => `<td>${x}</td>`).join('')}</tr>`, mr = [];
    for (let t = new Date(fs0 * 864e5); t.getTime() / 864e5 <= d1; t.setUTCMonth(t.getUTCMonth() + 1)) {
      const a = t.getTime() / 864e5, b = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1) / 864e5 - 1, X = inD(X1, a, b), bm = BP ? BP.filter(o => o.c >= a && o.c <= b) : [];
      mr.push(row(`${MTS[t.getUTCMonth()]} ${t.getUTCFullYear() + 543}`, [nf(D.ind(a, b).length), nf(all(D, a, b)), n0(sb(bm, 't')), nf(X.length), nf1(sumR(X))]));
    }
    const cur = [Ic.length, all(D, fs0, d1), sb(Bc, 't'), Fc.length, sumR(Fc)], prv = [Ipc.length, all(D, ps0, p1), sb(Bp, 't'), Fpc.length, sumR(Fpc)], dyv = [DIc.length, all(D.dy, fs0, d1), sb(Bc, 'dy'), Fdc.length, sumR(Fdc)];
    const top = (L, u) => { const c = Object.entries(cnt(L, x => x.ar || 'นอกพื้นที่อนุรักษ์')).sort((a, b) => b[1] - a[1]), q = c.filter(x => x[1] === (c[0] || [])[1]); return q.length && q.length < 4 ? ` มากที่สุดที่ ${q.map(x => esc(arS(x[0]))).join(' และ ')} ${q.length > 1 ? 'แห่งละ ' : ''}${nf(q[0][1])} ${u}` : '' };
    const rg = mo === 10 ? 'ต.ค.' : `ต.ค.–${MTS[mo - 1]}`;
    return `<h2>สรุปสะสมปีงบประมาณ ${fy} (${dTh(fs0)} – ${dTh(d1)})</h2><p>จุดความร้อนตัวชี้วัด <b>${nf(cur[0])} จุด</b> (ปีก่อนช่วงเดียวกัน ${nf(prv[0])} จุด${cur[0] || prv[0] ? ' · ' + dPct(cur[0], prv[0]) : ''})${top(Ic, 'จุด')}<br>ดับไฟป่า <b>${nr(Fc)}</b> (ปีก่อนช่วงเดียวกัน ${nr(Fpc)})${top(Fc, 'ครั้ง')}</p>`
      + `<table><thead><tr><th rowspan="2">เดือน</th><th colspan="2">จุดความร้อน (จุด)</th><th rowspan="2">พื้นที่เผาไหม้<br>(ไร่)</th><th colspan="2">การดับไฟป่า</th></tr><tr><th>ตัวชี้วัด</th><th>ทุกดาวเทียม</th><th>ครั้ง</th><th>ไร่</th></tr></thead><tbody>${mr.join('')}`
      + row(`รวม สบอ.1 (${rg})`, cur.map(n0), 'sum') + row(`ปีงบ ${fy - 1} ช่วงเดียวกัน`, prv.map(n0)) + row('เทียบปีก่อน', cur.map((v, i) => v == null || prv[i] == null || (i === 2 && (short || difL)) ? '–' : dPct(v, prv[i]))) + row(DYL, dyv.map((v, i) => i === 2 && v != null ? NOB(Bc, v) : n0(v)), 'nc') + '</tbody></table>'
      + `<p class="mut">${bEnd != null ? `พื้นที่เผาไหม้นับถึงรอบที่สิ้นสุด ${dTh(bEnd)} เป็นผลรวมรายรอบ (รอบละ ${len(Bc)} วัน${difL ? ` · ปีก่อนรอบละ ${len(Bp)} วัน` : ''})${Bp.length && (short || difL) ? ` ไม่เทียบ % กับปีก่อน เพราะ${[short && 'ข้อมูลปีนี้ยังไม่ครบเดือน', difL && 'ความยาวรอบไม่เท่ากัน'].filter(Boolean).join('และ')}` : ''}${Bc.some(o => o.ob) ? ' · อาจต่ำกว่าที่ไหม้จริง เพราะบางพื้นที่ไม่มีภาพดาวเทียม (ดูหัวข้อพื้นที่เผาไหม้)' : ''} · ` : ''}"ทุกดาวเทียม" ใช้ดูแนวโน้มเท่านั้น เพราะจำนวนดาวเทียมแต่ละปีไม่เท่ากัน</p>`;
  })();
  const html = `<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>รายงานสถานการณ์ไฟป่าประจำเดือน ${title}</title>
<style>@font-face{font-family:NT;src:url(../fonts/noto-sans-thai-thai-400.woff2) format('woff2');font-weight:400}@font-face{font-family:NT;src:url(../fonts/noto-sans-thai-thai-600.woff2) format('woff2');font-weight:600}@font-face{font-family:NT;src:url(../fonts/noto-sans-thai-latin-400.woff2) format('woff2');font-weight:400;unicode-range:U+0000-00FF}@font-face{font-family:NT;src:url(../fonts/noto-sans-thai-latin-600.woff2) format('woff2');font-weight:600;unicode-range:U+0000-00FF}
:root{--ink:#1d2433;--mut:#5d6575;--line:#d9dee7;--navy:#1b3a6b;--bg:#fff}@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--ink:#e6e9ef;--mut:#a9b0bd;--line:#3a4252;--navy:#9cc0ff;--bg:#161a22}}
body{margin:0;background:var(--bg);color:var(--ink);font:13px/1.55 NT,'Noto Sans Thai',Tahoma,sans-serif}main{max-width:800px;margin:0 auto;padding:20px 16px}h1{font-size:20px;margin:0;color:var(--navy)}h2{font-size:15px;margin:18px 0 6px;color:var(--navy);border-bottom:1px solid var(--line);padding-bottom:3px}.sub{color:var(--mut);margin:2px 0 10px}
.kp{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:10px 0}.kp div{border:1px solid var(--line);border-radius:8px;padding:6px 8px}.kp b{display:block;font-size:20px;color:var(--navy)}.kp span{color:var(--mut);font-size:11.5px}
table{width:100%;border-collapse:collapse;margin:4px 0;font-size:12px}th,td{border:1px solid var(--line);padding:3px 6px;text-align:right}th:first-child,td:first-child{text-align:left}th{background:rgba(27,58,107,.08);font-weight:600}tr.sum td{font-weight:600}table.sm{width:auto;min-width:50%}h3{font-size:13px;margin:10px 0 4px}table.ls{font-size:11px}table.ls td:not(:last-child),table.ls th:not(:last-child){text-align:left}table.ls td:first-child{white-space:nowrap}.warn{color:#b45309}tr.nc td{color:var(--mut);background:rgba(96,112,128,.10)}.dv{margin-top:6px;padding-top:6px;border-top:1px solid var(--line);font-size:11px;color:var(--mut);break-inside:avoid}
.mut{color:var(--mut)}svg{width:100%;height:auto;display:block}svg text{font:10px NT,sans-serif;fill:var(--mut)}.map .lab text{font-size:11px;font-weight:600;paint-order:stroke;stroke:var(--bg);stroke-width:3px}.lg{font-size:11.5px;color:var(--mut)}.lg i{display:inline-block;width:9px;height:9px;border-radius:50%;margin:0 4px 0 10px;vertical-align:-1px}
.ft{margin-top:18px;font-size:11px;color:var(--mut);border-top:1px solid var(--line);padding-top:6px}a{color:var(--navy)}@media(max-width:600px){.kp{grid-template-columns:1fr 1fr}table{font-size:11px}}
@media print{@page{size:A4;margin:12mm}main{padding:0 2px;max-width:none}/* เผื่อขอบ: เส้นขอบตาราง (border-collapse) ล้ำออกครึ่งเส้น โดนตัดที่ขอบกระดาษ */h2{break-after:avoid}table,svg,.fy{break-inside:avoid}table.ls{break-inside:auto}tr{break-inside:avoid}h3{break-after:avoid}body{background:#fff;color:#000}}</style></head><body><main>
<h1>รายงานสถานการณ์ไฟป่าประจำเดือน ${title}</h1>
<div class="sub">กลุ่มป่าดงพญาเย็น-เขาใหญ่ · ส่วนควบคุมและปฏิบัติการไฟป่า สบอ.1 (ปราจีนบุรี) · แสดง ขสป.ดงใหญ่ (สบอ.7) เพื่อทราบ ไม่นับในยอดรวม · ปีงบประมาณ ${fy}</div>
${partial ? `<p class="mut">⚠ ข้อมูลจุดความร้อนสะสมถึง ${esc(D.aTo)} (ยังไม่ครบเดือน)</p>` : ''}
<div class="kp"><div><b>${nf(I.length)}</b><span>จุดตัวชี้วัดกรมอุทยานฯ เดือนนี้ (${y + 542}: ${nf(Ip.length)} · ${dPct(I.length, Ip.length)})</span></div><div><b>${nf(Al.length)}</b><span>จุดทุกดาวเทียม (${satS(Al) || '–'})</span></div><div><b>${nf(Ic.length)}</b><span>ตัวชี้วัดสะสมปีงบ ${fy} (ปีก่อนช่วงเดียวกัน ${nf(Ipc.length)})</span></div><div><b>${nf(new Set(Al.map(x => x.d)).size)}</b><span>วันที่พบจุด (ทุกดาวเทียม)</span></div><div><b>${nf(F.length)}</b><span>ครั้งที่ดับไฟป่า ${nf1(sumR(F))} ไร่ (${y + 542}: ${nf(Fp.length)} ครั้ง)</span></div></div>
<h2>แผนที่จุดความร้อน</h2>${svgMap(D.G, Al, I, DA)}<div class="lg"><i style="background:#d32f2f"></i>ตัวชี้วัดกรมอุทยานฯ<i style="background:#ff8a00"></i>ดาวเทียมอื่น/ทุกดวง<i style="background:#607080"></i>ขสป.ดงใหญ่ (สบอ.7) ไม่นับรวม</div>
<h2>จุดความร้อนรายวัน</h2>${svgDays(d0, d1, Al, I)}<div class="lg"><i style="background:#ffb74d"></i>ทุกดาวเทียม<i style="background:#d32f2f"></i>ตัวชี้วัด · วันที่ของเดือน</div>
<h2>รายพื้นที่อนุรักษ์</h2>${table(x => x.ar || 'นอกพื้นที่อนุรักษ์', 'พื้นที่')}
<h2>รายสถานีควบคุมไฟป่า</h2>${table(x => x.st || 'ไม่มี', 'สถานีควบคุมไฟป่า')}
<h2>ตำบลที่พบจุดมากที่สุด (ทุกดาวเทียม)</h2>${tmTop.length || tmDy.length ? '<table class="sm"><tbody>' + tmTop.map(x => [...x, 0]).concat(tmDy.map(x => [...x, 1])).map(([k, v, n]) => { const [t, a] = k.split('|'); return `<tr${n ? ' class="nc"' : ''}><td>ต.${esc(t)} อ.${esc(a || '-')}${n ? ' (ดงใหญ่ ไม่นับรวม)' : ''}</td><td>${v} จุด</td></tr>` }).join('') + '</tbody></table>' : '<p class="mut">ไม่พบจุดความร้อน</p>'}
<h2>พื้นที่เผาไหม้</h2>${burn}
<h2>การดับไฟป่า</h2>${fx}
<h2>สภาพอากาศเชิงไฟ</h2>${fwi}
<section class="fy">${fyBox}${miss}</section>
<div class="ft">ที่มา: ตัวชี้วัด = ${esc(D.indSrc(fy))}${fy - 1 !== fy ? ` · ปีงบ ${fy - 1} = ${esc(D.indSrc(fy - 1))}` : ''} · ทุกดาวเทียม = Land Fire Alerts Thailand (WFSRU/ThaiREN) + NASA FIRMS (VIIRS SNPP/NOAA-20/NOAA-21) · ตัวชี้วัดใช้ Suomi NPP ถึง 1 พ.ย. 2569 และ NOAA-20 ตั้งแต่ 2 พ.ย. 2569<br>
สร้างอัตโนมัติโดยระบบติดตาม วิเคราะห์ และแจ้งเตือนไฟป่า (${esc(SITE)}) เมื่อ ${new Date(NOW).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' })} น. · ตัวเลขอาจเปลี่ยนเมื่อนำเข้า Excel กรมอุทยานฯ ฉบับปรับปรุง · แถว ขสป.ดงใหญ่ นับจุดในแนวเขต และจุดนอกพื้นที่อนุรักษ์ที่สถานีฯ ดงใหญ่รับผิดชอบ</div>
${DEV ? `<div class="dv">${DEV}</div>` : ''}
</main></body></html>`;
  return { id, m, title, html, n: { ind: I.length, all: Al.length, indPrev: Ip.length, fy: Ic.length }, partial: !!partial };
}

function findChrome() {
  return [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && fs.existsSync(p));
}
function pdf(htmlFile, out) {
  const CH = findChrome(); if (!CH) return Promise.resolve('ไม่พบ Chrome');
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'mr-'));
  const fl = ['--headless=new', '--disable-gpu', '--no-first-run', '--no-pdf-header-footer', `--user-data-dir=${prof}`, '--virtual-time-budget=8000', '--run-all-compositor-stages-before-draw', `--print-to-pdf=${out}`];
  if (process.platform === 'linux') fl.push('--no-sandbox', '--disable-dev-shm-usage');
  return new Promise(res => {
    const ch = spawn(CH, [...fl, 'file:///' + htmlFile.replace(/\\/g, '/').replace(/^\//, '')], { stdio: 'ignore' }), t = setTimeout(() => { try { ch.kill() } catch (e) { } }, 90e3);
    ch.on('exit', () => { clearTimeout(t); try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }) } catch (e) { } res(fs.existsSync(out) && fs.statSync(out).size > 1000 ? '' : 'Chrome ไม่ได้สร้าง PDF') });
  });
}

(async () => {
  if (A0.includes('--acc')) return acc();
  const th = new Date(NOW + 7 * 36e5), prev = new Date(Date.UTC(th.getUTCFullYear(), th.getUTCMonth() - 1, 1));
  let m = arg('--month');
  if (!m) {
    m = prev.toISOString().slice(0, 7);
    const id = `${+m.slice(0, 4) + 543}-${m.slice(5)}`;
    if (th.getUTCDate() > 3) { console.log('ไม่ใช่วันที่ 1–3 ของเดือน — ข้าม (สร้างเองได้ด้วย --month YYYY-MM)'); return }
    if (fs.existsSync(path.join(RD, id + '.html'))) { console.log(`มีรายงาน ${id} แล้ว — ข้าม`); return }
  }
  if (!/^\d{4}-\d{2}$/.test(m)) throw new Error('--month ต้องเป็น YYYY-MM (ค.ศ.)');
  const WX = await webFx();
  if (!WX.ok && !arg('--month') && th.getUTCDate() < 3) { console.log('::warning::ดึงข้อมูลการดับไฟจากเว็บไม่ได้ — ยังไม่สร้างรายงาน รอรอบถัดไป'); return }
  const R = build(m, data(), WX);
  fs.mkdirSync(RD, { recursive: true });
  const hf = path.join(RD, R.id + '.html'), pf = path.join(RD, R.id + '.pdf');
  fs.writeFileSync(hf, R.html);
  let perr = A0.includes('--no-pdf') ? 'ข้าม (--no-pdf)' : await pdf(hf, pf);
  if (perr) console.log('PDF:', perr);
  let ix = { v: 1, list: [] }; try { ix = JSON.parse(fs.readFileSync(path.join(RD, 'index.json'), 'utf8')) } catch (e) { }
  ix.list = ix.list.filter(x => x.id !== R.id).concat([{ id: R.id, m: R.m, t: R.title, html: R.id + '.html', pdf: fs.existsSync(pf) ? R.id + '.pdf' : null, n: R.n, partial: R.partial || undefined, gen: new Date(NOW).toISOString() }]).sort((a, b) => a.id < b.id ? 1 : -1);
  ix.upd = new Date(NOW).toISOString();
  fs.writeFileSync(path.join(RD, 'index.json'), JSON.stringify(ix, null, 1));
  console.log(`รายงาน ${R.title}: ตัวชี้วัด ${R.n.ind} (ปีก่อน ${R.n.indPrev}) · ทุกดาวเทียม ${R.n.all} · สะสมปีงบ ${R.n.fy} → reports/${R.id}.html${fs.existsSync(pf) ? ' + .pdf' : ''}`);
})().catch(e => { console.error(e); process.exit(1) });
