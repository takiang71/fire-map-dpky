/* อัดฉาก 10 "ติดต่อศูนย์สั่งการ" ให้เวลาในคลิปตรงกับเสียง N12 (คลิปเริ่มพร้อมฉาก เล่นความเร็ว 1)
   node record/desk.mjs f   = มือถือหน้างาน → public/clips/R10f.mp4 (780×1688) · เก็บภาพถ่ายจำลองไว้ใช้ฝั่งศูนย์
   node record/desk.mjs c   = จอศูนย์สั่งการ → public/clips/R10c.mp4 (1920×1080)
   เซิร์ฟเวอร์แชทเป็นของจำลองในหน้าเว็บทั้งสองฝั่ง ไม่ได้ล็อกอินจริง ไม่ส่งข้อความถึงใคร */
import fs from 'fs'; import path from 'path';
import { open, film, sleep, ease, lerp, ROOT } from './lib.mjs'; import { phone, INIT, DAY } from '../tutorial/fz-sim.mjs'; import { CHAT } from '../tutorial/chat-sim.mjs';
const Q = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/voice.json'), 'utf8')).N12.cue, A = .5, PIC = path.join(ROOT, 'out/desk-pic.txt');
/* เวลาในฉาก (วินาที) */
const T = { open: 2.3, send: A + Q.send - .1, pic: A + Q.send + 1.0, see: A + Q.see - .1, rep: A + Q.order - .1, all: A + Q.order + 1.0, off: A + Q.off - .2, on: A + Q.off + 1.9, end: 18.2 };
const TX = { f: 'ขอกำลังเพิ่ม', rep: 'รับทราบ ส่งทีม 2 ไปช่วย (จำลอง)', all: 'ทุกทีมรอที่จุดจอดรถ (จำลอง)', q: 'ถึงจุดแล้ว' };
const ME = [101.4375, 14.4295];

/* จุดแตะ/เคอร์เซอร์ + เลื่อนไปกด */
export const hand = (F, p, mob) => {
  let cur = mob ? [200, 560] : [820, 430];
  const put = (x, y, o = 1) => p.evaluate((x, y, o, mob) => { let c = document.getElementById('dcur'); if (!c) { c = document.createElement('div'); c.id = 'dcur'; c.innerHTML = mob ? '<div style="width:34px;height:34px;border-radius:50%;background:rgba(255,176,0,.45);border:3px solid #ffb000;transform:translate(-50%,-50%)"></div>' : '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M5 2.5l14 10.2-6.3 1.2 3.8 7-2.9 1.5-3.8-7.1L5 20z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>'; c.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;left:0;top:0'; document.body.appendChild(c); } c.style.opacity = o; c.style.transform = `translate(${x - (mob ? 0 : 5)}px,${y - (mob ? 0 : 3)}px)`; }, x, y, o, mob);
  const h = {
    async to(q, n = 10) { const r = await p.evaluate(q => { const e = q.startsWith('js:') ? eval(q.slice(3)) : document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, q); if (!r) throw new Error('ไม่พบ ' + q); for (let i = 1; i <= n; i++) { const t = ease(i / n); await put(lerp(cur[0], r[0], t), lerp(cur[1], r[1], t)); await F.snap(); } cur = r; },
    async tap(q, n = 10) { await h.to(q, n); await (mob ? p.touchscreen.tap(...cur) : p.mouse.click(...cur)); if (mob) await put(...cur, 0); },
    hide: () => put(...cur, 0),
    /* กดให้ตรงวินาทีที่กำหนด */
    async at(q, t, n = 10) { await F.until(t - n / 30); await h.tap(q, n); },
  };
  return h;
};
export const wait = (p, f, n) => p.waitForFunction(f, { timeout: 9000, polling: 50 }).catch(() => { throw new Error('รอไม่สำเร็จ: ' + n); });

async function field() {
  const { b, p } = await phone({ shift: DAY, at: ME, setup: `map.jumpTo({center:[101.4425,14.4295],zoom:14.2});fzUpd();${CHAT}` });
  p.on('pageerror', e => console.log('หน้าเว็บ:', e.message));
  await p.evaluate(`__CH.g=1;{const f=qchApi;qchApi=async(...a)=>{const j=await f(...a);if(j.c&&j.c.g)j.c.g.m.push(['c3','เจ้าหน้าที่ 3 · ทีม 3',14.4352,101.4462,Date.now()]);return j}}`); await sleep(1500);
  const F = await film(p, 'R10f', { w: 780, h: 1688, clip: false }), h = hand(F, p, true);
  await F.snap(); await h.at('#qc-b', T.open, 14); await sleep(500); await F.snap(); F.mark('open');
  /* 30 ธ.ค. 69 แชทถามประเภทเรื่องก่อน */await h.at(`js:[...document.querySelectorAll('#qc-f button')].find(e=>e.textContent.trim()==='ไฟป่า')`, T.open + .85, 7); await sleep(300); await F.snap();
  await h.at(`#qc-f [data-qx="${TX.f}"]`, T.send, 7); await wait(p, `document.querySelectorAll('#qc-fm .qmg.me').length===1&&!QCH.q.length`, 'ส่งข้อความ'); await F.snap(); F.mark('send');
  await h.at('#qc-f [data-qa="pl"]', T.pic, 7); await sleep(200); await h.tap('#qc-fk', 7); await wait(p, `document.querySelectorAll('#qc-fm .qmg.me').length===2&&!QCH.q.length&&document.querySelector('#qc-fm .pc img')`, 'ส่งภาพ'); await sleep(900); await p.evaluate(`qcE('fm').scrollTop=1e7`); await sleep(200); await F.snap(); F.mark('pic');
  fs.writeFileSync(PIC, await p.evaluate(`__CH.pics.at(-1)`));
  await F.until(T.rep + 1.0); await p.evaluate(x => __chOp(x), TX.rep); await sleep(400); await F.snap(); F.mark('rep');
  await F.until(T.all + 1.5); await p.evaluate(x => { const c = window.__CH; c.M.push([c.M.length + 1, 3, 'เจ้าหน้าที่ศูนย์ 1 · อช.เขาใหญ่', Date.now(), x, null, null, null, 0, '', '']); return qchSync(); }, TX.all); await wait(p, `document.querySelector('#qc-fm .qkb')`, 'ปุ่มรับทราบ'); await sleep(200); await F.snap(); F.mark('order');
  await h.at('#qc-fm .qkb', T.all + 2.35, 8); await sleep(600); await F.snap(); F.mark('ack');
  await F.until(T.off - .35); await p.evaluate(`__CH.off=1;qchSync()`); await sleep(400);
  await h.at(`#qc-f [data-qx="${TX.q}"]`, T.off + .35, 8); await sleep(700); await F.snap(); F.mark('off');
  await F.until(T.on); await p.evaluate(`__CH.off=0;qchSync()`); await wait(p, `!QCH.q.length`, 'ส่งเองเมื่อมีสัญญาณ'); await sleep(400); await F.snap(); F.mark('on');
  await F.until(T.end); await F.end(); await b.close();
}

const DESK = pic => `(async()=>{await lzJs('qc');const n=Date.now(),mk=(id,d,la,lo,o)=>({id,d,tn:'',st:1,bd:'เจ้าหน้าที่ศูนย์ 1',t0:n-9e5,tu:n,la,lo,rf:0,rc:0,ln:0,lx:'เข้าพื้นที่แล้ว',lf:0,k:0,g:'g',n0:0,ak:0,ts:0,lt:n-6e5,o}),OP='เจ้าหน้าที่ศูนย์ 1 · อช.เขาใหญ่',T1='ทีม1 · ชุดดับไฟ',
  L=[mk('c1',T1,14.4295,101.4375,0),mk('c2','ทีม2 · ชุดดับไฟ',14.4246,101.4478,1),mk('c3','ทีม3 · ชุดดับไฟ',14.4352,101.4462,2)],G={...mk('g','ไฟ ต.โพธิ์งาม (จำลอง)',null,null,0),k:1,g:''},M=[],S=window.__D={L,G,M,pic:${JSON.stringify(pic)}};L.push(G);
  UL.tok='x';UL.me={u:'op',d:'เจ้าหน้าที่ศูนย์ 1',qc:1,dk:1};window.confirm=()=>true;QCV.au=null;window.qchSnd=()=>{};
  const add=(f,d,x,c='',o={})=>{M.push([M.length+1,f,d,Date.now(),x,o.la??null,o.lo??null,o.la?6:null,o.p?1:0,c,'']);G.ln=M.length;G.lx=x||'ส่งภาพ';G.lf=f;G.lt=Date.now();return M.length};
  add(0,'ทีม2 · ชุดดับไฟ','เข้าพื้นที่แล้ว','c2',{la:14.4246,lo:101.4478});G.rc=1;
  qchApi=async(p,j)=>{if(p[0]==='w')throw Error('ไม่พบคำสั่ง');if(p[0]==='p')return{b:S.pic};const b=j||Object.fromEntries(new URLSearchParams(p.split('?')[1]||''));if(b.rd)G.rc=b.rd;for(const z of b.q||[]){const i=add(z.a?3:1,OP,z.x);G.rc=i;if(z.a)G.rf=i}const s=b.ci==='g'?+b.s:0;return{now:Date.now(),rm:1,du:[OP],L,ph:[],c:b.c,m:b.c==='g'?M.filter(m=>m[0]>s):[],s:b.c==='g'?M.length:s}};
  window.__in=async(x,p)=>{add(0,T1,x,'c1',{la:14.4295,lo:101.4375,p});await qchSync()};
  window.__ack=async i=>{L[i].ak=L[i].rf=G.rf;await qchSync()};
  qchPos();qchOpen();QCH.du=Date.now();await qchSync({du:1});qchRen();document.activeElement&&document.activeElement.blur()})()`;

async function centre() {
  const { b, p } = await open({ w: 1280, h: 720, dsf: 1.5, init: INIT, arg: DAY });
  p.on('pageerror', e => console.log('หน้าเว็บ:', e.message));
  await p.evaluate(() => { const l = document.getElementById('left'), t = document.getElementById('lcol'); if (t && l && l.getBoundingClientRect().right > 50) t.click(); if (t) t.style.visibility = 'hidden'; const s = document.createElement('style'); s.textContent = '#more,#toast{display:none!important}'; document.head.appendChild(s); });
  await p.evaluate(`map.jumpTo({center:[101.62,14.36],zoom:10.6});localStorage.removeItem('fm-qch');` + DESK(fs.readFileSync(PIC, 'utf8'))); await sleep(4500); await p.mouse.click(75, 32).catch(() => {}); await sleep(600); /* คลิก 1 ครั้ง = ปิดข้อความ "เสียงเตือนยังไม่ทำงาน" */
  if (process.argv.includes('--look')) { await p.screenshot({ path: path.join(ROOT, 'out/desk-look.png') }); console.log(await p.evaluate(`document.querySelector('#qc-c').outerHTML.slice(0,3500)`)); return b.close(); }
  const F = await film(p, 'R10c', { w: 1920, h: 1080, clip: false }), h = hand(F, p, false), settle = async () => { await p.evaluate(`map.triggerRepaint()`); await F.idle(1500); await F.snap(); };
  await F.snap();
  await F.until(T.send + .7); await p.evaluate(x => __in(x), TX.f); await sleep(400); await settle(); F.mark('in');
  await F.until(T.pic + 1.6); await p.evaluate(`__in('',1)`); await sleep(400); await settle(); F.mark('pic');
  /* เปิดเรื่องแล้วแผนที่เลื่อนไปหาทีมเอง (การเลื่อนถ่ายตามเวลาเสมือน) */
  await h.at('#qc-li .it', T.see - .1, 14); F.mark('see'); await F.vt(1100); await sleep(600); await settle();
  const type = async x => { for (let i = 2; i <= x.length + 1; i += 3) { await p.evaluate(v => { const e = qcE('ci'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, x.slice(0, i + 1)); await F.snap(); } }, sent = async n => { await wait(p, `!QCV.c.sn&&document.querySelectorAll('#qc-cm .qmg.me').length>=${n}`, 'ศูนย์ส่ง'); await sleep(300); await p.evaluate(`qcE('cm').scrollTop=1e7`); await F.snap(); };
  if (await p.evaluate(`qcE('ak').checked`)) await p.evaluate(`qcE('ak').click()`);
  await h.at('#qc-ci', T.rep - .35, 8); await type(TX.rep); await h.tap('#qc-c form .sd', 7); await sent(1); F.mark('rep');
  await h.tap('#qc-ak', 7); await F.snap(); await type(TX.all); await h.tap('#qc-c form .sd', 6); await sent(2); F.mark('all'); await h.hide();
  await F.until(T.all + 2.4); await p.evaluate(`__ack(0)`); await sleep(400); await F.snap(); F.mark('ack1');
  await F.hold(12); await p.evaluate(`__ack(1)`); await sleep(400); await F.snap(); await F.hold(14); await p.evaluate(`__ack(2)`); await sleep(400); await F.snap(); F.mark('ack3');
  await F.until(T.on + .7); await p.evaluate(x => __in(x), TX.q); await sleep(400); await p.evaluate(`qcE('cm').scrollTop=1e7`); await F.snap(); F.mark('q');
  await F.until(T.end); await F.end(); await b.close();
}
if (/desk\.mjs$/.test(process.argv[1])) { console.log(T); process.argv[2] === 'c' ? await centre() : await field(); }
