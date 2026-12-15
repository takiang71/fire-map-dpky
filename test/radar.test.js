// เรดาร์ฝนคอมโพสิทกรมอุตุฯ (scripts/lib/radar.js) — รูปแบบ images_composite.list จริง 16 ธ.ค. 69
const test = require('node:test'), assert = require('node:assert/strict');
const R = require('../scripts/lib/radar'), { readPNG, palettePNG } = require('../scripts/lib/png');

test('parseList: จับคู่เวลา UTC กับไฟล์ · เรียงเก่า→ใหม่ · ข้ามบรรทัดเสีย/ซ้ำ', () => {
  const o = R.parseList('# x\nbackground_THA.png "2026-12-15 23:15" overlay=zr/24.png\r\nbackground_THA.png "2026-12-15 23:00" overlay=23.png\nbackground_THA.png "2026-12-15 23:00" overlay=zr/23.png\nbackground_THA.png "2026-12-15 22:45" overlay=../x.png\n<html>');
  assert.deepEqual(o, [{ t: '202612152300', f: 'zr/23.png' }, { t: '202612152315', f: 'zr/24.png' }]);
  assert.deepEqual(R.parseList('<html>404</html>'), []);
  assert.equal(R.ms('202612152315'), Date.UTC(2026, 11, 15, 23, 15));
});

test('มุมภาพ: สัดส่วนเมอร์เคเตอร์ตรงกับภาพ 1800×2644', () => {
  const Y = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 180 / Math.PI, [a, b, c] = R.COORDS;
  assert.ok(Math.abs((Y(a[1]) - Y(c[1])) / (b[0] - a[0]) - 2644 / 1800) < .002);
});

test('toPal: เข้ารหัสพาเลตแล้วอ่านกลับได้สีเดิม · สีเกิน 255 = null', () => {
  const px = Uint8Array.from([0, 0, 0, 0, 84, 164, 49, 255, 227, 69, 245, 255, 84, 164, 49, 255]), q = R.toPal(px);
  assert.deepEqual(q.pal, ['#000000', '#54a431', '#e345f5']);
  assert.deepEqual([...readPNG(palettePNG(2, 2, q.px, q.pal, q.alpha)).rgba], [...px]);
  const big = new Uint8Array(300 * 4); for (let i = 0; i < 300; i++) big.set([i & 255, i >> 8, 1, 255], i * 4);
  assert.equal(R.toPal(big), null);
});

test('health chkRadar: ภาพเก่าเกิน 6 ชม./ไม่มีภาพ = เตือน', () => {
  const { chkRadar } = require('../scripts/health'), T = Date.UTC(2026, 11, 15, 23, 40);
  assert.equal(chkRadar({ last: '202612152315' }, T), null);
  assert.match(chkRadar({ last: '202612151200', err: 'HTTP 403' }, T), /HTTP 403/);
  assert.match(chkRadar({ last: null }, T), /ไม่มีภาพ/);
  assert.match(chkRadar(null, T), /อ่าน/);
});
