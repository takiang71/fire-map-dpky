// เก็บไฟล์โค้ด/ข้อมูลฝังของรุ่นก่อนไว้บนเว็บต่ออีก 12 ชม. (25 ธ.ค. 69) — site.yml เรียกหลังตรวจ/แจ้งเตือน ก่อน deploy_gate.js
// เหตุผล: ชื่อไฟล์มีแฮช รุ่นใหม่ขึ้น = ไฟล์รุ่นเก่าหายทันที (404) แต่หน้าเก่ายังมีคนใช้อยู่
//   · เครื่องของ CDN บางเครื่องตอบ index.html ฉบับเก่าได้ถึง 10 นาทีหลัง deploy (วัด 25 ธ.ค. 69) → ขอโค้ด/adata ที่ไม่มีแล้ว = หน้าที่กดอะไรไม่ได้ (เสี่ยงทุกรอบ sync 4 ครั้ง/วัน + ทุกครั้งที่แก้โค้ด)
//   · หน้าที่เปิดค้างไว้ในเบราว์เซอร์ที่ไม่มี service worker (เช่น ในแอป LINE) ขอโค้ดโหลดเมื่อใช้ js/<n>.<แฮช>.js หลายชั่วโมงต่อมา = "โหลด…ไม่ได้"
// วิธี: .state/assets.json (branch state) = {cur:[ไฟล์ของรอบก่อน], old:{ไฟล์: เวลาที่ถูกแทน}} · ไฟล์ที่รอบนี้ไม่มีแล้วและถูกแทนไม่เกิน KEEP → ดึงจากเว็บ (รอบก่อนยังเผยแพร่อยู่) ใส่กลับใน _site
//   ตรวจ sha1 กับแฮชในชื่อไฟล์ทุกครั้ง · ดึงไม่ได้/แฮชไม่ตรง = ปล่อยไป (เท่ากับพฤติกรรมเดิม) · รันนอก Actions (ไม่มี .state) = ไม่ทำอะไร
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const SITE = (process.env.SITE_URL || 'https://takiang71.github.io/fire-map-dpky/').replace(/\/?$/, '/'), KEEP = 12 * 3600e3, MAX = 150;
const RE = /^(?:js|data\/emb)\/[\w-]+\.([0-9a-f]{8})\.(?:js|json)$/;

const list = dir => ['js', 'data/emb'].flatMap(d => { try { return fs.readdirSync(path.join(dir, d)).map(f => d + '/' + f) } catch (e) { return [] } }).filter(f => RE.test(f)).sort();
// ไฟล์รุ่นก่อนที่ยังต้องอยู่ {ไฟล์: เวลาที่ถูกแทน} — ใหม่สุดก่อน ไม่เกิน MAX ไฟล์
function plan(st, cur, now = Date.now()) {
  const has = new Set(cur), was = st && st.old || {}, all = {};
  for (const f of [...(st && st.cur || []), ...Object.keys(was)]) if (RE.test(f) && !has.has(f)) all[f] = was[f] || new Date(now).toISOString();
  return Object.fromEntries(Object.entries(all).filter(([, t]) => now - Date.parse(t) < KEEP).sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]) || (a[0] < b[0] ? -1 : 1)).slice(0, MAX));
}
const good = (f, b) => crypto.createHash('sha1').update(b).digest('hex').slice(0, 8) === RE.exec(f)[1];
async function fromSite(f) {
  for (let i = 0; ; i++) try {
    const r = await fetch(SITE + f, { signal: AbortSignal.timeout(20e3) });
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { gone: r.status === 404 });
    return Buffer.from(await r.arrayBuffer());
  } catch (e) { if (i || e.gone) throw e; await new Promise(r => setTimeout(r, 1500)) }
}
async function run(dir, file, get = fromSite, now = Date.now()) {
  let st = null; try { st = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { }
  const cur = list(dir), want = plan(st, cur, now), Q = Object.keys(want), old = {}, lost = [];
  await Promise.all(Array.from({ length: 12 }, async () => {
    for (let f; (f = Q.shift());) try {
      const b = await get(f); if (!good(f, b)) throw new Error('แฮชไม่ตรงชื่อ');
      const t = path.join(dir, f); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, b); old[f] = want[f];
    } catch (e) { lost.push(f + ' (' + e.message + ')') }
  }));
  const sorted = Object.fromEntries(Object.entries(old).sort((a, b) => a[0] < b[0] ? -1 : 1));
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify({ cur, old: sorted }));
  return { cur: cur.length, kept: Object.keys(old).length, lost };
}
module.exports = { list, plan, run, KEEP, MAX, RE };

if (require.main === module) (async () => {
  const dir = path.resolve(process.argv[2] || path.join(__dirname, '..', '_site')), S = path.join(process.env.STATE_DIR || path.join(__dirname, '..', '.state'));
  if (!fs.existsSync(S)) return console.log('ไม่มีโฟลเดอร์ .state — ข้าม (ใช้เฉพาะใน Actions)');
  const t = Date.now(), r = await run(dir, path.join(S, 'assets.json'));
  console.log(`ไฟล์โค้ด/ข้อมูลฝัง ${r.cur} · เก็บของรุ่นก่อน ${r.kept} ไฟล์${r.lost.length ? ' · ดึงไม่ได้ ' + r.lost.length + ': ' + r.lost.slice(0, 5).join(', ') : ''} · ${Date.now() - t} ms`);
})().catch(e => console.log('::warning title=เก็บไฟล์รุ่นก่อนไม่สำเร็จ (เผยแพร่ตามปกติ)::' + e.message));
