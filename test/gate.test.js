// LG (4 ธ.ค. 69) ฟังก์ชันสำหรับสมาชิก: worker/layers.mjs POST /gate (นับครั้งที่ถูกกัน D1) + flags.lgo (ผู้ดูแลเปิดรายกลุ่ม)
//  · index.html: กลุ่มตรงกับ LGK ใน Worker · ปุ่มที่กันมีจริง · ไม่กัน MTT/โมเดลควัน · ข้อความหน้าต่างตามที่ผู้ใช้กำหนด
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), { DatabaseSync } = require('node:sqlite');
const { HTML } = require('./helpers.cjs');
class KV {
  constructor() { this.m = new Map() }
  async get(k, o) { const v = this.m.get(k); if (v == null) return null; const t = o && (typeof o === 'string' ? o : o.type); return t === 'json' ? JSON.parse(v) : v }
  async put(k, v) { this.m.set(k, typeof v === 'string' ? v : String(v)) }
  async delete(k) { this.m.delete(k) }
  async list({ prefix = '' } = {}) { return { keys: [...this.m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true } }
}
class D1 {
  constructor() { this.db = new DatabaseSync(':memory:') }
  prepare(sql) { const self = this, st = { sql, args: [], bind(...a) { return { ...st, args: a } }, async run() { return self.ex(this.sql, this.args) }, async all() { return self.ex(this.sql, this.args) } }; return st }
  ex(sql, args) { const p = this.db.prepare(sql); if (/^\s*select/i.test(sql)) return { results: p.all(...args).map(r => ({ ...r })), meta: {} }; const r = p.run(...args); return { results: [], meta: { changes: r.changes } } }
  async batch(L) { const out = []; for (const s of L) out.push(this.ex(s.sql, s.args)); return out }
}
let W, env, ADM;
const api = async (p, { m = 'GET', tok, body, ua, e = env } = {}) => {
  const h = {}; if (tok) h.authorization = 'Bearer ' + tok; if (ua) h['user-agent'] = ua;
  const r = await W.fetch(new Request('https://x.test' + p, { method: m, headers: h, body: body == null ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), e);
  const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch { }
  return { s: r.status, j, t };
};
const SRC = fs.readFileSync(path.join(__dirname, '..', 'worker', 'layers.mjs'), 'utf8');
const LGK = JSON.parse(SRC.match(/const LGK = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));
const LGS = Function('return ' + HTML.match(/const LGS=(\{[^}]*\});/)[1])();
test.before(async () => {
  W = (await import(pathToFileURL(path.join(__dirname, '..', 'worker', 'layers.mjs')).href)).default;
  env = { LAYERS: new KV(), ADMIN_PASS: 'admin-secret-pass', DB: new D1() };
  ADM = (await api('/login', { m: 'POST', body: { u: 'admin', p: 'admin-secret-pass' } })).j.token;
});

test('POST /gate: +1 ต่อวันต่อกลุ่ม · กลุ่มที่ไม่รู้จัก/บอต/ขนาดเกิน/ไม่มี DB ไม่นับ · /sys เห็นยอด 7/30 วัน', async () => {
  for (let i = 0; i < 3; i++) assert.equal((await api('/gate', { m: 'POST', body: { k: 'csv' } })).s, 204);
  await api('/gate', { m: 'POST', body: { k: 'pm' } });
  for (const b of [{ k: 'zzz' }, { k: 'csv', x: 'y'.repeat(300) }, '{', null]) assert.equal((await api('/gate', { m: 'POST', body: b })).s, 204);
  await api('/gate', { m: 'POST', body: { k: 'csv' }, ua: 'Googlebot/2.1' });
  assert.equal((await api('/gate', { m: 'POST', body: { k: 'csv' }, e: { LAYERS: env.LAYERS, ADMIN_PASS: 'x' } })).s, 204, 'ไม่มี DB = 204 เฉยๆ');
  const S = (await api('/sys', { tok: ADM })).j, g = Object.fromEntries(S.gate.map(x => [x.k, x]));
  assert.deepEqual(g.csv, { k: 'csv', d7: 3, d30: 3 }); assert.deepEqual(g.pm, { k: 'pm', d7: 1, d30: 1 }); assert.equal(S.gate.length, 2);
  assert.equal((await api('/sys')).s, 401, 'ยอดดูได้เฉพาะผู้ดูแล');
});

test('flags.lgo: ผู้ดูแลเท่านั้น · เฉพาะกลุ่มที่รู้จัก เรียงตาม LGK · อ่านได้จาก /flags', async () => {
  assert.deepEqual((await api('/flags')).j.flags.lgo, []);
  assert.equal((await api('/flags', { m: 'PUT', body: { lgo: ['csv'] } })).s, 401);
  const r = await api('/flags', { m: 'PUT', tok: ADM, body: { lgo: ['off', 'bad', 'csv', 'csv'] } }); assert.equal(r.s, 200, r.t);
  assert.deepEqual(r.j.flags.lgo, ['csv', 'off']); assert.deepEqual((await api('/flags')).j.flags.lgo, ['csv', 'off']);
  assert.deepEqual((await api('/flags', { m: 'PUT', tok: ADM, body: { lgo: 'csv' } })).j.flags.lgo, [], 'ไม่ใช่อาร์เรย์ = ปิดทุกกลุ่ม');
  assert.match(JSON.stringify((await api('/log', { tok: ADM })).j.log), /เปิดให้ทุกคน csv off/);
  assert.equal((await api('/')).j.lg, 1);
});

test('index.html: กลุ่มตรง LGK · ปุ่มที่กันมีอยู่จริง · ไม่กัน MTT/โมเดลควัน · ข้อความหน้าต่างตามผู้ใช้ · ไม่มีกุญแจ · เมนูพิมพ์เปิดได้', () => {
  assert.deepEqual(Object.keys(LGS), LGK, 'LGS (index.html) ต้องตรง LGK (Worker)');
  for (const k of LGK) for (const sel of LGS[k].split(',')) {
    const id = sel.match(/^#([\w-]+)$/), at = sel.match(/\[([\w-]+)(?:=(\w+))?\]/);
    if (id) assert.match(HTML, new RegExp(`id="${id[1]}"`), sel); else if (at) assert.match(HTML, new RegExp(`${at[1]}${at[2] ? `="${at[2]}"` : '='}`), sel);
  }
  assert.ok(!/mt|sm|#mt-|#sk-/.test(Object.values(LGS).join(',').replace(/#dt-|#wt-|#xt-|#ht-/g, '')), 'ไม่กัน MTT/โมเดลควัน');
  assert.ok(HTML.includes("const LGTX='ช่วยลงทะเบียนให้หน่อยจ้า แปบเดียวเอง — อนุมัติอย่างไว⁠ด่วน⁠จี๋ 🙏';") && HTML.includes("openModal('สำหรับผู้ลงทะเบียน'") && HTML.includes('id="lg-gq">ลงทะเบียน</button>'), 'ข้อความ/หัวข้อ/ปุ่มตามผู้ใช้ (4 ธ.ค. 69 รอบ 3)');
  assert.ok(!/lgCss|lg-css|1F512/.test(HTML), 'ไม่มีรูปกุญแจ (ผู้ใช้สั่ง)');
  assert.ok(!LGS.pm.split(',').includes('#bPm'), 'เมนูพิมพ์แผนที่เปิดได้'); assert.ok(HTML.includes("async function pmOut(k){if(!lgOk('pm'))return lgGate('pm');"), 'กันที่ปุ่มสั่งพิมพ์/ส่งออกในเมนู');
  assert.match(HTML, /if\(f\.length\)\{if\(!lgOk\('imp'\)\)return lgGate\('imp'\);ulImport\(f\)\}/, 'ลากไฟล์วางก็ถูกกัน');
  assert.match(HTML, /addEventListener\('click',e=>\{const t=e\.target;[^\n]*stopImmediatePropagation\(\);lgGate\(k\)/, 'จับคลิกระยะ capture');
});

test('บัตรผ่าน 30 นาทีหลังส่งคำขอ (5 ธ.ค. 69): lgOk ยอมรับ fm-lgtmp ที่ยังไม่หมดอายุ · ส่งคำขอสำเร็จ = ออกบัตร 30 นาที · ไม่ใช่บัญชีบนเซิร์ฟเวอร์', () => {
  assert.ok(HTML.includes("const lgTmp=()=>{const t=ulLS('fm-lgtmp');return t&&t.x>Date.now()?t:null};"));
  assert.match(HTML, /function lgOk\(k\)\{return !!\(UL\.me\|\|window\.__ckLG\|\|lgTmp\(\)\|\|/);
  assert.match(HTML, /tx=Date\.now\(\)\+18e5;ulLS\('fm-lgtmp',\{d:fn\+' '\+ln,x:tx\}\)/, 'ออกบัตรหลัง ulApi(/signup) สำเร็จเท่านั้น (บรรทัดเดียวกับ await)');
  assert.ok(!/lgtmp|lgTmp/.test(SRC), 'Worker ไม่รู้จักบัตรผ่าน (ไม่เปิดสิทธิ์ฝั่งเซิร์ฟเวอร์)');
  assert.ok(!/UL\.me=[^;]*lgtmp/i.test(HTML), 'บัตรผ่านไม่ตั้ง UL.me (ส่งผลตรวจ/ชั้นบนเซิร์ฟเวอร์ยังต้องเข้าสู่ระบบจริง)');
});
