// โหลด ICESat-2 ATL08 (ความสูงพื้นดิน/เรือนยอดจาก Lidar) เฉพาะกรอบกลุ่มป่า ไว้ตรวจ GEM-15 — รันมือ ใช้ภายใน ไม่ขึ้นเว็บ
// ให้ NASA Harmony ตัดกรอบพื้นที่ + ตัวแปรให้ก่อน (ไฟล์เต็มรวม ~32 GB)
//   node scripts/icesat2_get.js --list    นับไฟล์ต้นทาง (ไม่ใช้ token)
//   node scripts/icesat2_get.js --check   ตรวจว่า token ใช้ได้
//   node scripts/icesat2_get.js --test    โหลดตัวอย่าง 1 ไฟล์
//   node scripts/icesat2_get.js           โหลดทั้งหมด (หยุดแล้วรันซ้ำ = ทำต่อจากเดิม)
//   ตัวเลือก: --out <โฟลเดอร์> (เดิม D:/cache/icesat2) · --new = สั่งงานใหม่ ไม่ต่องานเดิม
// token: env EARTHDATA_TOKEN หรือไฟล์ earthdata_token.txt ในโฟลเดอร์ผู้ใช้ (นอก repo) — ไม่พิมพ์ออกจอ ส่งไปเฉพาะโฮสต์ Harmony
const fs = require('fs'), path = require('path'), os = require('os');
const { consFeatures, watchFeatures, pool } = require('./lib/gem15');

const ROOT = path.join(__dirname, '..');
const CMR = process.env.CMR_BASE || 'https://cmr.earthdata.nasa.gov';
const HARMONY = process.env.HARMONY_BASE || 'https://harmony.earthdata.nasa.gov'; /* เปลี่ยนได้เฉพาะในเทสต์ */
const COLL = 'C3565574177-NSIDC_CPRD'; /* ATL08 รุ่น 007 */
const TOKEN_FILE = path.join(os.homedir(), 'earthdata_token.txt');
const BEAMS = ['gt1l', 'gt1r', 'gt2l', 'gt2r', 'gt3l', 'gt3r'];
const SEG = ['latitude', 'longitude', 'delta_time', 'night_flag', 'cloud_flag_atm', 'segment_watermask', 'dem_h', 'h_dif_ref', 'sigma_h',
  'terrain/h_te_best_fit', 'terrain/h_te_median', 'terrain/h_te_uncertainty', 'terrain/n_te_photons', 'terrain/terrain_slope', 'terrain/te_quality_score',
  'canopy/h_canopy', 'canopy/h_mean_canopy', 'canopy/h_median_canopy', 'canopy/h_canopy_uncertainty', 'canopy/n_ca_photons', 'canopy/n_toc_photons', 'canopy/segment_cover', 'canopy/can_quality_score'];
const VARS = BEAMS.flatMap(b => SEG.map(s => `${b}/land_segments/${s}`)).concat('orbit_info/sc_orient');
const wait = ms => new Promise(r => setTimeout(r, ms));

// กรอบแนวเขตจริง + เผื่อ buf องศา (0.04 ≈ 4 กม. เท่าชุด dem15) → [ตะวันตก, ใต้, ตะวันออก, เหนือ]
function box(buf = 0.04) {
  const b = [180, 90, -180, -90];
  for (const f of consFeatures(ROOT).concat(watchFeatures(ROOT))) for (const r of f.rings) for (const [x, y] of r) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y) }
  return [b[0] - buf, b[1] - buf, b[2] + buf, b[3] + buf].map(v => +v.toFixed(3));
}

function token() {
  let t = process.env.EARTHDATA_TOKEN;
  if (!t) try { const b = fs.readFileSync(TOKEN_FILE); t = b[0] === 0xff && b[1] === 0xfe ? b.toString('utf16le') : b.toString('utf8') } catch (e) { throw Error('ไม่พบ token — วางไว้ในไฟล์ ' + TOKEN_FILE) }
  t = t.replace(/^\uFEFF/, '').trim().replace(/^Bearer\s+/i, '');
  if (!/^[\w.~+/=-]{20,}$/.test(t)) throw Error('token ในไฟล์รูปแบบไม่ถูกต้อง (ต้องเป็นข้อความยาวบรรทัดเดียว ไม่มีช่องว่าง)');
  return t;
}

// เรียก Harmony ตาม redirect เอง เพื่อไม่ให้ token หลุดไปโฮสต์อื่น (ไฟล์ผลลัพธ์อาจชี้ไปที่เก็บของ AWS ที่เซ็นชื่อไว้แล้ว)
async function call(url, tk, opt = {}, ms = 60e3) {
  let o = { ...opt }, u = new URL(url, HARMONY);
  for (let i = 0; i < 6; i++) {
    const own = u.origin === new URL(HARMONY).origin;
    const r = await fetch(u, { ...o, redirect: 'manual', headers: own ? { Authorization: 'Bearer ' + tk } : {}, signal: AbortSignal.timeout(ms) });
    if (r.status < 300 || r.status >= 400) {
      if (r.status === 401) throw Object.assign(Error('NASA ไม่รับ token (401) — หมดอายุหรือคัดลอกไม่ครบ ให้สร้างใหม่'), { fatal: true });
      if (!r.ok) throw Object.assign(Error(`HTTP ${r.status} ${(await r.text()).slice(0, 300)}`), { fatal: r.status >= 400 && r.status < 500 && r.status !== 429 });
      return r;
    }
    u = new URL(r.headers.get('location'), u);
    if (u.hostname === 'urs.earthdata.nasa.gov') throw Object.assign(Error('NASA ส่งกลับไปหน้าเข้าสู่ระบบ — token ใช้ไม่ได้ หรือยังไม่ได้อนุญาตแอปในบัญชี Earthdata'), { fatal: true });
    if (r.status !== 307 && r.status !== 308) o = {};
  }
  throw Error('redirect วนเกินไป');
}
async function retry(fn, n = 4, gap = 3000) {
  for (let k = 1; ; k++) try { return await fn() } catch (e) { if (e.fatal || k >= n) throw e; await wait(gap * k) }
}

async function list(b) {
  const r = await fetch(`${CMR}/search/granules.json?collection_concept_id=${COLL}&bounding_box=${b}&page_size=2000`, { signal: AbortSignal.timeout(60e3) });
  if (!r.ok) throw Error('CMR HTTP ' + r.status);
  const E = (await r.json()).feed.entry;
  return { n: E.length, mb: E.reduce((s, e) => s + (+e.granule_size || 0), 0), d0: E.length ? E[0].time_start.slice(0, 10) : '', d1: E.length ? E[E.length - 1].time_start.slice(0, 10) : '' };
}

async function submit(b, tk, max) {
  const f = new FormData();
  f.append('subset', `lat(${b[1]}:${b[3]})`); f.append('subset', `lon(${b[0]}:${b[2]})`);
  f.append('variable', VARS.join(','));
  f.append('forceAsync', 'true'); f.append('skipPreview', 'true'); f.append('ignoreErrors', 'true');
  if (max) f.append('maxResults', String(max));
  /* ไม่ลองซ้ำ: คำขอที่หลุดกลางทางอาจสร้างงานไปแล้ว */
  const j = await (await call(`/${COLL}/ogc-api-coverages/1.0.0/collections/parameter_vars/coverage/rangeset`, tk, { method: 'POST', body: f }, 120e3)).json();
  if (!j.jobID) throw Error('Harmony ไม่คืนเลขงาน: ' + JSON.stringify(j).slice(0, 300));
  return j.jobID;
}

// token ใช้ได้ไหม: ถามงานที่ไม่มีจริง ได้ 404 = ผ่าน, 401 = ไม่ผ่าน (หน้ารายการงาน /jobs ของ NASA ช้าเกิน 60 วิ)
const check = tk => call('/jobs/00000000-0000-4000-8000-000000000000', tk).catch(e => { if (!/^HTTP 404/.test(e.message)) throw e });

// สถานะงาน + ลิงก์ไฟล์ทุกหน้า
async function job(id, tk) {
  let u = `/jobs/${id}?linktype=https&limit=2000`, J = null; const L = [];
  while (u) {
    const j = await retry(async () => (await call(u, tk)).json()); J = J || j;
    for (const l of j.links || []) if (l.rel === 'data') L.push(l.href);
    u = ((j.links || []).find(l => l.rel === 'next') || {}).href;
  }
  return { st: J.status, pr: J.progress, msg: J.message, err: (J.errors || []).length, warn: (J.warnings || []).length, links: L };
}

const H5 = Buffer.from([0x89, 0x48, 0x44, 0x46, 0x0d, 0x0a, 0x1a, 0x0a]);
const okH5 = f => { try { const d = fs.openSync(f, 'r'), b = Buffer.alloc(8); fs.readSync(d, b, 0, 8, 0); fs.closeSync(d); return b.equals(H5) } catch (e) { return false } };
const nameOf = u => path.basename(decodeURIComponent(new URL(u, HARMONY).pathname)).replace(/[^\w.-]/g, '_');

async function getFile(url, dir, tk) {
  const f = path.join(dir, nameOf(url));
  if (okH5(f)) return 0;
  return retry(async () => {
    const r = await call(url, tk, {}, 180e3), b = Buffer.from(await r.arrayBuffer()), n = +r.headers.get('content-length');
    if (n && !r.headers.get('content-encoding') && n !== b.length) throw Error('ไฟล์มาไม่ครบ ' + nameOf(url));
    if (!b.subarray(0, 8).equals(H5)) throw Error('ไม่ใช่ไฟล์ HDF5: ' + nameOf(url));
    fs.writeFileSync(f + '.part', b); fs.renameSync(f + '.part', f);
    return b.length;
  });
}

async function run({ out, test, fresh, poll = 15e3, log = console.log }) {
  const tk = token(), b = box(), dir = path.join(out, test ? 'test' : 'atl08'), sf = path.join(dir, 'job.json');
  fs.mkdirSync(dir, { recursive: true });
  let S = null; if (!fresh) try { S = JSON.parse(fs.readFileSync(sf, 'utf8')) } catch (e) { /* ยังไม่มีงานเดิม */ }
  if (!S) { S = { id: await submit(b, tk, test ? 1 : 0), box: b, at: new Date().toISOString() }; fs.writeFileSync(sf, JSON.stringify(S)); log('สั่งงานแล้ว', S.id) }
  else log('ทำต่อจากงานเดิม', S.id, '(สั่งใหม่ใช้ --new)');
  const done = new Set(), bad = new Map(); let bytes = 0, J, last = '';
  for (;;) {
    J = await job(S.id, tk);
    /* โหลดไฟล์ที่เสร็จแล้วระหว่างรอ ครั้งละ 4 ไฟล์ */
    await pool(J.links.filter(u => !done.has(u)), 4, async u => { try { bytes += await getFile(u, dir, tk); done.add(u); bad.delete(u) } catch (e) { if (/401|เข้าสู่ระบบ/.test(e.message)) throw e; bad.set(u, e.message) } });
    const s = `NASA ตัดข้อมูล ${J.pr}% · โหลดแล้ว ${done.size} ไฟล์ ${(bytes / 1e6).toFixed(1)} MB`; if (s !== last) log(last = s);
    if (!/^(running|accepted|previewing|running_with_errors)$/.test(J.st)) break;
    await wait(poll);
  }
  log(`สถานะงาน: ${J.st} · ไฟล์ ${done.size}/${J.links.length} · NASA ตัดไม่ได้ ${J.err} ไฟล์ · คำเตือน ${J.warn} ไฟล์ (มักไม่มีข้อมูลในกรอบ) · ที่เก็บ ${dir}`);
  for (const [u, m] of bad) log('โหลดไม่ได้:', nameOf(u), m);
  const ok = /^(successful|complete_with_errors)$/.test(J.st) && !bad.size && done.size > 0;
  if (!ok) log('ยังไม่ครบ:', J.msg || '', '— รันซ้ำเพื่อโหลดต่อ หรือใส่ --new ถ้างานล้มเหลว/หมดอายุ');
  return { ok, n: done.size, bytes, err: J.err };
}

module.exports = { box, token, call, submit, check, job, getFile, run, VARS, nameOf, okH5 };

if (require.main === module) (async () => {
  const A = process.argv.slice(2), has = k => A.includes(k), i = A.indexOf('--out');
  if (has('--list')) { const b = box(), r = await list(b); console.log(`กรอบ ${b} · ATL08 รุ่น 007: ${r.n} ไฟล์ (${r.d0} ถึง ${r.d1}) ไฟล์เต็มรวม ${(r.mb / 1024).toFixed(1)} GB · ขอเฉพาะ ${VARS.length} ตัวแปร`); return }
  if (has('--check')) { await check(token()); console.log('✅ token ใช้ได้'); return }
  const r = await run({ out: i >= 0 ? A[i + 1] : 'D:/cache/icesat2', test: has('--test'), fresh: has('--new') });
  if (!r.ok) process.exitCode = 1;
})().catch(e => { console.error('❌', e.message); process.exitCode = 1 });
