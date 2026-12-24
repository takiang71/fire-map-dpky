/* วางเสียงอัดจริงตามจังหวะฉาก: time.json "voice" = [จากวินาที, ถึงวินาที, วางที่วินาที] ของไฟล์อัด (ตัดที่ช่วงเงียบ/เบาสุดเท่านั้น ไม่ยืดไม่เร่งเสียง)
   node tools/voice.mjs → assets/voice.wav + tools/spoken.json (ช่วงพูดบนเส้นเวลาวิดีโอ ใช้หรี่ดนตรี) */
import fs from 'fs'; import { spawnSync } from 'child_process'; import { pcm, wav, speech, SR } from '../../tutorial/split.mjs';
/* ต้องใช้ ffmpeg ตัวเต็ม (มีตัวกรองเสียง) — ตัวใน record/lib.mjs ไม่มี */
const FFMPEG = process.env.FFMPEG || 'D:/ffmpeg/ffmpeg-9.0.2-essentials_build/bin/ffmpeg.exe';
const T = JSON.parse(fs.readFileSync('tools/time.json', 'utf8')), t = 'assets/voice-lv.wav';
const r = spawnSync(FFMPEG, ['-v', 'error', '-y', '-i', 'assets/voice-src.mp3', '-af', 'highpass=f=70,acompressor=threshold=-24dB:ratio=2.5:attack=8:release=120:makeup=1,volume=9.5dB,alimiter=limit=0.8:level=disabled', '-ac', '1', '-ar', '48000', t]); if (r.status) throw new Error(r.stderr);
const s = pcm(t), o = new Int16Array(Math.round(T.total * SR)); fs.rmSync(t); let prev = -1;
for (const [a, b, at] of T.voice) { if (at < prev) throw new Error('ท่อนเสียงทับกันที่ ' + at); prev = at + b - a; const x = s.slice(Math.round(a * SR), Math.round(b * SR)), f = SR * .012; for (let i = 0; i < f; i++) { x[i] *= i / f; x[x.length - 1 - i] *= i / f; } o.set(x, Math.round(at * SR)); }
wav('assets/voice.wav', o); const S = speech(o).map(g => g.map(v => +v.toFixed(2))); fs.writeFileSync('tools/spoken.json', JSON.stringify(S)); console.log(JSON.stringify(S));
