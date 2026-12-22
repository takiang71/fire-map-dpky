/* ตัวช่วยอัดหน้าจอเว็บด้วย Chrome DevTools screencast แล้วเข้ารหัสเป็น MP4 (ffmpeg ที่มากับ Remotion) */
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
export const FFMPEG = path.join(ROOT, 'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe');
export const SITE = process.env.SITE || 'https://takiang71.github.io/fire-map-dpky/';
export const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function open({ w = 1920, h = 1080, mobile = false, query = '', dsf, hot = mobile, init, arg } = {}) {
  const b = await puppeteer.launch({
    executablePath: CHROME, headless: process.env.HEADFUL ? false : 'new', defaultViewport: null,
    args: [`--window-size=${w},${h}`, '--hide-scrollbars', '--no-first-run', '--mute-audio',
      '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-angle=d3d11',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  });
  const p = await b.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: dsf || (mobile ? 2 : 1), isMobile: mobile, hasTouch: mobile });
  if (mobile) await p.setUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36');
  /* นาฬิกาเสมือน: F.vt() หยุดเวลาของหน้าแล้วเดินทีละ 1/30 วิ → การซูมของเว็บเองถ่ายได้ครบทุกเฟรม */
  await p.evaluateOnNewDocument(() => {
    const real = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window); let on = false, v = 0, off = 0;
    performance.now = () => on ? v : real() + off;
    window.requestAnimationFrame = cb => raf(() => cb(performance.now()));
    window.__vt = {
      start() { v = performance.now(); on = true; },
      stop() { off = v - real(); on = false; document.getAnimations().forEach(a => { if (a.__vt) { a.__vt = 0; a.play(); } }); },
      step(ms) { v += ms; document.getAnimations().forEach(a => { try { if (!a.__vt) { a.pause(); a.__vt = 1; a.currentTime = 0; } const t = a.currentTime + ms, end = a.effect.getComputedTiming().endTime; if (t >= end) a.finish(); else a.currentTime = t; } catch (e) { } }); },
      settle(max) { return new Promise(r => { const t0 = real(); let n = 0; const f = () => { n++; if (n >= 2 && (map.areTilesLoaded() || real() - t0 > max)) return r(); map.triggerRepaint(); raf(f); }; raf(f); }); },
    };
  });
  if (init) await p.evaluateOnNewDocument(init, arg);
  await p.goto(SITE + query, { waitUntil: 'networkidle2', timeout: 120000 });
  await p.waitForFunction(() => typeof map !== 'undefined' && map.loaded && map.loaded(), { timeout: 60000 }).catch(() => {});
  await sleep(5000);
  /* ปิดจุดความร้อนสดของวันที่อัด (ผู้ใช้สั่ง 22 ธ.ค. 69) — ฉากจุดจำลองเปิดกลับเองพร้อมกดแสดงตัวอย่าง */
  if (!hot) { await p.evaluate(() => { const s = document.querySelector('.sw[data-k="hot"]'); if (s && S.hot) s.click(); }); await sleep(600); }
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
    /* ถ่ายตามเวลาเสมือน (ใช้ช่วงที่เว็บซูม/เลื่อนแผนที่เอง): ลื่นทุกเฟรม ไม่ขึ้นกับความเร็วเครื่อง · sp = ความเร็ว (0.5 = ซูมช้าลงครึ่งหนึ่ง) */
    async vt(ms, sp = 1) { await p.evaluate(() => __vt.start()); try { for (let k = 0; k < Math.round(ms / 1000 * 30); k++) { await p.evaluate(async d => { __vt.step(d); await __vt.settle(1500); }, 1000 / 30 * sp); await F.snap(); } } finally { await p.evaluate(() => __vt.stop()); } },
    /* ค้างภาพจนถึงวินาทีที่กำหนดในคลิป (ให้คลิปยาวพอดีเสียง ไม่ต้องยืด) */
    async until(sec) { const n = Math.round(sec * 30) - i; if (n > 0) await F.hold(n); else if (n < 0) console.log('  เกินเวลา', -n, 'เฟรม'); },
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
/* เร่ง/ผ่อนนุ่มกว่า ease (ความเร็วสูงสุด 1.6 เท่า ไม่ใช่ 3 เท่า) */
export const soft = t => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, t)))) / 2;
/* กล้องซูมรอบจุดตรึงบนจอ: เลื่อนศูนย์กลางตามสัดส่วน 2^-ซูม ภาพจึงไม่ไถลเร็วขึ้นตอนซูมลึก · A,B = {c:[lng,lat], z} */
export const zoomCam = (A, B, e) => { const d = B.z - A.z, k = Math.abs(d) < .01 ? e : (1 - 2 ** (-d * e)) / (1 - 2 ** -d); return { center: [lerp(A.c[0], B.c[0], k), lerp(A.c[1], B.c[1], k)], zoom: lerp(A.z, B.z, e) }; };

/* คลิก element ด้วยเมาส์จริง (เห็นการกดในวิดีโอ) */
export async function click(p, sel) {
  const e = await p.waitForSelector(sel, { visible: true, timeout: 15000 });
  await e.click();
}
export const ev = (p, fn, ...a) => p.evaluate(fn, ...a);
