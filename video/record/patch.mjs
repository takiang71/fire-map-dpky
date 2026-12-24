/* เรนเดอร์เฉพาะช่วงที่เปลี่ยน แล้วต่อกับร่างเดิมแบบไม่เข้ารหัสภาพซ้ำ (เสียงทำใหม่ทั้งเรื่อง)
   ใช้: node record/patch.mjs <ร่างเดิม.mp4> <ร่างใหม่.mp4> <เฟรมเริ่มที่เปลี่ยน> <เฟรมจบที่เปลี่ยนในร่างเดิม> <จำนวนเฟรมที่ยาวขึ้น>
   จุดต่อเลื่อนไปที่คีย์เฟรมของร่างเดิมให้เอง (ก่อนช่วง และหลังช่วง) */
import { spawn, spawnSync } from 'child_process'; import fs from 'fs'; import path from 'path'; import { ROOT, FFMPEG } from './lib.mjs';
const [old, out, A, B, D] = process.argv.slice(2).map((x, i) => i < 2 ? path.resolve(x) : +x);
/* เรื่องอื่น: COMP=Cartoon CRF=20 node record/patch.mjs ... */
const COMP = process.env.COMP || 'Highlight', CRF = process.env.CRF ? ['--crf=' + process.env.CRF] : [];
const PR = FFMPEG.replace('ffmpeg.exe', 'ffprobe.exe'), W = path.join(ROOT, 'out/patch'); fs.rmSync(W, { recursive: true, force: true }); fs.mkdirSync(W, { recursive: true });
const x = (c, a) => { const r = spawnSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status) throw new Error(r.stderr); return r.stdout; };
const K = x(PR, ['-v', 'error', '-select_streams', 'v', '-show_entries', 'packet=pts_time,flags', '-of', 'csv=p=0', old]).split('\n').filter(l => /,K/.test(l)).map(l => Math.round(parseFloat(l) * 30));
const a = Math.max(...K.filter(k => k <= A)), n0 = +x(PR, ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', old]).trim().replace(',', ''), b = Math.min(n0, ...K.filter(k => k >= B)) /* ไม่มีคีย์เฟรมหลังช่วง = เรนเดอร์ถึงจบเรื่อง */, nb = b + D - 1;
console.log(`เรนเดอร์เฟรม ${a}–${nb} (${nb - a + 1} เฟรม)`);
const npx = a => new Promise((ok, no) => spawn('npx', ['remotion', ...a, '--log=error'], { cwd: ROOT, shell: true, stdio: 'inherit' }).on('close', c => c ? no(new Error('remotion ' + a[0])) : ok()));
await npx(['bundle', 'src/index.jsx', '--out-dir=out/patch/bundle']);
await Promise.all([npx(['render', 'out/patch/bundle', COMP, 'out/patch/b.mp4', ...CRF, `--frames=${a}-${nb}`, '--muted', '--concurrency=50%']), npx(['render', 'out/patch/bundle', COMP, 'out/patch/audio.wav', '--codec=wav'])]);
const P = []; if (a) { x(FFMPEG, ['-y', '-v', 'error', '-i', old, '-an', '-c', 'copy', '-frames:v', String(a), W + '/a.mp4']); P.push('a'); }
P.push('b'); if (b < n0) { x(FFMPEG, ['-y', '-v', 'error', '-ss', String(b / 30), '-i', old, '-an', '-c', 'copy', W + '/c.mp4']); P.push('c'); }
fs.writeFileSync(W + '/list.txt', P.map(p => `file '${p}.mp4'`).join('\n'));
x(FFMPEG, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', W + '/list.txt', '-i', W + '/audio.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', out]);
const n = f => x(PR, ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', f]).trim().replace(',', '');
console.log('เฟรม', P.map(p => p + '=' + n(`${W}/${p}.mp4`)).join(' '), '· ร่างเดิม', n(old), '→ ร่างใหม่', n(out)); if (+n(out) !== +n(old) + D) { console.error('❌ จำนวนเฟรมไม่ตรง'); process.exitCode = 1; }
