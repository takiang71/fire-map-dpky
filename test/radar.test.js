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

// ── Longdo Weather แหล่งหลัก (25 ธ.ค. 69) ──
const { grab, load, HTML } = require('./helpers.cjs');
const K = 'k'.repeat(32), NOW = Date.UTC(2026, 11, 25, 5, 0), sec = m => (NOW - m * 6e4) / 1000;

test('lgState: คีย์ผ่าน = lk · ถูกปฏิเสธ/ภาพเก่า = lde ไม่ส่งคีย์ · สะดุดชั่วคราว = คงคีย์ที่เคยผ่าน', () => {
  assert.equal(R.okKey(' ' + K + '\n'), K); assert.equal(R.okKey('a b'), ''); assert.equal(R.okKey('<script>alert(1)</script>'), '');
  const last = R.lgLast({ radar: { past: [{ time: sec(30) }, { time: sec(15) }, { time: 'x' }, null, { time: sec(-60) }] } }, NOW);
  assert.equal(last, NOW - 15 * 6e4); assert.equal(R.lgLast({}, NOW), 0); assert.equal(R.lgLast(null, NOW), 0);
  assert.deepEqual(R.lgState(K, { status: 200, last }, null, NOW), { lk: K });
  assert.match(R.lgState(K, { status: 403 }, { lk: K }, NOW).lde, /403.*คีย์/);
  assert.match(R.lgState(K, { status: 200, last: NOW - 7 * 36e5 }, { lk: K }, NOW).lde, /เก่าเกิน/);
  assert.match(R.lgState(K, { status: 200, last: 0 }, { lk: K }, NOW).lde, /ไม่มีภาพ/);
  for (const r of [{ status: 429 }, { status: 503 }, { status: 0, err: 'TimeoutError' }]) {
    assert.deepEqual(R.lgState(K, r, { lk: K }, NOW), { lk: K });
    assert.ok(R.lgState(K, r, { lk: 'o'.repeat(32) }, NOW).lde && !R.lgState(K, r, null, NOW).lk);
  }
});

test('health chkRadar: ใช้ Longdo ได้ = ไม่เตือนเรื่องภาพกรมอุตุฯ · คีย์มีปัญหา = เตือน', () => {
  const { chkRadar } = require('../scripts/health');
  assert.equal(chkRadar({ last: null, err: 'HTTP 403', lk: K }, NOW), null);
  assert.match(chkRadar({ last: null, lde: 'HTTP 403' }, NOW), /LONGDO_KEY.*ซ่อนอยู่/);
  assert.match(chkRadar({ last: '202612250445', lde: 'HTTP 403' }, NOW), /ใช้ภาพกรมอุตุฯ แทน/);
});

test('หน้าเว็บ rdLgF: 13 ภาพใน 3 ชม. ห่าง ≥14 นาที เก่า→ใหม่ · ทิ้งพยากรณ์/เก่าเกิน 6 ชม. · เวลาอ่านได้ทั้งสองแหล่ง', () => {
  const src = [/const RDLG=.*\n/, /const rdtB=.*\n/, /const rdKey=.*\n/, /function rdLgF[\s\S]*?map\(String\)\}/, /function rdTmF.*\n/].map(r => grab(r)).join('\n');
  const m = load(src, ['rdLgF', 'rdTmF', 'rdtMs', 'rdKey'], { BN_BASE: 'data/burn/' }), J = a => ({ radar: { past: a.map(t => ({ time: t })) } });
  const q = m.rdLgF(J(Array.from({ length: 24 }, (_, i) => sec(5 + 15 * i))), NOW);
  assert.equal(q.length, 13); assert.equal(+q.at(-1), sec(5)); assert.equal(+q[0], sec(185)); assert.equal(m.rdtMs(q.at(-1)), NOW - 5 * 6e4);
  assert.equal(m.rdLgF(J(Array.from({ length: 72 }, (_, i) => sec(5 * i))), NOW).length, 13); /* ภาพทุก 5 นาที = เลือกทุก 15 */
  assert.deepEqual(m.rdLgF(J([sec(-30), sec(400)]), NOW), []); assert.deepEqual(m.rdLgF({}, NOW), []); assert.deepEqual(m.rdLgF(null, NOW), []);
  assert.deepEqual(m.rdTmF({ f: ['202612250445', '202612242200', 'x'] }, NOW), ['202612250445']); assert.equal(m.rdtMs('202612250445'), NOW - 15 * 6e4);
  assert.equal(m.rdKey(K), K); assert.equal(m.rdKey('../x'), ''); assert.equal(m.rdKey(undefined), '');
});

test('แถวเรดาร์: เริ่มแบบซ่อน (data-nd) · ปุ่มภาคสนามเคารพ · ไม่ฝังคีย์ในโค้ด · ภาพ Longdo ไม่ถูกฝากไว้ใน _site', () => {
  assert.match(HTML, /<div class="row" data-nd="1"[^>]*>(?:(?!<\/div>).)*data-k="rad"/); assert.match(HTML, /\.row\[data-nd\]\{display:none!important\}/);
  assert.match(grab(/const fzHd=.*\n/), /data-nd/); assert.ok(!/[?&]key=[0-9a-f]{32}/.test(HTML));
  const s = require('fs').readFileSync(require('path').join(__dirname, '../scripts/sync_radar.js'), 'utf8'); assert.ok(!/layer\/\$\{|\.pmtiles/.test(s));
});
