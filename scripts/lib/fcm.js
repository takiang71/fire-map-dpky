// ส่ง Push ของแอป Android ผ่าน Firebase Cloud Messaging (HTTP v1) — แผนแอป Android เฟส 7 (docs/arch/android-app.md)
// ไม่ใช้แพ็กเกจเสริม: เซ็น JWT (RS256) ด้วย service account → แลก access token → POST messages:send เข้า topic
// ข้อความเป็นแบบ data อย่างเดียว {t,b,u,c} ให้แอป (FcmService.java) สร้างการแจ้งเตือนเอง — แตะแล้วเปิดลิงก์ตรง u
'use strict';
const crypto = require('crypto');

const b64u = b => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

/* secret FCM_SA = ไฟล์ JSON ของ service account ทั้งไฟล์ (วางตรง หรือเข้ารหัส base64) */
function parseSa(s) {
  s = String(s || '').trim();
  if (!s) return null;
  let o = null;
  try { o = JSON.parse(s) } catch (e) { try { o = JSON.parse(Buffer.from(s, 'base64').toString('utf8')) } catch (e2) { } }
  if (!o || !o.client_email || !o.private_key || !o.project_id) throw new Error('FCM_SA ไม่ใช่ไฟล์ service account (ต้องมี project_id, client_email, private_key)');
  return o;
}

function jwt(sa, now = Date.now()) {
  const iat = Math.floor(now / 1e3);
  const h = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const c = b64u(JSON.stringify({ iss: sa.client_email, scope: SCOPE, aud: sa.token_uri || 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 }));
  const sig = crypto.sign('RSA-SHA256', Buffer.from(h + '.' + c), sa.private_key);
  return h + '.' + c + '.' + b64u(sig);
}

async function token(sa, { fx = fetch, now = Date.now() } = {}) {
  const r = await fx(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + jwt(sa, now),
    signal: AbortSignal.timeout(20e3),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('ขอ token ไม่สำเร็จ: HTTP ' + r.status + ' ' + [j.error, j.error_description].filter(Boolean).join(' ').slice(0, 160));
  return j.access_token;
}

/* ข้อความ data ต้องเป็นสตริงทั้งหมด · ttl 12 ชม. (เครื่องปิดนานกว่านั้น = ไม่ต้องแจ้งของเก่า) · collapse ตามช่อง */
function message(topic, d) {
  const data = {};
  for (const k of ['t', 'b', 'u', 'c']) if (d[k] != null) data[k] = String(d[k]);
  return { message: { topic, data, android: { priority: 'HIGH', ttl: '43200s', collapse_key: data.c || topic } } };
}

/* check = validate_only (FCM ตรวจกุญแจ/โปรเจกต์/API ที่เปิด/รูปข้อความ โดยไม่ส่งถึงเครื่องใด) — ใช้ตรวจรายชั่วโมงให้ health.js */
async function send(sa, topic, d, { fx = fetch, api = process.env.FCM_API || 'https://fcm.googleapis.com', tok = null, now = Date.now(), check = false } = {}) {
  const at = tok || await token(sa, { fx, now });
  const r = await fx(`${api}/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`, {
    method: 'POST', headers: { authorization: 'Bearer ' + at, 'content-type': 'application/json' },
    body: JSON.stringify(check ? { validate_only: true, ...message(topic, d) } : message(topic, d)), signal: AbortSignal.timeout(20e3),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('FCM HTTP ' + r.status + ' ' + String((j.error && j.error.message) || '').slice(0, 200));
  return { id: j.name || '', tok: at };
}

/* ---------- ข้อความ ---------- */
const SATN = { SNPP: 'Suomi NPP', NOAA20: 'NOAA-20', NOAA21: 'NOAA-21' };
const satKey = s => { s = String(s == null ? '' : s); return /21/.test(s) ? 'NOAA21' : /20/.test(s) ? 'NOAA20' : /npp|suomi/i.test(s) ? 'SNPP' : s };
const thMs = fd => Date.parse(String(fd).replace(' ', 'T') + '+07:00');
const hm = ms => new Date(ms + 7 * 36e5).toISOString().slice(11, 16);

/* ลิงก์ตรงแบบเดียวกับปุ่มของ Telegram/LINE: 1 จุด ?hs= · หลายจุด ?bb=&pts= (≤40 จุด) */
function link(L, site) {
  const c = L.map(f => f.geometry.coordinates), r = v => v.toFixed(4);
  if (c.length === 1) return `${site}?hs=${c[0][1].toFixed(5)},${c[0][0].toFixed(5)}`;
  const x = c.map(p => p[0]), y = c.map(p => p[1]);
  return `${site}?bb=${r(Math.min(...x))},${r(Math.min(...y))},${r(Math.max(...x))},${r(Math.max(...y))}&pts=${c.slice(0, 40).map(p => r(p[1]) + ',' + r(p[0])).join(';')}`;
}

/* จุดความร้อนใหม่: หัว = จำนวน · เนื้อความ = รายพื้นที่ (มากก่อน) + เวลา/ดาวเทียมของจุดล่าสุด · arS(รหัสพื้นที่) = ชื่อย่อ */
function hsMsg(L, { site, arS = k => k || 'นอกเขตอนุรักษ์' }) {
  const g = {};
  for (const f of L) { const n = arS(f.properties._ar, f.properties); g[n] = (g[n] || 0) + 1 }
  const last = L.reduce((a, f) => thMs(f.properties.full_date) > thMs(a.properties.full_date) ? f : a, L[0]);
  const sat = SATN[satKey(last.properties.satellite_name)] || last.properties.satellite_name || '';
  const parts = Object.entries(g).sort((a, b) => b[1] - a[1]).map(([n, v]) => `${n} ${v}`);
  const one = L.length === 1 ? ` · ต.${last.properties.subdistrict_name_th || '-'} อ.${last.properties.district_name_th || '-'}` : '';
  return { t: `🔥 จุดความร้อนใหม่ ${L.length} จุด`, b: `${parts.join(' · ')}${one} · ล่าสุด ${hm(thMs(last.properties.full_date))} น. ${sat}`.trim(), u: link(L, site), c: 'hs' };
}

function burnMsg(bs, { site, lab = bs.p }) {
  const nf = v => Math.round(v).toLocaleString('en-US');
  return { t: `🟫 พื้นที่เผาไหม้ รอบ ${lab}`, b: `${bs.rai > 0 && bs.rai < 1 ? '<1' : nf(bs.rai)} ไร่ · มีจุดความร้อนใกล้ ${bs.rai ? Math.round(bs.hs / bs.rai * 100) : 0}% · สะสมปีงบ ${bs.fy}: ${nf(bs.fy_rai || 0)} ไร่`, u: `${site}?burn=${bs.p}`, c: 'burn' };
}

module.exports = { parseSa, jwt, token, message, send, link, hsMsg, burnMsg, SCOPE };
