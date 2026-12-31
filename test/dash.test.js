// แดชบอร์ด: ตัวใหญ่ของการ์ดบนต้องใช้กับตัวเลขหลักเท่านั้น (26 ธ.ค. 69 คำว่า "ใหม่" ในบรรทัดเล็กเคยใหญ่เท่าตัวเลข)
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const H = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
test('แดชบอร์ด: ขนาดตัวเลขใหญ่ไม่ลามไปถึง <b> ในบรรทัดเล็ก', () => {
  assert.ok(/\.ds-k>b\{[^}]*font-size/.test(H), 'ต้องมีขนาดของตัวเลขหลัก');
  assert.ok(!/\.ds-k b(\s+em)?\{[^}]*font-size/.test(H), 'ห้ามใช้ .ds-k b กับ font-size (โดน <b> จาก dsPct ใน <small>)');
});
// 27 ธ.ค. 69: ตัวเลขเทียบ + ป้ายช่วงเวลาของแดชบอร์ด (ฟังก์ชันล้วน ดึงจาก index.html)
const vm = require('node:vm');
const line = a => { const i = H.indexOf(a); assert.ok(i > 0, 'ไม่พบ ' + a); return H.slice(i, H.indexOf('\n', i)) };
const run = (src, name, ctx = {}) => vm.runInNewContext(src + ';' + name, ctx);
test('dsCmp: เทียบค่าเฉลี่ย 5 ปี — น้อยกว่าเฉลี่ยต้องไม่ขึ้นว่าสูง แม้ปีก่อนเป็น 0', () => {
  const f = run(line('const dsCmp='), 'dsCmp'), o = x => JSON.parse(JSON.stringify(x));
  assert.deepEqual(o(f(3, 9.4)), { s: -1, d: -6.4, p: -68, w: 'ต่ำกว่าเฉลี่ย' });
  assert.deepEqual(o(f(7, 0.2)), { s: 1, d: 6.8, p: null, w: 'สูงกว่าเฉลี่ย' });
  assert.equal(f(0, 0).s, 0); assert.equal(f(3, null), null);
});
test('dsVrT: อัตราระบายอากาศที่ข้อมูลไม่ครบวันต้องบอกช่วงเวลาจริง ไม่ใช่ "ทั้งวัน"', () => {
  const thTime = t => new Date(t + 7 * 36e5).toISOString().slice(11, 16), vrHr = run(line('const vrHr='), 'vrHr', { thTime }), f = run(line('const dsVrT='), 'dsVrT', { thTime, vrHr });
  const h9 = Date.parse('2026-12-31T09:00Z'); assert.equal(vrHr(h9, h9), 'ราว 16:00'); assert.equal(vrHr(h9 - 6 * 36e5, h9), '10:00–16:00');
  assert.match(f({ part: false }), /ทั้งวัน/);
  assert.equal(f({ part: true, f: Date.parse('2026-12-26T12:00Z'), l: Date.parse('2026-12-26T23:00Z') }), 'เฉพาะช่วง 19:00–06:00 น.');
  assert.doesNotMatch(f({ part: true }), /ทั้งวัน/);
});
test('แดชบอร์ด: แถวการ์ดไม่เตี้ยกว่าเนื้อหา และบอกได้ว่าไม่มีไฟหรือไม่มีข้อมูล', () => {
  assert.ok(/\.ds-g\{[^}]*minmax\(min-content,1fr\)/.test(H), 'แถวต้องเป็น minmax(min-content,…) ไม่งั้นจอเตี้ยตัดเนื้อหา');
  assert.ok(H.includes('ยังบอกไม่ได้ว่ามีจุดความร้อนหรือไม่'));
});
// 27 ธ.ค. 69: กดตัวเลขบนแดชบอร์ด = แผนที่แสดงเฉพาะข้อมูลนั้น (DSM)
test('dsmIn: จับคู่พื้นที่/สถานีฯ ตรงกับแถวในตาราง (นอกพื้นที่อนุรักษ์รวมทุกสถานีฯ · ช่องว่างในชื่อไม่มีผล)', () => {
  const f = run(line('const dsmIn='), 'dsmIn', { dsNk: s => String(s).replace(/\s+/g, '') });
  assert.equal(f('ar', 'อุทยานแห่งชาติทับลาน', 'อุทยานแห่งชาติทับลาน', ''), true);
  assert.equal(f('ar', 'อุทยานแห่งชาติทับลาน', 'อุทยานแห่งชาติปางสีดา', ''), false);
  assert.equal(f('ar', 'นอกพื้นที่อนุรักษ์', 'นอกพื้นที่อนุรักษ์|สถานีควบคุมไฟป่าทับลาน', ''), true);
  assert.equal(f('ar', 'นอกพื้นที่อนุรักษ์', '', ''), true);
  assert.equal(f('st', 'สถานีควบคุมไฟป่าตาพระยา - ปางสีดา', '', 'สถานีควบคุมไฟป่าตาพระยา-ปางสีดา'), true);
  assert.equal(f('st', 'ไม่มี', '', undefined), true); assert.equal(f('', '', 'ก', 'ข'), true);
});
test('แดชบอร์ด: ทุกคำสั่งใน data-go มีตัวรับ', () => {
  const Q = new RegExp(line('const DSMQ=').match(/DSMQ=\/(.*?)\/,/)[1]), A = H.slice(H.indexOf('function dsRender(){'));
  const K = [...A.matchAll(/data-go=\\?"([a-z0-9]+)/g)].map(m => m[1]).concat([...A.matchAll(/(?:tile\('ds-k\w+',|dsGoB\()'([a-z0-9]+)/g)].map(m => m[1]));
  assert.ok(K.length > 8, K.join()); for (const k of K) assert.ok(Q.test(k) || k === 'st' || k === 'wx', 'data-go ไม่มีตัวรับ: ' + k);
});
