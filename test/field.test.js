// FZ โหมดภาคสนาม (29 พ.ย. 69) — ฟังก์ชันบริสุทธิ์ในบล็อก /*FZ-PURE-BEGIN*/…/*FZ-PURE-END*/ ของ index.html
//  · fzBand แถบละติจูด UTM · fzMgrs MGRS จาก UTM · fzCoord รูปแบบพิกัด (UTM/MGRS/องศา) · fzDs ระยะ · fzAgo เวลาที่ผ่านไป
//  · โครงสร้าง: ปุ่มเข้า #fz-en อยู่ซ้ายปุ่มโฮม · ออกจากเมนู ⋯ · ไม่เรียก fetch ตรง · ไม่มี watchPosition ของตัวเอง
const test = require('node:test'), assert = require('node:assert/strict');
const { HTML, grab, load } = require('./helpers.cjs');

const F = load(grab(/\/\*FZ-PURE-BEGIN\*\/([\s\S]*?)\/\*FZ-PURE-END\*\//), ['fzBand', 'fzMgrs', 'fzCoord', 'fzDs', 'fzAgo', 'fzShareTxt']);
// utm() ตัวเดียวกับหน้าเว็บ (สคริปต์หลัก) — ใช้ตรวจ fzCoord กับค่าจริง
const U = load(grab(/(function utm\(lat,lon\)\{[\s\S]*?\}\})\n/), ['utm']);
// ตัวโหมด = บล็อก lz-fz (โหลดเมื่อใช้ — สตับ fzSet) · ส่วนหน้าแรก = ปุ่มเข้า/ป้ายแนะนำ/fzArea
const LZ = grab(/<script type="text\/x-lazy" id="lz-fz">([\s\S]*?)<\/script>/);
const RES = grab(/(\/\* FZ โหมดภาคสนาม ส่วนหน้าแรก[\s\S]*?)<\/script>/);
const FZ_SRC = LZ + RES;
const F2 = load(grab(/\/\*FZ-PURE-BEGIN\*\/([\s\S]*?)\/\*FZ-PURE-END\*\//), ['fzUtmF', 'fzUtmInv', 'fzGStep']);

test('fzBand: แถบละติจูด', () => {
  assert.equal(F.fzBand(14.4), 'P'); assert.equal(F.fzBand(8.1), 'P'); assert.equal(F.fzBand(16.2), 'Q');
  assert.equal(F.fzBand(0.5), 'N'); assert.equal(F.fzBand(-0.5), 'M'); assert.equal(F.fzBand(83), 'X');
});

test('fzMgrs: ตัวอักษรตาราง 100 กม. และตัวเลข 5 หลัก', () => {
  // กรุงเทพฯ อยู่ในตาราง 47P PR (โซนคี่ แถวไม่เลื่อน)
  const bkk = U.utm(13.7563, 100.5018);
  assert.equal(bkk.z, 47);
  assert.match(F.fzMgrs(13.7563, bkk), /^47P PR \d{5} \d{5}$/);
  // ตัวเลขคือเศษของ E/N หาร 100 กม.
  assert.equal(F.fzMgrs(14.4, { z: 47, E: 812345, N: 1598765 }), '47P RR 12345 98765');
  // โซนคู่ 48 = ชุดคอลัมน์ STUVWXYZ และแถวเริ่มที่ F (เลื่อน 5 ตัว)
  assert.equal(F.fzMgrs(14.1, { z: 48, E: 195328, N: 1563918 }), '48P SA 95328 63918');
  // เติมศูนย์ข้างหน้า
  assert.equal(F.fzMgrs(14.4, { z: 47, E: 800012, N: 1500003 }), '47P RR 00012 00003');
});

test('fzCoord: UTM / MGRS / องศา', () => {
  const la = 14.43, lo = 101.37, u = U.utm(la, lo);
  assert.equal(F.fzCoord('utm', la, lo, u), `47P ${u.E} ${u.N}`);
  assert.equal(F.fzCoord('dd', la, lo, u), '14.43000, 101.37000');
  assert.match(F.fzCoord('mgrs', la, lo, u), /^47P [A-Z]{2} \d{5} \d{5}$/);
  // ข้ามเส้นแบ่งโซนที่ 102° → 48
  assert.match(F.fzCoord('utm', 14.2, 102.4, U.utm(14.2, 102.4)), /^48P /);
});

test('fzDs / fzAgo', () => {
  assert.equal(F.fzDs(84), '80 ม.'); assert.equal(F.fzDs(996), '1000 ม.'); assert.equal(F.fzDs(1234), '1.2 กม.');
  assert.equal(F.fzDs(12600), '13 กม.'); assert.equal(F.fzDs(NaN), '');
  assert.equal(F.fzAgo(5), '5 นาที'); assert.equal(F.fzAgo(60), '1 ชม.'); assert.equal(F.fzAgo(73.4), '1 ชม. 13 นาที'); assert.equal(F.fzAgo(-3), '0 นาที');
});

test('fzShareTxt (เฟส 2): UTM + องศา (ไม่มี MGRS) + Google Maps + ลิงก์ ?field&v= ของแผนที่ไฟป่า', () => {
  const la = 14.42956, lo = 101.41074, u = U.utm(la, lo), t = F.fzShareTxt('ตำแหน่งของฉัน', la, lo, 8.4, u, '29 พ.ย. 20:25 น.', 'https://takiang71.github.io/fire-map-dpky/').split('\n');
  assert.equal(t[0], 'ตำแหน่งของฉัน 29 พ.ย. 20:25 น.');
  assert.equal(t[1], 'UTM 47P ' + u.E + ' ' + u.N);
  assert.equal(t[2], '14.42956, 101.41074 (±8 ม.)');
  assert.equal(t[3], 'Google Maps: https://www.google.com/maps?q=14.42956,101.41074');
  assert.equal(t[4], 'แผนที่ไฟป่า: https://takiang71.github.io/fire-map-dpky/?field&v=14.42956,101.41074,15.00');
  assert.equal(t.length, 5);
  assert.doesNotMatch(t.join('\n'), /MGRS/, 'ไม่มี MGRS (ผู้ใช้ให้เอาออก 29 พ.ย. 69)');
  assert.doesNotMatch(F.fzShareTxt('พิกัด', la, lo, 0, u, 'x', 'b'), /±/, 'ไม่มีความแม่นยำ = ไม่แสดง ±');
});

test('เฟส 3: fzUtmF/fzUtmInv ไป-กลับ ≤ 1 ซม. · ตรงกับ utm() หลัก · โซนบังคับข้ามเส้น 102° · fzGStep', () => {
  for (const [la, lo] of [[14.43, 101.37], [13.9, 102.9], [8.5, 98.2], [19.9, 99.8]]) {
    const u = U.utm(la, lo), f = F2.fzUtmF(la, lo, u.z);
    assert.ok(Math.abs(f.E - u.E) <= 0.5 && Math.abs(f.N - u.N) <= 0.5, `ตรงกับ utm() ${la},${lo}`);
    const b = F2.fzUtmInv(u.z, f.E, f.N);
    assert.ok(Math.abs(b[0] - lo) < 1e-7 && Math.abs(b[1] - la) < 1e-7, `กลับ ${b}`);
  }
  const f = F2.fzUtmF(14.2, 102.05, 47), b = F2.fzUtmInv(47, f.E, f.N);
  assert.ok(f.E > 800000, 'ลองจิจูด 102.05 ในโซน 47 อยู่ทางตะวันออกของโซน'); assert.ok(Math.abs(b[0] - 102.05) < 1e-7);
  assert.equal(F2.fzGStep(10), 1000); assert.equal(F2.fzGStep(1), 100); assert.equal(F2.fzGStep(5), 500); assert.equal(F2.fzGStep(40), 5000); assert.equal(F2.fzGStep(1e4), 100000);
  for (const f of ['fzGr', 'fzOpt', 'fzApplyOpt', 'fzWk', 'fzPrep', 'fzPrepAct']) assert.match(LZ, new RegExp('function ' + f + '\\('), f);
  assert.ok(LZ.includes("open('manual/field.html'"), 'เมนู ⋯ เปิดคู่มือหน้าเดียว');
  assert.ok(LZ.includes('pwaSave()'), 'เตรียมก่อนออกใช้ pwaSave เดิม (เงื่อนไข OpenFreeMap)');
  assert.ok(require('fs').existsSync(require('path').join(__dirname, '..', 'manual', 'field.html')), 'มี manual/field.html');
});

test('คลาสของ body ไม่ชนคลาสของชิ้นส่วน (bug 29 พ.ย. 69: body.fzg ชน .fzg กริดปุ่ม → ทั้งหน้าเพี้ยน กริดหาย)', () => {
  const src = LZ + RES + HTML.slice(HTML.indexOf('/* FZ โหมดภาคสนาม: ปุ่มเข้า'), HTML.indexOf('/* FZ โหมดภาคสนาม ส่วนหน้าแรก'));
  const body = new Set([...src.matchAll(/(?:body|B|document\.body)\.classList\.(?:toggle|add|remove)\(([^)]*)\)/g)].flatMap(m => [...m[1].matchAll(/'(fz\w*)'/g)].map(x => x[1])));
  for (const k of ['fzon', 'fzen', 'fzx', 'fzd', 'fzn', 'fzgd']) assert.ok(body.has(k), 'ใช้คลาส body ' + k);
  assert.ok(!body.has('fzg'), 'ห้ามใช้ fzg เป็นคลาสของ body');
  for (const k of body) for (const m of src.matchAll(new RegExp('([\\w.#-]*)\\.' + k + '(?![\\w-])', 'g')))
    assert.match(m[1], /^body/, `.${k} ต้องใช้เป็นคลาสของ body เท่านั้น (พบ "${m[0]}")`);
  assert.ok(LZ.includes("id=\"fz-ob\""), 'ป้ายดาวเทียมรอบถัดไปใต้แถบพิกัด');
});

test('เข็มทิศ + ลากสลับชั้นบน Android (30 พ.ย. 69)', () => {
  for (const f of ['fzCmPerm', 'fzCmH', 'fzCmOn', 'fzCmOff', 'fzCmEv', 'fzCmDraw']) assert.ok(LZ.includes('function ' + f + '('), f);
  assert.ok(LZ.includes('data-cm="1"'), 'ปุ่มเข็มทิศในแผ่นเครื่องมือ');
  assert.ok(LZ.includes("function fzShow(k){if(k!=='cm')fzCmOff();"), 'ออกจากแผ่นเข็มทิศ = เลิกฟังเหตุการณ์');
  assert.ok(!LZ.includes('wkOnOri'), 'ตัวฟังของโหมดภาคสนามแยกจาก WK');
  assert.ok(HTML.includes("c.addEventListener('touchmove',e=>{if(G&&G.on)e.preventDefault()},{passive:false})"), 'กัน Chrome มือถือยึดนิ้วไปเลื่อนรายการระหว่างลาก (ufDrag ใช้กับ #ul-ll และ #ul-sl)');
  assert.ok(HTML.includes("ufDrag($('#ul-ll'),'l');ufDrag($('#ul-sl'),'s');"), 'ลากได้ทั้งชั้นในเครื่องและชั้นเซิร์ฟเวอร์');
  assert.match(HTML, /\.ulgr\{[^}]*touch-action:none/, 'จับ ⋮⋮ ลากทันที');
});

test('เฟส 2: เครื่องมือกากบาท / รายงานด่วน / ส่งตำแหน่ง', () => {
  for (const f of ['fzDStart', 'fzDAct', 'fzDUpd', 'fzDSave', 'fzDEnd', 'fzDLay', 'fzQuick', 'fzShare']) assert.match(LZ, new RegExp('function ' + f + '\\('), f);
  assert.ok(LZ.includes('data-q="${k}"'), 'ปุ่มรายงานด่วนในการ์ดจุด');
  assert.ok(LZ.includes("['fire','none','out']"), 'รายงานด่วน 3 ผล (ผู้ใช้ตัด "เข้าไม่ถึง" ออกก่อน)');
  assert.match(LZ, /src==='field'/, 'บันทึกลงชั้นงานภาคสนามในเครื่อง');
  assert.match(LZ, /data-m="shr"/, 'เมนู ⋯ ส่งตำแหน่งของฉัน');
  assert.ok(RES.includes("['#fz-sh','#fz-dr','#fz-tb','#fz-bar']"), 'fzArea นับแถบเครื่องมือกากบาท');
});

test('โครงสร้าง: ทางเข้า/ทางออก/การเรียกเครือข่าย', () => {
  assert.match(FZ_SRC, /id="fz-en"/, 'มีปุ่มเข้าโหมด');
  assert.match(FZ_SRC, /r\.left-6-42/, 'ปุ่มเข้าอยู่ซ้ายปุ่มโฮม (ผู้ใช้เลือกแบบ ค2)');
  assert.match(FZ_SRC, /data-m="out">ออกจากโหมดภาคสนาม/, 'ทางออกในเมนู ⋯');
  assert.match(FZ_SRC, /\[\?&\]field/, 'ลิงก์ ?field');
  assert.match(RES, /function fzSet\(\.\.\.a\)\{return lzCall\('fz','fzSet',a\)\}/, 'หน้าแรกมีแค่สตับ fzSet');
  assert.match(LZ, /^function fzSet\(on,quiet\)/m, 'ตัวจริงอยู่ในบล็อก lz-fz');
  assert.ok(!/[^.\w]fetch\(/.test(FZ_SRC), 'ใช้ fetchT ไม่เรียก fetch ตรง');
  assert.ok(!/watchPosition\(/.test(FZ_SRC), 'ใช้ตำแหน่งจาก LOC ไม่มี watchPosition ของตัวเอง');
  assert.ok(!/sendBeacon|ulApi\(/.test(FZ_SRC), 'โมดูลไม่ส่งข้อมูลออก');
  // visArea / homePad / obPos รู้จักโหมดภาคสนาม
  assert.match(HTML, /contains\('fzon'\)&&typeof fzArea==='function'\)\{const F=fzArea\(\);y0=/);
  assert.match(HTML, /function homePad\(\)\{if\(document\.body\.classList\.contains\('fzon'\)/);
  assert.match(HTML, /maxWidth=\(W-\(document\.body\.classList\.contains\('fzen'\)\?120:90\)\)/);
});
