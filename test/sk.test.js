// ชั้นทิศทางควัน (lz-sk, 16 ธ.ค. 69): ใช้ลมตรงจุดไฟชุดเดียวกับแผงรายละเอียดจุด → เส้นประต้องเป็นเส้นเดียวกัน
const test = require('node:test'), assert = require('node:assert/strict');
const { HTML } = require('./helpers.cjs');
const a = HTML.indexOf('<script type="text/x-lazy" id="lz-sk">'), code = HTML.slice(HTML.indexOf('\n', a), HTML.indexOf('</script>', a));
const mk = env => new Function('mulberry', 'window', 'omGet', 'FTO', 'HS', 'ageH', code + ';return{skPrep,skAt,skBl,skStreak,skSim,skCl,skWind,SKM}')(
  s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 },
  {}, env.omGet, { big: 1 }, env.HS || [], h => h.age || 0);
const N = 26, seq = f => Array.from({ length: N }, (_, i) => f(i));
// ลมเปลี่ยนทิศตามเวลาและความสูง
const hourly = { wind_speed_10m: seq(() => 7), wind_direction_10m: seq(i => 170 + i * 3), wind_speed_925hPa: seq(() => 15), wind_direction_925hPa: seq(i => 100 + i), wind_speed_850hPa: seq(() => 20), wind_direction_850hPa: seq(() => 90), geopotential_height_925hPa: seq(() => 800), geopotential_height_850hPa: seq(() => 1520), boundary_layer_height: seq(i => 100 + i * 40), time: seq(i => new Date(Date.UTC(2026, 11, 16, i)).toISOString().slice(0, 16)) };
const near = (p, q, e = 1e-9) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < e, p + ' vs ' + q);

test('skStreak: บวกสะสมย้อน = คำนวณแยกทีละเวลาที่ปล่อย · จากไกลสุดถึงจุดไฟ', () => {
  const K = mk({}), wz = (t, z) => [1 + t / 9e3 + z / 500, 2 - t / 8e3], bz = t => 200 + t / 50, T = 6 * 3600, dt = 300, { tr } = K.skStreak((x, y) => [x, y], wz, bz, T, dt);
  assert.equal(tr.length, T / dt + 1); assert.deepEqual(tr[T / dt], [0, 0]);
  for (const i of [0, 20, 71]) { let x = 0, y = 0; for (let t = i * dt; t < T; t += dt) for (let k = 0; k < 6; k++) { const w = wz(t, bz(t) * (k + .5) / 6); x += w[0] / 6 * dt; y += w[1] / 6 * dt } near(tr[i], [x, y], 1e-6) }
});

test('skWind + skSim: ลมตรงจุดไฟ · เส้นประ = เส้นของแผงจุด · ตัวเลข = อายุควัน', async () => {
  const urls = [], HS = [{ lon: 102.42, lat: 14.33 }], K = mk({ HS, omGet: async u => { urls.push(u); return { elevation: 240, hourly } } }), cl = K.skCl();
  assert.equal(cl.length, 1);
  const G = await K.skWind(cl); assert.match(urls[0], /latitude=14\.33&longitude=102\.42&/); /* จุดเดียว = Open-Meteo ตอบเป็นออบเจกต์ */
  await K.skWind(cl); assert.equal(urls.length, 1, 'ชั่วโมงเดิมไม่ดึงซ้ำ');
  assert.equal(K.SKM.t0, Date.UTC(2026, 11, 16));
  const H = G[0], ll = (x, y) => [102.42 + x / (111320 * Math.cos(14.33 * Math.PI / 180)), 14.33 + y / 110574];
  for (const T of [6, 12, 24]) {
    const r = K.skSim(G, cl, T), want = K.skStreak(ll, (t, z) => K.skAt(H, t / 3600, z), t => K.skBl(H, t / 3600), T * 3600, 300).tr, q = r.trs[0];
    assert.equal(q.tr.length, want.length); want.forEach((p, i) => near(p, q.tr[i]));
    assert.deepEqual(q.mk.map(m => m[2]), [3, 6, 12, 24].filter(x => x <= T)); near(q.mk[q.mk.length - 1], want[0]); near(q.mk[0], want[(T - 3) * 12]);
    assert.ok(r.pts.length > 100 && r.pts.every(p => p.every(Number.isFinite)));
  }
});

test('skWind: เรียกพร้อมกันดึงครั้งเดียว · จุดใหม่ดึงเฉพาะที่ขาด · ล้มแล้วลองใหม่ได้', async () => {
  let n = 0, bad = false; const K = mk({ omGet: async u => { n++; if (bad) throw new Error('HTTP 429'); const m = /latitude=([^&]*)/.exec(u)[1].split(','); return m.map(() => ({ elevation: 0, hourly })) } });
  const c = (k, lat) => ({ k, lat, lon: 102, n: 1 }), A = c('a', 14.1), B = c('b', 14.2), C = c('c', 14.3);
  await Promise.all([K.skWind([A, B]), K.skWind([A, B]), K.skWind([B])]); assert.equal(n, 1);
  bad = true; await assert.rejects(K.skWind([A, C])); bad = false;
  assert.equal((await K.skWind([A, C])).filter(Boolean).length, 2); assert.equal(n, 3);
});

test('skCl: ตัวแทนกลุ่ม = จุดความร้อนจริงใกล้กลางกลุ่ม', () => {
  const HS = [{ lon: 102.401, lat: 14.301 }, { lon: 102.42, lat: 14.32 }, { lon: 102.449, lat: 14.349 }, { lon: 101, lat: 14, age: 30 }], c = mk({ HS }).skCl();
  assert.equal(c.length, 1); assert.deepEqual([c[0].n, c[0].lon, c[0].lat], [3, 102.42, 14.32]);
});
