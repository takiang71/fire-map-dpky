// ด่านตรวจหน้าเว็บ (16 ธ.ค. 69): แยกการตรวจเต็มด้วย Chrome (~10–15 นาที) ออกจากรอบเผยแพร่ข้อมูล (site.yml ทุก 5 นาที)
//   site.yml  → check_site.js _site --ci   = ถามผลของ sha นี้: มีผล = ใช้ · ไม่มี = สั่ง workflow check แล้วใช้หน้าเว็บฉบับเดิมไปก่อน (ไม่รอ)
//   check.yml → check_site.js _site --full = ตรวจเต็ม เก็บผลที่ branch check (check.json) แล้วสั่ง site
// ที่มา: 15–16 ธ.ค. 69 ขั้นตรวจหมดเวลา 9 นาทีทุกรอบ → ไม่มี check.json → ตรวจใหม่ทุกรอบ ข้อมูลไฟช้า 10–19 นาที และโค้ดขึ้นเว็บโดยไม่ผ่านการตรวจ
'use strict';
const M = 6e4, WAIT = 20 * M, MAX = 4; /* รันจบแต่ไม่มีผล: รอ 20 นาทีก่อนสั่งซ้ำ · sha เดียวกันไม่เกิน 4 รอบ (health แจ้งผู้ดูแล) */
const title = sha => 'check [' + sha.slice(0, 12) + ']';
// ผลที่ใช้ได้ของ sha นี้ (ใหม่สุดก่อน) · unit:false = ล้มเพราะชุดทดสอบหน่วย ไม่ใช่ผลของหน้าเว็บ
const pick = (sha, L) => L.filter(r => r && r.sha === sha && typeof r.ok === 'boolean' && r.unit !== false)
  .sort((a, b) => Date.parse(b.reused || b.at) - Date.parse(a.reused || a.at))[0] || null;
// ควรสั่ง workflow check ไหม · runs = workflow_runs ล่าสุดของ check.yml
function decide(sha, runs, now) {
  const mine = runs.filter(r => (r.display_title || '') === title(sha)), act = mine.find(r => r.status !== 'completed');
  if (act) return { go: false, why: 'กำลังตรวจอยู่ (' + act.status + ')' };
  if (mine.length >= MAX) return { go: false, why: `ตรวจแล้ว ${mine.length} รอบไม่ได้ผล — ไม่สั่งซ้ำ ดู log ของ workflow check` };
  const last = Math.max(0, ...mine.map(r => Date.parse(r.updated_at || r.created_at)));
  if (now - last < WAIT) return { go: false, why: `รอบก่อนเพิ่งจบ ${Math.round((now - last) / M)} นาที ยังไม่มีผล` };
  return { go: true, why: 'ยังไม่เคยตรวจ/ไม่มีผล' };
}
async function dispatch(sha, env = process.env, now = Date.now()) {
  const API = env.GH_API || 'https://api.github.com', REPO = env.GITHUB_REPOSITORY || 'takiang71/fire-map-dpky', T = env.GH_TOKEN || env.GITHUB_TOKEN;
  if (!T) return 'ไม่มี GH_TOKEN — ไม่ได้สั่ง workflow check';
  const H = { Authorization: 'Bearer ' + T, Accept: 'application/vnd.github+json', 'User-Agent': 'fire-map-dpky' }, U = `${API}/repos/${REPO}/actions/workflows/check.yml/`;
  const r = await fetch(U + 'runs?per_page=30', { headers: H, signal: AbortSignal.timeout(15e3) });
  if (!r.ok) throw new Error('อ่านรายการ check ไม่ได้ HTTP ' + r.status);
  const d = decide(sha, (await r.json()).workflow_runs || [], now); if (!d.go) return d.why;
  const p = await fetch(U + 'dispatches', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15e3),
    body: JSON.stringify({ ref: 'main', inputs: { sha: sha.slice(0, 12), commit: env.GITHUB_SHA || '' } }) });
  if (!p.ok) throw new Error('สั่ง check ไม่ได้ HTTP ' + p.status + ' ' + (await p.text()).slice(0, 150));
  return 'สั่ง ' + title(sha) + ' แล้ว';
}
module.exports = { pick, decide, dispatch, title };
