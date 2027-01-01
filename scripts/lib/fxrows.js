// แถวการดับไฟป่าชุดเดียวกับหน้าเว็บ (XT = Excel อส. + แบบรับแจ้งเหตุ กรมอุทยานฯ + บันทึกผ่านเว็บ) สำหรับรายงานประจำเดือน
// กติกาเดียวกับ dfXT / vfXT / xtNear / xXT ใน index.html (ผู้ใช้สั่ง 1 ม.ค. 70 "ให้ดึงมาให้ตรงกับหน้าเว็บ") — แก้ที่หน้าเว็บต้องแก้ที่นี่ด้วย · test/fxrows.test.js รันโค้ดหน้าเว็บจริงเทียบกับไฟล์นี้
//  · แบบรับแจ้งเหตุ (dnpform.json) เติมเฉพาะปีงบที่ไม่มีใน Excel อส. · บันทึกผ่านเว็บ (reports.json) ไม่นับผล "ไม่พบไฟ"
//  · ไฟครั้งเดียวกันหลายแหล่ง = วันเดียวกัน ±1 วัน และห่าง ≤ 1 กม. นับครั้งเดียว (กรอกบนเว็บ = ใช้ของเว็บ · มาจากกลุ่ม LINE = ใช้แถวกรมฯ) · จุดความร้อนเดียวกัน (hk) นับครั้งเดียว
const { STRN } = require('./dnpform');
const fyOf = d => { const t = new Date(d * 864e5); return t.getUTCFullYear() + 543 + (t.getUTCMonth() >= 9 ? 1 : 0) };
const DYR = /ดงใหญ่/;
// ช่องทางรับแจ้งของฟอร์มเว็บ (FDRP ใน index.html): รหัส → ชื่อชุดสถิติ
const RPF = { 81: 'ดาวเทียม (Hotspot)', 82: 'ชุดจุดตรวจ/จุดสกัด/จุดเฝ้าระวังไฟป่า', 83: 'ชุดจุดตรวจ/จุดสกัด/จุดเฝ้าระวังไฟป่า', 84: 'ชุดลาดตระเวนและเฝ้าระวังไฟป่า', 85: 'อากาศยาน (เครื่องบิน/เฮลิคอปเตอร์)', 86: 'ชุดจุดตรวจ/จุดสกัด/จุดเฝ้าระวังไฟป่า', 87: 'สายด่วนพิทักษ์ป่า 1362', 88: 'เครือข่ายไฟป่าและหมอกควัน (อส.อส)', 89: 'ชาวบ้านในพื้นที่', 90: 'อื่นๆ' };
const near = (a, d, la, lo) => a.xy !== 2 && Math.abs(a.d - d) <= 1 && Math.hypot((a.lo - lo) * 107.8, (a.la - la) * 110.6) <= 1;
// ที่มาของบันทึก (lnK ในหน้าเว็บ 1 ม.ค. 70): 1 = จากกลุ่ม LINE → ใช้แถวกรมฯ แทน · 2 = จาก LINE แต่ผู้ตรวจยืนยันคนละเหตุ → ไม่จับคู่ · 0 = กรอกบนเว็บ
const lnK = r => { const n = String(r.note || ''); return n.includes('คนละเหตุกับระบบกรมฯ') ? 2 : n.includes('จากรายงานกลุ่ม LINE') ? 1 : 0 };
const llOf = r => r.hs ? [r.hs.lo, r.hs.la] : r.pos ? [r.pos[0], r.pos[1]] : null;
const msOf = r => r.hs ? r.hs.t : r.tn || r.c;
const isDy = r => DYR.test(r.ar || '') || ((!r.ar || r.ar === 'นอกพื้นที่อนุรักษ์') && DYR.test(r.st || '')) || (r.xy === 2 && DYR.test(r.fr || ''));

// X = บล็อก fxdata · df = แถวใน dnpform.json · rep = reports ใน reports.json → [{src:'xl'|'df'|'vf', d, t, la, lo, xy, ar, st, fr, tm:'ตำบล|อำเภอ|จังหวัด', rai, cs, rp, fy, dy}]
function rows(X, df, rep) {
  const xl = X.r.map(a => ({ src: 'xl', d: a[0], t: a[1], la: a[2] / 1e5, lo: a[3] / 1e5, xy: a[4], tm: X.tm[a[7]], ar: X.ar[a[8]], st: STRN[X.st[a[9]]] || X.st[a[9]], fr: X.fr[a[14]], rai: +a[11] || 0, cs: X.cs[a[12]], rp: X.rp[a[13]], fy: fyOf(a[0]) }));
  const fys = new Set(xl.map(r => r.fy)), V = (rep || []).slice().sort((a, b) => a.c - b.c).filter(r => r.res !== 'none' && llOf(r));
  const W = V.map(r => { const l = llOf(r); return { r, k: lnK(r), d: Math.floor((msOf(r) + 7 * 36e5) / 864e5), la: l[1], lo: l[0], xy: 0 } }).filter(w => w.k !== 2), dl = [], LN = new Set();
  for (const r of df || []) {
    if (!(r.d > 0) || fys.has(r.fy)) continue;
    if (r.xy !== 2) {
      const N = W.filter(w => !w.u && near(w, r.d, +r.la, +r.lo)), w = N.find(w => !w.k); if (w) { w.u = 1; continue }
      if (N.length) { const q = w => Math.hypot((w.lo - r.lo) * 107.8, (w.la - r.la) * 110.6), v = N.reduce((a, b) => q(b) < q(a) ? b : a); v.u = 1; LN.add(v.r) }
    }
    dl.push({ src: 'df', d: r.d, t: r.t, la: +r.la || 0, lo: +r.lo || 0, xy: r.xy === 2 ? 2 : 0, tm: [r.tm, r.am, r.pv].map(v => v || 'ไม่ระบุ').join('|'), ar: r.ar || 'ไม่ระบุ', st: STRN[r.st] || r.st || 'ไม่ระบุ', fr: r.fr || 'ไม่ระบุ', rai: +r.rai || 0, cs: r.cs || 'ไม่ระบุ', rp: r.rp || 'ไม่ระบุ', fy: r.fy || fyOf(r.d) });
  }
  const vl = [], hk = new Set([...LN].map(r => r.hk).filter(Boolean));
  for (const r of V) {
    const l = llOf(r), x = new Date(msOf(r) + 7 * 36e5), d = Math.floor(x / 864e5), [tb, am, pv] = String(r.tm || '').split('|'), ar = r.ar || 'นอกพื้นที่อนุรักษ์';
    if (LN.has(r) || (r.hk && hk.has(r.hk)) || lnK(r) !== 2 && xl.some(a => near(a, d, l[1], l[0]))) continue;
    if (r.hk) hk.add(r.hk);
    vl.push({ src: 'vf', d, t: x.getUTCHours() * 100 + x.getUTCMinutes(), la: l[1], lo: l[0], xy: 0, tm: [tb, am, pv].map(v => v || 'ไม่ระบุ').join('|'), ar, st: r.ag || r.st || 'ไม่ระบุ', fr: ar, rai: +r.rai || 0, cs: r.cs != null && X.cs[r.cs] ? X.cs[r.cs] : r.csx || 'ไม่ระบุ', rp: RPF[r.rp] || (r.rp != null && X.rp[r.rp]) || 'ไม่ระบุ', fy: r.fy || fyOf(d) });
  }
  return [...xl, ...dl, ...vl].map(r => ({ ...r, dy: isDy(r) }));
}
module.exports = { rows, RPF, near, isDy, lnK };
