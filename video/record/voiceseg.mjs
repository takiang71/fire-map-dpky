/* แบ่งไฟล์เสียงบรรยายเป็นช่วงพูดตามช่วงเงียบ → src/voice.json { N3: {dur, seg:[[เริ่ม,จบ],...]} }
   ใช้: node record/voiceseg.mjs  (อ่าน public/voice/N*.mp3) */
import { FFMPEG, ROOT } from './lib.mjs';
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const dir = path.join(ROOT, 'public/voice'), out = {}, SR = 8000, W = 0.02;
for (const f of fs.readdirSync(dir).filter(f => /^N\d+\.mp3$/.test(f)).sort()) {
  const r = spawnSync(FFMPEG, ['-v', 'error', '-i', path.join(dir, f), '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', '-f', 'wav', '-'], { maxBuffer: 1 << 28 });
  const w = r.stdout, b = w.subarray(w.indexOf('data') + 8), n = b.length >> 1, step = Math.round(SR * W), rms = [];
  for (let i = 0; i + step <= n; i += step) { let s = 0; for (let k = 0; k < step; k++) { const v = b.readInt16LE((i + k) * 2) / 32768; s += v * v; } rms.push(Math.sqrt(s / step)); }
  const peak = Math.max(...rms), th = peak * 0.04, gap = Math.round(0.35 / W), seg = [];
  let st = -1, quiet = 0;
  rms.forEach((v, i) => {
    if (v > th) { if (st < 0) st = i; quiet = 0; }
    else if (st >= 0 && ++quiet >= gap) { seg.push([st * W, (i - quiet + 1) * W]); st = -1; quiet = 0; }
  });
  if (st >= 0) seg.push([st * W, rms.length * W]);
  out[f.replace('.mp3', '')] = { dur: +(n / SR).toFixed(2), seg: seg.map(([a, z]) => [+Math.max(0, a - .05).toFixed(2), +(z + .08).toFixed(2)]) };
}
fs.writeFileSync(path.join(ROOT, 'src/voice.json'), JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) console.log(k, v.dur, v.seg.map(s => s.join('–')).join('  '));
