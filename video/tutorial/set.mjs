/* เลือกชุดวิดีโอ: ปกติ = วิดีโอสอนทั้งเว็บ · ใส่ --fz = วิดีโอโหมดภาคสนาม (แยกบท เสียง คลิป เวลา และไฟล์ผลออกจากกันทั้งหมด) */
import path from 'path'; import { ROOT } from '../record/lib.mjs';
export const FZ = process.argv.includes('--fz'), ARGV = process.argv.slice(2).filter(x => x !== '--fz');
export const { CH, STEPS, sayOf } = await import(FZ ? './script-fz.mjs' : './script.mjs');
const r = (...a) => path.join(ROOT, ...a);
export const SET = FZ
  ? { title: 'วิดีโอสอนโหมดภาคสนาม FireMap DPKY', comp: 'Fz', voice: r('public/tutorial/voice-fz'), vrel: 'video/public/tutorial/voice-fz/', vjson: r('src/fz-voice.json'), say: r('tutorial/say-fz.json'), narr: r('tutorial/narration-fz.txt'), marks: r('src/fz-marks'), clips: r('public/tutorial/clips-fz'), parts: r('out/field-mode'), out: r('out/firemap-field-mode'), end: 330 }
  : { title: 'วิดีโอสอนการใช้งาน FireMap DPKY', comp: 'Tut', voice: r('public/tutorial/voice'), vrel: 'video/public/tutorial/voice/', vjson: r('src/tut-voice.json'), say: r('tutorial/say.json'), narr: r('tutorial/narration.txt'), marks: r('src/tut-marks'), clips: r('public/tutorial/clips'), parts: r('out/tutorial'), out: r('out/firemap-tutorial'), end: 420 };
{ const K = STEPS.map(s => s.k), d = K.filter((k, i) => K.indexOf(k) !== i); if (d.length) throw new Error('รหัสท่อนซ้ำ: ' + d.join(' ')); }
