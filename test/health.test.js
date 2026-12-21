// health.js รายการใหม่ (15 พ.ย. 69): xlsx (C1 — ยังไม่นำเข้า Excel กรมอุทยานฯ) · savi / b4 (A6 — ต้นทางตามรอยเผาหยุด/ช้า)
// เวลาจำลองด้วย HEALTH_NOW (ตั้งก่อน require — health.js อ่านครั้งเดียวตอนโหลด) · ไม่ส่งข้อความ (main ทำงานเฉพาะเมื่อรันเป็นสคริปต์)
const test = require('node:test'), assert = require('node:assert/strict');
process.env.HEALTH_NOW = String(Date.parse('2027-12-02T03:00:00Z')); // 10:00 น. 2 ธ.ค. 2570 = ปีงบ 2571
const H = require('../scripts/health');
// health.js โหลด lib/state ซึ่งอ่าน STATE_DIR ตอนโหลด — ล้าง cache ให้ state.test.js (รันในโปรเซสเดียวกันผ่าน test/index.js) ได้โมดูลใหม่ตาม env ของตัวเอง
delete require.cache[require.resolve('../scripts/lib/state')];
const FY = [2561, 2562, 2563, 2564, 2565, 2566, 2567, 2568, 2569];
const at = iso => Date.parse(iso);

test('HEALTH_NOW ถูกใช้เป็นเวลาปัจจุบัน', () => {
  assert.equal(H.now, at('2027-12-02T03:00:00Z'));
});

test('xlsx: Excel ถึงปีงบ 2569 · 2 ธ.ค. 2570 (ปีงบ 2571) → เตือนนำเข้าปีงบ 2570', () => {
  const m = H.chkXlsx(FY);
  assert.match(m, /ถึงปีงบ 2569/);
  assert.match(m, /นำเข้า Excel ปีงบ 2570/);
  assert.match(m, /excel_to_hdata\.js/);
  assert.match(m, /docs\/arch\/data-update\.md/);
});

test('xlsx: ยังไม่ถึง 1 ธ.ค. / นำเข้าแล้ว / ปีงบปัจจุบันยังไม่จบ → ไม่เตือน', () => {
  assert.equal(H.chkXlsx(FY, at('2027-11-30T16:59:00Z')), null, '23:59 น. 30 พ.ย. 70');
  assert.notEqual(H.chkXlsx(FY, at('2027-11-30T17:00:00Z')), null, '00:00 น. 1 ธ.ค. 70 เวลาไทย');
  assert.equal(H.chkXlsx(FY, at('2027-10-02T03:00:00Z')), null, '2 ต.ค. 70 ยังไม่ถึง 1 ธ.ค.');
  assert.equal(H.chkXlsx([...FY, 2570]), null, 'มีปีงบ 2570 แล้ว');
  assert.equal(H.chkXlsx(FY, at('2026-12-15T03:00:00Z')), null, 'ปีงบ 2570 (ปัจจุบัน) มี Excel ถึง 2569 = ปกติ');
  assert.match(H.chkXlsx(FY, at('2028-12-02T03:00:00Z')), /ปีงบ 2570–2571 ใช้จุดจาก API/, 'ขาดสองปี');
  assert.match(H.chkXlsx([]), /อ่านปีงบ/);
});

test('xlsx/savi เตือนเดือนละครั้ง · b4 สัปดาห์ละครั้ง (ช่องที่ 3 ของ CHECKS)', () => {
  assert.equal(H.CHECKS.xlsx[2], 30 * 864e5);
  assert.equal(H.CHECKS.savi[2], 30 * 864e5);
  assert.equal(H.CHECKS.b4[2], 7 * 864e5);
  assert.equal(H.CHECKS.api[2], undefined, 'เรื่องอื่นยังทวนทุก 12 ชม.');
});

test('savi: เดือนล่าสุด ม.ค. 69 จบเกิน 90 วัน → เตือนพร้อมวันที่ตรวจต้นทาง', () => {
  const fu = { months: [{ m: '202512' }, { m: '202601' }], srcLatest: '202601', checked: '2026-11-15' };
  const m = H.chkSavi(fu, at('2026-11-15T03:00:00Z'));
  assert.match(m, /ยังไม่เผยแพร่ SAVI เดือนใหม่ตั้งแต่ ม\.ค\. 69 \(287 วัน\)/);
  assert.match(m, /ตรวจต้นทางล่าสุด 2026-11-15/);
  assert.equal(H.chkSavi(fu, at('2026-05-01T03:00:00Z')), null, '1 พ.ค. = 89 วันหลังสิ้น ม.ค.');
  assert.notEqual(H.chkSavi(fu, at('2026-05-03T03:00:00Z')), null, '91 วัน');
  assert.match(H.chkSavi({ ...fu, srcLatest: '202605' }, at('2026-06-10T03:00:00Z')), /ต้นทางมีเดือน พ\.ค\. 69 แล้วแต่เว็บยังเป็น ม\.ค\. 69 — ดูขั้น sync_fuel/);
  assert.match(H.chkSavi({ months: [{ m: '202601' }] }, at('2026-11-15T03:00:00Z')), /ยังไม่มีวันที่ตรวจต้นทาง/);
  assert.match(H.chkSavi(null), /อ่าน data\/fuel/);
});

test('savi: เดือนล่าสุดคำนวณเองจาก Sentinel-2 → เตือนเมื่อภาพล่าสุดเก่ากว่า 20 วัน', () => {
  const fu = { months: [{ m: '202611', src: 's2', d1: '20261130' }, { m: '202612', src: 's2', d1: '20261203', part: 1 }], srcLatest: '202601', checked: '2026-12-04' };
  assert.equal(H.chkSavi(fu, at('2026-12-04T03:00:00Z')), null, 'ตามรอยเผาหยุดแต่ S2 ใหม่ = ไม่เตือน');
  assert.equal(H.chkSavi(fu, at('2026-12-23T03:00:00Z')), null, '20 วัน');
  assert.match(H.chkSavi(fu, at('2026-12-24T03:00:00Z')), /ใช้ภาพล่าสุดวันที่ 3 ธ.ค. 69 \(21 วัน\) — ดูขั้น sync_fuel/);
  assert.match(H.chkSavi({ ...fu, srcLatest: '202701' }, at('2027-02-10T03:00:00Z')), /ต้นทางมีเดือน ม.ค. 70 แล้วแต่เว็บยังเป็น ธ.ค. 69/, 'ตามรอยเผากลับมามีเดือนใหม่กว่า');
});

test('b4: รอบล่าสุดจบเกิน 21 วัน → เตือน · ต้นทางมีรอบใหม่กว่าเว็บ → บอกให้ดู sync_burn', () => {
  const bn = { periods: [{ p: '20261015_20261021', d0: '20261015', d1: '20261021' }, { p: '20261022_20261028', d0: '20261022', d1: '20261028' }], srcLatest: { b4: '20261022_20261028', c: '202609' }, checked: '2026-11-15' };
  assert.equal(H.chkB4(bn, at('2026-11-15T03:00:00Z')), null, '17 วัน');
  assert.equal(H.chkB4(bn, at('2026-11-19T03:00:00Z')), null, '21 วัน');
  assert.match(H.chkB4(bn, at('2026-11-20T03:00:00Z')), /ยังไม่ออกภาพรอบใหม่หลัง 28 ต\.ค\. 69 \(22 วัน\)/);
  assert.match(H.chkB4({ ...bn, srcLatest: { b4: '20261029_20261104' } }, at('2026-11-10T03:00:00Z')), /ต้นทางมีรอบ 29 ต\.ค\. 69–4 พ\.ย\. 69 แล้วแต่เว็บยังเป็นรอบ 22 ต\.ค\. 69–28 ต\.ค\. 69/);
  assert.match(H.chkB4({ periods: [] }), /ไม่มีรอบ B4/);
});

test('rsv: ไม่มีของวันนี้หลังเที่ยง/เก่ากว่า 1 วัน → เตือน · หลัง 17:00 น. อ่างเกินครึ่งไม่รายงาน → เตือน', () => {
  const r = Array.from({ length: 40 }, (_, i) => ({ id: 'M' + i }));
  const rv = { last: '2026-12-11', miss: 2, upd: '2026-12-11T01:20:00Z', r };
  assert.equal(H.chkRsv(rv, at('2026-12-11T03:00:00Z')), null, 'วันนี้ 10:00 น.');
  assert.equal(H.chkRsv({ ...rv, last: '2026-12-10' }, at('2026-12-11T04:59:00Z')), null, 'ยังไม่มีของวันนี้ 11:59 น.');
  assert.match(H.chkRsv({ ...rv, last: '2026-12-10' }, at('2026-12-11T05:00:00Z')), /ถึงวันที่ 2026-12-10 \(1 วัน\).*ขั้น rsv/);
  assert.match(H.chkRsv({ ...rv, last: '2026-12-09' }, at('2026-12-10T18:00:00Z')), /\(2 วัน\)/, 'เก่า 2 วัน แม้ยังเช้ามืด');
  assert.equal(H.chkRsv({ ...rv, miss: 20 }, at('2026-12-11T11:00:00Z')), null, 'ครึ่งพอดีไม่เตือน');
  assert.equal(H.chkRsv({ ...rv, miss: 25 }, at('2026-12-11T09:59:00Z')), null, 'ก่อน 17:00 น.');
  assert.match(H.chkRsv({ ...rv, miss: 25 }, at('2026-12-11T10:00:00Z')), /อ่าง 25\/40 แห่งยังไม่รายงาน/);
  assert.match(H.chkRsv(null), /อ่าน data\/rsv\/index.json ไม่ได้/);
});

test('rvr: ไม่ได้ดึงเกิน 12 ชม. → เตือน · สถานีเกินครึ่งไม่ส่งค่าเกิน 24 ชม. → เตือน', () => {
  const r = Array.from({ length: 10 }, (_, i) => ({ id: 'T' + i, t: '2026-12-12 15:00' }));
  const rv = { upd: '2026-12-12T08:10:00Z', last: '2026-12-12 15:00', r };
  assert.equal(H.chkRvr(rv, at('2026-12-12T20:10:00Z')), null, '12 ชม. พอดี');
  assert.match(H.chkRvr(rv, at('2026-12-12T20:11:00Z')), /ไม่ได้ดึงระดับน้ำมา 12 ชม\..*ขั้น rvr/);
  const late = r.map((x, i) => i < 6 ? { ...x, t: '2026-12-11 07:00' } : x);
  assert.equal(H.chkRvr({ ...rv, r: late.map((x, i) => i === 5 ? r[5] : x) }, at('2026-12-12T09:00:00Z')), null, 'ครึ่งพอดีไม่เตือน');
  assert.match(H.chkRvr({ ...rv, r: late }, at('2026-12-12T09:00:00Z')), /สถานีระดับน้ำ 6\/10 แห่งไม่ส่งค่าเกิน 24 ชม\./);
  assert.match(H.chkRvr({ ...rv, eerr: 'HTTP 403' }, at('2026-12-12T09:00:00Z')), /EWS กรมทรัพยากรน้ำไม่ได้.*HTTP 403/);
  assert.match(H.chkRvr(null), /อ่าน data\/rvr\/index.json ไม่ได้/);
});

test('hdFys อ่านปีงบจาก hdata จริงใน index.html (อ่านอย่างเดียว) และเริ่มที่ปีงบ 2561', () => {
  const y = H.hdFys();
  assert.ok(Array.isArray(y) && y.includes(2561) && y.includes(2569), JSON.stringify(y));
});

// DF (19 พ.ย. 69): แบบรับแจ้งเหตุไฟป่า กรมอุทยานฯ — _site/dnpform.json
test('dnp: ดึงไม่ได้เกิน 6 ชม. / อ่านไม่ได้เลย / ช่วงไฟป่าไม่มีรายการปีงบนี้ → เตือน · ปกติ → ไม่เตือน', () => {
  const t = at('2027-02-01T03:00:00Z'), ok = { generated: '2027-02-01T02:50:00Z', src: 'sheet', sheets: [{ k: 'สบอ.1', raw: 5, tab: 5, n: 3 }], rows: [{ fy: 2570 }] };
  assert.equal(H.chkDnp(ok, t), null);
  assert.match(H.chkDnp(null, t), /ไม่มี dnpform\.json/);
  assert.match(H.chkDnp({ ...ok, src: 'none', err: 'HTTP 401' }, t), /อ่านตารางไม่ได้เลย: HTTP 401.*DF_SRC/);
  assert.equal(H.chkDnp({ ...ok, src: 'state', generated: '2027-01-31T23:00:00Z' }, t), null, 'ดึงไม่ได้ 4 ชม. ยังไม่เตือน');
  assert.match(H.chkDnp({ ...ok, src: 'state', generated: '2027-01-31T19:00:00Z', err: 'HTTP 403' }, t), /ดึงไม่ได้ตั้งแต่ .*\(8\.0 ชม\.\) HTTP 403/);
  assert.match(H.chkDnp({ ...ok, sheets: [{ k: 'สบอ.1', raw: 5, tab: 5, n: 3 }, { k: 'สบอ.7', raw: 0, tab: 0, n: 0, err: 'แท็บคำตอบ: HTTP 404' }] }, t), /อ่านตาราง สบอ\.7 ไม่ได้/);
  assert.match(H.chkDnp({ ...ok, rows: [{ fy: 2569 }] }, t), /ยังไม่มีรายการปีงบ 2570 .*มีถึงปีงบ 2569/);
  assert.equal(H.chkDnp({ ...ok, rows: [{ fy: 2569 }] }, at('2026-12-20T03:00:00Z')), null, 'ธ.ค. ยังไม่ถึงช่วงไฟป่า');
  assert.equal(H.chkDnp({ ...ok, rows: [] }, at('2027-06-01T03:00:00Z')), null, 'หลัง 30 เม.ย. ไม่เตือนเรื่องไม่มีรายการ');
  // 21 ธ.ค. 69: ฉบับบนเว็บตัดแถวปีงบที่ Excel อส. มีแล้ว (skip/fyMax)
  assert.equal(H.chkDnp({ ...ok, rows: [], skip: { 2570: 4 }, fyMax: 2570 }, t), null, 'ปีงบนี้ถูกตัดเพราะ Excel มีแล้ว = มีรายการ');
  assert.match(H.chkDnp({ ...ok, rows: [], skip: { 2569: 153 }, fyMax: 2569 }, t), /มีถึงปีงบ 2569/);
});

test('chkNdmi: ไม่มีไฟล์ไม่เตือน · ภาพล่าสุดเก่ากว่า 20 วัน · มีค่าปกติแต่รอบล่าสุดไม่มี sa', () => {
  const t = Date.parse('2026-12-31T03:00:00Z');
  assert.equal(H.chkNdmi(null, true, t), null, 'ยังไม่เคยรัน workflow ndmi');
  assert.match(H.chkNdmi({ periods: [] }, false, t), /ไม่มีรอบ/);
  const nd = { periods: [{ p: '202612b', last: '20261212', sa: {} }] };
  assert.equal(H.chkNdmi(nd, true, t), null, '19 วัน');
  assert.match(H.chkNdmi(nd, true, Date.parse('2027-01-02T03:00:00Z')), /21 วัน/);
  assert.match(H.chkNdmi({ periods: [{ p: '202612b', last: '20261230' }] }, true, t), /ค่าปกติ/);
  assert.equal(H.chkNdmi({ periods: [{ p: '202612b', last: '20261230' }] }, false, t), null, 'ยังไม่มีค่าปกติ = ไม่เตือนเรื่อง sa');
});

test('health chkPend: รอผลเกิน 2 ชม. = เตือน', () => {
  const { chkPend } = require('../scripts/health'), T = Date.UTC(2026, 11, 16, 2), at = m => new Date(T - m * 6e4).toISOString();
  assert.equal(chkPend({ pending: true, since: at(60) }, T), null);
  assert.match(chkPend({ pending: true, since: at(150), run: 'x' }, T), /2\.5 ชม\./);
  assert.equal(chkPend({ ok: true }, T), null); assert.equal(chkPend(null, T), null);
});
