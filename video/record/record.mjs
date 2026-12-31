/* อัดภาพจากเว็บจริงทีละฉาก → public/clips/R*.mp4
   ใช้: node record/record.mjs            (ทุกฉาก)
        node record/record.mjs R1 R3      (เฉพาะบางฉาก) */
import { BUPSIM, BUPNEW } from './bup-sim.mjs';
import fs from 'fs';
import { INIT, DAY } from '../tutorial/fz-sim.mjs';
import { open, film, sleep, click, ev, ease, lerp, soft, zoomCam } from './lib.mjs';

/* นาฬิกาจำลอง 11:30 น. (ลูกโลกสว่าง นับถอยหลังรอบบ่าย) */
const AM = (() => { const h = (Date.now() / 36e5 + 7) % 24; return -((h - 11.5 + 24) % 24); })();
/* กล้องที่เห็นกลุ่มควันจากจุดไฟไปทางใต้ลม k = สัดส่วนความยาวภาพควันที่ให้เห็น (ปลายควันจางจนมองไม่เห็น) */
const plume = (p, k) => ev(p, k => { const a = [CUR.lon, CUR.lat], far = PLC.reduce((m, c) => Math.hypot(c[0] - a[0], c[1] - a[1]) > Math.hypot(m[0] - a[0], m[1] - a[1]) ? c : m), b = [a[0] + (far[0] - a[0]) * k, a[1] + (far[1] - a[1]) * k], c = map.cameraForBounds(new maplibregl.LngLatBounds(a, a).extend(b), { padding: { top: 170, bottom: 230, left: 160, right: 520 } }); return { c: [c.center.lng ?? c.center[0], c.center.lat ?? c.center[1]], z: c.zoom }; }, k);
const VQ = JSON.parse(fs.readFileSync('src/voice.json', 'utf8')).N3.cue;
const camNow = p => ev(p, () => ({ c: map.getCenter().toArray(), z: map.getZoom() }));
const KY = [101.88, 14.10]; /* กลางกลุ่มป่า */

/* พับแผงซ้าย (ปุ่ม #lcol) แล้วซ่อนปุ่มพับ ให้เห็นแผนที่เต็มจอ */
async function clean(p) {
  await ev(p, () => { const l = document.getElementById('left'), t = document.getElementById('lcol'); if (t && l && l.getBoundingClientRect().right > 50) t.click(); });
  await sleep(900);
  await ev(p, () => { const t = document.getElementById('lcol'); if (t) t.style.visibility = 'hidden'; });
}

/* เคอร์เซอร์เมาส์ปลอม (หน้าจอ headless ไม่มีเคอร์เซอร์) + วงกระเพื่อมตอนคลิก */
let CUR = [960, 600];
async function cursor(p, x, y) {
  CUR = [x, y];
  await ev(p, (x, y) => {
    let c = document.getElementById('vcur');
    if (!c) {
      c = document.createElement('div'); c.id = 'vcur';
      c.innerHTML = '<svg width="38" height="38" viewBox="0 0 24 24"><path d="M5 2.5l14 10.2-6.3 1.2 3.8 7-2.9 1.5-3.8-7.1L5 20z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
      c.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;left:0;top:0;filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))';
      document.body.appendChild(c);
      const st = document.createElement('style'); st.textContent = '@keyframes vrip{from{transform:translate(-50%,-50%) scale(.2);opacity:.9}to{transform:translate(-50%,-50%) scale(1);opacity:0}}.vrip{position:fixed;z-index:2147483646;pointer-events:none;width:70px;height:70px;border-radius:50%;border:4px solid #ffb000;animation:vrip .6s ease-out forwards}';
      document.head.appendChild(st);
    }
    c.style.display = ''; c.style.transform = `translate(${x - 6}px,${y - 3}px)`;
  }, x, y);
}
async function glide(F, p, x, y, n = 14) {
  const [a, b] = CUR;
  for (let k = 1; k <= n; k++) { const t = ease(k / n); await cursor(p, lerp(a, x, t), lerp(b, y, t)); await F.snap(); }
}
async function ripple(p, x, y) { await ev(p, (x, y) => { const r = document.createElement('div'); r.className = 'vrip'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 700); }, x, y); }
/* เลื่อนเคอร์เซอร์ไปที่ปุ่ม แล้วคลิกจริง */
async function go(F, p, sel, n = 14) {
  const e = await p.waitForSelector(sel, { visible: true, timeout: 15000 });
  await e.evaluate(x => x.scrollIntoView({ block: 'nearest' }));
  const r = await e.boundingBox();
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  await glide(F, p, x, y, n);
  await ripple(p, x, y); await e.click();
}
async function goXY(F, p, x, y, n = 18) { await glide(F, p, x, y, n); await ripple(p, x, y); await p.mouse.click(x, y); }
/* เลื่อนกล่องที่เลื่อนได้ทีละเฟรม (นุ่มกว่า smooth scroll ของเบราว์เซอร์ตอนถ่ายช้า) */
async function scrollEl(F, p, sel, to, n) {
  const y0 = await ev(p, s => { const e = typeof s === 'string' ? document.querySelector(s) : null; return e ? e.scrollTop : 0; }, sel);
  for (let k = 1; k <= n; k++) { const t = ease(k / n); await ev(p, (s, y) => { const e = document.querySelector(s); if (e) e.scrollTop = y; }, sel, lerp(y0, to, t)); await F.snap(); }
}

/* ซ่อนปุ่ม/กล่องบนแผนที่ (ฉากภาพยนตร์) — หา element จากตำแหน่งบนจอแล้วซ่อนตัวที่มี id */
async function bare(p) {
  await ev(p, () => {
    for (const [x, y] of [[1887, 35], [1730, 26], [1810, 940], [1900, 540], [20, 540], [412, 540], [1600, 1022], [1336, 1022]]) {
      let e = document.elementFromPoint(x, y);
      if (!e || e.closest('.maplibregl-canvas-container')) continue;
      while (e.parentElement && e.parentElement !== document.body && !e.parentElement.classList.contains('maplibregl-map')) e = e.parentElement;
      if (e !== document.body && !e.classList.contains('maplibregl-canvas-container')) e.style.visibility = 'hidden';
    }
    const dm = document.getElementById('dmo-b'); if (dm) dm.style.visibility = 'hidden';
    document.querySelectorAll('.maplibregl-ctrl-bottom-right,.maplibregl-ctrl-bottom-left').forEach(e => e.style.visibility = 'hidden');
  });
}

/* เปิดการ์ดสถิติ → ปีงบ 2563 เดือน ก.พ. → แผงย้อนดูการลาม (พับแผงซ้าย ซูมเข้าฝั่งตะวันตก) */
async function pbOpen() {
  const { b, p } = await open();
  await click(p, '#bStat'); await sleep(2500);
  await click(p, '#hcard button[data-k="fy"][data-v="2563"]'); await sleep(1500);
  await click(p, '#hcard button[data-k="mo"][data-v="4"]'); await sleep(1500);
  await click(p, '#pb-o'); await sleep(2500);
  await click(p, '#pb-sp [data-v="1"]').catch(() => {});
  await clean(p);
  await ev(p, () => map.jumpTo({ center: [101.97, 14.12], zoom: 8.82 })); await sleep(3500);
  return { b, p };
}

const CLIPS = {
  /* ฉาก 1: บินจากระดับประเทศเข้ากลุ่มป่า 3 มิติ (10 วิ) */
  async R1() {
    const { b, p } = await open();
    await clean(p);
    await click(p, '#b3d'); await sleep(2500);
    await bare(p);
    const A = { c: [100.6, 13.2], z: 5.6, p: 0, b: 0 }, B = { c: [101.98, 14.13], z: 8.95, p: 50, b: -8 };
    const F = await film(p, 'R1');
    await F.cam(1, () => ({ center: A.c, zoom: A.z, pitch: 0, bearing: 0 })); await F.hold(9);
    /* รวม 426 เฟรม = 14.2 วิ เท่าฉากเปิดพอดี (เสียง N1 จบที่ 13.6 วิ) เล่นความเร็ว 1 ไม่มีเฟรมซ้ำ · บินแล้วค่อยๆ หมุนต่อเนื่องไม่หยุดกลางทาง */
    await F.cam(416, k => { const t = k * 416 / 270, e = soft(t), g = k; return { ...zoomCam(A, { c: B.c, z: B.z }, e), zoom: lerp(A.z, B.z, e) + .06 * g, pitch: B.p * soft((t - .25) / .75), bearing: B.b * e + 7 * soft(Math.max(0, (k - .55) / .45) / 1) }; });
    await F.end(); await b.close();
  },

  /* ฉาก 2: เล่นย้อนช่วงไฟใหญ่ ก.พ. 2563 จากการ์ดสถิติ (ถ่ายตามเวลาจริง) */
  async R2() {
    const { b, p } = await pbOpen();
    const F = await film(p, 'R2');
    await F.hold(15);
    await click(p, '#pb-p');
    await F.live(26000);
    await F.end(); await b.close();
  },

  /* ฉาก 2: จุดความร้อนจำลอง → คลิกจุด → แผงรายละเอียด (วงคาดการณ์ MTT + ควัน) แล้วเลื่อนแผงจนสุด */
  async R3() {
    const { b, p } = await open({ init: INIT, arg: DAY });
    await clean(p);
    await ev(p, () => map.jumpTo({ center: [101.95, 14.22], zoom: 9.05 })); await sleep(3500);
    const F = await film(p, 'R3');
    await cursor(p, 1500, 900); await F.live(1200);
    F.mark('demo');
    await ev(p, () => { document.querySelector('.sw[data-k="hot"]').click(); document.getElementById('bDemo').click(); });
    await F.live(3500);
    const pt = await ev(p, () => {
      const c = HS.map(h => ({ h, q: map.project([h.lon, h.lat]) })).filter(o => o.q.x > 450 && o.q.x < 1300 && o.q.y > 260 && o.q.y < 820);
      /* จุดตัวอย่างในป่าดิบแล้ง อช.เขาใหญ่ (ต.โพธิ์งาม) — จุดกลางจอเป็นไร่อ้อย ไม่เหมาะกับเรื่องไฟป่า */
      const g = a => Math.hypot(a.h.lon - 101.44819, a.h.lat - 14.4338); c.sort((a, b) => g(a) - g(b));
      const o = c[0]; return o ? { x: o.q.x, y: o.q.y, id: o.h.id, n: c.length } : null;
    });
    console.log('  จุดที่คลิก', pt);
    F.mark('click');
    if (pt) await goXY(F, p, pt.x, pt.y, 24);
    /* ค่าตัวอย่างในแบบจำลอง (ผู้ใช้สั่ง 26 ธ.ค. 69: ควันสั้น ไม่แรง เห็นใกล้จุดไฟ): 1 ชม. ลม 8 กม./ชม. จากทิศ 65° ความชื้น 60% */
    await ev(p, i => { if (!CUR || CUR.id !== i) openDetail(HS.find(h => h.id === i)); for (const [k, v] of [['u', 8], ['f', 65], ['r', 60]]) { const e = document.getElementById('s-' + k); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } }, pt.id);
    await F.vt(2600, .75);
    const open1 = await ev(p, () => { const r = document.getElementById('dp').getBoundingClientRect(); return r.width > 100 && r.left < innerWidth - 100; });
    if (!open1 && pt) { console.log('  คลิกไม่โดน → openDetail'); await ev(p, i => openDetail(HS.find(h => h.id === i)), pt.id); }
    await ev(p, () => { const c = document.getElementById('vcur'); if (c) c.style.display = 'none'; });
    await p.waitForFunction(() => PLU !== BLANK && FXD.features.some(f => /mtt/.test(f.properties.k)), { timeout: 60000 }); await sleep(2500);
    const VW = await plume(p, .5); { const A = await camNow(p); F.mark('plume'); await F.cam(45, t => zoomCam(A, VW, soft(t))); }
    await F.live(2500);
    /* เลื่อนแผงถึงหัวข้อคาดการณ์การลุกลาม → เลือก 24 ชม. → ซูมดูวงคาดการณ์ */
    F.mark('scroll');
    const y1 = await ev(p, () => { const r = document.querySelector('#dp .rb'), h = document.getElementById('d-zm').closest('h4'); return r.scrollTop + h.getBoundingClientRect().top - r.getBoundingClientRect().top - 10; });
    await scrollEl(F, p, '#dp .rb', y1, Math.min(200, Math.round(y1 / 5)));
    F.mark('model'); const n0 = F.n;
    await cursor(p, 1300, 700);
    /* เข้าใกล้ให้เห็นวงคาดการณ์ (ไม่ใช้ปุ่มซูมของแผง: วง 1 ชม. เล็ก ซูมลึกจนแผนที่ฐานเบลอ) */
    await F.hold(10); { const A = await camNow(p), h = await ev(p, () => [CUR.lon, CUR.lat]); await F.cam(66, t => zoomCam(A, { c: [h[0] + .0025, h[1] - .0004], z: 16 }, soft(t))); }
    await F.until(n0 / 30 + (VQ.smoke - VQ.model) - .5);
    { const A = await camNow(p); F.mark('rest'); await F.cam(66, t => zoomCam(A, VW, soft(t))); await F.live(4500); }
    await p.screenshot({ path: 'record/R3-dp.png' });
    await F.end(); await b.close();
  },

  /* ฉากใหม่: ดาวเทียมรอบถัดไป + เส้นทางโคจรบนแผนที่ */
  async R3b() {
    const { b, p } = await open({ init: INIT, arg: AM });
    await clean(p);
    /* เปิดแผงทิ้งไว้ก่อนแล้วปิด ให้ภาพพื้นผิวลูกโลกโหลดเสร็จ (ไม่งั้นเห็นลูกโลกมืดครึ่งวินาทีแรก) */
    await click(p, '#orb .obh'); await sleep(5000); await click(p, '#orb .obh'); await sleep(800);
    /* เว็บวาดลูกโลกครั้งแรกก่อนรู้ขนาดแผง (ภาพยืดจนถึงรอบวินาทีถัดไป) → วาดซ้ำทันทีหลังคลิก */
    await ev(p, () => document.querySelector('#orb .obh').addEventListener('click', () => obTick()));
    const F = await film(p, 'R3b');
    await cursor(p, 1300, 500); await F.live(800);
    await go(F, p, '#orb .obh'); F.mark('open'); await F.live(4500);
    const sw = await ev(p, () => S.orb && map.getLayoutProperty('ob-tp', 'visibility') === 'visible');
    await go(F, p, '#ob-sw'); F.mark('map');
    if (sw) await click(p, '#ob-sw');
    await ev(p, () => { const c = document.getElementById('vcur'); if (c) c.style.display = 'none'; });
    await F.live(1500);
    const c0 = await ev(p, () => ({ c: map.getCenter().toArray(), z: map.getZoom() }));
    await F.cam(150, t => zoomCam(c0, { c: [101.0, 13.6], z: 4.7 }, soft(t)));
    F.mark('wide');
    await F.live(3500);
    await F.end(); await b.close();
  },

  /* ฉาก 3: ชั้นข้อมูล ลม · FWI · CDD · พื้นที่เผาไหม้ · เผาซ้ำซาก · อัตราการระบายอากาศ · PM2.5 แล้วหมุนภูมิประเทศ 3 มิติ */
  async R4() {
    const { b, p } = await open();
    await clean(p);
    const F = await film(p, 'R4');
    await cursor(p, 1500, 700); await F.hold(12);
    await go(F, p, '#bLay', 24); await F.vt(1000);
    /* กดชั้นลมที่ 4.86 วิ = เวลาที่เสียง N5 พูด "ทั้งทิศทางลม" (N5AT + N5W.wx) → เล่นความเร็ว 1 */
    await F.until(4.86 - 12 / 30);
    for (const [k, ms] of [['wx', 4000], ['fwi', 3800], ['kdd', 3800], ['ndmi', 6500], ['burn', 4200], ['rep', 4200], ['vr', 3800], ['pm', 3800]]) {
      const sel = `.sw[data-k="${k}"]`;
      await go(F, p, sel, 12); F.mark(k);
      if (k === 'wx') await click(p, '#wxseg [data-v="ws"]').catch(() => {});
      /* ลมเคลื่อนไหวหนักเครื่อง ถ่ายตามเวลาจริงได้ ~2 ภาพ/วิ → ใช้นาฬิกาเสมือน */
      if (k === 'wx') { await F.live(900); await F.vt(2600); } else await F.live(ms);
      await click(p, sel);
    }
    F.mark('3d');
    await click(p, '#xr').catch(() => {});
    await ev(p, () => { const c = document.getElementById('vcur'); if (c) c.style.display = 'none'; });
    await F.vt(400); await bare(p);
    /* 3 มิติ: เปิดภูมิประเทศโดยไม่ปล่อยให้เว็บเอียงกล้องเอง แล้วบินต่อเนื่องจากมุมเดิม */
    const c0 = await ev(p, () => ({ c: map.getCenter().toArray(), z: map.getZoom() }));
    await ev(p, () => document.getElementById('b3d').click()); await sleep(2000);
    await F.cam(165, t => ({ ...zoomCam(c0, { c: [101.45, 14.40], z: 11.2 }, soft(t / .8)), pitch: 65 * soft(t / .8), bearing: 50 * soft(t) }));
    await F.end(); await b.close();
  },

  /* ฉาก 4: การ์ดสถิติปีงบ 2569 + กองจุดความร้อน 3 ชั้น แล้วซูมกองใหญ่สุด */
  async R5() {
    const { b, p } = await open();
    const F = await film(p, 'R5');
    await cursor(p, 900, 700); await F.live(600);
    await go(F, p, '#bStat'); F.mark('stat'); await F.vt(1000); await F.live(1200);
    await go(F, p, '#hcard button[data-k="fy"][data-v="2569"]'); F.mark('fy'); await F.live(2500);
    await ev(p, () => { let e = document.getElementById('hcard'); while (e && e.scrollHeight <= e.clientHeight + 4) e = e.parentElement; if (e) e.id = e.id || 'vscr', e.dataset.vs = 1; });
    const ss = await ev(p, () => { const e = document.querySelector('[data-vs]'); return { id: e.id, mx: e.scrollHeight - e.clientHeight }; });
    console.log('  เลื่อนการ์ด', ss);
    await scrollEl(F, p, '#' + ss.id, Math.min(ss.mx, 2600), 260);
    await F.live(1000);
    await scrollEl(F, p, '#' + ss.id, 0, 30);
    await go(F, p, '#h-x').catch(() => {});
    await F.live(500);
    await clean(p);
    F.mark('layers');
    await go(F, p, '#bLay'); await F.vt(1000);
    await go(F, p, '.sw[data-k="hcl"]', 12); await F.live(800);
    await go(F, p, '#hc-s', 10); await p.select('#hc-s', 'fyp'); F.mark('hcl'); await F.live(3500);
    await go(F, p, '.sw[data-k="hgp"]', 12); F.mark('hgp'); await F.live(3500);
    await go(F, p, '.sw[data-k="har"]', 12); F.mark('har'); await F.live(3500);
    await go(F, p, '#hc-a .hci', 14); F.mark('top');
    await ev(p, () => { const c = document.getElementById('vcur'); if (c) c.style.display = 'none'; });
    await F.vt(4800, .45); /* เว็บซูมจบใน 1 วิ ดูพุ่งไป */
    await F.end(); await b.close();
  },

  /* ฉาก 7ก: แดชบอร์ดจอ TV */
  async R7a() {
    const { b, p } = await open({ query: '?dash' });
    await sleep(6000);
    /* ซ่อนการ์ดสถานะระบบ (เรื่องภายในของผู้ดูแล เปลี่ยนทุกวัน) */
    await ev(p, () => { document.getElementById('ds-hl').style.display = 'none'; window.dispatchEvent(new Event('resize')); }); await sleep(1500);
    const F = await film(p, 'R7a');
    await F.live(6000);
    await F.end(); await b.close();
  },

  /* ฉากเตรียมกำลัง: เวลาเข้าถึงจากหน่วย → แหล่งน้ำในป่า (ซ่อนตัวเลข % ของเวลาเข้าถึง — ผู้ใช้สั่ง 22 ธ.ค. 69) */
  async R9() {
    const { b, p } = await open();
    await clean(p);
    await ev(p, () => { const st = document.createElement('style'); st.textContent = '#axbox>*:not(#ax-lg){display:none!important}'; document.head.appendChild(st); map.jumpTo({ center: [102.05, 14.2], zoom: 8.9 }); });
    await click(p, '#bLay'); await sleep(1500);
    await ev(p, () => document.querySelector('.sw[data-k="axs"]').scrollIntoView({ block: 'center' })); await sleep(2500);
    const F = await film(p, 'R9');
    await cursor(p, 1400, 700); await F.live(600);
    await go(F, p, '.sw[data-k="axs"]', 14); F.mark('axs'); await F.live(4500);
    await ev(p, () => { const c = document.getElementById('vcur'); if (c) c.style.display = 'none'; });
    const A = { c: [102.05, 14.2], z: 8.9 }, B = { c: [102.0, 14.42], z: 10.3 };
    F.mark('zoom');
    await F.cam(95, t => zoomCam(A, B, soft(t)));
    await F.live(600);
    await go(F, p, '.sw[data-k="axs"]', 10); await F.live(300);
    await go(F, p, '.sw[data-k="wqd"]', 14); F.mark('wqd'); await F.live(2000);
    await ev(p, () => { const c = document.getElementById('vcur'); if (c) c.style.display = 'none'; });
    await F.cam(110, t => zoomCam(B, { c: [102.0, 14.42], z: 11.3 }, soft(t)));
    await F.live(3000);
    await F.end(); await b.close();
  },

  /* ฉากวาดแผนที่และสำรองข้อมูล (N16): วาดแนวกันไฟจริงบนเว็บ → สำรอง… → ติ๊กสำรองขึ้น Drive เอง · ชั้นตัวอย่างและ Google จำลอง ไม่ต่อบัญชีจริง ไม่ส่งข้อมูลออก */
  async R13() {
    const { b, p } = await open({ w: 1280, h: 720, dsf: 2 });
    await ev(p, () => { document.head.insertAdjacentHTML('beforeend', '<style>#toast,#more,#dw-p,#orb,#rcol{display:none!important}</style>'); window.__ckLG = 1; });
    await clean(p);
    await ev(p, BUPSIM);
    await sleep(5000); const F = await film(p, 'R13', { w: 2560, h: 1440, clip: false }), at = q => ev(p, q => map.project(q), q), sh = n => p.screenshot({ path: 'record/R13-' + n + '.png' });
    await ev(p, () => map.jumpTo({ center: [101.955, 14.235], zoom: 12.2 })); await sleep(3000); await cursor(p, 760, 420); await F.idle(); await F.snap(); await F.hold(6);
    await go(F, p, '#bUl', 12); await F.vt(500); F.mark('panel'); await sh(1);
    await go(F, p, '[data-ud="ln"]', 10); await F.vt(200); F.mark('draw');
    const L = [[101.93, 14.212], [101.944, 14.222], [101.957, 14.226], [101.968, 14.238], [101.979, 14.246]];
    for (let i = 0; i < L.length; i++) { const q = await at(L[i]); await glide(F, p, q.x, q.y, 9); await p.mouse.move(q.x, q.y); await p.mouse.click(q.x, q.y); await F.vt(120); }
    await p.mouse.click(...CUR, { count: 2 }); await F.vt(700); F.mark('drawn'); await sh(2); await p.keyboard.type('แนวกันไฟด้านใต้', { delay: 20 }); await F.vt(300);
    await ev(p, () => document.querySelector('[data-ua="save"]').scrollIntoView({ block: 'end' })); await F.vt(300); await go(F, p, '[data-ua="save"]', 12); await F.vt(500); await F.idle(); await ev(p, () => udSet(null)); await F.vt(200); F.mark('saved'); await sh(5); await F.hold(12);
    await go(F, p, '#ul-bk', 14); await p.waitForSelector('#bup'); await F.vt(500); F.mark('dlg'); await sh(3);
    await go(F, p, '#bup-a', 14); await F.vt(200); await p.waitForFunction(() => /ขึ้น Drive ล่าสุด/.test(document.getElementById('bup-as').textContent), { timeout: 15000 }).catch(() => console.log('  ไม่ขึ้นสถานะ')); await F.vt(400); F.mark('on'); await sh(4); await F.hold(20);
    /* เครื่องใหม่: ชั้นข้อมูลว่าง → ดูไฟล์ใน Drive → กู้คืน → เส้นและจุดกลับมา */
    await ev(p, BUPNEW);
    await cursor(p, 560, 640); await sleep(600); await F.snap(); F.mark('new'); await F.hold(8); await sh(6);
    await go(F, p, '[data-b="gget"]', 14); await p.waitForSelector('[data-b="go"]'); await F.vt(400); F.mark('list'); await sh(7); await F.hold(6);
    await go(F, p, '[data-b="go"]', 12); await p.waitForFunction(() => /กู้คืนแล้ว/.test((document.getElementById('bup-s') || {}).textContent || ''), { timeout: 15000 }); await F.vt(300);
    await ev(p, () => closeModal()); await F.vt(500); await F.idle(); F.mark('back'); await sh(8); await F.hold(24);
    await F.end(); await b.close();
  },
  /* ฉาก 8 สรุปวันนี้ (DW): ป้ายย่อ → เมาส์ชี้แล้วคลิก → การ์ดขยาย · จอ 1280×720 ถ่าย 2 เท่า ให้ซูมในวิดีโอแล้วยังคม */
  async R12() {
    const { b, p } = await open({ w: 1280, h: 720, dsf: 2 });
    await ev(p, () => document.head.insertAdjacentHTML('beforeend', '<style>#toast,#more{display:none!important}</style>'));
    await clean(p); await ev(p, () => document.getElementById('bHome').click());
    await p.waitForFunction(() => { const e = document.getElementById('dw-p'); return e && e.getBoundingClientRect().width > 40; }, { timeout: 40000 }); await sleep(3000);
    const F = await film(p, 'R12', { w: 2560, h: 1440, clip: false }), r = await ev(p, () => { const q = document.getElementById('dw-p').getBoundingClientRect(); return [q.x, q.y, q.width, q.height]; });
    console.log('  ป้าย', r.map(Math.round).join(' '));
    await cursor(p, r[0] - 40, 330); await F.idle(); await F.snap(); await F.hold(8);
    await glide(F, p, r[0] + r[2] * .55, r[1] + r[3] * .55, 24); await p.mouse.move(...CUR); F.mark('over'); await F.vt(500);
    F.mark('click'); await ripple(p, ...CUR); await p.mouse.click(...CUR); await F.vt(1200); await F.idle(); F.mark('open'); await F.snap(); await F.hold(20);
    console.log('  การ์ด', await ev(p, () => { const q = document.getElementById('dw-c').getBoundingClientRect(); return [q.x, q.y, q.width, q.height].map(Math.round).join(' '); }));
    await F.end(); await b.close();
  },
  /* ฉากภาพก่อน/หลังไฟ: ลากแถบเทียบ → จุดความร้อน → เส้นขอบรอยไหม้ → คลังเหตุการณ์ทุกปี (จอ 1280×720 ขยาย 1.5 เท่าให้ภาพใหญ่) */
  async R8() {
    const { b, p } = await open({ w: 1280, h: 720, dsf: 1.5 }); await ev(p, () => { baOpen('20240205-14534-102069'); }); /* เปิดหลังเว็บโหลดครบ (ลิงก์ ?ba= ล้ม "baOpen is not defined" 26 ธ.ค. 69) */
    await p.waitForSelector('#ba-p input', { visible: true }); await sleep(2500);
    await ev(p, () => { for (const i of ['ba-k', 'ba-e']) { const e = document.getElementById(i); if (e.checked) e.click(); } });
    const drag = async (F, a, z, n) => { for (let k = 1; k <= n; k++) { await ev(p, v => { const e = document.querySelector('#ba-p input'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, lerp(a, z, ease(k / n))); await F.snap(); } };
    await ev(p, () => { const e = document.querySelector('#ba-p input'); e.value = 97; e.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(1500);
    const F = await film(p, 'R8', { clip: false });
    await F.hold(45); F.mark('drag');
    await drag(F, 97, 3, 100); await F.hold(20);
    F.mark('pts'); await ev(p, () => document.getElementById('ba-k').click()); await F.live(1500);
    F.mark('edge'); await ev(p, () => document.getElementById('ba-e').click()); await F.live(1500);
    await drag(F, 3, 50, 50); await F.hold(45);
    await p.screenshot({ path: 'record/R8-ba.png' });
    F.mark('list'); await ev(p, () => document.getElementById('ba-l').click()); await sleep(1200);
    await ev(p, () => { const s = document.querySelector('.ba-f select[data-f="fy"]'); s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(3500);
    await F.live(1200);
    const sc = await ev(p, () => { let e = document.getElementById('ba-g'); while (e && !(e.scrollHeight > e.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; if (!e) return null; e.dataset.vs = 1; return e.id || e.className; });
    console.log('  กล่องเลื่อน', sc);
    if (sc) await scrollEl(F, p, '[data-vs]', 900, 110);
    await F.hold(40);
    await F.end(); await b.close();
  },

  /* ฉาก 9 มือถือ: ใช้คลิปนำทางเดินเท้าของวิดีโอโหมดภาคสนาม (อัดด้วย node tutorial/record-fz.mjs walk --fz) — จุดสดของวันที่อัดมักไม่มี จึงนำทางให้ดูไม่ได้ */
  async R7b() {
    fs.copyFileSync('public/tutorial/clips-fz/walk.mp4', 'public/clips/R7b.mp4');
    console.log('  คัดลอกจาก clips-fz/walk.mp4 · เวลาตัดอยู่ใน EDL.R7b ของ src/Highlight.jsx');
  },
};

const want = process.argv.slice(2);
for (const k of Object.keys(CLIPS)) {
  if (want.length && !want.includes(k)) continue;
  console.log('อัด', k);
  try { await CLIPS[k](); } catch (e) { console.error('  ล้ม', k, e.message); process.exitCode = 1; }
}
/* คลิปที่ล้มทิ้ง Chrome เปิดค้างไว้ทำให้สคริปต์ไม่จบ → ออกเอง (puppeteer ปิด Chrome ตามตอนโปรเซสจบ) */
process.exit();
