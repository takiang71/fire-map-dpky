/* อัดภาพจากเว็บจริงทีละฉาก → public/clips/R*.mp4
   ใช้: node record/record.mjs            (ทุกฉาก)
        node record/record.mjs R1 R3      (เฉพาะบางฉาก) */
import { open, film, sleep, click, ev, ease, lerp } from './lib.mjs';

const KY = [101.88, 14.10]; /* กลางกลุ่มป่า */

/* ซ่อนแผงซ้าย/กล่องสัญลักษณ์ ให้เห็นแผนที่เต็มจอ */
async function clean(p) {
  await ev(p, () => {
    const l = document.getElementById('left');
    const t = [...document.querySelectorAll('button')].find(b => b.offsetParent && /พับ|ซ่อนแผง/.test(b.title + b.getAttribute('aria-label')) && b.getBoundingClientRect().left > 300 && b.getBoundingClientRect().left < 460);
    if (t) t.click(); else if (l) l.style.display = 'none';
  });
  await sleep(800);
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
  await ev(p, () => map.jumpTo({ center: [101.75, 14.18], zoom: 9.35 })); await sleep(3500);
  return { b, p };
}

const CLIPS = {
  /* ฉาก 1: บินจากระดับประเทศเข้ากลุ่มป่า 3 มิติ (10 วิ) */
  async R1() {
    const { b, p } = await open();
    await clean(p);
    await click(p, '#b3d'); await sleep(2500);
    await bare(p);
    const A = { c: [100.6, 13.2], z: 5.6, p: 0, b: 0 }, B = { c: [102.0, 14.02], z: 9.45, p: 58, b: -12 };
    const F = await film(p, 'R1');
    await F.cam(1, () => ({ center: A.c, zoom: A.z, pitch: 0, bearing: 0 })); await F.hold(20);
    await F.cam(220, t => { const e = ease(t); return { center: [lerp(A.c[0], B.c[0], e), lerp(A.c[1], B.c[1], e)], zoom: lerp(A.z, B.z, e), pitch: lerp(A.p, B.p, Math.max(0, (e - .35) / .65)), bearing: lerp(A.b, B.b, e) }; });
    await F.cam(60, t => ({ center: B.c, zoom: B.z + .15 * t, pitch: B.p, bearing: B.b + 10 * t }));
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

  /* ฉาก 3: หยุดที่วันไฟมาก แล้วคลิกจุด → แผงรายละเอียด */
  async R3() {
    const { b, p } = await pbOpen();
    await click(p, '#pb-sp [data-v="4"]').catch(() => {});
    await click(p, '#pb-p');
    for (let k = 0; k < 120; k++) { if (await ev(p, () => /2[2-4] ก\.พ\. 2563/.test(document.getElementById('pbf').innerText))) break; await sleep(250); }
    await click(p, '#pb-p'); await sleep(1500);
    await ev(p, () => map.easeTo({ center: [101.42, 14.22], zoom: 10.6, duration: 0 })); await sleep(3000);
    const pt = await ev(p, () => {
      const fs = map.queryRenderedFeatures().filter(f => f.geometry.type === 'Point' && /pb|hist|hh|play/i.test(f.layer.id));
      const f = fs[Math.floor(fs.length / 2)]; if (!f) return null;
      const q = map.project(f.geometry.coordinates); return { x: q.x, y: q.y, l: f.layer.id, n: fs.length };
    });
    console.log('  จุดที่คลิก', pt);
    const F = await film(p, 'R3');
    await F.live(1500);
    if (pt) await p.mouse.click(pt.x, pt.y);
    await F.live(5000);
    await p.screenshot({ path: 'record/R3-dp.png' });
    await ev(p, () => { const e = document.querySelector('#dp .rb'); e && e.scrollBy({ top: 900, behavior: 'smooth' }); });
    await F.live(4000);
    await F.end(); await b.close();
  },

  /* ฉาก 4: ชั้นข้อมูล ลม · ดัชนีอันตรายไฟป่า · PM2.5 แล้วหมุนภูมิประเทศ 3 มิติ */
  async R4() {
    const { b, p } = await open();
    await clean(p);
    const F = await film(p, 'R4');
    await click(p, '#bLay'); await F.live(1500);
    await click(p, '.sw[data-k="wx"]'); await F.live(1200);
    await click(p, '#wxseg [data-v="ws"]').catch(() => {}); await F.live(4500);
    await click(p, '.sw[data-k="wx"]');
    await click(p, '.sw[data-k="fwi"]'); await F.live(4500);
    await click(p, '.sw[data-k="fwi"]');
    await click(p, '.sw[data-k="pm"]'); await F.live(4500);
    await click(p, '.sw[data-k="pm"]');
    await click(p, '#xr').catch(() => {}); await F.live(800);
    await click(p, '#b3d'); await sleep(2000); await bare(p);
    const c0 = await ev(p, () => ({ c: map.getCenter().toArray(), z: map.getZoom() }));
    await F.cam(150, t => ({ center: [101.45, 14.40], zoom: lerp(c0.z, 11.2, ease(Math.min(1, t * 2))), pitch: lerp(0, 65, ease(Math.min(1, t * 2))), bearing: lerp(0, 50, ease(t)) }));
    await F.end(); await b.close();
  },

  /* ฉาก 5: การ์ดสถิติย้อนหลัง */
  async R5() {
    const { b, p } = await open();
    const F = await film(p, 'R5');
    await F.live(800);
    await click(p, '#bStat'); await F.live(3000);
    await click(p, '#hcard button[data-k="fy"][data-v="2563"]'); await F.live(3000);
    await click(p, '#hcard button[data-k="fy"][data-v="2563"]'); await F.live(1500);
    await ev(p, () => { const c = document.getElementById('hcard'); let e = c; while (e && e.scrollHeight <= e.clientHeight + 4) e = e.parentElement; e && e.scrollBy({ top: 700, behavior: 'smooth' }); });
    await F.live(3500);
    await F.end(); await b.close();
  },

  /* ฉาก 7ก: แดชบอร์ดจอ TV */
  async R7a() {
    const { b, p } = await open({ query: '?dash' });
    await sleep(6000);
    const F = await film(p, 'R7a');
    await F.live(6000);
    await F.end(); await b.close();
  },

  /* ฉาก 7ข: มือถือ โหมดภาคสนาม */
  async R7b() {
    const { b, p } = await open({ w: 390, h: 844, mobile: true });
    const F = await film(p, 'R7b', { w: 780, h: 1688, clip: false });
    await F.live(1500);
    await click(p, '#fz-en'); await F.live(3500);
    await ev(p, () => { const b = [...document.querySelectorAll('#fz-bar button')].find(e => /จุดไฟ/.test(e.textContent)); b && b.click(); });
    await F.live(4000);
    await p.screenshot({ path: 'record/R7b-fz.png' });
    await F.end(); await b.close();
  },
};

const want = process.argv.slice(2);
for (const k of Object.keys(CLIPS)) {
  if (want.length && !want.includes(k)) continue;
  console.log('อัด', k);
  try { await CLIPS[k](); } catch (e) { console.error('  ล้ม', k, e.message); }
}
