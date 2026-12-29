// ความสูง GEM-15 (scripts/build_dem15.js): ตัวอ่าน COG (lib/cog.js), เขียน PNG Terrarium (lib/png.js), d15Has ในหน้าเว็บ, ชุดไทล์ data/dem15 ครบตามดัชนี
const test = require('node:test'), assert = require('node:assert/strict'), zlib = require('zlib'), fs = require('fs'), path = require('path');
const { openCOG } = require('../scripts/lib/cog');
const { readPNG, rgbPNG, terrariumRGB } = require('../scripts/lib/png');
const { grab, load } = require('./helpers.cjs');

// BigTIFF แบบไทล์ 2×2 แผ่น (4×4 px) float32 Deflate · UTM 47N · ค่า = y*100 + x (แผ่นขวาล่างเว้นว่าง = ไม่มีข้อมูล)
function bigTiff() {
  const W = 8, TW = 4, tiles = [], nodata = 3;
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    if (ty * 2 + tx === nodata) { tiles.push(Buffer.alloc(0)); continue }
    const b = Buffer.alloc(TW * TW * 4); for (let j = 0; j < TW; j++) for (let i = 0; i < TW; i++) b.writeFloatLE((ty * TW + j) * 100 + tx * TW + i, (j * TW + i) * 4);
    tiles.push(zlib.deflateSync(b));
  }
  const ext = [], E = []; let at = 16;
  const tag = (t, typ, vals) => E.push({ t, typ, vals });
  tag(256, 3, [W]); tag(257, 3, [W]); tag(258, 3, [32]); tag(259, 3, [8]); tag(277, 3, [1]); tag(322, 3, [TW]); tag(323, 3, [TW]); tag(339, 3, [3]);
  tag(33550, 12, [15, 15, 0]); tag(33922, 12, [0, 0, 0, 706560, 1674240, 0]); tag(34735, 3, [1, 1, 0, 1, 3072, 0, 1, 32647]);
  tag(324, 16, [0, 0, 0, 0]); tag(325, 16, tiles.map(t => t.length));
  const SZ = { 3: 2, 12: 8, 16: 8 }, ifdLen = 8 + E.length * 20 + 8, ifd = Buffer.alloc(ifdLen);
  let extOff = at + ifdLen; const ent = [];
  for (const e of E) { const n = e.vals.length * SZ[e.typ]; e.off = n <= 8 ? null : extOff; if (n > 8) extOff += n }
  let dataOff = extOff; const toff = tiles.map(t => { const o = t.length ? dataOff : 0; dataOff += t.length; return o });
  E.find(e => e.t === 324).vals = toff;
  const wr = (b, o, typ, v) => typ === 3 ? b.writeUInt16LE(v, o) : typ === 12 ? b.writeDoubleLE(v, o) : b.writeBigUInt64LE(BigInt(v), o);
  ifd.writeBigUInt64LE(BigInt(E.length), 0);
  E.forEach((e, i) => {
    const o = 8 + i * 20; ifd.writeUInt16LE(e.t, o); ifd.writeUInt16LE(e.typ, o + 2); ifd.writeBigUInt64LE(BigInt(e.vals.length), o + 4);
    if (e.off === null) e.vals.forEach((v, k) => wr(ifd, o + 12 + k * SZ[e.typ], e.typ, v));
    else { ifd.writeBigUInt64LE(BigInt(e.off), o + 12); const b = Buffer.alloc(e.vals.length * SZ[e.typ]); e.vals.forEach((v, k) => wr(b, k * SZ[e.typ], e.typ, v)); ext.push(b) }
  });
  const head = Buffer.alloc(16); head.write('II', 0, 'latin1'); head.writeUInt16LE(43, 2); head.writeUInt16LE(8, 4); head.writeBigUInt64LE(16n, 8);
  return Buffer.concat([head, ifd, ...ext, ...tiles]);
}

test('openCOG อ่าน BigTIFF แบบไทล์ Deflate float32: ขนาด/โซน/มุม/ค่าทุกแผ่น และแผ่นว่าง = null', async () => {
  const f = bigTiff(), c = await openCOG('mem://', { fetch: async (a, n) => f.subarray(a, a + n), head: 4096 });
  assert.deepEqual([c.w, c.h, c.tw, c.th, c.spp, c.zone, c.e0, c.n0, c.px, c.ntx, c.nty], [8, 8, 4, 4, 1, 47, 706560, 1674240, 15, 2, 2]);
  const t = await c.tile(1, 0); assert.equal(t[0], 4); assert.equal(t[15], 307);
  assert.equal((await c.tile(0, 1))[5], 501);
  assert.equal(await c.tile(1, 1), null);
});

test('terrariumRGB + rgbPNG → readPNG ได้ความสูงเดิมภายในครึ่งช่วงปัด (q 0.25 ม.) รวมค่าติดลบ/ขอบ', () => {
  const e = new Float32Array(65536); for (let i = 0; i < 65536; i++) e[i] = -50 + i * 0.0371 + Math.sin(i) * 3;
  e[7] = NaN;
  const d = readPNG(rgbPNG(256, 256, terrariumRGB(e, 0.25))).rgba;
  let mx = 0; for (let i = 0; i < 65536; i++) { if (i === 7) continue; const v = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; mx = Math.max(mx, Math.abs(v - e[i])) }
  assert.ok(mx <= 0.125 + 1e-6, 'คลาดสูงสุด ' + mx);
  assert.equal(d[7 * 4] * 256 + d[7 * 4 + 1] - 32768, 0); /* NaN → 0 ม. */
});

test('ixHas/d15Has: ซูม 13 ตามช่วงแถว · ซูมต่ำ = มีลูกอยู่ในชุด · นอกช่วงซูม/ไม่มีดัชนี = false (ใช้ร่วม dem15/chm15)', () => {
  const src = grab(/function ixHas[\s\S]*?return true\}return false\}\nconst d15Has=[^;]*;/), D15 = { ix: null };
  const { d15Has } = load(src, ['d15Has'], { D15 });
  assert.equal(d15Has(13, 100, 50), false);
  D15.ix = { zmin: 10, zmax: 13, rows: { 50: [100, 102, 110, 110], 51: [96, 96] } };
  assert.equal(d15Has(13, 101, 50), true); assert.equal(d15Has(13, 103, 50), false); assert.equal(d15Has(13, 110, 50), true); assert.equal(d15Has(13, 96, 51), true);
  assert.equal(d15Has(12, 48, 25), true);  /* ลูก 96–97 × 50–51 มี 96,51 */
  assert.equal(d15Has(12, 52, 25), false); /* ลูก 104–105 */
  assert.equal(d15Has(10, 12, 6), true);
  assert.equal(d15Has(9, 6, 3), false); assert.equal(d15Has(14, 202, 100), false);
  D15.ix.ext = { 9: [5, 7, 2, 4] }; /* ไทล์ซูมต่ำนอกชุด (ดูออฟไลน์) */
  assert.equal(d15Has(9, 6, 3), true); assert.equal(d15Has(9, 8, 3), false); assert.equal(d15Has(9, 6, 5), false); assert.equal(d15Has(8, 3, 1), false);
});

test('maskFn (lib/gem15): สี่เหลี่ยมในไทล์เดียว = จำนวนพิกเซลตามขอบ · รูเจาะ (วงใน) ไม่นับ · รูปที่สองซ้อน = รูปแรกได้ก่อน · ไทล์อื่นว่าง', () => {
  const { maskFn, x2lon, y2lat } = require('../scripts/lib/gem15');
  const z = 13, x = 6403, y = 3764, ll = (px, py) => [x2lon(x + px / 256, z), y2lat(y + py / 256, z)];
  const sq = (a, b, c, d) => [ll(a, b), ll(c, b), ll(c, d), ll(a, d), ll(a, b)];
  const F = [{ name: 'A', rings: [sq(10, 20, 110, 70), sq(30, 30, 50, 40)] }, { name: 'B', rings: [sq(100, 60, 200, 100)] }];
  const m = maskFn(F, z)(x, y); let a = 0, b = 0; for (const v of m) { if (v === 0) a++; else if (v === 1) b++ }
  assert.equal(a, 100 * 50 - 20 * 10);
  assert.equal(b, 100 * 40 - 10 * 10);
  assert.equal(maskFn(F, z)(x + 1, y).every(v => v === -1), true);
});

test('grayPNG → readPNG ได้ค่าเดิมทุกพิกเซล (ไทล์ความสูงเรือนยอด)', () => {
  const { grayPNG } = require('../scripts/lib/png');
  const px = new Uint8Array(65536).map((_, i) => i % 7 === 0 ? 255 : (i * 13) % 61), d = readPNG(grayPNG(256, 256, px)).rgba;
  for (let i = 0; i < 65536; i++) if (d[i * 4] !== px[i]) assert.fail('พิกเซล ' + i);
});

for (const DIR of ['dem15', 'dem14', 'chm15']) test(`data/${DIR}: ทุกแผ่นในดัชนีมีไฟล์ PNG ครบซูม zmin–zmax และไม่มีไฟล์เกิน`, { skip: !fs.existsSync(path.join(__dirname, '..', 'data', DIR, 'index.json')) }, () => {
  const D = path.join(__dirname, '..', 'data', DIR), ix = JSON.parse(fs.readFileSync(path.join(D, 'index.json'), 'utf8'));
  let L = []; for (const y in ix.rows) { const R = ix.rows[y]; for (let i = 0; i < R.length; i += 2) for (let x = R[i]; x <= R[i + 1]; x++) L.push([x, +y]) }
  assert.ok(L.length > 300, 'ไทล์ซูม 13 น้อยผิดปกติ ' + L.length);
  const X = ix.ext || {}, z0 = Math.min(ix.zmin, ...Object.keys(X).map(Number));
  for (let z = ix.zmax; z >= z0; z--) {
    const want = new Set(z >= ix.zmin ? L.map(([x, y]) => x + '/' + y) : []), have = new Set(), e = X[z];
    if (e) for (let x = e[0]; x <= e[1]; x++) for (let y = e[2]; y <= e[3]; y++) want.add(x + '/' + y);
    for (const x of fs.readdirSync(path.join(D, String(z)))) for (const f of fs.readdirSync(path.join(D, String(z), x))) have.add(x + '/' + f.replace('.png', ''));
    assert.deepEqual([...want].filter(k => !have.has(k)), [], 'ซูม ' + z + ' ขาดไฟล์');
    assert.deepEqual([...have].filter(k => !want.has(k)), [], 'ซูม ' + z + ' มีไฟล์เกิน');
    L = [...new Set(L.map(([x, y]) => (x >> 1) + ',' + (y >> 1)))].map(k => k.split(',').map(Number));
  }
});

// 29 ธ.ค. 69: เงาภูเขาออฟไลน์ชุดละเอียด (build_dem14.js)
test('build_dem14: Catmull-Rom ได้ระนาบเอียงตรงค่า · มีช่องว่าง = ถ่วงช่องที่มี · ไม่มีเลย = NaN · ค่าจากไทล์แม่ตรงระนาบ · ดัชนีแถวรวมช่วง', () => {
  const { sampler, fromParent, rowsOf } = require('../scripts/build_dem14');
  const c = { tw: 8, th: 8, spp: 1, e0: 0, n0: 120, px: 15, py: 15 }, f = (X, Y) => 100 + 3 * X - 2 * Y, t = new Float32Array(64); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) t[j * 8 + i] = f(i, j);
  const s = sampler(c, new Map([['0,0', t]])), at = (X, Y) => s((X + .5) * 15, 120 - (Y + .5) * 15);
  assert.ok(Math.abs(at(3.3, 4.6) - f(3.3, 4.6)) < 1e-3); assert.ok(Number.isNaN(at(20, 20)));
  t[4 * 8 + 3] = NaN; assert.ok(Math.abs(at(3.9, 4.5) - f(4, 4.5)) < 1.2);
  const d = readPNG(rgbPNG(256, 256, terrariumRGB(Float32Array.from({ length: 65536 }, (_, k) => 50 + (k % 256) + (k >> 8) * 2), 0))).rgba, g = fromParent(d, 1, 0);
  assert.ok(Math.abs(g(100, 60) - (50 + 128 + 100.5 / 2 - .5 + (60.5 / 2 - .5) * 2)) < .01);
  assert.deepEqual(rowsOf([[5, 1], [3, 1], [4, 1], [9, 1], [2, 0]]), { 0: [2, 2], 1: [3, 5, 9, 9] });
});

test('hsAdd: ฐานออฟไลน์ = เงาอยู่เหนือชั้น L7018 (topo) ใต้แนวเขต · ธรรมชาติ/โทนมืดเรียงเหมือนกัน (29 ธ.ค. 69) · ดาวเทียมไม่มีเงา', () => {
  const src = grab(/const HSK=2,[\s\S]*?\nfunction hsAdd[\s\S]*?return\[px\+'hs',px\+'dct'\]\}/), mk = o => ({ o, s: { dem: 1 }, getSource(k) { return this.s[k] }, addSource(k, v) { this.s[k] = v }, getLayer(k) { return this.o.includes(k) ? {} : undefined }, getLayersOrder() { return this.o }, addLayer(l, b) { this.l = l; const i = b ? this.o.indexOf(b) : this.o.length; this.o.splice(i, 0, l.id) } });
  const { hsAdd } = load(src, ['hsAdd'], { hsVec: b => b === 'off', devicePixelRatio: 3, dbg() { }, localStorage: { getItem: () => null } }), m = mk(['bg', 'road', 'name', 'topo', 'cons-f', 'hot']);
  assert.deepEqual(hsAdd(m, 'off', '', [{ id: 'road', type: 'line' }]), ['hs']); assert.deepEqual(m.o, ['bg', 'road', 'name', 'topo', 'hs', 'cons-f', 'hot']);
  assert.equal(m.s.hsd.maxzoom, 14); assert.equal(m.s.hsd.tileSize, 128); assert.equal(m.l.source, 'hsd');
  const n = mk(['bg', 'topo', 'cons-f']); assert.deepEqual(hsAdd(n, 'natural', '', [], 'topo'), ['hs']); assert.deepEqual(n.o, ['bg', 'topo', 'hs', 'cons-f'], 'เพิ่มทีหลังตอนเปิดหน้าแรก (end=topo) ก็ต้องอยู่เหนือ topo'); assert.equal(n.l.source, 'hsd'); assert.equal(n.s.hsd.tileSize, 256, 'ฐานออนไลน์ใช้ไทล์ 256 เท่าเดิม');
  const d = mk(['bg', 'road', 'name', 'topo', 'cons-f']); assert.deepEqual(hsAdd(d, 'dark', '', [{ id: 'road', type: 'line' }, { id: 'name', type: 'symbol' }]), ['hs', 'dct']); assert.deepEqual(d.o, ['bg', 'road', 'dct', 'name', 'topo', 'hs', 'cons-f']);
  const p = mk(['pmb_bg', 'pmx']); hsAdd(p, 'natural', 'pmb_', [], 'pmx'); assert.deepEqual(p.o, ['pmb_bg', 'pmb_hs', 'pmx'], 'หน้าพิมพ์ไม่มี topo = ใต้ชั้นที่ระบุ');
  const s = mk(['bg', 'topo']); assert.deepEqual(hsAdd(s, 'sat', '', []), []); assert.deepEqual(s.o, ['bg', 'topo']);
});

test('hsP: แถบความเข้มเงาภูเขา 0–200% — 100 = ค่าของฐาน · 0 = หายหมด · 200 = เข้มสุดไม่เกิน 1 · ค่าที่จำไว้เสีย = 100', () => {
  const src = grab(/let HSO=100;[\s\S]*?(?=\nfunction hsAdd)/), at = v => load(src, ['hsP', 'hsHas'], { hsVec: b => b === 'off', dbg() { }, localStorage: { getItem: () => v } }), ex = (v, b) => { const e = at(v).hsP(b)['hillshade-exaggeration']; return [e[4], e[6], e[8], e[10]] };
  for (const v of [null, '100', 'x', '-5', '900']) assert.deepEqual(ex(v, 'natural'), [.3, .4, .55, .7], 'ค่า ' + v);
  assert.deepEqual(ex('100', 'dark'), [.6, .6, .6, .7]); assert.deepEqual(ex('100', 'off'), [.3, .45, .75, .95]);
  for (const b of ['natural', 'dark', 'off']) { assert.deepEqual(ex('0', b), [0, 0, 0, 0]); assert.deepEqual(ex('200', b), [1, 1, 1, 1]); let p = -1; for (let v = 0; v <= 200; v += 10) { const e = ex(String(v), b)[1]; assert.ok(e > p && e <= 1, b + ' ' + v); p = e } }
  assert.equal(at('100').hsP('dark')['hillshade-highlight-color'], 'rgba(150,166,205,0.6)'); assert.equal(at('200').hsP('natural')['hillshade-highlight-color'], 'rgba(255,255,255,0.9)');
  assert.deepEqual(['natural', 'dark', 'off', 'sat', 'flat'].map(at(null).hsHas), [true, true, true, false, false]);
});

// 24 ธ.ค. 69: ขอดัชนีตั้งแต่โค้ดแอปเริ่ม (ไทล์แรกไม่ต้องรอ) · ล้มครั้งเดียวต้องไม่ทำให้ใช้ AWS ไปทั้งรอบการเปิด
test('d15Load: เรียกกี่ครั้งก็ขอครั้งเดียว · ล้ม = ไม่มีดัชนี (AWS) แล้วลองใหม่ได้หลัง 30 วิ · สำเร็จแล้วไม่ขอซ้ำ', async () => {
  const src = grab(/const DEMAWS=[\s\S]*?\nd15Load\(\);/); let n = 0, ok = false, ms = 0, later = null; const log = [];
  const { d15Load, D15 } = load(src, ['d15Load', 'D15'], { FTO: { aux: 1 }, dbg: k => log.push(k), setTimeout: (f, t) => { later = f; ms = t },
    fetchT: async u => { n++; assert.equal(u, 'data/dem15/index.json'); if (!ok) throw new Error('เน็ตหลุด'); return { ok: true, json: async () => ({ rows: { 1: [2, 3] } }) } } });
  assert.equal(n, 1, 'ขอทันทีที่โค้ดเริ่ม'); assert.equal(await d15Load(), null); assert.equal(await d15Load(), null); assert.equal(n, 1); assert.deepEqual(log, ['dem15']); assert.equal(ms, 3e4);
  ok = true; later(); assert.deepEqual(await d15Load(), { rows: { 1: [2, 3] } }); assert.equal(n, 2); assert.deepEqual(D15.ix, { rows: { 1: [2, 3] } });
  later(); await d15Load(); assert.equal(n, 2);
});
