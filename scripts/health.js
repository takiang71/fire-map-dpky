// แจ้งเตือนเมื่อระบบเสีย → LINE ถึงผู้ดูแลคนเดียว (LINE_ADMIN_ID) ไม่ใช่เข้ากลุ่ม
// ใช้ใน workflow "site" ต่อจาก line_notify.js:  node scripts/health.js
//   ตรวจ: ดึง API จุดความร้อนไม่ได้/ตอบว่างทั้งประเทศ (เกิน 1 ชม.) · ระบบต้นทางไม่อัปเดต (เกิน 18 ชม.) · sync ไม่ทำงาน (adata เก่ากว่า 14 ชม.)
//         ข้อมูลสะสมค้าง (วันล่าสุดที่ดึงครบเก่ากว่า 2 วัน) · LINE ใช้งานไม่ได้ (ช่อง line ใน notify.json)
//         Telegram ใช้งานไม่ได้ / กลุ่มถูกอัปเกรดเป็น supergroup (ช่อง tg, migrate ใน tg_notify.json — scripts/telegram_notify.js)
//         Telegram อ่านคำสั่งสมัครรายพื้นที่ไม่ได้ (ช่อง subs.gu — F6, `tgs`)
//         Push แอป Android (FCM) ส่ง/ตรวจรายชั่วโมงไม่ผ่าน (ช่อง fcm ใน fcm_notify.json — `fcm`)
//   SG คำขอบัญชี (4 ธ.ค. 69): _site/flags.json ช่อง req {n, last} (Worker GET /flags) → มีคำขอใหม่ = แจ้งผู้ดูแลทันที · ยังค้าง = เตือนวันละครั้ง (sgnMsg) · ไม่มีชื่อผู้ขอในข้อความ
//   แจ้งเมื่อเริ่มพบ · ทวนซ้ำทุก 12 ชม. ถ้ายังไม่หาย · แจ้ง "กลับมาปกติ" เมื่อหาย — รวมทุกเรื่องเป็นข้อความเดียวต่อรอบ (push ถึง 1 คน = 1 ข้อความจากโควตา)
//   สถานะเก็บใน _site/health.json (เผยแพร่บน Pages ไม่ commit; รอบถัดไปอ่านจาก URL — แบบเดียวกับ notify.json) ดูสถานะปัจจุบันได้ที่ <เว็บ>/health.json
// ใช้ใน workflow "sync":  node scripts/health.js --site  → ตรวจว่า workflow site ยังทำงาน (notify.json บนเว็บอัปเดตใน 90 นาที)
//   ถ้า cron-job.org/site หยุด การตรวจข้างบนก็หยุดด้วย จึงให้ sync (วันละ 4 รอบ) ตรวจแทน · ไม่มีที่เก็บสถานะ จึงแจ้งทุกรอบ sync จนกว่าจะหาย (≤ 4 ครั้ง/วัน)
// env: LINE_TOKEN, LINE_ADMIN_ID (รหัสผู้ใช้ LINE ของผู้ดูแล — พิมพ์ "รหัสผู้ใช้" คุยกับบอท) · SITE_URL, LINE_API (ทดสอบ) · HEALTH_NOW (มิลลิวินาที จำลองเวลา)
//   ส่งทาง Telegram ด้วย (ไม่บังคับ): TG_TOKEN + TG_ADMIN_ID (รหัสแชตส่วนตัวกับบอท — docs/telegram-bot.md) · TG_API (ทดสอบ)
//   ตั้งไว้ทั้งสองทาง = ส่งทั้งสอง · ส่งได้ทางใดทางหนึ่งถือว่าแจ้งแล้ว (LINE เสียก็ยังรู้ทาง Telegram)
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, '_site');
const SITE = process.env.SITE_URL || 'https://takiang71.github.io/fire-map-dpky/';
const TOKEN = process.env.LINE_TOKEN, ADMIN = (process.env.LINE_ADMIN_ID || '').trim(), API = process.env.LINE_API || 'https://api.line.me';
const TG = (process.env.TG_TOKEN || '').trim(), TADMIN = (process.env.TG_ADMIN_ID || '').trim(), TAPI = process.env.TG_API || 'https://api.telegram.org';
const ACTIONS = 'https://github.com/takiang71/fire-map-dpky/actions';
const H = 36e5, REMIND = 12 * H;
// เรื่องที่ตรวจ: ชื่อ + ต้องเป็นต่อเนื่องนานเท่าไรจึงแจ้ง (กันขัดข้องชั่วคราว)
const CHECKS = { api: ['ดึงจุดความร้อนจาก API ไม่ได้', H], src: ['ระบบต้นทางไม่อัปเดต', 0], sync: ['sync จุดความร้อนไม่ทำงาน', 0], gap: ['ข้อมูลสะสมค้าง', 0], line: ['LINE ใช้งานไม่ได้', H],
  tg: ['Telegram ใช้งานไม่ได้', H], tle: ['ข้อมูลวงโคจรดาวเทียมเก่า', 0], vr: ['ข้อมูลอัตราการระบายอากาศ (GFS) เก่า', 0], cams: ['ข้อมูล PM2.5 แบบจำลอง CAMS เก่า', 0], fwi: ['ข้อมูลระดับอันตรายไฟป่า (FDRS กรมอุทยานฯ) เก่า', 0], tgm: ['กลุ่ม Telegram ถูกอัปเกรดเป็น supergroup', 0],
  // F6: telegram_notify.js อ่านคำสั่งสมัครรายพื้นที่ (getUpdates) ไม่ได้ต่อเนื่อง 1 ชม. (ช่อง subs.gu ใน tg_notify.json) — DM ตามการสมัครเดิมยังส่งได้
  tgs: ['Telegram รับคำสั่งสมัครแจ้งเตือนรายพื้นที่ (getUpdates) ไม่ได้', H],
  // แอป Android เฟส 7: fcm_notify.js ส่ง/ตรวจรายชั่วโมง (validate_only) กับ FCM ไม่ผ่าน ต่อเนื่อง 1 ชม. (ช่อง fcm ใน fcm_notify.json)
  fcm: ['แจ้งเตือน Push ของแอป Android (Firebase) ส่งไม่ได้', H],
  pages: ['หน้าเว็บ (GitHub Pages) ไม่อัปเดต', 0], ci: ['หน้าเว็บฉบับใหม่ไม่ผ่านการตรวจ', 0],
  // 16 ธ.ค. 69: workflow check ไม่ให้ผลเกิน 2 ชม. = หน้าเว็บค้างฉบับเดิม (check.json pending/since จาก check_site.js --ci)
  cip: ['หน้าเว็บฉบับใหม่รอผลตรวจนานผิดปกติ', 0],
  // C2: scripts/verify_numbers.js — ยอดสะสมของหน้าเว็บ/summary.json/การ์ด LINE/Telegram ต่างกัน (ต่อเนื่อง 1 ชม. กันรอบที่ข้อมูลกำลังเปลี่ยน)
  num: ['ตัวเลขหน้าเว็บ / summary.json / LINE / Telegram ไม่ตรงกัน', H],
  cron: ['cron-job.org ไม่ได้สั่งรอบ site ตามเวลา', H],
  // ช่องที่ 3 = ทวนซ้ำทุกเท่าไร (ไม่ใส่ = REMIND 12 ชม.) — เรื่องที่แก้ไม่ได้ทันที เตือนห่าง ๆ (15 พ.ย. 69 ข้อ C1/A6 ของรายงานตรวจ)
  xlsx: ['ยังไม่ได้นำเข้า Excel จุดความร้อนกรมอุทยานฯ ปีงบที่จบแล้ว', 0, 30 * 24 * H], savi: ['แหล่งเชื้อเพลิง SAVI (ตามรอยเผา) ไม่มีเดือนใหม่', 0, 30 * 24 * H],
  b4: ['พื้นที่เผาไหม้ราย 7 วัน (ตามรอยเผา B4) ไม่มีรอบใหม่', 0, 7 * 24 * H],
  // DF (19 พ.ย. 69): ตารางคำตอบแบบรับแจ้งเหตุไฟป่า กรมอุทยานฯ (build_site dnpform → _site/dnpform.json) อ่านไม่ได้เกิน 6 ชม. / ช่วงไฟป่าแต่ไม่มีรายการปีงบนี้
  dnp: ['แบบรับแจ้งเหตุไฟป่า กรมอุทยานฯ (ตาราง Google Sheets) ดึงไม่ได้หรือไม่มีรายการใหม่', 0, 24 * H],
  // อ่างเก็บน้ำ กรมชลประทาน (11 ธ.ค. 69): data/rsv/index.json ค้าง หรืออ่างส่วนใหญ่ไม่รายงาน (API อ่างกลางไม่มีเอกสาร อาจเปลี่ยน) — ทวน 24 ชม.
  rsv: ['ข้อมูลปริมาณน้ำในอ่างเก็บน้ำ (กรมชลประทาน) ค้าง', 0, 24 * H],
  // ระดับน้ำในแม่น้ำ ThaiWater (12 ธ.ค. 69): data/rvr/index.json ไม่ได้ดึงเกิน 12 ชม. หรือสถานีส่วนใหญ่ไม่ส่งค่าเกิน 24 ชม. — ทวน 24 ชม.
  rvr: ['ข้อมูลระดับน้ำในแม่น้ำ (ThaiWater) ค้าง', 0, 24 * H],
  // ดัชนีน้ำในดิน SWI Copernicus (19 ธ.ค. 69): data/swi/index.json ค้างเกิน 3 วัน (คีย์ S3 หมดอายุ/ต้นทางหยุด) — ทวน 72 ชม.
  swi: ['ข้อมูลดัชนีน้ำในดิน SWI (Copernicus) ค้าง', 0, 72 * H],
  // เรดาร์ฝน (Longdo แหล่งหลัก กรมอุตุฯ สำรอง — 25 ธ.ค. 69): _site/data/radar/index.json ของรอบนี้ ภาพล่าสุดเก่ากว่า 6 ชม. หรือไม่มีภาพ (ต่อเนื่อง 6 ชม.)
  radar: ['เรดาร์ฝนไม่มีภาพใหม่', 6 * H, 24 * H],
  // ความแห้งของพืช NDMI (12 ธ.ค. 69): data/ndmi/index.json รอบล่าสุดใช้ภาพเก่ากว่า 20 วัน หรือมีค่าปกติแล้วแต่รอบล่าสุดไม่มีชั้นเทียบค่าปกติ — ทวน 7 วัน
  ndmi: ['ชั้นความแห้งของพืช (NDMI Sentinel-2) ไม่มีภาพใหม่', 0, 7 * 24 * H] };
const now = +process.env.HEALTH_NOW || Date.now();
const thTime = ms => { const d = new Date(ms + 7 * H); return `${d.getUTCDate()}/${d.getUTCMonth() + 1} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} น.` };
const hrs = ms => (ms / H).toFixed(ms < 10 * H ? 1 : 0);
const readJ = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { return null } };
const THM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const thM = m => THM[+m.slice(4, 6) - 1] + ' ' + String(+m.slice(0, 4) + 543).slice(2), thD8 = v => (+v.slice(6, 8)) + ' ' + thM(v);
const fyOf = t => { const d = new Date(t + 7 * H), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1; return y + 543 + (m >= 10 ? 1 : 0) };
// F6: getUpdates ของคำสั่งสมัครรายพื้นที่ล้ม (tg_notify.json ช่อง subs.gu = {ok:0, since, why}) — การนับ 1 ชม. ทำโดย CHECKS.tgs[1]
function chkTgs(tn, t = now) {
  const g = tn && tn.subs && tn.subs.gu;
  if (!g || g.ok !== 0) return null;
  const s = Date.parse(g.since);
  return `${String(g.why || 'getUpdates ไม่สำเร็จ').slice(0, 250)}${s ? ` (ล้มตั้งแต่ ${thTime(s)}, ${hrs(t - s)} ชม.)` : ''} — คำสั่ง /ตาม /เลิก ยังไม่ถูกอ่าน ข้อความส่วนตัวตามการสมัครเดิมยังส่ง · ตรวจ token และว่าไม่มี webhook (getWebhookInfo)`;
}
// แอป Android เฟส 7: fcm_notify.json ช่อง fcm = {ok:0, why, since} (ไม่ตั้ง FCM_SA = off ไม่แจ้ง)
function chkFcm(fn, t = now) {
  const c = fn && fn.fcm;
  if (!c || c.ok !== 0) return null;
  const s = Date.parse(c.since), w = String(c.why || 'FCM ไม่ตอบ');
  const fix = /FCM_SA|service account/.test(w) ? 'ตั้ง secret FCM_SA ใหม่ (วางไฟล์ JSON ของ service account ทั้งไฟล์)'
    : /token|invalid_grant|HTTP 401|HTTP 403/.test(w) ? 'กุญแจ service account อาจถูกลบ/เพิกถอน — Firebase → Project settings → Service accounts → Generate new private key แล้วแทน secret FCM_SA'
    : /HTTP 404/.test(w) ? 'โปรเจกต์ Firebase หรือ Firebase Cloud Messaging API (V1) ถูกปิด — ตรวจใน Firebase console / Google Cloud console'
    : 'ดู log ขั้น fcm_notify ใน workflow site';
  return `${w.slice(0, 250)}${s ? ` (ตั้งแต่ ${thTime(s)}, ${hrs(t - s)} ชม.)` : ''} — จุดใหม่ช่วงนี้ไม่ถึงแอป (LINE/Telegram ยังส่งปกติ) · ${fix} · ทดสอบ: Actions → fcm-test`;
}
// C1: ปีงบล่าสุดใน hdata (Excel กรมอุทยานฯ) < ปีงบปัจจุบัน−1 ตั้งแต่ 1 ธ.ค. → เตือนนำเข้า (หน้าเว็บเติมจาก API ให้ระหว่างนี้ — hdFill)
function chkXlsx(fys, t = now) {
  if (!fys || !fys.length) return 'อ่านปีงบใน hdata (index.html) ไม่ได้';
  const F = fyOf(t), last = Math.max(...fys), dec1 = Date.UTC(F - 544, 11, 1) - 7 * H;
  if (last >= F - 1 || t < dec1) return null;
  return `ข้อมูลกรมอุทยานฯ ในเว็บถึงปีงบ ${last} — นำเข้า Excel ปีงบ ${F - 1}: node scripts/excel_to_hdata.js <ไฟล์.xlsx> แล้ว node scripts/sync_hotspots.js (ขั้นตอนใน docs/arch/data-update.md) · ระหว่างนี้การ์ด/สถิติปีงบ ${last + 1}${F - 1 > last + 1 ? '–' + (F - 1) : ''} ใช้จุดจาก API`;
}
// A6: SAVI เดือนล่าสุด (บนเว็บหรือที่ต้นทางมี) จบเกิน 90 วัน · ต้นทางมีเดือนใหม่กว่าบนเว็บ = sync_fuel ไม่ทำงาน
function chkSavi(fu, t = now) {
  if (!fu) return 'อ่าน data/fuel/index.json ไม่ได้';
  const L = (fu.months || []).at(-1) || {}, web = L.m, src = fu.srcLatest, m = [web, src].filter(Boolean).sort().at(-1);
  // เดือนที่คำนวณเองจาก Sentinel-2 (sync_fuel + lib/s2): ภาพล่าสุดที่ใช้ (d1) เก่ากว่า 20 วัน = ขั้น sync_fuel/Earth Search ค้าง
  if (L.src === 's2' && L.d1 && !(src && src > web)) {
    const ag = Math.floor((t - Date.UTC(+L.d1.slice(0, 4), +L.d1.slice(4, 6) - 1, +L.d1.slice(6, 8))) / 864e5);
    return ag > 20 ? `SAVI ที่คำนวณเองจาก Sentinel-2 ใช้ภาพล่าสุดวันที่ ${thD8(L.d1)} (${ag} วัน) — ดูขั้น sync_fuel ใน workflow sync (Earth Search ขัดข้อง/หมดเวลา)` : null;
  }
  if (!m) return 'data/fuel/index.json ไม่มีเดือนข้อมูล';
  const ck = fu.checked ? ` · sync ตรวจต้นทางล่าสุด ${fu.checked}` : ' · ยังไม่มีวันที่ตรวจต้นทาง (checked)';
  if (src && web && src > web) return `ต้นทางมีเดือน ${thM(src)} แล้วแต่เว็บยังเป็น ${thM(web)} — ดูขั้น sync_fuel ใน workflow sync${ck}`;
  const age = Math.floor((t - Date.UTC(+m.slice(0, 4), +m.slice(4, 6), 1)) / 864e5);
  return age > 90 ? `ตามรอยเผา (สสน.) ยังไม่เผยแพร่ SAVI เดือนใหม่ตั้งแต่ ${thM(m)} (${age} วัน) — เว็บแสดงค่าของเดือนนั้นพร้อมป้ายอายุข้อมูล${ck}` : null;
}
// NDMI: ไม่มีไฟล์ = ยังไม่เคยรัน workflow ndmi (ไม่เตือน) · ภาพล่าสุดของรอบล่าสุดเก่ากว่า 20 วัน · มี data/ndmi_base แล้วแต่รอบล่าสุดไม่มี sa
function chkNdmi(nd, hasBase, t = now) {
  if (!nd) return null;
  const L = (nd.periods || []).at(-1);
  if (!L || !L.last) return 'data/ndmi/index.json ไม่มีรอบข้อมูล — ดู workflow ndmi';
  const ag = Math.floor((t - Date.UTC(+L.last.slice(0, 4), +L.last.slice(4, 6) - 1, +L.last.slice(6, 8))) / 864e5);
  if (ag > 20) return `NDMI รอบล่าสุดใช้ภาพวันที่ ${thD8(L.last)} (${ag} วัน) — ดู workflow ndmi (Earth Search ขัดข้อง/หมดเวลา)`;
  if (hasBase && !L.sa) return 'มีค่าปกติ NDMI (data/ndmi_base) แล้วแต่รอบล่าสุดไม่มีชั้นเทียบค่าปกติ — ดู workflow ndmi';
  return null;
}
// A6: พื้นที่เผาไหม้ B4 รอบล่าสุดจบเกิน 21 วัน (ปกติออกสัปดาห์ละครั้ง) · ต้นทางมีรอบใหม่กว่าบนเว็บ = sync_burn ไม่ทำงาน
function chkB4(bn, t = now) {
  if (!bn) return 'อ่าน data/burn/index.json ไม่ได้';
  const L = (bn.periods || []).at(-1), src = bn.srcLatest && bn.srcLatest.b4;
  if (!L) return 'data/burn/index.json ไม่มีรอบ B4';
  const ck = bn.checked ? ` · sync ตรวจต้นทางล่าสุด ${bn.checked}` : '';
  if (src && src > L.p) return `ต้นทางมีรอบ ${thD8(src.slice(0, 8))}–${thD8(src.slice(9))} แล้วแต่เว็บยังเป็นรอบ ${thD8(L.d0)}–${thD8(L.d1)} — ดูขั้น sync_burn ใน workflow sync${ck}`;
  const age = Math.floor((t - Date.UTC(+L.d1.slice(0, 4), +L.d1.slice(4, 6) - 1, +L.d1.slice(6, 8) + 1)) / 864e5);
  return age > 21 ? `ตามรอยเผา (สสน.) ยังไม่ออกภาพรอบใหม่หลัง ${thD8(L.d1)} (${age} วัน)${ck}` : null;
}
// DF: df = _site/dnpform.json · ดึงไม่ได้ (src state/none) ต่อเนื่องเกิน 6 ชม. · 15 ม.ค.–30 เม.ย. แล้วยังไม่มีรายการปีงบปัจจุบันเลย = กรมฯ อาจใช้แบบฟอร์ม/ตารางใหม่
function chkDnp(df, t = now) {
  if (!df) return 'ไม่มี dnpform.json (build_site ขั้น dnpform ล้ม)';
  const fix = ' — กรมฯ อาจปิดการแชร์หรือเปลี่ยนตาราง: แก้ DF_SRC ใน scripts/lib/dnpform.js (docs/arch/dnp-form.md)';
  if (df.src === 'none') return `อ่านตารางไม่ได้เลย: ${String(df.err || (df.sheets || []).map(x => x.k + ' ' + (x.err || '')).join(' · ')).slice(0, 250)}${fix}`;
  const g = Date.parse(df.generated);
  if (df.src === 'state' && t - g > 6 * H) return `ดึงไม่ได้ตั้งแต่ ${thTime(g)} (${hrs(t - g)} ชม.) ${String(df.err || '').slice(0, 200)} — เว็บแสดงข้อมูลรอบนั้น${fix}`;
  const bad = (df.sheets || []).filter(x => x.err && !x.raw && !x.tab); if (bad.length) return `อ่านตาราง ${bad.map(x => x.k).join(', ')} ไม่ได้: ${String(bad[0].err).slice(0, 200)}${fix}`;
  const F = fyOf(t), d = new Date(t + 7 * H), md = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  if (md >= 115 && md <= 430 && !(df.rows || []).some(r => r.fy === F) && !(df.skip && df.skip[F])) return `ช่วงไฟป่าแล้วแต่ตารางยังไม่มีรายการปีงบ ${F} ในกลุ่มป่าเลย (มีถึงปีงบ ${df.fyMax || Math.max(0, ...(df.rows || []).map(r => r.fy)) || '-'})${fix}`;
  return null;
}
// อ่างเก็บน้ำ: rv = data/rsv/index.json {last, miss, upd, r[]} · ต้นทางออก ~07:50 น. wx ดึงตั้งแต่ 08:00 น.
//   ยังไม่มีของวันนี้หลัง 12:00 น. หรือเก่ากว่า 1 วัน = เตือน · หลัง 17:00 น. อ่างเกินครึ่งยังไม่รายงานของวันนี้ = ต้นทางอาจเปลี่ยนรูปแบบ
function chkRsv(rv, t = now) {
  if (!rv || !rv.last) return 'อ่าน data/rsv/index.json ไม่ได้ (ขั้น rsv ใน workflow wx ล้ม?)';
  const fix = ' — ดูขั้น rsv ใน workflow wx (scripts/sync_rsv.js) · API อ่างกลางของกรมชลฯ ไม่มีเอกสาร อาจเปลี่ยนรูปแบบ → docs/arch/data-sources.md';
  const th = new Date(t + 7 * H), td = th.toISOString().slice(0, 10), lag = Math.round((Date.parse(td) - Date.parse(rv.last)) / 864e5), hr = th.getUTCHours();
  if (lag >= 2 || (lag >= 1 && hr >= 12)) return `ข้อมูลอ่างเก็บน้ำถึงวันที่ ${rv.last} (${lag} วัน) ดึงล่าสุด ${rv.upd ? thTime(Date.parse(rv.upd)) : '-'}${fix}`;
  const n = (rv.r || []).length;
  if (lag === 0 && hr >= 17 && n && rv.miss > n / 2) return `อ่าง ${rv.miss}/${n} แห่งยังไม่รายงานของวันที่ ${rv.last}${fix}`;
  return null;
}
// หน้าเว็บฉบับใหม่รอผลจาก workflow check นานเกิน 2 ชม. (ปกติ ~15 นาที)
function chkPend(ck, t = now) {
  const s = ck && ck.pending && Date.parse(ck.since);
  return s && t - s > 2 * H ? `รอมา ${hrs(t - s)} ชม. (ตั้งแต่ ${thTime(s)}) — ${String(ck.run || '').slice(0, 160)} · หน้าเว็บยังใช้ฉบับก่อนหน้า ข้อมูลจุดความร้อนยังอัปเดตตามปกติ · ดู Actions → check` : null;
}
// เรดาร์ฝน: rd = _site/data/radar/index.json {last 'YYYYMMDDHHMM' UTC, err?, lk? คีย์ Longdo ที่ตรวจผ่าน, lde? เหตุที่ใช้ Longdo ไม่ได้} จาก scripts/sync_radar.js
function chkRadar(rd, t = now) {
  const fix = ' — ดูขั้น tmd radar ใน workflow site (scripts/sync_radar.js) · ต้นทาง weather.tmd.go.th/composite → docs/arch/layers-weather.md';
  if (!rd) return 'อ่าน _site/data/radar/index.json ไม่ได้' + fix;
  if (rd.lk) return null; /* หน้าเว็บใช้ Longdo — ภาพกรมอุตุฯ เป็นแค่สำรอง */
  if (rd.lde) return `ใช้ Longdo Weather ไม่ได้: ${String(rd.lde).slice(0, 100)} — ตรวจคีย์ที่ map.longdo.com/console กับ Repository variable LONGDO_KEY${rd.last ? ' · ใช้ภาพกรมอุตุฯ แทนอยู่' : ' · ไม่มีภาพสำรอง แถวเรดาร์บนเว็บซ่อนอยู่'} → docs/arch/layers-weather.md`;
  const why = rd.err ? ` (${String(rd.err).slice(0, 150)})` : '';
  if (!rd.last) return 'ไม่มีภาพเรดาร์เลย (แถวบนเว็บซ่อนเอง)' + why + fix;
  const z = require('./lib/radar').ms(rd.last);
  return t - z > 6 * H ? `ภาพล่าสุด ${thTime(z)} (${hrs(t - z)} ชม.)${why}${fix}` : null;
}
// ระดับน้ำในแม่น้ำ: rv = data/rvr/index.json {upd, last, r:[{t 'YYYY-MM-DD HH:MM' เวลาไทย}]} · wx ดึงทุก 3 ชม. ช่วง 06:30–21:30 น. (ช่วงกลางคืนเว้น ~9 ชม.)
function chkRvr(rv, t = now) {
  if (!rv || !rv.upd) return 'อ่าน data/rvr/index.json ไม่ได้ (ขั้น rvr ใน workflow wx ล้ม?)';
  const fix = ' — ดูขั้น rvr ใน workflow wx (scripts/sync_rvr.js) · ต้นทาง api-v3.thaiwater.net (public/waterlevel_load) → docs/arch/data-sources.md';
  const u = Date.parse(rv.upd); if (t - u > 12 * H) return `ไม่ได้ดึงระดับน้ำมา ${hrs(t - u)} ชม. (ล่าสุด ${thTime(u)})${fix}`;
  const r = rv.r || [], old = r.filter(x => !x.t || t - Date.parse(x.t.replace(' ', 'T') + ':00+07:00') > 24 * H).length;
  if (r.length && old > r.length / 2) return `สถานีระดับน้ำ ${old}/${r.length} แห่งไม่ส่งค่าเกิน 24 ชม. (ค่าล่าสุด ${rv.last || '-'})${fix}`;
  if (rv.eerr) return `ดึงสถานีระดับน้ำ EWS กรมทรัพยากรน้ำไม่ได้ (แสดงค่าชุดเดิม): ${String(rv.eerr).slice(0, 150)} — ข้อมูล EWS มาจากเครื่องผู้ดูแล (งาน Task Scheduler "fire-map FWI" → data/rvr/ews.json; ดู .fwi-local/fwi_local.log) เพราะต้นทาง ews.dwr.go.th ไม่ตอบเครื่อง GitHub → docs/arch/data-sources.md`;
  return null;
}
// SWI: s = data/swi/index.json {last, days} · last ว่าง = ยังไม่ได้ตั้งคีย์ ไม่เตือน
function chkSwi(s, t = now) {
  if (!s || !s.last) return null;
  const lag = Math.floor((t - Date.parse(s.last + 'T12:00:00Z')) / 864e5);
  return lag > 3 ? `ข้อมูลถึงวันที่ ${s.last} (${lag} วัน) — ดูขั้น swi ใน workflow wx (scripts/sync_swi.js) · คีย์ใน Secrets CDSE_S3_KEY/CDSE_S3_SECRET อาจหมดอายุ → docs/arch/data-sources.md` : null;
}
const hdFys = () => { try { const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/id="hdata">([\s\S]*?)<\/script>/)[1]); return [...new Set(j.r.map(r => fyOf(r[0] * 864e5)))] } catch (e) { return null } };
const { loadState } = require('./lib/state');
const getJ = async f => { try { const r = await fetch(SITE + f + '?t=' + now, { signal: AbortSignal.timeout(20e3) }); return r.ok ? await r.json() : null } catch (e) { return null } };

async function line(p, body) {
  const r = await fetch(API + p, { method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(20e3), headers: { Authorization: 'Bearer ' + TOKEN, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  const t = await r.text(); if (!r.ok) throw new Error(`${p} HTTP ${r.status} ${t.slice(0, 200)}`); return t ? JSON.parse(t) : {};
}
async function tgSend(text) {
  const r = await fetch(`${TAPI}/bot${TG}/sendMessage`, { method: 'POST', signal: AbortSignal.timeout(20e3), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: TADMIN, text: text.slice(0, 4000), link_preview_options: { is_disabled: true } }) });
  const j = await r.json().catch(() => ({})); if (!j.ok) throw new Error(`Telegram ${j.error_code || r.status} ${j.description || ''}`);
}
// ส่งข้อความถึงผู้ดูแลทาง Telegram และ/หรือ LINE (ตรวจโควตาก่อน) → true = ส่งได้อย่างน้อยหนึ่งทาง · to = { line, tg } เลือกทาง (ข้อความยืนยันการตั้งค่า)
async function send(text, to = { line: 1, tg: 1 }) {
  let sent = false, err = null;
  if (to.tg && TG && TADMIN) try { await tgSend(text); sent = true } catch (e) { console.log('Telegram ส่งไม่สำเร็จ:', e.message); err = e }
  if (to.line) {
    if (!TOKEN || !ADMIN) console.log('ยังไม่ตั้ง', !TOKEN ? 'LINE_TOKEN' : 'LINE_ADMIN_ID', '— ไม่ส่งทาง LINE' + (sent ? '' : ':\n' + text));
    else try {
      const [q, u] = await Promise.all([line('/v2/bot/message/quota'), line('/v2/bot/message/quota/consumption')]);
      if (q.type !== 'none' && q.value - u.totalUsage < 1) console.log('โควตา LINE หมด — ไม่ส่งทาง LINE');
      else { await line('/v2/bot/message/push', { to: ADMIN, messages: [{ type: 'text', text: text.slice(0, 4900) }] }); sent = true }
    } catch (e) { console.log('LINE ส่งไม่สำเร็จ:', e.message); err = e }
  }
  if (!sent && err) throw err;
  return sent;
}

// ปัญหาที่พบตอนนี้ { key: ข้อความ }
function problems(pg) {
  const P = {}, live = readJ(path.join(OUT, 'live.json')), nt = readJ(path.join(OUT, 'notify.json'));
  if (!live) P.api = 'สร้าง live.json ไม่ได้ (API ไม่ตอบหรือผิดพลาด)';
  else if (!live.meta || !live.meta.nation_total) P.api = live.meta && live.meta.firms ? `${live.meta.firms.why} — ${live.meta.firms.err ? 'NASA FIRMS ก็ดึงไม่ได้' : `ใช้จุดจาก NASA FIRMS แทน (${live.meta.firms.n} จุดในแนวเขต, ล่าช้า ~3 ชม.)`}` : 'API ตอบว่างทั้งประเทศ (48 ชม. ไม่มีจุดเลย = น่าจะขัดข้อง)';
  // API มีข้อมูลแต่ขาดบางดาวเทียม — แจ้งเฉพาะเมื่อ NASA FIRMS พบจุดของดวงนั้นในกรอบกลุ่มป่า (ไม่งั้นอาจแค่ไม่มีไฟ เช่น หน้าฝน)
  // ขาดบางรอบ (meta.firms.gaps, lib/passgap.js) และ NASA ก็ดึงไม่ได้ = ไม่มีใครรู้ว่ารอบนั้นมีไฟไหม
  else if (live.meta.firms && live.meta.firms.gaps && live.meta.firms.err && !live.meta.firms.n) P.api = `${live.meta.firms.why} และ NASA FIRMS ก็ดึงไม่ได้`;
  else if (live.meta.firms && Object.values(live.meta.firms.box || {}).some(v => v > 0)) P.api = `${live.meta.firms.why} แต่ NASA FIRMS พบ (${Object.entries(live.meta.firms.box).map(([s, v]) => s + ' ' + v).join(', ')} จุดในกรอบกลุ่มป่า) — เติมจาก FIRMS ${live.meta.firms.n} จุดในแนวเขต`;
  const su = live && live.meta && live.meta.sys_update && Date.parse(live.meta.sys_update);
  if (su && now - su > 18 * H) P.src = `Land Fire Alerts อัปเดตล่าสุด ${thTime(su)} (${hrs(now - su)} ชม.)`;
  let a = null; try { a = JSON.parse(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/id="adata">([\s\S]*?)<\/script>/)[1]) } catch (e) { }
  if (!a) P.sync = 'อ่านข้อมูลสะสม (adata) ใน index.html ไม่ได้';
  else {
    const up = Date.parse(a.upd);
    if (now - up > 14 * H) P.sync = `อัปเดตล่าสุด ${thTime(up)} (${hrs(now - up)} ชม.) — ดู workflow sync`;
    const today = Math.floor((now + 7 * H) / 864e5), to = a.to ? Date.parse(a.to) / 864e5 : 0;
    if (today - to > 2) P.gap = `ดึงครบถึง ${a.to || '-'} (ขาด ${today - to - 1} วัน) — API อาจตอบว่างย้อนหลัง`;
  }
  // อัตราการระบายอากาศ NOAA GFS (scripts/sync_gfsvr.js ใน sync.yml) — ผู้ใช้ขอ 14 พ.ย. 69 · ปกติรอบ GFS ที่ใช้อายุไม่เกิน ~17 ชม. (sync 4 รอบ/วัน, รอบ GFS ครบ 120 ชม. ~4 ชม. หลังเวลารอบ)
  // เกิน 30 ชม. = sync_gfsvr ล้มติดกันหลายรอบหรือ NOMADS ล่ม → พยากรณ์บนเว็บ/สรุปประจำวันเหลือน้อยวันและเริ่มเก่า
  try { const g = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'gfs_vr.json'), 'utf8')), c = Date.parse(String(g.cyc).replace('Z', ':00Z'));
    if (!isFinite(c)) P.vr = 'data/gfs_vr.json ไม่มีเวลารอบ GFS'; else if (now - c > 30 * H) P.vr = `รอบ GFS ที่ใช้อยู่ ${thTime(c)} (${hrs(now - c)} ชม.) พยากรณ์เหลือถึง ${thTime(c + 120 * H)} — ดูขั้น sync_gfsvr ใน workflow sync (NOMADS อาจล่ม)` } catch (e) { P.vr = 'อ่าน data/gfs_vr.json ไม่ได้' }
  // ตารางค่า PM2.5 แบบจำลอง CAMS (scripts/sync_cams.js ใน sync.yml, Open-Meteo) — ผู้ใช้ขอ 14 พ.ย. 69 · ดึงเมื่อมีรอบใหม่ (00/12UTC) ปกติรอบที่ใช้อายุไม่เกิน ~23 ชม.
  // เกิน 42 ชม. = sync_cams ล้มหลายรอบติดกัน (Open-Meteo ล่ม/โควตาเต็ม) → ชั้นบนเว็บเริ่มขาดวันข้างหน้า และสรุปประจำวันไม่มีส่วน PM2.5 เมื่อเกิน 2 วัน
  try { const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cams_grid.json'), 'utf8')), u = Date.parse(String(c.run).replace('Z', ':00Z'));
    if (!isFinite(u)) P.cams = 'data/cams_grid.json ไม่มีเวลารอบแบบจำลอง'; else if (now - u > 42 * H) P.cams = `รอบ CAMS ที่ใช้อยู่ ${thTime(u)} (${hrs(now - u)} ชม.) — ดูขั้น sync_cams ใน workflow wx (Open-Meteo อาจล่มหรือโควตาเต็ม — annotation ของ run บอกสาเหตุ)` } catch (e) { P.cams = 'อ่าน data/cams_grid.json ไม่ได้' }
  // ระดับอันตรายไฟป่า FDRS กรมอุทยานฯ (แทน TFDRS 2 ธ.ค. 69) — ต้นทางออกวันละครั้ง ~07:20 น. · เว็บกรมฯ ไม่ตอบเครื่อง GitHub → ดึงจากเครื่องผู้ดูแล
  //   (Task Scheduler "fire-map FWI" → scripts/fwi_local.js) · รอบเก่ากว่าวันนี้หลัง 12:00 น. หรือเก่ากว่า 2 วัน = เครื่องไม่ได้ดึง
  try { const fw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'dfr', 'index.json'), 'utf8')), th = new Date(now + 7 * H), td = th.toISOString().slice(0, 10), lag = (Date.parse(td) - Date.parse(fw.run)) / 864e5;
    if (!fw.run) P.fwi = 'data/dfr/index.json ไม่มีวันของรอบ'; else if (lag >= 2 || (lag >= 1 && th.getUTCHours() >= 12)) P.fwi = `รอบ FDRS กรมอุทยานฯ ที่ใช้อยู่ ${fw.run} (${lag} วัน) — เว็บกรมฯ ไม่ตอบเครื่อง GitHub จึงดึงจากเครื่องผู้ดูแลด้วย Task Scheduler "fire-map FWI" (scripts/fwi_local.js) — เครื่องปิด/ไม่ได้ล็อกอิน? ดู .fwi-local/fwi_local.log หรือรัน node scripts/fwi_local.js เอง` } catch (e) { P.fwi = 'อ่าน data/dfr/index.json ไม่ได้' }
  // วงโคจร NOAA-20/21 (scripts/sync_tle.js ใน sync.yml) — เก่ากว่า 4 วัน เวลานับถอยหลัง/สรุปประจำวันเริ่มคลาดเคลื่อน
  try { const tl = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'tle.json'), 'utf8')), ep = Object.values(tl.sats || {}).map(x => Date.parse(x.ep)).filter(isFinite);
    if (!ep.length) P.tle = 'data/tle.json ไม่มีข้อมูลดาวเทียม'; else if (now - Math.min(...ep) > 4 * 24 * H) P.tle = `ค่าวงโคจรล่าสุด ${thTime(Math.min(...ep))} (${Math.round((now - Math.min(...ep)) / 864e5)} วัน) — ดูขั้น sync_tle ใน workflow sync` } catch (e) { P.tle = 'อ่าน data/tle.json ไม่ได้' }
  { const m = chkXlsx(hdFys()); if (m) P.xlsx = m }
  { const m = chkSavi(readJ(path.join(ROOT, 'data', 'fuel', 'index.json'))); if (m) P.savi = m }
  { const m = chkB4(readJ(path.join(ROOT, 'data', 'burn', 'index.json'))); if (m) P.b4 = m }
  { const m = chkDnp(readJ(path.join(OUT, 'dnpform.json'))); if (m) P.dnp = m }
  { const m = chkRsv(readJ(path.join(ROOT, 'data', 'rsv', 'index.json'))); if (m) P.rsv = m }
  { const m = chkRvr(readJ(path.join(ROOT, 'data', 'rvr', 'index.json'))); if (m) P.rvr = m }
  { const m = chkSwi(readJ(path.join(ROOT, 'data', 'swi', 'index.json'))); if (m) P.swi = m }
  { const m = chkRadar(readJ(path.join(ROOT, '_site', 'data', 'radar', 'index.json'))); if (m) P.radar = m }
  { const m = chkNdmi(readJ(path.join(ROOT, 'data', 'ndmi', 'index.json')), fs.existsSync(path.join(ROOT, 'data', 'ndmi_base', 'index.json'))); if (m) P.ndmi = m }
  if (nt && nt.line && nt.line.ok === 0 && TOKEN) P.line = nt.line.why || 'ตรวจโควตา/กลุ่มไม่ผ่าน';
  const tn = readJ(path.join(OUT, 'tg_notify.json'));
  if (tn && tn.tg && tn.tg.ok === 0) P.tg = tn.tg.why || 'ตรวจบอท/ห้องไม่ผ่าน';
  { const m = chkTgs(tn); if (m) P.tgs = m }
  { const m = chkFcm(readJ(path.join(OUT, 'fcm_notify.json'))); if (m) P.fcm = m }
  if (tn && tn.migrate && Object.keys(tn.migrate).length) P.tgm = 'แก้ GitHub Variable TG_CHAT_ID: ' + Object.entries(tn.migrate).map(([a, b]) => `${a} → ${b}`).join(', ') + ' (ระหว่างนี้ระบบส่งไปที่รหัสใหม่ให้เอง)';
  // Pages ค้างทั้งที่ deploy สำเร็จ (6 พ.ย. 69) — หน้าเว็บถอยไปดึง API ตรงได้ แต่ live.json/summary.json บนเว็บ (Worker LINE ใช้) จะเก่า
  const pu = pg && pg.meta && Date.parse(pg.meta.generated);
  if (pu && now - pu > H) P.pages = `live.json บนเว็บสร้างเมื่อ ${thTime(pu)} (${hrs(now - pu)} ชม.) ทั้งที่ workflow site รันปกติ — deploy ขึ้นสำเร็จแต่ Pages ไม่เปลี่ยน`;
  // ผลตรวจหน้าเว็บก่อน deploy (scripts/check_site.js --ci)
  const ck = readJ(path.join(OUT, 'check.json'));
  // C2 ตัวเลขไม่ตรงกัน (scripts/verify_numbers.js → _site/numcheck.json) · ok:null = ตรวจไม่ได้ ไม่แจ้ง
  const nc = readJ(path.join(OUT, 'numcheck.json'));
  if (nc && nc.ok === false) P.num = `${(nc.diff || []).slice(0, 3).join(' ; ').slice(0, 400)}${nc.diff && nc.diff.length > 3 ? ` (+อีก ${nc.diff.length - 3})` : ''} — ตรวจ: node scripts/verify_numbers.js _site --all`;
  { const m = chkPend(ck); if (m) P.cip = m }
  if (ck && ck.ok === false) P.ci = `${String(ck.errs && ck.errs[0] || '').split(' | ')[0].slice(0, 220)}${ck.errs && ck.errs.length > 1 ? ` (+อีก ${ck.errs.length - 1})` : ''} — ${ck.fallback ? 'หน้าเว็บยังใช้ฉบับก่อนหน้า ข้อมูลจุดความร้อนยังอัปเดตตามปกติ' : 'ดึงฉบับก่อนหน้าไม่ได้ ฉบับใหม่ขึ้นเว็บไปแล้ว'} · ดู log ขั้น check site`;
  return P;
}

// SG: ข้อความแจ้งผู้ดูแลเรื่องคำขอบัญชี → null = ไม่ต้องส่ง · s = st.sgn {t: เวลาคำขอล่าสุดที่แจ้งแล้ว, a: เวลาที่แจ้งล่าสุด}
const SGN_REMIND = 24 * H;
function sgnMsg(req, s = {}, t = now) {
  if (!req || !(req.n > 0)) return null;
  const nw = (req.last || 0) > (s.t || 0), rem = !nw && t - (s.a || 0) >= SGN_REMIND;
  if (!nw && !rem) return null;
  return [nw ? '📝 มีคำขอบัญชีผู้ใช้ใหม่' : '📝 ยังมีคำขอบัญชีผู้ใช้รออนุมัติ', `รออนุมัติทั้งหมด ${req.n} รายการ · ล่าสุด ${thTime(req.last)}`, 'เปิดเว็บ → เข้าสู่ระบบ (ผู้ดูแล) → จัดการหลังบ้าน → แท็บ ผู้ใช้ → พิจารณา', `ตรวจว่าเป็นเจ้าหน้าที่จริงก่อนอนุมัติ · คำขอเก็บ 30 วัน`, SITE].join('\n');
}
module.exports = { CHECKS, problems, sgnMsg, chkTgs, chkFcm, chkXlsx, chkSavi, chkB4, chkDnp, chkRsv, chkRvr, chkSwi, chkRadar, chkPend, chkNdmi, hdFys, now };
/* --test-fcm: ส่งข้อความแจ้งผู้ดูแลแบบเดียวกับตอน Push ล้มจริง (ช่อง fcm) ผ่าน send() ทาง LINE/Telegram ของผู้ดูแล — สาเหตุจำลอง ติดป้าย 🧪 · ไม่แตะ health.json
   ใช้จากปุ่ม Actions → fcm-test (kind = admin) เพื่อยืนยันว่าข้อความถึงผู้ดูแลจริง */
function testFcmMsg(t = now) {
  const m = chkFcm({ fcm: { ok: 0, why: 'ขอ token ไม่สำเร็จ: HTTP 400 invalid_grant Invalid JWT Signature. (สาเหตุจำลองเพื่อทดสอบ)', since: new Date(t - 75 * 60e3).toISOString() } }, t);
  return ['🧪 ทดสอบการแจ้งผู้ดูแล (ไม่ใช่ปัญหาจริง — ระบบ Push ปกติ)', '⚠️ ระบบแผนที่ไฟป่า: พบปัญหา', `• ${CHECKS.fcm[0]}: ${m}`, '', `ตรวจที่ GitHub Actions: ${ACTIONS}`].join('\n');
}
module.exports.testFcmMsg = testFcmMsg;
if (require.main === module) (async () => {
  if (process.argv.includes('--test-fcm')) {
    const msg = testFcmMsg();
    console.log(msg + '\n---');
    if (!(TOKEN && ADMIN) && !(TG && TADMIN)) { console.error('❌ ยังไม่ตั้ง LINE_TOKEN+LINE_ADMIN_ID หรือ TG_TOKEN+TG_ADMIN_ID'); process.exitCode = 1; return }
    try { const ok = await send(msg); console.log(ok ? `ส่งถึงผู้ดูแลแล้ว (${[TG && TADMIN ? 'Telegram' : '', TOKEN && ADMIN ? 'LINE' : ''].filter(Boolean).join(' + ')} — ดูผลรายทางใน log ด้านบน)` : 'ไม่ได้ส่ง'); if (!ok) process.exitCode = 1 }
    catch (e) { console.error('❌ ส่งไม่สำเร็จ:', e.message); process.exitCode = 1 }
    return;
  }
  if (process.argv.includes('--site')) {
    const nt = await loadState('notify.json', SITE, now), up = nt && Date.parse(nt.updated);
    if (up && now - up <= 90 * 60e3) { console.log('site ปกติ (notify.json อัปเดต', thTime(up) + ')'); return }
    const msg = `⚠️ ระบบแผนที่ไฟป่า: หน้าเว็บ/การแจ้งเตือนไม่อัปเดต\n• ${up ? `notify.json อัปเดตล่าสุด ${thTime(up)} (${hrs(now - up)} ชม.)` : 'อ่าน notify.json บนเว็บไม่ได้'}\nตรวจ workflow site และงาน cron-job.org "fire-map site"\n${ACTIONS}`;
    try { console.log(await send(msg) ? 'ส่งแล้ว' : 'ไม่ได้ส่ง') } catch (e) { console.log('ส่งไม่สำเร็จ:', e.message) }
    return;
  }

  const st = (await loadState('health.json', SITE, now)) || { checks: {}, log: [] };
  st.checks = st.checks || {};
  const P = problems(await getJ('live.json')), bad = [], ok = [];
  // ใครสั่งรอบนี้ (site.yml ส่ง RUN_BY = inputs.by, RUN_EV = github.event_name): watchdog = ตัวสำรองบน Cloudflare ต้องสั่งแทน cron-job.org
  // หายเมื่อมีรอบที่ cron-job.org สั่ง (workflow_dispatch ไม่มี by) · รอบที่ GitHub ตั้งเวลา/push/sync สั่ง ยังบอกไม่ได้ จึงคงสถานะเดิม
  const BY = process.env.RUN_BY || '', EV = process.env.RUN_EV || '';
  if (BY === 'watchdog') P.cron = 'ตัวสำรองบน Cloudflare (worker/watchdog.mjs) ต้องสั่งรอบ site แทน — งาน "fire-map site" ที่ console.cron-job.org อาจหยุด ถูกปิด หรือ token หมดอายุ (ดู HISTORY ของงาน)';
  else if (st.checks.cron && !(EV === 'workflow_dispatch' && !BY)) P.cron = st.checks.cron.msg;
  // ตั้ง/เปลี่ยน LINE_ADMIN_ID / TG_ADMIN_ID → ส่งข้อความยืนยันทางนั้น 1 ครั้ง (health.json เป็นสาธารณะ จึงเก็บแค่แฮชของรหัส)
  const hash = v => v && require('crypto').createHash('sha256').update(v).digest('hex').slice(0, 12), aid = hash(ADMIN), tid = hash(TADMIN);
  const hello = () => { const n = Object.keys(P).length; return `✅ ตั้งค่าแจ้งเตือนผู้ดูแลเรียบร้อย\nบอทจะส่งข้อความถึงคุณคนเดียวเมื่อระบบแผนที่ไฟป่าเสีย (API/sync/ระบบต้นทาง/LINE/Telegram/หน้าเว็บหยุด) และเมื่อกลับมาปกติ\nสถานะตอนนี้: ${n ? `มีปัญหา ${n} เรื่อง (จะแจ้งแยก)` : 'ปกติ'}` };
  if (aid && st.admin !== aid && TOKEN) try {
    if (await send(hello(), { line: 1 })) { st.admin = aid; console.log('ส่งข้อความยืนยันผู้ดูแลแล้ว') }
  } catch (e) { console.log('ส่งข้อความยืนยันไม่สำเร็จ:', e.message) }
  if (tid && st.tadmin !== tid && TG) try {
    if (await send(hello(), { tg: 1 })) { st.tadmin = tid; console.log('ส่งข้อความยืนยันผู้ดูแลทาง Telegram แล้ว') }
  } catch (e) { console.log('ส่งข้อความยืนยันทาง Telegram ไม่สำเร็จ:', e.message) }
  for (const [k, m] of Object.entries(P)) {
    const c = st.checks[k] = { since: now, ...st.checks[k], msg: m };
    if (now - c.since >= CHECKS[k][1] && (!c.alerted || now - c.alerted >= (CHECKS[k][2] || REMIND))) bad.push(k);
  }
  for (const k of Object.keys(st.checks)) if (!(k in P)) { if (st.checks[k].alerted) ok.push(k); else delete st.checks[k] }

  if (bad.length || ok.length) {
    const L = [];
    if (bad.length) L.push('⚠️ ระบบแผนที่ไฟป่า: พบปัญหา', ...bad.map(k => `• ${CHECKS[k][0]}: ${st.checks[k].msg}${st.checks[k].alerted ? ` (ยังไม่หาย ตั้งแต่ ${thTime(st.checks[k].since)})` : ''}`));
    if (ok.length) L.push(...(bad.length ? [''] : []), '✅ กลับมาปกติแล้ว', ...ok.map(k => `• ${CHECKS[k][0]} (เริ่ม ${thTime(st.checks[k].since)})`));
    L.push('', `ตรวจที่ GitHub Actions: ${ACTIONS}`); // ไม่ใส่ลิงก์ health.json — LINE แสดงตัวอย่างลิงก์เป็น JSON ดิบ (ผู้ใช้ให้เอาออก 1 พ.ย. 69)
    let sent = false;
    try { sent = await send(L.join('\n')) } catch (e) { console.log('ส่งไม่สำเร็จ:', e.message) }
    if (sent) { bad.forEach(k => st.checks[k].alerted = now); ok.forEach(k => delete st.checks[k]) }
    st.log = [{ t: new Date(now).toISOString(), bad, ok, sent: sent ? 1 : 0 }, ...(st.log || [])].slice(0, 30);
    console.log(sent ? 'ส่งแจ้งเตือนผู้ดูแลแล้ว' : 'ยังไม่ได้ส่ง', JSON.stringify({ bad, ok }));
  } else console.log(Object.keys(P).length ? 'มีปัญหา (แจ้งแล้วหรือรอครบเวลา): ' + Object.entries(P).map(([k, m]) => `${k}: ${m}`).join(' · ') : 'ระบบปกติ');
  // SG คำขอบัญชีรออนุมัติ — แยกจากเรื่องระบบเสีย (ไม่ใช่ปัญหา ไม่นับใน st.ok)
  try { const fl = readJ(path.join(OUT, 'flags.json')), req = fl && fl.req, m = sgnMsg(req, st.sgn);
    if (req && !(req.n > 0)) delete st.sgn;
    else if (m) { let s = false; try { s = await send(m) } catch (e) { console.log('ส่งแจ้งคำขอบัญชีไม่สำเร็จ:', e.message) } if (s) { st.sgn = { t: req.last, a: now }; console.log('แจ้งผู้ดูแล: คำขอบัญชีรอ', req.n, 'รายการ') } }
  } catch (e) { console.log('ตรวจคำขอบัญชีไม่ได้:', e.message) }
  st.ok = !Object.keys(P).length; st.updated = new Date(now).toISOString();
  if (fs.existsSync(OUT)) fs.writeFileSync(path.join(OUT, 'health.json'), JSON.stringify(st));
})();
