// เติมจุดที่ API ไทยขาด จาก NASA FIRMS ชุด SP (ผ่านการตรวจ) ลงที่เก็บของ sync — ผู้ใช้สั่ง 28 ธ.ค. 69 (NOAA-21 ปีงบ 2568–2569)
// ใช้: node scripts/firms_fill.js --sat NOAA21 --from 2024-10-01 --to 2026-09-30 [--dry]   (ต้องมี MAP_KEY: env FIRMS_KEY หรือไฟล์ .firms_key)
//   แล้วรัน node scripts/sync_hotspots.js เพื่อฝังลง index.html
//  · เติมเฉพาะจุดในแนวเขตที่จับคู่กับจุดเดิมไม่ได้ (FM.missing หนึ่งต่อหนึ่ง + กันจุดเดิมที่พิกัดขยับ) · ไม่ลบ/ไม่แก้จุดเดิม · รันซ้ำได้ ไม่เพิ่มซ้ำ
//  · จุดที่เติมมี src:'firms', fill:1 → sync ไม่ลบแม้ API มีดาวเทียมนั้นในวันนั้น (FM.stale) เว้นแต่ API ส่งจุดเดียวกันมาภายหลัง
//  · ไม่เติมจุดพื้นที่เฝ้าระวังพิเศษ (wa) · ใช้กับช่วงที่ FIRMS มีชุด SP แล้วเท่านั้น
const fs = require('fs'), path = require('path');
const FM = require('./lib/firms');
const OUT = path.join(__dirname, '..', 'data', 'hotspots_api.json');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null };
const SAT = arg('--sat'), D0 = FM.dayOf(arg('--from') || ''), D1 = FM.dayOf(arg('--to') || ''), STEP = 50, CONC = 5;

(async () => {
  if (!['SNPP', 'NOAA20', 'NOAA21'].includes(SAT) || !(D1 >= D0)) throw new Error('ต้องระบุ --sat SNPP|NOAA20|NOAA21 --from YYYY-MM-DD --to YYYY-MM-DD');
  if (!FM.key()) throw new Error('ไม่มี MAP_KEY: ตั้ง env FIRMS_KEY หรือสร้างไฟล์ .firms_key');
  const J = [], F = [], bad = [], log = m => (/ไม่มีข้อมูล/.test(m) ? bad.push(m) : console.log(m));
  for (let a = D0; a <= D1; a += STEP) J.push([a, Math.min(D1, a + STEP - 1)]);
  const run = async ([a, b]) => { F.push(...await FM.area(SAT, a, b, log, true)) };
  await run(J.shift()); /* ช่วงแรกทำเดี่ยว: area() อ่านช่วงวันที่ของแต่ละชุดเก็บไว้ครั้งเดียว */
  await Promise.all(Array.from({ length: CONC }, async () => { while (J.length) await run(J.shift()) }));
  if (bad.length) throw new Error('FIRMS ไม่ครบ ' + bad.length + ' วัน: ' + bad[0]);
  const nrt = F.filter(r => !/_SP$/.test(r.fid)); if (nrt.length) throw new Error('มีจุดที่ยังไม่ใช่ชุด SP ' + nrt.length + ' จุด (ตั้งแต่ ' + FM.isoOf(Math.min(...nrt.map(r => r.d))) + ')');

  const j = JSON.parse(fs.readFileSync(OUT, 'utf8')), inR = r => r.ar && r.sat === SAT && r.d >= D0 && r.d <= D1;
  const A = F.filter(inR), B = j.raw.recs.filter(inR), m = FM.missing(A, B), add = m.add.map(r => ({ ...r, dnp: 0, fill: 1 }));
  console.log(`${SAT} ${FM.isoOf(D0)}–${FM.isoOf(D1)}: FIRMS ${A.length} · เดิม ${B.length} · จับคู่ได้ ${m.pair} · จุดเดิมที่พิกัดขยับ ${m.near.length} (ไม่เติม) · เติม ${add.length} จุด`);
  add.sort((a, b) => a.d - b.d || a.t - b.t).forEach(r => console.log('  ', FM.isoOf(r.d), String(r.t).padStart(4, '0'), r.la / 1e5, r.lo / 1e5, r.cf, r.ar));
  if (process.argv.includes('--dry') || !add.length) return;
  j.raw.recs = j.raw.recs.concat(add).sort((a, b) => a.d - b.d || a.t - b.t || a.la - b.la);
  fs.writeFileSync(OUT + '.tmp', JSON.stringify(j)); fs.renameSync(OUT + '.tmp', OUT);
  console.log('บันทึกแล้ว → รัน node scripts/sync_hotspots.js เพื่อฝังลงเว็บ');
})().catch(e => { console.log('ผิดพลาด:', e.message); process.exit(1) });
