// แจ้งเตือนจุดความร้อนใหม่ในแนวเขตกลุ่มป่าเข้ากลุ่ม LINE (Messaging API push) — รันต่อจาก build_site.js ใน workflow "site"
// ใช้: LINE_TOKEN=... LINE_GROUP_ID=... node scripts/line_notify.js   ·   --validate = ส่งข้อความตัวอย่างให้ LINE ตรวจรูปแบบ (ไม่ส่งจริง ไม่เสียโควตา)
//   --test-push = ส่งการ์ดแจ้งเตือนทดสอบเข้ากลุ่มจริง 1 ครั้ง (ใช้จุดจริงล่าสุดใน 6 พื้นที่จาก adata ติดป้าย "ทดสอบ" · เสียโควตาเท่าจำนวนสมาชิก) — ไม่แตะ notify.json
//  - ข้อความเป็น Flex carousel 7 ใบ (ภาพรวมทั้งปี + 6 พื้นที่อนุรักษ์) สร้างด้วย carousel() ใน worker/line-webhook.mjs ตัวเดียวกับคำตอบ "สรุป"
//  - จุดใน ขสป.ดงใหญ่ / พื้นที่รับผิดชอบสถานีฯ ดงใหญ่ (excluded): แจ้งเตือนให้ทราบเป็นใบแยก แต่ไม่นับในสถิติ (ผู้ใช้ขอ 4 ธ.ค. 69 — เดิมไม่แจ้งเลย)
//  - อ่าน _site/live.json (จุด 48 ชม. ในแนวเขต) เทียบกับสถานะเดิม notify.json ที่เผยแพร่ไว้บนเว็บ (ไม่ต้อง commit) → ส่งเฉพาะจุดที่ยังไม่เคยแจ้ง
//  - เขียน _site/notify.json ใหม่ให้ deploy ไปพร้อมหน้าเว็บ · ไม่มีสถานะเดิม (ครั้งแรก/อ่านไม่ได้) = บันทึกจุดปัจจุบันว่าแจ้งแล้วโดยไม่ส่ง กันส่งจุดเก่าทั้งชุด
//  - push เข้ากลุ่มนับโควตาตามจำนวนสมาชิก (กลุ่ม 20 คน = 20 ข้อความ/ครั้ง) จึงตรวจโควตาที่เหลือก่อนส่งทุกครั้ง · ไม่จำกัดครั้งต่อวัน (ผู้ใช้ขอ 5 พ.ย. 69 ให้ตามการตรวจพบของดาวเทียม — ตั้ง LINE_MAX_DAY = จำนวน เพื่อจำกัดได้)
//  - ไม่ตั้ง LINE_TOKEN/LINE_GROUP_ID = ข้าม (แต่ยังเขียน notify.json เพื่อเก็บสถานะ)
//  - สรุปประจำวัน: รอบแรกที่ถึงเวลา LINE_DAILY (ค่าเริ่มต้น 07:00 น. ไทย — ผู้ใช้ขอ 23 พ.ย. 69 ให้ข้อมูลพยากรณ์รอบเช้าเข้าครบก่อน, "off" = ปิด) push การ์ดสรุปแบบเดียวกับคำตอบ "สรุป" วันละครั้ง (st.daily = วันที่ส่งแล้ว)
//    ส่งได้ภายใน 4 ชม. หลังเวลาที่ตั้ง (เลยนั้นข้ามวันนี้) · รอบที่เพิ่งส่งแจ้งเตือนไปจะรอรอบถัดไป (ครั้งละ 1 ข้อความ) · ไม่นับใน LINE_MAX_DAY
//    --daily = ส่งสรุปประจำวันเข้ากลุ่มทันที 1 ครั้ง (ทดสอบ · ไม่แตะ notify.json)
//  - พื้นที่เผาไหม้: เมื่อ _site/burn_summary.json (build_site.js) เป็นรอบใหม่กว่าที่เคยส่ง (st.burn) และมีรอยเผา ≥ 1 ไร่ → push การ์ด burnCard() 1 ใบ
//    รอบแรก = จำรอบปัจจุบันโดยไม่ส่ง · รอบที่ไม่มีรอยเผา/เก่ากว่า 30 วัน = จำไว้โดยไม่ส่ง · รอบที่เพิ่งส่งแจ้งเตือน/สรุปประจำวันไปจะรอรอบถัดไป · ไม่นับใน LINE_MAX_DAY
//    LINE_BURN=off = ปิด · --burn = ส่งการ์ดพื้นที่เผาไหม้รอบล่าสุดเข้ากลุ่มทันที 1 ครั้ง (ทดสอบ · ไม่แตะ notify.json)
//  - พื้นที่เฝ้าระวังเป็นพิเศษ (โรงเรียนนายร้อยพระจุลจอมเกล้า — ผู้ใช้ขอ 6 พ.ย. 69): จุดใหม่ใน _site/watch.json (กติกาเดียวกัน ≤12 ชม., จำใน st.sent ชุดเดียวกัน)
//    → watchCard() เป็นข้อความที่ 2 ใน push เดียวกับการ์ดจุดความร้อน (หรือข้อความเดียวถ้ามีจุดใหม่เฉพาะพื้นที่นี้) · สรุปประจำวันแนบการ์ดนี้ด้วย
//    LINE นับโควตาต่อครั้งที่ push × สมาชิก ไม่ใช่ต่อข้อความ จึงไม่เสียโควตาเพิ่ม · --watch = ส่งการ์ดพื้นที่เฝ้าระวังเข้ากลุ่ม 1 ครั้ง (ทดสอบ)
//  - LINE_API = เปลี่ยนปลายทาง API (ใช้ทดสอบกับเซิร์ฟเวอร์จำลอง) ค่าเริ่มต้น https://api.line.me
//  - LINE_MODE (A7, 17 พ.ย. 69 — แผนย้ายกลุ่มจริง docs/line-rollout.md): all (ไม่ตั้ง = all เหมือนเดิม) | daily = ส่งเฉพาะสรุปประจำวัน + การ์ดพื้นที่เผาไหม้
//    daily: จุดใหม่/พื้นที่เฝ้าระวัง/ผลตรวจสอบ F1/รายงานประจำเดือน ไม่ส่งทาง LINE (ยังจำว่าเห็นแล้ว — สลับกลับเป็น all จะไม่ส่งจุดเก่าย้อนหลัง) · Telegram ส่งตามปกติ
//    TG_INVITE = ลิงก์เชิญกลุ่ม Telegram (https://t.me/…) → ใบ 1 ของสรุปประจำวันมีบรรทัด "แจ้งเตือนจุดใหม่ทันทีดูที่ Telegram" เฉพาะ LINE_MODE=daily (ไม่ตั้ง = ไม่แสดง)
//    สาเหตุที่ไม่ส่งลง notify.json ทุกรอบ: log (why = LINE_MODE=daily / โควตาไม่พอ / ไม่มีจุดใหม่ — รอบติดกันที่เหตุเดียวกันรวมเป็นรายการเดียว x = จำนวนรอบ, t0 = รอบแรก) + st.last (ผลรอบล่าสุดทุกช่อง)
//  - LINE_OUT = โฟลเดอร์ _site (ทดสอบ) · LINE_NOW = เวลาจำลอง (ms, ทดสอบ)
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..'), OUT = process.env.LINE_OUT || path.join(ROOT, '_site');
// SYS (20 พ.ย. 69) สวิตช์จากหลังบ้าน (_site/flags.json จาก build_site.js) → ตัวแปรที่ผู้ดูแลปิด = off / LINE_MODE=daily — ต้องอยู่ก่อนบรรทัดที่อ่านตัวแปร
const FLAGS_ON = require('./lib/flags').applyEnv(process.env.FLAGS_FILE || path.join(OUT, 'flags.json'));
if (FLAGS_ON.length) console.log('ปิดจากหลังบ้าน:', FLAGS_ON.join(' '));
const SITE = process.env.SITE_URL || 'https://takiang71.github.io/fire-map-dpky/';
const TOKEN = process.env.LINE_TOKEN, GROUP = process.env.LINE_GROUP_ID;
const MAX_DAY = +(process.env.LINE_MAX_DAY || 0);      // ส่งได้ไม่เกินกี่ครั้งต่อวัน (0/ไม่ตั้ง = ไม่จำกัด; เดิมค่าเริ่มต้น 4)
const RESERVE = +(process.env.LINE_RESERVE || 0);      // เก็บโควตาไว้ไม่ใช้ (ข้อความ)
const DAILY = /^\d{1,2}:\d{2}$/.test(process.env.LINE_DAILY || '') ? process.env.LINE_DAILY : /^(off|0|no)$/i.test(process.env.LINE_DAILY || '') ? null : '07:00';
const DAILY_WIN_H = 4;
const BURN = !/^(off|0|no)$/i.test(process.env.LINE_BURN || ''), API = process.env.LINE_API || 'https://api.line.me';
const MAX_AGE_H = 12;                                 // ไม่แจ้งจุดที่สแกนนานกว่านี้ (API เติมข้อมูลย้อนหลังได้ เช่น 24–27 ต.ค. 69)
const KEEP_H = 72;
const MODE_RAW = String(process.env.LINE_MODE || '').trim().toLowerCase(), MODE = MODE_RAW === 'daily' ? 'daily' : 'all';
if (MODE_RAW && MODE_RAW !== 'all' && MODE_RAW !== 'daily') console.log(`LINE_MODE="${MODE_RAW}" ไม่รู้จัก — ใช้ all (ค่าที่ใช้ได้: all | daily)`);
const TG_RAW = String(process.env.TG_INVITE || '').trim();
const qWhy = q => `โควตาไม่พอ (เหลือ ${q.left} ข้อความ · ส่ง 1 ครั้งใช้ ${q.members} = จำนวนสมาชิก)`;
const MWHY = 'LINE_MODE=daily — ส่งทาง Telegram เท่านั้น';
const satKey = s => { s = String(s == null ? '' : s); return /21/.test(s) ? 'NOAA21' : /20/.test(s) ? 'NOAA20' : /npp|suomi/i.test(s) ? 'SNPP' : s };
const thMs = fd => Date.parse(String(fd).replace(' ', 'T') + '+07:00'); // full_date เป็นเวลาไทย
const NR = require('./lib/near'); // กันแจ้งซ้ำเมื่อจุดเดียวกันมาจาก NASA FIRMS / API ไทย หรือ API ไทยมีระเบียนซ้ำ
const idOf = f => { const p = f.properties, [lo, la] = f.geometry.coordinates; return String(p.unique_id || `${p.full_date}|${la.toFixed(4)}|${lo.toFixed(4)}|${satKey(p.satellite_name)}`) };
const thDate = ms => new Date(ms + 7 * 36e5).toISOString().slice(0, 10);

async function line(p, body) {
  const r = await fetch(API + p, {
    method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(20e3),
    headers: { Authorization: 'Bearer ' + TOKEN, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${p} HTTP ${r.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : {};
}

// โควตาที่เหลือพอส่งเข้ากลุ่ม 1 ครั้งไหม (ส่ง 1 ครั้ง = จำนวนสมาชิก)
// GROUP เป็นรหัสผู้ใช้ (U…) = ส่งถึงคนเดียว เช่น line-test to=admin ส่งตัวอย่างให้ผู้ดูแล (18 พ.ย. 69) → สมาชิก 1 ไม่ถาม API กลุ่ม
async function quotaOk() {
  const [q, u, m] = await Promise.all([line('/v2/bot/message/quota'), line('/v2/bot/message/quota/consumption'), /^U[0-9a-f]{32}$/.test(GROUP) ? { count: 1 } : line(`/v2/bot/group/${GROUP}/members/count`)]);
  if (q.type === 'none') return { ok: true, left: Infinity, members: m.count };
  const left = q.value - u.totalUsage - RESERVE;
  return { ok: left >= m.count, left, members: m.count, limit: q.value, used: u.totalUsage };
}


(async () => {
  const now = +process.env.LINE_NOW || Date.now(), today = thDate(now);
  const { carousel, excluded, burnCard, watchCard, TGRE } = await import(pathToFileURL(path.join(ROOT, 'worker', 'line-webhook.mjs')).href);
  const TGI = TG_RAW && TGRE.test(TG_RAW) ? TG_RAW : null;
  if (TG_RAW && !TGI) console.log('TG_INVITE ไม่ใช่ลิงก์ https://t.me/… — ไม่แสดงบรรทัด Telegram');
  if (TGI && MODE !== 'daily') console.log('ตั้ง TG_INVITE แล้วแต่ LINE_MODE ไม่ใช่ daily — ไม่แสดงบรรทัด Telegram');
  let live, sum = null;
  try { live = JSON.parse(fs.readFileSync(path.join(OUT, 'live.json'), 'utf8')) } catch (e) { console.log('ไม่มี live.json — ข้าม'); return }
  try { sum = JSON.parse(fs.readFileSync(path.join(OUT, 'summary.json'), 'utf8')) } catch (e) { }
  let bsum = null, wjs = null;
  try { bsum = JSON.parse(fs.readFileSync(path.join(OUT, 'burn_summary.json'), 'utf8')) } catch (e) { }
  try { wjs = JSON.parse(fs.readFileSync(path.join(OUT, 'watch.json'), 'utf8')) } catch (e) { }
  const wmsg = (fresh, daily = false, test = false) => watchCard(wjs, { fresh, site: SITE, now, daily, test });
  // ดาวเทียมรอบถัดไปที่แถบสแกนผ่านกลุ่มป่า (ทุกรอบรวมขอบแถบ) 24 ชม. ข้างหน้า — บรรทัดในสรุปประจำวัน (ผู้ใช้ขอ 13 พ.ย. 69)
  const orb = () => { try { return require('./lib/orbit').next(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tle.json'), 'utf8')), now, 24) } catch (e) { return null } };
  // อัตราการระบายอากาศของกลุ่มป่า (NOAA GFS, data/gfs_vr.json) — เฉพาะสรุปประจำวัน (ผู้ใช้ขอ 14 พ.ย. 69) · VR/FWI/PM2.5 ส่งเฉพาะค่าวันนี้ (n=1) + src ต้นทาง (ผู้ใช้ขอ 18 พ.ย. 69)
  const vrs = () => { try { return require('./lib/vrsum').vrSummary(now, 1) } catch (e) { return null } };
  // ระดับอันตรายไฟป่า FWI/FFMC ของกลุ่มป่า วันนี้ (FDRS กรมอุทยานฯ, data/dfr/index.json — แทน TFDRS 2 ธ.ค. 69) — เฉพาะสรุปประจำวัน
  // F2 พื้นที่เสี่ยงไฟป่า (ดัชนีของระบบ) — บรรทัดในการ์ดสรุปประจำวัน · ไม่มี _site/risk.json = ไม่มีบรรทัด
  const rks = () => { try { return require('./lib/risksum').riskLine(JSON.parse(fs.readFileSync(path.join(OUT, 'risk.json'), 'utf8')), now) } catch (e) { return null } };
  const fws = () => { try { return require('./lib/fwisum').fwiSummary(now, 1) } catch (e) { return null } };
  // PM2.5 วันนี้ = สถานีวัดจริงรอบป่า (_site/air4thai.json) ไม่มี = แบบจำลอง CAMS (ผู้ใช้สั่ง 30 ธ.ค. 69) — เฉพาะสรุปประจำวัน (ผู้ใช้ขอ 14 พ.ย. 69)
  const pms = () => { try { return require('./lib/daysum').pmToday(now, OUT) } catch (e) { return null } };
  const msg = (fresh, q, daily = false) => carousel({ live, sum, fresh, site: SITE, now, daily, orb: daily ? orb() : null, vr: daily ? vrs() : null, fwi: daily ? fws() : null, risk: daily ? rks() : null, pm: daily ? pms() : null, mode: MODE, tg: TGI, quotaLeft: q && isFinite(q.left) ? Math.max(0, Math.floor((q.left - q.members) / q.members)) : null });
  if (process.argv.includes('--validate')) {
    const ex = live.features.slice(0, 3);
    for (const [n, m] of [['แจ้งเตือน', msg(ex, null)], ['สรุป', msg(null, null)], ['สรุปประจำวัน', msg(null, null, true)], ['สรุปประจำวัน (LINE_MODE=daily + ลิงก์ Telegram)', carousel({ live, sum, fresh: null, site: SITE, now, daily: true, orb: orb(), vr: vrs(), fwi: fws(), risk: rks(), pm: pms(), mode: 'daily', tg: TGI || 'https://t.me/+ExampleInvite0', quotaLeft: 9 })], ...(bsum ? [['พื้นที่เผาไหม้', burnCard(bsum, { site: SITE })]] : []), ...(wmsg(null) ? [['พื้นที่เฝ้าระวังพิเศษ', wmsg(null)], ['พื้นที่เฝ้าระวังพิเศษ (แจ้งเตือน)', wmsg((wjs.features || []).slice(0, 3).length ? wjs.features.slice(0, 3) : null) || wmsg(null)]] : [])]) {
      try { await line('/v2/bot/message/validate/push', { messages: [m] }); console.log(n, ': รูปแบบถูกต้อง', JSON.stringify(m).length, 'ไบต์') } catch (e) { console.log(n, ': ไม่ผ่าน', e.message); process.exitCode = 1 }
    }
    return;
  }
  if (process.argv.includes('--test-push')) {
    if (!TOKEN || !GROUP) { console.log('ต้องตั้ง LINE_TOKEN และ LINE_GROUP_ID'); process.exitCode = 1; return }
    const { block } = require('./lib/area'), j = JSON.parse(block('adata')[1]), iso = d => new Date(d * 864e5).toISOString().slice(0, 10);
    const all = j.r.map(r => { const [tb, am] = String(j.tm[r[8]]).split('|'); return { type: 'Feature', geometry: { type: 'Point', coordinates: [r[3] / 1e5, r[2] / 1e5] },
      properties: { full_date: `${iso(r[0])} ${String(r[1]).padStart(4, '0').replace(/(..)$/, ':$1')}:00`, satellite_name: j.sat[r[4]], subdistrict_name_th: tb, district_name_th: am || j.am[r[7]], province_name_th: j.pv[r[6]], _ar: j.ar[r[9]], _st: j.st[r[10]] } } });
    /* + จุดดงใหญ่ล่าสุด 1 จุด ให้เห็นใบ "ขสป.ดงใหญ่ ไม่นับสถิติ" (4 ธ.ค. 69) */
    const ex = all.filter(f => !excluded(f.properties) && f.properties._ar !== 'นอกพื้นที่อนุรักษ์').slice(-5).concat(all.filter(f => excluded(f.properties)).slice(-1));
    const q = await quotaOk();
    if (!q.ok) { console.log('โควตาไม่พอ:', JSON.stringify(q)); process.exitCode = 1; return }
    await line('/v2/bot/message/push', { to: GROUP, messages: [carousel({ live, sum, fresh: ex, site: SITE, now, test: true, quotaLeft: Math.max(0, Math.floor((q.left - q.members) / q.members)) })] });
    console.log(`ส่งการ์ดทดสอบแล้ว (${ex.length} จุดตัวอย่าง · สมาชิก ${q.members} คน · โควตาเหลือ ${q.left - q.members})`);
    return;
  }
  if (process.argv.includes('--burn')) {
    if (!TOKEN || !GROUP) { console.log('ต้องตั้ง LINE_TOKEN และ LINE_GROUP_ID'); process.exitCode = 1; return }
    if (!bsum) { console.log('ไม่มี _site/burn_summary.json — รัน node scripts/build_site.js ก่อน'); process.exitCode = 1; return }
    const q = await quotaOk();
    if (!q.ok) { console.log('โควตาไม่พอ:', JSON.stringify(q)); process.exitCode = 1; return }
    await line('/v2/bot/message/push', { to: GROUP, messages: [burnCard(bsum, { site: SITE, test: true })] });
    console.log(`ส่งการ์ดพื้นที่เผาไหม้ทดสอบแล้ว (รอบ ${bsum.p} · สมาชิก ${q.members} คน · โควตาเหลือ ${q.left - q.members})`);
    return;
  }
  if (process.argv.includes('--watch')) {
    if (!TOKEN || !GROUP) { console.log('ต้องตั้ง LINE_TOKEN และ LINE_GROUP_ID'); process.exitCode = 1; return }
    const m = wmsg(null, false, true);
    if (!m) { console.log('ไม่มี _site/watch.json — รัน node scripts/build_site.js ก่อน'); process.exitCode = 1; return }
    const q = await quotaOk();
    if (!q.ok) { console.log('โควตาไม่พอ:', JSON.stringify(q)); process.exitCode = 1; return }
    await line('/v2/bot/message/push', { to: GROUP, messages: [m] });
    console.log(`ส่งการ์ดพื้นที่เฝ้าระวังพิเศษแล้ว (สมาชิก ${q.members} คน · โควตาเหลือ ${q.left - q.members})`);
    return;
  }
  if (process.argv.includes('--daily')) {
    if (!TOKEN || !GROUP) { console.log('ต้องตั้ง LINE_TOKEN และ LINE_GROUP_ID'); process.exitCode = 1; return }
    const q = await quotaOk();
    if (!q.ok) { console.log('โควตาไม่พอ:', JSON.stringify(q)); process.exitCode = 1; return }
    await line('/v2/bot/message/push', { to: GROUP, messages: [msg(null, q, true), wmsg(null, true)].filter(Boolean) });
    console.log(`ส่งสรุปประจำวันแล้ว (สมาชิก ${q.members} คน · โควตาเหลือ ${q.left - q.members})`);
    return;
  }

  // สถานะเดิมจากเว็บ (cache-bust เพราะ Pages แคช ~10 นาที)
  let st = await require('./lib/state').loadState('notify.json', SITE, now);
  const seed = !st || !st.sent;
  st = seed ? { sent: {}, days: {}, log: [] } : st;

  const pts = live.features.filter(f => f.geometry && f.properties && f.properties.full_date);
  const fresh = pts.filter(f => NR.isNew(st, f, idOf) && now - thMs(f.properties.full_date) < MAX_AGE_H * 36e5)
    .sort((a, b) => thMs(a.properties.full_date) - thMs(b.properties.full_date));
  pts.forEach(f => NR.remember(st, f, idOf, now));
  // พื้นที่เฝ้าระวังเป็นพิเศษ (watch.json) — จำใน st.sent ชุดเดียวกัน (unique_id ไม่ซ้ำกับจุดในกลุ่มป่า)
  const wpts = ((wjs && wjs.features) || []).filter(f => f.geometry && f.properties && f.properties.full_date);
  const wfresh = wpts.filter(f => NR.isNew(st, f, idOf) && now - thMs(f.properties.full_date) < MAX_AGE_H * 36e5);
  wpts.forEach(f => NR.remember(st, f, idOf, now));
  const nAll = fresh.length + wfresh.length;
  console.log(`LINE_MODE=${MODE}${TGI ? ' · TG_INVITE ตั้งแล้ว' : ''}`);

  let rec = null;
  const wn = wfresh.length ? { w: wfresh.length } : {};
  if (seed) rec = { why: 'เริ่มเก็บสถานะ (ไม่ส่ง)', n: pts.length + wpts.length };
  else if (!nAll) rec = { why: 'ไม่มีจุดใหม่' };
  else if (MODE === 'daily') rec = { why: MWHY, mode: 'daily', n: fresh.length, ...wn };
  else if (!TOKEN || !GROUP) rec = { why: 'ยังไม่ตั้ง LINE_TOKEN/LINE_GROUP_ID', n: fresh.length, ...wn };
  else if (MAX_DAY > 0 && (st.days[today] || 0) >= MAX_DAY) rec = { why: `ครบ ${MAX_DAY} ครั้งของวันนี้แล้ว`, n: fresh.length, ...wn };
  else try {
    const q = await quotaOk();
    if (!q.ok) rec = { why: qWhy(q), quota: 1, n: fresh.length, ...wn };
    else {
      // การ์ดกลุ่มป่า (ถ้ามีจุดใหม่) + การ์ดพื้นที่เฝ้าระวัง (ถ้ามีจุดใหม่) ใน push เดียว
      await line('/v2/bot/message/push', { to: GROUP, messages: [fresh.length ? msg(fresh, q) : null, wfresh.length ? wmsg(wfresh) : null].filter(Boolean) });
      st.days[today] = (st.days[today] || 0) + 1;
      rec = { ok: 1, n: fresh.length, ...wn, members: q.members, left: q.left };
    }
  } catch (e) { rec = { why: 'ส่งไม่สำเร็จ: ' + e.message, n: fresh.length, ...wn } }

  // สรุปประจำวัน (ข้ามรอบที่เพิ่งส่งแจ้งเตือน · โควตาไม่พอ = ข้ามทั้งวัน · ส่งไม่สำเร็จ = ลองรอบถัดไป)
  let drec = null;
  const tmin = (() => { const d = new Date(now + 7 * 36e5); return d.getUTCHours() * 60 + d.getUTCMinutes() })();
  const d0 = DAILY && DAILY.split(':').reduce((h, m) => +h * 60 + +m);
  if (DAILY && !seed && TOKEN && GROUP && st.daily !== today && tmin >= d0 && tmin < d0 + DAILY_WIN_H * 60 && !(rec && rec.ok)) try {
    const q = await quotaOk();
    if (!q.ok) { drec = { daily: 1, why: qWhy(q) + ' — ข้ามสรุปวันนี้', quota: 1 }; st.daily = today }
    else {
      await line('/v2/bot/message/push', { to: GROUP, messages: [msg(null, q, true), wmsg(null, true)].filter(Boolean) });
      st.daily = today;
      drec = { daily: 1, ok: 1, members: q.members, left: q.left };
    }
  } catch (e) { drec = { daily: 1, why: 'ส่งไม่สำเร็จ: ' + e.message } }

  // พื้นที่เผาไหม้รอบใหม่ (ข้อมูลออกสัปดาห์ละครั้ง) — ครั้งแรกจำรอบไว้เฉยๆ · ส่งไม่สำเร็จ = ลองรอบถัดไป
  let brec = null;
  if (BURN && bsum && bsum.p) {
    const fresh = !st.burn || bsum.p > st.burn, old = now - (Date.UTC(+bsum.d1.slice(0, 4), +bsum.d1.slice(4, 6) - 1, +bsum.d1.slice(6, 8)) + 864e5) > 30 * 864e5;
    if (seed || !st.burn) st.burn = bsum.p;
    else if (!fresh) { }
    else if (bsum.rai < 1 || old) { st.burn = bsum.p; brec = { burn: bsum.p, why: bsum.rai < 1 ? 'รอบใหม่ไม่มีรอยเผาไหม้ (ไม่ส่ง)' : 'รอบเก่ากว่า 30 วัน (ไม่ส่ง)' } }
    else if (!TOKEN || !GROUP) { st.burn = bsum.p; brec = { burn: bsum.p, why: 'ยังไม่ตั้ง LINE_TOKEN/LINE_GROUP_ID' } }
    else if ((rec && rec.ok) || (drec && drec.ok)) { }
    else try {
      const q = await quotaOk();
      if (!q.ok) { st.burn = bsum.p; brec = { burn: bsum.p, why: qWhy(q) + ' — ข้ามรอบนี้', quota: 1 } }
      else { await line('/v2/bot/message/push', { to: GROUP, messages: [burnCard(bsum, { site: SITE })] }); st.burn = bsum.p; brec = { burn: bsum.p, ok: 1, rai: bsum.rai, members: q.members, left: q.left } }
    } catch (e) { brec = { burn: bsum.p, why: 'ส่งไม่สำเร็จ: ' + e.message } }
  }

  // ตรวจการตั้งค่าทุกชั่วโมง (ไม่ส่งข้อความ ไม่เสียโควตา): token ใช้ได้ไหม บอทอยู่ในกลุ่มไหม โควตาเหลือเท่าไร → ดูได้ที่ notify.json ช่อง line
  // F1 (16 พ.ย. 69) ผลตรวจสอบจากหน้างาน — ข้อความตัวอักษร 1 ข้อความ (push แยก นับ 1 ครั้ง × สมาชิก) · LINE_REP=off = ปิด · กติกาเดียวกับ Telegram (st.vf, ≤48 ชม., รอบแรกจำไม่ส่ง)
  let vrec = null;
  try {
    const VM = require('./lib/vfmsg'), rjs = JSON.parse(fs.readFileSync(path.join(OUT, 'reports.json'), 'utf8')), first = !st.vf; st.vf = st.vf || {};
    const nw = VM.fresh(rjs.reports, st.vf, now), REP = false; // ปิดถาวร 20 พ.ย. 69 (ผู้ใช้ขอ — ข้อมูลไฟจะมาจากแบบรับแจ้งเหตุกรมอุทยานฯ) · ยังจำรายงานว่าเห็นแล้ว ไม่ค้างส่งย้อนหลังถ้าเปิดกลับ
    if (first || seed) { for (const r of rjs.reports || []) st.vf[r.id] = r.c; if (nw.length) vrec = { vf: nw.length, why: 'เริ่มเก็บสถานะรายงาน (ไม่ส่ง)' } }
    else if (nw.length) {
      if (!TOKEN || !GROUP || !REP || MODE === 'daily') { nw.forEach(r => { st.vf[r.id] = r.c }); vrec = { vf: nw.length, why: MODE === 'daily' ? MWHY : !REP ? 'ปิดแจ้งผลตรวจสอบจากหน้างานแล้ว' : 'ยังไม่ตั้ง LINE_TOKEN/LINE_GROUP_ID', ...(MODE === 'daily' ? { mode: 'daily' } : {}) } }
      else if (MAX_DAY > 0 && (st.days[today] || 0) >= MAX_DAY) vrec = { vf: nw.length, why: `ครบ ${MAX_DAY} ครั้งของวันนี้แล้ว` };
      else try {
        const q = await quotaOk();
        if (!q.ok) vrec = { vf: nw.length, why: qWhy(q), quota: 1 };
        else { const cs = (b => b ? JSON.parse(b[1]).cs || [] : [])(require('./lib/area').block('fxdata'));
          await line('/v2/bot/message/push', { to: GROUP, messages: [{ type: 'text', text: VM.vfText(nw, { site: SITE, now, html: false, cs, per: 8 }).slice(0, 4900) }] });
          st.days[today] = (st.days[today] || 0) + 1; nw.forEach(r => { st.vf[r.id] = r.c }); vrec = { vf: 1, ok: 1, n: nw.length, members: q.members, left: q.left } }
      } catch (e) { vrec = { vf: 1, why: 'ส่งไม่สำเร็จ: ' + e.message, n: nw.length } }
    }
    for (const k in st.vf) if (now - st.vf[k] > 7 * 864e5) delete st.vf[k];
  } catch (e) { if (e.code !== 'ENOENT') console.log('LINE ผลตรวจสอบ:', e.message) }

  // F3 รายงานประจำเดือน (_site/reports/index.json) — ข้อความตัวอักษร 1 ข้อความ/เดือน (นับโควตา 1 ครั้ง × สมาชิก) · LINE_MREP=off = ปิด · กติกาเดียวกับ Telegram (lib/mrep.js)
  let mrec = null;
  try {
    const MR = require('./lib/mrep'), P = MR.pending(MR.readIndex(OUT), seed ? null : st.mrep, now);
    if (P.seed) { st.mrep = P.latest.id; mrec = { mrep: P.latest.id, why: 'เริ่มเก็บสถานะรายงานประจำเดือน (ไม่ส่ง)' } }
    else if (P.wait) mrec = { mrep: P.latest.id, why: P.wait };
    else if (P.r) {
      if (!TOKEN || !GROUP || MODE === 'daily' || /^(off|0|no)$/i.test(process.env.LINE_MREP || '')) { st.mrep = P.r.id; mrec = { mrep: P.r.id, why: MODE === 'daily' ? MWHY : TOKEN && GROUP ? 'LINE_MREP=off' : 'ยังไม่ตั้ง LINE_TOKEN/LINE_GROUP_ID', ...(MODE === 'daily' ? { mode: 'daily' } : {}) } }
      else try {
        const q = await quotaOk();
        if (!q.ok) mrec = { mrep: P.r.id, why: qWhy(q), quota: 1 };
        else { await line('/v2/bot/message/push', { to: GROUP, messages: [{ type: 'text', text: MR.text(P.r, { site: SITE, html: false }) }] }); st.days[today] = (st.days[today] || 0) + 1; st.mrep = P.r.id; mrec = { mrep: P.r.id, ok: 1, members: q.members, left: q.left } }
      } catch (e) { mrec = { mrep: P.r.id, why: 'ส่งไม่สำเร็จ: ' + e.message } }
    }
  } catch (e) { console.log('LINE รายงานประจำเดือน:', e.message) }

  if (!TOKEN || !GROUP) st.line = { ok: 0, why: `ยังไม่ตั้ง ${!TOKEN ? 'LINE_TOKEN ' : ''}${!GROUP ? 'LINE_GROUP_ID' : ''}`.trim(), at: new Date(now).toISOString() };
  else if (!st.line || !st.line.ok || now - Date.parse(st.line.at) > 36e5) {
    try { const q = await quotaOk(); st.line = { ok: 1, members: q.members, limit: q.limit ?? null, used: q.used ?? null, left: isFinite(q.left) ? q.left : null, pushes_left: isFinite(q.left) ? Math.max(0, Math.floor(q.left / q.members)) : null, mode: MODE, at: new Date(now).toISOString() } }
    catch (e) { st.line = { ok: 0, why: e.message.slice(0, 200), at: new Date(now).toISOString() } }
  }
  // บันทึก: รายการที่ไม่ได้ส่งด้วยเหตุเดียวกับรายการบนสุด (เช่น "ไม่มีจุดใหม่" ทุก 5 นาที) รวมเป็นรายการเดียว — x = จำนวนรอบ, t0 = รอบแรก, t = รอบล่าสุด
  const T = new Date(now).toISOString(), same = (a, b) => { const k = o => JSON.stringify(Object.keys(o).filter(x => !/^(t|t0|x)$/.test(x)).sort().map(x => [x, o[x]])); return k(a) === k(b) };
  const addLog = (lab, r) => { if (!r) return; console.log(lab, JSON.stringify(r)); st.log = st.log || [];
    if (!r.ok && st.log[0] && !st.log[0].ok && same(st.log[0], r)) { st.log[0].t0 = st.log[0].t0 || st.log[0].t; st.log[0].t = T; st.log[0].x = (st.log[0].x || 1) + 1 }
    else st.log = [{ t: T, ...r }, ...st.log].slice(0, 50) };
  addLog('LINE:', rec); addLog('LINE สรุปประจำวัน:', drec); addLog('LINE พื้นที่เผาไหม้:', brec); addLog('LINE ผลตรวจสอบ:', vrec); addLog('LINE รายงานประจำเดือน:', mrec);
  // ผลรอบล่าสุดทุกช่อง (ดูได้ทันทีว่าทำไมรอบนี้ไม่ส่ง) — null = ไม่มีอะไรต้องส่งในช่องนั้น
  const lw = r => r ? (r.ok ? 'ส่งแล้ว' : r.why) : null;
  st.last = { t: T, mode: MODE, alert: lw(rec), daily: lw(drec) || (st.daily === today ? 'ส่งแล้ววันนี้' : DAILY ? `รอเวลา ${DAILY} น.` : 'LINE_DAILY=off'), burn: lw(brec), vf: lw(vrec), mrep: lw(mrec) };
  for (const k in st.sent) if (now - st.sent[k] > KEEP_H * 36e5) delete st.sent[k];
  NR.prune(st, now, KEEP_H);
  for (const d in st.days) if (d < thDate(now - 7 * 864e5)) delete st.days[d];
  st.updated = new Date(now).toISOString();
  fs.writeFileSync(path.join(OUT, 'notify.json'), JSON.stringify(st));
})();
