/* ถ่ายภาพ/คลิปจากเว็บจริงสำหรับวิดีโอ "ไฟกองเดียว" → assets/*.jpg, assets/fly.mp4, tools/shot.json
   จุดความร้อนในภาพ = สวิตช์จุดตัวอย่างของแอป (ปิดจุดสดของวันที่ถ่าย) */
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process';
import { open, ev, sleep } from '../../record/lib.mjs';
const H = path.resolve(import.meta.dirname, '..'), A = H + '/assets/', FF = process.env.FFMPEG || 'ffmpeg', T = H + '/tmp-fly';
const J = { quality: 88, type: 'jpeg' };
const { b, p } = await open({ w: 1920, h: 1080, dsf: 2 });
await ev(p, () => { try { fzTipOff(); } catch (e) {} document.querySelector('.sw[data-k="hot"]').click(); document.getElementById('bDemo').click(); });
await sleep(4000);
const info = await ev(p, () => {
  const g = JSON.parse(document.getElementById('geo').textContent), pj = c => { const q = map.project(c); return [+q.x.toFixed(1), +q.y.toFixed(1)]; };
  const areas = g.cons.features.map(f => ({ n: f.properties.name, r: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(c => c[0].map(pj)) }));
  const h = HS.find(x => x.lat > 14.3 && x.lat < 14.5 && x.lon < 101.6) || HS[0];
  return { areas, h: JSON.parse(JSON.stringify(h)), at: pj([h.lon, h.lat]), all: HS.map(x => pj([x.lon, x.lat])) };
});
console.log('จุด', info.h.lat, info.h.lon, info.at, 'ทั้งหมด', info.all.length);
await p.screenshot({ path: A + 'home.jpg', ...J });
/* คลิป: กดจุด → เว็บซูมเข้าไปเอง → แผงรายละเอียดเปิด */
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 }); await sleep(2500);
fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T);
const s = await p.createCDPSession(); let n = 0;
const snap = async () => { const r = await s.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 }); fs.writeFileSync(`${T}/f${String(n++).padStart(4, '0')}.jpg`, Buffer.from(r.data, 'base64')); };
info.at1 = await ev(p, h => { const q = map.project([h.lon, h.lat]); return [q.x, q.y]; }, info.h);
await ev(p, () => __vt.start());
await ev(p, h => openDetail(HS.find(x => x.id === h.id) || HS.find(x => x.lat === h.lat && x.lon === h.lon)), info.h);
for (let k = 0; k < 150; k++) { await ev(p, async d => { __vt.step(d); await __vt.settle(1200); }, 1000 / 30); await snap(); }
await ev(p, () => __vt.stop());
const r = spawnSync(FF, ['-y', '-loglevel', 'error', '-framerate', '30', '-i', T + '/f%04d.jpg', '-vf', 'format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-g', '15', A + 'fly.mp4']);
if (r.status) console.log(String(r.stderr || r.error));
/* ภาพนิ่งละเอียดหลังควัน/ทิศลามคำนวณเสร็จ */
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 2 });
for (let i = 0; i < 100 && !(await ev(p, () => !!(window.SKL && FXD.features.some(f => f.properties.k === 'trace') && !UC.wait && MT.st === 'ok'))); i++) await sleep(250);
await sleep(3500);
info.at2 = await ev(p, h => { const q = map.project([h.lon, h.lat]); return [q.x, q.y]; }, info.h);
info.panel = await ev(p, () => { const o = {}; for (const e of document.querySelectorAll('#right,#hcard,#detail,#dcard,.dt')) { const r = e.getBoundingClientRect(); if (r.width) o[e.id || e.className] = [r.x, r.y, r.width, r.height]; } return o; });
await p.screenshot({ path: A + 'detail.jpg', ...J });
fs.writeFileSync(H + '/tools/shot.json', JSON.stringify(info));
await b.close();
/* มือถือ: เปิดจุดเดียวกัน */
const m = await open({ w: 390, h: 844, mobile: true, dsf: 3 });
await ev(m.p, h => { try { fzTipOff(); } catch (e) {} HS.splice(0, HS.length, h); map.jumpTo({ center: [h.lon, h.lat], zoom: 11 }); openDetail(h); }, info.h);
await sleep(9000); await m.p.screenshot({ path: A + 'mobile.jpg', ...J }); await m.b.close();
console.log('เสร็จ', n, JSON.stringify(info.panel), info.at, info.at1, info.at2);
