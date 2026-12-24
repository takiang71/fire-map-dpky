// การเชื่อมต่อในหน้าเว็บ (ดึงโค้ดจริงจาก index.html): fetchT (A2 — เวลารอสูงสุด) · dbg/__LOG (A3) · slowMsg · สคริปต์ตรวจเบราว์เซอร์รุ่นเก่า (D8)
// fetch จำลอง: ไม่ต่อเน็ต — 'hang' = ไม่ตอบจนกว่า signal จะยกเลิก · 'down' = เครือข่ายล่ม · อื่นๆ = ตอบทันที
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load, HTML } = require('./helpers.cjs');
// timer ของ AbortSignal.timeout ใน Node เป็นแบบ unref (ไม่ค้ำ event loop) → ระหว่างรอให้มี timer ปกติค้ำไว้ ไม่งั้น Node บางรุ่นจบ process ก่อนครบเวลา (เบราว์เซอร์ไม่มีปัญหานี้)
const alive = p => { const k = setInterval(() => { }, 20); return p.finally(() => clearInterval(k)) };

const SRC = [
  grab(/const DBG=[^\n]*/), grab(/const dbg=[^\n]*/), grab(/const FTO=[^\n]*/),
  grab(/function fetchT\(u,opt,ms\)\{[\s\S]*?throw e\}\)\}/), grab(/const slowMsg=[^\n]*/),
].join('\n');
function env({ search = '', noTimeout = false } = {}) {
  const calls = [], warns = [];
  const AS = noTimeout ? { any: undefined } : AbortSignal;
  const fetch = (u, o) => { calls.push({ u, o }); if (u.startsWith('down')) return Promise.reject(new TypeError('Failed to fetch'));
    if (u !== 'hang') return Promise.resolve({ ok: true, u });
    return new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(o.signal.reason || new DOMException('aborted', 'AbortError')))) };
  const window = { AbortSignal: noTimeout ? {} : AbortSignal };
  const W = load(SRC + '\nwindow.__LOG=window.__LOG;', ['dbg', 'FTO', 'fetchT', 'slowMsg', 'DBG'],
    { window, location: { search }, fetch, AbortSignal: AS, AbortController, DOMException, console: { warn: (...a) => warns.push(a) } });
  return Object.assign(W, { calls, warns, log: () => window.__LOG });
}

test('fetchT: ตอบทันที = ส่ง Response ต่อ · ใส่ signal เสมอ และไม่แก้ opt เดิม', async () => {
  const W = env(), opt = { cache: 'no-store' };
  const r = await W.fetchT('ok', opt, 1000);
  assert.equal(r.u, 'ok');
  assert.equal(W.calls[0].o.cache, 'no-store');
  assert.ok(W.calls[0].o.signal, 'มี signal');
  assert.deepEqual(opt, { cache: 'no-store' }, 'opt ของผู้เรียกไม่ถูกแก้');
  assert.deepEqual(W.log(), []);
});

test('fetchT: ไม่ตอบ → TimeoutError ตามเวลาที่กำหนด + บันทึกลง __LOG (ตัด query string)', async () => {
  const W = env(), t0 = Date.now();
  await assert.rejects(alive(W.fetchT('hang', {}, 150)), e => e.name === 'TimeoutError');
  assert.ok(Date.now() - t0 < 2000);
  const L = W.log();
  assert.equal(L.length, 1);
  assert.equal(L[0].tag, 'fetch hang');
  assert.equal(L[0].name, 'TimeoutError');
  assert.equal(W.slowMsg(Object.assign(new Error('x'), { name: 'TimeoutError' }), 'เดิม'), 'ต้นทางตอบช้า ลองใหม่');
  assert.equal(W.slowMsg(new TypeError('Failed to fetch'), 'เดิม'), 'เดิม');
});

test('fetchT: เบราว์เซอร์ไม่มี AbortSignal.timeout → ใช้ AbortController แทน แต่ยังได้ TimeoutError', async () => {
  const W = env({ noTimeout: true });
  await assert.rejects(alive(W.fetchT('hang', {}, 100)), e => e.name === 'TimeoutError' && /0.1 วินาที/.test(e.message));
  assert.equal(W.log()[0].name, 'TimeoutError');
});

test('fetchT: signal ของผู้เรียกยกเลิกได้ (ไม่บันทึกเป็นข้อผิดพลาด) · เครือข่ายล่ม = โยน error เดิม + บันทึก', async () => {
  const W = env(), ac = new AbortController();
  const p = W.fetchT('hang', { signal: ac.signal }, 5000); ac.abort();
  await assert.rejects(p, e => e.name === 'AbortError');
  assert.equal(W.log().length, 0, 'ผู้ใช้ยกเลิกเอง ไม่ใช่ข้อผิดพลาด');
  await assert.rejects(W.fetchT('down?x=1', {}), e => e instanceof TypeError);
  assert.deepEqual(W.log().map(x => [x.tag, x.name]), [['fetch down', 'TypeError']]);
  assert.equal(W.FTO.main, 20000, 'ค่าเริ่มต้น 20 วิ');
});

test('dbg: เก็บแค่ 200 รายการล่าสุด · console.warn เฉพาะ ?debug=1 · ค่าไม่ใช่ Error ก็เก็บได้', () => {
  const W = env();
  for (let i = 0; i < 250; i++) W.dbg('t' + i, new Error('e' + i));
  const L = W.log();
  assert.equal(L.length, 200);
  assert.deepEqual([L[0].tag, L[199].tag, L[199].msg], ['t50', 't249', 'e249']);
  W.dbg('สตริง', 'ข้อความ'); W.dbg('ว่าง', null);
  assert.deepEqual(W.log().slice(-2).map(x => x.msg), ['ข้อความ', 'null']);
  assert.equal(W.warns.length, 0);
  const D = env({ search: '?a=1&debug=1' }); D.dbg('x', new Error('y'));
  assert.equal(D.DBG, true); assert.equal(D.warns.length, 1);
  assert.equal(env({ search: '?debug=10' }).DBG, false);
});

test('ทุกการเรียกเครือข่ายในหน้าเว็บผ่าน fetchT (fetch( ตรงเหลือแห่งเดียวในตัว fetchT)', () => {
  const app = HTML.replace(/<script type="application\/json"[\s\S]*?<\/script>/g, '');
  const at = [...app.matchAll(/(?<![\w$.])fetch\(/g)].map(m => m.index), f = app.indexOf('function fetchT(');
  assert.equal(at.length, 1, 'พบ fetch( ' + at.length + ' แห่ง');
  assert.ok(at[0] > f && at[0] < f + 600, 'fetch( ที่เหลืออยู่ใน fetchT');
});

test('D8: สคริปต์ตรวจเบราว์เซอร์เก่าเป็นสคริปต์แรกสุด เขียนแบบ ES5 และตรวจครบทุกความสามารถที่แอปใช้', () => {
  const first = HTML.match(/<script\b[^>]*>([\s\S]*?)<\/script>/)[1];
  assert.match(first, /เบราว์เซอร์รุ่นเก่า/);
  const code = first.replace(/\/\*[\s\S]*?\*\//g, '').replace(/'(?:[^'\\]|\\.)*'/g, "''");
  for (const [k, re] of [['=>', /=>/], ['let/const', /\b(let|const|class)\s/], ['template', /`/], ['?.', /\?\./], ['??', /\?\?/], ['spread', /\.\.\./]])
    assert.doesNotMatch(code, re, 'ใช้ ' + k + ' ไม่ได้ในสคริปต์ ES5');
  for (const k of ['a?.b', 'a??1', '(?<=x)y', '.at(-1)', 'DecompressionStream', 'structuredClone']) assert.ok(first.includes(k), 'ไม่ได้ตรวจ ' + k);
  new Function(first);
});

// 24 ธ.ค. 69: live.json + watch.json ขอล่วงหน้าตั้งแต่สคริปต์แรก (lvGet/lvTake/LVE) — liveFile ใช้คำขอนั้นครั้งเดียว
test('lvTake: ขอล่วงหน้า 2 ไฟล์ครั้งเดียว · ใช้ซ้ำไม่ได้ · ล้มไปแล้ว/เก่าเกิน 1 นาที = ขอใหม่ · อ่าน body ทันที · file:// ไม่ขอ', async () => {
  const src = grab(/const LVE=\{\},lvGet=[^\n]*\nfunction lvTake[^\n]*\nif\(\/\^https\?:\$\/[^\n]*/);
  const mk = (protocol = 'https:', bad = () => false) => {
    const calls = []; let t = 1e6; const D = { now: () => t };
    const fetchT = async (u, o, ms) => { const c = { u, o, ms, read: 0 }; calls.push(c); if (bad(calls.length)) throw new TypeError('Failed to fetch');
      return { ok: !u.startsWith('nf'), status: 200, text: async () => { c.read++; return '{"n":' + calls.length + '}' } } };
    const W = load(src, ['LVE', 'lvGet', 'lvTake'], { fetchT, FTO: { main: 20000 }, location: { protocol }, Date: D });
    return { W, calls, tick: ms => t += ms };
  };
  const a = mk(); await new Promise(r => setTimeout(r));
  assert.deepEqual(a.calls.map(c => c.u.split('?')[0]), ['live.json', 'watch.json']); assert.ok(a.calls.every(c => c.o.cache === 'no-store' && c.ms === 20000 && c.read === 1), 'อ่าน body แล้ว');
  const r = await a.W.lvTake('live.json'); assert.equal(r.ok, true); assert.deepEqual(await r.json(), { n: 2 }); assert.equal(a.calls.length, 2, 'ใช้คำขอเดิม');
  await a.W.lvTake('live.json'); assert.equal(a.calls.length, 3, 'ครั้งที่สอง = ขอใหม่');
  a.tick(61e3); await a.W.lvTake('watch.json'); assert.equal(a.calls.length, 4, 'เก่าเกิน 1 นาที = ขอใหม่');
  const b = mk('https:', n => n <= 2); await new Promise(r => setTimeout(r));
  assert.equal((await b.W.lvTake('live.json')).ok, true); assert.equal(b.calls.length, 3, 'คำขอล่วงหน้าล้มไปแล้ว = ขอใหม่');
  assert.equal(mk('file:').calls.length, 0);
  assert.equal((await a.W.lvGet('nf')).ok, false);
  // liveFile เริ่มสองไฟล์พร้อมกัน (ไม่รอ live.json ก่อนค่อยขอ watch.json)
  const lf = grab(/async function liveFile\(\)\{[^\n]*/); assert.ok(lf.indexOf("lvTake('watch.json')") > 0 && lf.indexOf("lvTake('watch.json')") < lf.indexOf('await lvTake(LIVE_FILE)'));
});

test("error 'ResizeObserver loop …' ไม่ใช่ข้อผิดพลาดของหน้า: ไม่บันทึก ไม่เรียก fail · error อื่นตามเดิม", () => {
  const src = grab(/addEventListener\('error',e=>\{if[^\n]*/), H = {}, got = [];
  load(src, [], { addEventListener: (t, f) => H[t] = f, dbg: (t, e) => got.push(['dbg', String(e)]), fail: m => got.push(['fail', m]) });
  H.error({ message: 'ResizeObserver loop completed with undelivered notifications.' }); H.error({ message: 'ResizeObserver loop limit exceeded' });
  assert.deepEqual(got, []);
  H.error({ message: 'x is not defined' }); assert.deepEqual(got.map(g => g[0]), ['dbg', 'fail']);
});

// 24 ธ.ค. 69: ความสูงแผ่นล่างมือถือก่อนวาดหน้าแรก (สคริปต์แรก) ต้องเท่ากับ sheetFit ที่คำนวณซ้ำเมื่อโค้ดแอปมา — ไม่งั้นแผ่นเลื่อนตอนโหลดเสร็จ
test('--sh0 ในสคริปต์แรก = sheetFit ทุกขนาดจอ · จอกว้าง/จอเตี้ยไม่ตั้งค่า', () => {
  const boot = grab(/if\(innerWidth<=767\)try\{const k=document\.getElementById\('ctl'\)[^\n]*/), fit = grab(/function sheetFit\(\)\{[^\n]*\n[^\n]*/) + '\nsheetFit();';
  const tr = []; // ลำดับ: ปิด transition → ตั้งค่า → อ่านสไตล์ → เปิดกลับ (ไม่งั้นแผ่นค่อย ๆ โตจาก 34vh ในเฟรมแรก)
  const run = (src, w, h, bottom) => { const st = {}; tr.length = 0;
    const left = { style: { set transition(v) { tr.push('t:' + v) } } };
    const style = { setProperty: (k, v) => { st[k] = v; tr.push('set') }, removeProperty: k => { delete st[k] } }, ctl = { getBoundingClientRect: () => ({ bottom }) };
    load(src, [], { innerWidth: w, innerHeight: h, dbg: (t, e) => { throw e }, $: q => q === '#ctl' ? ctl : null,
      document: { documentElement: { style }, body: { classList: { contains: () => false } }, getElementById: id => id === 'left' ? left : ctl }, getComputedStyle: e => { assert.equal(e, left); return { get maxHeight() { tr.push('flush'); return '' } } } });
    return st['--sh0'] };
  for (const [w, h, b] of [[390, 844, 254], [360, 640, 250], [360, 740, 254], [430, 932, 254], [320, 480, 254], [767, 500, 420], [844, 390, 254], [1440, 900, 300], [390, 844, 500.4], [390, 1200, 100]]) assert.equal(run(boot, w, h, b), run(fit, w, h, b), [w, h, b].join());
  assert.equal(run(boot, 390, 844, 254), '563px'); assert.deepEqual(tr, ['t:none', 'set', 'flush', 't:']);
  assert.equal(run(boot, 1440, 900, 300), undefined); assert.deepEqual(tr, []); assert.equal(run(boot, 767, 500, 420), undefined);
});

// 24 ธ.ค. 69: แท็บถูกซ่อน = ไม่ถามผลตรวจสอบ/แบบรับแจ้งเหตุซ้ำทุก 5 นาที · กลับมาดู = ดึงทันทีเมื่อเก่าเกิน 5 นาที
test('vfLoad/dfLoad: หยุดถามขณะแท็บถูกซ่อน และตามข้อมูลเมื่อกลับมาดู', () => {
  const src = grab(/setTimeout\(\(\)=>vfLoad\(true\),1200\)[^\n]*/) + '\n' + grab(/setTimeout\(\(\)=>dfLoad\(true\),1500\)[^\n]*\n[^\n]*\n[^\n]*/), T = [], H = {}, got = [];
  const document = { hidden: false, addEventListener: (k, f) => H[k] = f }, VF = { at: Date.now() }, DNF = { at: Date.now() };
  load(src, [], { document, VF, DNF, vfLoad: f => got.push(f ? 'vf!' : 'vf'), dfLoad: f => got.push(f ? 'df!' : 'df'), setTimeout: f => f(), setInterval: (f, ms) => { assert.equal(ms, 3e5); T.push(f) } });
  assert.deepEqual(got.splice(0), ['vf!', 'df!']); T.forEach(f => f()); assert.deepEqual(got.splice(0), ['vf', 'df']);
  document.hidden = true; T.forEach(f => f()); H.visibilitychange(); assert.deepEqual(got, []);
  document.hidden = false; H.visibilitychange(); assert.deepEqual(got, [], 'ยังไม่เก่า = ไม่ดึง');
  VF.at -= 301e3; H.visibilitychange(); assert.deepEqual(got.splice(0), ['vf']); DNF.at = 0; VF.at = Date.now(); H.visibilitychange(); assert.deepEqual(got, ['df']);
});
