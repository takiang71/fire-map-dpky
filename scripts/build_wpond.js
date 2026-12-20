// ชั้นแหล่งน้ำในพื้นที่อนุรักษ์ (WQ) — สรุปผลผิวน้ำ Sentinel-2 10 ม. → data/wpond/index.json (รันมือ, ผู้ใช้สั่งขึ้นเว็บ 20 ธ.ค. 69)
//   node scripts/build_wpond.js [D:/cache/s2water/water.json]
// ต้นทาง water.json มาจาก scripts/s2water/ (all.js → grid.js → obj.js → sum.js) ดู docs/arch/data-sources.md
// s: [พ.ย.–ธ.ค. 68, แล้ง 69, พ.ย.–ธ.ค. 69, แล้ง 67, แล้ง 68] ลำดับเดียวกับ obj.js
// เก็บเฉพาะแหล่งน้ำที่อยู่ในแนวเขต ≥50% และพบตั้งแต่ 2 ใน 3 ช่วง ไม่อยู่บนที่ลาดชัน (อาจเป็นเงาเขา)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
/* กลุ่มจากช่วงแล้ง 3 ปี (67 68 69): a เห็นน้ำครบ 3 ปี · b เห็นน้ำทุกปีที่มองเห็น (บางปีไม่แน่ใจ) · d มีปีที่ไม่พบน้ำ · e ไม่แน่ใจทั้ง 3 ปี · null = ไม่ขึ้นเว็บ */
const DRY = [3, 4, 1];
const cls = o => { if (o.ina < .5 || o.seen < 2 || o.steep) return null; const y = DRY.map(k => o.s[k]); return y.includes(0) ? 'd' : y.every(v => v === '?') ? 'e' : y.includes('?') ? 'b' : 'a' };
const rai = n => +(n / 16).toFixed(n < 160 ? 2 : n < 1600 ? 1 : 0);
function build(O, rsv, areas) {
  const nm = new Map(rsv.map(r => [r.id, r.n])), r = [];
  for (const o of O) {
    const c = cls(o), a = areas.indexOf(o.ar); if (!c) continue;
    if (a < 0) throw new Error('ไม่รู้จักพื้นที่ ' + o.ar);
    const x = { lo: +o.lo.toFixed(5), la: +o.la.toFixed(5), c, a, n: rai(o.n), s: o.s.map(v => v === '?' ? 3 : v), w: o.w.map((v, k) => o.s[k] === '?' ? null : rai(v)) };
    const m = nm.get(o.rs) || o.on; if (m) x.m = m; r.push(x);
  }
  return r.sort((p, q) => q.n - p.n);
}
module.exports = { cls, rai, build };
if (require.main === module) {
  const O = JSON.parse(fs.readFileSync(process.argv[2] || 'D:/cache/s2water/water.json', 'utf8'));
  const rsv = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/rsv/index.json'), 'utf8')).r, ar = [...new Set(O.filter(o => cls(o)).map(o => o.ar))].sort();
  const r = build(O, rsv, ar), n = { a: 0, b: 0, d: 0, e: 0 }; r.forEach(x => n[x.c]++);
  const J = { at: new Date().toISOString(), p: [['2025-11-20', '2025-12-25'], ['2026-03-08', '2026-04-05'], ['2026-11-15', '2026-12-20'], ['2024-03-01', '2024-04-10'], ['2025-03-01', '2025-04-10']], ar, n, r };
  fs.writeFileSync(path.join(ROOT, 'data/wpond/index.json'), JSON.stringify(J).split('},{"lo"').join('},\n{"lo"') + '\n');
  console.log(r.length, 'แห่ง', JSON.stringify(n), ar.map((a, i) => a + ' ' + r.filter(x => x.a === i).length).join(' · '));
}
