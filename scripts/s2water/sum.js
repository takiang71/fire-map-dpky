// รวมทุกกริด → water.json + สรุป/ตรวจ
const fs=require('fs'),D='D:/cache/s2water/st/';let O=[],OO=[];for(const g of['47PQR','47PQS','47PRR','47PRS','48PTA','48PTB','48PUA']){const j=JSON.parse(fs.readFileSync(D+g+'-obj.json'));O.push(...j.O);OO.push(...j.OO)}
O.sort((a,b)=>b.n-a.n);const K=[];for(const o of O)if(!K.some(k=>Math.hypot((k.lo-o.lo)*107800,(k.la-o.la)*110600)<30))K.push(o);console.log('รวม',O.length,'ตัดซ้ำ',K.length);O=K;
const rai=n=>n/16;
/* สถานะต่อช่วง: ? = มองไม่เห็นพอ · 2 มีน้ำ (≥50% ของขอบสูงสุด) · 1 เหลือน้อย · 0 ไม่พบน้ำ */
const st=(o,k)=>{const n=o.n,kn=o.w[k]+o.l[k];if(o.w[k]/n>=.5)return 2;if(kn/n<.6&&o.w[k]/n<.5)return'?';return o.w[k]>=4&&o.w[k]/n>=.1?1:0};
for(const o of O){o.s=[0,1,2,3,4].map(k=>st(o,k));o.seen=o.s.slice(0,3).filter(x=>x===1||x===2).length;o.steep=o.rg!=null&&o.rg>Math.max(8,o.dg*.12)}
const IN=O.filter(o=>o.ina>=.5);const T=(n,L)=>{const c=k=>[2,1,0,'?'].map(v=>L.filter(o=>o.s[k]===v).length).join('/');console.log(n,L.length,'| มีน้ำ/เหลือน้อย/ไม่พบ/ไม่แน่ใจ ธ.ค.68',c(0),'มี.ค.69',c(1),'ธ.ค.69',c(2),'| เห็นช่วงเดียว',L.filter(o=>o.seen<2).length,'ลาดชัน',L.filter(o=>o.steep).length)};
T('ทั้งหมด (แนวเขต+2 กม.)',O);T('ในพื้นที่อนุรักษ์',IN);for(const[a,b]of[[.25,1.25],[1.25,6.25],[6.25,1e9]])T(` ในอนุรักษ์ ${a}–${b} ไร่`,IN.filter(o=>rai(o.n)>=a&&rai(o.n)<b));
for(const a of new Set(IN.map(o=>o.ar)))T('  '+a,IN.filter(o=>o.ar===a));
console.log('มี OSM กำกับ (ในอนุรักษ์)',IN.filter(o=>o.os).length,'/',IN.length,'เห็นช่วงเดียวและไม่มี OSM',IN.filter(o=>!o.os&&o.seen<2).length);
for(const[a,b]of[[.25,.6],[.6,1.25],[1.25,6.25],[6.25,1e9]]){const L=OO.filter(o=>rai(o.n)>=a&&rai(o.n)<b&&!/river|stream|canal|ditch|moat/.test(o.k));const h=k=>L.filter(o=>o.cw[k]>=Math.max(2,o.n*.15)).length,any=L.filter(o=>o.cw.some(c=>c>=Math.max(2,o.n*.15))).length;console.log(`OSM ${a}–${b} ไร่: ${L.length} แห่ง พบช่วงใดช่วงหนึ่ง ${any} (${Math.round(100*any/L.length)}%) ธ.ค.68 ${h(0)} มี.ค.69 ${h(1)} ธ.ค.69 ${h(2)} · ในอนุรักษ์ ${L.filter(o=>o.in).length}`)}
const R=JSON.parse(fs.readFileSync(__dirname+'/../../data/rsv/index.json')).r;for(const r of R){const o=O.find(o=>o.rs===r.id);if(!o)continue;console.log(r.n,'ไร่',o.w.map(x=>Math.round(rai(x))).join('→'),'สูงสุด',Math.round(rai(o.n)),'ส่วนไม่แน่ใจ%',o.u.map(x=>Math.round(100*x/o.n)).join('/'),'| ปริมาตร',r.vy,'→',r.v,'สถานะ',o.s.join(''))}
console.log('อ่างในระยะที่ไม่จับคู่',R.filter(r=>r.km<=1&&!O.some(o=>o.rs===r.id)).map(r=>r.n).join(', '));
fs.writeFileSync('D:/cache/s2water/water.json',JSON.stringify(O));
/* ปีแล้ง 3 ปี: "ไม่พบน้ำ" ต้องยืนยันด้วยช่องที่มืดที่สุดสว่างแบบพื้นดิน (dark.js) ไม่งั้น = ไม่แน่ใจ */
const DK={};for(const g of['47PQR','47PQS','47PRR','47PRS','48PTA']){const f=D+g+'-dark.json';if(fs.existsSync(f))Object.assign(DK,JSON.parse(fs.readFileSync(f)))}
const dry=d=>!!d&&d[0]>=1600&&d[1]>=1600&&d[0]>=.6*d[3]&&d[4]<-10;
for(const o of O){if(o.ina<.5)continue;const d=DK[o.lo+','+o.la]||{};for(const[p,k]of[['m67',3],['m68',4],['m69',1]])if(o.s[k]===0&&!dry(d[p]))o.s[k]='?'}
fs.writeFileSync('D:/cache/s2water/water.json',JSON.stringify(O));
