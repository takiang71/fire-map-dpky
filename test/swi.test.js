// ดัชนีน้ำในดิน SWI (scripts/lib/swi.js + sync_swi.js): ลายเซ็น S3, GeoTIFF แบบไทล์, กรอบไทย, รายการ OData, ทั้งเส้นทางกับเซิร์ฟเวอร์จำลอง
const test = require('node:test'), assert = require('node:assert/strict'), zlib = require('zlib'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { execFile } = require('child_process');
const W = require('../scripts/lib/swi'), H = require('../scripts/health');

test('ลายเซ็น S3 ตรงกับตัวอย่าง GET Object ในเอกสาร AWS SigV4', () => {
  const a = W.sign({ key: 'AKIAIOSFODNN7EXAMPLE', secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', region: 'us-east-1', uri: '/test.txt', h: { Host: 'examplebucket.s3.amazonaws.com', Range: 'bytes=0-9', 'x-amz-content-sha256': 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'x-amz-date': '20130524T000000Z' } });
  assert.match(a, /Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41$/);
});

// GeoTIFF ทั่วโลก 0.1° uint8 แบบไทล์ 512 Deflate (โครงเดียวกับที่ STAC ของ CDSE บอก: 3600×1800, มุม −180/90, 255 = ไม่มีค่า)
function world(f, pred = 1) {
  const w = 3600, h = 1800, t = 512, nx = Math.ceil(w / t), ny = Math.ceil(h / t), P = [];
  for (let k = 0; k < nx * ny; k++) { const d = Buffer.alloc(t * t, 255), X = k % nx * t, Y = Math.floor(k / nx) * t; for (let r = 0; r < t; r++) { for (let c = 0; c < t; c++) if (X + c < w && Y + r < h) d[r * t + c] = f(X + c, Y + r); if (pred === 2) for (let c = t - 1; c > 0; c--) d[r * t + c] = (d[r * t + c] - d[r * t + c - 1]) & 255 } P.push(zlib.deflateSync(d, { level: 1 })) }
  const E = [[256, 4, [w]], [257, 4, [h]], [258, 3, [8]], [259, 3, [8]], [277, 3, [1]], [317, 3, [pred]], [322, 3, [t]], [323, 3, [t]], [324, 4, P.map(() => 0)], [325, 4, P.map(p => p.length)], [33550, 12, [.1, .1, 0]], [33922, 12, [0, 0, 0, -180, 90, 0]]];
  const Z = { 3: 2, 4: 4, 12: 8 }, hd = Buffer.alloc(8 + 2 + E.length * 12 + 4 + 2000); hd.write('II'); hd.writeUInt16LE(42, 2); hd.writeUInt32LE(8, 4); hd.writeUInt16LE(E.length, 8);
  let o = hd.length; const offs = P.map(p => { const a = o; o += p.length; return a }); E.find(e => e[0] === 324)[2] = offs;
  let x = 10 + E.length * 12 + 4; const put = (ty, v, at) => v.forEach((a, i) => ty === 3 ? hd.writeUInt16LE(a, at + i * 2) : ty === 4 ? hd.writeUInt32LE(a, at + i * 4) : hd.writeDoubleLE(a, at + i * 8));
  E.forEach(([tag, ty, v], i) => { const e = 10 + i * 12; hd.writeUInt16LE(tag, e); hd.writeUInt16LE(ty, e + 2); hd.writeUInt32LE(v.length, e + 4); if (Z[ty] * v.length <= 4) put(ty, v, e + 8); else { hd.writeUInt32LE(x, e + 8); put(ty, v, x); x += Z[ty] * v.length } });
  return Buffer.concat([hd, ...P]);
}
// ช่องที่มีจุด (101.37, 14.44) เขาใหญ่ = คอลัมน์ 2813 แถว 755
const V = (c, r) => c === 2813 && r === 755 ? 121 : c === 2814 && r === 755 ? 241 : (c + r) % 200;
for (const p of [1, 2]) test(`readTiff8 + crop: พิกัดและรหัสไม่มีค่าถูกต้อง (predictor ${p})`, () => {
  const t = W.readTiff8(world(V, p)), o = W.crop(t), G = W.G, at = (lo, la) => o[Math.floor((G.y0 - la) / G.d) * G.nx + Math.floor((lo - G.x0) / G.d)];
  assert.equal(o.length, G.nx * G.ny);
  assert.equal(at(101.37, 14.44), 121); assert.equal(at(101.47, 14.44), 255); /* 241 = รหัสพิเศษ */
  assert.equal(at(97.05, 20.95), V(2770, 690)); assert.equal(at(105.95, 5.05), V(2859, 849));
  assert.throws(() => W.crop({ ...t, d: .05 }), /ความละเอียด/);
});

const prod = (d, pub, ver = 'V4.0.1') => { const n = `c_gls_SWI_${d.replace(/-/g, '')}1200_GLOBE_ASCAT_${ver}_cog`; return { Name: n, S3Path: `/eodata/CLMS/x/${n}`, PublicationDate: pub, Online: true } };
test('parseList: ใหม่ก่อน วันละรายการ ใช้ฉบับเผยแพร่ล่าสุด ข้าม netCDF', () => {
  const L = W.parseList({ value: [prod('2026-12-17', '2026-12-17T16:24Z'), prod('2026-12-18', '2026-12-18T16:56Z'), prod('2026-12-17', '2026-12-18T01:00Z', 'V4.0.2'), { ...prod('2026-12-18', 'z'), Name: 'c_gls_SWI_202612181200_GLOBE_ASCAT_V4.0.1_nc' }] });
  assert.deepEqual(L.map(x => x.d), ['2026-12-18', '2026-12-17']);
  assert.equal(L[1].f(5), '/eodata/CLMS/x/c_gls_SWI_202612171200_GLOBE_ASCAT_V4.0.2_cog/c_gls_SWI-SWI005_202612171200_GLOBE_ASCAT_V4.0.2.tiff');
});

test('sync_swi: ดึงครบ ไม่ดึงซ้ำ · คีย์ผิด = ล้มไม่แตะไฟล์ · ไม่มีคีย์ = ข้าม', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swi-')), tif = world(V); let hit = 0, deny = false;
  const srv = http.createServer((q, r) => { if (q.url.startsWith('/odata')) return r.end(JSON.stringify({ value: [prod('2026-12-18', 'b'), prod('2026-12-17', 'a')] })); hit++; if (deny || !/Credential=K\//.test(q.headers.authorization || '')) { r.statusCode = 403; return r.end('<Error><Code>InvalidAccessKeyId</Code></Error>') } r.end(tif) });
  await new Promise(f => srv.listen(0, '127.0.0.1', f)); const u = 'http://127.0.0.1:' + srv.address().port;
  const run = env => new Promise(f => execFile(process.execPath, [path.join(__dirname, '..', 'scripts', 'sync_swi.js')], { env: { ...process.env, GITHUB_ACTIONS: '', CDSE_S3_KEY: 'K', CDSE_S3_SECRET: 'S', CDSE_OD: u, CDSE_S3: u, SWI_DIR: dir, SWI_NOW: '2026-12-19T00:00:00Z', ...env }, timeout: 60e3 }, (e, o, er) => f({ c: e ? e.code : 0, o: o + er })));
  try {
    assert.match((await run({ CDSE_S3_KEY: '' })).o, /ยังไม่ได้ตั้ง/); assert.equal(hit, 0);
    let r = await run({}); assert.equal(r.c, 0, r.o); assert.equal(hit, 6);
    const I = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'))); assert.deepEqual(I.days, ['2026-12-18', '2026-12-17']); assert.equal(I.last, '2026-12-18');
    const D = JSON.parse(fs.readFileSync(path.join(dir, '20261218.json'))); assert.deepEqual(Object.keys(D.v), ['5', '20', '60']); assert.equal(Buffer.from(D.v[20], 'base64')[65 * 90 + 43], 121);
    r = await run({}); assert.equal(hit, 6); assert.match(r.o, /ไม่มีวันใหม่/);
    fs.unlinkSync(path.join(dir, '20261218.json')); deny = true; r = await run({}); assert.equal(r.c, 1); assert.match(r.o, /หมดอายุ/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'index.json'))).last, '2026-12-18');
  } finally { srv.close(); fs.rmSync(dir, { recursive: true, force: true }) }
});

test('health swi: ยังไม่เริ่มใช้ = ไม่เตือน · ค้างเกิน 3 วัน = เตือนให้ตรวจคีย์', () => {
  const t = Date.parse('2026-12-22T03:00:00Z');
  assert.equal(H.chkSwi({ last: null, days: [] }, t), null); assert.equal(H.chkSwi({ last: '2026-12-20' }, t), null);
  assert.match(H.chkSwi({ last: '2026-12-17' }, t), /2026-12-17.*CDSE_S3_KEY/);
});
