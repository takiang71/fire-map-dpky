/* ตัวอัดหน้าจอทีละเฟรม + เคอร์เซอร์/วงกรอบ (ใช้ร่วมกันโดย record.mjs และ record-fz.mjs) */
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process'; import { once } from 'events';
import { sleep, ease, lerp, FFMPEG } from '../record/lib.mjs'; import { SET } from './set.mjs';
const D = JSON.parse(fs.readFileSync(SET.vjson, 'utf8')); fs.mkdirSync(SET.clips, { recursive: true }); fs.mkdirSync(SET.marks, { recursive: true });

export async function rec(name, p, { mob } = {}) {
  const s = await p.createCDPSession(), out = path.join(SET.clips, name + '.mp4');
  const size = mob ? '780:1688' : '2304:1188';
  const ff = spawn(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '30', '-i', '-', '-vf', `scale=${size}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '17', '-preset', 'veryfast', '-g', '30', out], { stdio: ['pipe', 'ignore', 'inherit'] });
  let n = 0, last = null, st = 0, dur = 0; const M = { steps: {}, zoom: [] }; let cur = mob ? [200, 500] : [760, 420];
  const put = async b => { last = b; n++; if (!ff.stdin.write(b)) await once(ff.stdin, 'drain'); };
  const E = (f, ...a) => p.evaluate(f, ...a);
  const box = async q => { const r = await E(q => { const L = (Array.isArray(q) ? q : [q]).map(x => x.startsWith('js:') ? eval(x.slice(3)) : document.querySelector(x)).filter(Boolean).map(e => e.getBoundingClientRect()).filter(r => r.width); if (!L.length) return null; const x = Math.min(...L.map(r => r.left)), y = Math.min(...L.map(r => r.top)); return { x, y, w: Math.max(...L.map(r => r.right)) - x, h: Math.max(...L.map(r => r.bottom)) - y }; }, q); if (!r) throw new Error('ไม่พบ ' + q); return r; };
  const h = {
    p, E, box,
    async snap() { const r = await s.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); await put(Buffer.from(r.data, 'base64')); },
    async hold(sec) { if (!last) await h.snap(); for (let k = Math.round(sec * 30); k > 0; k--) await put(last); },
    /* ค้างภาพจนถึงสัดส่วน f ของความยาวเสียงท่อนนี้ */
    async till(f) { await h.snap(); const k = Math.round(f * dur * 30) - (n - st); if (k > 0) await h.hold(k / 30); },
    async vt(ms, sp = 1) { await E(() => __vt.start()); try { for (let k = 0; k < Math.round(ms / 1000 * 30); k++) { await E(async d => { __vt.step(d); await __vt.settle(1200); }, 1000 / 30 * sp); await h.snap(); } } finally { await E(() => __vt.stop()); } },
    wait: sleep,
    async cursor(x, y) { cur = [x, y]; await E((x, y, mob) => {
      let c = document.getElementById('vcur');
      if (!c) {
        c = document.createElement('div'); c.id = 'vcur';
        c.innerHTML = mob ? '<div style="width:34px;height:34px;margin:-13px 0 0 -11px;border-radius:50%;background:rgba(232,89,12,.45);border:2px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.4)"></div>' : '<svg width="32" height="32" viewBox="0 0 24 24"><path d="M5 2.5l14 10.2-6.3 1.2 3.8 7-2.9 1.5-3.8-7.1L5 20z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
        c.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;left:0;top:0;filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))'; document.documentElement.appendChild(c);
        const t = document.createElement('style'); t.textContent = '.vring{position:fixed;z-index:2147483645;pointer-events:none;border:4px solid #ff9d00;border-radius:14px;box-shadow:0 0 0 3px rgba(255,255,255,.85),0 0 22px rgba(255,140,0,.7)}.vtap{position:fixed;z-index:2147483646;pointer-events:none;border-radius:50%;border:4px solid #ffb000}'; document.head.appendChild(t);
      }
      c.style.transform = `translate(${x - 6}px,${y - 3}px)`;
    }, x, y, !!mob); },
    async glide(x, y, k = 16) { const [a, b] = cur; if (Math.hypot(a - x, b - y) < 3) return; for (let i = 1; i <= k; i++) { const t = ease(i / k); await h.cursor(lerp(a, x, t), lerp(b, y, t)); await h.snap(); } await p.mouse.move(x, y); },
    async point(q, k) { const r = await box(q); await h.glide(r.x + r.w / 2, r.y + r.h / 2, k); return r; },
    async ripple(x, y) { for (let i = 1; i <= 6; i++) { await E((x, y, i) => { let e = document.querySelector('.vtap'); if (!e) { e = document.createElement('div'); e.className = 'vtap'; document.documentElement.appendChild(e); } const r = 8 + i * 5; e.style.cssText = `left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px;opacity:${1 - i / 7}`; if (i === 6) e.remove(); }, x, y, i); await h.snap(); } },
    async at(x, y, k) { await h.glide(x, y, k); await h.ripple(x, y); mob ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y); },
    async go(q, k) { const r = await box(q); await h.at(r.x + r.w / 2, r.y + r.h / 2, k); },
    async ring(q, pad = 5) { await E(() => document.querySelectorAll('.vring').forEach(e => e.remove())); if (q) { const r = await box(q); await E((r, d) => { const e = document.createElement('div'); e.className = 'vring'; const x = Math.max(3, r.x - d), y = Math.max(3, r.y - d); e.style.cssText = `left:${x}px;top:${y}px;width:${Math.min(innerWidth - 3, r.x + r.w + d) - x}px;height:${Math.min(innerHeight - 3, r.y + r.h + d) - y}px;box-sizing:border-box`; document.documentElement.appendChild(e); }, r, pad); } await h.snap(); },
    /* กล้องซูมทำใน Remotion (จดกรอบไว้) · null = กลับเต็มจอ */
    async zoom(q, max = 1.7) { const r = q ? (typeof q === 'object' && !Array.isArray(q) ? q : await box(q)) : null; M.zoom.push({ f: n, r, max }); },
    async scroll(q, to, k = 40) { const [a, b] = await E((q, to, pad) => { const e = document.querySelector(q), m = e.scrollHeight - e.clientHeight; let t = to; if (typeof to === 'string') { const x = to.startsWith('js:') ? eval(to.slice(3)) : document.querySelector(to); t = e.scrollTop + x.getBoundingClientRect().top - e.getBoundingClientRect().top - pad; } return [e.scrollTop, Math.max(0, Math.min(m, t))]; }, q, to, h.pad ?? 12); for (let i = 1; i <= k; i++) { await E((q, y) => { document.querySelector(q).scrollTop = y; }, q, lerp(a, b, ease(i / k))); await h.snap(); } },
    async cam(k, fn) { for (let i = 0; i < k; i++) { await E(async c => { map.jumpTo(c); await __vt.settle(2500); }, fn(k === 1 ? 1 : i / (k - 1))); await h.snap(); } },
    async sel(q, v) { await E((q, v) => { const s = document.querySelector(q); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, q, v); },
    js: c => p.evaluate(c),
  };
  h.run = async (steps, A) => {
    for (const { k } of steps) {
      st = n; dur = D[k].d;
      try { await A[k](h); } catch (e) { console.log(`  !! ${name}/${k}: ${e.message.split('\n')[0]}`); process.exitCode = 1; }
      await h.snap(); M.steps[k] = [st, n];
    }
    ff.stdin.end(); await once(ff, 'close');
    M.n = n; fs.writeFileSync(path.join(SET.marks, name + '.json'), JSON.stringify(M)); console.log(`${name} · ${n} เฟรม · ${(n / 30).toFixed(0)} วิ`);
  };
  await h.cursor(...cur);
  return h;
}
