// ทดสอบการส่ง Telegram ตอนเครือข่ายล้ม กับ Telegram จริง (8 ธ.ค. 69) — Actions → tg-test → kind=net (ส่งถึงผู้ดูแล TG_ADMIN_ID เท่านั้น)
//   รอบ 1: TG_API = ที่อยู่ที่เชื่อมต่อไม่ได้ → ต้องลองซ้ำ 1 ครั้ง · บันทึก "ส่งไม่สำเร็จ (ลองใหม่รอบถัดไป) … เครือข่าย" · จุดเข้าคิว st.retry
//   รอบ 2: TG_API จริง → ต้องส่งจุดค้างได้ (log retry:1) และล้างคิว
// ใช้โฟลเดอร์ชั่วคราวทั้งหมด (ไม่แตะ _site/tg_notify.json, .state, branch state) · TG_SUBS/สรุป/เผาไหม้/รายงาน = off (ไม่เรียก getUpdates ของบอทจริง)
// จุดที่ใช้ = จุดจริงล่าสุดจาก adata (เวลาเดิม) · TG_NOW = เวลาจุด + 15/20 นาที · ข้อความติดป้าย 🧪 ทดสอบ (TG_TEST=1)
// ใช้: TG_TOKEN=… TG_CHAT_ID=<รหัสแชตผู้ดูแล> node scripts/tg_net_test.js
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), SCRIPT = path.join(__dirname, 'telegram_notify.js');
if (!process.env.TG_TOKEN || !process.env.TG_CHAT_ID) { console.log('ต้องตั้ง TG_TOKEN และ TG_CHAT_ID'); process.exit(1) }
if (/^-/.test(process.env.TG_CHAT_ID.trim()) || /,/.test(process.env.TG_CHAT_ID)) { console.log('TG_CHAT_ID ต้องเป็นแชตส่วนตัวผู้ดูแล 1 ห้อง (ไม่ใช่กลุ่ม)'); process.exit(1) }

const { block } = require('./lib/area'), j = JSON.parse(block('adata')[1]), iso = d => new Date(d * 864e5).toISOString().slice(0, 10);
const r = j.r[j.r.length - 1], [tb, am] = String(j.tm[r[8]]).split('|');
const fd = `${iso(r[0])} ${String(r[1]).padStart(4, '0').replace(/(..)$/, ':$1')}:00`;
const pt = { type: 'Feature', geometry: { type: 'Point', coordinates: [r[3] / 1e5, r[2] / 1e5] },
  properties: { unique_id: 'nettest-' + Date.now(), full_date: fd, satellite_name: j.sat[r[4]], subdistrict_name_th: tb, district_name_th: am || j.am[r[7]], province_name_th: j.pv[r[6]], _ar: j.ar[r[9]], _st: j.st[r[10]] } };
const T0 = Date.parse(fd.replace(' ', 'T') + '+07:00');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tgnet-')), out = path.join(tmp, 'site'), sd = path.join(tmp, 'state');
fs.mkdirSync(out); fs.mkdirSync(sd);
fs.writeFileSync(path.join(out, 'live.json'), JSON.stringify({ type: 'FeatureCollection', features: [pt] }));
try { fs.copyFileSync(path.join(ROOT, '_site', 'summary.json'), path.join(out, 'summary.json')) } catch (e) { }
/* updated ไกลในอนาคต = loadState เลือกไฟล์นี้เสมอ (ไม่ไปใช้สถานะจริงจาก Pages) */
const FUT = '2099-01-01T00:00:00.000Z';
fs.writeFileSync(path.join(sd, 'tg_notify.json'), JSON.stringify({ sent: {}, log: [], tg: { ok: 1, at: new Date(T0).toISOString() }, updated: FUT }));

const run = (now, api) => {
  const p = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8', timeout: 120e3, env: { ...process.env, TG_API: api, NOTIFY_DIR: out, STATE_DIR: sd, STATE_RAW: '', TG_NOW: String(now), TG_TEST: '1',
    TG_NET_WAIT: '2000', TG_SUBS: 'off', TG_DAILY: 'off', TG_BURN: 'off', TG_REP: 'off', TG_MREP: 'off' } });
  console.log((p.stdout || '') + (p.stderr || ''));
  const st = JSON.parse(fs.readFileSync(path.join(out, 'tg_notify.json'), 'utf8'));
  fs.writeFileSync(path.join(sd, 'tg_notify.json'), JSON.stringify({ ...st, updated: FUT }));
  return st;
};
const res = []; const chk = (ok, msg) => { res.push(ok); console.log((ok ? '✅ ' : '❌ ') + msg) };

console.log(`จุดทดสอบ: ${fd} ${pt.properties._ar} (${pt.properties.satellite_name})\n\n===== รอบ 1: เครือข่ายล้ม (TG_API=http://127.0.0.1:59999) =====`);
const s1 = run(T0 + 15 * 6e4, 'http://127.0.0.1:59999'), l1 = s1.log.find(l => l.n && !l.subs) || {};
chk(/ส่งไม่สำเร็จ \(ลองใหม่รอบถัดไป\).*เครือข่าย/.test(l1.why || ''), 'รอบ 1 บันทึก: ' + (l1.why || JSON.stringify(l1)));
chk(!/migrate_to_chat_id/.test(l1.why || ''), 'ไม่มี error ซ้อน migrate_to_chat_id');
chk(!!(s1.retry && s1.retry[pt.properties.unique_id]), 'จุดเข้าคิว st.retry');

console.log('\n===== รอบ 2: เครือข่ายปกติ (Telegram จริง) =====');
const s2 = run(T0 + 20 * 6e4, 'https://api.telegram.org'), l2 = s2.log.find(l => l.n && !l.subs && l.t === new Date(T0 + 20 * 6e4).toISOString()) || {};
chk(l2.ok === 1 && l2.retry === 1, 'รอบ 2 ส่งจุดค้างได้: ' + JSON.stringify(l2));
chk(!s2.retry, 'ล้างคิวแล้ว');
try { fs.rmSync(tmp, { recursive: true, force: true }) } catch (e) { }
console.log(res.every(Boolean) ? '\n✅ ผ่าน — แชตผู้ดูแลควรได้ข้อความ "🧪 ทดสอบ · พบจุดความร้อนใหม่ 1 จุด" 1 ข้อความ' : '\n❌ ไม่ผ่าน');
process.exitCode = res.every(Boolean) ? 0 : 1;
