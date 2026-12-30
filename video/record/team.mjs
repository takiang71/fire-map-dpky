/* อัดฉาก 11 "ติดตามทีม" ให้เวลาในคลิปตรงกับเสียง N13 (คลิปเริ่มพร้อมฉาก เล่นความเร็ว 1)
   node record/team.mjs f = มือถือทีม 1 → R11f.mp4 · node record/team.mjs c = จอศูนย์ → R11c.mp4
   เซิร์ฟเวอร์จำลองในหน้าเว็บทั้งสองฝั่ง ทุกทีมเดินตามเส้นเดียวกันสองจอ (คิดจากวินาทีในคลิป) ไม่ได้ล็อกอินจริง ไม่ส่งข้อมูลออก */
import fs from 'fs'; import path from 'path';
import { open, film, sleep, ROOT } from './lib.mjs'; import { phone, INIT, DAY } from '../tutorial/fz-sim.mjs'; import { hand, wait } from './desk.mjs';
const VO = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/voice.json'), 'utf8')).N13, Q = VO.cue, A = .5;
const T = { join: A + Q.join + 1.9, share: A + Q.share + .2, walk: A + Q.see - .3, ck: A + Q.track + .8, lost: A + Q.lost - .2, end: A + Q.end + .3, z: A + VO.dur + 2 };
const FIRE = [101.4455, 14.4290], W = { b1: [[101.4375, 14.4295], [101.4400, 14.4300], [101.4418, 14.4288], [101.4447, 14.4289]], b2: [[101.4520, 14.4215], [101.4505, 14.4238], [101.4482, 14.4256], [101.4466, 14.4279]], b3: [[101.4395, 14.4372], [101.4412, 14.4352], [101.4428, 14.4341], [101.4436, 14.4332]] };
/* สถานะจำลอง ณ วินาที t ของคลิป: เดิน 0–1 ระหว่าง walk → lost · ทีม 3 หยุดส่งตั้งแต่ walk+1.2 (แสดงว่าขาดสัญญาณตอน lost) */
const SIM = me => `(()=>{const W=${JSON.stringify(W)},T=${JSON.stringify(T)},n0=Date.now(),at=(P,u)=>{u=Math.max(0,Math.min(.9999,u))*(P.length-1);const i=u|0,f=u-i;return[P[i][0]+(P[i+1][0]-P[i][0])*f+Math.sin(u*9)*.00012,P[i][1]+(P[i+1][1]-P[i][1])*f+Math.cos(u*11)*.00012]};
  const M={id:'m1',n:'ดับไฟ ต.โพธิ์งาม (จำลอง)',c:'K7M2QF',t0:n0-36e5,x:n0+8*36e5,la:${FIRE[1]},lo:${FIRE[0]},d:'ศูนย์สั่งการ',own:${me === 'op'}},S=window.__T={t:0,sh:${me === 'op' ? 1 : 0},ck:0};
  const pts=(h,u,age)=>Array.from({length:26},(_,i)=>{const k=u*i/25,p=at(W[h],k);return[h,Math.round(n0-age-(25-i)*7e4),p[1],p[0],8,0,'']});
  /* เวลาเช็กอิน = เวลาที่เดินถึงจุดนั้นบนเส้น (เส้นไม่ลากย้อน) */
  const tk=(h,u0,u,age)=>Math.round(n0-age-(25-25*Math.min(1,u0/Math.max(.05,Math.min(.9999,u))))*7e4);
  sqdApi=async(p,q)=>{if(!p)return{list:[]};if(p==='/join')return{m:M};if(/end$/.test(p)){S.end=1;return{}}const b=q&&q.json||{};if('sh'in b)S.sh=b.sh?1:0;const t=S.t,w=Math.max(0,Math.min(1,(t-T.walk)/(T.lost-T.walk))),e=t>=T.lost?11*6e4:0,P=[...pts('b1',.12+.86*w,5e3),...pts('b2',.42+.5*w,2e4),...pts('b3',.5+.45*Math.min(w,.35),e||4e4)];
   if(t>=T.ck||S.ck){const z=at(W.b1,.12+.86*(Math.max(T.ck,0)-T.walk)/(T.lost-T.walk));P.push(['b1',tk('b1',.12+.86*(T.ck-T.walk)/(T.lost-T.walk),.12+.86*w,5e3),z[1],z[0],8,1,'ถึงจุดไฟ'])}P.push(['b2',tk('b2',.42,.42+.5*w,2e4),at(W.b2,.42)[1],at(W.b2,.42)[0],8,1,'ถึงจุดจอดรถ']);
   SQV.T.clear();return{now:n0,m:M,me:${JSON.stringify(me)},mem:[${me === 'op' ? "{h:'op',d:'เจ้าหน้าที่ศูนย์ 1',tn:'ศูนย์สั่งการ',sh:0,t:n0}," : ''}{h:'b1',d:'เจ้าหน้าที่ 1',tn:'ทีม 1',sh:S.sh,t:n0},{h:'b2',d:'เจ้าหน้าที่ 2',tn:'ทีม 2',sh:1,t:n0-2e4},{h:'b3',d:'เจ้าหน้าที่ 3',tn:'ทีม 3',sh:1,t:n0-(e||4e4)}],p:(${me === 'b1' ? 'S.sh' : 't>=T.share+.4'}?P:P.filter(x=>x[0]!=='b1')),s:0}};
  ulApi=async()=>{throw Error('จำลอง')};/* โทเคนจำลองห้ามไปถึงเซิร์ฟเวอร์จริง: ได้ 401 แล้วแอปออกจากระบบ แผงหาย (30 ธ.ค. 69) */UL.tok='x';UL.me={u:'demo',d:'เจ้าหน้าที่ 1',qc:1};localStorage.setItem('fm-ultk','"x"');window.confirm=()=>true;SQD.u='demo';sqdFix=()=>{};
  window.__at=async t=>{S.t=t;if(window.__move&&${me === 'b1'}){const z=at(W.b1,.12+.86*Math.max(0,Math.min(1,(t-T.walk)/(T.lost-T.walk))));__move(z[0],z[1])}SQD.q=[];await sqdSync();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))};window.__M=M})()`;
const HIDE = `(()=>{const s=document.createElement('style');s.textContent='#more,#toast{display:none!important}';document.head.appendChild(s)})()`;
/* เดินทีละเฟรมจนถึงวินาที t */
const run = async (F, p, t, extra) => { while (F.n / 30 < t) { const s = F.n / 30; await p.evaluate(s => __at(s), s); if (extra) await extra(s); await F.snap(); } };

async function field() {
  const { b, p } = await phone({ shift: DAY, at: W.b1[0], setup: `map.jumpTo({center:[101.4425,14.4295],zoom:14.2});fzUpd();` });
  p.on('pageerror', e => console.log('หน้าเว็บ:', e.message));
  await p.evaluate(`(async()=>{await lzJs('sqd');${SIM('b1')};sqdOpen()})()`); await p.evaluate(HIDE); await sleep(1800);
  const F = await film(p, 'R11f', { w: 780, h: 1688, clip: false }), h = hand(F, p, true); await F.snap(); await F.until(.5);
  const type = async (q, t) => { for (let i = 1; i <= t.length; i++) { await p.evaluate((q, v) => { document.querySelector(q).value = v; }, q, t.slice(0, i)); await F.snap(); await F.hold(2); } };
  await type('#sqd-jc', 'K7M2QF'); await type('#sqd-jt', 'ทีม 1');
  await h.at('#sqd [data-f="jn"] button', T.join); await wait(p, `SQD.m&&SQV.mem.length>=3`, 'เข้าร่วม'); await F.vt(700); F.mark('join');
  await h.at('#sqd-sh', T.share); await sleep(300); await p.evaluate(s => __at(s), F.n / 30); await F.snap(); F.mark('share');
  await h.at('#sqd-mn', T.walk - .25, 7); await sleep(200); await p.evaluate(`sqdFit()`); await F.vt(800); F.mark('walk');
  await run(F, p, T.ck - .55); await h.tap('#sqd-mn', 7); await sleep(200); await F.snap(); await h.tap('#sqd [data-ck="ถึงจุดไฟ"]', 8); await p.evaluate(`__T.ck=1`); await p.evaluate(s => __at(s), F.n / 30); await F.snap(); F.mark('ck'); await F.hold(8);
  await h.tap('#sqd-mn', 7); await sleep(200); await run(F, p, T.lost + .5); F.mark('lost');
  await F.until(T.end + .5); await p.evaluate(`sqdClear('ภารกิจนี้จบแล้ว')`); await sleep(400); await F.snap(); F.mark('end'); await F.until(T.z); await F.end(); await b.close();
}
async function centre() {
  const { b, p } = await open({ w: 1280, h: 720, dsf: 1.5, init: INIT, arg: DAY });
  p.on('pageerror', e => console.log('หน้าเว็บ:', e.message));
  await p.evaluate(() => { const l = document.getElementById('left'), t = document.getElementById('lcol'); if (t && l && l.getBoundingClientRect().right > 50) t.click(); if (t) t.style.visibility = 'hidden'; });
  await p.evaluate(HIDE); await p.evaluate(`map.jumpTo({center:[101.4455,14.4290],zoom:14});(async()=>{await lzJs('sqd');${SIM('op')};SQD.tn='ศูนย์สั่งการ';sqdOpen();await sqdEnter(__M)})()`); await sleep(4500);
  await p.evaluate(`map.jumpTo({center:[101.4425,14.4292],zoom:14.75})`); await sleep(2500);
  const top = () => p.evaluate(`(()=>{const c=document.getElementById('sqd-c'),h=document.getElementById('sqd-m').previousElementSibling;c.scrollTop+=h.getBoundingClientRect().top-c.getBoundingClientRect().top-6})()`); await top();
  const F = await film(p, 'R11c', { w: 1920, h: 1080, clip: false }), h = hand(F, p, false); await F.snap();
  await run(F, p, T.lost); F.mark('lost');
  /* แผงเลื่อนให้เห็นรายชื่อทีม */
  await p.evaluate(s => __at(s), T.lost + .1); await F.snap(); await h.to('js:[...document.querySelectorAll("#sqd-m li")].find(e=>/ขาดสัญญาณ/.test(e.textContent))', 14);
  await F.until(T.end - 1.5); await p.evaluate(`document.querySelector('#sqd [data-q="end"]').scrollIntoView({block:'end'})`); await F.snap();
  await h.at('#sqd [data-q="end"]', T.end, 12); await sleep(700); await F.snap(); F.mark('end'); await h.hide(); await F.until(T.z); await F.end(); await b.close();
}
console.log(T); process.argv[2] === 'c' ? await centre() : await field();
