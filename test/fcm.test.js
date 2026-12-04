// เฟส 7 Push: scripts/lib/fcm.js (JWT/ส่ง/ข้อความ) + scripts/fcm_notify.js กับ FCM/OAuth จำลอง
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { execFile } = require('child_process');
const F = require('../scripts/lib/fcm');
const ROOT = path.join(__dirname, '..'), SITE = 'https://takiang71.github.io/fire-map-dpky/';
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const SA = { type: 'service_account', project_id: 'fire-test', client_email: 'push@fire-test.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) };
const ub = s => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

test('fcm.jwt: RS256 ตรวจด้วยกุญแจสาธารณะผ่าน · scope messaging · อายุ 1 ชม. · parseSa รับ JSON/base64 ปฏิเสธไฟล์ไม่ครบ', () => {
  const t = F.jwt(SA, Date.UTC(2026, 11, 3)), [h, c, s] = t.split('.');
  assert.ok(crypto.verify('RSA-SHA256', Buffer.from(h + '.' + c), publicKey, ub(s)));
  const C = JSON.parse(ub(c)); assert.equal(C.iss, SA.client_email); assert.equal(C.scope, F.SCOPE); assert.equal(C.aud, 'https://oauth2.googleapis.com/token'); assert.equal(C.exp - C.iat, 3600);
  assert.equal(F.parseSa(JSON.stringify(SA)).project_id, 'fire-test');
  assert.equal(F.parseSa(Buffer.from(JSON.stringify(SA)).toString('base64')).client_email, SA.client_email);
  assert.equal(F.parseSa(''), null); assert.throws(() => F.parseSa('{"project_id":"x"}'), /service account/);
});
test('fcm.send: แลก token ครั้งเดียวแล้วใช้ซ้ำ · POST v1 messages:send เข้า topic · data เป็นสตริง · HIGH ttl 12 ชม. · error ของ FCM โยนต่อ', async () => {
  const log = [];
  const fx = async (u, o) => { log.push([u, o]); if (/token/.test(u)) return { ok: true, status: 200, json: async () => ({ access_token: 'AT1' }) }; return { ok: true, status: 200, json: async () => ({ name: 'projects/fire-test/messages/1' }) } };
  const r = await F.send(SA, 'hs', { t: 'หัว', b: 'เนื้อ', u: SITE, c: 'hs' }, { fx, api: 'https://fcm.test' });
  assert.equal(r.id, 'projects/fire-test/messages/1'); assert.equal(r.tok, 'AT1');
  assert.match(log[0][1].body, /grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=/);
  assert.equal(log[1][0], 'https://fcm.test/v1/projects/fire-test/messages:send'); assert.equal(log[1][1].headers.authorization, 'Bearer AT1');
  assert.deepEqual(JSON.parse(log[1][1].body), { message: { topic: 'hs', data: { t: 'หัว', b: 'เนื้อ', u: SITE, c: 'hs' }, android: { priority: 'HIGH', ttl: '43200s', collapse_key: 'hs' } } });
  await F.send(SA, 'burn', { t: 'x' }, { fx, api: 'https://fcm.test', tok: 'AT1' }); assert.equal(log.filter(x => /token/.test(x[0])).length, 1);
  const bad = async u => /token/.test(u) ? { ok: true, json: async () => ({ access_token: 'a' }) } : { ok: false, status: 404, json: async () => ({ error: { message: 'Requested entity was not found.' } }) };
  await assert.rejects(F.send(SA, 'hs', { t: 'x' }, { fx: bad, api: 'https://fcm.test' }), /FCM HTTP 404 Requested entity/);
});
const pt = (la, lo, fd, o = {}) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lo, la] }, properties: { full_date: fd, satellite_name: 'NOAA-20', subdistrict_name_th: 'บุพราหมณ์', district_name_th: 'นาดี', province_name_th: 'ปราจีนบุรี', ...o } });
test('fcm ข้อความ: 1 จุด = ?hs= + ตำบล · หลายจุด = ?bb=&pts= + รายพื้นที่มากก่อน + เวลาจุดล่าสุด · พื้นที่เผาไหม้ = ?burn=', () => {
  const a = pt(14.1, 101.9, '2026-12-03 13:42:00', { _ar: 'A' });
  assert.deepEqual(F.hsMsg([a], { site: SITE, arS: k => k === 'A' ? 'ทับลาน' : 'นอกเขต' }), { t: '🔥 จุดความร้อนใหม่ 1 จุด', b: 'ทับลาน 1 · ต.บุพราหมณ์ อ.นาดี · ล่าสุด 13:42 น. NOAA-20', u: SITE + '?hs=14.10000,101.90000', c: 'hs' });
  const L = [a, pt(14.2, 102.0, '2026-12-03 13:44:00', { _ar: 'B', satellite_name: 'N21' }), pt(14.3, 101.8, '2026-12-03 13:40:00', { _ar: 'B' })];
  const m = F.hsMsg(L, { site: SITE, arS: k => ({ A: 'ทับลาน', B: 'ปางสีดา' })[k] });
  assert.equal(m.t, '🔥 จุดความร้อนใหม่ 3 จุด'); assert.equal(m.b, 'ปางสีดา 2 · ทับลาน 1 · ล่าสุด 13:44 น. NOAA-21');
  assert.equal(m.u, SITE + '?bb=101.8000,14.1000,102.0000,14.3000&pts=14.1000,101.9000;14.2000,102.0000;14.3000,101.8000');
  const b = F.burnMsg({ p: '20261126_20261202', rai: 1234.4, hs: 617, fy: 2570, fy_rai: 5000 }, { site: SITE, lab: '26 พ.ย.–2 ธ.ค. 69' });
  assert.deepEqual(b, { t: '🟫 พื้นที่เผาไหม้ รอบ 26 พ.ย.–2 ธ.ค. 69', b: '1,234 ไร่ · มีจุดความร้อนใกล้ 50% · สะสมปีงบ 2570: 5,000 ไร่', u: SITE + '?burn=20261126_20261202', c: 'burn' });
});

/* fcm_notify.js กับ OAuth/FCM/หน้าเว็บจำลอง (เซิร์ฟเวอร์เดียว) */
function mock() {
  const got = [], M = { fail: null };
  const srv = http.createServer((q, s) => { let b = ''; q.on('data', d => b += d); q.on('end', () => {
    if (q.url === '/token') { got.push(['token']); if (M.fail === 'token') { s.statusCode = 400; s.end(JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid JWT Signature.' })); return } s.end(JSON.stringify({ access_token: 'AT' })); return }
    const m = q.url.match(/^\/v1\/projects\/([^/]+)\/messages:send$/);
    if (m && M.fail === 'send') { got.push(['fail']); s.statusCode = 404; s.end(JSON.stringify({ error: { message: 'Requested entity was not found.' } })); return }
    if (m) { const j = JSON.parse(b); got.push([j.validate_only ? 'check' : 'send', m[1], j.message]); s.end(JSON.stringify({ name: 'projects/' + m[1] + '/messages/' + got.length })); return }
    s.statusCode = 404; s.end('{}');
  }) });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(Object.assign(M, { srv, got, url: 'http://127.0.0.1:' + srv.address().port }))));
}
const run = (env, args = []) => new Promise(r => execFile(process.execPath, [path.join(ROOT, 'scripts', 'fcm_notify.js'), ...args], { env: { ...process.env, STATE_RAW: '', FCM_HS: '', FCM_BURN: '', ...env } }, (e, so, se) => r({ code: e ? e.code : 0, out: so + se })));
test('fcm_notify: รอบแรกจำไม่ส่ง · จุดใหม่ = ส่ง topic hs ครั้งเดียว (ไม่ส่งซ้ำ) · ดงใหญ่ส่งพร้อมป้ายไม่นับสถิติ · เก่ากว่า 12 ชม. ไม่ส่ง · ไม่มี FCM_SA = บันทึกเหตุ · พื้นที่เผาไหม้รอบใหม่ = topic burn', async () => {
  const M = await mock();
  try {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fcm-')), out = path.join(dir, 'site'), sd = path.join(dir, 'state'); fs.mkdirSync(out); fs.mkdirSync(sd);
    const now = Date.parse('2026-12-03T07:00:00Z'); /* 14:00 น. */
    const { AREAS } = await import(require('url').pathToFileURL(path.join(ROOT, 'worker', 'line-webhook.mjs')).href);
    const live = f => fs.writeFileSync(path.join(out, 'live.json'), JSON.stringify({ type: 'FeatureCollection', features: f }));
    const env = { NOTIFY_DIR: out, STATE_DIR: sd, SITE_URL: M.url + '/site/', FCM_API: M.url, FCM_NOW: String(now), FCM_SA: JSON.stringify({ ...SA, token_uri: M.url + '/token' }) };
    const keep = () => fs.copyFileSync(path.join(out, 'fcm_notify.json'), path.join(sd, 'fcm_notify.json'));
    const a = pt(14.4, 101.4, '2026-12-03 10:00:00', { _ar: AREAS[0].k });
    live([a]); let r = await run(env); keep();
    assert.equal(M.got.filter(x => x[0] === 'send').length, 0, r.out); assert.match(r.out, /เริ่มเก็บสถานะ/);
    const b = pt(14.3, 101.6, '2026-12-03 13:30:00', { _ar: AREAS[1].k }), old = pt(14.2, 101.7, '2026-12-02 20:00:00', { _ar: AREAS[1].k }), dy = pt(14.5, 102.3, '2026-12-03 13:31:00', { _ar: 'อุทยานแห่งชาติ… ขสป.ดงใหญ่', _st: 'ขสป.ดงใหญ่' });
    live([a, b, old, dy]); r = await run(env); keep();
    const sends = M.got.filter(x => x[0] === 'send');
    assert.equal(sends.length, 1, r.out); assert.equal(sends[0][1], 'fire-test'); assert.equal(sends[0][2].topic, 'hs');
    assert.equal(sends[0][2].data.t, '🔥 จุดความร้อนใหม่ 2 จุด'); assert.match(sends[0][2].data.b, /อช\.ทับลาน 1 · ขสป\.ดงใหญ่ \(ไม่นับสถิติ\) 1/); assert.ok(sends[0][2].data.u.startsWith(M.url + '/site/?bb='), 'ลิงก์ตาม SITE_URL');
    r = await run(env); keep(); assert.equal(M.got.filter(x => x[0] === 'send').length, 1, 'ไม่ส่งซ้ำ');
    const c = pt(14.35, 101.65, '2026-12-03 13:50:00', { _ar: AREAS[0].k });
    live([a, b, c]); r = await run({ ...env, FCM_SA: '' }); keep();
    assert.equal(M.got.filter(x => x[0] === 'send').length, 1); const st = JSON.parse(fs.readFileSync(path.join(out, 'fcm_notify.json'), 'utf8'));
    assert.equal(st.fcm.off, 1); assert.match(st.log[0].why, /ยังไม่ตั้ง FCM_SA/);
    /* พื้นที่เผาไหม้ */
    const bs = p => fs.writeFileSync(path.join(out, 'burn_summary.json'), JSON.stringify({ p, d0: p.slice(0, 8), d1: p.slice(9, 17), rai: 120, hs: 30, fy: 2570, fy_rai: 900, radius_m: 1000 }));
    bs('20261119_20261125'); r = await run(env); keep(); assert.equal(M.got.filter(x => x[0] === 'send').length, 1, 'รอบแรกที่เห็น = จำ');
    bs('20261126_20261202'); r = await run(env); keep();
    const last = M.got.filter(x => x[0] === 'send').pop()[2];
    assert.equal(last.topic, 'burn', r.out); assert.equal(last.data.u, M.url + '/site/?burn=20261126_20261202'); assert.match(last.data.b, /^120 ไร่ · มีจุดความร้อนใกล้ 25%/);
    r = await run({ ...env, FCM_SA: '' }, ['--test']); assert.notEqual(r.code, 0); assert.match(r.out, /ยังไม่ตั้ง FCM_SA/);
    r = await run(env, ['--test']); assert.equal(r.code, 0, r.out); { const t = M.got.filter(x => x[0] === 'send').pop()[2]; assert.equal(t.data.t, '🧪 ทดสอบ · จุดความร้อนใหม่ 6 จุด'); assert.match(t.data.b, /ขสป\.ดงใหญ่ \(ไม่นับสถิติ\) 1/); assert.equal(t.topic, 'hs') }
  } finally { M.srv.close() }
});

test('fcm_notify + health (fcm): ตรวจรายชั่วโมงด้วย validate_only (ไม่ถึงเครื่อง) · ล้ม = fcm.ok 0 พร้อม since คงเดิม · หาย = ok 1 · FCM_SA เสีย = ล้ม · ไม่ตั้ง = off ไม่แจ้ง', async () => {
  const M = await mock(), HL = require('../scripts/health.js');
  try {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fcmh-')), out = path.join(dir, 'site'), sd = path.join(dir, 'state'); fs.mkdirSync(out); fs.mkdirSync(sd);
    fs.writeFileSync(path.join(out, 'live.json'), JSON.stringify({ type: 'FeatureCollection', features: [] }));
    const t0 = Date.parse('2026-12-03T07:00:00Z');
    const env = t => ({ NOTIFY_DIR: out, STATE_DIR: sd, SITE_URL: M.url + '/site/', FCM_API: M.url, FCM_NOW: String(t), FCM_SA: JSON.stringify({ ...SA, token_uri: M.url + '/token' }) });
    const go = async (t, e = {}) => { const r = await run({ ...env(t), ...e }); fs.copyFileSync(path.join(out, 'fcm_notify.json'), path.join(sd, 'fcm_notify.json')); return { r, st: JSON.parse(fs.readFileSync(path.join(out, 'fcm_notify.json'), 'utf8')) } };
    let { r, st } = await go(t0);
    assert.equal(M.got.filter(x => x[0] === 'check').length, 1, r.out); assert.equal(M.got.filter(x => x[0] === 'send').length, 0, 'ตรวจไม่ส่งถึงเครื่อง');
    assert.equal(st.fcm.ok, 1); assert.equal(HL.chkFcm(st), null);
    ({ st } = await go(t0 + 30 * 60e3)); assert.equal(M.got.filter(x => x[0] === 'check').length, 1, 'ภายใน 1 ชม. ไม่ตรวจซ้ำ'); assert.equal(st.fcm.ok, 1);
    M.fail = 'token'; ({ st } = await go(t0 + 61 * 60e3));
    assert.equal(st.fcm.ok, 0); assert.match(st.fcm.why, /invalid_grant/); const since = st.fcm.since;
    M.fail = 'send'; ({ st } = await go(t0 + 66 * 60e3));
    assert.equal(st.fcm.ok, 0, 'ล้มแล้วตรวจทุกรอบ'); assert.match(st.fcm.why, /FCM HTTP 404/); assert.equal(st.fcm.since, since, 'since คงเดิม');
    const m = HL.chkFcm(st, t0 + 3 * 36e5); assert.match(m, /FCM HTTP 404/); assert.match(m, /Cloud Messaging API/); assert.match(m, /fcm-test/);
    assert.equal(HL.CHECKS.fcm[1], 36e5, 'แจ้งเมื่อต่อเนื่อง 1 ชม.');
    M.fail = null; ({ st } = await go(t0 + 71 * 60e3)); assert.equal(st.fcm.ok, 1, 'หายแล้ว'); assert.equal(st.fcm.since, undefined);
    ({ st } = await go(t0 + 72 * 60e3, { FCM_SA: '{"project_id":"x"}' })); assert.equal(st.fcm.ok, 0); assert.match(HL.chkFcm(st, t0 + 3 * 36e5), /ตั้ง secret FCM_SA ใหม่/);
    ({ st } = await go(t0 + 73 * 60e3, { FCM_SA: '' })); assert.equal(st.fcm.off, 1); assert.equal(HL.chkFcm(st), null, 'ไม่ตั้ง = ไม่ใช่ปัญหา');
  } finally { M.srv.close() }
});
test('site.yml: load state ดึง fcm_notify.json จาก branch state (กันส่งซ้ำจากสถานะแคช) · health รันหลัง fcm_notify', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'site.yml'), 'utf8');
  const ld = y.split('\n').find(l => l.includes('git show FETCH_HEAD:$f > .state/$f'));
  assert.ok(ld, 'ขั้น load state'); assert.match(ld, /for f in [^;]*\bfcm_notify\.json\b/);
  assert.ok(y.indexOf('node scripts/fcm_notify.js') < y.indexOf('node scripts/health.js'));
});
test('health --test-fcm: ข้อความแบบเดียวกับตอนล้มจริง ติดป้าย 🧪 · fcm-test.yml มีทาง admin ใช้ secret/var ของผู้ดูแล', () => {
  const HL = require('../scripts/health.js'), m = HL.testFcmMsg(Date.parse('2026-12-03T08:00:00Z'));
  assert.match(m, /^🧪 ทดสอบการแจ้งผู้ดูแล \(ไม่ใช่ปัญหาจริง/); assert.ok(m.includes('• ' + HL.CHECKS.fcm[0] + ': ')); assert.match(m, /Generate new private key/); assert.match(m, /1\.3 ชม\./);
  const y = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'fcm-test.yml'), 'utf8');
  assert.match(y, /node scripts\/health\.js --test-fcm/); assert.match(y, /LINE_ADMIN_ID: \$\{\{ vars\.LINE_ADMIN_ID \}\}/); assert.match(y, /if: inputs\.kind != 'admin'/);
});
