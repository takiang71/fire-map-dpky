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
  assert.equal(t[4], 'แผนที่ไฟป่า: https://takiang71.github.io/fire-map-dpky/?field&v=14.42956,101.41074,15.00&pin=14.42956,101.41074', 'ลิงก์มี &pin= ให้ผู้รับเห็นหมุดแดง (3 ธ.ค. 69)');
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

test('เฟส 2: เครื่องมือกากบาท / บันทึกการดับไฟจากการ์ดจุด / ส่งตำแหน่ง', () => {
  for (const f of ['fzDStart', 'fzDAct', 'fzDUpd', 'fzDSave', 'fzDEnd', 'fzDLay', 'fzShare']) assert.match(LZ, new RegExp('function ' + f + '\\('), f);
  assert.ok(!/fzQuick|data-q=/.test(LZ), '22 ธ.ค. 69 ผู้ใช้สั่ง: เลิกรายงานผลตรวจจุด (รายงานด่วน)');
  assert.ok(LZ.includes("if(a==='fd'){fzShow(null);fdForm(null,h)}"), 'การ์ดจุด → ฟอร์มบันทึกการดับไฟผูกจุด');
  assert.ok(!/data-r="hs">[^<]*รายงานผลตรวจ/.test(LZ), 'แผ่นรายงานไม่มีปุ่มรายงานผลตรวจจุด');
  assert.match(LZ, /src==='field'/, 'บันทึกลงชั้นงานภาคสนามในเครื่อง');
  assert.ok(!/data-m="shr"/.test(LZ) && /data-s="1"/.test(LZ), '28 ธ.ค. 69 ผู้ใช้สั่ง: ส่งตำแหน่งของฉันอยู่ในแผ่นเครื่องมือ ไม่อยู่ในเมนู ⋯');
  assert.match(LZ, /data-m="man">[^<]*<\/button><button[^>]*data-m="ac">[^<]*<\/button><button[^>]*data-m="out"/, 'เมนู ⋯ บัญชีและระบบอยู่ต่อจากคู่มือหน้าเดียว');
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
  assert.match(HTML, /maxWidth=\(W-\(document\.body\.classList\.contains\('fzen'\)\?120:90\)-\(window\.acM\|\|0\)\)/); // 7 ธ.ค. 69: เว้นปุ่มบัญชี #ac-b ซ้าย #fz-en อีก 40 px (ปุ่ม 34 px)
});

test('1 ธ.ค. 69: ภาพประทับพิกัด (fzStampTxt/fzPhName) · ชื่อหมุดนำทาง (fzPinNm)', () => {
  const P = load(grab(/\/\*FZ-PURE-BEGIN\*\/([\s\S]*?)\/\*FZ-PURE-END\*\//), ['fzStampTxt', 'fzPhName', 'fzPinNm']);
  const o = { when: '1 ธ.ค. 69 13:42:05 น.', shot: '', src: ' GPS', utm: '47P 812345 1601234', dd: '14.43012, 101.37045', acc: 8.4, place: 'ต.บุพราหมณ์ อ.นาดี จ.ปราจีนบุรี', hs: null };
  let L = P.fzStampTxt(o);
  assert.equal(L[0], 'ถ่ายภาพ 1 ธ.ค. 69 13:42:05 น.');
  assert.equal(L[1], 'UTM 47P 812345 1601234 · 14.43012, 101.37045 (±8 ม.)');
  assert.ok(!L.some(s => /ตำแหน่งจาก|ประทับ/.test(s)), 'ไม่มีบรรทัดที่มาตำแหน่ง/คำว่าประทับ (ผู้ใช้สั่ง 19 ธ.ค. 69)');
  // นอกพื้นที่อนุรักษ์ = ไม่มีบรรทัดพื้นที่อนุรักษ์ · ไม่มีบรรทัดชื่อเว็บ (ผู้ใช้ให้ตัด 2 ธ.ค. 69)
  assert.equal(L[2], o.place); assert.equal(L.length, 3); assert.ok(!L.some(s => /แผนที่สถานการณ์ไฟป่า/.test(s)));
  L = P.fzStampTxt({ ...o, pa: 'อุทยานแห่งชาติทับลาน' });
  assert.equal(L[2], 'พื้นที่อนุรักษ์: อุทยานแห่งชาติทับลาน'); assert.equal(L[3], o.place); assert.equal(L.length, 4);
  // ภาพเก่า (เลือกจากคลัง) = บอกเวลาถ่าย + ตำแหน่งเป็นของตอนประทับ · มีจุดความร้อน = บรรทัดระยะ/ทิศ · ไม่มีชื่อพื้นที่ = ไม่มีบรรทัดว่าง
  L = P.fzStampTxt({ ...o, shot: '1 ธ.ค. 69 12:00:00 น.', acc: 0, place: '', pa: 'อุทยานแห่งชาติเขาใหญ่', hs: { sat: 'NOAA-20', t: '1 ธ.ค. 69 13:30 น.', d: '120 ม.', dir: 'เหนือ' } });
  assert.equal(L[0], 'ตรวจจุดความร้อน · ถ่ายภาพ 1 ธ.ค. 69 12:00:00 น.');
  assert.equal(L[1], 'UTM 47P 812345 1601234 · 14.43012, 101.37045');
  assert.equal(L[2], 'พิกัด ณ 1 ธ.ค. 69 13:42:05 น. (ไม่ใช่ตอนถ่าย)');
  assert.equal(L[3], 'จุดความร้อน NOAA-20 1 ธ.ค. 69 13:30 น. · อยู่ห่าง 120 ม. ทางทิศเหนือ');
  assert.equal(L[4], 'พื้นที่อนุรักษ์: อุทยานแห่งชาติเขาใหญ่'); assert.equal(L.length, 5);
  assert.equal(P.fzPhName(Date.UTC(2026, 11, 1, 6, 42, 5)), 'fire_20261201_134205.jpg');
  assert.equal(P.fzPinNm('ห้วยน้ำใส'), 'หมุด ห้วยน้ำใส'); assert.equal(P.fzPinNm('หมุด 13:42 น.'), 'หมุด 13:42 น.'); assert.equal(P.fzPinNm(''), 'หมุด');
  assert.equal(P.fzPinNm('ก'.repeat(60)).length, 40);
});

test('1 ธ.ค. 69: คิวรายงานรอส่ง (VF ใช้ FD.q) · จุดจอดรถ/นำทางไปหมุด ผ่าน WK (t.k) · ภาพไม่อัปโหลด', () => {
  const VF = grab(/<script type="text\/x-lazy" id="lz-vf">([\s\S]*?)<\/script>/);
  assert.match(VF, /FD\.q\.push\(\{b:body,at:Date\.now\(\),k:'vf'\}\);fdLS\('fm-fdq'/, 'VF เข้าคิวเดียวกับ FD');
  assert.match(VF, /if\(!r&&navigator\.onLine===false\)return vq\(\)/, 'ออฟไลน์ = เข้าคิวทันที (ไม่รอหมดเวลา 3 นาที)');
  assert.match(VF, /catch\(er\)\{if\(!r&&\/เชื่อมต่อเซิร์ฟเวอร์ไม่ได้\/\.test\(er\.message\)\)return vq\(\)/, 'ส่งไม่ถึง = เข้าคิว (แก้ไขรายงานเดิมไม่เข้าคิว)');
  for (const f of ['fzCarSet', 'fzCarGo', 'fzCarSync', 'fzCarMk', 'fzNav', 'fzXGo', 'fzPins', 'fzPinL', 'fzQs', 'fzPhGo', 'fzPhoto', 'fzPhShow']) assert.match(LZ, new RegExp('function ' + f + '\\('), f);
  assert.match(LZ, /id="fz-bq"/, 'ป้ายรอส่งบนปุ่มรายงาน');
  assert.match(LZ, /capture="environment"/, 'กล้องหลัง');
  assert.match(LZ, /car:FZ\.car[,}]/, 'จุดจอดรถจำใน fm-fz');
  assert.match(LZ, /wkStart\(h,fzCarOk\(\)\)/, 'เดินเท้าจากการ์ดใช้จุดจอดรถที่ตั้งไว้');
  // WK (โค้ดหลัก): เป้าหมายที่ไม่ใช่จุดความร้อน = ไม่มีกรอบพิกเซล · ไม่มีปุ่มบันทึกผลตรวจ · จุดจอดรถเป็นเป้าหมาย = ไม่มีปุ่มสลับ
  assert.match(HTML, /function wkStart\(h,car\)/);
  assert.match(HTML, /if\(!WK\.t\.k\)F\.push\(\{type:'Feature',properties:\{k:'px'\}/);
  assert.match(HTML, /WK\.m==='f'&&WK\.arr&1&&WK\.t\.h\?/);
  assert.match(HTML, /\$\{WK\.t\.k==='car'\?'':`<button type="button" id="wk-c">/);
  assert.match(HTML, /function hCSV\(\.\.\.a\)\{return lzCall\('hx','hCSV',a\)\}/, 'hCSV ย้ายเป็น lz-hx (งบหน้าแรก)');
});

test('1 ธ.ค. 69 ข้อ 4/5/10: fzSun (เทียบเวลาประกาศ กทม.) · fzWalkMin · fzGeoNear · fzSafe', () => {
  const wkDir = a => ['เหนือ', 'ตะวันออกเฉียงเหนือ', 'ตะวันออก', 'ตะวันออกเฉียงใต้', 'ใต้', 'ตะวันตกเฉียงใต้', 'ตะวันตก', 'ตะวันตกเฉียงเหนือ'][Math.round(a / 45) % 8];
  const P = load(grab(/\/\*FZ-PURE-BEGIN\*\/([\s\S]*?)\/\*FZ-PURE-END\*\//), ['fzSun', 'fzWalkMin', 'fzGeoNear', 'fzSafe'], { wkDir });
  const hm = ms => new Date(ms + 7 * 36e5).toISOString().slice(11, 16), mn = s => +s.slice(0, 2) * 60 + +s.slice(3);
  // กรุงเทพฯ 1 ธ.ค. ขึ้น ~06:24 ตก ~17:48 · 21 มิ.ย. ขึ้น ~05:51 ตก ~18:47 (คลาดได้ ±3 นาที) · เรียกตอนเช้า/ดึกของวันไทยเดียวกันได้ผลเดียวกัน
  for (const [d, r, s] of [['2026-12-01', '06:24', '17:48'], ['2026-06-21', '05:51', '18:47']]) {
    const a = P.fzSun(Date.parse(d + 'T01:00:00+07:00'), 13.7563, 100.5018), b = P.fzSun(Date.parse(d + 'T23:00:00+07:00'), 13.7563, 100.5018);
    assert.ok(Math.abs(mn(hm(a.rise)) - mn(r)) <= 3, d + ' ขึ้น ' + hm(a.rise)); assert.ok(Math.abs(mn(hm(a.set)) - mn(s)) <= 3, d + ' ตก ' + hm(a.set));
    assert.equal(a.set, b.set);
  }
  assert.equal(Math.round(P.fzWalkMin(2500)), 78);
  let r = P.fzGeoNear([101, 14], { type: 'LineString', coordinates: [[101.001, 13.99], [101.001, 14.01]] });
  assert.ok(Math.abs(r.d - 108) < 1); assert.deepEqual(r.c.map(x => +x.toFixed(6)), [101.001, 14]);
  r = P.fzGeoNear([101, 14], { type: 'MultiPolygon', coordinates: [[[[101.002, 14], [101.003, 14], [101.003, 14.001], [101.002, 14]]]] });
  assert.ok(Math.abs(r.d - 216) < 1); assert.equal(P.fzGeoNear([101, 14], null), null);
  // ใต้ลม + สูงกว่าไฟบนลาด = เตือน 2 ข้อ · แนะนำเข้าเหนือลม + ด้านล่างลาด
  let S = P.fzSafe({ wd: 45, ws: 12, bu: 225, dz: 40, sl: 18, asp: 200 });
  assert.equal(S.filter(x => x.w).length, 2); assert.match(S.at(-1).t, /ทิศตะวันออกเฉียงเหนือ \(เหนือลม\) หรือด้านล่างลาด \(ทิศใต้\)/);
  S = P.fzSafe({ wd: 45, ws: 12, bu: 45, dz: -30, sl: 5, asp: 0 });
  assert.equal(S.filter(x => x.w).length, 0); assert.match(S[0].t, /เหนือลม/);
  S = P.fzSafe({ wd: 90, ws: 1, bu: 270, dz: null, sl: 30, asp: 0 }); // ลมสงบ: ไม่ตัดสินใต้/เหนือลม · ชันมาก = เตือน
  assert.ok(!S.some(x => /ใต้ลม/.test(x.t))); assert.ok(S.some(x => x.w && /ลาดชันมาก/.test(x.t)));
});

test('1 ธ.ค. 69 ข้อ 8/9/11: แจ้งจุดใหม่ · เดินรอบแนวไฟ (GPS) · ส่งออก GPX/KML', () => {
  for (const f of ['fzNew', 'fzSunChk', 'fzGwTick', 'fzEx', 'fzExGo', 'fzCardX', 'fzCxH', 'fzNear', 'fzWxAt']) assert.match(LZ, new RegExp('function ' + f + '\\('), f);
  assert.match(LZ, /fzBadge\(\);fzCarSync\(\);fzNew\(\);fzSunChk\(\);/, 'fzTick เรียก');
  assert.match(LZ, /ageH\(h\)<6/, 'จุดเก่าที่เพิ่งโหลด (ย้อนหลัง) ไม่นับเป็นจุดใหม่');
  assert.match(LZ, /data-m="nw"/, 'ปิดการแจ้งจุดใหม่ได้ที่เมนู');
  assert.match(LZ, /gw:'เดินรอบแนวไฟ \(GPS\)'/); assert.match(LZ, /\(d\.k==='pg'\|\|d\.k==='gw'\)&&d\.P\.length<3/);
  assert.match(LZ, /GIO\.toGPX\(L\)/); assert.match(LZ, /GIO\.toKML\(L,/);
  assert.match(LZ, /try\{if\(!j\)j=await fzWxAt\(p\)\}/, 'แผ่นอากาศใช้ fzWxAt (แคชเดียวกับการ์ด)');
});

test('2 ธ.ค. 69: ภาพประทับใช้ตำแหน่ง GPS จริงขณะนั้นเท่านั้น (ไม่ใช้กากบาท)', () => {
  const fn = LZ.slice(LZ.indexOf('async function fzPhoto('), LZ.indexOf('function fzPhShow('));
  assert.ok(fn.length > 500); assert.ok(!/fzCtr\(/.test(fn), 'fzPhoto ห้ามใช้ fzCtr (กากบาท)'); assert.ok(!/กากบาท/.test(fn));
  assert.match(LZ, /getCurrentPosition\(/, 'ขอตำแหน่งใหม่ตอนกดถ่าย'); assert.match(LZ, /maximumAge:15e3,timeout:3e4/);
  assert.match(fn, /if\(!G\)\{toast\('ยังไม่ได้ตำแหน่ง GPS/, 'ไม่มี GPS = ไม่สร้างภาพ');
});

test('18 ธ.ค. 69: ทิศกล้อง (fzOri) · ระดับน้ำ/มุม (fzLevel) · บรรทัดเข็มทิศ/ความสูงในภาพประทับ', () => {
  const P = load(grab(/\/\*FZ-PURE-BEGIN\*\/([\s\S]*?)\/\*FZ-PURE-END\*\//), ['fzOri', 'fzLevel', 'fzStampTxt']);
  const near = (a, b, e = 0.01) => assert.ok(Math.abs(((a - b + 540) % 360) - 180) < e, a + ' ≠ ' + b);
  near(P.fzOri(0, 90, 0).cam, 0); near(P.fzOri(90, 90, 0).cam, 270); near(P.fzOri(60, 90, 0).cam, 300); near(P.fzOri(270, 60, 0).cam, 90);
  near(P.fzOri(0, 90, 0).el, 0); near(P.fzOri(30, 45, 0).el, -45);
  assert.equal(P.fzOri(10, 0, 0).cam, null, 'วางราบ กล้องชี้พื้น = ไม่มีทิศกล้อง'); near(P.fzOri(40, 0, 0).top, 320);
  let l = P.fzLevel(P.fzOri(123, 12, -5).up, 0); assert.ok(l.flat && Math.abs(l.t - 12.99) < 0.05); assert.ok(l.x > 0 && l.y > 0);
  assert.ok(P.fzLevel([0, 0, 1], 0).t === 0); assert.ok(P.fzLevel([0, 0, -1], 0).t === 0, 'คว่ำเครื่อง');
  const s = d => [Math.sin(d * Math.PI / 180), Math.cos(d * Math.PI / 180), 0];
  l = P.fzLevel(s(20), 0); assert.ok(!l.flat && Math.abs(Math.abs(l.t) - 20) < 1e-6); l = P.fzLevel(s(90), 0); assert.ok(Math.abs(l.t) < 1e-6, 'วางขอบข้าง = 0');
  const o = { when: 'x', shot: '', src: ' GPS', utm: 'u', dd: 'd', acc: 8, place: 'p', hs: null };
  assert.equal(P.fzStampTxt({ ...o, hd: 'กล้องหันไปทาง 300°', el: 'สูง ~769 ม.' })[2], 'กล้องหันไปทาง 300° · สูง ~769 ม.');
  assert.equal(P.fzStampTxt({ ...o, el: 'สูง ~769 ม.' })[2], 'สูง ~769 ม.');
});

test('24 ธ.ค. 69: fzLnAt ป้ายระยะบนเส้น คุณ→กากบาท', () => {
  const { fzLnAt } = load(grab(/\/\*FZ-PURE-BEGIN\*\/([\s\S]*?)\/\*FZ-PURE-END\*\//), ['fzLnAt']), A = { x0: 0, y0: 100, x1: 390, y1: 700 }, c = [195, 400];
  assert.equal(fzLnAt([165, 375], c, A, 60, 26), null);
  assert.deepEqual([...fzLnAt([195, 200], c, A, 60, 26)], [195, 300]);
  /* ตำแหน่งอยู่นอกจอ = กลางส่วนที่มองเห็น */
  assert.deepEqual([...fzLnAt([-1000, 400], c, A, 60, 26)], [97.5, 400]);
  /* ทุกทิศ ทุกระยะ: อยู่ในกรอบ และไม่ทับกากบาท */
  for (let g = 0; g < 360; g += 10) for (const L of [45, 55, 70, 120, 200, 3000]) { const r = g * Math.PI / 180, p = fzLnAt([c[0] + L * Math.cos(r), c[1] + L * Math.sin(r)], c, A, 64, 26), m = g + '°/' + L + ' ' + p;
    assert.ok(p[0] >= 32 && p[0] <= 358 && p[1] >= 113 && p[1] <= 687, m); assert.ok(Math.abs(p[0] - c[0]) >= 32 + 10 || Math.abs(p[1] - c[1]) >= 13 + 10, m); }
});
