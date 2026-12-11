// AK บันทึกเงื่อนไข / กราฟสรุปสถิติ (11 ธ.ค. 69 ผู้ใช้สั่ง "ทำข้อ 1, 4, 6"): akWQPut akSChD akSChSvg ในบล็อก lz-ul
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');

const Q = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(function akWQPut\([\s\S]*?)\nconst akWQRow=/);
const C = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(function akSChD\([\s\S]*?)\nfunction akSCh\(\)/);
const ESC = `const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));`;
const W = load(ESC + '\n' + Q + '\n' + C, ['akWQPut', 'akSChD', 'akSChSvg']);

test('akWQPut: เพิ่ม / ชื่อซ้ำ = แทนที่ / ไม่มีชื่อ / เกิน 30 ชุด · เก็บสำเนา', () => {
  const w = { c: [{ f: 'สถานะ', o: 'eq', v: 'ปกติ' }], a: 1 };
  let r = W.akWQPut([], ' ยังไม่เสร็จ ', w);
  assert.equal(r.L.length, 1); assert.equal(r.L[0].n, 'ยังไม่เสร็จ'); assert.equal(r.rep, false);
  w.c[0].v = 'x'; assert.equal(r.L[0].w.c[0].v, 'ปกติ');
  r = W.akWQPut(r.L, 'ยังไม่เสร็จ', w); assert.equal(r.L.length, 1); assert.equal(r.rep, true); assert.equal(r.L[0].w.c[0].v, 'x');
  assert.match(W.akWQPut([], '  ', w).e, /ชื่อ/);
  const L30 = Array.from({ length: 30 }, (x, i) => ({ n: 'n' + i, w }));
  assert.match(W.akWQPut(L30, 'ใหม่', w).e, /30/);
  assert.equal(W.akWQPut(L30, 'n3', w).L.length, 30);
});

test('akSChD: เฉพาะค่าตัวเลข > 0 · เกินจำนวน = รวม "อื่น ๆ"', () => {
  const RW = [['ก', 5, 1.5], ['ข', 0, 2], ['ค', 3, null], ['ง', 2, 4], ['จ', 1, 1]];
  assert.deepEqual(W.akSChD(RW, 1, 10), [['ก', 5], ['ค', 3], ['ง', 2], ['จ', 1]]);
  assert.deepEqual(W.akSChD(RW, 1, 3), [['ก', 5], ['ค', 3], ['อื่น ๆ (2 กลุ่ม)', 3]]);
  assert.deepEqual(W.akSChD(RW, 2, 10).map(x => x[0]), ['ก', 'ข', 'ง', 'จ']);
});

test('akSChSvg: แท่ง/วงกลม เป็น SVG ถูกรูป · ข้อความ escape · วงกลมกลุ่มเดียว = circle', () => {
  const D = [['<ปกติ>', 5], ['เสร็จแล้ว', 3]];
  const b = W.akSChSvg('ชั้น & ทดสอบ', 'ย่อย', D, 'b', ['#111111']);
  assert.match(b, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="640" height="\d+"/);
  assert.equal((b.match(/<rect x=/g) || []).length, 2);
  assert.ok(b.includes('&lt;ปกติ&gt;') && b.includes('ชั้น &amp; ทดสอบ') && !b.includes('<ปกติ>'));
  const p = W.akSChSvg('t', 's', D, 'p', ['#a00000', '#00a000']);
  assert.equal((p.match(/<path /g) || []).length, 2);
  assert.ok(p.includes('62.5%') && p.includes('37.5%'));
  assert.match(W.akSChSvg('t', 's', [['ก', 4]], 'p', ['#a00000']), /<circle /);
});
