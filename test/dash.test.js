// แดชบอร์ด: ตัวใหญ่ของการ์ดบนต้องใช้กับตัวเลขหลักเท่านั้น (26 ธ.ค. 69 คำว่า "ใหม่" ในบรรทัดเล็กเคยใหญ่เท่าตัวเลข)
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const H = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
test('แดชบอร์ด: ขนาดตัวเลขใหญ่ไม่ลามไปถึง <b> ในบรรทัดเล็ก', () => {
  assert.ok(/\.ds-k>b\{[^}]*font-size/.test(H), 'ต้องมีขนาดของตัวเลขหลัก');
  assert.ok(!/\.ds-k b(\s+em)?\{[^}]*font-size/.test(H), 'ห้ามใช้ .ds-k b กับ font-size (โดน <b> จาก dsPct ใน <small>)');
});
