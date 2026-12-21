// รันชุดทดสอบหน่วยใน Actions (site.yml / sync.yml): แสดงผลแบบ spec ตามปกติ และถ้ามีเทสต์ล้ม
// พิมพ์ ::error ของแต่ละเทสต์ที่ล้ม + ข้อความ error บรรทัดแรก → เป็น annotation ที่อ่านได้ผ่าน API สาธารณะ/หน้ารายการรอบ
// โดยไม่ต้องล็อกอินเปิด log (15 พ.ย. 69 — เทสต์ล้มบน Node 22 ของ Actions แต่ผ่านบนเครื่อง ไล่หาไม่ได้เพราะ log ต้องล็อกอิน)
// ใช้ในเครื่องได้เหมือน node --test test/ :  node scripts/unit_ci.js   (exit code เดียวกับ node --test)
// --cache <ไฟล์> (site.yml ทุก 5 นาที — 21 ธ.ค. 69): โค้ด/ข้อมูลใน commit เหมือนรอบที่ผ่านล่าสุด (git tree เดียวกัน + Node รุ่นเดียวกัน)
//   และผ่านมาไม่เกิน 6 ชม. = ข้ามการรัน (ผลเดิม = ผ่าน) · เดิมรันทุกรอบ ~28 วิ ก่อนขั้นสร้างเว็บ/แจ้งเตือน ทำให้แจ้งเตือนช้า
//   ล้มรอบก่อน = รันใหม่เสมอ · 6 ชม. กันเทสต์ที่ผลขึ้นกับวันที่
'use strict';
const { spawnSync } = require('child_process'), path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..'), MAX_AGE = 6 * 3600e3;
const ci = process.argv.indexOf('--cache'), CACHE = ci > 0 ? process.argv[ci + 1] : null;
function treeKey() {
  const t = spawnSync('git', ['rev-parse', 'HEAD^{tree}'], { encoding: 'utf8', cwd: ROOT });
  if (t.status !== 0) return null;
  const d = spawnSync('git', ['status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8', cwd: ROOT });
  if (d.status !== 0 || d.stdout.trim()) return null; /* มีไฟล์ที่แก้แต่ยังไม่ commit = ไม่ใช้ผลเดิม */
  return t.stdout.trim() + '|' + process.version;
}
function skip(key, now = Date.now()) {
  if (!CACHE || !key) return false;
  try { const p = JSON.parse(fs.readFileSync(CACHE, 'utf8')); return p.key === key && p.ok === true && now - Date.parse(p.at) >= 0 && now - Date.parse(p.at) < MAX_AGE } catch (e) { return false }
}
module.exports = { treeKey, skip, MAX_AGE };
if (require.main !== module) return;
const KEY = CACHE ? treeKey() : null;
if (skip(KEY)) { console.log('ชุดทดสอบหน่วย: ข้าม — โค้ดเหมือนรอบที่ผ่านล่าสุด (' + JSON.parse(fs.readFileSync(CACHE, 'utf8')).at + ')'); return }
const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'test/'], { encoding: 'utf8', cwd: path.join(__dirname, '..'), maxBuffer: 64 << 20 });
const out = (r.stdout || '') + (r.stderr || '');
process.stdout.write(out);
const code = r.status === null ? 1 : r.status;
if (code !== 0) {
  const L = out.split(/\r?\n/), bad = new Map();
  L.forEach((l, i) => {
    if (!/^\s*✖/.test(l) || /failing tests/.test(l)) return;
    const name = l.trim().replace(/\s*\(\d[\d.]*ms\)$/, '');
    const msg = L.slice(i + 1, i + 8).map(x => x.trim()).find(x => /Error|expected|pending|rejection|still|ไม่/.test(x)) || '';
    if (!bad.has(name) || (!bad.get(name) && msg)) bad.set(name, msg);
  });
  const esc = s => s.replace(/%/g, '%25').replace(/[\r\n]+/g, ' ').slice(0, 400);
  for (const [n, m] of [...bad].slice(0, 8)) console.log('::error title=ชุดทดสอบหน่วยไม่ผ่าน::' + esc(n + (m ? ' — ' + m : '')));
  if (!bad.size) console.log('::error title=ชุดทดสอบหน่วยไม่ผ่าน::exit ' + code + ' · ' + esc(out.slice(-300)));
}
if (CACHE && KEY) try { fs.mkdirSync(path.dirname(CACHE), { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify({ key: KEY, ok: code === 0, at: new Date().toISOString() })) } catch (e) { console.log('เขียน ' + CACHE + ' ไม่ได้: ' + e.message) }
process.exitCode = code;
