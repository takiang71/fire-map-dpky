/* สไลด์นำเสนอ present/index.html: ทุกสไลด์ของทุกชุดต้องมีบทพูดเต็มหนึ่งบทพร้อมเวลา และรวมแล้วไม่เกินเวลาเป้าหมายของชุด */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'present', 'index.html'), 'utf8');
const secs = [...h.matchAll(/<section class="s[^>]*data-m="(\w+)"[^>]*>([\s\S]*?)<\/section>/g)].map(m => ({
  m: m[1], nt: [...m[2].matchAll(/<aside class="nt" data-n="(\w+)" data-t="(\d+)">([\s\S]*?)<\/aside>/g)].map(x => ({ n: x[1], t: +x[2], x: x[3] }))
}));
const min = k => +h.match(new RegExp('[{,]' + k + ":\\{t:'[^']*',min:(\\d+)"))[1];

for (const k of 'befact') test('บทพูดครบและไม่เกินเวลา ชุด ' + k, () => {
  const L = secs.filter(s => s.m.includes(k)); let sum = 0;
  assert.ok(L.length >= 9);
  L.forEach((s, i) => { const a = s.nt.filter(n => n.n.includes(k)); assert.equal(a.length, 1, 'สไลด์ที่ ' + (i + 1) + ' มีบท ' + a.length); sum += a[0].t; });
  assert.ok(sum <= min(k) * 60, sum + ' วินาที เกิน ' + min(k) + ' นาที');
});

test('เวลาต่อหน้าพอสำหรับความยาวบท (ไม่เกิน ~10 อักขระ/วินาที)', () => {
  for (const s of secs) for (const n of s.nt) {
    const c = n.x.replace(/<i>[\s\S]*?<\/i>/g, '').replace(/<[^>]+>/g, '').length;
    assert.ok(c / n.t <= 10, n.n + ' ' + (c / n.t).toFixed(1) + ' อักขระ/วิ: ' + n.x.slice(0, 40));
  }
});

test('ฉบับไฟล์เดียว (present_single): ฝังครบ ไม่เหลืออ้างไฟล์ภายนอก', () => {
  const o = require('../scripts/present_single').single(h, '1 ม.ค. 70');
  assert.ok(!/(?:src|href)="(?!https:|data:|#|\?)[^"]*\.\w+"/.test(o.replace(/<script>[\s\S]*?<\/script>/g, '')));
  assert.ok(!/<(?:script|link|img)[^>]+(?:src|href)="https?:/.test(o));
  assert.equal((o.match(/<img src="data:image/g) || []).length, (h.match(/<img src="/g) || []).length);
});

test('ใบแบบทดสอบ (handout.html) ใช้คำถามและเฉลยเดียวกับสไลด์', () => {
  const g = fs.readFileSync(path.join(__dirname, '..', 'present', 'handout.html'), 'utf8');
  const pick = c => [...h.match(new RegExp('<div class="' + c + '">([\\s\\S]*?)</section>'))[1].matchAll(/<\/i><p>(.*?)<\/p>/g)].map(m => m[1]);
  const q = pick('grid2 qz'), a = pick('grid2 qz an');
  assert.equal(q.length, 8); assert.equal(a.length, 8);
  assert.deepEqual([...g.matchAll(/<div class="q"><i>\d<\/i><div><p>(.*?)<\/p>/g)].map(m => m[1]), q);
  for (const x of a) assert.ok(g.includes('<td>' + x + '</td>'), x);
});
