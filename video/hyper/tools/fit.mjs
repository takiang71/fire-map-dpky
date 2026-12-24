/* ความยาวเสียงร่างแต่ละย่อหน้าเทียบกับความยาวฉากปัจจุบัน */
import { pcm, speech } from '../../tutorial/split.mjs';
const L = [7.2, 4.8, 7.2, 7.2, 4.8, 6.9, 7.5]; let a = 0;
L.forEach((l, i) => { const g = speech(pcm(`hyper/voice-draft/V${i + 1}.wav`)), d = g.at(-1)[1] - g[0][0]; a += d; console.log(`V${i + 1} พูด ${d.toFixed(1)} ฉาก ${l} ${d > l - .6 ? 'ต้องยืดฉาก' : 'พอ'}`); });
console.log('รวมเสียงพูด', a.toFixed(1), 'วิ');
