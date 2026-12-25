// ข้ามการเผยแพร่เมื่อไม่มีอะไรเปลี่ยน (25 ธ.ค. 69 ผู้ใช้สั่ง) — site.yml เรียกหลังขั้นแจ้งเตือน/health/keep_assets ก่อน save state และ configure-pages
// เหตุผล: ทุกครั้งที่เผยแพร่ GitHub Pages ตั้งเวลาไฟล์ใหม่ทั้งเว็บ (ETag/Last-Modified เปลี่ยนแม้เนื้อหาเดิม) และล้างแคช CDN
//   → เบราว์เซอร์ถาม "ไฟล์เดิมไหม" ได้คำตอบว่าเปลี่ยน ต้องโหลดซ้ำ และคำขอแรกของแต่ละไฟล์ช้า ~0.5 วิ แทน ~0.02 วิ · เดิมเกิดทุก 5 นาที
// วิธี: ลายเซ็น = sha1 ของทุกไฟล์ใน _site (ไฟล์ JSON ที่มีเวลาสร้าง ตัดเฉพาะช่องเวลาใน VOL ออกก่อน) เทียบกับ .state/deploy.json (branch state) ที่รอบเผยแพร่ล่าสุดเขียนไว้
//   ไม่เทียบกับ deploy.json บนเว็บ: CDN บางเครื่องตอบฉบับเก่าได้ถึง 10 นาที (วัด 25 ธ.ค. 69 เจอ 3 ใน 10 ครั้ง) — ไฟล์บนเว็บมีไว้ดูจากภายนอกว่าเผยแพร่ล่าสุดเมื่อไร
//   เหมือนเดิม และเผยแพร่ล่าสุดไม่เกิน GAP นาที = skip=1 (ขั้น configure/upload/deploy มี if:) · จุดใหม่/จุดหลุดช่วง 48 ชม./ผลตรวจ/สวิตช์/พยากรณ์รอบใหม่/โค้ดใหม่ = ลายเซ็นเปลี่ยน → เผยแพร่ทันที
//   ข้อมูลเปลี่ยน = เผยแพร่ซ้ำอีก 1 รอบเสมอ (n ≥ 2 จึงข้ามได้): รอบแรก deploy ไม่สำเร็จ รอบถัดไปขึ้นให้ใน 5 นาทีเหมือนเดิม
//   ไม่รู้จักการเปลี่ยนแปลง = เผยแพร่ (ปลอดภัยไว้ก่อน) · ไม่มี/อ่าน .state/deploy.json ไม่ได้ = เผยแพร่
//   GAP 13 นาที: รอบละ 5 นาที = เผยแพร่ทุก ~15 นาทีเมื่อไม่มีอะไรเปลี่ยน → live.json บนเว็บเก่าสุด ~17 นาที + CDN ≤10 นาที (หน้าเว็บถือว่าเก่าที่ 40 นาที LIVE_MAXAGE, แดชบอร์ดเตือนที่ 30 นาที, health แจ้งที่ 60 นาที)
// การแจ้งเตือน LINE/Telegram/แอป และ branch state ทำงานทุกรอบเหมือนเดิม
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const GAP = 13 * 60e3, FILE = 'deploy.json';
// ช่องที่เปลี่ยนทุกรอบทั้งที่ข้อมูลเดิม (path ของช่องคั่นด้วย .) — ไฟล์/ช่องอื่นทั้งหมดนับว่าเปลี่ยน
const VOL = {
  'live.json': ['meta.generated', 'meta.nation_total', 'meta.fetch'], 'watch.json': ['meta.generated', 'sum.generated'],
  'summary.json': ['generated'], 'burn_summary.json': ['generated'], 'wx_today.json': ['generated'], 'reports.json': ['generated'], 'dnpform.json': ['generated'], 'risk.json': ['generated'],
  'open/index.json': ['generated'], 'flags.json': ['at'], 'app/bundle.json': ['at'], 'sysinfo.json': ['generated', 'bytes', 'run'], 'check.json': ['at', 'since'], 'numcheck.json': ['at', 'now'],
  'data/wxsrc.json': ['t'], 'data/radar/index.json': ['upd'], 'health.json': ['updated'],
  /* สถานะการแจ้งเตือน: log.0 = รายการล่าสุด นับรอบที่ไม่มีอะไรส่ง (t, x) — ส่งจริง = มีรายการใหม่/ช่องอื่นเปลี่ยน */
  'notify.json': ['updated', 'last.t', 'log.0.t', 'log.0.x'], 'tg_notify.json': ['updated', 'subs.at', 'subs.gu.at', 'log.0.t', 'log.0.x'], 'fcm_notify.json': ['updated', 'fcm.at', 'log.0.t', 'log.0.x'],
};
// ไฟล์ที่รอขึ้นพร้อมรอบถัดไปได้ (≤ ~15 นาที) — ไม่นับในลายเซ็น: ค่าเฉลี่ยรายชั่วโมงของสถานีวัดฝุ่น ทยอยเข้าแทบทุก 5 นาที (วัด 25 ธ.ค. 69 เปลี่ยน 5 ใน 9 รอบ) นับแล้วแทบไม่มีรอบไหนถูกข้าม
//   data/wxsrc.json = สถานะต้นทางพยากรณ์ (มีรอบใหม่รอดึง/ต้นทางตอบไม่ได้ชั่วคราว) — ข้อมูลใหม่จริงมาเป็น commit ซึ่งทำให้ไฟล์ข้อมูลเปลี่ยน = เผยแพร่ทันทีอยู่แล้ว
const LATE = new Set(['air4thai.json', 'data/wxsrc.json']);
const drop = (o, p) => { const k = p.split('.'), last = k.pop(); for (const x of k) { if (!o || typeof o !== 'object') return; o = o[x] } if (o && typeof o === 'object') delete o[last] };
function norm(rel, buf) {
  const v = VOL[rel]; if (!v) return buf;
  try { const j = JSON.parse(buf.toString('utf8')); for (const p of v) drop(j, p); return Buffer.from(JSON.stringify(j)) } catch (e) { return buf }
}
function sign(dir) {
  const L = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else { const r = path.relative(dir, f).replace(/\\/g, '/'); if (r !== FILE) L.push(r) } } };
  walk(dir); L.sort();
  const h = crypto.createHash('sha1'), files = {};
  for (const r of L) { const s = crypto.createHash('sha1').update(norm(r, fs.readFileSync(path.join(dir, r)))).digest('hex'); if (VOL[r] || LATE.has(r)) files[r] = s.slice(0, 10); if (!LATE.has(r)) h.update(r + '\n' + s + '\n') }
  return { sig: h.digest('hex'), n: L.length, files };
}
// ตัดสินใจ: cur = {sig} ของรอบนี้ · last = {sig, n, at} ของรอบที่เผยแพร่ล่าสุด (null = ไม่มี)
function decide(cur, last, now = Date.now(), gap = GAP) {
  if (!last || !last.sig || !Number.isFinite(Date.parse(last.at))) return { skip: false, why: 'ไม่มีบันทึกรอบก่อนให้เทียบ' };
  const age = now - Date.parse(last.at), m = Math.round(age / 60e3);
  if (last.sig !== cur.sig) return { skip: false, why: 'มีข้อมูลหรือโค้ดเปลี่ยน' };
  if (!(last.n >= 2)) return { skip: false, n: 2, why: 'เหมือนเดิม แต่รอบก่อนเพิ่งเปลี่ยน (เผยแพร่ซ้ำ 1 รอบ)' };
  if (!(age >= 0 && age < gap)) return { skip: false, n: last.n + 1, why: `เหมือนเดิม แต่เผยแพร่ล่าสุด ${m} นาทีก่อน` };
  return { skip: true, n: last.n, why: `ไม่มีอะไรเปลี่ยน · เผยแพร่ล่าสุด ${m} นาทีก่อน` };
}
module.exports = { sign, norm, decide, VOL, LATE, GAP };

if (require.main === module) try {
  const dir = path.resolve(process.argv[2] || path.join(__dirname, '..', '_site')), t = Date.now(), cur = sign(dir);
  const S = path.join(process.env.STATE_DIR || path.join(__dirname, '..', '.state'), FILE);
  let last = null; try { last = JSON.parse(fs.readFileSync(S, 'utf8')) } catch (e) { }
  const d = decide(cur, last), J = JSON.stringify({ sig: cur.sig, n: d.n || 1, at: new Date().toISOString(), files: cur.files });
  if (!d.skip) { fs.writeFileSync(path.join(dir, FILE), J); fs.mkdirSync(path.dirname(S), { recursive: true }); fs.writeFileSync(S, J) } /* ข้าม = คงบันทึกของรอบที่เผยแพร่จริง */
  const ch = last && last.files ? Object.keys(cur.files).filter(k => last.files[k] !== cur.files[k]) : [];
  console.log(`${d.skip ? 'ข้ามการเผยแพร่' : 'เผยแพร่'}: ${d.why}${ch.length ? ' (' + ch.join(', ') + ')' : ''} · ตรวจ ${cur.n} ไฟล์ ${Date.now() - t} ms`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `skip=${d.skip ? 1 : 0}\n`);
} catch (e) { console.log('::warning title=ตรวจว่าต้องเผยแพร่ไหมไม่สำเร็จ (เผยแพร่ตามปกติ)::' + e.message) }
