/* รวมบทพูดทั้งเรื่องเป็นไฟล์เดียวตามลำดับฉาก: node record/narration-all.mjs → narration-all.txt (มีแต่คำพูด บรรทัดว่างคั่นฉาก) */
import fs from 'fs';
const s = fs.readFileSync('narration.txt', 'utf8').replace(/\r/g, '');
const T = Object.fromEntries([...s.matchAll(/^\[(N\d+)\][^\n]*\n([^\n]+)/gm)].map(m => [m[1], m[2].trim()]));
const O = ['N1', 'N2', 'N3', 'N4', 'N5', 'N10', 'N6', 'N14', 'N11', 'N7', 'N8', 'N12', 'N13', 'N15', 'N16', 'N9'];
for (const k of O) if (!T[k]) throw new Error('ไม่พบ ' + k);
const out = O.map(k => T[k]).join('\n\n') + '\n';
fs.writeFileSync('narration-all.txt', out); console.log(out, '\n', out.length, 'ตัวอักษร');
