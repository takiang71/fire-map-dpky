/* 1) สร้างเสียงร่าง 2) วัดความยาวเสียง → src/tut-voice.json · 3) เขียนบทอัดเสียงต่อเนื่อง narration.txt (มีแต่คำพูด วางแปลงเสียงได้ทั้งไฟล์)
   มีไฟล์ <รหัส>.mp3 (เสียงจริง) อยู่ใน public/tutorial/voice/ = ใช้ก่อน · <รหัส>.cut.wav (จาก split.mjs) = ใช้แทนเสียงร่าง · --keep = ไม่สร้างเสียงร่างใหม่ · --fz = วิดีโอโหมดภาคสนาม */
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process';
import { STEPS, CH, sayOf, SET } from './set.mjs'; import { ROOT, FFMPEG } from '../record/lib.mjs';
const V = SET.voice, T = path.join(ROOT, 'tutorial'); fs.mkdirSync(V, { recursive: true });
fs.writeFileSync(SET.say, JSON.stringify(STEPS.map(s => ({ k: s.k, say: sayOf(s) })), null, 1));
if (!process.argv.includes('--keep')) { const r = spawnSync('powershell', ['-ExecutionPolicy', 'Bypass', '-File', path.join(T, 'voice.ps1'), SET.say, V], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); }
const out = {};
for (const s of STEPS) {
  const f = ['mp3', 'cut.wav', 'wav'].map(e => `${s.k}.${e}`).find(f => fs.existsSync(path.join(V, f)));
  const e = spawnSync(FFMPEG, ['-hide_banner', '-i', path.join(V, f), '-f', 'null', '-'], { encoding: 'utf8' }).stderr, m = [...e.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop();
  out[s.k] = { f, d: +(m[1] * 3600 + m[2] * 60 + +m[3]).toFixed(2) };
}
fs.writeFileSync(SET.vjson, JSON.stringify(out, null, 1));
fs.writeFileSync(SET.narr, CH.map(c => [...(c.id === "00" ? [] : [STEPS.find(x => x.k === "T" + c.id)]), ...c.parts.flatMap(p => p.steps)].map(sayOf).join("\r\n\r\n")).join("\r\n\r\n") + "\r\n");
const sum = Object.values(out).reduce((a, x) => a + x.d, 0); console.log(STEPS.length, 'ท่อน', (sum / 60).toFixed(1), 'นาที', 'ช่วงคำบรรยายยาวสุด', Math.max(...STEPS.flatMap(s => s.t.split('|')).map(x => x.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length)));
