// id ซ้ำใน HTML ของหน้าแรก (29 ธ.ค. 69: แถบความเข้มเงาภูเขาใช้ id hs-o ซ้ำกับปุ่ม "เปิดการ์ดวิเคราะห์สถิติ" → ปุ่มเดิมกดไม่ได้ โดย check_site ไม่จับ)
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const dup = h => { const n = {}; for (const m of h.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').matchAll(/<[a-z][^>]*?\sid="([^"]+)"/gi)) n[m[1]] = (n[m[1]] || 0) + 1; return { n, d: Object.keys(n).filter(k => n[k] > 1) } };
test('index.html ไม่มี id ซ้ำ', () => {
  assert.deepEqual(dup('<b id="a"></b><i class="x" id="a"></i><script>"<b id=\'c\'>"</script>').d, ['a']);
  const r = dup(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'));
  assert.ok(Object.keys(r.n).length > 200, 'อ่าน id ได้น้อยผิดปกติ: ' + Object.keys(r.n).length); assert.deepEqual(r.d, []);
});
