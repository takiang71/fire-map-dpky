/* อัดคลิปโหมดภาคสนาม: node tutorial/record-fz.mjs enter main … --fz  (ไม่ใส่ชื่อ = ทุกคลิป)
   ใช้ตัวอัดเดียวกับ record.mjs (rec.mjs) + ของจำลองใน fz-sim.mjs · look() = วงกรอบบนจอ + ภาพขยายด้านซ้ายใน src/Field.jsx */
import { sleep, ease, lerp } from '../record/lib.mjs'; import { rec } from './rec.mjs'; import { CH, ARGV, FZ } from './set.mjs'; import { phone, DAY } from './fz-sim.mjs';
if (!FZ) throw new Error('ต้องใส่ --fz');
const ME = [101.4375, 14.4295], FIRE = [101.4462, 14.4286], B = k => `#fz-b [${k}]`, TAB = z => `#fz-bar [data-zf="${z}"]`, T = (q, re) => `js:[...document.querySelectorAll('${q}')].find(e=>${re}.test(e.textContent)&&e.getClientRects().length)`;
const CARD = `FZ.sel=HS.find(h=>h.id===5);fzShow('hs');map.jumpTo({center:[${FIRE}],zoom:14});fzUpd()`;
const start = async (name, o) => {
  const { b, p } = await phone(o); const h = await rec(name, p, { mob: true });
  /* จุดแตะแสดงเฉพาะตอนกำลังเลื่อน/แตะ ไม่ค้างบังข้อความ */
  const cur0 = h.cursor, till0 = h.till, ring0 = h.ring, vis = v => h.E(v => { const c = document.getElementById('vcur'); if (c) c.style.opacity = v; }, v); await vis(0);
  h.cursor = async (x, y) => { await cur0(x, y); await vis(1); }; h.till = async f => { await vis(0); await till0(f); }; h.ring = async (...a) => { if (a[0]) await vis(0); await ring0(...a); };
  h.look = async (q, pad = 5, ring = true) => { if (ring) await h.ring(q, pad); else await h.ring(null); const r = await h.box(q); await h.zoom({ x: Math.max(0, r.x - 10), y: Math.max(0, r.y - 10), w: Math.min(390, r.x + r.w + 10) - Math.max(0, r.x - 10), h: r.h + 20 }); };
  h.off = async () => { await h.ring(null); await h.zoom(null); };
  /* เลื่อนให้เห็นในแผ่นก่อนแล้วค่อยแตะ */
  h.see = async (q, pad = 60, box = '#fz-b') => { const a = await h.box(q), s = await h.box(box); if (a.y < s.y + 6 || a.y + a.h > s.y + s.h - 6) { h.pad = pad; await h.scroll(box, q, 26); } };
  h.tap = async (q, box) => { await h.off(); await h.see(q, 60, box); await h.go(q, 12); };
  h.tab = async z => { await h.off(); await h.go(TAB(z), 12); await h.vt(350); await h.wait(500); await h.snap(); };
  h.pan = async (dx, dy, k = 26) => { let e0 = 0; for (let i = 1; i <= k; i++) { const e = ease(i / k), d = e - e0; e0 = e; await h.E(async (x, y) => { map.panBy([x, y], { duration: 0 }); if (FZ.d) fzDUpd(); await __vt.settle(400); }, dx * d, dy * d); await h.snap(); } await h.wait(900); await h.snap(); };
  h.drag = async (x0, y0, x1, y1, k = 22) => { await h.glide(x0, y0, 8); await p.touchscreen.touchStart(x0, y0); for (let i = 1; i <= k; i++) { const e = ease(i / k), x = lerp(x0, x1, e), y = lerp(y0, y1, e); await p.touchscreen.touchMove(x, y); await h.cursor(x, y); await h.snap(); } await p.touchscreen.touchEnd(); await h.vt(400); };
  /* เดินจำลอง: ตำแหน่ง + ทิศที่หัน + นาฬิกาเดินตามจริง (ไม่ให้ดูเร็วเกินคนเดิน) */
  h.walk = async (a, c, hd0, hd1, k, tick = '') => { for (let i = 1; i <= k; i++) { const e = i / k; await h.E(async (lo, la, hd, tick) => { __off += 3200; __ori.h = hd; __move(lo, la); __oriFire(); if (tick) eval(tick); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, lerp(a[0], c[0], e), lerp(a[1], c[1], e), lerp(hd0, hd1, Math.min(1, e * 2)), tick); await h.snap(); } };
  h.turn = async (v, k = 24) => { const h0 = await h.js('__ori.h'); for (let i = 1; i <= k; i++) { await h.E(async v => { __ori.h = v; __oriFire(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, lerp(h0, v, ease(i / k))); await h.snap(); } };
  h.menu = async () => { await h.off(); await h.go('#fz-mb', 12); await h.vt(300); };
  h.type = async (q, t) => { for (let i = 1; i <= t.length; i++) { await h.E((q, v) => { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, q, t.slice(0, i)); await h.snap(); await h.hold(.08); } };
  return [b, h];
};
const CLIPS = {
  async enter() { const [b, h] = await start('enter', { field: false }); return [b, h, {
    async b1() { await h.hold(.6); await h.look('#fz-en', 6); await h.till(1); },
    async b2() { await h.off(); await h.go('#fz-en'); await h.vt(500); await h.wait(3000); await h.till(.42); await h.look('#fz-top'); await h.till(.62); await h.look('#fz-x', 10); await h.till(.8); await h.look('#fz-bar', 0); await h.till(1); },
    async b3() { await h.off(); await h.till(1); },
    async b4() { await h.menu(); await h.till(.5); await h.look('[data-m="out"]', 0); await h.till(.85); await h.off(); await h.go('[data-m="out"]'); await h.vt(700); await h.wait(1500); await h.till(1); await h.hold(.8); } }]; },
  async main() { const [b, h] = await start('main', { setup: `__gps.p=[${ME}];map.jumpTo({center:[${FIRE}],zoom:13.6});fzUpd()` }); return [b, h, {
    async c1() { await h.look('#fz-c'); await h.hold(1.2); await h.pan(110, 70); await h.pan(-60, -110); await h.till(1); },
    async c2() { await h.go('#fz-c'); await h.vt(200); await h.till(.62); await h.go('#fz-c'); await h.vt(200); await h.till(1); },
    async c3() { await h.off(); await h.look('#fz-lc', 3); await h.till(.25); await h.off(); await h.go('#fz-lc'); await h.wait(300); await h.vt(1800); await h.wait(1500); await h.till(1); },
    async c4() { await h.pan(130, 60); await h.look('#fz-m', 4); await h.till(1); },
    async c5() { await h.look('#fz-cp', 3); await h.till(.3); await h.off(); await h.go('#fz-cp'); await h.vt(400); await h.till(.45); await h.look('#toast', 4); await h.till(1); },
    async c6() { await h.look('#fz-ob', 4); await h.till(.45); await h.go('#fz-ob'); await h.vt(300); await h.look('#fz-ob', 4); await h.till(.88); await h.off(); await h.go('#fz-ob'); await h.vt(300); await h.till(1); },
    async c7() { await h.till(.2); await h.drag(150, 40, 370, 40, 18); await h.wait(300); await h.vt(200); await h.till(.62); await h.look('#fz-tg', 4); await h.till(.8); await h.off(); await h.go('#fz-tg'); await h.vt(300); await h.till(1); },
    async c8() { await h.look('#fz-bar', 0); await h.till(.4); await h.tab('hs'); await h.till(.65); await h.look('#fz-bar [data-zf="hs"]', 0); await h.till(1); },
    async c9() { await h.off(); const g = await h.box('#fz-gr'); await h.drag(195, g.y + 9, 195, 190); await h.till(.45); const u = await h.box('#fz-gr'); await h.drag(195, u.y + 9, 195, 760); await h.till(1); } }]; },
  async prep() { const [b, h] = await start('prep', { setup: `map.jumpTo({center:[101.6,14.38],zoom:9});fzUpd()` }); return [b, h, {
    async d1() { await h.till(.45); await h.menu(); await h.look('[data-m="pr"]', 0); await h.till(.85); await h.off(); await h.go('[data-m="pr"]'); await h.vt(400); await h.till(1); },
    async d2() { const c = [101.44, 14.3]; await h.cam(45, t => ({ zoom: lerp(9, 11, ease(t)), center: [lerp(101.6, c[0], ease(t)), lerp(14.38, c[1], ease(t))] })); await h.wait(500); await h.look(B('data-p="save"'), 3); await h.till(.5); await h.off(); await h.go(B('data-p="save"')); for (let i = 0; i < 40; i++) { await h.snap(); await h.wait(90); } await h.js(`(async()=>{for(let i=0;i<120&&document.querySelector('#fz-b [data-p="save"]').disabled;i++)await new Promise(r=>setTimeout(r,250))})()`); await h.wait(700); await h.look('#fz-ps', 4); await h.till(1); await h.hold(.6); console.log('  สถานะเก็บ:', await h.js(`document.getElementById('fz-ps').textContent`)); },
    async d3() { await h.tap(B('data-p="use"')); await h.wait(4000); await h.vt(200); await h.till(1); },
    async d4() { await h.look(B('data-p="dem"'), 4); await h.till(1); },
    async d5() { await h.off(); await h.see(B('data-p="rf"'), 120); await h.look(B('data-p="rf"'), 4); await h.till(.4); await h.go(B('data-p="rf"')); await h.wait(2500); await h.vt(200); await h.till(1); },
    async d6() { await h.off(); h.pad = 0; await h.scroll('#fz-b', 99999, 40); await h.look('#fz-b ul', 4); await h.till(.6); await h.look(T('#fz-b label', '/กันจอดับ/'), 2); await h.till(1); },
    async d7() { await h.off(); await h.go('#fz-sx'); await h.vt(200); await h.menu(); await h.look('[data-m="ac"]', 0); await h.till(1); } }]; },
  async spot() { const [b, h] = await start('spot', { shift: DAY, at: ME }); return [b, h, {
    async e1() { await h.tab('hs'); await h.wait(400); await h.look(['#fz-b .fzr', '#fz-b .fzr:nth-of-type(2)'], 0); await h.till(1); },
    async e2() { await h.off(); await h.look('#fz-b .fzs', 3); await h.till(.45); await h.go(B('data-hr="48"')); await h.wait(300); await h.till(.85); await h.go(B('data-hr="24"')); await h.wait(300); await h.till(1); },
    async e3() { await h.look('#fz-b .fzr', 0); await h.till(1); },
    async e4() { await h.off(); await h.go('#fz-b .fzr'); await h.vt(1100); await h.wait(1500); await h.till(.62); await h.look('#fz-b', 0, false); await h.till(1); },
    async e5() { const r = await h.js(`(()=>{const h=FZ.sel,q=map.project([h.lon,h.lat]),a=map.project([h.lon+.00178,h.lat]);const w=Math.max(60,(a.x-q.x)*2);return{x:q.x-w/2,y:q.y-w/2,w,h:w}})()`); await h.look(`js:({getBoundingClientRect:()=>new DOMRect(${r.x},${r.y},${r.w},${r.h})})`, 4); await h.till(1); },
    async e6() { await h.off(); await h.wait(4500); h.pad = 4; await h.scroll('#fz-b', '#fz-cx', 40); const q = '#fz-cx .fzsf'; await h.look(q, 4); await h.till(.55); const w = '#fz-cx .fzsf li.w'; if (await h.js(`!!document.querySelector('${w}')`)) await h.look(w, 4); await h.till(1); },
    async e7() { await h.off(); h.pad = 30; const q = T('#fz-cx li', '/พระอาทิตย์ตก/'); await h.scroll('#fz-b', q, 30); await h.look([q, T('#fz-cx li', '/เดินไปจุดนี้/')], 4); await h.till(1); },
    async e8() { await h.off(); await h.scroll('#fz-b', 99999, 24); await h.look('#fz-cx .fzr', 0); await h.till(1); } }]; },
  async walk() { const [b, h] = await start('walk', { shift: DAY, at: ME, setup: CARD }), P1 = [101.4413, 14.4291], P2 = [101.4452, 14.4287]; return [b, h, {
    async f1() { await h.hold(.4); await h.look(B('data-a="car"'), 3); await h.till(1); },
    async f2() { await h.off(); await h.look(B('data-a="walk"'), 3); await h.till(.25); await h.off(); await h.go(B('data-a="walk"')); await h.wait(300); await h.vt(900); await h.wait(1500); await h.till(.6); await h.look('.wkcar', 6); await h.till(.8); await h.look('#tk', 3); await h.till(1); },
    async f3() { await h.look('#wk .wkm', 4); await h.till(1); },
    async f4() { await h.off(); await h.zoom('#wk .wkm'); await h.turn(96, 30); await h.walk(ME, P1, 96, 96, 130); await h.till(1); },
    async f5() { await h.zoom(null); await h.till(.45); await h.go('#wk-i'); await h.wait(3500); await h.vt(200); await h.look('#md svg', 6); await h.till(1); await h.off(); await h.go('#md-x', 10); await h.vt(200); },
    async f6() { await h.walk(P1, P2, 96, 94, 100); await h.wait(300); await h.snap(); await h.till(.4); await h.look('#toast', 4); await h.till(1); },
    async f7() { await h.off(); await h.go('#wk-c'); await h.wait(400); await h.vt(300); await h.till(.35); await h.zoom('#wk .wkm'); await h.turn(276, 40); await h.walk(P2, [101.4425, 14.429], 276, 276, 70); await h.till(1); },
    async f8() { await h.zoom(null); await h.go('#wk-x'); await h.wait(150); await h.vt(150); await h.go('#wk-x', 3); await h.wait(300); await h.vt(500); await h.till(.55); await h.look('#tk-s', 5); await h.till(1); } }]; },
  async draw() { const [b, h] = await start('draw', { shift: DAY, at: ME, setup: `window.__ckLG=1;/* เปิดปุ่มสมาชิกในหน้าที่อัด แบบเดียวกับ scripts/manual_shots_gen.js — ไม่ได้ล็อกอินจริง */map.jumpTo({center:[101.4405,14.4285],zoom:15});fzUpd()` }), add = async () => { await h.go('#fz-tb [data-dt="a"]', 10); await h.wait(120); await h.snap(); }; return [b, h, {
    async g1() { await h.tab('tl'); await h.look('#fz-b .fzg', 2); await h.till(1); },
    async g7() { await h.look(B('data-d="ms"'), 3); await h.till(.4); await h.look([B('data-d="pt"'), B('data-d="ln"'), B('data-d="pg"')], 3); await h.till(1); },
    async g2() { await h.tap(B('data-d="ms"')); await h.vt(400); await h.wait(300); await h.hold(.4); await h.look('#fz-tb [data-dt="a"]', 2); await h.till(.3); await h.off(); await add(); await h.pan(95, 25); await add(); await h.look('#fz-dr', 2); await h.till(1); },
    async g3() { await h.ring(null); await h.pan(-25, 110); await add(); await h.look('#fz-dr', 2); await h.till(.62); await h.look('#fz-tb [data-dt="u"]', 2); await h.till(.8); await h.off(); await h.go('#fz-tb [data-dt="ok"]'); await h.wait(300); await h.vt(300); await h.till(1); },
    async g4() { await h.tab('tl'); await h.tap(B('data-d="pt"')); await h.vt(300); await h.wait(300); await h.go('#fz-dn'); await h.type('#fz-dn', 'จุดนัดพบ'); await h.till(.72); await h.look('#fz-tb [data-dt="a"]', 2); await h.till(.85); await h.off(); await h.go('#fz-tb [data-dt="a"]'); await h.wait(500); await h.vt(400); await h.till(1); },
    async g5() { await h.tab('tl'); await h.tap(B('data-d="pg"')); await h.vt(300); await h.wait(300); await h.pan(-120, -90, 16); await add(); await h.pan(90, -10, 16); await add(); await h.pan(-10, 90, 16); await add(); await h.till(.85); await h.go('#fz-tb [data-dt="ok"]'); await h.wait(500); await h.vt(400); await h.till(1); },
    async g6() { await h.tab('ly'); await h.see('#fz-b .fzl', 90); await h.look('#fz-b .fzl', 3); await h.till(1); } }]; },
  async tools() { const [b, h] = await start('tools', { shift: DAY, at: ME, setup: `(async()=>{map.jumpTo({center:[101.4395,14.4285],zoom:15});fzUpd();fzDStart('pt');await new Promise(r=>setTimeout(r,500));document.getElementById('fz-dn').value='แหล่งน้ำ';fzDAct('a');await new Promise(r=>setTimeout(r,4500));map.panTo([${ME}],{duration:0});fzUpd()})()` }); const C = [101.4384, 14.4295], R = .0009, at = a => [C[0] - R * Math.cos(a), C[1] + R * .8 * Math.sin(a)]; return [b, h, {
    async h1() { await h.tab('tl'); await h.see(B('data-cr="set"'), 90); await h.look(B('data-cr="set"'), 3); await h.till(.35); await h.off(); await h.go(B('data-cr="set"')); await h.wait(300); await h.vt(300); await h.till(.72); await h.look('.wkcar', 6); await h.till(1); },
    async h2() { await h.off(); await h.see(B('data-cr="pn"'), 90); await h.look(B('data-cr="pn"'), 3); await h.till(.25); await h.off(); await h.go(B('data-cr="pn"')); await h.wait(300); await h.look('#fz-b .fzr', 0); await h.till(.62); await h.off(); await h.go('#fz-bk'); await h.wait(300); await h.see(B('data-cr="x"'), 150); await h.look(B('data-cr="x"'), 3); await h.till(1); },
    async h3() { await h.tap(B('data-d="gw"')); await h.wait(500); await h.vt(300); await h.till(.35); let p0 = at(0); await h.walk(ME, p0, 90, 20, 6); for (let i = 1; i <= 20; i++) { const q = at(i / 21 * 6.28 * .93); await h.walk(p0, q, 0, 0, 5, 'fzGwTick()'); p0 = q; } await h.till(1); },
    async h4() { await h.look('#fz-dr', 2); await h.till(.42); await h.off(); await h.go('#fz-tb [data-dt="ok"]'); await h.wait(500); await h.vt(400); await h.look('#toast', 4); await h.till(1); },
    async h5() { await h.tab('tl'); await h.js(`__ori.h=40;map.panBy([90,-70],{duration:0})`); await h.tap(B('data-cm="1"')); await h.wait(900); await h.look('.fzcm', 3); await h.turn(75, 40); await h.till(1); },
    async h6() { await h.turn(52, 26); await h.turn(80, 26); await h.turn(66, 20); await h.till(1); },
    async h7() { await h.js(`__ori.b=0`); await h.tab('tl'); await h.tap(B('data-lv="1"')); await h.wait(900); await h.look('#fz-lvb', 3); for (let i = 1; i <= 50; i++) { await h.E(async v => { __ori.b = v; __ori.g = -v / 3; __oriFire(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, 9 * ease(i / 50)); await h.snap(); } await h.wait(500); await h.snap(); await h.till(1); },
    async h8() { await h.js(`__ori.b=5;__ori.g=0`); await h.tab('tl'); await h.tap(B('data-t="tk"')); await h.wait(400); await h.vt(300); await h.look('#tk', 3); await h.walk(at(5.84), [101.4402, 14.4283], 120, 120, 70); await h.till(1); } }]; },
  async photo() { const [b, h] = await start('photo', { shift: DAY, at: [101.4452, 14.4287], setup: CARD }), PH = `#fz-b [data-a="ph"]`; return [b, h, {
    async i1() { await h.hold(.3); await h.look(PH, 3); await h.till(.4); await h.off(); await h.js(`__ori.b=85;__ori.h=88`); await h.go(PH); await h.wait(3000); await h.look('#fz-ci', 0); await h.till(1); },
    async i2() { await h.off(); await h.go('#fz-cb .go'); await h.wait(5000); await h.vt(200); const q = '#md img'; await h.till(.35); const r = await h.box(q); await h.look(`js:({getBoundingClientRect:()=>new DOMRect(${r.x},${r.y + r.h * .8},${r.w},${r.h * .2})})`, 0); await h.till(1); },
    async i3() { await h.off(); await h.look(T('#md button', '/บันทึกลงเครื่อง/'), 4); await h.till(1); },
    async i4() { await h.off(); await h.go('#md-x'); await h.vt(200); await h.js(`__off+=2*6e4;__gps.fail=1`); await h.go(PH); await h.wait(2500); await h.go('#fz-cb .go'); await h.wait(1500); await h.snap(); await h.till(.55); await h.look('#toast', 4); await h.till(1); },
    async i5() { await h.off(); await h.js(`fzCamX();__gps.fail=0;__ori.b=5`); await h.wait(6000); await h.tab('tl'); await h.see(B('data-s="1"'), 150); await h.look(B('data-s="1"'), 3); await h.till(.55); await h.see(B('data-s="0"'), 150); await h.look(B('data-s="0"'), 3); await h.till(1); console.log('  ข้อความแชร์:', await h.js(`fzShare(1).then(()=>JSON.stringify(__sh))`)); } }]; },
  async report() { const [b, h] = await start('report', { shift: DAY, at: [101.4456, 14.4283], setup: CARD }), M = '#md .mc', see = (q, pad = 40) => h.see(q, pad, M); return [b, h, {
    async j1() { await h.hold(.4); await h.look(B('data-a="fd"'), 3); await h.till(.72); await h.off(); await h.go(B('data-a="fd"')); await h.wait(2000); await h.vt(300); await h.till(1); },
    async j2() { await h.look('#md [data-v="81"]', 4); await h.till(.45); await see(T('#md div', '/^47P 763744/'), 200); await h.look(['#fd-uz', '#fd-ue', '#fd-uy'], 4); await h.till(1); },
    async j3() { await h.look('#fd-gps', 3); await h.till(.4); await h.off(); await h.go('#fd-gps'); await h.wait(1500); await h.look(['#fd-uz', '#fd-ue', '#fd-uy'], 4); await h.till(1); },
    async j4() { await h.off(); h.pad = 60; await h.scroll(M, '#fd-dt', 30); await h.E(() => { for (const [q, v] of [['#fd-tn', '13:10'], ['#fd-ta', '13:50'], ['#fd-te', '14:15']]) { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } }); await h.wait(300); await h.look(['#fd-tn', '#fd-ta', '#fd-te'], 4); await h.till(.35); await h.off(); await h.tap('#md [data-v="out"]', M); await h.wait(300); await h.tap('#md [data-v="2"]', M); await h.wait(300); await see('#fd-cs', 200); await h.look(['#fd-rai', '#fd-cs'], 4); await h.till(1); },
    async j5() { await h.off(); h.pad = 60; await h.scroll(M, '#fd-ag', 30); await h.sel('#fd-ag', await h.js(`[...document.getElementById('fd-ag').options].find(o=>/เขาใหญ่$/.test(o.textContent)).value`)); await h.E(() => { const e = document.querySelector('#fd-crew'); e.value = '6'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }); await h.wait(300); await h.look(['#fd-ag', '#fd-crew'], 4); await h.till(.45); await h.off(); await h.scroll(M, 99999, 30); await h.look(['#fd-rn', '#fd-rt'], 4); await h.till(1); },
    async j6() { await h.off(); await h.look(T('#md button', '/^ส่งรายงาน/'), 3); await h.till(.5); await h.look('#fd-dr', 3); await h.till(1); },
    async j7() { await h.off(); await h.go('#md-x'); await h.wait(400); await h.js(`FD.q.push({b:{kd:'fd'},at:Date.now()});fzBadge()`); await h.vt(300); await h.till(.4); await h.look(TAB('rp'), 0); await h.till(1); },
    async j8() { await h.tab('rp'); await h.look('#fz-qb', 3); await h.till(1); await h.js(`FD.q.length=0;localStorage.removeItem('fm-fdq')`); } }]; },
  async layers() { const [b, h] = await start('layers', { setup: `(async()=>{map.jumpTo({center:[101.445,14.433],zoom:13.6});fzUpd();fzDStart('pt');await new Promise(r=>setTimeout(r,500));document.getElementById('fz-dn').value='จุดนัดพบ';fzDAct('a');await new Promise(r=>setTimeout(r,4500))})()` }); return [b, h, {
    async k1() { await h.tab('ly'); await h.look('#fz-b .fzs', 3); await h.till(.6); await h.off(); await h.go(T('#fz-b button', '/^ดาวเทียม$/')); await h.wait(3500); await h.vt(300); await h.till(1); },
    async k2() { await h.go('#fz-sx'); await h.vt(300); await h.wait(2500); await h.look('#fz-im', 4); await h.till(1); },
    async k3() { await h.tab('ly'); await h.go(T('#fz-b button', '/^ภูมิประเทศ$/')); await h.wait(2500); await h.cam(36, t => ({ zoom: lerp(13.6, 11, ease(t)) })); for (const k of ['rgr', 'hlp', 'tam']) { await h.tap(B(`data-k="${k}"`)); await h.wait(1200); await h.snap(); } await h.look([B('data-k="rgr"'), B('data-k="hlp"'), B('data-k="tam"'), T('#fz-b button', '/^เขตอำเภอ$/')], 3); await h.till(1); },
    async k4() { await h.off(); await h.js(`(()=>{const x=document.querySelector('#fz-b [data-k="tam"]');x.click()})()`); await h.tap(B('data-og="g"')); await h.wait(300); await h.go('#fz-sx'); await h.vt(300); await h.cam(30, t => ({ zoom: lerp(11, 13, ease(t)) })); await h.wait(800); await h.snap(); await h.till(1); },
    async k5() { await h.js(`fzOpt('g')`); await h.tab('tl'); await h.tap(B('data-t="sr"')); await h.wait(700); await h.vt(200); await h.type('#gz-q', 'เขาแหลม').catch(async () => { await h.p.keyboard.type('เขาแหลม', { delay: 60 }); }); await h.wait(1500); await h.snap(); await h.till(1); },
    async k6() { await h.js(`(()=>{const x=document.getElementById('gz-x');if(x)x.click();fzBack()})()`); await h.wait(500); await h.tab('tl'); await h.tap(B('data-cr="ex"')); await h.wait(400); await h.look('#fz-b .fzg', 3); await h.till(1); } }]; },
  async weather() { const [b, h] = await start('weather', { at: ME, setup: `map.jumpTo({center:[101.75,14.3],zoom:8.6});fzUpd()` }); return [b, h, {
    async l1() { await h.off(); await h.go(TAB('wx')); await h.vt(300); await h.wait(3500); h.pad = 4; await h.scroll('#fz-b', '#fz-w', 30); await h.look('#fz-w .fzw', 4); await h.till(.6); await h.look('#fz-w .fzhr', 4); await h.till(1); },
    async l2() { await h.look('#fz-w .sm', 4); await h.till(1); },
    async l3() { await h.off(); await h.scroll('#fz-b', 0, 26); await h.look('#fz-b .fzov', 3); await h.till(.35); await h.off(); await h.go(B('data-k="vr"')); await h.wait(3500); await h.vt(200); await h.look('#fz-ov', 3); await h.till(1); },
    async l4() { await h.off(); await h.go(B('data-k="vr"')); await h.wait(500); await h.scroll('#fz-b', 0, 6); await h.look('#fz-b .fzwy', 3); await h.till(1); },
    async l5() { await h.off(); await h.go('#fz-sx'); await h.vt(300); await h.menu(); await h.look('[data-m="nt"]', 0); await h.till(.5); await h.off(); await h.go('[data-m="nt"]'); await h.vt(400); await h.till(1); },
    async l6() { await h.menu(); await h.look('[data-m="wl"]', 0); await h.till(.42); await h.look('[data-m="nw"]', 0); await h.till(1); },
    async l7() { await h.look('[data-m="man"]', 0); await h.till(1); } }]; },
};
for (const c of ARGV.length ? ARGV : Object.keys(CLIPS)) {
  const t = Date.now(), [b, h, A] = await CLIPS[c](); await h.run(CH.flatMap(x => x.parts).find(x => x.clip === c).steps, A);
  const s = await h.js('JSON.stringify(__sent)'); await b.close(); console.log(`  ใช้เวลา ${((Date.now() - t) / 1000).toFixed(0)} วิ · คำขอส่งข้อมูลที่ถูกกันไว้: ${s}`);
}
process.exit(process.exitCode);
