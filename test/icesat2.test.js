// ตัวโหลด ICESat-2 (scripts/icesat2_get.js) กับเซิร์ฟเวอร์จำลอง: token ไม่หลุดข้ามโฮสต์, สั่งงาน→รอ→โหลด, รันซ้ำไม่สั่งงานใหม่
const test = require('node:test'), assert = require('node:assert/strict'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const H5 = Buffer.from([0x89, 0x48, 0x44, 0x46, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]), TK = 'aaaaaaaaaa.bbbbbbbbbb.cccccccccc';
const realFetch = globalThis.fetch; /* ชุดรวมรันโปรเซสเดียว เทสต์อื่นแทนที่ fetch ไว้ */
const up = fn => new Promise(r => { const s = http.createServer(fn).listen(0, '127.0.0.1', () => r(s)) }), at = s => 'http://127.0.0.1:' + s.address().port;

test('icesat2_get: โหลดครบ, token ไม่หลุด, ทำต่อได้', async t => {
  const other = [], n = { post: 0, poll: 0 }; let body = '';
  const S3 = await up((q, r) => { other.push(q.headers.authorization); r.end(H5) });
  const H = await up((q, r) => {
    if (q.headers.authorization !== 'Bearer ' + TK) { r.statusCode = 401; return r.end() }
    if (q.method === 'POST') { n.post++; q.on('data', d => body += d).on('end', () => { r.statusCode = 303; r.setHeader('location', '/jobs/j1'); r.end() }); return }
    if (q.url.startsWith('/jobs/j1')) {
      const fin = q.url.includes('linktype') && ++n.poll > 1, f = k => ({ rel: 'data', href: `${at(H)}/service-results/${k}.h5` });
      return r.end(JSON.stringify({ jobID: 'j1', status: fin ? 'complete_with_errors' : 'running', progress: fin ? 100 : 50, errors: fin ? [{}] : [], links: fin ? [f('a'), f('b')] : [f('a')] }));
    }
    if (q.url.startsWith('/jobs/')) { r.statusCode = 404; return r.end('{}') }
    if (q.url.endsWith('a.h5')) { r.statusCode = 302; r.setHeader('location', at(S3) + '/x'); return r.end() }
    r.end(H5);
  });
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'is2-')), old = { h: process.env.HARMONY_BASE, t: process.env.EARTHDATA_TOKEN };
  const mock = globalThis.fetch; globalThis.fetch = realFetch;
  process.env.HARMONY_BASE = at(H); process.env.EARTHDATA_TOKEN = TK;
  t.after(() => { globalThis.fetch = mock; S3.close(); H.close(); fs.rmSync(out, { recursive: true, force: true }); for (const [k, v] of [['HARMONY_BASE', old.h], ['EARTHDATA_TOKEN', old.t]]) if (v === undefined) delete process.env[k]; else process.env[k] = v });
  const M = require('../scripts/icesat2_get.js'), lines = [], opt = { out, poll: 5, log: (...a) => lines.push(a.join(' ')) };
  const r = await M.run(opt);
  assert.equal(r.ok, true); assert.equal(r.n, 2); assert.equal(r.err, 1);
  assert.deepEqual(other, [undefined]); /* โฮสต์อื่นไม่ได้รับ token */
  assert.ok(M.okH5(path.join(out, 'atl08', 'a.h5')) && M.okH5(path.join(out, 'atl08', 'b.h5')));
  assert.ok(!lines.join().includes(TK));
  assert.match(body, /gt1l\/land_segments\/terrain\/h_te_best_fit/); assert.match(body, /lat\(13\./);
  const r2 = await M.run(opt); assert.equal(r2.ok, true); assert.equal(r2.bytes, 0); assert.equal(n.post, 1);
  await M.check(TK); await assert.rejects(M.check('y'.repeat(30)), /401/);
  process.env.EARTHDATA_TOKEN = 'x'.repeat(30); await assert.rejects(M.run(opt), /401/);
});
