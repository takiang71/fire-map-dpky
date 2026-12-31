/* ตัดเสียงบทรวมไฟล์เดียว (narration-all.txt) เข้าฉาก N1–N12 โดยเทียบเนื้อเสียงกับเสียงชุดเดิม
   node record/split-all.mjs <ไฟล์เสียง> <โฟลเดอร์เสียงชุดเดิม> → public/voice/all.mp3 + src/voice.json { N3: {off: เริ่มที่วินาทีใน all.mp3, dur, seg, cue: {ชื่อ: วินาทีนับจาก off}} }
   เวลาคำสำคัญของชุดเดิมอยู่ในตัวแปร KEY ด้านล่าง (อ่านจาก voice.json ชุดเดิมถ้ามี cue) */
import fs from 'fs'; import path from 'path'; import { pcm, speech, align, cut, SR } from '../tutorial/split.mjs'; import { feat, dtw } from '../tutorial/dtw.mjs';
const [src, old] = process.argv.slice(2), O = ['N1', 'N2', 'N3', 'N4', 'N5', 'N10', 'N6', 'N14', 'N11', 'N7', 'N8', 'N12', 'N13', 'N15', 'N16', 'N9'];
/* ลำดับประโยคของเสียงชุดเดิมที่ต่างจากบทรวม: [จาก, ถึง] วินาที */
const V0 = JSON.parse(fs.readFileSync(path.join(old, 'voice.json'))), ALL = path.join(old, 'all.mp3'), one = fs.existsSync(ALL) && V0.N1.off != null && pcm(ALL), RE = JSON.parse(process.env.REORDER || '{}');
const cat = L => { const o = new Int16Array(L.reduce((a, x) => a + x.length, 0)); let p = 0; for (const x of L) { o.set(x, p); p += x.length; } return o; };
const ref = O.map(k => { if (one && V0[k].off != null) return one.slice(V0[k].off * SR, (V0[k].off + V0[k].dur) * SR); const s = pcm(path.join(old, fs.existsSync(path.join(old, k + '.wav')) ? k + '.wav' : k + '.mp3')); return RE[k] ? cat(RE[k].map(([a, b]) => s.slice(a * SR, b * SR))) : s; });
/* ท่อนใหม่ที่ไม่มีในชุดเดิม: วาง <ท่อน>.wav (เสียงร่างอ่านบทเดียวกัน) + { cue } ใน voice.json ของโฟลเดอร์ชุดเดิม */
const s = pcm(src), { seg, total } = align(ref, s), T = x => `${x / 60 | 0}:${(x % 60).toFixed(2).padStart(5, '0')}`;
console.log('เสียงยาว', T(s.length / SR), '· ความต่าง', total.toFixed(3), '(ตรงบท ≈ .30–.40)'); if (total > .44) { console.error('หยุด: เสียงไม่ตรงบท'); process.exit(1); }
const C = cut(s, seg), KEY = JSON.parse(process.env.KEYS || 'null') || Object.fromEntries(O.map(k => [k, V0[k].cue])), res = {};
O.forEach((k, i) => {
  const off = Math.max(i ? (seg[i - 1].b + seg[i].a) / 2 : 0, seg[i].a - .06, 0); const A = feat(ref[i], speech(ref[i])), G = speech(C[i]), B = feat(C[i], G), { map, cost } = dtw(A, B);
  const at = t => { let j = A.T.findIndex(x => x >= t - .001); if (j < 0) j = A.n - 1; return B.T[map[j]]; };
  /* ขยับไปต้นช่วงพูดที่ใกล้สุดถ้าห่างไม่เกิน .35 วิ */
  const snap = t => { const g = G.map(g => g[0]).reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a); if (Math.abs(g - t) < .35) return [g, '▏']; /* ตกที่หางคำก่อนหน้า = ต้นช่วงพูดถัดไป */ const j = G.findIndex(q => q[1] >= t); return j >= 0 && j + 1 < G.length && G[j][1] - t < .15 ? [G[j + 1][0], '›'] : [t, '~']; };
  console.log(k, `${T(seg[i].a)}–${T(seg[i].b)} ยาว ${(C[i].length / SR).toFixed(2)} (เดิม ${(ref[i].length / SR).toFixed(2)}) ต่าง ${seg[i].c.toFixed(2)} ขยับ ${seg[i].off.toFixed(2)} เว้นหลัง ${(seg[i].gap ?? 0).toFixed(2)}`);
  console.log('   พูด', G.map(g => g.map(x => x.toFixed(2)).join('–')).join(' '));
  const cue = {}; console.log('   คำ', Object.entries(KEY[k] || {}).map(([n, t]) => { const [v, m] = snap(at(t)); cue[n] = +v.toFixed(2); return `${n}=${v.toFixed(2)}${m}`; }).join(' '));
  res[k] = { off: +off.toFixed(3), dur: +(C[i].length / SR).toFixed(2), seg: G.map(g => g.map(x => +x.toFixed(2))), cue };
});
fs.writeFileSync('src/voice.json', JSON.stringify(res, null, 1).replace(/\[\s+([\d.]+),\s+([\d.]+)\s+\]/g, '[$1, $2]')); if (path.resolve(src) !== path.resolve('public/voice/all.mp3')) fs.copyFileSync(src, 'public/voice/all.mp3');
