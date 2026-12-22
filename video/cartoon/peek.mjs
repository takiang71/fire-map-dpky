/* ภาพตัวอย่างจากไฟล์ที่เรนเดอร์แล้ว: node cartoon/peek.mjs <mp4> <out.jpg> <วินาที,วินาที,...> (ตาราง 3 คอลัมน์) */
import { spawnSync } from 'child_process'; import puppeteer from 'puppeteer-core'; import { FFMPEG, CHROME } from '../record/lib.mjs';
const [f, o, ts] = process.argv.slice(2), L = ts.split(',');
const im = L.map(t => 'data:image/jpeg;base64,' + spawnSync(FFMPEG, ['-v', 'error', '-ss', t, '-i', f, '-frames:v', '1', '-vf', 'scale=800:-1', '-c:v', 'mjpeg', '-q:v', '3', '-f', 'image2pipe', '-'], { maxBuffer: 1 << 26 }).stdout.toString('base64'));
const b = await puppeteer.launch({ executablePath: CHROME, headless: true }), p = await b.newPage(); await p.setViewport({ width: 2400, height: 450 * Math.ceil(L.length / 3) });
await p.setContent('<body style="margin:0;line-height:0">' + im.map(s => `<img src="${s}" style="width:800px;height:450px">`).join('')); await p.screenshot({ path: o, type: 'jpeg', quality: 85 }); await b.close();
