// ดึงระดับอันตรายไฟป่า FWI/FFMC ของ FDRS กรมอุทยานฯ (www2.dnp.go.th) จากเครื่องผู้ดูแลแล้ว push ขึ้น GitHub
// ประวัติ: 15 พ.ย. 69 เริ่มใช้ดึง TFDRS กรมป่าไม้ (ตอบ 403 challenge กับเครื่อง GitHub) · 2 ธ.ค. 69 ผู้ใช้สั่ง "ใช้ FDRS กรมอุทยานฯ แทน TFDRS ทั้งหมด"
//   แต่เว็บกรมอุทยานฯ ก็ไม่ตอบเครื่องของ GitHub (หมดเวลาทุกครั้ง — น่าจะกันการเข้าจากต่างประเทศ) → ดึงจากเครื่องผู้ดูแลเหมือนเดิม (ไม่เลี่ยงการกัน)
//   Task Scheduler "fire-map FWI" (scripts/install_fwi_task.ps1) เรียกสคริปต์นี้หลายรอบต่อวันหลังต้นทางออก (~07:20 น.)
// ทำงานใน "โคลนแยก" .fwi-local/repo ในโฟลเดอร์โปรเจกต์ (ignore ไว้) — ไม่แตะไฟล์งานของผู้ใช้ (ไม่ชนกับไฟล์ที่กำลังแก้/ยังไม่ commit)
//   1) fetch + reset --hard origin/main
//   2) node scripts/sync_dnpfwi.js (ถอดภาพ JPEG ด้วย Chrome ของเครื่อง · ไม่มีรอบใหม่ = จบ ไม่ push)
//   3) ได้รอบใหม่ → commit data/dfr เข้า main (pull --rebase ลองใหม่ 5 ครั้ง) → push = workflow site เผยแพร่เอง (trigger push)
//   1b) EWS กรมทรัพยากรน้ำ (12 ธ.ค. 69 ผู้ใช้สั่ง "ดึงจากเครื่องผม" — ews.dwr.go.th ไม่ตอบเครื่อง GitHub/Cloudflare) → data/rvr/ews.json commit+push แยก
//       (ล้ม = บันทึกใน log แล้วทำ FWI ต่อ) · push แล้ว site → wx_check เห็นไฟล์ใหม่กว่า index → wx sync_rvr รวมเข้าชั้นระดับน้ำ
//   4) สถานะรอบล่าสุด {at, ok, run, msg} → data/dfr/local_status.json (push เมื่อได้รอบใหม่/ผลเปลี่ยน/เก่ากว่า 20 ชม.) → กล่องบนเว็บ + health
// บันทึก .fwi-local/fwi_local.log (ตัดเหลือ ~200 บรรทัด) · ใช้ credential ของ Git Credential Manager ที่ล็อกอินไว้แล้ว
// ใช้: node scripts/fwi_local.js [--force]   (env FWI_DIR เปลี่ยนโฟลเดอร์, FWI_NO_PUSH=1 ทดสอบไม่ push)
const fs = require('fs'), path = require('path'), cp = require('child_process'), { pickErr } = require('./lib/dnpca');
const DIR = process.env.FWI_DIR || path.join(__dirname, '..', '.fwi-local'); // อยู่ใน .gitignore
const REPO = 'https://github.com/takiang71/fire-map-dpky.git', R = path.join(DIR, 'repo'), LOG = path.join(DIR, 'fwi_local.log');
const FORCE = process.argv.includes('--force'), NOPUSH = process.env.FWI_NO_PUSH === '1';
const HERE = path.join(__dirname, '..'); // โฟลเดอร์งานของผู้ใช้ — อ่านแค่ชื่อ/อีเมล git
fs.mkdirSync(DIR, { recursive: true });
const stamp = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 19).replace('T', ' ');
const log = (...a) => { const s = `[${stamp()}] ${a.join(' ')}`; console.log(s); fs.appendFileSync(LOG, s + '\n') };
// Task Scheduler อาจไม่มี git ใน PATH → ใช้ที่ติดตั้งมาตรฐานถ้ามี
const GIT = ['C:\\Program Files\\Git\\cmd\\git.exe', 'C:\\Program Files (x86)\\Git\\cmd\\git.exe'].find(p => fs.existsSync(p)) || 'git';
// 18 พ.ย. 69: รอบ 14:40 ค้างแล้วถูก Task Scheduler ตัดที่ 20 นาที ทิ้ง .git/index.lock → ทุกรอบหลังจากนั้นล้ม "index.lock: File exists"
//   จึงจำกัดเวลา git (4 นาที/คำสั่ง) + sync (10 นาที) ให้จบเองก่อนถูกตัด และลบไฟล์ล็อกที่เก่ากว่า 25 นาทีตอนเริ่ม (เกินเวลาสูงสุดของงาน = ค้างแน่นอน)
const GIT_TO = 4 * 60e3, SYNC_TO = 10 * 60e3, STALE = 25 * 60e3;
function git(args, o = {}) {
  const r = cp.spawnSync(GIT, args, { cwd: o.cwd || R, encoding: o.buf ? 'buffer' : 'utf8', maxBuffer: 64 << 20, timeout: GIT_TO, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  if (r.status !== 0 && !o.ok) throw new Error('git ' + args.join(' ') + ' ล้ม: ' + (r.error ? r.error.message + ' ' : '') + String(r.stderr || '').trim().slice(0, 300));
  return o.buf ? r.stdout : String(r.stdout || '').trim();
}
// push commit ใน main (pull --rebase ลองใหม่ 5 ครั้ง) → true = สำเร็จ
async function pushMain() {
  for (let i = 1; i <= 5; i++) {
    try { git(['pull', '-q', '--rebase', 'origin', 'main']); git(['push', '-q', 'origin', 'HEAD:main']); return true }
    catch (e) { log('push main ไม่สำเร็จ ลองใหม่', i, e.message.slice(0, 120)); await new Promise(r => setTimeout(r, i * 5e3)) }
  }
  log('push main ไม่สำเร็จ'); return false;
}
// ลบไฟล์ล็อกของ git ที่ค้าง (index.lock, shallow.lock, HEAD.lock, refs/**.lock …) — คืนรายชื่อที่ลบ
function clearStaleLocks(gd, now = Date.now()) {
  const out = [];
  const walk = d => {
    let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }) } catch (e) { return }
    for (const e of es) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'objects') walk(p) }
      else if (e.name.endsWith('.lock')) { try { if (now - fs.statSync(p).mtimeMs > STALE) { fs.rmSync(p, { force: true }); out.push(path.relative(gd, p)) } } catch (er) { } }
    }
  };
  walk(gd); return out;
}
// 1b) EWS → data/rvr/ews.json {at, src, n, r} (รูปแบบเดียวกับ Worker GET /ews) · คืนข้อความผล
async function ewsStep() {
  const V = require(path.join(R, 'scripts', 'lib', 'rvr.js')), a = await V.ewsFetch(undefined, 60e3), r = V.ewsPick(a);
  if (r.length < 3) throw new Error('ได้สถานีวัดระดับน้ำในกรอบเพียง ' + r.length + ' แห่ง');
  const f = path.join(R, 'data', 'rvr', 'ews.json'); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ at: new Date().toISOString(), src: 'ews.dwr.go.th (เครื่องผู้ดูแล scripts/fwi_local.js)', n: a.length, r }));
  if (NOPUSH) return 'EWS ' + r.length + ' สถานี (FWI_NO_PUSH=1 ไม่ push)';
  git(['add', 'data/rvr/ews.json']);
  git(['commit', '-qm', `rvr: EWS กรมทรัพยากรน้ำ ${r.length} สถานี (ดึงจากเครื่องผู้ดูแล — ต้นทางไม่ตอบเครื่อง GitHub)`]);
  if (!await pushMain()) throw new Error('push data/rvr/ews.json ไม่สำเร็จ');
  return 'EWS ' + r.length + ' สถานี push แล้ว';
}
function cfg(k) { try { return git(['config', k], { cwd: HERE }) } catch (e) { return '' } }
(async () => {
  log('เริ่ม' + (FORCE ? ' (--force)' : ''));
  // 1) โคลนแยก
  if (!fs.existsSync(path.join(R, '.git'))) { log('โคลน', REPO); git(['clone', '-q', '--depth', '20', '--branch', 'main', REPO, R], { cwd: DIR }) }
  const gone = clearStaleLocks(path.join(R, '.git'));
  if (gone.length) log('ลบไฟล์ล็อก git ที่ค้าง:', gone.join(', '));
  const name = cfg('user.name') || 'takiang71', mail = cfg('user.email');
  git(['config', 'user.name', name]); if (mail) git(['config', 'user.email', mail]);
  git(['config', 'core.autocrlf', 'false']);
  git(['fetch', '-q', 'origin', 'main']); git(['reset', '-q', '--hard', 'origin/main']);
  try { log(await ewsStep()) }
  catch (e) { log('EWS ล้ม:', (e.cause && e.cause.code) || e.message); try { git(['reset', '-q', '--hard', 'origin/main']) } catch (x) { } }
  const IX = path.join(R, 'data', 'dfr', 'index.json'), rd = p => { try { return fs.readFileSync(p, 'utf8') } catch (e) { return '' } };
  const before = rd(IX);
  // 2) ดึงจาก FDRS กรมอุทยานฯ
  const s = cp.spawnSync(process.execPath, [path.join(R, 'scripts', 'sync_dnpfwi.js'), ...(FORCE ? ['--force'] : [])], { cwd: R, encoding: 'utf8', timeout: SYNC_TO });
  if (s.error) log('sync_dnpfwi หยุด:', s.error.message);
  const out = (String(s.stdout || '') + String(s.stderr || '')).trim().split('\n').filter(Boolean);
  out.slice(-8).forEach(l => log('  ' + l));
  const after = rd(IX), changed = s.status === 0 && after !== before;
  let run = null; try { run = JSON.parse(after).run } catch (e) { }
  const SF = path.join(R, 'data', 'dfr', 'local_status.json');
  let prev = null; try { prev = JSON.parse(fs.readFileSync(SF, 'utf8')) } catch (e) { }
  const st = { at: new Date().toISOString(), ok: s.status === 0 ? 1 : 0, run, msg: s.status !== 0 ? 'ดึงจากเว็บกรมอุทยานฯ ไม่สำเร็จ — ' + (s.error ? 'ใช้เวลานานเกินกำหนด' : pickErr(out) || 'exit ' + s.status).slice(0, 180) : changed ? 'ได้รอบใหม่ ' + run : 'ไม่มีรอบใหม่ (รอบล่าสุด ' + run + ')' };
  const stNeed = changed || !prev || prev.ok !== st.ok || Date.now() - Date.parse(prev.at) > 20 * 36e5;
  if (stNeed) { fs.mkdirSync(path.dirname(SF), { recursive: true }); fs.writeFileSync(SF, JSON.stringify(st)) }
  if (s.status !== 0) log('sync_dnpfwi ล้ม (exit ' + s.status + ')');
  if (!changed) {
    if (s.status === 0) log('ไม่มีรอบใหม่');
    if (stNeed && !NOPUSH) {
      git(['add', 'data/dfr/local_status.json']);
      git(['commit', '-qm', `fwi: สถานะเครื่องผู้ดูแล ${st.ok ? 'สำเร็จ' : 'ล้มเหลว'} (${run || '-'})`]);
      if (await pushMain()) log('push สถานะเครื่องผู้ดูแลแล้ว'); else process.exitCode = 1;
    }
    if (s.status !== 0) process.exitCode = 1;
    return;
  }
  if (NOPUSH) { log('FWI_NO_PUSH=1 — ได้รอบ', run, 'แต่ไม่ push'); return }
  // 3) data/dfr → main
  git(['add', 'data/dfr']);
  git(['commit', '-qm', `fwi: FDRS กรมอุทยานฯ รอบ ${run} (ดึงจากเครื่องผู้ดูแล — ต้นทางไม่ตอบเครื่อง GitHub)`]);
  if (!await pushMain()) { process.exitCode = 1; return }
  log('push รอบ', run, 'เข้า main แล้ว (site เผยแพร่เองจาก push)');
})().catch(e => { log('ผิดพลาด:', e.message); process.exitCode = 1 })
  .finally(() => { try { const L = fs.readFileSync(LOG, 'utf8').split('\n'); if (L.length > 400) fs.writeFileSync(LOG, L.slice(-200).join('\n')) } catch (e) { } });
