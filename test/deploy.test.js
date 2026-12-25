// scripts/deploy_gate.js (25 ธ.ค. 69): ข้ามการเผยแพร่เมื่อไม่มีอะไรเปลี่ยน — ลายเซ็นไม่นับเวลาสร้าง แต่ต้องเห็นทุกอย่างที่ผู้ใช้เห็น + เงื่อนไขใน site.yml
// scripts/keep_assets.js: ไฟล์โค้ด/ข้อมูลฝังของรุ่นก่อนยังอยู่บนเว็บอีก 12 ชม.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { ROOT } = require('./helpers.cjs'), { sign, decide, VOL, LATE, GAP } = require('../scripts/deploy_gate'), KA = require('../scripts/keep_assets'), { spawnSync } = require('child_process'), crypto = require('crypto');
const T = Date.parse('2026-12-25T00:00:00Z'), iso = ms => new Date(T + ms).toISOString();

const base = t => ({
  'index.html': '<html>', 'js/app.12345678.js': 'let a=1', 'data/a.json': '{"generated":"x"}',
  'live.json': { type: 'FeatureCollection', meta: { generated: iso(t), nation_total: 100 + t, nation_last: '2026-12-24 13:40:00', sys_update: 'a', sats: { S: 1 }, fetch: { h: 12, full: iso(t) } }, features: [{ id: 1 }] },
  'watch.json': { meta: { generated: iso(t) }, sum: { generated: iso(t), areas: [{ fy: 1 }] }, features: [] },
  'summary.json': { generated: iso(t), fy: 2570, n: 3 }, 'sysinfo.json': { generated: iso(t), bytes: 1e8 + t, run: String(t), sha: 'abc' },
  'health.json': { updated: iso(t), checks: { radar: { since: 1 } } }, 'notify.json': { updated: iso(t), last: { t: iso(t), ok: 1 }, log: [{ t: iso(t), x: t }, { t: 'old', x: 1 }] },
  'tg_notify.json': { updated: iso(t), subs: { at: iso(t), gu: { at: iso(t) }, n: 2 } }, 'data/wxsrc.json': { t: iso(t), gfs: { have: '2026-12-24T18Z' } }, 'flags.json': { at: iso(t), line: 1 },
});
function dir(files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-'));
  for (const [f, v] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), typeof v === 'string' ? v : JSON.stringify(v)) }
  return d;
}
const sigOf = files => { const d = dir(files); try { return sign(d).sig } finally { fs.rmSync(d, { recursive: true, force: true }) } };

test('ลายเซ็น: ข้อมูลเดิมแต่คนละรอบ (เวลาสร้าง/เลขรอบ/ขนาดรวม) = เท่าเดิม · deploy.json เองไม่นับ', () => {
  assert.equal(sigOf(base(0)), sigOf(base(300e3)));
  assert.equal(sigOf(base(0)), sigOf({ ...base(0), 'deploy.json': '{"sig":"x"}' }));
  assert.equal(sigOf({ ...base(0), 'air4thai.json': '{"stations":[1]}' }), sigOf({ ...base(0), 'air4thai.json': '{"stations":[2]}' }), 'ฝุ่นรายสถานีรอขึ้นพร้อมรอบถัดไป'); assert.deepEqual([...LATE], ['air4thai.json', 'data/wxsrc.json']);
  assert.equal(sigOf({ ...base(0), 'data/wxsrc.json': '{"t":1,"need":[]}' }), sigOf({ ...base(0), 'data/wxsrc.json': '{"t":2,"need":["cdd"]}' }), 'สถานะต้นทางพยากรณ์รอขึ้นพร้อมรอบถัดไป');
});

test('ลายเซ็น: ทุกอย่างที่ผู้ใช้เห็นเปลี่ยน = ลายเซ็นเปลี่ยน (เผยแพร่ทันที)', () => {
  const S = sigOf(base(0)), ch = (f, fn) => { const b = base(0); fn(b[f]); return sigOf(b) };
  const L = {
    'จุดใหม่': ch('live.json', j => j.features.push({ id: 2 })), 'จุดหลุดช่วง 48 ชม.': ch('live.json', j => j.features.pop()), 'ดาวเทียมสแกนรอบใหม่ (nation_last)': ch('live.json', j => j.meta.nation_last = '2026-12-25 01:40:00'),
    'ระบบต้นทางอัปเดต': ch('live.json', j => j.meta.sys_update = 'b'), 'จำนวนแยกดาวเทียม': ch('live.json', j => j.meta.sats.S = 2), 'พื้นที่เฝ้าระวัง': ch('watch.json', j => j.sum.areas[0].fy = 2), 'ยอดสะสม': ch('summary.json', j => j.n = 4),
    'commit ใหม่': ch('sysinfo.json', j => j.sha = 'def'), 'ปัญหาระบบใหม่': ch('health.json', j => j.checks.api = { since: 2 }), 'ส่ง LINE แล้ว': ch('notify.json', j => j.log.unshift({ t: 'n', x: 0 })),
    'ผู้สมัคร Telegram': ch('tg_notify.json', j => j.subs.n = 3), 'พยากรณ์รอบใหม่ (ไฟล์ข้อมูลเปลี่ยนพร้อมสถานะ)': sigOf({ ...base(0), 'data/wxsrc.json': '{"gfs":{"have":"2026-12-25T00Z"}}', 'data/gfs_vr.json': '{"run":"2026-12-25T00Z"}' }), 'สวิตช์หลังบ้าน': ch('flags.json', j => j.line = 0),
    'หน้าเว็บ': sigOf({ ...base(0), 'index.html': '<html >' }), 'โค้ด': sigOf({ ...base(0), 'js/app.12345678.js': 'let a=2' }), 'ไฟล์ใหม่': sigOf({ ...base(0), 'data/new.json': '{}' }),
    'ช่อง generated ของไฟล์ที่ไม่อยู่ในรายการ = นับ': sigOf({ ...base(0), 'data/a.json': '{"generated":"y"}' }), 'JSON เสีย': sigOf({ ...base(0), 'live.json': '{' }),
  };
  for (const [k, v] of Object.entries(L)) assert.notEqual(v, S, k);
  assert.equal(new Set(Object.values(L)).size, Object.keys(L).length);
});

test('ตัดสินใจ: เปลี่ยน = เผยแพร่ · เปลี่ยนรอบก่อน = ซ้ำ 1 รอบ · เหมือนเดิม < 13 นาที = ข้าม · เกิน/อ่านไม่ได้/เวลาเพี้ยน = เผยแพร่', () => {
  const c = { sig: 'A' }, at = m => new Date(T - m * 60e3).toISOString(), D = (l, m = 5) => decide(c, l && { at: at(m), ...l }, T);
  assert.equal(D({ sig: 'A', n: 2 }).skip, true); assert.equal(D({ sig: 'A', n: 2 }, 12.9).skip, true); assert.equal(D({ sig: 'A', n: 9 }, 10).n, 9, 'ข้าม = ไม่นับเพิ่ม');
  assert.equal(D({ sig: 'B', n: 5 }).skip, false); assert.equal(D({ sig: 'B', n: 5 }).n, undefined, 'เปลี่ยน = เริ่มนับ 1');
  assert.deepEqual([D({ sig: 'A', n: 1 }).skip, D({ sig: 'A', n: 1 }).n], [false, 2]); assert.equal(D({ sig: 'A' }).skip, false, 'ไม่มี n');
  assert.deepEqual([D({ sig: 'A', n: 2 }, 13).skip, D({ sig: 'A', n: 2 }, 13).n], [false, 3]);
  for (const l of [null, {}, { sig: 'A', n: 2, at: 'x' }]) assert.equal(decide(c, l, T).skip, false);
  assert.equal(D({ sig: 'A', n: 2 }, -5).skip, false, 'เวลาในอนาคต');
  // จำลองรอบทุก 5 นาที: เปลี่ยนที่รอบ 0 → เผยแพร่รอบ 0, 1 แล้วเว้นเป็นทุก 15 นาที · อายุบนเว็บไม่เกิน 15 นาที
  let live = null; const pub = []; for (let i = 0; i < 12; i++) { const d = decide(c, live, T + i * 300e3); if (!d.skip) { pub.push(i); live = { sig: 'A', n: d.n || 1, at: new Date(T + i * 300e3).toISOString() } } }
  assert.deepEqual(pub, [0, 1, 4, 7, 10]);
  assert.ok(GAP + 5 * 60e3 + 10 * 60e3 < 30 * 60e3, 'อายุสูงสุด + CDN 10 นาที < 30 นาที (แดชบอร์ดเตือนที่ 30 นาที)');
  { const H = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); for (const k of ["(live.json)',lg", 'Date.parse(RK.generated)', 'Date.parse(SI.generated)']) assert.ok(H.includes(k + ',30*M_,'), 'เกณฑ์แดชบอร์ด ' + k) }
});

test('ช่องใน VOL เป็นเวลา/ตัวนับเท่านั้น · site.yml: แจ้งเตือน → keep_assets → gate → save state → เผยแพร่ (มีเงื่อนไข skip)', () => {
  for (const [f, P] of Object.entries(VOL)) for (const p of P) assert.match(p, /(^|\.)(generated|at|t|x|now|since|updated|upd|run|bytes|nation_total|fetch)$/, f + ' ' + p);
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/site.yml'), 'utf8'), at = s => { const i = y.indexOf(s); assert.ok(i > 0, s); return i };
  const g = at('node scripts/deploy_gate.js _site'), k = at('node scripts/keep_assets.js _site'), s1 = at('name: save state');
  for (const s of ['scripts/check_site.js _site --ci', 'node scripts/line_notify.js', 'node scripts/telegram_notify.js', 'node scripts/fcm_notify.js', 'node scripts/health.js']) assert.ok(at(s) < k, s + ' ต้องอยู่ก่อน (ทำงานทุกรอบ)');
  assert.ok(k < g && g < s1 && s1 < at('configure-pages@'), 'ลายเซ็นต้องรวมไฟล์รุ่นก่อน และบันทึกต้องลง branch state รอบเดียวกัน');
  assert.match(y.slice(s1, s1 + 60), /if: always\(\)/, 'ด่านล้มก็ต้องเก็บสถานะการแจ้งเตือน');
  assert.equal(y.split('unit.json deploy.json assets.json; do').length - 1, 2, 'load state + save state');
  const rest = y.slice(g);
  assert.equal(rest.split("steps.gate.outputs.skip != '1'").length - 1, 3, 'configure + upload + deploy');
  for (const u of ['configure-pages@', 'upload-pages-artifact@', 'deploy-pages@']) assert.ok(rest.includes(u), u);
  for (const p of [g, k]) assert.match(y.slice(y.lastIndexOf('- name:', p), p), /continue-on-error: true\s+timeout-minutes: 2/);
  assert.match(y.slice(y.lastIndexOf('- name:', g), g), /id: gate/);
});

test('deploy_gate.js รันจริง: เขียน GITHUB_OUTPUT + .state/deploy.json · ข้าม = ไม่แตะบันทึกเดิม · เทียบกับ state ไม่ใช่เว็บ (CDN ตอบฉบับเก่าได้)', () => {
  const d = dir(base(0)), st = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-')), S = path.join(st, 'deploy.json'), O = path.join(st, 'out');
  const go = () => { fs.writeFileSync(O, ''); const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/deploy_gate.js'), d], { encoding: 'utf8', env: { ...process.env, STATE_DIR: st, GITHUB_OUTPUT: O } }); assert.equal(r.status, 0, r.stderr); return [fs.readFileSync(O, 'utf8').trim(), JSON.parse(fs.readFileSync(S, 'utf8')).n, r.stdout] };
  try {
    assert.deepEqual(go().slice(0, 2), ['skip=0', 1]); assert.deepEqual(go().slice(0, 2), ['skip=0', 2]);
    const b = fs.readFileSync(S, 'utf8'); assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'deploy.json'), 'utf8')).sig, JSON.parse(b).sig);
    fs.writeFileSync(path.join(d, 'live.json'), JSON.stringify(base(600e3)['live.json'])); assert.equal(go()[0], 'skip=1'); assert.equal(fs.readFileSync(S, 'utf8'), b, 'ข้าม = เวลาเผยแพร่ล่าสุดคงเดิม');
    fs.writeFileSync(path.join(d, 'flags.json'), '{"at":"z","line":0}'); const c = go(); assert.deepEqual(c.slice(0, 2), ['skip=0', 1]); assert.match(c[2], /flags\.json/, 'log บอกไฟล์ที่เปลี่ยน');
    fs.writeFileSync(S, '{เสีย'); assert.deepEqual(go().slice(0, 2), ['skip=0', 1]);
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'scripts/deploy_gate.js'), 'utf8'), /fetch\(/);
  } finally { for (const x of [d, st]) fs.rmSync(x, { recursive: true, force: true }) }
});

const h8 = b => crypto.createHash('sha1').update(b).digest('hex').slice(0, 8);
test('keep_assets: ไฟล์รุ่นก่อนอยู่ต่อ 12 ชม. ข้ามหลายรอบ deploy · แฮชไม่ตรง/404 = ไม่ใส่ · ครบเวลา = หาย · ไม่แตะไฟล์อื่น', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'keep-')), S = path.join(d, 'st', 'assets.json'), web = {}, H = 3600e3; let asked = [];
  const F = (p, s, x) => p + '.' + h8(s) + '.' + x, A1 = F('js/app', 'a1', 'js'), A2 = F('js/app', 'a2', 'js'), L = F('js/pm', 'pm', 'js'), D1 = F('data/emb/adata', '1', 'json'), D2 = F('data/emb/adata', '2', 'json'), D3 = F('data/emb/adata', '3', 'json');
  const body = { [A1]: 'a1', [A2]: 'a2', [L]: 'pm', [D1]: '1', [D2]: '2', [D3]: '3' };
  /* 1 รอบ = สร้าง _site ใหม่จากศูนย์ → keep → เผยแพร่ทั้งโฟลเดอร์ (เว็บ = ของรอบนี้เท่านั้น) */
  const round = async (files, now, get) => { for (const x of ['js', 'data']) fs.rmSync(path.join(d, x), { recursive: true, force: true }); for (const f of [...files, 'data/emb/readme.txt']) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), body[f] || 'x') }
    asked = []; const r = await KA.run(d, S, get || (async f => { asked.push(f); if (!(f in web)) throw new Error('HTTP 404'); return Buffer.from(web[f]) }), now);
    for (const k in web) delete web[k]; for (const f of KA.list(d)) web[f] = fs.readFileSync(path.join(d, f), 'utf8'); return r };
  try {
    assert.equal((await round([A1, L, D1], 0)).kept, 0, 'รอบแรกไม่มีบันทึก');
    let r = await round([A2, L, D1], 1 * H); assert.deepEqual([r.kept, asked, web[A1]], [1, [A1], 'a1']);
    r = await round([A2, L, D2], 2 * H); assert.equal(r.kept, 2); assert.deepEqual([web[A1], web[D1]], ['a1', '1'], 'ข้ามรอบเผยแพร่ถัดไปก็ยังอยู่');
    r = await round([A2, L, D2], 12.9 * H); assert.deepEqual([r.kept, web[A1]], [2, 'a1']);
    r = await round([A2, L, D2], 13.1 * H); assert.deepEqual([r.kept, A1 in web, web[D1]], [1, false, '1'], 'ครบ 12 ชม. ทีละไฟล์');
    r = await round([A2, L, D1], 13.2 * H); assert.deepEqual([r.kept, web[D2]], [1, '2'], 'กลับไปใช้ไฟล์เดิม = ไม่นับเป็นของเก่า');
    r = await round([A2, L, D3], 13.3 * H, async f => Buffer.from(f === D1 ? 'ปลอม' : body[f])); assert.equal(r.kept, 1); assert.match(r.lost[0], /แฮชไม่ตรง/); assert.ok(!fs.existsSync(path.join(d, D1)));
    r = await round([A2, L, D3], 13.4 * H, async () => { throw new Error('HTTP 404') }); assert.deepEqual([r.kept, r.lost.length], [0, 1], 'เว็บไม่มีแล้ว = ปล่อย ไม่ล้ม');
    assert.deepEqual(JSON.parse(fs.readFileSync(S, 'utf8')), { cur: KA.list(d), old: {} });
    fs.writeFileSync(S, '{เสีย'); assert.equal((await round([A2], 14 * H)).kept, 0);
    const many = Object.fromEntries(Array.from({ length: 300 }, (_, i) => ['js/x' + i + '.' + String(i).padStart(8, '0') + '.js', new Date(i * 1e3).toISOString()]));
    const p = KA.plan({ cur: ['../../etc/passwd', 'index.html', 'js/../a.00000000.js'], old: many }, [], 400e3); assert.equal(Object.keys(p).length, KA.MAX); assert.ok('js/x299.00000299.js' in p); assert.ok(Object.keys(p).every(f => KA.RE.test(f)), 'รับเฉพาะ js/ และ data/emb/ ชื่อมีแฮช');
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});
