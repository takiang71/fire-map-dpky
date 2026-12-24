/* 1) สร้างเสียงร่าง 2) วัดความยาวเสียง → src/tut-voice.json · 3) เขียนบทอัดเสียงต่อเนื่อง narration.txt (มีแต่คำพูด วางแปลงเสียงได้ทั้งไฟล์)
   มีไฟล์ <รหัส>.mp3 (เสียงจริง) อยู่ใน public/tutorial/voice/ = ใช้ก่อน · <รหัส>.cut.wav (จาก split.mjs) = ใช้แทนเสียงร่าง · --keep = ไม่สร้างเสียงร่างใหม่ · --fz = วิดีโอโหมดภาคสนาม */
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process';
import { STEPS, CH, sayOf, SET } from './set.mjs'; import { pcm, speech } from './split.mjs'; import { ROOT, FFMPEG } from '../record/lib.mjs';
const V = SET.voice, T = path.join(ROOT, 'tutorial'); fs.mkdirSync(V, { recursive: true });
fs.writeFileSync(SET.say, JSON.stringify(STEPS.map(s => ({ k: s.k, say: sayOf(s) })), null, 1));
if (!process.argv.includes('--keep')) { const r = spawnSync('powershell', ['-ExecutionPolicy', 'Bypass', '-File', path.join(T, 'voice.ps1'), SET.say, V], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); }
const out = {}, vis = t => t.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, "").length + 3;
/* เสียงจริงหยุดกลางประโยคนาน: c = สัดส่วนเวลาที่คำบรรยายแต่ละบรรทัดจบ ขยับไปช่วงเงียบที่ใกล้ตำแหน่งตามจำนวนตัวอักษรที่สุด */
function capt(f, t, d) { const L = t.split("|"); if (L.length < 2) return; const G = speech(pcm(f)), P = [0]; G.forEach(([a, b]) => P.push(P[P.length - 1] + b - a)); const tot = P[G.length], S = L.map(vis).reduce((a, b) => a + b); let x = 0, last = 0;
  return [...L.slice(0, -1).map(q => { x += vis(q) / S * tot; let best, c = Infinity; for (let i = last + 1; i < G.length; i++) { const g = G[i][0] - G[i - 1][1], e = Math.abs(P[i] - x) - .8 * Math.min(1, g); if (Math.abs(P[i] - x) < .25 * tot && e < c) { c = e; best = i; } }
    if (best) { last = best; return +((G[best][0] - .08) / d).toFixed(4); } const i = Math.max(0, P.findIndex(p => p > x) - 1); return +((G[i][0] + x - P[i]) / d).toFixed(4); }), 1]; }
for (const s of STEPS) {
  const f = ['mp3', 'cut.wav', 'wav'].map(e => `${s.k}.${e}`).find(f => fs.existsSync(path.join(V, f)));
  const e = spawnSync(FFMPEG, ['-hide_banner', '-i', path.join(V, f), '-f', 'null', '-'], { encoding: 'utf8' }).stderr, m = [...e.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop();
  out[s.k] = { f, d: +(m[1] * 3600 + m[2] * 60 + +m[3]).toFixed(2) }; if (f !== s.k + '.wav') out[s.k].c = s.c || capt(path.join(V, f), s.t, out[s.k].d);
}
fs.writeFileSync(SET.vjson, JSON.stringify(out, null, 1));
fs.writeFileSync(SET.narr, CH.map(c => [...(c.id === "00" ? [] : [STEPS.find(x => x.k === "T" + c.id)]), ...c.parts.flatMap(p => p.steps)].map(sayOf).join("\r\n\r\n")).join("\r\n\r\n") + "\r\n");
const sum = Object.values(out).reduce((a, x) => a + x.d, 0); console.log(STEPS.length, 'ท่อน', (sum / 60).toFixed(1), 'นาที', 'ช่วงคำบรรยายยาวสุด', Math.max(...STEPS.flatMap(s => s.t.split('|')).map(x => x.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length)));
