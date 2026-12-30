// สรุปประจำวัน LINE/Telegram: ระดับอันตรายไฟป่า FDRS กรมอุทยานฯ (fwisum.js) · อัตราการระบายอากาศ GFS (vrsum.js) · PM2.5 CAMS (camssum.js)
// ไฟล์ตัวอย่าง test/fixtures/{dfr,gfs_vr,cams_grid}.json เป็นข้อมูลสังเคราะห์ (ค่าเท่ากันทั้งพื้นที่) ให้คิดค่าที่ถูกต้องด้วยมือได้
const test = require('node:test'), assert = require('node:assert/strict');
const { fwiSummary, FWN } = require('../scripts/lib/fwisum');
const { vrSummary, vrLevel } = require('../scripts/lib/vrsum');
const { camsSummary, PMN, pmLevel } = require('../scripts/lib/camssum');
const { fixture } = require('./helpers.cjs');
const NOW = Date.parse('2026-11-14T22:30:00Z'); // 05:30 น. 15 พ.ย. 69 เวลาไทย = เวลาส่งสรุปประจำวัน

// FDRS กรมอุทยานฯ (แทน TFDRS 2 ธ.ค. 69): ชั้น 4 ระดับ ไม่มีตัวเลข — fixtures/dfr.json สังเคราะห์ รอบ 15 พ.ย.
const DNOW = Date.parse('2026-11-15T01:00:00Z'); // 08:00 น. 15 พ.ย. (หลังต้นทางออก ~07:20 น.)
test('fwiSummary (FDRS กรมอุทยานฯ): ชั้นเด่น/สัดส่วน/ระดับสูงขึ้นไป/พื้นที่มากสุด/FFMC', () => {
  const R = fwiSummary(DNOW, 2, fixture('dfr.json'));
  assert.equal(R.run, '2026-11-15'); assert.deepEqual(R.days.map(d => d.d), ['2026-11-15', '2026-11-16']);
  const [a, b] = R.days;
  assert.deepEqual([a.c, a.hi, a.k, a.km], [1, 40, 0, 3], 'ชั้นที่ครอบคลุมมากสุด = ปานกลาง · สูง+รุนแรง 40%');
  assert.deepEqual(a.top, { k: 'ky', n: 'อช.เขาใหญ่', hi: 80, c: 2 });
  assert.deepEqual([a.ffmc.c, a.ffmc.hi], [1, 20]);
  assert.equal(a.st, undefined, 'ป้ายรายหน่วยไม่อยู่ในสรุป (ผู้ใช้ให้เอาออก 2 ธ.ค. 69)');
  assert.deepEqual([b.c, b.hi], [2, 80]);
  assert.equal(FWN[a.c], 'ปานกลาง');
  assert.equal(R.src.n, 'FDRS กรมอุทยานฯ'); assert.equal(R.src.t, Date.parse('Sun, 15 Nov 2026 00:20:00 GMT'));
});
test('fwiSummary: ก่อนรอบวันนี้ออก = พยากรณ์ของรอบเมื่อวานไม่มี → ใช้วันที่ ≥ วันนี้ · รอบเก่ากว่า 3 วัน / ไม่มีไฟล์ → null', () => {
  assert.equal(fwiSummary(Date.parse('2026-11-16T00:00:00Z'), 1, fixture('dfr.json')).days[0].d, '2026-11-16');
  assert.equal(fwiSummary(Date.parse('2026-11-18T22:30:00Z'), 2, fixture('dfr.json')), null, 'รอบ 15 พ.ย. ใช้ถึง 18 พ.ย.');
  assert.equal(fwiSummary(Date.parse('2026-11-17T22:30:00Z'), 2, fixture('dfr.json')), null, '18 พ.ย. ไม่มีในข้อมูล');
  assert.equal(fwiSummary(DNOW, 2, fixture('ไม่มีไฟล์.json')), null);
});

test('vrSummary: วัน UTC (07:00–07:00 น.) ค่าเฉลี่ย/สูงสุด/ช่วงชั่วโมงระบายได้ (≥2,000)', () => {
  const R = vrSummary(NOW, 5, fixture('gfs_vr.json'));
  assert.equal(R.cyc, '2026-11-15T00Z');
  assert.equal(R.days.length, 2);
  for (const [i, d] of R.days.entries()) {
    const st = Date.parse('2026-11-15T00:00:00Z') + i * 864e5;
    assert.equal(d.d, new Date(st).toISOString().slice(0, 10));
    assert.equal(d.part, false);
    assert.deepEqual([d.f, d.l], [st, st + 23 * 36e5], 'ชั่วโมงแรก/สุดท้ายที่ใช้คิดค่าเฉลี่ย');
    assert.equal(d.mean, 2460, '(7×6,000 + 17×1,000)/24 = 2,458 → ปัด 10');
    assert.equal(d.max, 6000);
    assert.deepEqual([d.a, d.z, d.hrs], [st + 3 * 36e5, st + 9 * 36e5, 7], '10:00–16:00 น. ไทย');
    assert.deepEqual([d.pk, d.pkT], [6000, st + 3 * 36e5]);
  }
  assert.equal(vrSummary(Date.parse('2026-11-15T13:00:00Z'), 5, fixture('gfs_vr.json')).days.length, 1, 'วันที่เหลือไม่ถึงครึ่งวันถูกตัด');
  assert.equal(vrSummary(NOW, 5, fixture('ไม่มีไฟล์.json')), null);
});

test('vrLevel: เกณฑ์กรมอุตุฯ', () => {
  assert.deepEqual([0, 1999, 2000, 3999, 4000, 8000, 16000, 30000].map(vrLevel), ['ไม่ดี', 'ไม่ดี', 'อ่อน', 'อ่อน', 'ดี', 'ดีมาก', 'ดีที่สุด', 'ดีที่สุด']);
});

test('camsSummary: วันไทย 8 เวลา ค่าเฉลี่ย 24 ชม. รายอุทยาน และค่าสูงสุดราย 3 ชม.', () => {
  const R = camsSummary(NOW, 3, fixture('cams_grid.json'));
  assert.equal(R.days.length, 2, 'วันที่สามไม่มีค่า (65535) → หยุด');
  const [a, b] = R.days;
  assert.equal(a.d, '2026-11-15');
  assert.deepEqual([a.mean, a.c], [23.8, 1], '(7×20 + 50)/8 = 23.75');
  assert.deepEqual(a.parks, [['เขาใหญ่', 23.8], ['ทับลาน', 23.8], ['ปางสีดา', 23.8], ['ตาพระยา', 23.8]]);
  assert.deepEqual(a.top, { n: 'เขาใหญ่', v: 23.8, c: 1 });
  assert.deepEqual([a.pk, a.pkT, a.pkN, a.pc], [50, Date.parse('2026-11-15T06:00:00Z'), 'เขาใหญ่', 3], 'สูงสุด 13:00 น.');
  assert.deepEqual([b.d, b.mean, b.c, b.pk, b.pc], ['2026-11-16', 80, 4, 80, 4]);
  assert.equal(PMN[a.c], 'ดี');
});

test('camsSummary: ตารางไม่อัปเดตเกิน 2 วัน / ไม่มีไฟล์ → null', () => {
  assert.equal(camsSummary(Date.parse('2026-11-17T00:00:00Z'), 3, fixture('cams_grid.json')), null);
  assert.equal(camsSummary(NOW, 3, fixture('ไม่มีไฟล์.json')), null);
});

test('pmLevel: เกณฑ์กรมควบคุมมลพิษ 2566 (≤15 / ≤25 / ≤37.5 / ≤75 / >75)', () => {
  assert.deepEqual([0, 15, 15.1, 25, 25.1, 37.5, 37.6, 75, 75.1].map(pmLevel), [0, 0, 1, 1, 2, 2, 3, 3, 4]);
});

// 30 ธ.ค. 69: ฝุ่นวันนี้ = สถานีวัดจริง (near) ถ้ามี ไม่มี = แบบจำลองเดิม
test('การ์ด LINE สรุปประจำวัน: ฝุ่นจากสถานีวัดจริง / ถอยเป็นแบบจำลอง', async () => {
  const { carousel } = await import('../worker/line-webhook.mjs'), base = { live: { features: [] }, sum: null, daily: true, now: NOW };
  const a = JSON.stringify(carousel({ ...base, pm: { near: { m: 45.8, x: 55.2, p: 'สระบุรี', n: 5, t: NOW, pv: [['สระบุรี', 55.2], ['นครนายก', 22.8]] }, c: 3, pc: 3, src: { n: 'สถานีวัดจริง Air4Thai', k: 'เวลา', t: NOW } } }));
  for (const s of ['PM2.5 รอบกลุ่มป่า ล่าสุด', '46 เริ่มมีผลฯ', 'สูงสุด สระบุรี', 'นครนายก 23', 'วัดจริง 5 สถานี', '?l=pm']) assert.ok(a.includes(s), s);
  assert.ok(!a.includes('แบบจำลอง CAMS'));
  const b = JSON.stringify(carousel({ ...base, pm: camsSummary(NOW, 1, fixture('cams_grid.json')) }));
  assert.ok(b.includes('แบบจำลอง CAMS') && b.includes('ไม่ใช่ค่าตรวจวัด'));
  assert.ok(!JSON.stringify(carousel({ ...base, pm: null })).includes('PM2.5'));
});

// 18 พ.ย. 69: สรุปประจำวันบอกต้นทาง + วันเวลาของค่า (src) และแสดงเฉพาะวันนี้ (n = 1)
test('src ต้นทาง/วันเวลาของค่า: GFS รอบ · CAMS รอบ · n=1 = วันนี้วันเดียว', () => {
  const V = vrSummary(NOW, 1, fixture('gfs_vr.json'));
  assert.equal(V.days.length, 1); assert.deepEqual(V.src, { n: 'NOAA GFS', k: 'รอบ', t: Date.parse('2026-11-15T00:00Z') });
  const C = camsSummary(NOW, 1, fixture('cams_grid.json'));
  assert.equal(C.days.length, 1); assert.deepEqual(C.src, { n: 'แบบจำลอง CAMS', k: 'รอบ', t: Date.parse('2026-11-14T12:00Z') });
  assert.equal(fwiSummary(DNOW, 1, fixture('dfr.json')).days.length, 1);
});
