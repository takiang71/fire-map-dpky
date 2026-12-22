/* อัดคลิปวิดีโอสอนใช้งานจากเว็บจริง: node tutorial/record.mjs home card …  (ไม่ใส่ชื่อ = ทุกคลิป)
   ทำทีละขั้นตามรหัสใน script.mjs · จดเฟรมเริ่ม/จบของแต่ละขั้น + จุดซูม → src/tut-marks/<clip>.json
   ภาพเคลื่อนไหวถ่ายด้วยนาฬิกาเสมือน (h.vt) · ช่วงรอโหลดใช้ h.wait (ไม่ถูกอัด) */
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process'; import { once } from 'events';
import { open, sleep, ease, lerp, soft, zoomCam, ROOT, FFMPEG } from '../record/lib.mjs';
import { CH } from './script.mjs';
const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/tut-voice.json'), 'utf8')), W = 1440, H = 742;

async function rec(name, p, { mob } = {}) {
  const s = await p.createCDPSession(), out = path.join(ROOT, 'public/tutorial/clips', name + '.mp4');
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
    M.n = n; fs.writeFileSync(path.join(ROOT, 'src/tut-marks', name + '.json'), JSON.stringify(M)); console.log(`${name} · ${n} เฟรม · ${(n / 30).toFixed(0)} วิ`);
  };
  await h.cursor(...cur);
  return h;
}
const desk = (o = {}) => open({ w: W, h: H, dsf: 1.6, hot: true, ...o });
const DEMO = `(()=>{const b=document.getElementById('bDemo');if(b.getAttribute('aria-checked')!=='true')b.click()})()`;
const NOHOT = `(()=>{const s=document.querySelector('.sw[data-k="hot"]');if(S.hot)s.click()})()`;
const HIDEMORE = `(()=>{const t=document.createElement('style');t.textContent='#more{display:none!important}';document.head.appendChild(t)})()`;
const HOMEV = `document.getElementById('bHome').click()`;
/* จุดตัวอย่างในป่าดิบแล้งเขาใหญ่ */
const HSPT = `(()=>{const g=h=>Math.hypot(h.lon-101.448,h.lat-14.434);const h=[...HS].sort((a,b)=>g(a)-g(b))[0];const q=map.project([h.lon,h.lat]);return {x:q.x,y:q.y}})()`;
const rowTo = k => `js:document.querySelector('.sw[data-k="${k}"]').closest('.row')`;
const sw = k => `.sw[data-k="${k}"]`;
const CTL = '#bLoc', CTR = '#bHome';

const CLIPS = {
  async home() {
    const { b, p } = await desk({ hot: false }); await p.evaluate(HIDEMORE); const h = await rec('home', p), UPD = `js:[...document.querySelectorAll('#left .lhd *')].filter(e=>/^อัปเดต \\d/.test(e.textContent.trim())).pop().parentElement`;
    return [b, h, {
      async b1() { await h.ring('#left .lhd'); await h.till(.42); await h.ring('js:({getBoundingClientRect:()=>new DOMRect(425,60,985,480)})'); await h.till(.68); await h.ring([CTL, CTR]); await h.till(1); await h.ring(null); },
      async b2() { await h.zoom('#left .lhd', 1.5); await h.js(`document.querySelector('.sw[data-k="hot"]').click()`); await h.go('#bDemo'); await h.vt(600); await h.wait(2500); await h.ring('js:document.getElementById("bDemo").parentElement'); await h.till(.97); await h.ring(null); },
      async b3() { await h.ring('#stats'); await h.till(1); await h.ring(null); },
      async b4() { await h.ring(UPD, 3); await h.till(1); await h.ring(null); },
      async b5() { await h.zoom(null); await h.go(`js:[...document.querySelectorAll('#stats *')].filter(e=>/อช\\.เขาใหญ่$/.test(e.textContent.trim())).pop()`); await h.vt(2200, .8); await h.till(1); },
      async b6() { await h.js(HOMEV); await h.wait(2500); await h.zoom({ x: 0, y: 400, w: 420, h: 330 }, 1.7); await h.ring(['#bHide', '#bFd', '#bBn']); await h.till(.45); await h.ring(['#bStat', '#bPlay', '#bWch', '#bKnow', `js:[...document.querySelectorAll('.btns a,.btns button')].find(e=>/คู่มือ/.test(e.textContent))`]); await h.till(1); await h.ring(null); },
      async b7() { await h.zoom(null); await h.hold(.4); await h.go('#lcol'); await h.vt(900); await h.till(.66); await h.go('#lcol'); await h.vt(900); },
      async b8() { await h.zoom({ x: 940, y: 0, w: 500, h: 300 }, 1.7); await h.go('#orb .obh'); await h.vt(600); await h.wait(700); await h.till(1); await h.go('#orb .obh', 8); await h.vt(400); },
      async b9() { await h.zoom(null); await h.go('#dmo-b'); await h.vt(300); await h.wait(3500); await h.till(.62); await h.go('#dmo-b', 6); await h.vt(300); await h.wait(3000); },
    }];
  },
  async card() {
    const { b, p } = await desk(); await p.evaluate(HIDEMORE); await p.evaluate(DEMO); await sleep(3000); const h = await rec('card', p);
    const LEG = `js:[...document.querySelectorAll('body *')].filter(e=>/^รอบดาวเทียม \\(24/.test(e.textContent.trim())&&e.getBoundingClientRect().width>150).pop().parentElement`;
    return [b, h, {
      async c1() { const q = await h.js(HSPT); await h.zoom({ x: 480, y: 90, w: 480, h: 250 }, 1.6); await h.glide(q.x + 14, q.y + 20); await h.till(1); },
      async c2() { await h.zoom({ x: 1000, y: 400, w: 440, h: 300 }, 1.7); let r; try { r = await h.box(LEG); } catch { r = null; } await h.ring(r ? LEG : null); await h.till(1); await h.ring(null); },
      async c3() { await h.zoom(null); await h.scroll('#left', '#pcard', 45); await h.zoom({ x: 0, y: 0, w: 430, h: 330 }, 1.75); await h.ring('#p-kp'); await h.till(1); await h.ring(null); },
      async c4() { await h.ring(`js:document.querySelector('#pcard [data-sats]')||document.querySelector('#pcard [data-sat]').parentElement`, 3); await h.till(.5); await h.ring('#pcard [data-xdy]', 3); await h.till(1); await h.ring(null); },
      async c5() { await h.scroll('#left', '#p-cmp', 25); await h.zoom({ x: 0, y: 0, w: 430, h: 400 }, 1.7); await h.ring(['#p-cmp', '#p-ch']); await h.till(1); await h.ring(null); },
      async c6() { await h.zoom(null); await h.scroll('#left', '#p-md', 30); await h.go('#p-tb [data-t="pa"]'); await h.vt(200); await h.till(.5); await h.go('#pcard .pl [data-i="0"], #pcard [data-i="0"]'); await h.vt(2200, .8); await h.till(1); },
      async c7() { await h.js(HOMEV); await h.wait(1500); await h.scroll('#left', 99999, 25); await h.go('#p-tbl'); await h.vt(500); await h.wait(600); await h.till(.62); await h.go('#md [data-v="48"]', 10); await h.vt(200); await h.go('#md [data-v="fyp"]', 10); await h.vt(200); await h.wait(1500); await h.till(1); },
    }];
  },
  async detail() {
    const { b, p } = await desk(); await p.evaluate(HIDEMORE); await p.evaluate(DEMO); await sleep(3000); const h = await rec('detail', p), RB = '#dp .rb';
    const PZ = { x: 1040, y: 0, w: 400, h: 560 };
    return [b, h, {
      async d1() { const q = await h.js(HSPT); await h.at(q.x, q.y); await h.vt(2600, .8); await h.wait(9000); await h.till(1); },
      async d2() { await h.zoom(PZ, 1.45); await h.till(1); },
      async d3() { await h.zoom({ x: 1040, y: 0, w: 400, h: 200 }, 1.75); await h.ring(['#d-wy', '#d-go'], 3); await h.till(1); await h.ring(null); },
      async d4() { await h.zoom(PZ, 1.45); await h.scroll(RB, `js:[...document.querySelectorAll('#dp .rb *')].filter(e=>/^ประวัติในบริเวณนี้/.test(e.textContent.trim())).pop().parentElement`, 40); await h.till(.75); await h.js('1'); await h.scroll(RB, await h.js(`document.querySelector('#dp .rb').scrollTop+260`), 40); await h.till(1); },
      async d5() { await h.scroll(RB, 'js:document.getElementById("d-zm").closest("h4")', 45); await h.till(.55); await h.scroll(RB, 'js:document.getElementById("d-zm").closest("h4")', 2); await h.go('#dur [data-h="24"]'); await h.vt(200); await h.wait(3500); await h.till(1); },
      async d6() { await h.zoom(null); await h.scroll(RB, 'js:document.getElementById("d-zm").closest("h4")', 6); await h.go('#d-zm', 12); await h.vt(2200, .9); await h.wait(2500); await h.snap(); await h.till(.5); await h.js(`map.easeTo({zoom:map.getZoom()-1.6,duration:1500})`); await h.vt(1600); await h.wait(1500); await h.till(1); },
      async d7() { await h.scroll(RB, '#d-adj', 30); await h.zoom(PZ, 1.45); await h.go('#d-adj', 10); await h.vt(400); await h.wait(500); await h.till(1); },
      async d8() { await h.till(1); },
      async d9() { await h.scroll(RB, 99999, 70); await h.till(1); await h.zoom(null); },
    }];
  },
  async map() {
    const { b, p } = await desk({ hot: false }); await p.evaluate(HIDEMORE); await p.evaluate(`map.panBy([0,-165],{duration:0})`); await sleep(3000); const h = await rec('map', p); let c0;
    const type = async t => { for (let i = 1; i <= t.length; i++) { await h.E(v => { const q = document.getElementById('gz-q'); q.value = v; q.dispatchEvent(new Event('input', { bubbles: true })); }, t.slice(0, i)); await h.wait(120); await h.snap(); await h.hold(.1); } };
    return [b, h, {
      async e1() { await h.at(900, 550); await h.vt(500); await h.wait(4500); await h.zoom({ x: 640, y: 60, w: 520, h: 510 }, 1.45); await h.till(1); },
      async e2() { await h.zoom(null); await h.js(`document.querySelectorAll('.maplibregl-popup-close-button').forEach(e=>e.click())`); c0 = await h.js(`({c:map.getCenter().toArray(),z:map.getZoom()})`); const B = { c: [101.75, 14.3], z: 9.6 }; await h.cam(85, t => zoomCam(c0, B, soft(t))); await h.cam(100, t => ({ center: B.c, zoom: B.z, pitch: 45 * soft(t), bearing: 35 * soft(t) })); await h.till(1); },
      async e3() { await h.go('#b3d'); await h.wait(3500); const a = await h.js(`({center:map.getCenter().toArray(),zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing()})`); await h.cam(110, t => ({ center: a.center, zoom: a.zoom + 1.2 * soft(t), pitch: lerp(a.pitch, 62, soft(t)), bearing: a.bearing + 40 * soft(t) })); await h.till(1); },
      async e4() { await h.js(`document.getElementById('b3d').click()`); await h.go('#bHome'); await h.vt(1800); await h.wait(1500); if (await h.js(`Math.abs(map.getBearing())+Math.abs(map.getPitch())>1||Math.abs(map.getZoom()-${c0.z})>.3`)) { await h.js(HOMEV); await h.vt(1500); } await h.wait(1500); await h.till(1); },
      async e5() { await h.go('#bSr'); await h.vt(300); await h.wait(1800); await h.zoom({ x: 410, y: 0, w: 460, h: 400 }, 1.5); await type('บุพราหมณ์'); await h.wait(1200); await h.till(1); },
      async e6() { await h.go('#gz-r [data-i="0"]'); await h.zoom(null); await h.vt(2200, .8); await h.wait(1500); await h.till(1); },
      async e7() { await h.js(`document.getElementById('gz-x')&&document.getElementById('gz-x').getClientRects().length&&document.getElementById('gz-x').click()`); await h.zoom({ x: 700, y: 420, w: 740, h: 322 }, 1.6); await h.point('#bLoc'); await h.ring('#bLoc', 4); await h.till(1); await h.ring(null); },
    }];
  },
  async layers() {
    const { b, p } = await desk({ hot: false }); await p.evaluate(HIDEMORE); await p.evaluate(`document.getElementById('lcol').click()`); await sleep(1500); const h = await rec('layers', p), RB = '#right .rb';
    /* เลื่อนให้แถวอยู่ราว 1 ใน 4 ของแผงก่อนกด แล้วตรวจว่าสวิตช์เปิดจริง (กล่องใต้แถวเปิด/ปิดทำให้ตำแหน่งเลื่อน) */
    const on = async (k, w = 3500) => { await h.wait(500); const y = await h.js(`(()=>{const e=document.querySelector("#right .rb"),r=document.querySelector('.sw[data-k="${k}"]').getBoundingClientRect();return e.scrollTop+r.top-e.getBoundingClientRect().top-150})()`); await h.scroll(RB, y, 24); await h.go(sw(k), 12); await h.wait(150); if (await h.js(`document.querySelector('.sw[data-k="${k}"]').getAttribute("aria-checked")`) !== "true") throw new Error("ชั้นไม่เปิด " + k); await h.vt(250); await h.wait(w); await h.snap(); };
    const off = async k => { await h.js(`document.querySelector('.sw[data-k="${k}"]').click()`); };
    return [b, h, {
      async f1() { await h.go('#bLay'); await h.vt(900); await h.ring('#right', 0); await h.till(1); await h.ring(null); },
      async f2() { await h.scroll(RB, 0, 2); await h.go('#right [data-b="sat"]'); await h.vt(200); await h.wait(4500); await h.till(.62); await h.go('#right [data-b="detail"]', 8); await h.wait(4500); await h.till(1); await h.go('#right [data-b="natural"]', 8); await h.wait(4500); await h.snap(); },
      async f3() { await on('fwi'); await h.till(.55); await off('fwi'); await on('kdd'); await h.till(1); await off('kdd'); },
      async f4() { await on('rep', 5000); await h.till(1); await off('rep'); },
      async f5() { await on('ftype', 5000); await h.till(.4); await off('ftype'); await on('chm', 5000); await h.till(.68); await off('chm'); await on('ndmi', 5000); await h.till(1); await off('ndmi'); },
      async f6() { await on('wx', 4000); await h.vt(700); await h.till(.4); await off('wx'); await on('pm', 4000); await h.till(.7); await off('pm'); await on('vr', 4500); await h.till(1); await off('vr'); },
      async f7() { await on('strm', 5000); await h.till(.4); await on('rsv', 3500); await h.till(.65); await on('wqd', 4000); await h.till(1); for (const k of ['strm', 'rsv', 'wqd']) await off(k); },
      async f8() { await on('rgr', 3500); await h.till(.45); await on('hlp', 3000); await h.till(.7); await on('stn', 3000); await h.till(1); },
      async f9() { await h.scroll(RB, 0, 35); await h.zoom({ x: 1040, y: 0, w: 400, h: 330 }, 1.6); await h.go('#vw-cp'); await h.vt(300); await h.ring('#vw-cp', 4); await h.till(1); await h.ring(null); },
      async f10() { const q = `js:[...document.querySelectorAll('#right *')].filter(e=>/^ตั้งที่เลือกเป็นค่าเริ่มต้น$/.test(e.textContent.trim())).pop()`; await h.point(q); await h.ring(q, 4); await h.till(1); await h.ring(null); },
    }];
  },
  async fire() {
    const { b, p } = await desk({ hot: false }); await p.evaluate(HIDEMORE); await sleep(500); const h = await rec('fire', p); const Z = { x: 0, y: 0, w: 430, h: 430 };
    return [b, h, {
      async g1() { await h.go('#bFd'); await h.vt(300); await h.wait(2500); await h.scroll('#left', '#fcard', 40); await h.zoom(Z, 1.55); await h.point('#fd-fys'); await h.ripple(200, 90); await h.sel('#fd-fys', await h.js(`document.getElementById('fd-fys').options[1].value`)); await h.wait(1500); await h.ring(['#fd-fys', '#fd-ags']); await h.till(1); await h.ring(null); },
      async g2() { h.pad = 55; await h.ring('#fd-kp'); await h.till(.6); await h.ring(null); await h.scroll('#left', '#fd-cmp', 30); await h.till(1); },
      async g3() { await h.scroll('#left', '#fd-gb', 25); await h.ring(['#fd-gb', '#fd-gl']); await h.till(1); await h.ring(null); },
      async g4() { await h.scroll('#left', await h.js(`(()=>{const l=document.getElementById('left');return l.scrollTop+document.getElementById('fd-add').getBoundingClientRect().top-330})()`), 35); await h.ring('#fd-add'); await h.point('#fd-add'); await h.till(1); await h.ring(null); await h.zoom(null); },
      async g5() { h.pad = 12; await h.scroll('#left', 0, 30); await h.go('#bBn'); await h.vt(300); await h.wait(4500); await h.sel('#bz-fys', '2569'); await h.wait(5000); await h.scroll('#left', '#bz-kp', 35); await h.till(.75); await h.scroll('#left', '#bz-gb', 25); await h.till(1); },
      async g6() { await h.scroll('#left', '#bzcard', 30); await h.zoom(Z, 1.55); await h.till(1); },
    }];
  },
  async ba() {
    const { b, p } = await desk({ query: '?ba=20240205-14534-102069' }); await p.waitForSelector('#ba-p input', { visible: true, timeout: 30000 });
    await p.evaluate(() => { for (const i of ['ba-k', 'ba-e']) { const e = document.getElementById(i); if (e.checked) e.click(); } }); await sleep(2500);
    const drag = async (h, a, z, n) => { for (let k = 1; k <= n; k++) { await h.E(v => { const e = document.querySelector('#ba-p input'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); const r = e.getBoundingClientRect(), c = document.getElementById('vcur'); if (c) c.style.transform = `translate(${r.left + r.width * v / 100 - 6}px,${r.top + r.height * .55}px)`; }, lerp(a, z, ease(k / n))); await h.snap(); } };
    const h = await rec('ba', p);
    return [b, h, {
      async g7() { await h.zoom({ x: 235, y: 45, w: 970, h: 660 }, 1.3); await drag(h, 50, 95, 30); await h.till(.45); await drag(h, 95, 5, 75); await h.till(.9); await drag(h, 5, 50, 30); await h.till(1); },
      async g8() { const sc = await h.js(`(()=>{let e=document.getElementById("ba-e");while(e&&!(e.scrollHeight>e.clientHeight+4&&/auto|scroll/.test(getComputedStyle(e).overflowY)))e=e.parentElement;if(e)e.dataset.vs=1;return !!e})()`); if (sc) await h.scroll("[data-vs]", 99999, 25); await h.go('#ba-k'); await h.wait(1200); await h.till(.35); await h.go('#ba-e', 8); await h.wait(1200); await h.till(1); },
    }];
  },
  async stat() {
    const { b, p } = await desk({ hot: false }); await p.evaluate(HIDEMORE); const h = await rec('stat', p); const Z = { x: 0, y: 0, w: 430, h: 480 }; let SC;
    return [b, h, {
      async h1() { await h.go('#bStat'); await h.vt(500); await h.wait(2500); SC = await h.js(`(()=>{let e=document.getElementById('hcard');while(e&&!(e.scrollHeight>e.clientHeight+4&&/auto|scroll/.test(getComputedStyle(e).overflowY)))e=e.parentElement;return '#'+e.id})()`); await h.scroll(SC, '#hcard', 15); await h.zoom(Z, 1.5); await h.ring([`#hcard [data-v="hs"]`, `#hcard [data-v="xt"]`]); await h.till(1); await h.ring(null); },
      async h2() { h.pad = 215; await h.scroll(SC, `js:document.querySelector('#hcard button[data-k="fy"]').parentElement`, 30); await h.go('#hcard button[data-k="fy"][data-v="2563"]'); await h.wait(300); if (!/2563|63/.test(await h.js(`document.querySelector("#hcard").innerText.slice(0,900)`))) throw new Error("กรองปีไม่ติด"); await h.vt(200); await h.wait(900); await h.till(.55); await h.go('#hcard button[data-k="mo"][data-v="4"]', 12); await h.vt(200); await h.wait(900); await h.zoom(null); await h.till(1); },
      async h3() { await h.scroll(SC, `js:document.querySelector('#hcard button[data-k="ar"]').parentElement`, 40); await h.till(.45); await h.scroll(SC, `js:document.querySelector('#hcard button[data-k="pv"]').parentElement`, 40); await h.till(1); },
      async h4() { await h.scroll(SC, `js:document.getElementById('pb-o')`, 25); await h.go('#pb-o'); await h.vt(900); await h.wait(2500); await h.js(`document.querySelector('#pb-sp [data-v="1"]').click();document.getElementById('lcol').click()`); await h.vt(900); await h.wait(1500); await h.go('#pb-p'); await h.vt(5500); },
      async h5() { await h.ring('#pb-sp'); await h.vt(2600); await h.ring(null); const q = await h.box('js:document.querySelector("#pb-p").parentElement.querySelector("input[type=range]")'); await h.glide(q.x + q.w * .55, q.y + q.h / 2, 14); await h.js(`(()=>{const b=document.getElementById("pb-p");if(/หยุด/.test(b.textContent))b.click()})()`); for (let i = 0; i <= 45; i++) { const t = .55 + .3 * ease(i / 45); await h.E(t => { const e = document.querySelector("#pb-p").parentElement.querySelector("input[type=range]"); e.value = +e.min + (e.max - e.min) * t; e.dispatchEvent(new Event("input", { bubbles: true })); }, t); await h.cursor(q.x + q.w * t, q.y + q.h / 2); await h.snap(); } await h.till(1); },
    }];
  },
  async tools() {
    const { b, p } = await desk({ hot: false }); await p.evaluate(HIDEMORE); await p.evaluate(`document.getElementById('lcol').click()`); await sleep(1000); await p.evaluate(() => map.jumpTo({ center: [101.42, 14.42], zoom: 11.6 })); await sleep(5000); const h = await rec('tools', p);
    return [b, h, {
      async j1() { await h.go('#bMs'); await h.vt(400); await h.at(520, 300); await h.wait(300); await h.at(690, 220); await h.wait(300); await h.till(1); },
      async j2() { await h.at(860, 380, 12); await h.wait(300); await h.at(650, 480, 12); await h.wait(300); await h.at(520, 300, 12); await h.wait(2500); await h.vt(200); await h.ring('#ms').catch(() => {}); await h.till(1); await h.ring(null); },
      async j3() { await h.js(`document.getElementById('ms-x')&&document.getElementById('ms-x').click();if(document.getElementById('ms-x')&&document.getElementById('ms-x').getClientRects().length)document.getElementById('ms-x').click()`); await h.go('#bUl'); await h.vt(700); await h.wait(1500); await h.ring('js:document.querySelector("#ul [data-ud],[data-ud]").parentElement'); await h.till(.7); await h.ring('#ul-imp'); await h.till(1); await h.ring(null); },
      async j4() { await h.js(`document.getElementById('ul-x').click()`); await h.wait(800); await h.js(`map.jumpTo({center:[101.42,14.42],zoom:12.3})`); await h.wait(4500); await h.go('#bTr'); await h.vt(400); await h.wait(800); await h.go(`js:[...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='ใช้พื้นที่ที่มองเห็น')`); await h.vt(200); await h.p.waitForFunction(() => !/กำลังคำนวณ/.test(document.body.innerText), { timeout: 40000 }).catch(() => {}); await h.wait(2500); await h.till(.62); await h.go(`js:[...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='ความลาดชัน'&&e.getClientRects().length)`); await h.wait(1500); await h.p.waitForFunction(() => !/กำลังคำนวณ/.test(document.body.innerText), { timeout: 40000 }).catch(() => {}); await h.wait(2500); await h.till(1); await h.hold(1.2); },
    }];
  },
  async print() {
    const { b, p } = await desk({ hot: false }); await p.evaluate(HIDEMORE); const h = await rec('print', p);
    return [b, h, {
      async m1() { await h.scroll('#left', 99999, 45); await h.zoom({ x: 0, y: 420, w: 430, h: 322 }, 1.7); await h.ring(['#p-tbl', '#p-pdf']); await h.till(1); await h.ring(null); },
      async m2() { await h.zoom(null); await h.go('#p-csv'); await h.vt(400); await h.wait(500); await h.till(.62); await h.ring('#lg-gq'); await h.till(1); await h.ring(null); },
      async m3() { await h.js(`document.getElementById('lg-gx').click()`); await h.wait(500); await h.go('#bPm'); await h.wait(6500); await h.js(`(()=>{const e=document.querySelector('[data-lg="x"]');if(e&&e.getClientRects().length)e.click()})()`); await h.wait(1500); await h.vt(200); await h.till(.35); await h.ring('#pm-s'); await h.till(.62); await h.ring(['#pm-sc', '#pm-scp']); await h.till(.8); await h.ring(`js:[...document.querySelectorAll("[data-v=g]")].find(e=>e.textContent.trim()==="เส้นกริด"&&e.getClientRects().length).parentElement`); await h.till(1); await h.ring(null); },
      async m4() { await h.go('js:document.querySelector("#pm-s [data-v=l],.pm-s [data-v=l],[data-v=l]")', 12); await h.wait(5000); await h.vt(200); await h.till(.6); await h.ring('js:document.querySelector("[data-out]").parentElement'); await h.till(1); await h.ring(null); },
    }];
  },
  async mobile() {
    const { b, p } = await open({ w: 390, h: 844, mobile: true }); await p.evaluate(HIDEMORE); await p.evaluate(`(()=>{try{fzTipOff()}catch(e){}})()`); await p.evaluate(DEMO); await sleep(4000); const h = await rec('mobile', p, { mob: true });
    const tab = z => `#fz-bar [data-zf="${z}"]`;
    const SH = `(()=>{const l=document.getElementById('left');return {t:l.getBoundingClientRect().top}})()`;
    const drag = async (y0, y1, k) => { await h.glide(195, y0, 8); await p.touchscreen.touchStart(195, y0); for (let i = 1; i <= k; i++) { const y = lerp(y0, y1, ease(i / k)); await p.touchscreen.touchMove(195, y); await h.cursor(195, y); await h.snap(); } await p.touchscreen.touchEnd(); await h.vt(500); };
    return [b, h, {
      async n1() { const t = (await h.js(SH)).t + 16; await drag(t, 170, 24); await h.till(.62); const u = (await h.js(SH)).t + 16; await drag(u, 700, 24); await h.till(1); },
      async n2() { await h.ring(['#ctl'], 0); await h.till(1); await h.ring(null); },
      async n3() { await h.go('#fz-en'); await h.vt(600); await h.wait(2500); await h.till(.62); await h.ring('#fz-c', 3); await h.till(1); await h.ring(null); },
      async n4() { await h.go(tab('hs')); await h.vt(500); await h.wait(700); await h.till(.42); await h.at(195, 495, 10); await h.vt(1500); await h.wait(1500); await h.till(1); },
      async n5() { await h.go(tab('tl')); await h.vt(500); await h.wait(500); await h.till(.45); await h.scroll(`js2`, 0, 1).catch(() => {}); await h.js(`(()=>{const g=document.querySelector('[data-lv]');let e=g;while(e&&!(e.scrollHeight>e.clientHeight+4&&/auto|scroll/.test(getComputedStyle(e).overflowY)))e=e.parentElement;if(e)e.dataset.vs=1})()`); await h.scroll('[data-vs]', 300, 35).catch(() => {}); await h.till(1); },
      async n6() { await h.go(tab('rp')); await h.vt(500); await h.wait(500); await h.till(1); },
      async n7() { await h.go(tab('wx')); await h.vt(500); await h.wait(3000); await h.till(1); },
      async n8() { await h.js(`(document.getElementById('fz-sx')||{click(){}}).click()`); await h.wait(400); await h.go('#fz-mb'); await h.vt(500); await h.wait(500); const q = `js:[...document.querySelectorAll('button,a,[role=menuitem]')].find(e=>/เตรียมก่อนออก/.test(e.textContent)&&e.getClientRects().length)`; await h.ring(q); await h.till(.6); await h.ring(null); await h.go(q); await h.vt(500); await h.wait(800); await h.till(1); },
    }];
  },
  async dash() { const { b, p } = await desk({ query: '?dash' }); await sleep(5000); const h = await rec('dash', p); await p.evaluate(`document.getElementById('vcur').style.display='none'`); return [b, h, { async q1() { await h.hold(1.2); await h.zoom({ x: 0, y: 0, w: 1440, h: 560 }, 1.3); await h.till(1); } }]; },
  async know() { const { b, p } = await desk({ hot: false }); const h = await rec('know', p); return [b, h, { async q2() { await h.go('#bKnow'); await h.vt(500); await h.wait(4500); await h.vt(300); await h.till(.5); await h.go('#kb button[data-tab="ky"]'); await h.vt(300); await h.wait(2500); await h.till(1); } }]; },
  async manual() {
    const { b, p } = await desk(); await p.goto((process.env.SITE || 'https://takiang71.github.io/fire-map-dpky/') + 'manual/', { waitUntil: 'networkidle2' }); await sleep(1000); const h = await rec('manual', p);
    return [b, h, { async q4() { await h.till(.35); const q = 'input[type=search],input[type=text],input'; await h.go(q); await h.hold(.3); const t = 'พิมพ์แผนที่'; for (let i = 1; i <= t.length; i++) { await h.E((q, v) => { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, q, t.slice(0, i)); await h.snap(); await h.hold(.07); } await h.wait(500); await h.till(1); await h.hold(.8); } }];
  },
};
const want = process.argv.slice(2);
for (const c of want.length ? want : Object.keys(CLIPS)) {
  const t = Date.now(); const [b, h, A] = await CLIPS[c]();
  await h.run(CH.flatMap(x => x.parts).find(x => x.clip === c).steps, A); await b.close(); console.log(`  ใช้เวลา ${((Date.now() - t) / 1000).toFixed(0)} วิ`);
}
process.exit();
