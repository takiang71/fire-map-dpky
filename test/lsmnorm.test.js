// ค่าปกติ LST/SWI รายพื้นที่ (scripts/lib/lsmnorm.js, build_swi_norm.js, readTiff8Win) — 21 ธ.ค. 69
const test = require('node:test'), assert = require('node:assert/strict'), zlib = require('zlib'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { execFile } = require('child_process');
const L = require('../scripts/lib/lsmnorm'), W = require('../scripts/lib/swi');
/* ใช้ตัวสร้าง GeoTIFF ทั่วโลกตัวเดียวกับ swi.test.js */
const world = new Function('zlib', 'Buffer', fs.readFileSync(path.join(__dirname, 'swi.test.js'), 'utf8').match(/function world[\s\S]*?\n}\n/)[0] + ';return world')(zlib, Buffer);
const V = (c, r) => (c * 7 + r * 3) % 200;

for (const p of [1, 2]) test(`readTiff8Win อ่านเฉพาะแผ่นได้ค่าเท่ากับอ่านทั้งไฟล์ (predictor ${p})`, async () => {
  const b = world(V, p), full = W.readTiff8(b); let bytes = 0;
  const g = await W.readTiff8Win(async (a, n) => { bytes += n; return b.subarray(a, a + n) }, { w: 101.0, e: 103.1, s: 13.6, n: 14.9 }, 256);
  assert.ok(Math.abs(g.x0 - 101.0) < 1e-9 && Math.abs(g.y0 - 14.9) < 1e-9, JSON.stringify([g.x0, g.y0]));
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const c = Math.round((g.x0 + 180) / .1) + i, r = Math.round((90 - g.y0) / .1) + j; assert.equal(g.v[j * g.nx + i], full.v[r * full.w + c]);
  }
  assert.ok(bytes < b.length / 10, 'อ่านไป ' + bytes + ' จาก ' + b.length);
});

test('swiAt ตรงกับ lmwAt ในหน้าเว็บ (โค้ดจริงจาก lz-lm)', () => {
  const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), m = h.match(/function lmwAt\([\s\S]*?return sw<\.25\?NaN:sv\/sw}/);
  const web = new Function(m[0] + ';return lmwAt')(), G = { x0: 101, y0: 15, d: .1, nx: 20, ny: 15 }, a = Uint8Array.from({ length: 300 }, (_, i) => i % 17 === 0 ? 255 : (i * 37) % 200);
  for (let k = 0; k < 500; k++) { const lo = 100.95 + (k * 0.0137) % 2.1, la = 13.4 + (k * 0.0071) % 1.65, x = L.swiAt(G, a, lo, la), y = web(G, a, lo, la); assert.ok(x === y || (x !== x && y !== y), `${lo},${la}: ${x} ≠ ${y}`) }
});

test('areaPixels: ลำดับเดียวกับหน้าเว็บ (FWA) · พื้นที่เล็กมีพิกเซล · dayStat/all/allx', () => {
  const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), fwa = Object.keys(new Function('return ' + h.match(/const FWA=(\{[^}]*\})/)[1])()).filter(k => k !== 'all');
  assert.deepEqual(Object.keys(L.K), fwa);
  const A = L.areaPixels(L.loadCons(), 6);
  for (const k of fwa) assert.ok(A.P[k].length >= 2, k + ' ' + A.P[k].length);
  const S = L.compact(L.dayStat(A.P, (x, y) => A.P.dy.some(p => p[0] === x && p[1] === y) ? 50 : 10));
  assert.equal(S.dy[0], 50); assert.equal(S.ky[0], 10); assert.equal(S.allx[0], 10); assert.ok(S.all[0] > 10 && S.all[0] < 50); assert.equal(S.all[1], 1);
});

test('norms: หน้าต่าง ±7 วันวนข้ามปี · ตัดวัน cov ต่ำ · ค่าน้อยเกิน = 0', () => {
  const ser = {};
  for (let y = 2010; y < 2020; y++) for (const md of ['12-25', '12-31', '01-03', '06-01']) ser[`${y}-${md}`] = Object.fromEntries(L.KEYS.map(k => [k, [y - 2000 + (md === '06-01' ? 100 : 0), md === '01-03' && y < 2015 ? .2 : 1]]));
  const N = L.norms(ser, { minN: 20, dp: 0 }), a = N.ky[L.doy('2024-12-30')];
  assert.equal(a[3], 25); assert.deepEqual(a.slice(0, 3), [11, 15, 19]);   /* 12-25, 12-31 ทุกปี + 01-03 ปี 2015–2019 */
  assert.equal(N.ky[L.doy('2024-06-01')], 0);                               /* 10 ค่า < minN */
  assert.equal(L.doy('2024-02-29'), 59); assert.equal(L.doy('2023-03-01'), 60);
});

test('build_swi_norm: ดึงด้วย Range ทุกวัน/ทุก T · รันซ้ำไม่ดึงซ้ำ · หมดงบเวลา = ไม่เขียน norm', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swin-')), tif = world(V); let hit = 0, ranges = 0;
  const prod = d => { const n = `c_gls_SWI_${d.replace(/-/g, '')}1200_GLOBE_ASCAT_V4.0.1_cog`; return { Name: n, S3Path: `/eodata/CLMS/x/${n}`, PublicationDate: 'p', Online: true } };
  const D = [2024, 2025].flatMap(y => Array.from({ length: 25 }, (_, i) => new Date(Date.UTC(y, 0, 1) + i * 864e5).toISOString().slice(0, 10)));   /* 2 ปี × 25 วัน: 20 ม.ค. ±7 (13–25 ม.ค. ที่มี) = 26 ค่า ≥ minN */
  const srv = http.createServer((q, r) => {
    if (q.url.startsWith('/odata')) { const sk = +/\$skip=(\d+)/.exec(q.url)[1]; return r.end(JSON.stringify({ value: sk ? [] : D.map(prod) })) }
    hit++; if (!/Credential=K\//.test(q.headers.authorization || '')) { r.statusCode = 403; return r.end('<Code>AccessDenied</Code>') }
    const m = /bytes=(\d+)-(\d+)/.exec(q.headers.range || ''); if (!m) { r.statusCode = 400; return r.end() } ranges++;
    r.statusCode = 206; r.end(tif.subarray(+m[1], +m[2] + 1));
  });
  await new Promise(f => srv.listen(0, '127.0.0.1', f)); const u = 'http://127.0.0.1:' + srv.address().port;
  const run = (args, env = {}) => new Promise(f => execFile(process.execPath, [path.join(__dirname, '..', 'scripts', 'build_swi_norm.js'), '2025', ...args], { env: { ...process.env, GITHUB_ACTIONS: '', CDSE_S3_KEY: 'K', CDSE_S3_SECRET: 'S', CDSE_OD: u, CDSE_S3: u, SWIN_FROM: '2024', SWIN_CACHE: path.join(dir, 'c.json'), SWIN_OUT: path.join(dir, 'norm.json'), ...env } }, (e, o, s) => f({ c: e ? e.code : 0, o: o + s })));
  try {
    let r = await run(['--budget', '0']); assert.equal(r.c, 0, r.o); assert.match(r.o, /หมดเวลา/); assert.ok(!fs.existsSync(path.join(dir, 'norm.json')));
    r = await run([]); assert.equal(r.c, 0, r.o);
    const N = JSON.parse(fs.readFileSync(path.join(dir, 'norm.json'))), C = JSON.parse(fs.readFileSync(path.join(dir, 'c.json')));
    assert.equal(N.days, 50); assert.deepEqual(Object.keys(N.n), ['5', '20', '60']); assert.equal(Object.keys(C).length, 50);
    const a = N.n[20].ky[L.doy('2025-01-20')]; assert.equal(a[3], 26); assert.ok(a[1] > 0 && a[1] < 100, JSON.stringify(a));
    assert.ok(C['2025-01-01'][20].kc[1] === 1, 'พื้นที่เล็กมีค่าครบ');
    assert.equal(ranges, hit); const h1 = hit; r = await run([]); assert.equal(r.c, 0, r.o); assert.equal(hit, h1);   /* ไม่ดึงซ้ำ */
    fs.unlinkSync(path.join(dir, 'c.json')); r = await run([], { CDSE_S3_KEY: 'X' }); assert.equal(r.c, 1); assert.match(r.o, /CDSE_S3_KEY/);
    assert.match((await run([], { CDSE_S3_KEY: '' })).o, /ยังไม่ได้ตั้ง/);
  } finally { srv.close(); fs.rmSync(dir, { recursive: true, force: true }) }
});
