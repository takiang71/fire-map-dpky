/* อัดคลิปวิดีโอสอนใช้งานจากเว็บจริง: node tutorial/record.mjs home card …  (ไม่ใส่ชื่อ = ทุกคลิป)
   ทำทีละขั้นตามรหัสใน script.mjs · จดเฟรมเริ่ม/จบของแต่ละขั้น + จุดซูม → src/tut-marks/<clip>.json
   ภาพเคลื่อนไหวถ่ายด้วยนาฬิกาเสมือน (h.vt) · ช่วงรอโหลดใช้ h.wait (ไม่ถูกอัด) */
import { open, sleep, ease, lerp, soft, zoomCam } from '../record/lib.mjs'; import { rec } from './rec.mjs';
import { BUPSIM, BUPNEW } from '../record/bup-sim.mjs'; import { CH } from './script.mjs'; import { CHAT } from './chat-sim.mjs';
const W = 1440, H = 742;

/* สีจุดความร้อนขึ้นกับเวลาที่อัด (รอบล่าสุด: กลางวัน = แดง กลางคืน = กรมท่า) → ตั้งนาฬิกาของหน้าเป็น 23:05 น. ให้ทุกคลิปตรงกับบทที่ 2 */
const EVE = d => { const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + d); } static now() { return D.now() + d; } }; };
const evening = () => { const t = new Date(); t.setHours(23, 5, 0, 0); return t - Date.now(); };
const desk = (o = {}) => open({ w: W, h: H, dsf: 1.6, hot: true, init: EVE, arg: evening(), ...o });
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
  /* สำรองงานที่วาด: ชั้นตัวอย่าง + Google Drive จำลอง (record/bup-sim.mjs) · __ckLG = เปิดปุ่มสมาชิกในหน้าที่อัด ไม่ได้ล็อกอินจริง */
  async backup() {
    const { b, p } = await desk({ hot: false }); await p.evaluate(HIDEMORE); await p.evaluate(() => { window.__ckLG = 1; document.head.insertAdjacentHTML('beforeend', '<style>#toast,#dw-p{display:none!important}</style>'); });
    await p.evaluate(BUPSIM, true); await sleep(5000); const h = await rec('backup', p);
    return [b, h, {
      async j5() { await h.till(.3); await h.go('#bUl'); await h.vt(500); await h.wait(500); await h.till(.62); await h.ring('#ul-bk'); await h.till(1); await h.ring(null); },
      async j6() { await h.go('#ul-bk', 10); await h.p.waitForSelector('#bup'); await h.vt(400); await h.zoom('#bup', 1.45); await h.ring('[data-b="file"]'); await h.till(.32); await h.ring('js:document.getElementById("bup-a").closest("label")'); await h.till(.6); await h.ring(null); await h.go('#bup-a', 10); await h.p.waitForFunction(() => /ขึ้น Drive ล่าสุด/.test(document.getElementById('bup-as').textContent), { timeout: 15000 }); await h.vt(200); await h.ring('#bup-as'); await h.till(1); await h.ring(null); },
      async j7() { await h.E(BUPNEW, true); await h.wait(500); await h.snap(); await h.hold(.4); await h.go('[data-b="gls"]', 12); await h.p.waitForSelector('[data-b="gget"]'); await h.vt(300); await h.till(.5); await h.go('[data-b="gget"]', 12); await h.p.waitForSelector('[data-b="go"]'); await h.vt(300); await h.hold(.4); await h.go('[data-b="go"]', 12); await h.p.waitForFunction(() => /กู้คืนแล้ว/.test((document.getElementById('bup-s') || {}).textContent || ''), { timeout: 15000 }); await h.zoom(null); await h.js('closeModal()'); await h.vt(500); await h.wait(500); await h.till(1); await h.hold(1); },
    }];
  },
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
      async b10() { await h.zoom({ x: 940, y: 0, w: 500, h: 560 }, 1.3); await h.ring('#dw-p', 4); await h.till(.45); await h.ring(null); await h.go('#dw-p', 10); await h.wait(1500); await h.vt(200); await h.till(1); await h.go('#dw-c [data-x]', 8); await h.vt(200); },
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
      async c7() { await h.js(HOMEV); await h.wait(1500); await h.scroll('#left', 99999, 25); await h.go('#p-tbl'); await h.vt(500); await h.wait(600); await h.till(.45); await h.go('#md [data-v="rd"]', 10); await h.vt(200); await h.till(.68); await h.go('#md [data-v="fyp"]', 10); await h.vt(200); await h.wait(1500); await h.snap(); await h.till(.82); await h.ring('#md thead', 2); await h.till(1); await h.ring(null); },
    }];
  },
  async detail() {
    const { b, p } = await desk(); await p.evaluate(HIDEMORE); await p.evaluate(DEMO); await sleep(3000); const h = await rec('detail', p), RB = '#dp .rb';
    const PZ = { x: 1040, y: 0, w: 400, h: 560 };
    return [b, h, {
      async d1() { const q = await h.js(HSPT); await h.at(q.x, q.y); await h.vt(2600, .8); await h.wait(9000); await h.till(1); },
      async d2() { await h.zoom(PZ, 1.45); await h.till(1); },
      async d3() { await h.zoom({ x: 1040, y: 0, w: 400, h: 200 }, 1.75); await h.ring(['#d-wy', '#d-go'], 3); await h.till(1); await h.ring(null); },
      async d10() { await h.zoom(PZ, 1.45); await h.p.waitForFunction(() => document.getElementById('kq-d')?.textContent.length > 40, { timeout: 25000 }); await h.scroll(RB, '#kq-d', 40); await h.till(1); },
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
      async e8() { await h.js(`document.querySelectorAll('.maplibregl-popup-close-button').forEach(e=>e.click());if(!document.getElementById('gz-q').getClientRects().length)document.getElementById('bSr').click()`); await h.wait(600); await h.zoom({ x: 410, y: 0, w: 460, h: 400 }, 1.5); await type('ไทยสามัคคี'); await h.wait(300); await h.snap(); if (await h.js(`document.getElementById('gz-l').getClientRects().length>0`)) { await h.ring('#gz-l', 2); await h.till(.4); await h.ring(null); await h.go('#gz-l', 10); } await h.p.waitForFunction(() => [...document.querySelectorAll('#gz-r [data-i]')].some(e => /หมู่บ้าน/.test(e.textContent)), { timeout: 25000 }); await h.wait(300); await h.snap(); await h.till(1); },
      async e9() { await h.go(`js:(L=>L.find(e=>/หมู่บ้าน/.test(e.textContent)&&/วังน้ำเขียว/.test(e.textContent))||L.find(e=>/หมู่บ้าน/.test(e.textContent)))([...document.querySelectorAll('#gz-r [data-i]')])`); await h.zoom(null); await h.vt(1500, .9); await h.wait(2000); await h.snap(); await h.zoom('.gzp', 1.5); await h.ring('.gzp .gzsh', 3); await h.till(.62); await h.ring(`js:document.querySelectorAll('.gzp .gzsh')[1]`, 3); await h.till(.8); await h.ring(null); await h.go(`js:document.querySelectorAll('.gzp .gzsh')[1]`, 8); await h.wait(700); await h.snap(); await h.till(1); },
      async e7() { await h.js(`document.querySelectorAll('.maplibregl-popup-close-button').forEach(e=>e.click());`); await h.js(`document.getElementById('gz-x')&&document.getElementById('gz-x').getClientRects().length&&document.getElementById('gz-x').click()`); await h.zoom({ x: 700, y: 420, w: 740, h: 322 }, 1.6); await h.point('#bLoc'); await h.ring('#bLoc', 4); await h.till(1); await h.ring(null); },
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
      async g4() { await h.scroll('#left', await h.js(`(()=>{const l=document.getElementById('left');return l.scrollTop+document.getElementById('fd-src').getBoundingClientRect().top-250})()`), 35); await h.ring('#fd-src'); await h.till(1); await h.ring(null); await h.zoom(null); },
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
      async h6() { await h.js(`document.getElementById('pb-x').click();if(document.body.classList.contains('lc'))document.getElementById('lcol').click();if(HOPEN)hClose()`); await h.wait(700); await h.js(HOMEV); await h.wait(1500); await h.js(`document.getElementById('left').scrollTop=0`); await h.go('#bPlay'); await h.vt(600); await h.wait(1200); await h.go('#pb-tb [data-v="zn"]', 12); await h.wait(2500); await h.vt(300); await h.zoom({ x: 430, y: 60, w: 1000, h: 680 }, 1.15); await h.till(.55); await h.go('#pb-tb [data-v="nd"]', 10); await h.wait(2500); await h.vt(300); await h.till(1); },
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
      async n6() { await h.js(`fzShow(null)`); await h.wait(300); await h.ring(tab('shr'), 0); await h.till(.45); await h.ring(tab('sq'), 0); await h.till(1); await h.ring(null); },
      async n7() { await h.go(tab('wx')); await h.vt(500); await h.wait(3000); await h.till(1); },
      async n8() { await h.js(`(document.getElementById('fz-sx')||{click(){}}).click()`); await h.wait(400); await h.go('#fz-mb'); await h.vt(500); await h.wait(500); const q = `js:[...document.querySelectorAll('button,a,[role=menuitem]')].find(e=>/เตรียมก่อนออก/.test(e.textContent)&&e.getClientRects().length)`; await h.ring(q); await h.till(.6); await h.ring(null); await h.go(q); await h.vt(500); await h.wait(800); await h.till(1); },
    }];
  },
  async dash() { const { b, p } = await desk({ query: '?dash' }); await sleep(5000); const h = await rec('dash', p); await p.evaluate(`document.getElementById('vcur').style.display='none'`); return [b, h, { async q1() { await h.hold(1.2); await h.zoom({ x: 0, y: 0, w: 1440, h: 560 }, 1.3); await h.till(1); }, async q6() { await h.zoom(null); await p.evaluate(`document.getElementById('vcur').style.display=''`); const q = `js:[...document.querySelectorAll('[data-go]')].filter(e=>e.getClientRects().length)[1]`; await h.ring(q, 4); await h.till(.35); await h.ring(null); await h.go(q, 14); await h.vt(600); await h.wait(3000); await h.vt(300); await h.till(1); } }]; },
  async know() { const { b, p } = await desk({ hot: false }); const h = await rec('know', p); return [b, h, { async q2() { await h.go('#bKnow'); await h.vt(500); await h.wait(4500); await h.vt(300); await h.till(.5); await h.go('#kb button[data-tab="ky"]'); await h.vt(300); await h.wait(2500); await h.till(1); } }]; },
  async desk() {
    const { b, p } = await desk({ hot: false }); await p.evaluate(HIDEMORE); await p.evaluate(CHAT); await p.evaluate(`LOC.w=-1;LOC.p=[101.4375,14.4295,8];LOC.q={coords:{longitude:101.4375,latitude:14.4295,accuracy:8},timestamp:Date.now()}`); const h = await rec('desk', p);
    return [b, h, { async q5() { await h.zoom({ x: 1000, y: 0, w: 440, h: 300 }, 1.7); await h.ring('#qc-b', 4); await h.till(.25); await h.ring(null); await h.go('#qc-b', 10); await h.vt(300); await h.wait(700); await h.zoom('#qc-f', 1.45); await h.go('#qc-f [data-qy="fire"]', 8); await h.wait(400); await h.snap(); await h.till(.5); await h.go('#qc-f [data-qx="ขอกำลังเพิ่ม"]', 10); await h.wait(600); await h.snap(); await h.hold(.6); await h.js(`__chOp('รับทราบ กำลังส่งทีม 2 ไป (จำลอง)')`); await h.wait(300); await h.snap(); await h.till(1); } }];
  },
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
