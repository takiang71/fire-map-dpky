/* เรนเดอร์: node tutorial/render.mjs [03 05 …]  (ไม่ใส่ = ทุกบท) → out/tutorial/บท*.mp4 แล้วต่อรวมเป็น out/firemap-tutorial.mp4 + .srt + -chapters.txt
   --join = ต่อรวมอย่างเดียว · --nojoin = เรนเดอร์อย่างเดียว · แก้บทเดียวก็เรนเดอร์แค่บทนั้น · --fz = วิดีโอโหมดภาคสนาม */
import { bundle } from '@remotion/bundler'; import { renderMedia, selectComposition } from '@remotion/renderer';
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process';
import { ROOT, FFMPEG } from '../record/lib.mjs'; import { CH, SET, ARGV } from './set.mjs';
const A = ARGV, want = A.filter(x => /^\d+$/.test(x)), D = SET.parts; fs.mkdirSync(D, { recursive: true });
const V = JSON.parse(fs.readFileSync(SET.vjson));
if (!A.includes('--join')) {
  const url = await bundle({ entryPoint: path.join(ROOT, 'src/index.jsx') });
  const L = CH.filter(c => !want.length || want.includes(c.id)).sort((a, b) => 0);
  const one = async c => { const t = Date.now(), comp = await selectComposition({ serveUrl: url, id: SET.comp + c.id }); await renderMedia({ serveUrl: url, composition: comp, codec: 'h264', crf: 20, x264Preset: 'veryfast', concurrency: 4, timeoutInMilliseconds: 120000, imageFormat: 'jpeg', jpegQuality: 90, outputLocation: path.join(D, c.id + '.mp4'), offthreadVideoCacheSizeInBytes: 1024 ** 3 }); console.log(c.id, c.title, (comp.durationInFrames / 30).toFixed(0) + ' วิ', 'ใช้', ((Date.now() - t) / 1000).toFixed(0), 'วิ'); };
  await Promise.all([0, 1].map(async () => { while (L.length) await one(L.shift()); }));
  fs.rmSync(url, { recursive: true, force: true });
}
/* เวลา: สูตรเดียวกับ PLAN ใน src/Tutorial.jsx */
const MK = Object.fromEntries(fs.readdirSync(SET.marks).map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(SET.marks, f)))]));
const vis = t => t.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length + 3, p2 = n => String(n).padStart(2, '0');
const ts = s => { const m = Math.round(s * 1000), q = m / 1000 | 0; return `${p2(q / 3600 | 0)}:${p2((q / 60 | 0) % 60)}:${p2(q % 60)},${String(m % 1000).padStart(3, "0")}`; };
let t0 = 0, n = 0; const srt = [], ch = [];
for (const c of CH) {
  ch.push(`${(t0 / 30 / 60) | 0}:${p2((t0 / 30 % 60) | 0)} ${c.id === '00' ? '' : 'บทที่ ' + +c.id + ' '}${c.title}`);
  let at = c.id === '00' ? 0 : Math.max(96, Math.ceil(V['T' + c.id].d * 30) + 24);
  for (const p of c.parts) for (const s of p.steps) {
    const m = p.clip && MK[p.clip].steps[s.k], v = Math.ceil(V[s.k].d * 30) + 5, L = s.t.split('|'), S = L.map(vis).reduce((a, b) => a + b); let x = 5;
    L.forEach((q, i) => { const a = x; x = V[s.k].c ? 5 + V[s.k].d * 30 * V[s.k].c[i] : x + V[s.k].d * 30 * vis(q) / S; srt.push(`${++n}\n${ts((t0 + at + a) / 30)} --> ${ts((t0 + at + x) / 30 - .03)}\n${q}\n`); });
    at += Math.max(v + 14, m ? m[1] - m[0] : 0, p.card === 'end' ? SET.end : 0);
  }
  t0 += at;
}
const O = SET.out;
fs.writeFileSync(O + '.srt', '\ufeff' + srt.join('\n')); fs.writeFileSync(O + '-chapters.txt', '\ufeff' + ch.join('\r\n') + '\r\n');
if (!A.includes('--nojoin') && CH.every(c => fs.existsSync(path.join(D, c.id + '.mp4')))) {
  fs.writeFileSync(path.join(D, 'list.txt'), CH.map(c => `file '${c.id}.mp4'`).join('\n'));
  const r = spawnSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', O + '.mp4'], { cwd: D, encoding: 'utf8' });
  if (r.status) throw new Error(r.stderr); console.log('รวมแล้ว', (t0 / 30 / 60).toFixed(1), 'นาที', (fs.statSync(O + '.mp4').size / 1e6).toFixed(0), 'MB');
}
console.log(ch.join('\n')); process.exit();
