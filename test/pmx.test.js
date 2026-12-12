// พิมพ์แผนที่ ปรับปรุง 11 ธ.ค. 69 (บล็อก lz-pm): แม่แบบ (pmTSan) · ย้อนกลับ/ทำซ้ำ (pmHsNow/pmUndo) · ระวาง L7018 (pmShAt) · กริดภูมิศาสตร์ (pmDms/pmGeoIv) · QR (pmQr) · PDF หลายหน้า (pmPdfN)
// โค้ดจริงจาก index.html ตั้งแต่หัว "ปรับปรุง 11 ธ.ค. 69" ถึงท้าย pmPdfN · QR ถอดรหัสด้วย jsQR ในเครื่องแล้ว 213/213 ความยาว (ไม่มีในชุดทดสอบเพราะไม่มี dependency)
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');
const SRC = grab(/\/\* ===== ปรับปรุง 11 ธ\.ค\. 69 \(ผู้ใช้สั่ง "2-10[\s\S]*?return new Blob\(Q,\{type:'application\/pdf'\}\)\}/);
const PPD = { sz: 'A4', or: 'p', dpi: 200, title: 'T', sub: '', subA: 1, org: '', grid: 'g', north: 1, sbar: 1, leg: 1, inset: 1, date: 1, frame: 1, notes: '', items: [], legX: [], legOff: {}, legLab: {}, base: 'cur', E: null, ek: '', geo: 'n', shn: 1, ink: 'c' };
const PMEN = { title: 1, sub: 1, map: 1, leg: 1, info: 1, inset: 1, north: 1, sbar: 1, tab: 1, sheet: 1, qr: 1 };

function env(extra = {}) {
  const toasts = [], ls = {};
  const W = load('let PMHS=[],PMHI=-1,PMHT=0,PMB={},PMGD=[],PMIO={},PMAP=null,PMSEL=null,PMBL=[];let PP=JSON.parse(JSON.stringify(PPD));\n' + SRC + '\nconst _st=()=>({PMHS,PMHI,PP});const _pp=v=>{PP=v};',
    ['pmTSan', 'pmHsNow', 'pmUndo', 'pmShAt', 'pmDms', 'pmGeoIv', 'pmQr', 'pmPdfN', '_st', '_pp'],
    Object.assign({
      PPD, PMEN, PMSZ: { A4: [210, 297], A3: [297, 420] }, PMBASE: [['cur'], ['sat'], ['none']], PMSYM: { fire: ['ไฟ', 'M0 0'] }, PMTH: [], msNf: (v, d) => v.toFixed(d),
      $: () => null, $$: () => [], toast: m => toasts.push(m), localStorage: { getItem: k => ls[k] ?? null, setItem: (k, v) => { ls[k] = v } },
      pmPanel() { }, pmSetBase() { }, pmRedraw() { }, setTimeout, clearTimeout
    }, extra));
  return { ...W, toasts, ls };
}

test('pmShAt: เลขระวาง L7018 ตามตำแหน่งที่รู้ (เขาใหญ่ · กรุงเทพฯ · เชียงใหม่)', () => {
  const { pmShAt } = env();
  assert.equal(pmShAt(101.37, 14.44), '5237 I');
  assert.equal(pmShAt(100.5, 13.75), '5136 IV');
  assert.equal(pmShAt(98.98, 18.79), '4746 I');
  assert.equal(pmShAt(101.1, 14.1), '5237 III');
  assert.equal(pmShAt(101.4, 14.1), '5237 II');
});

test('pmDms/pmGeoIv: องศา ลิปดา ฟิลิปดา', () => {
  const { pmDms, pmGeoIv } = env();
  assert.equal(pmDms(101.5, 1), "101°30'E");
  assert.equal(pmDms(14 + 25 / 60 + 30 / 3600, 0), '14°25\'30"N');
  assert.equal(pmGeoIv(5 / 60), '5 ลิปดา');
  assert.equal(pmGeoIv(2.5 / 60), '2.5 ลิปดา');
  assert.equal(pmGeoIv(1 / 120), '30 ฟิลิปดา');
  assert.equal(pmGeoIv(1), '1 องศา');
});

test('pmQr: ขนาดตามรุ่น · finder/timing ถูก · ยาวเกิน 213 ไบต์ = null', () => {
  const { pmQr } = env();
  const M = pmQr('https://takiang71.github.io/fire-map-dpky/?v=14.43210,101.37210,11.25');
  assert.equal(M.length, 37, 'URL 69 ตัว = รุ่น 5 (37×37)');
  const fd = (x0, y0) => { for (let y = 0; y < 7; y++)for (let x = 0; x < 7; x++) { const d = Math.max(Math.abs(x - 3), Math.abs(y - 3)); assert.equal(M[y0 + y][x0 + x], d === 2 ? 0 : 1) } };
  fd(0, 0); fd(30, 0); fd(0, 30);
  for (let i = 8; i < 29; i++) { assert.equal(M[6][i], i % 2 ? 0 : 1); assert.equal(M[i][6], i % 2 ? 0 : 1) }
  assert.equal(M[37 - 8][8], 1, 'dark module');
  assert.equal(pmQr('x'.repeat(213)).length, 57, '213 ไบต์ = รุ่น 10');
  assert.equal(pmQr('x'.repeat(214)), null);
  assert.equal(pmQr('ทดสอบ').length, 25, 'UTF-8 15 ไบต์ = รุ่น 2');
});

test('pmTSan: แม่แบบจากไฟล์ภายนอก — คัดคีย์/ตัวเลือก/รูปภาพ/สี', () => {
  const { pmTSan } = env();
  assert.equal(pmTSan(null), null); assert.equal(pmTSan([1]), null);
  const o = pmTSan({
    sz: 'B9', or: 'x', base: 'evil', grid: 'q', ink: 'g', dpi: 999, title: 'ก'.repeat(3000), hack: 1, north: 'yes',
    items: [{ t: 'g', src: 'javascript:alert(1)' }, { t: 'g', src: 'data:image/png;base64,AAAA', x: 1, y: 2, w: 3, h: 4, z: { a: 1 } }, { t: 's', k: 'nope' }, { t: 's', k: 'fire', c: 'red;x', x: 1 }, { t: 't', tx: 'hi', al: 'evil' }],
    legX: [{ id: 'a', k: 'line', c: '#ff0000', l: 'L' }, { k: 'img', c: '#fff' }], legOff: { a: 'x' }, legLab: { a: { b: 1 } },
    E: { title: { x: 1, y: 'bad', al: 'center' }, tab: { src: 'u', w: 5 }, evil: { x: 1 } }
  });
  assert.equal(o.sz, 'A4'); assert.equal(o.or, 'p'); assert.equal(o.base, 'cur'); assert.equal(o.grid, 'g'); assert.equal(o.ink, 'g'); assert.equal(o.dpi, 200); assert.equal(o.north, 1);
  assert.equal(o.title.length, 2000); assert.ok(!('hack' in o));
  assert.equal(o.items.length, 3); assert.deepEqual(o.items[0], { t: 'g', src: 'data:image/png;base64,AAAA', x: 1, y: 2, w: 3, h: 4 });
  assert.equal(o.items[1].c, '#111111'); assert.equal(o.items[2].al, 'left');
  assert.deepEqual(o.legX, [{ id: 'a', k: 'line', c: '#ff0000', l: 'L' }]); assert.deepEqual(o.legOff, { a: 1 }); assert.deepEqual(o.legLab, { a: '[object Object]' });
  assert.deepEqual(o.E, { title: { x: 1, al: 'center' }, tab: { src: 'u', w: 5 } }); assert.equal(o.ek, 'A4|p');
});

test('pmHsNow/pmUndo: ย้อนกลับ/ทำซ้ำ · แก้ใหม่หลังย้อน = ตัดทางทำซ้ำ · ไม่เกิน 80 ขั้น', () => {
  const E = env();
  E.pmHsNow(); E.pmHsNow();
  assert.equal(E._st().PMHS.length, 1, 'ไม่เปลี่ยน = ไม่เพิ่ม');
  const set = t => { const p = JSON.parse(JSON.stringify(E._st().PP)); p.title = t; E._pp(p); E.pmHsNow() };
  set('A'); set('B');
  E.pmUndo(-1); assert.equal(E._st().PP.title, 'A');
  E.pmUndo(-1); assert.equal(E._st().PP.title, 'T');
  E.pmUndo(-1); assert.equal(E._st().PP.title, 'T', 'สุดทางแล้วไม่เปลี่ยน');
  E.pmUndo(1); assert.equal(E._st().PP.title, 'A');
  set('C'); assert.equal(E._st().PMHS.length, 3); E.pmUndo(1); assert.equal(E._st().PP.title, 'C', 'ไม่มีทางทำซ้ำไป B');
  for (let i = 0; i < 100; i++)set('x' + i);
  assert.equal(E._st().PMHS.length, 80); assert.equal(E._st().PMHI, 79);
});

test('pmPdfN: PDF หลายหน้า — จำนวนหน้า + ตาราง xref ชี้ตำแหน่ง obj ถูก', async () => {
  const { pmPdfN } = env();
  const jpg = new Uint8Array([255, 216, 1, 2, 3, 255, 217]);
  for (const N of [1, 3]) {
    const b = await pmPdfN(Array.from({ length: N }, () => ({ jpg, w: 10, h: 20 })), 210, 297, 'ทดสอบ').arrayBuffer(), s = Buffer.from(b).toString('latin1');
    assert.match(s, /^%PDF-1\.4/); assert.match(s, /%%EOF\n$/); assert.match(s, new RegExp('/Count ' + N + ' >>'));
    const xr = +s.match(/startxref\n(\d+)/)[1]; assert.equal(s.slice(xr, xr + 4), 'xref');
    const offs = s.slice(xr).match(/^\d{10} 00000 n $/gm).map(l => +l.slice(0, 10));
    assert.equal(offs.length, 3 + 3 * N);
    offs.forEach((o, i) => assert.equal(s.slice(o, o + String(i + 1).length + 6), (i + 1) + ' 0 obj', 'obj ' + (i + 1)));
  }
});

/* ข้อ 11 PDF เวกเตอร์: pmSvgCtx รับคำสั่ง canvas แล้วเขียน SVG (ข้อความจริง · คลิป · ขาวดำแปลงสีทุกคำสั่ง) */
const SV = grab(/function pmGrayUrl[\s\S]*?\['shadowColor'[^\n]*return C\}/);
function svEnv() {
  const norm = c => { const m = /^#([0-9a-f]{6})$/i.exec(c); return m ? '#' + m[1].toLowerCase() : c === 'red' ? '#ff0000' : c };
  const R = { _f: '#000', set fillStyle(v) { this._f = norm(v) }, get fillStyle() { return this._f }, font: '', measureText: t => ({ width: String(t).length * 5, emHeightAscent: 8, emHeightDescent: 2 }) };
  return load(SV, ['pmSvgCtx'], { document: { createElement: () => ({ getContext: () => R }) }, dbg() { }, pmGray() { } });
}
test('pmSvgCtx: ข้อความ/เส้น/กรอบ/คลิป/การแปลงพิกัด เป็น SVG', () => {
  const { pmSvgCtx } = svEnv(), x = pmSvgCtx(0);
  x.fillStyle = '#ff0000'; x.fillRect(1, 2, 3, 4);
  x.save(); x.translate(10, 20); x.beginPath(); x.rect(0, 0, 5, 5); x.clip();
  x.strokeStyle = '#00ff00'; x.lineWidth = 2; x.setLineDash([3, 1]); x.beginPath(); x.moveTo(0, 0); x.lineTo(4, 0); x.stroke();
  x.font = 'bold 12px "Noto Sans Thai",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'top'; x.fillText('ไฟป่า <ก&ข>', 1, 1); x.restore();
  x.fillText('', 0, 0); x.beginPath(); x.arc(0, 0, 1, 0, Math.PI * 2); x.fill();
  const s = x.svg(100, 50, '10mm', '5mm', '');
  assert.match(s, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="10mm" height="5mm" viewBox="0 0 100 50">/);
  assert.match(s, /<path d="M1,2L4,2L4,6L1,6Z" fill="#ff0000"\/>/);
  assert.match(s, /<clipPath id="pmc1"><path d="M10,20L15,20L15,25L10,25Z"\/><\/clipPath>/);
  assert.match(s, /<g clip-path="url\(#pmc1\)"><path d="M10,20L14,20" fill="none" stroke="#00ff00" stroke-width="2" stroke-dasharray="3 1"\/>/);
  assert.match(s, /<text xml:space="preserve" transform="matrix\(1 0 0 1 10 20\)" x="1" y="9" font-family="&quot;Noto Sans Thai&quot;,sans-serif" font-size="12" font-weight="700" text-anchor="middle" fill="#ff0000">ไฟป่า &lt;ก&amp;ข&gt;<\/text><\/g>/);
  assert.equal((s.match(/<text /g) || []).length, 1, 'ข้อความว่างไม่เขียน');
  assert.match(s, /<\/g><path d="M1,0L[^"]*Z" fill="#ff0000"\/><\/svg>$/, 'restore ออกจากกลุ่มคลิป + arc เต็มวงปิด');
});
test('pmSvgCtx: ขาวดำ = สีเทาตามความสว่าง · globalAlpha → opacity', () => {
  const { pmSvgCtx } = svEnv(), x = pmSvgCtx(1);
  x.fillStyle = 'red'; x.globalAlpha = .5; x.fillRect(0, 0, 1, 1);
  const s = x.svg(1, 1, '1mm', '1mm', '@font-face{}');
  assert.match(s, /fill="rgb\(76,76,76\)" opacity="0\.5"/);
  assert.match(s, /<defs><style>@font-face\{\}<\/style><\/defs>/);
});

/* 12 ธ.ค. 69: ค่าจากสารบัญระวาง L7018 ของ data.go.th (กองบัญชาการกองทัพไทย · ฟิลด์ SHEET50K เพราะ NAME/SHEET_ORD ถูกตัดที่ 6/2 ตัวอักษร) — สูตรตรงกึ่งกลางระวาง 814/830 · PMSHX = 30 ระวางที่ขอบไม่ตรงตาราง 15′ · ไม่มีชื่อ 4 */
test('pmShAt: ตรงกับสารบัญระวางทางการรอบกลุ่มป่า + ระวางพิเศษภาคใต้', () => {
  const { pmShAt } = env();
  for (const [n, lo, la] of [['5338 I', 101.875, 14.874], ['5238 II', 101.375, 14.624], ['5338 III', 101.625, 14.624], ['5437 IV', 102.125, 14.374],
    ['5237 I', 101.375, 14.374], ['5237 II', 101.375, 14.124], ['5237 III', 101.125, 14.124], ['5337 IV', 101.625, 14.374]]) assert.equal(pmShAt(lo, la), n, n);
  assert.equal(pmShAt(100, 12.375), '4933 I');
  assert.equal(pmShAt(99.75, 12.1), '4933 III');
  assert.equal(pmShAt(100.1, 9.6), '4928 II');
  assert.equal(pmShAt(99.25, 6.5), '4822 II');
});
