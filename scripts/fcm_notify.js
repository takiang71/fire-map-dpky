// แจ้งเตือน Push ของแอป Android (แผนแอป Android เฟส 7) — รันใน site.yml ต่อจาก telegram_notify.js
// topic "hs"   = จุดความร้อนใหม่ในกลุ่มป่า (ชุดเดียวกับกลุ่ม Telegram: รวม ขสป.ดงใหญ่ตั้งแต่ 4 ธ.ค. 69 ป้าย "ไม่นับสถิติ", อายุ ≤12 ชม., near.js กันซ้ำ FIRMS/API ไทย)
// topic "burn" = พื้นที่เผาไหม้รอบใหม่ (≥1 ไร่ ไม่เก่ากว่า 30 วัน — กติกาเดียวกับ Telegram)
// secret FCM_SA = ไฟล์ JSON ของ service account (Firebase → Project settings → Service accounts) · ไม่ตั้ง = บันทึกอย่างเดียว ไม่ส่ง
// สถานะ _site/fcm_notify.json + branch state (site.yml ขั้น save state) · รอบแรก = จำจุดทั้งหมดไม่ส่ง
// ทดสอบ: FCM_NOW (เวลาจำลอง ms) · FCM_API (ปลายทาง FCM) · token_uri ใน FCM_SA · NOTIFY_DIR · STATE_DIR · STATE_RAW='' · SITE_URL
//        FCM_HS=off / FCM_BURN=off ปิดรายช่อง · --test ส่งข้อความทดสอบเข้า topic hs ทันที (ป้าย 🧪 · จุดจริงย้อนหลัง 5 จุด + ดงใหญ่ 1 จุด)
'use strict';
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '..'), OUT = process.env.NOTIFY_DIR ? path.resolve(process.env.NOTIFY_DIR) : path.join(ROOT, '_site');
const SITE = process.env.SITE_URL || 'https://takiang71.github.io/fire-map-dpky/';
const F = require('./lib/fcm'), NR = require('./lib/near');
const MAX_AGE_H = 12, KEEP_H = 72;
const offv = v => /^(off|0|no)$/i.test(v || '');
const satKey = s => { s = String(s == null ? '' : s); return /21/.test(s) ? 'NOAA21' : /20/.test(s) ? 'NOAA20' : /npp|suomi/i.test(s) ? 'SNPP' : s };
const thMs = fd => Date.parse(String(fd).replace(' ', 'T') + '+07:00');
/* idOf เดียวกับ telegram_notify.js */
const idOf = f => { const p = f.properties, [lo, la] = f.geometry.coordinates; return String(p.unique_id || `${p.full_date}|${la.toFixed(4)}|${lo.toFixed(4)}|${satKey(p.satellite_name)}`) };

(async () => {
  const now = +process.env.FCM_NOW || Date.now();
  const { excluded, DYS, AREAS, burnLab } = await import(pathToFileURL(path.join(ROOT, 'worker', 'line-webhook.mjs')).href);
  const arS = (k, p) => p && excluded(p) ? DYS + ' (ไม่นับสถิติ)' : (AREAS.find(a => a.k === k) || {}).s || 'นอกเขตอนุรักษ์';
  let sa = null, why = '';
  try { sa = F.parseSa(process.env.FCM_SA) } catch (e) { why = e.message }
  if (!sa && !why) why = 'ยังไม่ตั้ง FCM_SA';
  let tok = null, res = null;
  /* res = ผลการเรียก FCM ครั้งล่าสุดของรอบนี้ → st.fcm (health.js แจ้งผู้ดูแลเมื่อ ok:0 ต่อเนื่อง 1 ชม.) */
  const call = async (topic, d, check) => { try { const r = await F.send(sa, topic, d, { tok, now, check }); tok = r.tok; res = { ok: 1 }; return r.id } catch (e) { res = { ok: 0, why: e.message.slice(0, 300) }; throw e } };
  const push = (topic, d) => call(topic, d, false);

  if (process.argv.includes('--test')) {
    if (!sa) { console.error('❌ ' + why); process.exit(1) }
    /* จุดจริงล่าสุด 5 จุด + ดงใหญ่ล่าสุด 1 จุด จาก adata (แบบเดียวกับ --test-push ของ LINE/Telegram) ให้เห็นป้าย "ไม่นับสถิติ" (4 ธ.ค. 69) */
    const { block } = require('./lib/area'), j = JSON.parse(block('adata')[1]), iso = d => new Date(d * 864e5).toISOString().slice(0, 10);
    const all = j.r.map(r => { const [tb, am] = String(j.tm[r[8]]).split('|'); return { type: 'Feature', geometry: { type: 'Point', coordinates: [r[3] / 1e5, r[2] / 1e5] },
      properties: { full_date: `${iso(r[0])} ${String(r[1]).padStart(4, '0').replace(/(..)$/, ':$1')}:00`, satellite_name: j.sat[r[4]], subdistrict_name_th: tb, district_name_th: am || j.am[r[7]], _ar: j.ar[r[9]], _st: j.st[r[10]] } } });
    const ex = all.filter(f => !excluded(f.properties) && f.properties._ar !== 'นอกพื้นที่อนุรักษ์').slice(-5).concat(all.filter(f => excluded(f.properties)).slice(-1));
    const d = F.hsMsg(ex, { site: SITE, arS });
    const id = await push('hs', { ...d, t: '🧪 ทดสอบ · ' + d.t.replace(/^🔥 /, '') });
    console.log('ส่งข้อความทดสอบเข้า topic hs แล้ว: ' + id); return;
  }

  let live;
  try { live = JSON.parse(fs.readFileSync(path.join(OUT, 'live.json'), 'utf8')) } catch (e) { console.log('ไม่มี live.json — ข้าม'); return }
  let bsum = null;
  try { bsum = JSON.parse(fs.readFileSync(path.join(OUT, 'burn_summary.json'), 'utf8')) } catch (e) { }

  let st = await require('./lib/state').loadState('fcm_notify.json', SITE, now);
  const seed = !st || !st.sent;
  st = seed ? { sent: {}, log: [] } : st;
  const log = rec => { st.log = [{ t: new Date(now).toISOString(), ...rec }, ...(st.log || [])].slice(0, 50); console.log('FCM:', JSON.stringify(rec)) };

  const all48 = live.features.filter(f => f.geometry && f.properties && f.properties.full_date);
  const fresh = all48.filter(f => NR.isNew(st, f, idOf) && now - thMs(f.properties.full_date) < MAX_AGE_H * 36e5)
    .sort((a, b) => thMs(a.properties.full_date) - thMs(b.properties.full_date));
  all48.forEach(f => NR.remember(st, f, idOf, now));
  if (seed) log({ why: 'เริ่มเก็บสถานะ (ไม่ส่ง)', n: all48.length });
  else if (fresh.length) {
    if (offv(process.env.FCM_HS)) log({ n: fresh.length, why: 'FCM_HS=off' });
    else if (!sa) log({ n: fresh.length, why });
    else try { log({ ok: 1, n: fresh.length, id: await push('hs', F.hsMsg(fresh, { site: SITE, arS })) }) } catch (e) { log({ n: fresh.length, why: 'ส่งไม่สำเร็จ: ' + e.message.slice(0, 300) }) }
  } else console.log('FCM: ไม่มีจุดใหม่');

  if (bsum && bsum.p && !offv(process.env.FCM_BURN)) {
    const nw = !st.burn || bsum.p > st.burn, old = now - (Date.UTC(+bsum.d1.slice(0, 4), +bsum.d1.slice(4, 6) - 1, +bsum.d1.slice(6, 8)) + 864e5) > 30 * 864e5;
    if (seed || !st.burn) st.burn = bsum.p;
    else if (!nw) { }
    else if (bsum.rai < 1 || old) { st.burn = bsum.p; log({ burn: bsum.p, why: bsum.rai < 1 ? 'รอบใหม่ไม่มีรอยเผาไหม้ (ไม่ส่ง)' : 'รอบเก่ากว่า 30 วัน (ไม่ส่ง)' }) }
    else if (!sa) { st.burn = bsum.p; log({ burn: bsum.p, why }) }
    else try { log({ burn: bsum.p, ok: 1, id: await push('burn', F.burnMsg(bsum, { site: SITE, lab: (() => { try { return burnLab(bsum) } catch (e) { return bsum.p } })() })) }); st.burn = bsum.p } catch (e) { log({ burn: bsum.p, why: 'ส่งไม่สำเร็จ: ' + e.message.slice(0, 300) }) }
  }

  /* ตรวจรายชั่วโมงแม้ไม่มีอะไรส่ง (validate_only — ไม่ถึงเครื่องใด): กุญแจถูกเพิกถอน/ปิด FCM API/ลบโปรเจกต์ จะรู้ก่อนถึงฤดูไฟ
     ทำเมื่อ: รอบนี้ยังไม่ได้เรียก FCM และ (ไม่เคยตรวจ / ครั้งก่อนไม่ผ่าน / เกิน 1 ชม.) */
  const prev = st.fcm || {}, iso = new Date(now).toISOString();
  if (sa && !res && (prev.ok !== 1 || !(now - Date.parse(prev.chk) < 36e5))) try { await call('hs', { t: 'ตรวจระบบ', b: '', u: SITE, c: 'hs' }, true) } catch (e) { console.log('FCM ตรวจรายชั่วโมงไม่ผ่าน:', e.message) }
  /* ไม่ตั้ง secret = ปิดไว้ (ไม่ใช่ปัญหา) · ตั้งแต่อ่านไม่ได้ = ล้ม */
  if (!sa && !process.env.FCM_SA) st.fcm = { off: 1, why, at: iso };
  else if (!sa) st.fcm = { ok: 0, why, since: prev.ok === 0 && prev.since ? prev.since : iso, at: iso };
  else if (!res) st.fcm = { ...prev, project: sa.project_id, at: iso };
  else if (res.ok) st.fcm = { ok: 1, project: sa.project_id, at: iso, chk: iso };
  else st.fcm = { ok: 0, why: res.why, since: prev.ok === 0 && prev.since ? prev.since : iso, project: sa.project_id, at: iso, chk: iso };
  for (const k in st.sent) if (now - st.sent[k] > KEEP_H * 36e5) delete st.sent[k];
  NR.prune(st, now, KEEP_H);
  st.updated = new Date(now).toISOString();
  if (fs.existsSync(OUT)) fs.writeFileSync(path.join(OUT, 'fcm_notify.json'), JSON.stringify(st));
})().catch(e => { console.error('FCM:', e.message); process.exitCode = 1 });
