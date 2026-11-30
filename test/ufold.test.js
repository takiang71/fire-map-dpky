// โฟลเดอร์ชั้นข้อมูลใน Layer Manager (30 พ.ย. 69 ผู้ใช้ขอ: ลากชั้นวางทับกัน = รวมเป็นโฟลเดอร์ ทั้งชั้นในเครื่องและจากเซิร์ฟเวอร์)
//  - ส่วนหลัก (ufArr…ufFd ในโค้ดหลัก) + การกระทำ (ufNew ufAct ufMove ufDropL ufDropF ในบล็อก lz-ul) ดึงจาก index.html มารันใน Node
//  - วางกลางแถว = รวมเป็นโฟลเดอร์ · ขอบบน/ล่าง = แทรก · หลังสมาชิกตัวสุดท้าย = ออกจากโฟลเดอร์ · ย้ายทั้งโฟลเดอร์ · สมาชิกติดกันเสมอ
//  - ชั้นเซิร์ฟเวอร์: โฟลเดอร์ fm-ulsg + ลำดับ fm-ulso เก็บในเครื่อง · GIO.toKML ใส่ Folder ซ้อนเมื่อมี fd (ไม่มี = ผลเดิม)
const test = require('node:test'), assert = require('node:assert/strict');
const { HTML, grab, load } = require('./helpers.cjs');

const MAIN = grab(/(UL\.F=ulLS\('fm-ulfd'\)\|\|\{\};[\s\S]*?)\nconst UFI=/);
const LZ = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(function ufNew\([\s\S]*?)<\/script>/);
const NAMES = ['ufArr', 'ufG', 'ufSetG', 'ufNorm', 'ufSave', 'ufCommit', 'ufSOrd', 'ufFd', 'ufNew', 'ufMove', 'ufDropL', 'ufDropF'];

function env(L, S = []) {
  const ls = {}, saved = [], toasts = [];let n = 0;
  const UL = { L, S, SD: {}, SV: {}, lok: 1, db: true, x: null };
  const E = {
    UL, saved, toasts, ls,
    ulLS: (k, v) => { if (v === undefined) return ls[k] === undefined ? null : JSON.parse(ls[k]); if (v === null) delete ls[k]; else ls[k] = JSON.stringify(v) },
    ulSave: l => saved.push(l.id), ulId: () => 'f' + (++n), ulOrder: () => {}, ulList: () => {}, toast: m => toasts.push(m),
  };
  const w = load(MAIN + '\n' + LZ, NAMES, E);
  return Object.assign(E, w);
}
const lay = (...ids) => ids.map(id => ({ id, name: id, vis: true }));
const ord = w => w.UL.L.map(o => o.id + (o.g ? '@' + o.g : '')).join(' ');

test('วางกลางแถวชั้นที่ไม่อยู่ในโฟลเดอร์ = สร้างโฟลเดอร์ใหม่ (ชั้นที่ลากอยู่ใต้เป้า) · z ตามลำดับใหม่ + บันทึก', () => {
  const w = env(lay('A', 'B', 'C'));
  const m = w.ufDropL('l', w.UL.L[2], { k: 'lA', z: 'm' });
  assert.equal(ord(w), 'A@f1 C@f1 B');
  assert.deepEqual(w.UL.F.f1, { n: 'โฟลเดอร์ 1', o: 1, s: 'l' });
  assert.match(m, /สร้าง "โฟลเดอร์ 1"/);
  assert.deepEqual(w.UL.L.map(l => l.z), [0, 1, 2]);
  assert.ok(w.saved.includes('A') && w.saved.includes('C'), 'บันทึก g ลง IndexedDB');
  assert.deepEqual(JSON.parse(w.ls['fm-ulfd']), w.UL.F);
});

test('กลางหัวโฟลเดอร์ = เข้าโฟลเดอร์ (บนสุด) · ก่อนหัว = นอกโฟลเดอร์ · หลังสมาชิกตัวสุดท้าย = ออก · กลางแถวในโฟลเดอร์ = เข้าโฟลเดอร์นั้น', () => {
  const w = env(lay('A', 'B', 'C', 'D'));
  w.ufDropL('l', w.UL.L[1], { k: 'lA', z: 'm' });
  assert.equal(ord(w), 'A@f1 B@f1 C D');
  assert.equal(w.ufDropL('l', w.UL.L[3], { g: 'f1', z: 'm' }), 'ย้ายเข้าโฟลเดอร์ "โฟลเดอร์ 1" แล้ว');
  assert.equal(ord(w), 'D@f1 A@f1 B@f1 C');
  w.ufDropL('l', w.UL.L[1], { g: 'f1', z: 'b' });
  assert.equal(ord(w), 'A D@f1 B@f1 C');
  assert.equal(w.ufDropL('l', w.UL.L[1], { k: 'lB', z: 'a' }), 'นำออกจากโฟลเดอร์แล้ว');
  assert.equal(ord(w), 'A B@f1 D C');
  w.ufDropL('l', w.UL.L[3], { k: 'lB', z: 'm' });
  assert.equal(ord(w), 'A B@f1 C@f1 D');
  w.ufDropL('l', w.UL.L[0], { k: 'lB', z: 'b' });
  assert.equal(ord(w), 'A@f1 B@f1 C@f1 D', 'แทรกก่อนสมาชิก = เข้าโฟลเดอร์');
});

test('โฟลเดอร์ปิดอยู่: หลังหัว = นอกโฟลเดอร์ · เปิดอยู่: หลังหัว = เข้าโฟลเดอร์ · วางเข้าแล้วโฟลเดอร์เปิด', () => {
  const w = env(lay('A', 'B', 'C'));
  w.ufDropL('l', w.UL.L[1], { k: 'lA', z: 'm' });
  w.UL.F.f1.o = 0;
  w.ufDropL('l', w.UL.L[2], { g: 'f1', z: 'a' });
  assert.equal(ord(w), 'A@f1 B@f1 C');
  w.UL.F.f1.o = 1;
  w.ufDropL('l', w.UL.L[2], { g: 'f1', z: 'a' });
  assert.equal(ord(w), 'C@f1 A@f1 B@f1');
  w.UL.F.f1.o = 0;
  w.ufDropL('l', w.UL.L[0], { g: 'f1', z: 'm' });
  assert.equal(w.UL.F.f1.o, 1);
});

test('ย้ายทั้งโฟลเดอร์ · สมาชิกคนสุดท้ายออก = ลบโฟลเดอร์ · ufNorm รวมสมาชิกที่กระจัดกระจาย / สร้างโฟลเดอร์ที่หายคืน', () => {
  const w = env(lay('A', 'B', 'C', 'D'));
  w.ufDropL('l', w.UL.L[1], { k: 'lA', z: 'm' });
  w.ufDropF('l', 'f1', { k: 'lD', z: 'a' });
  assert.equal(ord(w), 'C D A@f1 B@f1');
  w.ufDropF('l', 'f1', { k: 'lC', z: 'b' });
  assert.equal(ord(w), 'A@f1 B@f1 C D');
  w.ufDropL('l', w.UL.L[0], { k: 'lD', z: 'a' });
  w.ufDropL('l', w.UL.L[0], { k: 'lD', z: 'a' });
  assert.equal(ord(w), 'C D B A');
  assert.deepEqual(w.UL.F, {}, 'โฟลเดอร์ว่างถูกลบ');
  const v = env([{ id: 'A', g: 'x' }, { id: 'B' }, { id: 'C', g: 'x' }]);
  v.ufNorm('l');
  assert.equal(ord(v), 'A@x C@x B');
  assert.equal(v.UL.F.x.s, 'l');
  const u = env([{ id: 'A' }]); u.UL.lok = 0; u.UL.F.k = { n: 'k', o: 1, s: 'l' }; u.ufNorm('l');
  assert.ok(u.UL.F.k, 'ยังโหลด IndexedDB ไม่เสร็จ = ไม่ลบโฟลเดอร์');
});

test('ufMove (เลือกโฟลเดอร์จากแผง ⋯): โฟลเดอร์ใหม่ = อยู่ที่เดิมและเปิดแผงโฟลเดอร์ · เข้าโฟลเดอร์ = ต่อท้ายสมาชิก · ออก = ใต้โฟลเดอร์', () => {
  const w = env(lay('A', 'B', 'C'));
  w.ufMove('l', w.UL.L[1], '+');
  assert.equal(ord(w), 'A B@f1 C');
  assert.equal(w.UL.x, 'ff1');
  w.ufMove('l', w.UL.L[0], 'f1');
  assert.equal(ord(w), 'B@f1 A@f1 C');
  w.ufMove('l', w.UL.L[0], '');
  assert.equal(ord(w), 'A@f1 B C');
  assert.match(w.toasts.at(-1), /นำ "B" ออกจากโฟลเดอร์/);
});

test('ชั้นเซิร์ฟเวอร์: สมาชิก fm-ulsg + ลำดับ fm-ulso (คงลำดับของชั้นที่มองไม่เห็นตอนนี้) · ufSOrd ชั้นใหม่อยู่บนสุด', () => {
  const w = env([], lay('s1', 's2', 's3'));
  w.ufDropL('s', w.UL.S[2], { k: 'ss1', z: 'm' });
  assert.deepEqual(w.UL.S.map(o => o.id), ['s1', 's3', 's2']);
  assert.deepEqual(JSON.parse(w.ls['fm-ulsg']), { s1: 'f1', s3: 'f1' });
  assert.equal(w.UL.F.f1.s, 's');
  assert.equal(w.ufFd('ss3'), 'โฟลเดอร์ 1');
  assert.equal(w.ufFd('ss2'), '');
  w.ls['fm-ulso'] = JSON.stringify(['s3', 'hidden', 's1', 's2']);
  w.UL.S = lay('s1', 's2', 's9', 's3');
  w.ufSOrd();
  assert.deepEqual(w.UL.S.map(o => o.id), ['s9', 's3', 's1', 's2']);
  w.ufSave('s');
  assert.deepEqual(JSON.parse(w.ls['fm-ulso']), ['s9', 's3', 's1', 's2', 'hidden']);
  w.UL.S = lay('s2');
  w.ufNorm('s');
  assert.ok(w.UL.F.f1, 'ชั้นในโฟลเดอร์ที่บัญชีนี้มองไม่เห็นตอนนี้ = คงโฟลเดอร์ไว้');
});

test('GIO.toKML: ชั้นที่มี fd เดียวกันติดกัน = Folder ซ้อน · ไม่มี fd = โครงสร้างเดิม', () => {
  const GIO = load(grab(/const GIO=\(\(\)=>\{[\s\S]*?return\{dms,load[^}]*\}\}\)\(\);/), ['GIO']).GIO;
  const fc = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'p' }, geometry: { type: 'Point', coordinates: [101, 14] } }] };
  const k = GIO.toKML([{ name: 'a', color: '#e8741c', fc, fd: 'โฟลเดอร์ ก' }, { name: 'b', color: '#e8741c', fc, fd: 'โฟลเดอร์ ก' }, { name: 'c', color: '#e8741c', fc }], 'x');
  assert.match(k, /<Folder><name>โฟลเดอร์ ก<\/name>\n<Folder><name>a<\/name>[\s\S]*<\/Folder>\n<Folder><name>b<\/name>[\s\S]*<\/Folder>\n<\/Folder>\n<Folder><name>c<\/name>/);
  const p = GIO.toKML([{ name: 'a', color: '#e8741c', fc }, { name: 'c', color: '#e8741c', fc }], 'x');
  assert.equal((p.match(/<Folder>/g) || []).length, 2);
  assert.match(p, /<\/Folder>\n<Folder><name>c<\/name>/);
});

test('โค้ดหลัก: ลากได้ทั้ง #ul-ll และ #ul-sl · การกระทำผ่านสตับ lz-ul · บันทึก g ลง IndexedDB', () => {
  for (const f of ['ufAct', 'ufMove', 'ufDropL', 'ufDropF']) assert.ok(HTML.includes(`function ${f}(...a){return lzCall('ul','${f}',a)}`), f);
  assert.ok(HTML.includes('g:l.g||null,fc:l.fc'), 'ulSave เก็บ g');
  assert.ok(HTML.includes("if(fd)await ufDropF(s,fd.dataset.g,sp);"), 'รอผลสตับก่อนแจ้ง');
  assert.ok(HTML.includes("UL.st='ok';ufSOrd();ufNorm('s');"), 'เรียงชั้นเซิร์ฟเวอร์ตามที่ลากไว้');
});

test('หน้าส่งออก uxRows: ชั้นในโฟลเดอร์อยู่ใต้หัวโฟลเดอร์ (ติ๊กทั้งโฟลเดอร์ได้) · สมาชิกเยื้อง · ชั้นนอกโฟลเดอร์เหมือนเดิม', () => {
  const src = grab(/(function uxRows\(E,sel\)\{[\s\S]*?return o\})\n/);
  const FD = { la: 'แผน <1>', lb: 'แผน <1>', lc: '', ld: 'สำรวจ' };
  const w = load(src, ['uxRows'], { ufFd: k => FD[k], UFI: '<svg/>', esc: s => String(s).replace(/</g, '&lt;').replace(/>/g, '&gt;') });
  const fc = n => ({ features: Array(n).fill(0) });
  const E = ['la', 'lb', 'lc', 'ld'].map((k, i) => ({ k, name: k.toUpperCase(), color: '#123', fc: fc(i + 1) }));
  const o = w.uxRows(E, new Set(['la', 'lc']));
  assert.equal((o.match(/data-uxh=/g) || []).length, 2, 'หัว 2 โฟลเดอร์');
  assert.ok(o.includes('<b>แผน &lt;1&gt;</b>'), 'ชื่อโฟลเดอร์ผ่าน esc');
  assert.equal((o.match(/data-uxf="1"/g) || []).length, 2);
  assert.equal((o.match(/data-uxf="2"/g) || []).length, 1);
  assert.match(o, /<label><input type="checkbox" name="uxk" value="lc" checked>/, 'ชั้นนอกโฟลเดอร์ไม่เยื้อง');
  assert.match(o, /margin-left:24px"><input type="checkbox" name="uxk" value="la" data-uxf="1" checked>/);
  assert.equal((o.match(/name="uxk"/g) || []).length, 4, 'หัวโฟลเดอร์ไม่มี name=uxk (ไม่ปนรายการที่ส่งออก)');
  assert.ok(HTML.includes('<legend>ชั้นข้อมูล</legend>${uxRows(E,sel)}</fieldset>'));
});
