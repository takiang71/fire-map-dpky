// 18 ธ.ค. 69: ใบรับรองตัวกลางของ www2.dnp.go.th + ข้อความผิดพลาดที่ขึ้นกล่อง FDRS บนเว็บ (scripts/lib/dnpca.js)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), tls = require('tls');
const { X509Certificate } = require('crypto');
const { addCA, errTh, pickErr, PEM } = require('../scripts/lib/dnpca');

test('ใบตัวกลาง: เป็น CA ของ RapidSSL ออกโดย DigiCert Global Root G2 ที่ Node เชื่อถือ และยังไม่หมดอายุ', () => {
  const c = new X509Certificate(fs.readFileSync(PEM));
  assert.ok(c.ca); assert.match(c.subject, /RapidSSL TLS RSA CA G1/);
  const root = tls.rootCertificates.map(p => new X509Certificate(p)).find(r => /DigiCert Global Root G2/.test(r.subject));
  assert.ok(root && c.verify(root.publicKey), 'ลายเซ็นไม่ตรงกับ root');
  assert.ok(Date.parse(c.validTo) > Date.now(), 'ใบตัวกลางหมดอายุ ' + c.validTo);
});
test('addCA เพิ่มใบตัวกลางโดยไม่เอาใบเดิมออก', () => {
  if (typeof tls.setDefaultCACertificates !== 'function') return;
  const fp = () => new Set(tls.getCACertificates('default').map(p => new X509Certificate(p).fingerprint256)), a = fp(); assert.ok(addCA()); assert.ok(addCA(), 'เรียกซ้ำได้');
  const b = fp(); assert.ok(b.has(new X509Certificate(fs.readFileSync(PEM)).fingerprint256)); for (const f of a) assert.ok(b.has(f), 'ใบเดิมหาย ' + f);
});
test('errTh/pickErr: ข้อความที่คนอ่านเข้าใจ ไม่ใช่ Assertion/stack', () => {
  assert.match(errTh(Object.assign(new TypeError('fetch failed'), { cause: { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' } })), /ใบรับรอง HTTPS/);
  assert.match(errTh(Object.assign(new Error('x'), { name: 'TimeoutError' })), /ไม่ตอบภายในเวลา/);
  assert.match(errTh(new Error('HTTP 500')), /HTTP 500/);
  assert.equal(pickErr(['ดึง…', 'TypeError: fetch failed', '    at a (b:1)', 'สาเหตุ: เว็บไม่ตอบ', 'Assertion failed: x, file async.c, line 94']), 'เว็บไม่ตอบ');
  assert.equal(pickErr(['TypeError: fetch failed', '    at a (b:1)', '}', 'Assertion failed: x']), 'TypeError: fetch failed');
  assert.equal(pickErr([]), '');
});
test('sync_dnpfwi ไม่ใช้ process.exit (Windows: Assertion async.c ทับข้อความจริง)', () => {
  const s = fs.readFileSync(path.join(__dirname, '../scripts/sync_dnpfwi.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/process\.exit\(/.test(s));
});
