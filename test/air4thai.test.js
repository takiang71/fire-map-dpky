// สถานีฝุ่น PM2.5 Air4Thai: ต้องไม่ใช้สำเนาเก่าจาก service worker เมื่อออนไลน์ (17 ธ.ค. 69: ค่าเก่ากว่า 6 ชม. ถูกตัดทิ้ง = ทุกสถานีขึ้น "–")
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { ROOT, grab } = require('./helpers.cjs');
const SITE = 'https://takiang71.github.io/fire-map-dpky/';
const SRC = grab(/const AIR4THAI_API=[^\n]*/) + '\n' + grab(/const AIR4THAI_PROXY=[^\n]*/) + '\n' + grab(/const A4T_STALE=[^\n]*/) + '\n' + grab(/function a4tParse\(j\)\{[\s\S]*?\.filter\(Boolean\)\}/) + '\n' + grab(/async function getStations\(\)\{[\s\S]*?src:'ข้อมูลตัวอย่าง'\}\)\)\}/);
const feed = (h, v) => { const d = new Date(Date.now() - h * 36e5 + 7 * 36e5).toISOString(); return { stations: [{ nameTH: 'ก', lat: '14', long: '101', AQILast: { date: d.slice(0, 10), time: d.slice(11, 16), PM25: { value: v } } }] } };
const res = j => ({ ok: true, json: async () => j, clone() { return this } });

// ต่อ getStations ตัวจริงเข้ากับ sw.js ตัวจริง · แคชมีสำเนาเมื่อวาน เครือข่ายมีค่าล่าสุด
function rig(net, protocol = 'https:') {
  const H = {}, asked = [], store = new Map([[SITE + 'air4thai.json', res(feed(20, '9'))]]);
  const swc = { self: { registration: { scope: SITE }, addEventListener: (t, f) => H[t] = f }, URL, Request, Promise, setTimeout: (f, ms) => setTimeout(f, ms).unref(),
    caches: { open: async () => ({ match: async k => store.get(k), put: async (k, v) => { store.set(k, v) } }) }, fetch: net };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), swc);
  const fetchT = async (u, o = {}) => { const url = new URL(u, SITE).href; asked.push(url); let p = null;
    if (protocol !== 'file:') H.fetch({ request: { method: 'GET', url, mode: 'cors', cache: o.cache || 'default' }, respondWith(x) { p = x }, waitUntil(x) { x.catch(() => { }) } });
    return p || net({ url }) };
  const ctx = { location: { protocol }, fetchT, FTO: {}, dbg() { }, toast() { }, STN: [] };
  return { run: vm.runInNewContext(SRC + '\n;getStations', ctx), asked };
}
test('ออนไลน์ + แคชเก่าเมื่อวาน = ได้ค่าล่าสุดจากเครือข่าย', async () => {
  const L = await rig(async () => res(feed(1, '23.4'))).run(); assert.equal(L[0].pm, 23.4); assert.equal(L[0].src, 'Air4Thai');
});
test('ออฟไลน์ = ถอยมาใช้สำเนา ค่าเก่ากว่า 6 ชม. ไม่แสดงเป็นค่าปัจจุบัน', async () => {
  const L = await rig(async () => { throw new Error('offline') }).run(); assert.equal(L[0].src, 'Air4Thai'); assert.equal(L[0].pm, null);
});
test('เปิดแบบดับเบิลคลิก (file://) = ใช้ไฟล์บนโฮสต์ ไม่ใช่ข้อมูลตัวอย่าง', async () => {
  const r = rig(async q => { if (q.url !== SITE + 'air4thai.json') throw new Error('CORS'); return res(feed(1, '12')) }, 'file:'), L = await r.run(); assert.equal(L[0].pm, 12); assert.equal(L[0].src, 'Air4Thai');
});
test('stFar: ซูมไกลแสดงตัวเลขเฉพาะป้ายที่ไม่ทับกัน ค่าสูงก่อน · ไม่มีค่า = จุด', () => {
  const stFar = vm.runInNewContext(grab(/const mY=la=>[^,]*(?=,iY)/) + ';\n' + grab(/function stFar\(L,z\)\{[^\n]*/) + '\n;stFar', {});
  const a = { lat: 13.75, lon: 100.5, pm: 20 }, b = { lat: 13.76, lon: 100.51, pm: 50 }, c = { lat: 14.97, lon: 102.1, pm: 10 }, d = { lat: 16, lon: 103, pm: null };
  const N = stFar([a, b, c, d], 7); assert.deepEqual([a, b, c, d].map(s => N.has(s)), [false, true, true, false]);
  assert.ok(stFar([a, b], 13).has(a), 'ซูมใกล้พอ = ไม่ทับกัน');
});
