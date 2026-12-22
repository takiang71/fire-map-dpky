/* ตรวจไฟล์รวม: ถอดรหัสภาพครบไหม · เสียงดังพอ/ช่วงเงียบเกิน 3 วิ · ทุกท่อนมีเสียง · เวลา .srt เรียงถูก */
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path'; import { ROOT, FFMPEG } from '../record/lib.mjs';
const O = path.join(ROOT, 'out/firemap-tutorial');
const run2 = (a, o) => new Promise(r => { let e = ""; const p = spawn(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error", "-stats", "-i", O + ".mp4", ...a, path.join(ROOT, "out/tutorial", o)]); p.stderr.on("data", d => e += d); p.on("close", c => r({ c, n: +(e.match(/frame=\s*(\d+)/g) || ["0"]).pop().replace(/\D/g, ""), e: e.replace(/^.*(frame|size)=.*$/gm, "").trim() })); });
const [v, a] = await Promise.all([run2(["-an", "-vf", "scale=64:36", "-c:v", "libx264", "-preset", "ultrafast"], "_v.mp4"), run2(["-vn", "-ac", "1", "-ar", "8000", "-c:a", "pcm_s16le"], "_a.wav")]);
const b = fs.readFileSync(path.join(ROOT, "out/tutorial/_a.wav")).subarray(80), W = 800, L = []; let pk = 0;
for (let i = 0; i + W * 2 <= b.length; i += W * 2) { let q = 0; for (let k = 0; k < W; k++) { const x = b.readInt16LE(i + k * 2) / 32768; q += x * x; pk = Math.max(pk, Math.abs(x)); } L.push(10 * Math.log10(q / W + 1e-10)); }
console.log('ภาพ', v.n, 'เฟรม', v.c, v.e.slice(0, 300) || 'ไม่มีข้อผิดพลาด', '· เสียง', (L.length / 10).toFixed(1), 'วิ', a.c, a.e.slice(0, 300) || 'ไม่มีข้อผิดพลาด', '· พีค', (20 * Math.log10(pk)).toFixed(1), 'dB');
let z = 0; L.concat(0).forEach((x, i) => { if (x < -45) z++; else { if (z > 30) console.log('เงียบ', (z / 10).toFixed(1), 'วิ ที่', ((i - z) / 600 | 0) + ':' + ((i - z) / 10 % 60).toFixed(0)); z = 0; } });
const T = s => { const [h, m, q] = s.replace(',', '.').split(':'); return h * 3600 + m * 60 + +q; }, C = [...fs.readFileSync(O + '.srt', 'utf8').matchAll(/(\S+) --> (\S+)\n(.+)/g)].map(m => [T(m[1]), T(m[2]), m[3]]);
let bad = 0, mute = 0; C.forEach((c, i) => { if (c[1] <= c[0] || (i && c[0] < C[i - 1][1])) bad++; if (Math.max(...L.slice(c[0] * 10 | 0, c[1] * 10 | 0)) < -35) { mute++; console.log('ไม่มีเสียง', c); } });
console.log('คำบรรยาย', C.length, 'เวลาผิด', bad, 'ไม่มีเสียง', mute);
