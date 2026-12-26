/* บทอัดเสียงเฉพาะประโยคที่แก้ รวมสองวิดีโอในไฟล์เดียว: node tutorial/narr-update.mjs c7,e8 fz:c10,r1   → tutorial/narration-update.txt
   ได้ไฟล์เสียงแล้ว: node tutorial/narr-update.mjs c7,e8 fz:c10,r1 --cut <ไฟล์เสียง>   → ตัดเป็น <รหัส>.cut.wav ให้ทั้งสองชุด (ถ้าเสียงไม่ตรงบท = หยุด ไม่เขียนไฟล์) */
import fs from 'fs'; import path from 'path'; import * as A from './script.mjs'; import * as B from './script-fz.mjs'; import { align, cut, pcm, wav, SR } from './split.mjs'; import { ROOT } from '../record/lib.mjs';
const a = process.argv.slice(2), ci = a.indexOf('--cut'), L = a.filter((x, i) => ci < 0 || i < ci).flatMap(x => { const fz = x.startsWith('fz:'), M = fz ? B : A; return x.replace('fz:', '').split(',').map(k => { const s = M.STEPS.find(s => s.k === k); if (!s) throw new Error('ไม่มีท่อน ' + k); return { k, say: M.sayOf(s), dir: path.join(ROOT, 'public/tutorial', fz ? 'voice-fz' : 'voice') }; }); });
if (ci < 0) { const f = path.join(ROOT, 'tutorial/narration-update.txt'); fs.writeFileSync(f, L.map(x => x.say).join('\r\n\r\n') + '\r\n'); console.log(fs.readFileSync(f, 'utf8')); }
else {
  const s = pcm(a[ci + 1]), { seg, total } = align(L.map(x => pcm(path.join(x.dir, x.k + '.wav'))), s); console.log(`${L.length} ท่อน ${(s.length / SR).toFixed(1)} วิ · ความต่าง ${total.toFixed(3)} (ตรงบท ≈ .30–.40)`);
  seg.forEach((x, i) => console.log(`${L[i].k} ${x.a.toFixed(1)}–${x.b.toFixed(1)} ต่าง ${x.c.toFixed(2)} ขยับ ${x.off.toFixed(2)} เว้นหลัง ${(x.gap ?? 0).toFixed(2)}${x.c > .77 || x.off > .3 || x.gap < .2 ? '  ← ควรฟังตรวจ' : ''}`));
  if (total > .44) { console.error('หยุด: เสียงไม่ตรงกับบท'); process.exit(1); } cut(s, seg).forEach((o, i) => wav(path.join(L[i].dir, L[i].k + '.cut.wav'), o));
}
