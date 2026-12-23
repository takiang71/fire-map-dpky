// WK นำทางเดินเท้าไปจุดความร้อน (22 พ.ย. 69) — ฟังก์ชันบริสุทธิ์ในบล็อก /*WK-PURE-BEGIN*/…/*WK-PURE-END*/ ของ index.html
//  · wkBrg ทิศ · wkRel มุมเทียบทิศที่หันหน้า (บวก = ขวา) · wkTurn/wkClock ข้อความ · wkDir ทิศ 8 ทาง
//  · wkPx ขนาดพิกเซล VIIRS 375 / MODIS 1000 · wkIn/wkFoot กรอบพิกเซล · wkHead เข็มทิศ (iOS / Android absolute / ไม่ absolute = null)
//  · wkSm กรองแกว่งข้าม 0/360 · wkDs รูปแบบระยะ
//  · โครงสร้าง: watchPosition ตัวเดียว (locFix → wkFix) · โมดูลไม่ส่งข้อมูลออก · ปุ่ม #d-wk ในแผงรายละเอียด · wkLayers ใน setup()
const test = require('node:test'), assert = require('node:assert/strict');
const { HTML, grab, load } = require('./helpers.cjs');

const W = load(grab(/\/\*WK-PURE-BEGIN\*\/([\s\S]*?)\/\*WK-PURE-END\*\//), ['wkN', 'wkM', 'wkBrg', 'wkRel', 'wkDir', 'wkClock', 'wkTurn', 'wkPx', 'wkIn', 'wkFoot', 'wkHead', 'wkSm', 'wkDs']);
const M = 1 / 111195.08; // องศาละติจูดต่อ 1 ม. (haversine ทรงกลม 6,371,008.8 ม.)
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} ≠ ${b}`);

test('wkBrg / wkM: เหนือ ตะวันออก ใต้ ตะวันตก', () => {
  const a = [101.37, 14.43];
  near(W.wkBrg(a, [101.37, 14.43 + 500 * M]), 0, 1e-6, 'เหนือ');
  near(W.wkBrg(a, [101.38, 14.43]), 90, 0.01, 'ตะวันออก');
  near(W.wkBrg(a, [101.37, 14.42]), 180, 1e-6, 'ใต้');
  near(W.wkBrg(a, [101.36, 14.43]), 270, 0.01, 'ตะวันตก');
  near(W.wkBrg(a, [101.38, 14.42]), 135, 1, 'ตะวันออกเฉียงใต้');
  near(W.wkM(a, [101.37, 14.43 + 500 * M]), 500, 0.01, 'ระยะ 500 ม.');
});

test('wkRel / wkTurn / wkClock / wkDir', () => {
  assert.equal(W.wkRel(10, 350), 20); assert.equal(W.wkRel(350, 10), -20); assert.equal(W.wkRel(180, 0), -180);
  assert.equal(W.wkTurn(0), 'ตรงไปข้างหน้า'); assert.equal(W.wkTurn(-15), 'ตรงไปข้างหน้า');
  assert.equal(W.wkTurn(90), 'เบี่ยงขวา 90°'); assert.equal(W.wkTurn(-40.4), 'เบี่ยงซ้าย 40°'); assert.equal(W.wkTurn(170), 'หันหลังกลับ');
  assert.equal(W.wkClock(0), 12); assert.equal(W.wkClock(60), 2); assert.equal(W.wkClock(-90), 9); assert.equal(W.wkClock(180), 6); assert.equal(W.wkClock(-14), 12); assert.equal(W.wkClock(16), 1);
  assert.equal(W.wkDir(0), 'เหนือ'); assert.equal(W.wkDir(359), 'เหนือ'); assert.equal(W.wkDir(245), 'ตะวันตกเฉียงใต้'); assert.equal(W.wkDir(90), 'ตะวันออก'); assert.equal(W.wkDir(-45), 'ตะวันตกเฉียงเหนือ');
});

test('wkPx / wkIn / wkFoot: VIIRS 375 ม. MODIS 1 กม.', () => {
  assert.equal(W.wkPx('NOAA-20'), 375); assert.equal(W.wkPx('Suomi NPP'), 375); assert.equal(W.wkPx(''), 375);
  assert.equal(W.wkPx('Terra'), 1000); assert.equal(W.wkPx('MODIS Aqua'), 1000);
  const t = [101.37, 14.43], kx = 1 / (111320 * Math.cos(14.43 * Math.PI / 180)), ky = 1 / 110574;
  assert.ok(W.wkIn([t[0] + 180 * kx, t[1] - 180 * ky], t, 375), 'มุมใน 180 ม.');
  assert.ok(!W.wkIn([t[0] + 190 * kx, t[1]], t, 375), 'ตะวันออก 190 ม. อยู่นอก');
  assert.ok(!W.wkIn([t[0], t[1] + 190 * ky], t, 375), 'เหนือ 190 ม. อยู่นอก');
  assert.ok(W.wkIn([t[0], t[1] + 490 * ky], t, 1000), 'MODIS 490 ม. อยู่ใน');
  const F = W.wkFoot(t, 375);
  assert.equal(F.length, 5); assert.deepEqual(F[0], F[4]);
  near((F[1][0] - F[0][0]) / kx, 375, 1e-6, 'กว้าง'); near((F[2][1] - F[1][1]) / ky, 375, 1e-6, 'สูง');
});

test('wkHead: iOS webkitCompassHeading · Android absolute · ไม่ absolute = null · หมุนจอ', () => {
  assert.equal(W.wkHead({ webkitCompassHeading: 30, alpha: 0 }, 0), 30);
  assert.equal(W.wkHead({ webkitCompassHeading: 350 }, 90), 80);
  assert.equal(W.wkHead({ webkitCompassHeading: -1, alpha: 10, absolute: false }, 0), null, 'iOS ยังไม่ปรับเทียบ (-1)');
  assert.equal(W.wkHead({ type: 'deviceorientationabsolute', alpha: 90 }, 0), 270);
  assert.equal(W.wkHead({ type: 'deviceorientation', absolute: true, alpha: 0 }, 0), 0);
  assert.equal(W.wkHead({ type: 'deviceorientation', absolute: true, alpha: 300 }, 90), 150);
  assert.equal(W.wkHead({ type: 'deviceorientation', absolute: false, alpha: 90 }, 0), null, 'ไม่เทียบเหนือ');
  assert.equal(W.wkHead({ type: 'deviceorientationabsolute', alpha: null }, 0), null);
  assert.equal(W.wkHead(null, 0), null);
});

test('wkSm กรองแกว่งข้าม 0/360 · wkDs รูปแบบระยะ', () => {
  assert.equal(W.wkSm(null, 370, .25), 10);
  near(W.wkSm(350, 10, .5), 0, 1e-9, '350→10 ผ่าน 0 (ไม่ใช่ 180)');
  near(W.wkSm(10, 350, .25), 5, 1e-9, '10→350');
  assert.equal(W.wkDs(3), '5 ม.'); assert.equal(W.wkDs(47), '45 ม.'); assert.equal(W.wkDs(384), '380 ม.');
  assert.equal(W.wkDs(996), '1.00 กม.'); assert.equal(W.wkDs(1234), '1.23 กม.'); assert.equal(W.wkDs(12345), '12.3 กม.'); assert.equal(W.wkDs(NaN), '–');
});

test('โครงสร้าง: GPS ตัวเดียว · ไม่ส่งข้อมูลออก · ปุ่มในแผงรายละเอียด · ชั้นใน setup()', () => {
  const mod = (HTML.match(/\/\* ===== WK นำทางเดินเท้า[\s\S]*?<\/script>/) || [''])[0];
  assert.ok(mod.length > 5000, 'พบโมดูล WK');
  assert.equal((HTML.match(/watchPosition\(/g) || []).length, 1, 'watchPosition ตัวเดียว');
  assert.ok(!/\bfetchT?\(|sendBeacon|ulApi\(|XMLHttpRequest/.test(mod), 'โมดูลไม่เรียกเครือข่าย');
  assert.ok(/try\{tkFix\(p\)\}catch\(e\)\{dbg\('tkFix',e\)\}if\(typeof wkFix==='function'\)try\{wkFix\(p\)\}/.test(HTML), 'locFix → wkFix');
  assert.ok(/id="d-wk"/.test(HTML) && /id="d-wk2"/.test(HTML), 'ปุ่ม #d-wk และลิงก์ #d-wk2');
  assert.ok(/typeof wkLayers==='function'\)wkLayers\(\)/.test(HTML), 'wkLayers ใน setup() (สลับแผนที่ฐานแล้วชั้นกลับมา)');
  assert.ok(!/[;)}\]]\s*\/\/[^\n]*[;{]\s*\S/.test(mod.replace(/https?:\/\//g, '')), 'ไม่มี // ท้ายบรรทัดที่มีโค้ด');
});

// ---- เดินกลับตามรอยเดิม (24 ธ.ค. 69) — บล็อก /*BK-PURE*/ ใน lz-wk ----
const B = load(grab(/\/\*BK-PURE-BEGIN\*\/([\s\S]*?)\/\*BK-PURE-END\*\//), ['bkCum', 'bkAt', 'bkPt', 'bkPath'], { wkM: W.wkM });
const KX = M / Math.cos(14.43 * Math.PI / 180), CAR = [101.37, 14.43];
const at = (x, y, e = 300) => [CAR[0] + x * KX, CAR[1] + y * M, e]; // x ตะวันออก y เหนือ (ม.) จากจุดจอดรถ
const line = (a, b, st = 10) => { const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / st), o = []; for (let i = 1; i <= n; i++) o.push(at(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, a[2])); return o };

test('bkPath: กลับทิศ รูปตัว L · จบที่จุดจอดรถ · ไม่ลัดมุม', () => {
  const R = [at(0, 0), ...line([0, 0, 300], [0, 300]), ...line([0, 300, 300], [400, 300])], r = B.bkPath(R, CAR), D = B.bkCum(r.P);
  near(D[D.length - 1], 700, 30, 'ยาว ~700 ม.'); near(W.wkM(r.P[0], at(400, 300)), 0, 1, 'เริ่มจากจุดไกลสุด');
  assert.ok(W.wkM(r.P[r.P.length - 1], CAR) <= 31, 'จบใกล้จุดจอดรถ'); assert.ok(r.P.every(p => !p[2]), 'ไม่มีช่วงขาด');
  const g = B.bkAt(r.P, D, at(0, 150), 0, D[D.length - 1]); near(g.d, 0, 1, 'อยู่บนรอย'); near(g.s, 550, 2, 'เดินกลับมาแล้ว 550');
  near(W.wkM(B.bkPt(r.P, D, 400), at(0, 300)), 0, 1, 'มุมตัว L');
});

test('bkPath: ช่วงที่ไม่ได้บันทึก = ธงอยู่ที่ช่วงเดิมหลังกลับทิศ', () => {
  const R = [at(0, 0), ...line([0, 0, 300], [0, 200]), ...line([0, 400, 300], [0, 600])], { P } = B.bkPath(R, CAR);
  const k = P.findIndex(p => p[2]); assert.equal(P.filter(p => p[2]).length, 1);
  assert.ok(W.wkM(P[k - 1], P[k]) > 200, 'ธงอยู่ปลายช่วง ~210 ม.'); near(W.wkM(P[k], at(0, 200)), 0, 1, 'ปลายฝั่งจุดจอดรถ');
});

test('bkPath: ตัดวงเดินวนเมื่อความสูงใกล้กัน · ไม่ตัดเมื่อไม่รู้ความสูงหรือต่างระดับ (ทางซิกแซ็ก/หน้าผา)', () => {
  const mk = (e2) => [at(0, 0), ...line([0, 0, 300], [0, 200]), ...line([0, 200, 300], [100, 200]), ...line([100, 200, 300], [100, 300]), ...line([100, 300, 300], [0, 300]), ...line([0, 300, 300], [0, 205]), ...line([0, 205, 300], [-200, 205])].map((p, i, A) => e2 === undefined ? p : [p[0], p[1], e2 === null ? null : i > A.length / 2 ? e2 : 300]);
  const L = R => { const { P } = B.bkPath(R, CAR), D = B.bkCum(P); return D[D.length - 1] };
  assert.ok(L(mk()) < 430, 'ตัดวง 400 ม. ' + L(mk())); assert.ok(L(mk(null)) > 700, 'ไม่รู้ความสูง'); assert.ok(L(mk(340)) > 700, 'ต่าง 40 ม.');
});

test('bkPath: ไปกลับรถแล้วออกใหม่ = ใช้รอยครั้งล่าสุด · รอยไม่เริ่มที่รถ = ต่อเส้นถึงรถพร้อมธง', () => {
  const R = [at(0, 0), ...line([0, 0, 300], [500, 0]), ...line([500, 0, 300], [0, 0]), ...line([0, 0, 300], [0, 200])], { P } = B.bkPath(R, CAR);
  assert.ok(P.every(p => W.wkM(p, at(500, 0)) > 400), 'ไม่พาไปทางตะวันออก');
  const r2 = B.bkPath([at(0, 100), ...line([0, 100, 300], [0, 300])], CAR), e = r2.P[r2.P.length - 1];
  near(r2.c, 100, 1, 'ห่างรถ 100'); near(W.wkM(e, CAR), 0, 0.2, 'จบที่รถ'); assert.equal(e[2], 1, 'ช่วงต่อถึงรถไม่ได้บันทึก');
});

test('bkAt: tol เลือกจุดใกล้ปลายทางที่สุด · จำกัดช่วงค้นหา', () => {
  const P = [at(0, 0), at(0, 500), at(5, 500), at(5, 0)].map(p => [p[0], p[1], 0]), D = B.bkCum(P), q = at(1, 250);
  near(B.bkAt(P, D, q, 0, D[3]).s, 250, 2, 'ใกล้สุด'); near(B.bkAt(P, D, q, 0, D[3], 15).s, 755, 3, 'tol → เที่ยวหลัง');
  near(B.bkAt(P, D, q, 600, D[3]).s, 755, 3, 'ช่วง'); near(B.bkAt(P, D, q, 0, 100).s, 100, 1e-6, 'ไม่เกิน hi');
});
