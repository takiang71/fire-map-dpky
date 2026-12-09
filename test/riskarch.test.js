// คลังผลดัชนีเสี่ยงรายวัน (scripts/lib/riskarch.js — ผู้ใช้สั่งเก็บ 9 ธ.ค. 69)
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const A = require('../scripts/lib/riskarch');
/* ตาราง 2×2 จุด 0.25° ค่า/100: ชั่วโมง 0–23 ของรอบ 00Z ค่าคงที่ต่อชั่วโมง = ชั่วโมง+1 (×100) */
const gfs = (cyc, n) => ({ cyc, x0: 101, y0: 14, d: .25, dy: .25, nx: 2, ny: 2, q: 100, h: [...Array(n).keys()], v: [...Array(n).keys()].map(k => Buffer.from([k + 1, k + 1, k + 1, k + 1]).toString('base64')) });
test('vrDays: เฉลี่ย/สูงสุดของวัน UTC ที่พิกัดหน่วย · ครอบไม่ถึง 21 ชม. = null · นอกตาราง = null', () => {
  const V = A.vrDays(gfs('2026-12-10T00Z', 24));
  assert.deepStrictEqual(V.unit('2026-12-10', 14.1, 101.1), [1250, 2400]);
  assert.strictEqual(V.unit('2026-12-10', 15, 101.1), null);
  assert.strictEqual(A.vrDays(gfs('2026-12-10T06Z', 18)).unit('2026-12-10', 14.1, 101.1), null);
  assert.strictEqual(A.vrDays(null), null);
});
test('snap + append: ต่อคอลัมน์ VR, องค์ประกอบ FWI ตามวัน, วันละบรรทัดเดียว', () => {
  const K = { generated: 'x', model: 'M2', cols: ['หน่วย', 'lat', 'lon'], days: [{ d: '2026-12-10', lead: 0, run: 'r', tm: [['ก|ข', 14.1, 101.1, 3, .03, 20, 1, .01]], st: [] }] };
  const om = { upd: 'u', days: ['2026-12-09', '2026-12-10'], g: { '14.00,101.00': [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]] } };
  const now = Date.parse('2026-12-09T23:30:00Z'), R = A.snap(K, gfs('2026-12-10T00Z', 24), om, now);
  assert.strictEqual(R.iss, '2026-12-10'); assert.strictEqual(R.run, 'u');
  assert.deepStrictEqual(R.days[0].tm[0].slice(-2), [1250, 2400]);
  assert.deepStrictEqual(R.g['14.00,101.00'], [[7, 8, 9, 10, 11, 12]]);
  assert.deepStrictEqual(A.snap(K, null, null, now).days[0].tm[0].slice(-2), [null, null]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ra-'));
  assert.ok(A.append(dir, R)); assert.strictEqual(A.append(dir, R), null);
  assert.strictEqual(fs.readFileSync(path.join(dir, '2026-12.jsonl'), 'utf8').trim().split('\n').length, 1);
});
