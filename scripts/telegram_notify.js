// แจ้งเตือนจุดความร้อนใหม่ในแนวเขตกลุ่มป่าทาง Telegram — คู่ขนานกับ LINE (scripts/line_notify.js) รันต่อกันใน workflow "site"
// ใช้: TG_TOKEN=... TG_CHAT_ID=... node scripts/telegram_notify.js   (คู่มือ docs/telegram-bot.md)
//  - กติกาเดียวกับ LINE: จุดใหม่ใน live.json ที่สแกนไม่เกิน 12 ชม. · จุด ขสป.ดงใหญ่/สถานีฯ ดงใหญ่ (excluded) แจ้งเป็นกลุ่มท้ายข้อความ ไม่นับสถิติ (4 ธ.ค. 69) · 1 ข้อความต่อรอบรวมทุกจุด
//  - สถานะแยกจาก LINE: _site/tg_notify.json (เผยแพร่บน Pages ไม่ commit; รอบถัดไปอ่านกลับจาก URL) — ระบบหนึ่งเสียอีกระบบยังทำงาน
//    ไม่มีสถานะเดิม (ครั้งแรก/อ่านไม่ได้) = บันทึกจุดปัจจุบันว่าแจ้งแล้วโดยไม่ส่ง กันส่งจุดเก่าทั้งชุด
//  - Telegram ไม่มีโควตารายเดือน (bot ส่งเข้ากลุ่มได้ ~20 ข้อความ/นาที) จึงไม่จำกัดครั้งต่อวัน และไม่ต้องรอรอบถัดไปเหมือน LINE
//  - ข้อความเป็นตัวอักษร HTML (Telegram ไม่มีการ์ดแบบ Flex) + ปุ่มลิงก์ใต้ข้อความ (inline keyboard) · แตะเวลาของจุด = เปิด Google Maps
//  - TG_CHAT_ID ใส่ได้หลายห้อง คั่นด้วยจุลภาค (กลุ่ม/supergroup = เลขติดลบ, channel = -100… หรือ @ชื่อช่อง) · กลุ่มที่ถูกอัปเกรดเป็น supergroup
//    Telegram ตอบรหัสใหม่มา → ส่งซ้ำที่รหัสใหม่ทันทีและบันทึกไว้ใน tg_notify.json ช่อง tg.migrate (ต้องแก้ TG_CHAT_ID เอง)
//  - สรุปประจำวัน TG_DAILY (เวลาไทย HH:MM ค่าเริ่มต้น 07:00 — 23 พ.ย. 69, "off" = ปิด) วันละครั้ง ภายใน 4 ชม. หลังเวลาที่ตั้ง
//  - พื้นที่เผาไหม้รอบใหม่ (burn_summary.json) ≥ 1 ไร่ → ส่ง 1 ข้อความ (รอบแรก/ไม่มีรอยเผา/เก่ากว่า 30 วัน = จำไว้ไม่ส่ง) · TG_BURN=off = ปิด
//  - พื้นที่เฝ้าระวังเป็นพิเศษ (โรงเรียนนายร้อยพระจุลจอมเกล้า — ผู้ใช้ขอ 6 พ.ย. 69): จุดใหม่ใน _site/watch.json (กติกาเดียวกัน) → ข้อความแยก 1 ข้อความ/รอบ
//    สรุปประจำวันมีหัวข้อพื้นที่เฝ้าระวังต่อท้าย · --watch = ส่งข้อความพื้นที่เฝ้าระวังทดสอบ 1 ครั้ง
//  - ทดสอบ: --preview พิมพ์ข้อความทุกแบบออกจอ (ไม่ส่ง ไม่ต้องมี token) · --test-push / --daily / --burn ส่งเข้าห้องจริง 1 ครั้ง (ไม่แตะ tg_notify.json)
//    --chats = แสดงรหัสห้องที่บอทอยู่ (จาก getUpdates + ห้องที่รอบ site เคยเห็นใน tg_subs.json) · TG_API = เปลี่ยนปลายทาง (เซิร์ฟเวอร์จำลอง)
//  - F6 (18 พ.ย. 69) สมัครรับแจ้งเตือนรายพื้นที่ทางแชตส่วนตัว (/ตาม /เลิก /เลิกทั้งหมด /รายการ /ช่วย — scripts/lib/tgsubs.js)
//    ทุกรอบอ่านคำสั่งใหม่ด้วย getUpdates (offset ใน branch state ไฟล์ tg_subs.json ที่ STATE_DIR — ไม่ขึ้น Pages) · ห้ามตั้ง webhook ให้บอทนี้
//    จุดใหม่ (กติกาเดียวกับกลุ่ม) → DM ผู้สมัครเฉพาะพื้นที่ที่สมัคร (รวมดงใหญ่ได้) · บล็อกบอท (403) = ลบการสมัคร · ≤25 ข้อความ/วินาที · TG_SUBS=off = ปิด
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');

// NOTIFY_DIR = โฟลเดอร์เว็บอื่นแทน _site (scripts/verify_numbers.js เรียก --preview กับโฟลเดอร์ทดสอบ)
const ROOT = path.join(__dirname, '..'), OUT = process.env.NOTIFY_DIR ? path.resolve(process.env.NOTIFY_DIR) : path.join(ROOT, '_site');
// SYS (20 พ.ย. 69) สวิตช์จากหลังบ้าน (_site/flags.json จาก build_site.js) → TG_DAILY/TG_BURN/TG_REP/TG_MREP/TG_SUBS ที่ผู้ดูแลปิด = off — ต้องอยู่ก่อนบรรทัดที่อ่านตัวแปร
const FLAGS_ON = require('./lib/flags').applyEnv(process.env.FLAGS_FILE || path.join(OUT, 'flags.json'));
if (FLAGS_ON.length) console.log('ปิดจากหลังบ้าน:', FLAGS_ON.join(' '));
const SITE = process.env.SITE_URL || 'https://takiang71.github.io/fire-map-dpky/';
// TG_CHAT_ID: เก็บเฉพาะส่วนที่เป็นรหัสห้อง (ตัวเลข/@ชื่อช่อง) — กันวางทั้งบรรทัดจาก log "TG_CHAT_ID = -100… (supergroup) ชื่อกลุ่ม" (3 พ.ย. 69)
const IDS = (process.env.TG_CHAT_ID || '').replace(/["'`]/g, ' ').split(/[\s,;]+/).filter(Boolean), isId = x => /^-?\d{5,}$|^@\w{4,}$/.test(x);
const TOKEN = (process.env.TG_TOKEN || '').trim(), CHATS = [...new Set(IDS.filter(isId))], BADID = IDS.filter(x => !isId(x));
const API = process.env.TG_API || 'https://api.telegram.org';
const DAILY = /^\d{1,2}:\d{2}$/.test(process.env.TG_DAILY || '') ? process.env.TG_DAILY : /^(off|0|no)$/i.test(process.env.TG_DAILY || '') ? null : '07:00';
const DAILY_WIN_H = 4, BURN = !/^(off|0|no)$/i.test(process.env.TG_BURN || ''), SUBS = !/^(off|0|no)$/i.test(process.env.TG_SUBS || '');
const STL = require('./lib/state'), SUBF = path.join(STL.DIR, 'tg_subs.json');
// Telegram รับข้อความไม่เกิน 4,096 ตัวอักษร "หลังแปลง HTML" (URL ในลิงก์ไม่นับ) · จำกัดจำนวนลิงก์/ตัวหนาต่อข้อความไว้ที่ 90 กันเพดาน entity ~100
const MAX_AGE_H = 12, KEEP_H = 72, MAXLEN = 3900, MAXENT = 90;
const SATN = { SNPP: 'Suomi NPP', NOAA20: 'NOAA-20', NOAA21: 'NOAA-21' };
const satKey = s => { s = String(s == null ? '' : s); return /21/.test(s) ? 'NOAA21' : /20/.test(s) ? 'NOAA20' : /npp|suomi/i.test(s) ? 'SNPP' : s };
const thMs = fd => Date.parse(String(fd).replace(' ', 'T') + '+07:00');
const NR = require('./lib/near'); // กันแจ้งซ้ำเมื่อจุดเดียวกันมาจาก NASA FIRMS / API ไทย หรือ API ไทยมีระเบียนซ้ำ
const idOf = f => { const p = f.properties, [lo, la] = f.geometry.coordinates; return String(p.unique_id || `${p.full_date}|${la.toFixed(4)}|${lo.toFixed(4)}|${satKey(p.satellite_name)}`) };
const thDate = ms => new Date(ms + 7 * 36e5).toISOString().slice(0, 10);
const hm = ms => new Date(ms + 7 * 36e5).toISOString().slice(11, 16);
const dTh = ms => new Date(ms).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
const dateTh = ms => new Date(ms).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'Asia/Bangkok' });
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nf = v => Math.round(v).toLocaleString('en-US'), rai = v => v > 0 && v < 1 ? '&lt;1' : /* HTML ของ Telegram — '<1' ดิบทำให้ทั้งข้อความถูกปฏิเสธ (25 พ.ย. 69) */ nf(v);
const OUTA = 'นอกพื้นที่อนุรักษ์';
const dPct = (c, p) => !p ? (c ? '▲ ใหม่' : '–') : c === p ? '= เท่าเดิม' : `${c > p ? '▲' : '▼'} ${Math.abs(Math.round((c - p) / p * 100))}%`;

async function tg(method, body = {}) {
  /* เครือข่ายล้ม (fetch failed/หมดเวลา) = error ที่มี net:1 + p:{} — เดิมไม่มี e.p ทำให้ sendTo พังซ้อน "reading 'migrate_to_chat_id'" (8 ธ.ค. 69) */
  let r;
  try { r = await fetch(`${API}/bot${TOKEN}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20e3) }) }
  catch (e) { const x = new Error(`${method} เครือข่าย: ${e.name === 'TimeoutError' ? 'หมดเวลา 20 วินาที' : (e.cause && (e.cause.code || e.cause.message)) || e.message}`); x.net = 1; x.p = {}; throw x }
  const j = await r.json().catch(() => ({ ok: false, description: 'HTTP ' + r.status }));
  if (!j.ok) { const e = new Error(`${method} ${j.error_code || r.status} ${j.description || ''}`.trim()); e.p = j.parameters || {}; e.code = j.error_code || r.status; throw e }
  return j.result;
}
// F6 การสมัครรายพื้นที่ (branch state): ไฟล์ใน STATE_DIR → ไม่มี = raw ของ branch state (404 = ยังไม่มีใคร = เริ่มใหม่)
//   อ่านไม่ได้เพราะเหตุอื่น (เน็ต/ไฟล์เสีย) = {err} → ข้ามรอบนี้ ไม่เขียนทับ (กันการสมัครหายทั้งหมด)
async function loadSubs(now) {
  try { return { db: JSON.parse(fs.readFileSync(SUBF, 'utf8')), src: 'branch state' } } catch (e) { if (e.code !== 'ENOENT') return { err: 'tg_subs.json เสีย: ' + e.message.slice(0, 100) } }
  if (!STL.RAW) return { db: null };
  try { const r = await fetch(STL.RAW + 'tg_subs.json?t=' + now, { signal: AbortSignal.timeout(20e3) }); if (r.status === 404) return { db: null }; if (!r.ok) return { err: 'raw HTTP ' + r.status }; return { db: await r.json(), src: 'raw' } }
  catch (e) { return { err: 'raw ' + e.message.slice(0, 100) } }
}
const UPD = ['message', 'channel_post', 'my_chat_member'];
// กลุ่มที่ถูกอัปเกรดเป็น supergroup: รหัสเดิม → รหัสใหม่ (จำไว้ใน tg_notify.json ช่อง migrate จนกว่าจะแก้ TG_CHAT_ID)
const MIG = {};
const NET_WAIT = +process.env.TG_NET_WAIT || 3e3;   /* รอก่อนลองซ้ำเมื่อเครือข่ายล้ม (เทสต์ตั้งให้สั้น) */
const RETRY_H = 2, TEST = process.env.TG_TEST === '1';   /* TG_TEST=1 = ป้าย 🧪 ทดสอบ (scripts/tg_net_test.js) */   /* จุดที่ส่งเข้ากลุ่มไม่สำเร็จ ลองใหม่รอบถัดไปได้นานสุด 2 ชม. นับจากครั้งแรกที่ล้ม */
let sendErr = false;
async function sendTo(chat, m) {
  const id = MIG[chat] || chat;
  try { return await tg('sendMessage', { chat_id: id, ...m }) }
  catch (e) {
    e.p = e.p || {};
    if (e.net) { await new Promise(r => setTimeout(r, NET_WAIT)); return tg('sendMessage', { chat_id: id, ...m }) }   /* ลองซ้ำ 1 ครั้ง */
    if (e.p.migrate_to_chat_id) { MIG[chat] = String(e.p.migrate_to_chat_id); return tg('sendMessage', { chat_id: e.p.migrate_to_chat_id, ...m }) }
    if (e.p.retry_after && e.p.retry_after <= 30) { await new Promise(r => setTimeout(r, e.p.retry_after * 1e3)); return tg('sendMessage', { chat_id: id, ...m }) }
    throw e;
  }
}
// ส่งถึงทุกห้องใน TG_CHAT_ID → ห้องที่ส่งได้ (ส่งไม่ได้เลยสักห้อง = throw) · มีห้องที่ส่งไม่ได้ = ตรวจการตั้งค่าใหม่ท้ายรอบ
async function send(m) {
  let ok = 0; const err = [];
  for (const c of CHATS) try { await sendTo(c, m); ok++ } catch (e) { err.push(`${c}: ${e.message}`) }
  if (err.length) sendErr = true;
  if (!ok) throw new Error(err.join(' | '));
  return { ok, ...(err.length ? { err: err.join(' | ').slice(0, 300) } : {}) };
}
// mk(strict) = สร้างข้อความ · Telegram ตอบว่ายาวเกิน/entity มากเกิน → สร้างใหม่แบบนับเข้ม (รวม URL) แล้วส่งซ้ำ
async function sendB(mk) {
  try { return await send(mk(false)) }
  catch (e) { if (!/too long|entit/i.test(e.message)) throw e; console.log('Telegram: ข้อความยาวเกิน — ลดจุดแล้วส่งใหม่'); return send(mk(true)) }
}
const kb = rows => ({ inline_keyboard: rows.map(r => r.map(([text, url]) => ({ text, url }))) });
const msgOf = (text, rows, o = {}) => ({ text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: kb(rows), ...o });

(async () => {
  const now = +process.env.TG_NOW || Date.now(), today = thDate(now);   // TG_NOW = จำลองเวลา (มิลลิวินาที) ตอนทดสอบ
  const { excluded, EX, DYS, AREAS, stShort, burnLab, burnOb, OB_NOTE, BURN_WARN } = await import(pathToFileURL(path.join(ROOT, 'worker', 'line-webhook.mjs')).href);
  let live, sum = null, bsum = null;
  try { live = JSON.parse(fs.readFileSync(path.join(OUT, 'live.json'), 'utf8')) } catch (e) { console.log('ไม่มี live.json — ข้าม'); return }
  try { sum = JSON.parse(fs.readFileSync(path.join(OUT, 'summary.json'), 'utf8')) } catch (e) { }
  try { bsum = JSON.parse(fs.readFileSync(path.join(OUT, 'burn_summary.json'), 'utf8')) } catch (e) { }
  let wjs = null;
  try { wjs = JSON.parse(fs.readFileSync(path.join(OUT, 'watch.json'), 'utf8')) } catch (e) { }
  const WA = (wjs && wjs.sum && wjs.sum.areas) || [], wpts = ((wjs && wjs.features) || []).filter(f => f.geometry && f.properties && f.properties.full_date);

  // --- ตัวสร้างข้อความ ---
  const arS = k => (AREAS.find(a => a.k === k) || {}).s || (k && k !== OUTA ? k : 'นอกเขตอนุรักษ์');
  const gm = f => { const [lo, la] = f.geometry.coordinates; return `https://maps.google.com/?q=${la.toFixed(5)},${lo.toFixed(5)}` };
  // ใต้บรรทัดจุดมีลิงก์ Google Maps (นำทาง) + แผนที่ไฟป่า (?hs= เปิดแผงรายละเอียดจุดบนหน้าเว็บ) — ผู้ใช้ขอ 3 พ.ย. 69 (เดิมแตะเวลาเปิด Google Maps อย่างเดียว)
  // เวลาตัวหนาให้แยกจุดง่าย · ลิงก์บรรทัดใหม่ · NBSP หลังไอคอน กัน Telegram ตัดบรรทัดระหว่างอีโมจิกับคำ (ผู้ใช้ส่งภาพ 🔥 ค้างท้ายบรรทัด 3 พ.ย. 69)
  const hsUrl = f => { const [lo, la] = f.geometry.coordinates; return `${SITE}?hs=${la.toFixed(5)},${lo.toFixed(5)}` };
  const ptLine = (f, ar = false, st = true) => { const p = f.properties, t = thMs(p.full_date);
    return `• <b>${hm(t)} น. ${dTh(t)}</b> ${esc(SATN[satKey(p.satellite_name)] || p.satellite_name)}${p._src === 'firms' ? ' (NASA FIRMS)' : ''}${ar ? ' · ' + esc(arS(p._ar)) : ''} · ต.${esc(p.subdistrict_name_th || '-')} อ.${esc(p.district_name_th || '-')} จ.${esc(p.province_name_th || '-')}${st && p._st ? ' · ' + esc(stShort(p._st)) : ''}
   📍 <a href="${gm(f)}">Google Maps</a>  ·  🔥 <a href="${hsUrl(f)}">แผนที่ไฟป่า</a>` };
  // ปุ่มแผนที่ของชุดจุด (ลิงก์ตรงแบบเดียวกับการ์ด LINE): 1 จุด = เปิดจุดนั้น, หลายจุด = ซูมกรอบ
  // ป้ายปุ่มสั้น: ปุ่มครึ่งจอบนมือถือตัด "ดู 5 จุดบนแผนที่" เป็น "ดู 5 จุดบนแผนท…" (ผู้ใช้ส่งภาพ 3 พ.ย. 69)
  const mapBtn = L => { const c = L.map(f => f.geometry.coordinates), r = v => v.toFixed(4);
    if (c.length === 1) return ['📍 ดูจุดนี้', `${SITE}?hs=${c[0][1].toFixed(5)},${c[0][0].toFixed(5)}`];
    // &pts= = พิกัดทุกจุดในข้อความ → หน้าเว็บวงล้อมเฉพาะจุดเหล่านี้ + ป้ายแตะดูรายการ (hsLink ใน index.html, 5 พ.ย. 69) · ≤40 จุด ให้ลิงก์ไม่ยาวเกิน
    const x = c.map(p => p[0]), y = c.map(p => p[1]); return [`📍 ดู ${c.length} จุด`, `${SITE}?bb=${r(Math.min(...x))},${r(Math.min(...y))},${r(Math.max(...x))},${r(Math.max(...y))}&pts=${c.slice(0, 40).map(p => r(p[1]) + ',' + r(p[0])).join(';')}`] };
  // ยอดสะสมจาก summary.json (ไม่รวมดงใหญ่ — ชุดเดียวกับการ์ด LINE) · ปีก่อน = ทั้งปีงบ (pfull)
  const A = Object.entries(sum && sum.areas || {}).filter(([k]) => !EX.test(k));
  const tot = pick => A.filter(([k]) => pick(k)).reduce((o, [, v]) => { o.fy += v.fy; o.pfull += v.pfull; for (const l of ['pv', 'am', 'tm']) for (const k in v[l] || {}) o[l][k] = (o[l][k] || 0) + v[l][k]; return o }, { fy: 0, pfull: 0, pv: {}, am: {}, tm: {} });
  const all = tot(() => true), fy = sum ? sum.fy : '';
  const pts = live.features.filter(f => f.geometry && f.properties && f.properties.full_date && !excluded(f.properties));
  const h24 = pts.filter(f => now - thMs(f.properties.full_date) < 24 * 36e5);
  // AA = รายการพื้นที่ที่แยกกลุ่ม (ข้อความส่วนตัว F6 รวมดงใหญ่ได้ จึงส่ง AREAS + ดงใหญ่)
  // จุดดงใหญ่ (excluded) แยกเป็นกลุ่ม DYS ท้ายสุดเสมอ — แจ้งให้ทราบแต่ไม่นับสถิติ (ผู้ใช้ขอ 4 ธ.ค. 69)
  const groups = (L, AA = AREAS) => { const D = L.filter(f => excluded(f.properties)); L = L.filter(f => !excluded(f.properties)); AA = AA.filter(a => !EX.test(a.k));
    return [...AA.map(a => [a.s, L.filter(f => f.properties._ar === a.k)]), ['นอกเขตอนุรักษ์', L.filter(f => !AA.some(a => a.k === f.properties._ar))], [DYS, D]].filter(g => g[1].length) };
  const top1 = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1])[0];
  const tops = (o, u = '') => [['จ.', top1(o.pv), k => k], ['อ.', top1(o.am), k => k.split('|')[0]], ['ต.', top1(o.tm), k => k.split('|')[0]]].filter(x => x[1]).map(([p, [k, v], f]) => `${p}${esc(f(k))} ${u ? rai(v) + u : v}`).join(' · ');
  // สถิติรายพื้นที่อนุรักษ์: สะสมปีงบนี้ | ทั้งปีงบก่อน ▲▼% (ผู้ใช้ขอ 3 พ.ย. 69 แบบกระชับ — บรรทัดละพื้นที่ ใช้ทั้งแจ้งเตือนและสรุปประจำวัน)
  //  hot = พื้นที่ที่มีจุดใหม่รอบนี้ (ขึ้นต้น 🔥 แทน •) · ปีงบนี้นับเฉพาะดาวเทียมตัวชี้วัด ปีก่อน = จุดกรมอุทยานฯ ไม่รวมจัดการเชื้อเพลิง/ไม่พบไฟ (summary.json ชุดเดียวกับ LINE)
  const areaTable = (hot, lab) => !sum ? [] : [
    // หัวตารางสั้นให้อยู่บรรทัดเดียวบนมือถือ (เดิม "รายพื้นที่ สะสมปีงบ 2570 | ทั้งปีงบ 2569 (🔥 มีจุดใหม่)" ตก 2 บรรทัด — ผู้ใช้ส่งภาพ 3 พ.ย. 69)
    `📊 ปีงบ ${fy % 100} | ทั้งปีงบ ${(fy - 1) % 100}${hot.size ? ` · 🔥 ${lab}` : ''}`,
    ...[...AREAS.map(a => [a.s, a.k, tot(k => k === a.k)]), ['นอกเขตอนุรักษ์', OUTA, tot(k => k.startsWith(OUTA))]].filter(([, , v], i) => i < AREAS.length || v.fy || v.pfull)
      .map(([n, k, v]) => `${hot.has(k) ? '🔥' : '•'} ${esc(n)} ${v.fy} | ${v.pfull}  ${dPct(v.fy, v.pfull)}`),
    `รวม <b>${all.fy}</b> | ${all.pfull}  ${dPct(all.fy, all.pfull)}`];
  // ข้อความยาวเกิน/ลิงก์มากเกิน → ลดจำนวนจุดที่แสดงต่อพื้นที่ลง · strict = นับความยาวรวมแท็กและ URL (ใช้ซ้ำเมื่อ Telegram ตอบว่ายาวเกิน)
  const vis = t => t.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const ents = t => (t.match(/<(a|b|i|blockquote)[\s>]/g) || []).length;
  const fit = (f, strict) => { let t; for (let per = 20; per >= 0; per--) { t = f(per); if ((strict ? t.length : vis(t).length) <= MAXLEN && ents(t) <= MAXENT) break } return t };
  const list = (L, per, ar, st) => [...L.slice(0, per).map(f => ptLine(f, ar, st)), ...(L.length > per ? [`  …และอีก ${L.length - per} จุด`] : [])];
  const byNew = L => L.slice().sort((a, b) => thMs(b.properties.full_date) - thMs(a.properties.full_date));

  // แจ้งเตือนจุดใหม่ (ผู้ใช้อนุมัติใช้จริง 25 พ.ย. 69 — แทนรูปแบบ 18 พ.ย. 69): ยอดรวม → รายพื้นที่อนุรักษ์ → รายสถานีฯ ในพื้นที่นั้น → ไม่มีสถานีฯ ดูแล → พื้นที่ถัดไป
  const byStation = L => { const M = {}; for (const f of L) { const k = f.properties._st || 'ไม่มี'; (M[k] = M[k] || []).push(f) }
    return Object.entries(M).sort((a, b) => (a[0] === 'ไม่มี') - (b[0] === 'ไม่มี') || b[1].length - a[1].length) };
  // จุดจากดาวเทียมที่ไม่ใช่ตัวชี้วัดไม่เข้ายอดสะสม — บอกไว้ใต้บรรทัดรวม ไม่ให้ดูขัดกับยอดที่พบ (ผู้ใช้ขอ 25 พ.ย. 69) · ทุกจุดเป็นตัวชี้วัด = ไม่มีบรรทัด
  const notInd = L => { const C = {}; let n = 0; for (const f of L) { const k = SATN[satKey(f.properties.satellite_name)] || String(f.properties.satellite_name || '-'); if (sum.ind && k !== sum.ind) { C[k] = (C[k] || 0) + 1; n++ } }
    return !n ? [] : [`⚠️ รอบนี้${n === L.length ? 'ทั้งหมด' : ''} ${n} จุดจาก ${esc(Object.keys(C).sort().join('/'))} ไม่นับในยอดสะสม`] };
  // dm = รายชื่อที่ผู้รับสมัครไว้ (ข้อความส่วนตัว F6 — รูปแบบเดียวกับข้อความกลุ่ม รวมดงใหญ่ได้ + บรรทัดบอกการติดตาม/วิธีเลิก) · note = หมายเหตุใต้หัว (ตัวอย่าง)
  const alertMsg = (fresh, test = false, strict = false, dm = null, note = '') => {
    const G = groups(fresh, dm ? [...AREAS, require('./lib/tgsubs').DY] : AREAS), ins = G.filter(g => g[0] !== 'นอกเขตอนุรักษ์' && g[0] !== DYS).sort((a, b) => b[1].length - a[1].length), out = G.filter(g => g[0] === 'นอกเขตอนุรักษ์'), dyG = G.filter(g => g[0] === DYS);
    const nx = n => n === DYS ? ' (แจ้งให้ทราบ ไม่นับสถิติ)' : '', Z = [...ins, ...out, ...dyG].map(([n, L]) => [n, L, byStation(L)]);
    const text = fit(per => [
      `${test ? '🧪 <b>ทดสอบ</b> · ' : ''}🔥 <b>พบจุดความร้อนใหม่ทั้งหมด ${fresh.length} จุด</b>`,
      ...(dm ? [`🔔 ตามที่คุณติดตาม: ${esc(dm.join(', '))}`] : []),
      'กลุ่มป่าดงพญาเย็น-เขาใหญ่' + (note ? '' : ` · ${dateTh(now)} ${hm(now)} น.`),
      ...(note ? [`<i>${esc(note)}</i>`] : []),
      '', '📊 <b>สรุปรายพื้นที่</b>',
      ...Z.map(([n, L]) => `🌲 ${esc(n)} <b>${L.length}</b> จุด${nx(n)}`),
      ...Z.flatMap(([n, L, S]) => ['', `🌲 <b>${esc(n)} — ${L.length} จุด</b>${nx(n)}`, ...S.flatMap(([k, P]) => [`${k === 'ไม่มี' ? '▫️' : '🚒'} <b>${esc(stShort(k))}</b> ${P.length} จุด`, ...list(byNew(P), per, false, false)])]),
      // ท้ายข้อความตามที่ผู้ใช้กำหนด 25 พ.ย. 69: สะสมปีงบนี้ | ทั้งปีงบก่อน (ตัวเลขชุดเดียวกับสรุปประจำวัน) → จุดใน 24 ชม. → หมายเหตุ
      ...(sum ? ['', `${dm ? 'ทั้งกลุ่มป่า ' : ''}รวมปีงบ ${fy % 100} | ทั้งปีงบ ${(fy - 1) % 100}: <b>${all.fy}</b> | ${all.pfull}  ${dPct(all.fy, all.pfull)}`, ...notInd(fresh.filter(f => !excluded(f.properties)))] : []),
      '', `🕐 จุดใน 24 ชม.: ${h24.length} จุด`, `<i>ยอดสะสม/24 ชม. ไม่รวม ขสป.ดงใหญ่${sum && sum.ind ? ` · สะสมนับเฉพาะ ${esc(sum.ind)} (ตัวชี้วัด)` : ''}</i>`,
      ...(dm ? ['<i>ข้อความส่วนตัวตามที่สมัคร · /รายการ ดูการติดตาม · /เลิกทั้งหมด หยุดรับ</i>'] : []),
    ].join('\n'), strict);
    return msgOf(text, [[mapBtn(fresh), ['🗺️ แผนที่ไฟป่า', SITE]]]);
  };
  // จุดตัวอย่างของ --test-st: รอบดาวเทียมจริงใน adata (วันเดียวกัน ครึ่งวันเดียวกัน ≤15 จุด ไม่รวมดงใหญ่) มีทั้ง NOAA-20/NOAA-21 และคู่พื้นที่×สถานีฯ หลากหลายที่สุด (เท่ากัน = รอบใหม่กว่า)
  const stationSample = () => {
    const { block } = require('./lib/area'), j = JSON.parse(block('adata')[1]), iso = d => new Date(d * 864e5).toISOString().slice(0, 10), R = {};
    for (const r of j.r) { const [tb, am] = String(j.tm[r[8]]).split('|');
      const f = { type: 'Feature', geometry: { type: 'Point', coordinates: [r[3] / 1e5, r[2] / 1e5] }, properties: { full_date: `${iso(r[0])} ${String(r[1]).padStart(4, '0').replace(/(..)$/, ':$1')}:00`, satellite_name: j.sat[r[4]], subdistrict_name_th: tb, district_name_th: am || j.am[r[7]], province_name_th: j.pv[r[6]], _ar: j.ar[r[9]], _st: j.st[r[10]] } };
      if (!excluded(f.properties) && f.properties.satellite_name !== 'SNPP') { const k = iso(r[0]) + (r[1] < 1200 ? 'a' : 'p'); (R[k] = R[k] || []).push(f) } }
    const score = L => L.length > 15 ? 0 : (new Set(L.map(f => f.properties.satellite_name)).size > 1 ? 100 : 0) + new Set(L.map(f => f.properties._ar + '|' + f.properties._st)).size;
    return Object.entries(R).sort((a, b) => score(b[1]) - score(a[1]) || (a[0] < b[0] ? 1 : -1))[0][1];
  };
  const stationNote = L => `ตัวอย่าง — จุดจริงย้อนหลัง ${dateTh(thMs(L[0].properties.full_date))} ไม่ใช่เหตุวันนี้`;
  // ดาวเทียมรอบถัดไปที่แถบสแกนผ่านกลุ่มป่า (ทุกรอบรวมขอบแถบ) 24 ชม. ข้างหน้า — บรรทัดในสรุปประจำวัน (ผู้ใช้ขอ 13 พ.ย. 69)
  const orb = () => { try { return require('./lib/orbit').next(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'tle.json'), 'utf8')), now, 24) } catch (e) { return null } };
  // FWI / อัตราระบายอากาศ / PM2.5 ในสรุปประจำวัน (ผู้ใช้ขอ 18 พ.ย. 69 — เดิม 14 พ.ย. 69 แสดงพยากรณ์หลายวัน):
  //   เฉพาะค่าของวันนี้ ไม่มีพยากรณ์ล่วงหน้า · บรรทัดท้ายบอกต้นทาง+วันเวลาของค่า (src จาก lib) + ลิงก์เปิดหน้าเว็บที่เปิดชั้นนั้นไว้ (?l=… ลิงก์มุมมอง vwParse ใน index.html)
  //   ลำดับ FWI → อัตราระบายอากาศ → PM2.5 (ตามที่ผู้ใช้กำหนด)
  const MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const dmy = ms => { const x = new Date(ms + 7 * 36e5); return x.getUTCDate() + ' ' + MON[x.getUTCMonth()] };
  const dayLab = d => d === thDate(now) ? 'วันนี้' : dmy(Date.parse(d) - 7 * 36e5);
  const srcLine = (s, l) => `   <i>ต้นทาง: ${s && s.n ? esc(s.n) + (s.t ? ` ${s.k} ${dmy(s.t)} ${hm(s.t)} น.` : '') : '-'}</i> · <a href="${SITE}?l=${l}">ดูบนแผนที่</a>`;
  // อัตราการระบายอากาศของกลุ่มป่า (NOAA GFS) วันนี้ = วัน UTC 07:00–07:00 น. แบบกรมอุตุฯ
  const vrLines = () => { let V; try { V = require('./lib/vrsum') } catch (e) { return [] } const R = V.vrSummary(now, 1); if (!R) return [];
    const nf = v => v.toLocaleString('en-US'), f = R.days[0];
    // วงสีตามเกณฑ์กรมอุตุฯ แบบสีบนเว็บ/การ์ด LINE (ไม่ดี แดง · อ่อน เหลือง · ดี เขียว · ดีมาก ฟ้า · ดีที่สุด น้ำเงินเข้ม→ม่วง) — ผู้ใช้ขอ 18 พ.ย. 69
    const ic = v => ({ 'ไม่ดี': '🔴', 'อ่อน': '🟡', 'ดี': '🟢', 'ดีมาก': '🔵', 'ดีที่สุด': '🟣' })[V.vrLevel(v)] || '';
    return ['', `🌫 <b>อัตราระบายอากาศ กลุ่มป่า ${f.d === thDate(now) ? 'วันนี้' : dmy(f.st)}</b> (ตร.ม./วินาที)`,
      `   เฉลี่ยทั้งวัน ${ic(f.mean)} <b>${nf(f.mean)}</b> ${V.vrLevel(f.mean)} · สูงสุด ${ic(f.max)} <b>${nf(f.max)}</b> ${V.vrLevel(f.max)}`,
      `   ${f.a ? `ระบายได้ (≥2,000) ${hm(f.a)}–${hm(f.z)} น.` : 'อากาศปิดทั้งวัน ไม่ควรเผา'}`, srcLine(R.src, 'vr')] };
  // F2 พื้นที่เสี่ยงไฟป่าล่วงหน้า (ดัชนีของระบบนี้ ไม่ใช่ค่าทางการ) — 1 บรรทัดจาก _site/risk.json (scripts/lib/risksum.js) · ไม่มีไฟล์ = ไม่มีบรรทัด
  const rkLines = () => { try { const L = require('./lib/risksum').riskLine(JSON.parse(fs.readFileSync(path.join(OUT, 'risk.json'), 'utf8')), now); return L ? ['', `${L.n5 ? '🟥' : L.n4 ? '🟧' : '🟩'} ${esc(L.text)} · <a href="${SITE}?l=rk">ดูบนแผนที่</a>`] : [] } catch (e) { return [] } };
  // ดัชนีอันตรายไฟป่า FWI + ดัชนีการติดไฟ FFMC ของกลุ่มป่า วันนี้ (TFDRS กรมป่าไม้ / LFA)
  const fwLines = () => { let F; try { F = require('./lib/fwisum') } catch (e) { return [] } const R = F.fwiSummary(now, 1); if (!R) return [];
    /* FDRS กรมอุทยานฯ (แทน TFDRS 2 ธ.ค. 69): ชั้น 4 ระดับ ไม่มีตัวเลข — สีตามแผนที่ของกรมฯ */
    const x = R.days[0], ic = ['🔵', '🟢', '🟡', '🔴'], p = v => Math.round(v * 100) + '%';
    return ['', `🔥 <b>ระดับอันตรายไฟป่า กลุ่มป่า ${dayLab(x.d)}</b> (สัดส่วนพื้นที่)`,
      `   FWI ${ic[x.c]} <b>${F.FWN[x.c]}</b> ${p(x.sh[x.c])}${x.ffmc ? ` · FFMC ${ic[x.ffmc.c]} <b>${F.FFN[x.ffmc.c]}</b> ${p(x.ffmc.sh[x.ffmc.c])}` : ''}`,
      `   ${x.hi > 0 ? `FWI สูง/รุนแรง ${x.hi}% ของพื้นที่` : 'ไม่มีพื้นที่ระดับสูง'}${x.top && x.top.hi > 0 ? ` · มากสุด ${esc(x.top.n)} ${x.top.hi}%` : ''}`,
      srcLine(R.src, 'fwi')] };
  // PM2.5 วันนี้ = สถานีวัดจริงรอบป่า เฉลี่ย 24 ชม. ล่าสุด · ไม่มี = แบบจำลอง CAMS (ผู้ใช้สั่ง 30 ธ.ค. 69)
  const pmLines = () => { let C; try { C = require('./lib/camssum') } catch (e) { return [] } const R = require('./lib/daysum').pmToday(now, OUT); if (!R) return [];
    const ic = ['🔵', '🟢', '🟡', '🟠', '🔴'], f = v => v == null ? '–' : v < 10 ? v.toFixed(1) : String(Math.round(v)), s = R.near;
    if (s) return ['', '😷 <b>PM2.5 รอบกลุ่มป่า ล่าสุด</b> (เฉลี่ย 24 ชม. µg/m³)',
      `   ${ic[R.c]} <b>${f(s.m)}</b> ${C.PMN[R.c]} · สูงสุด ${ic[R.pc]} ${f(s.x)} ${esc(s.p)}`,
      `   ${s.pv.map(p => `${esc(p[0])} ${f(p[1])}`).join(' · ')} · วัดจริง ${s.n} สถานี ไม่มีสถานีในป่า`, srcLine(R.src, 'pm')];
    const x = R.days[0];
    return ['', `😷 <b>PM2.5 กลุ่มป่า ${dayLab(x.d)}</b> (เฉลี่ย 24 ชม. µg/m³)`,
      `   ${ic[x.c]} <b>${f(x.mean)}</b> ${C.PMN[x.c]} · สูงสุด ${f(x.pk)} (${hm(x.pkT)} น. ${esc(x.pkN)})`,
      `   ${x.parks.filter(p => p[1] != null).map(p => `${esc(p[0])} ${f(p[1])}`).join(' · ')} · ค่าแบบจำลอง ไม่ใช่ค่าตรวจวัด`, srcLine(R.src, 'pm')] };
  const dailyMsg = (strict = false) => {
    const text = fit(per => [
      `📋 <b>สรุปประจำวัน ${dateTh(now)}</b>`,
      'สถานการณ์ไฟป่า กลุ่มป่าดงพญาเย็น-เขาใหญ่ · สบอ.1 (ปราจีนบุรี)', '',
      `🕐 จุดใน 24 ชม.: <b>${h24.length}</b> จุด`,
      ...(sum && sum.ind ? [`🛰 ดาวเทียมตัวชี้วัด: ${esc(sum.ind)}`] : []),
      ...(() => { const O = orb(); return O ? [`🛰 ดาวเทียมรอบถัดไป: ${O.length ? O.slice(0, 4).map(p => esc(require('./lib/orbit').label(p, now))).join(' · ') + ' น.' : 'ไม่มีรอบที่ผ่านกลางแถบสแกนใน 24 ชม.'}`] : [] })(),
      ...fwLines(),
      ...vrLines(),
      ...pmLines(),
      ...rkLines(),
      ...(sum ? ['', ...areaTable(new Set(h24.map(f => AREAS.some(a => a.k === f.properties._ar) ? f.properties._ar : OUTA)), '24 ชม.')] : []),
      ...(all.fy ? [`📍 พบมากสุด: ${tops(all)}`] : []),
      ...(h24.length ? ['', '<b>จุดใน 24 ชม.</b>', `<blockquote expandable>${list(byNew(h24), per * 2, true).join('\n')}</blockquote>`] : []),
      '<i>ไม่รวม ขสป.ดงใหญ่ · ปีก่อนไม่รวมจุดจัดการเชื้อเพลิง/ไม่พบไฟ</i>',
      // พื้นที่เฝ้าระวังเป็นพิเศษ (นอกแนวเขตกลุ่มป่า) — ต่อท้ายสรุปประจำวัน
      ...WA.flatMap(a => ['', ...wLines(a), ...(() => { const P = byNew(wpts.filter(f => f.properties._w === a.id && now - thMs(f.properties.full_date) < 24 * 36e5)); return P.length ? [`<blockquote expandable>${list(P, per).join('\n')}</blockquote>`] : [] })()]),
      ...(WA.length ? ['<i>พื้นที่เฝ้าระวังพิเศษนับทุกดาวเทียม</i>'] : []),
    ].join('\n'), strict);
    return msgOf(text, [[['🗺️ เปิดแผนที่ไฟป่า', SITE]]]);
  };
  const burnMsg = (bs, test = false) => {
    const P = bs.rai ? Math.round(bs.hs / bs.rai * 100) : 0, ob = burnOb(bs);
    const rows = [...AREAS.map(a => [a.s, (bs.areas || {})[a.k]]), ['นอกเขตอนุรักษ์', bs.ar && bs.ar[OUTA] ? { rai: bs.ar[OUTA] } : null]].filter(r => r[1] && r[1].rai > 0).sort((a, b) => b[1].rai - a[1].rai);
    const text = [
      `${test ? '🧪 <b>ทดสอบ</b> · ' : ''}🔥 <b>พื้นที่เผาไหม้ รอบ ${esc(burnLab(bs))}</b>`,
      'ระบบตามรอยเผา (สสน.) · กลุ่มป่าดงพญาเย็น-เขาใหญ่', '',
      `รอบนี้ <b>${nf(bs.rai)}</b> ไร่${bs.rai >= 63 ? ` (${(bs.rai / 625).toFixed(1)} ตร.กม.)` : ''}`,
      `มีจุดความร้อนใกล้ (≤${bs.radius_m / 1000} กม.) ${P}% · ไม่พบจุดความร้อน ${nf(bs.rai - bs.hs)} ไร่`,
      `สะสมปีงบ ${bs.fy}: ${nf(bs.fy_rai)} ไร่`,
      ...(bs.pv && bs.rai ? [`📍 ไหม้มากสุด: ${tops(bs, ' ไร่')}`] : []),
      // รายพื้นที่บรรทัดเดียว (ผู้ใช้ขอ 5 พ.ย. 69 — เดิมแถวละ 2 บรรทัดบนมือถือ และ "มีจุดความร้อนใกล้" ซ้ำทุกแถว)
      '', '<b>รายพื้นที่</b> (จุด % = มีจุดความร้อนใกล้)',
      ...(rows.length ? rows.map(([n, v]) => `• ${esc(n)} <b>${rai(v.rai)}</b> ไร่${v.hs != null ? ` · จุด ${v.rai ? Math.round(v.hs / v.rai * 100) : 0}%` : ''}${v.tm && top1(v.tm) ? ` · ต.${esc(top1(v.tm)[0].split('|')[0])}` : ''}`) : ['ไม่พบรอยเผาไหม้ในพื้นที่อนุรักษ์รอบนี้' + (ob && ob.low.length ? ' (บางพื้นที่ภาพไม่พอ)' : '')]),
      ...(ob ? ['', '<b>ดาวเทียมมองเห็นพื้นที่รอบนี้</b>', esc(ob.t), `${ob.low.length ? '⚠ ' : ''}<i>${esc(OB_NOTE)}</i>`]
        : bs.miss ? ['', '⚠ รอบนี้ต้นทางไม่มีภาพบางส่วนของพื้นที่ (เมฆมาก) ตัวเลขจริงอาจมากกว่านี้'] : []),
      '', `⚠ <i>${BURN_WARN}</i>`,
      '<i>ภาพดาวเทียม 20 ม. ออกหลังสิ้นรอบ ~9 วัน · ไม่รวม ขสป.ดงใหญ่</i>',
    ].join('\n');
    // ปุ่มเปิดหน้าเว็บที่ชั้นพื้นที่เผาไหม้รอบนี้ + ซูมรอยเผา (?burn= ใน deepLink ของ index.html)
    return msgOf(text, [[['🔥 ดูพื้นที่เผาไหม้บนแผนที่', `${SITE}?burn=${bs.p}`]]], { disable_notification: true });
  };

  // พื้นที่เฝ้าระวังเป็นพิเศษ: fresh = จุดใหม่ (แจ้งเตือน) · null = สรุป (จุด 24 ชม.) · ยอดสะสมนับทุกดาวเทียม (ตามแบบไฟล์ข้อมูลย้อนหลังของพื้นที่)
  const wLines = a => [`🎯 <b>${esc(a.n)}</b> (${esc(a.s)})`, `📊 ปีงบ ${wjs.sum.fy % 100} สะสม <b>${a.fy}</b> | ทั้งปีงบ ${(wjs.sum.fy - 1) % 100}: ${a.pfull}  ${dPct(a.fy, a.pfull)}`, `🕐 จุดใน 24 ชม.: ${a.h24} จุด`,
    ...(top1(a.tm) ? [`📍 พบมากสุด: ต.${esc(top1(a.tm)[0].split('|')[0])} ${top1(a.tm)[1]} จุด`] : [])];
  const watchMsg = (fresh, test = false, strict = false) => {
    const A = WA.filter(a => !fresh || fresh.some(f => f.properties._w === a.id)), L = fresh || wpts.filter(f => now - thMs(f.properties.full_date) < 24 * 36e5);
    if (!A.length) return null;
    const text = fit(per => [
      `${test ? '🧪 <b>ทดสอบ</b> · ' : ''}🎯 <b>พื้นที่เฝ้าระวังพิเศษ${fresh ? ` · พบจุดความร้อนใหม่ ${fresh.length} จุด` : ''}</b>`,
      `${dateTh(now)} ${hm(now)} น.`,
      ...A.flatMap(a => { const P = byNew(L.filter(f => f.properties._w === a.id)); return ['', ...wLines(a), ...(P.length ? ['', fresh ? '<b>จุดใหม่</b>' : '<b>จุดใน 24 ชม.</b>', ...list(P, per)] : [])] }),
      '', '<i>นับทุกดาวเทียม (SNPP/NOAA-20/NOAA-21) · อยู่นอกแนวเขตกลุ่มป่า จึงไม่รวมในยอดของกลุ่มป่า</i>',
    ].join('\n'), strict);
    const r4 = v => v.toFixed(4), id = A[0].id, P = L.filter(f => f.properties._w === id).slice(0, 40);
    return msgOf(text, [[[P.length ? `📍 ดู ${P.length} จุด` : '🎯 ดูพื้นที่', `${SITE}?wa=${id}${P.length ? '&pts=' + P.map(f => r4(f.geometry.coordinates[1]) + ',' + r4(f.geometry.coordinates[0])).join(';') : ''}`], ['🗺️ แผนที่ไฟป่า', SITE]]]);
  };

  // F6 รายชื่อที่สมัครได้: AREAS + ดงใหญ่ · สถานีฯ จากแนวเขตรับผิดชอบ (GEO.resp ใน index.html)
  const TS = require('./lib/tgsubs');
  const catOf = () => { let st = []; try { st = require('./lib/area').GEO.resp.features.map(f => String(f.properties.station || '').replace(/\s*\(พื้นที่รอง\)/, '').trim()) } catch (e) { console.log('อ่านรายชื่อสถานีฯ ไม่ได้:', e.message) } return TS.catalog(AREAS, st) };

  // --- โหมดทดสอบ ---
  const A0 = process.argv;
  if (A0.includes('--preview')) {
    const ex = pts.slice(-3).length ? pts.slice(-3) : live.features.slice(0, 3);
    if (A0.includes('--subs')) console.log(`===== F6 คำตอบ /ช่วย =====\n${TS.helpText(catOf())}\n`);
    for (const [n, m] of [['แจ้งเตือน', ex.length ? alertMsg(ex) : null], ['ข้อความส่วนตัว (ผู้สมัคร F6 ตัวอย่าง)', ex.length ? alertMsg(ex, false, false, ['อช.ทับลาน', 'สถานีฯ วังน้ำเขียว']) : null], ['สรุปประจำวัน', dailyMsg()], ['พื้นที่เผาไหม้', bsum ? burnMsg(bsum) : null], ['พื้นที่เฝ้าระวังพิเศษ', watchMsg(null)], ['พื้นที่เฝ้าระวังพิเศษ (แจ้งเตือน)', wpts.length ? watchMsg(wpts.slice(0, 3)) : null]]) if (m) console.log(`===== ${n} (${m.text.length} ตัวอักษร) =====\n${m.text}\n[ปุ่ม] ${m.reply_markup.inline_keyboard.flat().map(b => b.text + ' → ' + b.url).join('  |  ')}\n`);
    return;
  }
  if (A0.includes('--preview-st')) { const ex = stationSample(), m = alertMsg(ex, true, false, null, stationNote(ex)); console.log(m.text, '\n', vis(m.text).length, ents(m.text), JSON.stringify(m.reply_markup)); return }
  if (A0.includes('--chats')) {
    if (!TOKEN) { console.log('ต้องตั้ง TG_TOKEN'); process.exitCode = 1; return }
    // getUpdates ไม่ส่ง offset = ไม่ยืนยัน/ไม่ลบ update ใด (รอบ site ยังอ่านคำสั่งได้ครบ) · แต่รอบ site ยืนยันทุก ~5 นาที จึงรวมห้องที่รอบ site เคยเห็น (tg_subs.json ช่อง seen 3 วัน)
    // แชตส่วนตัว: ไม่พิมพ์ชื่อ (log ของ repo สาธารณะ และมีเจ้าหน้าที่หลายคนคุยกับบอทเพื่อสมัคร F6) — ผู้ดูแลพิมพ์ /รหัส ในแชตส่วนตัวกับบอทเพื่อดูรหัสของตัวเอง
    const me = await tg('getMe'), U = await tg('getUpdates', { allowed_updates: UPD }), C = {};
    for (const u of U) { const c = (u.message || u.channel_post || u.my_chat_member || {}).chat; if (c) C[c.id] = c }
    const S = await loadSubs(now);
    for (const [id, [type]] of Object.entries((S.db && S.db.seen) || {})) if (!C[id] && type !== 'private') { try { C[id] = await tg('getChat', { chat_id: id }) } catch (e) { C[id] = { id, type, title: '(อ่านชื่อไม่ได้: ' + e.message.slice(0, 60) + ')' } } }
    const priv = Object.values(C).filter(c => c.type === 'private'), grp = Object.values(C).filter(c => c.type !== 'private');
    console.log(`บอท @${me.username} · พบ ${grp.length} กลุ่ม/ช่อง (ข้อความ 24 ชม. ที่ยังไม่ถูกอ่าน + ที่รอบ site เห็นใน 3 วัน)`);
    for (const c of grp) console.log(`  TG_CHAT_ID = ${c.id}   (${c.type}) ${c.title || c.username || ''}`);
    if (priv.length) console.log(`  แชตส่วนตัว ${priv.length} ห้อง (ไม่แสดงชื่อ) — ผู้ดูแล: พิมพ์ /รหัส ในแชตส่วนตัวกับ @${me.username} บอทจะตอบรหัสสำหรับ TG_ADMIN_ID ภายใน ~5 นาที`);
    if (!grp.length) console.log('ไม่พบกลุ่ม — เชิญบอทเข้ากลุ่ม (หรือตั้งเป็นผู้ดูแล channel) แล้วพิมพ์ /start@' + me.username + ' ในกลุ่ม จากนั้นรันใหม่ (หรือพิมพ์ /id@' + me.username + ' ในกลุ่ม บอทจะตอบรหัสกลุ่มภายใน ~5 นาที)');
    return;
  }
  const testMode = ['--test-push', '--test-st', '--daily', '--burn', '--watch'].find(a => A0.includes(a));
  if (testMode) {
    if (!TOKEN || !CHATS.length) { console.log('ต้องตั้ง TG_TOKEN และ TG_CHAT_ID'); process.exitCode = 1; return }
    let m;
    if (testMode === '--daily') m = dailyMsg;
    else if (testMode === '--test-st') { const ex = stationSample(); m = s => alertMsg(ex, true, s, null, stationNote(ex)) }
    else if (testMode === '--watch') { if (!watchMsg(null)) { console.log('ไม่มี _site/watch.json — รัน node scripts/build_site.js ก่อน'); process.exitCode = 1; return } m = s => watchMsg(null, true, s) }
    else if (testMode === '--burn') { if (!bsum) { console.log('ไม่มี _site/burn_summary.json — รัน node scripts/build_site.js ก่อน'); process.exitCode = 1; return } m = () => burnMsg(bsum, true) }
    else {   // จุดจริงล่าสุด 5 จุดจาก adata (แบบเดียวกับ line_notify.js --test-push)
      const { block } = require('./lib/area'), j = JSON.parse(block('adata')[1]), iso = d => new Date(d * 864e5).toISOString().slice(0, 10);
      const ex = j.r.map(r => { const [tb, am] = String(j.tm[r[8]]).split('|'); return { type: 'Feature', geometry: { type: 'Point', coordinates: [r[3] / 1e5, r[2] / 1e5] },
        properties: { full_date: `${iso(r[0])} ${String(r[1]).padStart(4, '0').replace(/(..)$/, ':$1')}:00`, satellite_name: j.sat[r[4]], subdistrict_name_th: tb, district_name_th: am || j.am[r[7]], province_name_th: j.pv[r[6]], _ar: j.ar[r[9]], _st: j.st[r[10]] } } })
        ;
      /* + จุดดงใหญ่ล่าสุด 1 จุด ให้เห็นกลุ่ม "แจ้งให้ทราบ ไม่นับสถิติ" (4 ธ.ค. 69) */
      const ex5 = ex.filter(f => !excluded(f.properties) && f.properties._ar !== OUTA).slice(-5), dy1 = ex.filter(f => excluded(f.properties)).slice(-1);
      m = s => alertMsg([...ex5, ...dy1], true, s);
    }
    const r = await sendB(m);
    console.log(`ส่ง${{ '--daily': 'สรุปประจำวัน', '--burn': 'พื้นที่เผาไหม้', '--test-push': 'แจ้งเตือนทดสอบ', '--test-st': 'ตัวอย่างแจ้งเตือนรายสถานีฯ', '--watch': 'พื้นที่เฝ้าระวังพิเศษ' }[testMode]}แล้ว ${r.ok}/${CHATS.length} ห้อง${r.err ? ' · ไม่สำเร็จ: ' + r.err : ''}${Object.keys(MIG).length ? ' · ⚠ กลุ่มถูกอัปเกรด แก้ TG_CHAT_ID เป็น ' + JSON.stringify(MIG) : ''}`);
    return;
  }

  // --- รอบปกติ ---
  let st = await require('./lib/state').loadState('tg_notify.json', SITE, now);
  const seed = !st || !st.sent, on = !!(TOKEN && CHATS.length);
  st = seed ? { sent: {}, log: [] } : st;
  for (const k in st.migrate || {}) if (CHATS.includes(k)) MIG[k] = st.migrate[k];
  const mig0 = Object.keys(MIG).length;
  const log =rec => { st.log = [{ t: new Date(now).toISOString(), ...rec }, ...(st.log || [])].slice(0, 50); console.log('Telegram:', JSON.stringify(rec)) };
  const off = `ยังไม่ตั้ง ${!TOKEN ? 'TG_TOKEN ' : ''}${!CHATS.length ? 'TG_CHAT_ID' : ''}`.trim();

  const all48 = live.features.filter(f => f.geometry && f.properties && f.properties.full_date);
  // freshAll = จุดใหม่ทุกพื้นที่ (รวมดงใหญ่) · fresh = ส่งเข้ากลุ่ม — ตั้งแต่ 4 ธ.ค. 69 รวมดงใหญ่ด้วย (กลุ่มแยกท้ายข้อความ ไม่นับสถิติ)
  const freshAll = all48.filter(f => NR.isNew(st, f, idOf) && now - thMs(f.properties.full_date) < MAX_AGE_H * 36e5)
    .sort((a, b) => thMs(a.properties.full_date) - thMs(b.properties.full_date));
  const fresh = freshAll;
  all48.forEach(f => NR.remember(st, f, idOf, now));
  const wfresh = wpts.filter(f => NR.isNew(st, f, idOf) && now - thMs(f.properties.full_date) < MAX_AGE_H * 36e5).sort((a, b) => thMs(a.properties.full_date) - thMs(b.properties.full_date));
  wpts.forEach(f => NR.remember(st, f, idOf, now));
  if (seed) log({ why: 'เริ่มเก็บสถานะ (ไม่ส่ง)', n: all48.length });
  // คิวส่งซ้ำ (8 ธ.ค. 69): ส่งเข้ากลุ่มไม่สำเร็จ = จำรหัสจุดไว้ใน st.retry/st.wretry {id: เวลาที่ล้มครั้งแรก} → รอบถัดไปรวมเข้าข้อความกลุ่มอีกครั้ง
  //  (จุดยังถูกจำใน st.sent ตามเดิม → DM ของ F6 ไม่ส่งซ้ำ) · ส่งได้ = ลบจากคิว · เกิน RETRY_H หรือจุดเก่าเกิน MAX_AGE_H = เลิกลอง
  const rqOf = (k, list) => { const q = st[k] || {}; return list.filter(f => q[idOf(f)] && now - q[idOf(f)] < RETRY_H * 36e5 && now - thMs(f.properties.full_date) < MAX_AGE_H * 36e5) };
  const rqDone = (k, list, ok) => { const q = st[k] || {}; for (const f of list) { if (ok) delete q[idOf(f)]; else q[idOf(f)] = q[idOf(f)] || now } for (const i in q) if (now - q[i] >= RETRY_H * 36e5) delete q[i]; if (Object.keys(q).length) st[k] = q; else delete st[k] };
  const bySc = (a, b) => thMs(a.properties.full_date) - thMs(b.properties.full_date);
  const gSend = async (k, list, mk, tag) => {
    const rq = rqOf(k, list.src), pts = [...list.pts, ...rq.filter(f => !list.pts.includes(f))].sort(bySc);
    if (!pts.length) return false;
    if (!on) { log({ ...tag, why: off, n: pts.length }); return true }
    try { log({ ...tag, ok: 1, n: pts.length, ...(rq.length ? { retry: rq.length } : {}), ...await sendB(s => mk(pts, TEST, s)) }); rqDone(k, pts, true) }
    catch (e) { log({ ...tag, why: 'ส่งไม่สำเร็จ (ลองใหม่รอบถัดไป): ' + e.message.slice(0, 300), n: pts.length }); rqDone(k, pts, false) }
    return true;
  };
  if (!seed && !(await gSend('retry', { pts: fresh, src: all48 }, alertMsg, {}))) console.log('Telegram: ไม่มีจุดใหม่');
  // พื้นที่เฝ้าระวังเป็นพิเศษ — ข้อความแยก
  if (!seed) await gSend('wretry', { pts: wfresh, src: wpts }, watchMsg, { watch: 1 });

  // F6 สมัครรับแจ้งเตือนรายพื้นที่ทางแชตส่วนตัว (scripts/lib/tgsubs.js) — ต้องมีแค่ TG_TOKEN (ไม่ต้องมีกลุ่ม) · TG_SUBS=off = ปิด
  //  1) getUpdates ต่อจาก offset เดิม → ทำตามคำสั่ง ตอบยืนยันทุกคำสั่ง  2) จุดใหม่รอบนี้ (freshAll — near.js กันซ้ำแล้ว) → DM เฉพาะพื้นที่ที่สมัคร
  //  3) 403 (บล็อกบอท/ลบบัญชี) = ลบการสมัคร  4) บันทึก tg_subs.json ใน STATE_DIR (site.yml push ไป branch state ไม่ขึ้น Pages)
  //  getUpdates ล้ม → db.gu.ok = 0 (+since) → tg_notify.json ช่อง subs.gu → health.js แจ้ง `tgs` เมื่อต่อเนื่อง 1 ชม. · DM ยังส่งตามการสมัครเดิม
  if (!SUBS || !TOKEN) st.subs = { off: 1, why: !SUBS ? 'TG_SUBS=off' : 'ยังไม่ตั้ง TG_TOKEN' };
  else try {
    const S = await loadSubs(now);
    if (S.err) { log({ subs: 1, why: 'อ่านการสมัครไม่ได้ — ข้ามรอบนี้ (ไม่เขียนทับ): ' + S.err }); st.subs = { ...(st.subs || {}), err: S.err, at: new Date(now).toISOString() } }
    else {
      const db = S.db || { offset: 0, subs: {}, seen: {} }, cat = catOf(), lim = TS.limiter(25), R = { cmd: 0, grp: 0, kicked: 0, rep: 0, dm: 0, blocked: 0, fail: 0 }, errs = [];
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const dm = async (chat, m) => { await lim();
        try { return await tg('sendMessage', { chat_id: chat, ...m }) }
        catch (e) { if (e.p && e.p.retry_after && e.p.retry_after <= 30) { await sleep(e.p.retry_after * 1e3); return tg('sendMessage', { chat_id: chat, ...m }) } throw e } };
      // 403 ในแชตส่วนตัว = ผู้ใช้บล็อกบอท/ลบบัญชี → ลบการสมัคร
      const fail = (chat, e) => { if (e.code === 403) { if (db.subs[chat]) { delete db.subs[chat]; R.blocked++ } } else { R.fail++; errs.push(e.message.slice(0, 120)) } };
      // 1) คำสั่งใหม่ (หน้าละ 100 สูงสุด 5 หน้า/รอบ) — ส่ง offset = ยืนยันว่าอ่าน update ก่อนหน้าแล้ว
      const replies = [];
      try {
        for (let i = 0; i < 5; i++) {
          const U = await tg('getUpdates', { ...(db.offset ? { offset: db.offset } : {}), limit: 100, timeout: 0, allowed_updates: UPD });
          const P = TS.processUpdates(db, U, cat, now); replies.push(...P.replies); for (const k in P.stats) R[k] += P.stats[k];
          if (U.length < 100) break;
        }
        db.gu = { ok: 1, at: new Date(now).toISOString() };
      } catch (e) {
        const why = e.message.slice(0, 200) + (e.code === 409 ? ' — มี webhook ตั้งอยู่หรือมีโปรแกรมอื่นเรียก getUpdates ค้าง (ต้อง deleteWebhook: ห้ามตั้ง webhook ให้บอทนี้)' : '');
        db.gu = { ok: 0, since: db.gu && db.gu.ok === 0 && db.gu.since ? db.gu.since : new Date(now).toISOString(), at: new Date(now).toISOString(), why };
        console.log('Telegram getUpdates ไม่สำเร็จ:', why);
      }
      for (const r of replies) try { await dm(r.chat_id, { text: r.text, link_preview_options: { is_disabled: true }, ...(r.reply_to_message_id ? { reply_parameters: { message_id: r.reply_to_message_id, allow_sending_without_reply: true } } : {}) }); R.rep++ } catch (e) { fail(r.chat_id, e) }
      // 2) จุดใหม่ → ข้อความส่วนตัว (รอบแรก seed = ไม่ส่ง เหมือนกลุ่ม)
      if (!seed && freshAll.length) for (const T of TS.targets(db, freshAll, cat)) {
        try { await dm(T.chat, alertMsg(T.pts, false, false, T.names)); R.dm++ }
        catch (e) { if (!/too long|entit/i.test(e.message)) { fail(T.chat, e); continue } try { await dm(T.chat, alertMsg(T.pts, false, true, T.names)); R.dm++ } catch (e2) { fail(T.chat, e2) } }
      }
      TS.pruneSeen(db, now); db.updated = new Date(now).toISOString();
      fs.mkdirSync(path.dirname(SUBF), { recursive: true }); fs.writeFileSync(SUBF, JSON.stringify(db));
      st.subs = { ...TS.pub(db, cat), gu: db.gu, at: db.updated };
      const act = Object.fromEntries(Object.entries(R).filter(([, v]) => v));
      if (Object.keys(act).length || db.gu.ok === 0) log({ subs: 1, ...act, ...(errs.length ? { why: errs.slice(0, 3).join(' | ') } : {}), ...(db.gu.ok === 0 ? { gu: 0 } : {}) });
      else console.log(`Telegram ผู้สมัครรายพื้นที่: ${st.subs.n} คน ไม่มีคำสั่ง/จุดใหม่`);
    }
  } catch (e) { log({ subs: 1, why: 'ผิดพลาด: ' + e.message.slice(0, 200) }) }

  // สรุปประจำวัน (ส่งไม่สำเร็จ = ลองรอบถัดไปภายในช่วงเวลา)
  const tmin = (() => { const d = new Date(now + 7 * 36e5); return d.getUTCHours() * 60 + d.getUTCMinutes() })();
  const d0 = DAILY && DAILY.split(':').reduce((h, m) => +h * 60 + +m);
  if (DAILY && !seed && on && st.daily !== today && tmin >= d0 && tmin < d0 + DAILY_WIN_H * 60)
    try { log({ daily: 1, ok: 1, ...await sendB(dailyMsg) }); st.daily = today } catch (e) { log({ daily: 1, why: 'ส่งไม่สำเร็จ: ' + e.message.slice(0, 300) }) }

  // พื้นที่เผาไหม้รอบใหม่
  // รอบที่ผู้ใช้สั่งไม่ส่งเข้ากลุ่ม (25 พ.ย. 69 — รอบ 12–18 พ.ย. เคยส่งไม่ได้เพราะ <1 ไร่ ผู้ใช้ให้ข้าม เริ่มส่งรอบถัดไป) = จำว่าแจ้งแล้วโดยไม่ส่ง
  const BURN_SKIP = ['20261112_20261118'];
  if (BURN && bsum && bsum.p) {
    const nw = !st.burn || bsum.p > st.burn, old = now - (Date.UTC(+bsum.d1.slice(0, 4), +bsum.d1.slice(4, 6) - 1, +bsum.d1.slice(6, 8)) + 864e5) > 30 * 864e5;
    if (seed || !st.burn) st.burn = bsum.p;
    else if (!nw) { }
    else if (BURN_SKIP.includes(bsum.p)) { st.burn = bsum.p; log({ burn: bsum.p, why: 'ผู้ใช้สั่งข้ามรอบนี้ (ไม่ส่ง)' }) }
    else if (bsum.rai < 1 || old) { st.burn = bsum.p; log({ burn: bsum.p, why: bsum.rai < 1 ? 'รอบใหม่ไม่มีรอยเผาไหม้ (ไม่ส่ง)' : 'รอบเก่ากว่า 30 วัน (ไม่ส่ง)' }) }
    else if (!on) { st.burn = bsum.p; log({ burn: bsum.p, why: off }) }
    else try { log({ burn: bsum.p, ok: 1, rai: bsum.rai, ...await send(burnMsg(bsum)) }); st.burn = bsum.p } catch (e) { log({ burn: bsum.p, why: 'ส่งไม่สำเร็จ: ' + e.message.slice(0, 300) }) }
  }

  // ตรวจการตั้งค่าทุกชั่วโมง และทันทีเมื่อส่งไม่สำเร็จ/กลุ่มเพิ่งถูกอัปเกรด (ไม่ส่งข้อความ): token ใช้ได้ไหม บอทยังอยู่ในห้องไหม
  //  → ช่อง tg (scripts/health.js อ่าน ok:0 และ migrate ไปแจ้งผู้ดูแล)
  // F1 (16 พ.ย. 69) ผลตรวจสอบจากหน้างาน — _site/reports.json (build_site.js ดึงจาก Worker fire-layers) · รายงานที่ยังไม่เคยแจ้ง (st.vf = {id: เวลาสร้าง}) อายุ ≤ 48 ชม.
  //  รอบแรกที่เห็นไฟล์ (ไม่มี st.vf) = จำทั้งหมดโดยไม่ส่ง · ส่งไม่สำเร็จ = ลองรอบถัดไป (ยังไม่จำ) · TG_REP=off = ปิด · ข้อความจาก scripts/lib/vfmsg.js (ชุดเดียวกับ LINE)
  try {
    const VM = require('./lib/vfmsg'), rjs = JSON.parse(fs.readFileSync(path.join(OUT, 'reports.json'), 'utf8')), first = !st.vf; st.vf = st.vf || {};
    const nw = VM.fresh(rjs.reports, st.vf, now), on2 = false; // ปิดถาวร 20 พ.ย. 69 (ผู้ใช้ขอ) · ยังจำรายงานว่าเห็นแล้ว
    if (first || seed) { for (const r of rjs.reports || []) st.vf[r.id] = r.c; if (nw.length) log({ vf: nw.length, why: 'เริ่มเก็บสถานะรายงาน (ไม่ส่ง)' }) }
    else if (nw.length) {
      if (!on2) { nw.forEach(r => { st.vf[r.id] = r.c }); log({ vf: nw.length, why: on ? 'ปิดแจ้งผลตรวจสอบจากหน้างานแล้ว' : off }) }
      else try { const cs = (b => b ? JSON.parse(b[1]).cs || [] : [])(require('./lib/area').block('fxdata'));
        log({ vf: 1, ok: 1, n: nw.length, ...await sendB(s => msgOf(VM.vfText(nw, { site: SITE, now, html: true, cs, per: s ? 5 : 12 }), [[['🗺️ แผนที่ไฟป่า (แท็บการดับไฟป่า)', SITE + '?v=&l=xt']]])) }); nw.forEach(r => { st.vf[r.id] = r.c }) }
      catch (e) { log({ vf: 1, why: 'ส่งไม่สำเร็จ: ' + e.message.slice(0, 300), n: nw.length }) }
    }
    for (const k in st.vf) if (now - st.vf[k] > 7 * 864e5) delete st.vf[k];
  } catch (e) { if (e.code !== 'ENOENT') console.log('Telegram ผลตรวจสอบ:', e.message) }

  // F3 รายงานประจำเดือน (_site/reports/index.json) — แจ้งลิงก์ 1 ข้อความเมื่อมีเดือนใหม่ · TG_MREP=off = ปิด · ส่งไม่สำเร็จ = ลองรอบถัดไป
  try {
    const MR = require('./lib/mrep'), P = MR.pending(MR.readIndex(OUT), seed ? null : st.mrep, now);
    if (P.seed) { st.mrep = P.latest.id; log({ mrep: P.latest.id, why: 'เริ่มเก็บสถานะรายงานประจำเดือน (ไม่ส่ง)' }) }
    else if (P.r) {
      if (!on || /^(off|0|no)$/i.test(process.env.TG_MREP || '')) { st.mrep = P.r.id; log({ mrep: P.r.id, why: on ? 'TG_MREP=off' : off }) }
      else try { log({ mrep: P.r.id, ok: 1, ...await send(msgOf(MR.text(P.r, { site: SITE, html: true }), [[['📄 เปิดรายงาน', SITE + 'reports/' + (P.r.pdf || P.r.html)]]])) }); st.mrep = P.r.id } catch (e) { log({ mrep: P.r.id, why: 'ส่งไม่สำเร็จ: ' + e.message.slice(0, 300) }) }
    }
  } catch (e) { console.log('Telegram รายงานประจำเดือน:', e.message) }

  if (Object.keys(MIG).length) st.migrate = MIG; else delete st.migrate;
  if (!on) st.tg = { off: 1, why: off, at: new Date(now).toISOString() };
  else if (!st.tg || !st.tg.ok || now - Date.parse(st.tg.at) > 36e5 || sendErr || Object.keys(MIG).length > mig0) {
    try {
      const me = await tg('getMe'), chats = [], bad = [];
      for (const c of CHATS) { const id = MIG[c] || c;
        try { const ch = await tg('getChat', { chat_id: id }); let n = null; try { n = await tg('getChatMemberCount', { chat_id: id }) } catch (e) { } chats.push({ id, type: ch.type, title: ch.title || ch.username || ch.first_name || '', members: n }) }
        catch (e) { chats.push({ id, why: e.message.slice(0, 120) }); bad.push(`${id}: ${e.message.slice(0, 120)}`) } }
      st.tg = { ok: bad.length ? 0 : 1, bot: me.username, chats, ...(bad.length ? { why: bad.join(' | ') } : {}), ...(BADID.length ? { ignored: BADID.length } : {}), at: new Date(now).toISOString() };
    } catch (e) { st.tg = { ok: 0, why: e.message.slice(0, 200), at: new Date(now).toISOString() } }
  }
  for (const k in st.sent) if (now - st.sent[k] > KEEP_H * 36e5) delete st.sent[k];
  for (const k of ['retry', 'wretry']) { const q = st[k]; if (!q) continue; for (const i in q) if (now - q[i] >= RETRY_H * 36e5) delete q[i]; if (!Object.keys(q).length) delete st[k] }
  NR.prune(st, now, KEEP_H);
  st.updated = new Date(now).toISOString();
  if (fs.existsSync(OUT)) fs.writeFileSync(path.join(OUT, 'tg_notify.json'), JSON.stringify(st));
})();
