/* ของจำลองสำหรับอัดโหมดภาคสนาม: ตำแหน่ง GPS · เข็มทิศ/เซนเซอร์เอียง · กล้อง · จุดความร้อนตัวอย่าง (ตำแหน่งคงที่ทุกครั้ง)
   กันส่งข้อมูลออกระหว่างอัด: คำขอที่ไม่ใช่ GET/HEAD ถูกปฏิเสธในหน้าเว็บ และเมนูแชร์/เปิดแท็บใหม่ถูกดักไว้ */
import { open, sleep } from '../record/lib.mjs';
export const INIT = shift => {
  /* นาฬิกาจำลอง: อัดตอนกลางคืนแต่ให้หน้าเว็บเห็นเป็นกลางวัน (ชั่วโมง) */
  { const D = Date; window.__off = (shift || 0) * 36e5; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + window.__off); } static now() { return D.now() + window.__off; } }; }
  const f0 = window.fetch; window.__sent = [];
  window.fetch = function (u, o) { const m = String((o && o.method) || (u && u.method) || 'GET').toUpperCase(); if (m !== 'GET' && m !== 'HEAD') { window.__sent.push(m + ' ' + (u.url || u)); return Promise.reject(new TypeError('blocked while recording')); } return f0.apply(this, arguments); };
  const X = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m) { if (!/^(GET|HEAD)$/i.test(m)) { window.__sent.push('XHR ' + m); throw new Error('blocked while recording'); } return X.apply(this, arguments); };
  navigator.sendBeacon = u => { window.__sent.push('beacon ' + u); return true; };
  window.__open = []; window.open = u => { window.__open.push(String(u)); return null; };
  /* GPS จำลอง */
  const G = window.__gps = { p: null, acc: 6, w: new Map(), id: 1 };
  const pos = () => ({ coords: { latitude: G.p[1], longitude: G.p[0], accuracy: G.acc, altitude: null, altitudeAccuracy: null, heading: null, speed: null }, timestamp: Date.now() });
  const geo = { getCurrentPosition(ok, no) { setTimeout(() => G.fail ? no && no({ code: 2, message: 'จำลอง: ไม่มีสัญญาณ' }) : G.p && ok(pos()), 150); }, watchPosition(ok) { const id = G.id++; G.w.set(id, ok); setTimeout(() => G.p && ok(pos()), 150); return id; }, clearWatch(id) { G.w.delete(id); } };
  Object.defineProperty(navigator, 'geolocation', { value: geo, configurable: true });
  window.__move = (lo, la) => { G.p = [lo, la]; G.w.forEach(ok => ok(pos())); };
  setInterval(() => { if (G.p && !G.fail) G.w.forEach(ok => ok(pos())); }, 1000);
  /* เซนเซอร์จำลอง: ทิศ (องศาจากเหนือ) + เอียง */
  const O = window.__ori = { h: null, b: 5, g: 0 };
  window.__oriFire = () => { if (O.h == null) return; const o = { alpha: (360 - O.h) % 360, beta: O.b, gamma: O.g, absolute: true }; dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', o)); dispatchEvent(new DeviceOrientationEvent('deviceorientation', o)); };
  setInterval(window.__oriFire, 60);
  navigator.vibrate = () => true; navigator.share = async o => { window.__sh = o; };
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { } }, configurable: true });
  /* กล้องจำลอง: ภาพวาดป่า + ควัน มีคำว่า "ภาพจำลอง" ในภาพ */
  const cam = () => {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1440; const x = c.getContext('2d'); let t = 0;
    const R = n => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
    const draw = () => { t++; const g = x.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#8fb6d6'); g.addColorStop(1, '#e9e3cf'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1440);
      [['#8aa79a', 640, 60, .006], ['#5f8a6d', 730, 70, .008], ['#3f6e4c', 830, 46, .012]].forEach(([f, y, a, k], i) => { x.fillStyle = f; x.beginPath(); x.moveTo(0, 1440); for (let u = 0; u <= 1080; u += 12) x.lineTo(u, y + Math.sin(u * k + i * 2) * a + Math.sin(u * k * 2.7) * a * .3); x.lineTo(1080, 1440); x.fill(); });
      for (let i = 0; i < 26; i++) { const p = (i / 26 + t * .0016) % 1; x.fillStyle = 'rgba(235,235,232,' + .3 * (1 - p) + ')'; x.beginPath(); x.arc(640 + Math.sin(i * 1.7 + p * 5) * 26 + p * 170, 800 - p * 520, 26 + p * 110, 0, 7); x.fill(); }
      for (let i = 0; i < 90; i++) { const u = R(i) * 1080, y = 880 + i * 5.6, h = 60 + i * 1.7; x.fillStyle = ['#2f5a3a', '#376844', '#28502f', '#44713f'][i % 4]; x.beginPath(); x.moveTo(u, y - h * 1.7); x.lineTo(u - h * .55, y); x.lineTo(u + h * .55, y); x.fill(); }
      x.fillStyle = 'rgba(163,68,0,.92)'; x.fillRect(60, 250, 330, 84); x.fillStyle = '#fff'; x.font = '700 50px "Noto Sans Thai",sans-serif'; x.fillText('ภาพจำลอง', 98, 310); };
    draw(); setInterval(draw, 66); return c.captureStream(15);
  };
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => cam() }, configurable: true });
};
/* เลื่อนนาฬิกาให้หน้าเว็บเห็นเป็นราว 14:20 น. (ลม แสงที่เหลือ และการเดินเท้าเป็นเวลากลางวัน) */
export const DAY = (() => { const h = (Date.now() / 36e5 + 7) % 24; return -((h - 14.33 + 24) % 24); })();
export const DEMO1 = `(()=>{const r=Math.random;let s=20261;Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647};const b=document.getElementById('bDemo');if(b.getAttribute('aria-checked')!=='true')b.click();Math.random=r})()`;
export async function phone({ query = '', demo = true, field = true, shift = 0, at, setup } = {}) {
  const { b, p } = await open({ w: 390, h: 844, mobile: true, query, init: INIT, arg: shift });
  await p.evaluate(`(()=>{const t=document.createElement('style');t.textContent='#more{display:none!important}';document.head.appendChild(t);try{fzTipOff()}catch(e){}})()`);
  if (demo) { await p.evaluate(DEMO1); await sleep(2500); }
  if (field) { await p.evaluate(`document.getElementById('fz-en').click()`); await sleep(2500); }
  if (at) { await p.evaluate(`localStorage.setItem('fm-tki','1');__ori.h=70;__move(${at[0]},${at[1]});document.getElementById('fz-lc').click()`); await sleep(2500); }
  if (setup) { await p.evaluate(setup); await sleep(1500); }
  return { b, p };
}
