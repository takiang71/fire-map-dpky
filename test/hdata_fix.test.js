// รายการแก้สถานีฯ ที่ผู้ใช้สั่ง (scripts/lib/hdata_fix.js) ต้องอยู่ในบล็อก hdata ของ index.html เสมอ แม้นำเข้า Excel ใหม่
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { FIX, applyFix } = require('../scripts/lib/hdata_fix');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const H = JSON.parse(html.match(/<script type="application\/json" id="hdata">([\s\S]*?)<\/script>/)[1]);

test('hdata ในเว็บใช้ค่าที่แก้แล้วครบทุกจุด', () => {
  const n = FIX.reduce((s, f) => s + f.at.length, 0), rows = H.r.map(r => [...r]);
  assert.deepEqual(applyFix(H, rows), { n: 0, miss: [] });
  const on = (f, r) => f.at.some(([d, ...p]) => [Date.parse(d) / 864e5, ...p].join() === r.slice(0, 4).join());
  rows.forEach(r => { for (const f of FIX) if (on(f, r)) r[10] = H.st.indexOf(f.from) });
  assert.deepEqual(applyFix(H, rows), { n, miss: [] });
  assert.deepEqual(rows, H.r);
});
test('จุดที่หาไม่พบหรือค่าเดิมไม่ตรง = รายงาน ไม่แก้', () => {
  const D = { st: ['ก', 'ข', 'ค'] }, rows = [[0, 1, 2, 3, 0, 0, 0, 0, 0, 0, 2, 0]];
  const r = applyFix(D, rows, [{ k: 'st', from: 'ก', to: 'ข', at: [['1970-01-01', 1, 2, 3], ['1970-01-02', 1, 2, 3]] }]);
  assert.equal(r.n, 0); assert.equal(r.miss.length, 2); assert.equal(rows[0][10], 2);
});
