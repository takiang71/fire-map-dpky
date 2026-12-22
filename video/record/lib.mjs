/* ตัวช่วยอัดหน้าจอเว็บด้วย Chrome DevTools screencast แล้วเข้ารหัสเป็น MP4 (ffmpeg ที่มากับ Remotion) */
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
export const FFMPEG = path.join(ROOT, 'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe');
export const SITE = process.env.SITE || 'https://takiang71.github.io/fire-map-dpky/';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function open({ w = 1920, h = 1080, mobile = false, query = '', dsf } = {}) {
  const b = await puppeteer.launch({
    executablePath: CHROME, headless: process.env.HEADFUL ? false : 'new', defaultViewport: null,
    args: [`--window-size=${w},${h}`, '--hide-scrollbars', '--no-first-run', '--mute-audio',
      '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-angle=d3d11',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  });
  const p = await b.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: dsf || (mobile ? 2 : 1), isMobile: mobile, hasTouch: mobile });
  if (mobile) await p.setUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36');
  await p.goto(SITE + query, { waitUntil: 'networkidle2', timeout: 120000 });
  await p.waitForFunction(() => typeof map !== 'undefined' && map.loaded && map.loaded(), { timeout: 60000 }).catch(() => {});
  await sleep(5000);
  return { b, p };
}

/* ถ่ายทีละเฟรม (ไม่ขึ้นกับความเร็วเครื่อง): snap() = 1 เฟรม · hold(n) = ค้างภาพ n เฟรม · idle() = รอแผนที่วาดเสร็จ
   cam(n, fn) = เลื่อนกล้องทีละเฟรม fn(t 0..1) → camera · live(ms) = ถ่ายต่อเนื่องตามเวลาจริง (แอนิเมชันของหน้าเว็บ) */
export async function film(p, name, { w = 1920, h = 1080, clip = true } = {}) {
  const s = await p.createCDPSession();
  const dir = path.join(ROOT, 'record/tmp', name);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  let i = 0, last = null; const MK = {};
  const put = buf => { last = buf; fs.writeFileSync(path.join(dir, `f${String(i++).padStart(5, '0')}.jpg`), buf); };
  const F = {
    async snap() { const r = await s.send('Page.captureScreenshot', clip ? { format: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: w, height: h, scale: 1 } } : { format: 'jpeg', quality: 90 }); put(Buffer.from(r.data, 'base64')); },
    async hold(n) { if (!last) await F.snap(), n--; for (let k = 0; k < n; k++) put(last); },
    async idle(max = 6000) { await p.evaluate(m => new Promise(r => { const t = setTimeout(r, m); map.once('idle', () => { clearTimeout(t); r(); }); map.triggerRepaint(); }), max).catch(() => {}); },
    async cam(n, fn) { for (let k = 0; k < n; k++) { await p.evaluate(c => { map.jumpTo(c); }, fn(n === 1 ? 1 : k / (n - 1))); await F.idle(); await F.snap(); } },
    /* ถ่ายตามเวลาจริง: ถ้าเครื่องถ่ายไม่ทัน 30 ภาพ/วิ จะค้างภาพเดิมเติมให้ความยาวคลิปเท่าเวลาจริง */
    async live(ms) { const t0 = Date.now(), i0 = i; while (Date.now() - t0 < ms) { await F.snap(); const want = i0 + Math.round((Date.now() - t0) / 1000 * 30); if (want > i) await F.hold(want - i); } },
    get n() { return i; },
    /* จดเวลา (วินาทีในคลิป) ของเหตุการณ์ → src/marks.json ใช้ตั้งเวลาข้อความในวิดีโอ */
    mark(k) { MK[k] = +(i / 30).toFixed(2); },
    async end() {
      const out = path.join(ROOT, 'public/clips', name + '.mp4');
      fs.mkdirSync(path.dirname(out), { recursive: true });
      const r = spawnSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', '30', '-i', 'f%05d.jpg',
        '-vf', `scale=${w}:${h}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', out], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
      if (r.status) throw new Error('ffmpeg: ' + r.stderr);
      fs.rmSync(dir, { recursive: true, force: true });
      const mf = path.join(ROOT, 'src/marks.json'), M = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : {};
      M[name] = { ...MK, end: +(i / 30).toFixed(2) }; fs.writeFileSync(mf, JSON.stringify(M, null, 1));
      console.log(`  ${name}.mp4 · ${i} เฟรม · ${(i / 30).toFixed(1)} วิ`);
    },
  };
  return F;
}

/* ค่อยๆ เปลี่ยนแบบนุ่มนวล */
export const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const lerp = (a, b, t) => a + (b - a) * t;

/* คลิก element ด้วยเมาส์จริง (เห็นการกดในวิดีโอ) */
export async function click(p, sel) {
  const e = await p.waitForSelector(sel, { visible: true, timeout: 15000 });
  await e.click();
}
export const ev = (p, fn, ...a) => p.evaluate(fn, ...a);
