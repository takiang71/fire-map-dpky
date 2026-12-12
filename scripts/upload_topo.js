#!/usr/bin/env node
// TP อัปโหลดแผนที่ภูมิประเทศ L7018 (ไฟล์จาก scripts/build_topo.js) เข้าฐาน D1 ของ Worker fire-layers (binding TOPODB) — ผู้ดูแลรันเองบนเครื่อง
//   node scripts/upload_topo.js [--file D:\TOPO_L7018\web\topo-l7018.pmtiles] [--api https://fire-layers.takiang71.workers.dev] [--from 0] [--keep]
//   · ถามชื่อผู้ใช้/รหัสผ่านผู้ดูแลตอนรัน (ไม่เก็บลงไฟล์) · ส่งครั้งละ ≤ 40 ไทล์ (D1 ฟรี 50 คำสั่งต่อคำขอ) พร้อมกัน 3 คำขอ
//   · ครั้งแรกลบไทล์เดิมทั้งหมดก่อน (กันไทล์เก่าค้างนอกแนวเขตใหม่) — --keep ไม่ลบ · ขาดกลางทางให้รันต่อด้วย --from <ลำดับที่บอกไว้> (ไม่ลบ)
//   · จบแล้วนับจำนวนใน D1 + สุ่มดึง 8 ไทล์ผ่าน /topo เทียบไบต์กับไฟล์
//   · ไฟล์ L7018 เป็นลิขสิทธิ์กรมแผนที่ทหาร — ห้าม commit (.gitignore *.pmtiles)
'use strict';
const fs = require('fs'), readline = require('readline');
const { pmEach } = require('./lib/pmtiles.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] };
const FILE = arg('file', 'D:/TOPO_L7018/web/topo-l7018.pmtiles'), API = arg('api', 'https://fire-layers.takiang71.workers.dev').replace(/\/$/, '');
const FROM = +arg('from', 0), KEEP = process.argv.includes('--keep'), PER = 40, MAXB = 1.5 * 1048576, PAR = 3;

/* แบ่งชุด: ≤ PER ไทล์ และ ≤ MAXB ไบต์ · รูปแบบเดียวกับ tpParse ใน worker/layers.mjs: [id float64 LE][ยาว uint32 LE][ข้อมูล] */
function batches(T) { const B = []; let cur = [], sz = 0;
  for (const t of T) { if (cur.length && (cur.length >= PER || sz + t[1].length > MAXB)) { B.push(cur); cur = []; sz = 0 } cur.push(t); sz += t[1].length + 12 }
  if (cur.length) B.push(cur); return B }
function pack(b) { const out = Buffer.alloc(b.reduce((s, t) => s + 12 + t[1].length, 0)); let o = 0;
  for (const [id, d] of b) { out.writeDoubleLE(id, o); out.writeUInt32LE(d.length, o + 8); d.copy(out, o + 12); o += 12 + d.length } return out }

/* ถามชื่อผู้ใช้/รหัสผ่านด้วย readline ตัวเดียว (ส่งผ่าน pipe ได้ 2 บรรทัด) · รหัสผ่านแสดงเป็น * บนจอ */
function login() { return new Promise(res => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY }); let hide = false;
  const w = rl._writeToOutput && rl._writeToOutput.bind(rl); if (w) rl._writeToOutput = t => { if (!hide || /รหัสผ่าน/.test(t)) w(t); else if (!/[\r\n]/.test(t)) w('*') };
  rl.question('ชื่อผู้ใช้ผู้ดูแล: ', u => { hide = true; rl.question('รหัสผ่าน: ', p => { hide = false; rl.close(); if (process.stdin.isTTY) process.stdout.write('\n'); res([u.trim(), p]) }) }) }) }
async function call(p, o = {}, tok) {
  const h = Object.assign({}, o.headers); if (tok) h.authorization = 'Bearer ' + tok;
  const r = await fetch(API + p, { method: o.method || 'GET', headers: h, body: o.body, signal: AbortSignal.timeout(60000) });
  const ct = r.headers.get('content-type') || '';
  if (!r.ok) { const j = ct.includes('json') ? await r.json().catch(() => null) : null; throw Object.assign(new Error((j && j.error) || 'เซิร์ฟเวอร์ตอบ ' + r.status), { status: r.status }) }
  return ct.includes('json') ? r.json() : r.status === 204 ? null : Buffer.from(await r.arrayBuffer()) }

async function main() {
  const T = pmEach(fs.readFileSync(FILE)), B = batches(T);
  console.log(`ไฟล์ ${FILE}: ${T.length} ไทล์ ${(T.reduce((s, t) => s + t[1].length, 0) / 1048576).toFixed(1)} MB → ${B.length} ชุด · ปลายทาง ${API}`);
  const st = await call('/'); if (!st.topo) throw new Error('Worker ยังไม่ได้ผูกฐาน D1 ชื่อ TOPODB (GET / ได้ topo:false) — ทำตาม docs/layers-backend.md หัวข้อ TP ก่อน');
  const [u, p] = await login();
  const tok = (await call('/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ u, p }) })).token;
  console.log('ใน D1 ก่อนอัปโหลด:', JSON.stringify(await call('/topo-up', {}, tok)));
  const t0 = Date.now(); let next = FROM, done = FROM;
  const send = async i => { for (let k = 0; ; k++) { try { return await call('/topo-up' + (i === 0 && FROM === 0 && !KEEP ? '?clear=1' : ''), { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: pack(B[i]) }, tok) }
    catch (e) { if (k >= 3 || e.status === 401 || e.status === 403 || e.status === 400) throw Object.assign(e, { at: i }); await new Promise(r => setTimeout(r, 2000 * (k + 1))) } } };
  if (next === 0 && B.length) { await send(0); next = done = 1 } /* ชุดแรก (ลบของเดิม) ต้องเสร็จก่อนชุดอื่น */
  const work = async () => { while (next < B.length) { const i = next++; await send(i); done++;
    if (done % 20 === 0 || done === B.length) console.log(`  ${done}/${B.length} ชุด (${Math.round((Date.now() - t0) / 1000)} วิ)`) } };
  try { await Promise.all(Array.from({ length: PAR }, work)) }
  catch (e) { console.error(`\nหยุดที่ชุด ${e.at}: ${e.message}\nรันต่อ: node scripts/upload_topo.js --from ${Math.max(FROM, (e.at || 0) - PAR)}`); process.exit(1) }
  const c = await call('/topo-up', {}, tok); console.log('ใน D1 หลังอัปโหลด:', JSON.stringify(c));
  if (c.n !== T.length && FROM === 0 && !KEEP) console.warn(`⚠ จำนวนไม่ตรง: ไฟล์ ${T.length} · D1 ${c.n}`);
  /* สุ่มตรวจผ่านเส้นทางจริง (บัตรผ่าน + /topo) */
  const { k } = await call('/topo-pass', { method: 'POST' }, tok);
  let bad = 0; for (let n = 0; n < 8; n++) { const [id, d] = T[Math.floor(Math.random() * T.length)], [z, x, y] = idToZxy(id);
    const got = await call(`/topo/${z}/${x}/${y}?k=${encodeURIComponent(k)}`); if (!got || !Buffer.from(got).equals(d)) { bad++; console.warn(`  ✗ ${z}/${x}/${y} ไม่ตรงกับไฟล์`) } }
  console.log(bad ? `⚠ สุ่มตรวจ 8 ไทล์ ไม่ตรง ${bad}` : '✅ สุ่มตรวจ 8 ไทล์ตรงกับไฟล์ทุกไบต์');
}
/* id → z/x/y (ผกผันของ zxyToId ตามสเปก PMTiles v3) */
function idToZxy(id) { let z = 0, acc = 0; while (acc + 4 ** z <= id) { acc += 4 ** z; z++ } let t = id - acc, x = 0, y = 0;
  for (let s = 1; s < 2 ** z; s *= 2) { const rx = 1 & (t / 2), ry = 1 & (t ^ rx); if (ry === 0) { if (rx === 1) { x = s - 1 - x; y = s - 1 - y } [x, y] = [y, x] } x += s * rx; y += s * ry; t = Math.floor(t / 4) }
  return [z, x, y] }
if (require.main === module) main().catch(e => { console.error('ล้มเหลว:', e.message); process.exit(1) });
module.exports = { batches, pack, idToZxy };
