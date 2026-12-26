/* เสียงท่อนเดียวแยกไฟล์ (เพิ่มฉากโดยไม่อัดใหม่ทั้งเรื่อง) → public/voice/<ท่อน>.<นามสกุล> + src/voice.json { file, off: 0, … }
   เสียงจริง:  node record/add-voice.mjs N13 "join=0,share=3.3,…" <ไฟล์>        (ใส่วินาทีของคำเอง ดูจาก seg ที่พิมพ์ออกมา)
   เสียงร่าง:  node record/add-voice.mjs N13 "join,share,…" a.wav b.wav …       (คำสำคัญ = ต้นแต่ละไฟล์ · ใส่ draft: 1)
   อัดใหม่ทั้งเรื่องภายหลัง: split-all.mjs เขียน voice.json ทับ ท่อนนี้จะกลับไปอยู่ใน all.mp3 (วางไฟล์นี้เป็น <ท่อน>.wav ในโฟลเดอร์ชุดเดิม) */
import fs from 'fs'; import path from 'path';
import { pcm, wav, speech, SR } from '../tutorial/split.mjs'; import { ROOT } from './lib.mjs';
const [k, cues, ...files] = process.argv.slice(2), VJ = path.join(ROOT, 'src/voice.json'), V = JSON.parse(fs.readFileSync(VJ, 'utf8')), C = cues.split(','), cue = {}; let one, file;
if (files.length > 1) {
  const P = files.map(f => { const s = pcm(f), g = speech(s); return s.slice(Math.max(0, (g[0][0] - .06) * SR | 0), (g.at(-1)[1] + .12) * SR | 0); }), gap = SR * .32 | 0; let n = 0; const at = P.map(x => { const a = n; n += x.length + gap; return a; });
  one = new Int16Array(n - gap); P.forEach((x, i) => one.set(x, at[i])); C.forEach((c, i) => { cue[c] = +(at[i] / SR + .06).toFixed(2); }); file = k + '-draft.wav'; wav(path.join(ROOT, 'public/voice', file), one);
} else { one = pcm(files[0]); file = k + path.extname(files[0]).toLowerCase(); fs.copyFileSync(files[0], path.join(ROOT, 'public/voice', file)); for (const c of C) { const [a, t] = c.split('='); cue[a] = +t; } }
V[k] = { file, off: 0, dur: +(one.length / SR).toFixed(3), seg: speech(one).map(g => g.map(x => +x.toFixed(2))), cue, ...(files.length > 1 ? { draft: 1 } : {}) };
fs.writeFileSync(VJ, '{\n' + Object.entries(V).map(([a, b]) => ` ${JSON.stringify(a)}: ${JSON.stringify(b)}`).join(',\n') + '\n}\n'); console.log(k, V[k]);
