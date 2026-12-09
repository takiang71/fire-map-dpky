// เก็บผลดัชนีเสี่ยงไฟป่า F2 (วันนี้/พรุ่งนี้ ต่อตำบล/แปลงสถานีฯ/พื้นที่เฝ้าระวังพิเศษ) + VR GFS ต่อหน่วย + องค์ประกอบ FWI ลงคลัง data/risk/arch/YYYY-MM.jsonl
// วันละ 1 บรรทัด (รอบแรกของวันใน sync.yml หลัง sync_riskfwi) — รายละเอียด scripts/lib/riskarch.js · docs/arch/risk.md
// ใช้: node scripts/sync_riskarch.js   (RA_NOW=ISO จำลองเวลา)
'use strict';
const fs = require('fs'), path = require('path');
const { riskDays } = require('./lib/risksum'), { snap, append } = require('./lib/riskarch');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'data', 'risk', 'arch');
const NOW = process.env.RA_NOW ? Date.parse(process.env.RA_NOW) : Date.now();
const rd = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')) } catch (e) { return null } };
try {
  const K = riskDays({ now: NOW });
  if (!K.days.length) { console.log('คลังดัชนีเสี่ยง: ไม่มีผลของวันนี้ (fwi_om.json ไม่มีวันนี้) — ข้าม'); process.exit(0) }
  const rec = snap(K, rd('gfs_vr.json'), rd('risk/fwi_om.json'), NOW), f = append(DIR, rec);
  const nvr = rec.days[0].tm.filter(r => r[8] != null).length;
  console.log(f ? `คลังดัชนีเสี่ยง: เพิ่ม ${rec.iss} → ${path.relative(ROOT, f)} · ${rec.days.map(d => d.d).join(', ')} · VR ${nvr}/${rec.days[0].tm.length} ตำบล (GFS ${rec.cyc || '-'})` : `คลังดัชนีเสี่ยง: มี ${rec.iss} แล้ว`);
} catch (e) { console.error('sync_riskarch:', e.message); process.exit(1) }
