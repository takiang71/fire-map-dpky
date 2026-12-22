/* 1) สร้างเสียงร่าง 2) วัดความยาวเสียง → src/tut-voice.json · 3) เขียนบทอัดเสียง narration.txt
   มีไฟล์ <รหัส>.mp3 (เสียงจริง) อยู่ใน public/tutorial/voice/ = ใช้แทนเสียงร่างให้เอง · --keep = ไม่สร้างเสียงร่างใหม่ */
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process';
import { STEPS, CH, sayOf } from './script.mjs'; import { ROOT, FFMPEG } from '../record/lib.mjs';
const V = path.join(ROOT, 'public/tutorial/voice'), T = path.join(ROOT, 'tutorial'); fs.mkdirSync(V, { recursive: true });
fs.writeFileSync(path.join(T, 'say.json'), JSON.stringify(STEPS.map(s => ({ k: s.k, say: sayOf(s) })), null, 1));
if (!process.argv.includes('--keep')) { const r = spawnSync('powershell', ['-ExecutionPolicy', 'Bypass', '-File', path.join(T, 'voice.ps1')], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); }
const out = {};
for (const s of STEPS) {
  const f = ['mp3', 'wav'].map(e => `${s.k}.${e}`).find(f => fs.existsSync(path.join(V, f)));
  const e = spawnSync(FFMPEG, ['-hide_banner', '-i', path.join(V, f), '-f', 'null', '-'], { encoding: 'utf8' }).stderr, m = [...e.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop();
  out[s.k] = { f, d: +(m[1] * 3600 + m[2] * 60 + +m[3]).toFixed(2) };
}
fs.writeFileSync(path.join(ROOT, 'src/tut-voice.json'), JSON.stringify(out, null, 1));
const L = ['บทอัดเสียง วิดีโอสอนการใช้งาน FireMap DPKY', '- อัดทีละท่อน ตั้งชื่อไฟล์ตามรหัสในวงเล็บ เช่น b1.mp3 แล้ววางใน video/public/tutorial/voice/', '- อัดมาไม่ครบก็ได้ ท่อนที่ขาดใช้เสียงร่างไปก่อน · ยาวหรือสั้นกว่าเดิมได้ ภาพจะปรับตามเสียง', ''];
for (const c of CH) { L.push('', '== ' + (c.id === '00' ? c.title : `บทที่ ${+c.id} ${c.title}`)); for (const s of [...(c.id === '00' ? [] : [STEPS.find(x => x.k === 'T' + c.id)]), ...c.parts.flatMap(p => p.steps)]) L.push(`[${s.k}] (${Math.round(out[s.k].d)} วิ) ${sayOf(s)}`); }
fs.writeFileSync(path.join(T, 'narration.txt'), '\ufeff' + L.join('\r\n') + '\r\n');
const sum = Object.values(out).reduce((a, x) => a + x.d, 0); console.log(STEPS.length, 'ท่อน', (sum / 60).toFixed(1), 'นาที', 'ช่วงคำบรรยายยาวสุด', Math.max(...STEPS.flatMap(s => s.t.split('|')).map(x => x.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length)));
