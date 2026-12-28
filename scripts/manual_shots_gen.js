// สร้างรายการภาพหน้าจอของคู่มือ (scripts/manual_shots.json) — ภาพรายสวิตช์ในแผงชั้นข้อมูล + ภาพหลักที่เปิดจุดความร้อนตัวอย่าง
// node scripts/manual_shots_gen.js  แล้ว  node scripts/manual_shots.mjs manual/img scripts/manual_shots.json
const fs = require('fs'), path = require('path');
const U = 'http://localhost:8000/';
// ตัวช่วยที่ใส่หน้าทุกงาน: W = รอ, set = เปิด/ปิดสวิตช์ชั้นข้อมูลตาม aria-checked, row = เลื่อนแผงชั้นข้อมูลให้เห็นแถว, demo = เปิดจุดตัวอย่าง
const PRE = `const W=ms=>new Promise(r=>setTimeout(r,ms));
const sw=k=>document.querySelector('.sw[data-k='+k+']');
const set=(k,v)=>{const b=sw(k);if(b&&(b.getAttribute('aria-checked')==='true')!==v)b.click()};
const row=k=>{const rb=document.querySelector('#right .rb'),r=sw(k).closest('.row');rb.scrollTop=r.offsetTop-70};
const demo=async()=>{const b=document.querySelector('#bDemo');if(b.getAttribute('aria-checked')!=='true')b.click();await W(2500)};
const lay=async()=>{lcSet(true);document.querySelector('#bLay').click();await W(700)};
const sel=(id,v)=>{const s=document.querySelector(id);const o=[...s.options].find(o=>o.value===v||o.value.startsWith(v));if(o){s.value=o.value;s.dispatchEvent(new Event('change'))}};
`;
const J = [];
const job = (name, js, o = {}) => J.push({ name, url: U, w: o.w || 1280, h: o.h || 760, wait: 11000, q: o.q || 66, js: PRE + js, after: o.after || 6000, ...(o.clip ? { clip: o.clip } : {}), ...(o.clipSel ? { clipSel: o.clipSel, pad: o.pad || 0 } : {}), ...(o.boxes ? { boxes: o.boxes } : {}), ...(o.dpr ? { dpr: o.dpr } : {}) });
const go = (c, z, x = '') => `map.jumpTo({center:[${c}],zoom:${z}${x}});`;

// ---------- ภาพหลัก (เปิดจุดความร้อนตัวอย่าง) ----------
job('overview', `await demo();`, { w: 1440, h: 860, q: 70, after: 3000, boxes: { lhd: '#left .lhd', btns: '#left .btns', pcard: '#pcard', ctl: '#ctl', attr: '#attr', hint: '#hint', lcol: '#lcol', scale: '.maplibregl-ctrl-scale', acb: '#ac-b' } });
/* เมนูบัญชีและระบบ (AC, 7 ธ.ค. 69) */
job('acct_menu', `await demo();await acOpen(true);await W(800);`, { w: 1280, h: 760, q: 80, after: 1500, clip: { x: 900, y: 0, width: 380, height: 370 } });
job('acct_menu_m', `fzTipOff();await demo();await acOpen(true);await W(800);`, { w: 390, h: 844, dpr: 2, q: 74, after: 1500, clip: { x: 0, y: 0, width: 390, height: 380 } });
job('card', `await demo();document.querySelector('#left').scrollTop=0;`, { w: 1440, h: 2200, q: 78, after: 2500, clipSel: '#pcard', pad: 8,
  boxes: { sats: '#pcard [data-sats]', xdy: '#pcard [data-xdy]', kp: '#p-kp', cmp: '#p-cmp', cfy: '#pcard .cfy', ch: '#p-ch', md: '#p-md', tb: '#p-tb', pbt: '#pcard .pbt', pcard: '#pcard' } });
job('mobile', `fzTipOff();await demo();`, { w: 390, h: 844, dpr: 2, q: 70, after: 2500 });
/* แผงรายละเอียดจุดบนมือถือ (1 ธ.ค. 69): จุดตัวอย่างเดียวกับภาพ detail · รอวง MTT + ควัน Lagrangian เสร็จ · m2 = เลื่อนแผ่นไปส่วนคาดการณ์ */
const DTM = `fzTipOff();await demo();const h=HS.find(x=>x.lat>14.3&&x.lat<14.5)||HS[0];map.jumpTo({center:[h.lon,h.lat],zoom:11});openDetail(h);
for(let i=0;i<160&&!(window.SKL&&FXD.features.some(f=>f.properties.k==='trace')&&!UC.wait&&MT.st==='ok');i++)await W(250);await W(1500);`;
job('detail_m', DTM, { w: 390, h: 844, dpr: 2, q: 70, after: 3000 });
job('detail_m2', DTM + `{const rb=document.querySelector('#dp .rb'),t=[...rb.querySelectorAll('h2,h3,.ch,b,div')].find(e=>/^คาดการณ์การลุกลาม/.test(e.textContent.trim()));if(t)rb.scrollTop=t.getBoundingClientRect().top-rb.getBoundingClientRect().top+rb.scrollTop-8}await W(800);`, { w: 390, h: 844, dpr: 2, q: 70, after: 2500 });

// ---------- F7 บันทึกเส้นทาง (18 พ.ย. 69) — แทน watchPosition ในหน้าแล้วป้อนจุดเดินโค้ง ~650 ม. (เวลา 30 วิ/จุด) · ล้างรอบค้างใน fm-tk ก่อน (โปรไฟล์ Chrome ใช้ร่วมทุกงาน)
//      ภาพแสดงสถานะปกติ "กันจอดับอยู่" (headless ขอ Wake Lock ไม่ได้) และเวลาที่บันทึก 0:42:17 (ค่าสาธิต) ----------
const TKW = `fzTipOff();closeModal();for(const m of await TKDB.all())await TKDB.del(m.k);localStorage.setItem('fm-tki','1');
const G={cb:null,t:Date.now()-50*60e3};navigator.geolocation.watchPosition=ok=>{G.cb=ok;return 7};navigator.geolocation.clearWatch=()=>{};
const feed=(lo,la,dt)=>{G.t+=dt;G.cb({coords:{longitude:lo,latitude:la,accuracy:6,altitude:null},timestamp:G.t})};
document.querySelector('#bLoc').click();await W(300);feed(101.3712,14.4302,0);await W(1500);tkStart();await W(300);
let lo=101.3712,la=14.4302;for(let i=1;i<=80;i++){lo+=Math.cos(i/14)*6.5e-5;la+=Math.sin(i/10)*5e-5+2.6e-5;feed(lo,la,30e3)}
for(let i=0;i<60&&TK.le==null;i++)await W(250);await W(6000);TK.ac=(42*60+17)*1e3;TK.rs=Date.now();TK.wk='on';tkBar();
const B=TK.P.reduce((s,p)=>[Math.min(s[0],p[0]),Math.min(s[1],p[1]),Math.max(s[2],p[0]),Math.max(s[3],p[1])],[180,90,-180,-90]);`;
job('track_bar', TKW + `map.jumpTo({center:[(B[0]+B[2])/2,(B[1]+B[3])/2],zoom:15,padding:{top:125,bottom:844-265,left:20,right:70}});`, { w: 390, h: 844, dpr: 2, q: 72, after: 7000, clip: { x: 0, y: 0, width: 390, height: 430 } });
job('track_sum', TKW + `TK.cf=1;tkStopAsk();for(let i=0;i<120&&(TK.on||document.getElementById('md-t').textContent!=='บันทึกเส้นทางแล้ว');i++)await W(250);`, { q: 80, after: 1500, clipSel: '#md .mc' });
// ---------- WK นำทางเดินเท้า (22 พ.ย. 69) — ตำแหน่งจำลอง เดินจากจุดจอดรถไปทางจุดเป้าหมาย ~700 ม. · เข็มทิศจำลอง (หันเกือบเหนือ) ป้อนทุก 0.4 วิ ----------
const WKW = `closeModal();for(const m of await TKDB.all())await TKDB.del(m.k);localStorage.setItem('fm-tki','1');localStorage.removeItem('fm-wk');
const G={cb:null,t:Date.now()-10*60e3};const feed=(lo,la)=>{G.t+=30e3;G.cb&&G.cb({coords:{longitude:lo,latitude:la,accuracy:6,altitude:null,heading:null,speed:null},timestamp:G.t})};
navigator.geolocation.watchPosition=ok=>{G.cb=ok;setTimeout(()=>feed(101.3712,14.4302),50);return 7};navigator.geolocation.clearWatch=()=>{};
openDetail({lat:14.4302+700/111195,lon:101.3712+0.003,t:Date.now()-2*36e5,sat:'NOAA-20',ns:'unk'});await W(1500);document.getElementById('d-wk').click();await W(2500);
let lo=101.3712,la=14.4302;for(let i=1;i<=10;i++){lo+=0.00011;la+=0.00016;feed(lo,la);await W(120)}
setInterval(()=>dispatchEvent(new DeviceOrientationEvent(WK.ori||'deviceorientationabsolute',{alpha:345,beta:10,gamma:0,absolute:true})),400);await W(1500);wkView();`;
job('walk_bar', WKW, { w: 390, h: 844, dpr: 2, q: 70, after: 5000 });
job('walk_info', WKW + `document.getElementById('wk-i').click();await W(4000);`, { q: 80, after: 1500, clipSel: '#md .mc' });
// ---------- FZ โหมดภาคสนาม (29 พ.ย. 69) — มือถือ 390×844 · จุดตัวอย่าง · ตำแหน่งจำลองใกล้กลุ่มจุด (ระยะ "ห่างคุณ") · ลบ fm-fz หลังเข้าโหมด (งานถัดไปไม่เข้าโหมดเอง) ----------
const FZW = `localStorage.removeItem('fm-fz');localStorage.setItem('fm-fzt','1');await demo();
const H=HS.filter(h=>ageH(h)<24).sort((a,b)=>a.t-b.t).pop();navigator.geolocation.watchPosition=ok=>{setTimeout(()=>ok({coords:{longitude:H.lon+0.02,latitude:H.lat-0.03,accuracy:8,altitude:null,heading:null,speed:null},timestamp:Date.now()}),50);return 7};navigator.geolocation.clearWatch=()=>{};
await fzSet(true,true);localStorage.removeItem('fm-fz');locOn();await W(1500);LOC.fly=false;map.jumpTo({center:[H.lon,H.lat-0.01],zoom:11});await W(1500);`;
job('field_entry', `localStorage.removeItem('fm-fz');localStorage.removeItem('fm-fzt');await demo();fzEnPos();fzTip();await W(500);`, { w: 390, h: 844, dpr: 2, q: 72, after: 2500, clip: { x: 0, y: 0, width: 390, height: 300 } });
job('field_main', FZW, { w: 390, h: 844, dpr: 2, q: 70, after: 4000 });
job('field_sat', FZW + `document.getElementById('fz-ob').click();await W(1200);`, { w: 390, h: 844, dpr: 2, q: 76, after: 1500, clip: { x: 0, y: 0, width: 390, height: 210 } }); /* ป้ายดาวเทียมแบบกาง (7 ธ.ค. 69) */
job('field_img', FZW + `map.jumpTo({center:[101.37,14.43],zoom:14.5});await W(500);document.querySelector('#imgsrc [data-i="esri"]').click();fzTh('r');localStorage.removeItem('fm-fz');for(let i=0;i<160&&(!WBV.length||WBP);i++)await W(250);document.querySelector('#fz-ir [data-i="p"]').click();`, { w: 390, h: 844, dpr: 2, q: 74, after: 6000, clip: { x: 0, y: 0, width: 390, height: 310 } }); /* ซ่อนแถบพิกัด + ภาพ Esri ย้อนหลัง (19 ธ.ค. 69) */
job('field_list', FZW + `document.querySelector('#fz-bar [data-zf="hs"]').click();await W(800);`, { w: 390, h: 844, dpr: 2, q: 70, after: 3000 });
job('field_card', FZW + `document.querySelector('#fz-bar [data-zf="hs"]').click();await W(600);document.querySelector('#fz-b .fzr').click();await W(1500);`, { w: 390, h: 844, dpr: 2, q: 70, after: 3000 });
job('field_tools', FZW + `document.querySelector('#fz-bar [data-zf="tl"]').click();await W(800);`, { w: 390, h: 844, dpr: 2, q: 70, after: 3000 });
job('field_draw', FZW + `fzDStart('pg');await W(300);const A=()=>fzDAct('a');A();map.panBy([0,-160],{duration:0});fzDUpd();A();map.panBy([150,40],{duration:0});fzDUpd();A();map.panBy([-40,140],{duration:0});fzDUpd();await W(600);`, { w: 390, h: 844, dpr: 2, q: 70, after: 3000 });
job('field_grid', FZW + `map.jumpTo({center:[H.lon,H.lat-0.01],zoom:13});await W(800);fzOpt('g');localStorage.removeItem('fm-fz');await W(800);`, { w: 390, h: 844, dpr: 2, q: 70, after: 3000 });
job('field_night', FZW + `map.jumpTo({center:[H.lon,H.lat-0.01],zoom:13});await W(800);fzOpt('g');fzOpt('nt');localStorage.removeItem('fm-fz');await W(800);document.querySelector('#fz-bar [data-zf="hs"]').click();await W(800);`, { w: 390, h: 844, dpr: 2, q: 70, after: 3000 });
job('field_prep', FZW + `fzShow('pr');await W(800);`, { w: 390, h: 844, dpr: 2, q: 70, after: 3000 });
job('field_wx', FZW + `document.querySelector('#fz-bar [data-zf="wx"]').click();await W(4000);`, { w: 390, h: 844, dpr: 2, q: 70, after: 3000 });
job('field_windy', FZW + `map.jumpTo({center:[101.6,14.35],zoom:8.6});await W(800);document.querySelector('#fz-bar [data-zf="wx"]').click();await W(600);document.querySelector('#fz-b [data-wl="wind"]').click();await W(9000);`, { w: 390, h: 844, dpr: 2, q: 70, after: 4000 });
job('field_compass', FZW + `document.querySelector('#fz-bar [data-zf="tl"]').click();await W(500);document.querySelector('#fz-b [data-cm]').click();await W(500);map.panBy([120,-200],{duration:0});for(let i=0;i<8;i++){dispatchEvent(new DeviceOrientationEvent(FZCM.ev,{alpha:40,beta:5,gamma:0,absolute:true}));await W(120)}await W(600);`, { w: 390, h: 844, dpr: 2, q: 70, after: 2500 });
job('field_layers', FZW + `document.querySelector('#fz-bar [data-zf="ly"]').click();await W(800);`, { w: 390, h: 844, dpr: 2, q: 70, after: 3000 });
job('track_resume', TKW + `clearInterval(TK.ti);TK.on=false;TK.k=null;await W(800);await tkCheck();`, { q: 80, after: 1500, clipSel: '#md .mc' });

// ---------- โฟลเดอร์ชั้นข้อมูล (30 พ.ย. 69) — ชั้นตัวอย่างรอบเขาใหญ่ 6 ชั้น: โฟลเดอร์เปิด 3 ชั้น · โฟลเดอร์ย่อ 2 ชั้น · ชั้นเดี่ยว 1 · ลบชั้น/โฟลเดอร์เดิมในโปรไฟล์ก่อน ----------
const UFW = `await UL.rd;for(const l of UL.L)await ULDB.del(l.id).catch(()=>{});UL.L=[];UL.F={};
const P=(n,c)=>({type:'FeatureCollection',features:c.map((x,i)=>({type:'Feature',properties:{name:n+' '+(i+1)},geometry:{type:'Point',coordinates:x}}))});
const Ln=(n,c)=>({type:'FeatureCollection',features:[{type:'Feature',properties:{name:n},geometry:{type:'LineString',coordinates:c}}]});
const Pg=(n,c)=>({type:'FeatureCollection',features:[{type:'Feature',properties:{name:n},geometry:{type:'Polygon',coordinates:[[...c,c[0]]]}}]});
const T=ulNewL('เส้นทางลาดตระเวน 12 พ.ย.',Ln('ลาดตระเวน',[[101.33,14.47],[101.35,14.455],[101.372,14.452],[101.39,14.44],[101.41,14.43]]),{color:'#7c3aed'});
const B2=ulNewL('รอยไหม้ บ้านท่าด่าน',Pg('รอยไหม้ 2',[[101.43,14.36],[101.45,14.355],[101.455,14.37],[101.44,14.375]]),{color:'#b45309'});
const B1=ulNewL('รอยไหม้ คลองปลากั้ง',Pg('รอยไหม้ 1',[[101.30,14.38],[101.32,14.375],[101.325,14.39],[101.305,14.395]]),{color:'#dc2626'});
const D=ulNewL('จุดตั้งด่านตรวจ',P('ด่าน',[[101.36,14.49],[101.42,14.40],[101.31,14.42]]),{color:'#0b6bcb'});
const M=ulNewL('จุดเฝ้าระวังไฟ',P('เฝ้าระวัง',[[101.34,14.44],[101.38,14.47],[101.40,14.41],[101.44,14.45]]),{color:'#f59e0b'});
const F=ulNewL('แนวกันไฟ 2570',Ln('แนวกันไฟ',[[101.29,14.43],[101.33,14.41],[101.37,14.405],[101.41,14.39],[101.45,14.40]]),{color:'#16a34a'});
UL.F={fa:{n:'แผนงานฤดูไฟ 2570',o:1,s:'l'},fb:{n:'ผลสำรวจพื้นที่เผาไหม้',o:0,s:'l'}};
for(const l of [F,M,D])l.g='fa';for(const l of [B1,B2])l.g='fb';ufCommit('l');UL.tg=F.id;ulLayers();
ulOpen(true);ulList();await W(800);map.fitBounds([[101.29,14.355],[101.455,14.49]],{padding:{top:70,bottom:90,left:430,right:390},duration:0});`;
job('ul_export', UFW + `localStorage.removeItem('fm-ulfmt');await ulExport();await W(800);`, { q: 80, after: 1500, clipSel: '#md .mc' }); /* หน้าส่งออก: ชั้นจัดกลุ่มตามโฟลเดอร์ */
job('ul_export_m', UFW + `fzTipOff();localStorage.removeItem('fm-ulfmt');await ulExport();await W(800);`, { w: 390, h: 844, dpr: 2, q: 72, after: 1500 });
/* เมนู ⋯ ของหัวโฟลเดอร์ (ชื่อ/ซูม/ส่งออก/ยกเลิกโฟลเดอร์) */
job('ul_fmenu', UFW + `document.querySelector('#ul-ll .ulfd[data-g="fa"] [data-a="fmore"]').click();await W(800);`, { w: 1280, h: 760, q: 78, after: 1500, clipSel: '#ulm' });
job('ul_fmenu_m', UFW + `fzTipOff();await W(300);{const r=document.querySelector('#ulm').getBoundingClientRect();map.fitBounds([[101.29,14.355],[101.455,14.49]],{padding:{top:80,bottom:innerHeight-r.top+20,left:20,right:80},duration:0})}document.querySelector('#ul-ll .ulfd[data-g="fa"] [data-a="fmore"]').click();await W(800);document.querySelector('#ul-ll .ulfd[data-g="fa"]').scrollIntoView({block:'start'});await W(400);`, { w: 390, h: 844, dpr: 2, q: 72, after: 1500 });
/* AK ตาราง Attribute ของชั้น (11 ธ.ค. 69): ชั้นตัวอย่าง 5 วัตถุ ฟิลด์ สถานะ/จนท/วันที่ตรวจ · ภาพเดสก์ท็อปเลือก 1 แถว + กำลังแก้ช่อง */
const AKW = `fzTipOff();await UL.rd;for(const l of UL.L)await ULDB.del(l.id).catch(()=>{});UL.L=[];UL.F={};
const F=(id,n,g,p)=>({type:'Feature',properties:Object.assign({_id:id,name:n},p),geometry:g}),Pt=c=>({type:'Point',coordinates:c});
const l=ulNewL('แนวกันไฟ ปี 2570',{type:'FeatureCollection',_ft:[['สถานะ','t'],['จนท','n'],['วันที่ตรวจ','d']],features:[
 F('a1','จุดเฝ้าระวัง หน่วยฯ ขญ.1',Pt([101.37,14.42]),{สถานะ:'ปกติ',จนท:5,วันที่ตรวจ:'2026-12-05'}),
 F('a2','แนวกันไฟ สาย A',{type:'LineString',coordinates:[[101.35,14.40],[101.40,14.43],[101.44,14.41]]},{description:'ทำแนวกันไฟกว้าง 8 ม.',สถานะ:'เสร็จแล้ว',จนท:12,วันที่ตรวจ:'2026-12-01'}),
 F('a3','แนวกันไฟ สาย B',{type:'LineString',coordinates:[[101.30,14.45],[101.34,14.47]]},{สถานะ:'กำลังดำเนินการ',จนท:8}),
 F('a4','แปลงชิงเผา 1',{type:'Polygon',coordinates:[[[101.30,14.35],[101.31,14.35],[101.31,14.36],[101.30,14.36],[101.30,14.35]]]},{สถานะ:'วางแผน'}),
 F('a5','จุดตักน้ำ ห้วยลำตะคอง',Pt([101.42,14.38]),{สถานะ:'ปกติ',วันที่ตรวจ:'2026-11-28'})]},{color:'#d93a1f'});
ulRender('l'+l.id);ulOpen(true);ulList();await akOpen('l'+l.id);await W(800);`;
job('ul_attr', AKW + `AK.sel.add('a2');akBar();akBody();document.querySelector('#ak-t tr[data-f=a3] td[data-n="สถานะ"]').click();await W(400);`, { q: 80, after: 1500, clipSel: '#md .mc' });
job('ul_attr_m', AKW, { w: 390, h: 844, dpr: 2, q: 72, after: 1500 });
/* Join (11 ธ.ค. 69): ไฟล์ Excel ตัวอย่างสร้างในหน้าด้วย SheetJS (มีแถวชื่อรายงานด้านบน) → ฟอร์มเชื่อมตาราง + ผลตรวจก่อนเชื่อม */
job('ul_join', AKW + `await loadXLSX();const ws=XLSX.utils.aoa_to_sheet([['ผลการปฏิบัติงานทำแนวกันไฟ ปีงบ 2570'],[],['ชื่อ','จนท','งบประมาณ (บาท)','ผู้รับผิดชอบ'],['จุดเฝ้าระวัง หน่วยฯ ขญ.1',6,12000,'หน่วยฯ ขญ.1'],['แนวกันไฟ สาย A',15,85000,'หน่วยฯ ขญ.3'],['แนวกันไฟ สาย B',9,40000,'หน่วยฯ ขญ.3'],['แนวกันไฟ สาย C',7,30000,'หน่วยฯ ขญ.5']]),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'ผลงาน');
const dt=new DataTransfer();dt.items.add(new File([XLSX.write(wb,{type:'array',bookType:'xlsx'})],'ผลงานแนวกันไฟ.xlsx'));document.querySelector('#ak [data-k=jn]').click();await W(200);const fi=document.getElementById('ak-jf');fi.files=dt.files;fi.dispatchEvent(new Event('change',{bubbles:true}));for(let i=0;i<60&&!document.getElementById('ak-jp');i++)await W(200);await W(300);`, { q: 80, after: 1500, clipSel: '#md .mc' });
/* คำนวณฟิลด์ + เลือกบนแผนที่ (11 ธ.ค. 69) */
job('ul_calc', AKW + `document.querySelector('#ak [data-k=fc]').click();await W(200);const s=document.getElementById('ak-ck');s.value='hn';s.dispatchEvent(new Event('change',{bubbles:true}));await W(300);`, { q: 80, after: 1200, clipSel: '#md .mc' });
job('ul_akmap', AKW + `AK.sel=new Set(['a2','a4','a5']);akBar();document.querySelector('#ak [data-k=mp]').click();await W(2500);`, { q: 78, after: 1500 });
/* สรุปสถิติ/จัดกลุ่ม (11 ธ.ค. 69) */
job('ul_stat', AKW + `document.querySelector('#ak [data-k=sm]').click();await W(200);const g=document.getElementById('ak-sg');g.value='สถานะ';g.dispatchEvent(new Event('change',{bubbles:true}));const c=document.querySelector('#ak-f [data-sf=a]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));await W(300);`, { q: 80, after: 1200, clipSel: '#md .mc' });
job('ul_stat_m', AKW + `document.querySelector('#ak [data-k=sm]').click();await W(200);const g=document.getElementById('ak-sg');g.value='สถานะ';g.dispatchEvent(new Event('change',{bubbles:true}));const c=document.querySelector('#ak-f [data-sf=a]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));await W(300);`, { w: 390, h: 844, dpr: 2, q: 72, after: 1200 });
/* รายการค่าให้เลือก (dropdown) 11 ธ.ค. 69 */
job('ul_list', AKW + `document.querySelector('#ak-t th[data-c="สถานะ"] [data-k=cm]').click();await W(150);document.querySelector('#ak-f details.akld').open=true;document.querySelector('#ak [data-k=lget]').click();await W(150);`, { q: 80, after: 1200, clipSel: '#md .mc' });
job('ul_listc', AKW + `document.querySelector('#ak-t th[data-c="สถานะ"] [data-k=cm]').click();await W(150);document.querySelector('#ak-f details.akld').open=true;document.querySelector('#ak [data-k=lget]').click();await W(150);document.querySelector('#ak [data-k=cmok]').click();await W(300);document.querySelector('#ak-t tr[data-f=a3] td[data-n="สถานะ"]').click();await W(300);`, { q: 80, after: 1200, clipSel: '#md .mc' });
/* ส่งออกที่เลือก/xlsx + ลงสีตามค่า + คำอธิบายสี (11 ธ.ค. 69) */
job('ul_exp', AKW + `window.__ckLG=1;AK.sel=new Set(['a2','a3']);akBar();akBody();document.querySelector('#ak [data-k=ex]').click();await W(200);const x=document.querySelector('#ak-f input[name=ak-xf][value=xlsx]');x.checked=true;x.dispatchEvent(new Event('change',{bubbles:true}));await W(200);`, { q: 80, after: 1200, clipSel: '#md .mc' });
job('ul_style', AKW + `document.querySelector('#ak [data-k=sy]').click();await W(200);const g=document.getElementById('ak-yf');g.value='สถานะ';g.dispatchEvent(new Event('change',{bubbles:true}));await W(400);`, { q: 80, after: 1200, clipSel: '#md .mc' });
job('ul_where', AKW + `document.querySelector('#ak [data-k=ws]').click();await W(200);const ev=x=>x.dispatchEvent(new Event('change',{bubbles:true}));let s=document.querySelector('#ak [data-wf="0"]');s.value='สถานะ';ev(s);await W(100);let v=document.querySelector('#ak [data-wv="0"]');v.value='ปกติ';ev(v);document.querySelector('#ak [data-k=wadd]').click();await W(100);s=document.querySelector('#ak [data-wf="1"]');s.value='#pa';ev(s);await W(100);v=document.querySelector('#ak [data-wv="1"]');v.value='อุทยานแห่งชาติเขาใหญ่';ev(v);await W(1500);`, { q: 80, after: 1200, clipSel: '#md .mc' });
job('ul_formula', AKW + `document.querySelector('#ak [data-k=fc]').click();await W(200);const s=document.getElementById('ak-ck');s.value='fx';s.dispatchEvent(new Event('change',{bubbles:true}));await W(200);document.getElementById('ak-cn').value='ทีมงาน';document.getElementById('ak-cq').value='round([จนท] / 2, 1) & " คน"';`, { q: 80, after: 1200, clipSel: '#md .mc' });
job('ul_whereo', AKW + `const z=ulNewL('เขตเฝ้าระวังไฟ หน่วยฯ ขญ.1',{type:'FeatureCollection',features:[{type:'Feature',properties:{_id:'z1',name:'เขตเฝ้าระวัง A'},geometry:{type:'Polygon',coordinates:[[[101.355,14.405],[101.39,14.405],[101.39,14.435],[101.355,14.435],[101.355,14.405]]]}}]},{color:'#7c3aed'});ulRender('l'+z.id);
document.querySelector('#ak [data-k=ws]').click();await W(200);const ev=x=>x.dispatchEvent(new Event('change',{bubbles:true}));let s=document.querySelector('#ak [data-wf="0"]');s.value='#d:l'+z.id;ev(s);await W(100);let o=document.querySelector('#ak [data-wo="0"]');o.value='le';ev(o);await W(100);let v=document.querySelector('#ak [data-wv="0"]');v.value='3000';ev(v);await W(100);
document.querySelector('#ak [data-k=wadd]').click();await W(100);s=document.querySelector('#ak [data-wf="1"]');s.value='สถานะ';ev(s);await W(100);o=document.querySelector('#ak [data-wo="1"]');o.value='ne';ev(o);v=document.querySelector('#ak [data-wv="1"]');v.value='เสร็จแล้ว';ev(v);await W(800);`, { q: 80, after: 1200, clipSel: '#md .mc' });
job('ul_hist', AKW + `ulSave(l,1);await W(300);UL.me={u:'ดย.หน่วยฯ ขญ.1'};
akDo(fc=>akSet(fc,new Set(['a3']),'สถานะ','เสร็จแล้ว'));await W(1000);akDo(fc=>akSet(fc,new Set(['a3']),'จนท','10'));await W(1000);akDo(fc=>akSet(fc,new Set(['a4']),'วันที่ตรวจ','2026-12-10'));await W(1000);
UL.me=null;akDo(fc=>{akDelRows(fc,new Set(['a5']));return''});await W(1200);document.querySelector('#ak [data-k=hx]').click();await W(400);`, { q: 80, after: 1200, clipSel: '#md .mc' });
job('ul_chart', AKW + `document.querySelector('#ak [data-k=sm]').click();await W(200);const g=document.getElementById('ak-sg');g.value='สถานะ';g.dispatchEvent(new Event('change',{bubbles:true}));await W(300);document.getElementById('ak-scc').scrollIntoView({block:'start'});`, { q: 80, after: 1200, clipSel: '#md .mc' });
job('ul_rec_m', AKW + `document.querySelector('#ak [data-k=nr]').click();await W(300);`, { w: 390, h: 844, dpr: 2, q: 72, after: 1200 });
job('ul_stylemap', AKW + `document.querySelector('#ak [data-k=sy]').click();await W(200);const g=document.getElementById('ak-yf');g.value='สถานะ';g.dispatchEvent(new Event('change',{bubbles:true}));await W(400);closeModal();ulOpen(true);ulList();ulZoom(UL.L[0].fc);await W(3000);`, { q: 78, after: 2000 });
job('ul_folder', UFW, { w: 1280, h: 760, q: 74, after: 5000 });
/* กำลังลาก: เพิ่มชั้นเดี่ยว "ลาดตระเวน 19 พ.ย." ไว้ท้ายรายการ แล้วส่ง pointerdown ที่ ⋮⋮ + pointermove ไปที่ 68% ของแถว "12 พ.ย." (ยังอยู่ช่วงกลาง = รวม · เห็นขอบบนของกรอบประ) (ไม่ปล่อย) = กรอบประ "รวมเป็นโฟลเดอร์" */
const UFD = pt => `const N=ulNewL('เส้นทางลาดตระเวน 19 พ.ย.',{type:'FeatureCollection',features:[{type:'Feature',properties:{name:'ลาดตระเวน 19'},geometry:{type:'LineString',coordinates:[[101.30,14.40],[101.33,14.385],[101.36,14.37],[101.40,14.365]]}}]},{color:'#db2777'});UL.L.push(UL.L.shift());UL.tg=F.id;ufCommit('l');ulLayers();await W(500);
const c=document.getElementById('ul-ll'),R=[...c.querySelectorAll('.ulr')],src=R.find(r=>r.textContent.includes('19 พ.ย.')),dst=R.find(r=>r.textContent.includes('12 พ.ย.'));src.scrollIntoView({block:'end'});await W(300);
const g=src.querySelector('.ulgr').getBoundingClientRect(),b=dst.getBoundingClientRect(),x=g.x+g.width/2,y0=g.y+g.height/2,y1=b.y+b.height*.68;
const PE=(t,el,y)=>el.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:7,pointerType:'${pt}',isPrimary:true,clientX:x,clientY:y,button:0}));
PE('pointerdown',src.querySelector('.ulgr'),y0);for(let i=1;i<=8;i++){PE('pointermove',c,y0+(y1-y0)*i/8);await W(40)}`;
job('ul_drag', UFW + UFD('mouse'), { w: 1280, h: 760, q: 76, after: 2500, clipSel: '#ulm', pad: 0 });
job('ul_drag_m', UFW + `fzTipOff();await W(300);{const r=document.querySelector('#ulm').getBoundingClientRect();map.fitBounds([[101.29,14.355],[101.455,14.49]],{padding:{top:80,bottom:innerHeight-r.top+20,left:20,right:80},duration:0})}` + UFD('touch'), { w: 390, h: 844, dpr: 2, q: 70, after: 2500 });
job('ul_folder_m', UFW + `fzTipOff();await W(300);const r=document.querySelector('#ulm').getBoundingClientRect();map.fitBounds([[101.29,14.355],[101.455,14.49]],{padding:{top:80,bottom:innerHeight-r.top+20,left:20,right:80},duration:0});`, { w: 390, h: 844, dpr: 2, q: 70, after: 5000 });

// ---------- แผนที่ฐาน (ตัดเฉพาะกลางแผนที่) ----------
for (const b of ['natural', 'flat', 'sat', 'detail', 'dark'])
  job('base_' + b, `lcSet(true);document.querySelector('[data-b=${b}]').click();await W(4000);${b === 'dark' ? go('101.40,14.50', 11.2) : go('101.415,14.665', 12.4)}`, { after: 7000, q: 66, clip: { x: 340, y: 190, width: 600, height: 380 } });

// ---------- รายสวิตช์ (เปิดแผงชั้นข้อมูลค้างไว้ให้เห็นกล่องตั้งค่า) ----------
job('sw_hot', `await lay();await demo();row('hot');const b=new maplibregl.LngLatBounds();HS.forEach(h=>b.extend([h.lon,h.lat]));map.fitBounds(b,{padding:{top:60,bottom:60,left:60,right:420},duration:0});`);
const HCV = go('102.02,14.40', 10.3);
job('sw_hcl', `await lay();set('hcl',true);await W(1500);sel('#hc-s','fyp');await W(1500);row('hcl');${HCV}`);
job('sw_hgp', `await lay();set('hgp',true);await W(1500);sel('#hc-s','fyp');await W(1500);row('hgp');${HCV}`);
job('sw_har', `await lay();set('har',true);set('hgp',true);await W(1500);sel('#hc-s','fyp');await W(1500);row('har');${HCV}`);
job('sw_burst', `await lay();set('hcl',true);await W(1500);sel('#hc-s','fyp');await W(2500);const C=HCC.C;let i=0;C.forEach((c,k)=>{if(c.n>C[i].n)i=k});hcBurst(i);await W(4000);row('hcl');`, { after: 5000 });
job('sw_hist', `await lay();set('hist',true);await W(2500);row('hist');${go('101.75,14.30', 9.1)}`);
job('sw_xt', `await lay();set('xt',true);await W(2500);row('xt');${go('101.75,14.30', 9.1)}`);
job('sw_burn_c', `await lay();set('burn',true);await W(3500);sel('#bn-s','c202603');await W(4000);row('burn');document.querySelector('#right .rb').scrollTop+=30;${go('102.20,14.30', 10.4)}`, { after: 8000 });
job('sw_burn_h', `await lay();set('burn',true);await W(3500);sel('#bn-s','fy2569');await W(4000);const h=document.querySelector('#bn-h');h&&h.click();await W(2500);row('burn');document.querySelector('#right .rb').scrollTop+=160;${go('102.62,14.40', 10.9)}`, { after: 8000 });
job('sw_rep', `await lay();set('rep',true);await W(4000);row('rep');${go('102.20,14.30', 10.4)}`, { after: 8000 });
job('sw_fwi', `await lay();S.orb=false;set('fwi',true);await W(5000);row('fwi');${go('101.95,14.15', 7.5)}`, { after: 6000 });
/* วันแล้งต่อเนื่อง CDD กรมอุตุฯ (4 ธ.ค. 69) — ทั้งประเทศเห็นภาพรวม + แผงตาราง/กราฟเทียบปีงบ */
job('sw_kdd', `await lay();S.orb=false;set('kdd',true);await W(5000);row('kdd');${go('101.6,14.6', 6.4)}`, { after: 6000 });
/* อ่างเก็บน้ำ (11 ธ.ค. 69): จุด 40 แห่ง + ป๊อปอัปเขื่อนลำแชะพร้อมกราฟย้อนหลัง */
job('sw_rsv', `await lay();S.orb=false;set('rsv',true);for(let i=0;i<40&&!(window.RWM&&RWM.length);i++)await W(250);row('rsv');${go('101.85,14.45', 8.7)}await W(1500);RWM.find(m=>/ลำตะคอง/.test(m.getElement().textContent)).getElement().click();for(let i=0;i<40&&!document.querySelector('.maplibregl-popup-content svg polyline');i++)await W(250);`, { after: 3000 });
/* ระดับน้ำในแม่น้ำ (12 ธ.ค. 69): จุดสถานี 22 แห่ง + ป๊อปอัปบ้านเขานางบวช (แม่น้ำนครนายก) พร้อมกราฟ % ความจุลำน้ำ 3 ปี */
job('sw_wqd', `await lay();S.orb=false;set('wqd',true);for(let i=0;i<40&&!(window.WQJ&&map.getLayer('wq-p'));i++)await W(250);row('wqd');${go('102.02,14.42', 10.6)}await W(2500);{const x=WQJ.r.find(x=>/ห้วยเพลียก|ทับลาน/.test(x.m||'')),c=map.project([x.lo,x.la]);map.fire('click',{point:c,lngLat:map.unproject(c),originalEvent:{}})}`, { after: 6000 });
job('sw_rve', `await lay();S.orb=false;set('rve',true);for(let i=0;i<40&&!(window.RLM&&RLM.length);i++)await W(250);row('rve');${go('102.25,14.38', 9.4)}await W(1500);RLM.find(m=>/หนองโสน/.test(m.getElement().textContent)).getElement().click();`, { after: 3000 });
job('sw_rvr', `await lay();S.orb=false;set('rvr',true);for(let i=0;i<40&&!(window.RLM&&RLM.length);i++)await W(250);row('rvr');${go('101.62,14.20', 9.6)}await W(1500);RLM.find(m=>/เขานางบวช/.test(m.getElement().textContent)).getElement().click();for(let i=0;i<40&&!document.querySelector('.maplibregl-popup-content svg polyline');i++)await W(250);`, { after: 3000 });
job('sw_ftype', `await lay();set('ftype',true);await W(4000);row('ftype');${go('101.80,14.25', 9.2)}`, { after: 8000 });
job('sw_fuel', `await lay();set('fuel',true);await W(4000);row('fuel');${go('101.45,14.35', 10.6)}`, { after: 9000 });
job('sw_ndmi', `await lay();set('ndmi',true);await W(4000);row('ndmi');const ba=document.querySelector('#nd-md [data-v="a"]');if(ba&&!ba.disabled){ba.click();await W(1500)}${go('101.45,14.35', 10.6)}`, { after: 9000 });
job('sw_axs', `await lay();set('axs',true);for(let i=0;i<40&&!document.querySelector('#ax-a .fub');i++)await W(250);row('axs');${go('101.50,14.33', 9.4)}`, { after: 9000 });
job('sw_lsm', `await lay();set('lsm',true);for(let i=0;i<120&&!/ช่วง 10–90%|เฉลี่ยในกลุ่มป่า|ไม่มีค่า|ไม่สำเร็จ/.test(document.getElementById('lm-a').textContent);i++)await W(250);for(let i=0;i<60&&!document.querySelector('#lm-tb .vrtb');i++)await W(250);row('lsm');${go('101.75,14.20', 8.4)}`, { after: 12000 });
job('sw_wx', `document.head.insertAdjacentHTML('beforeend','<style>#orb{display:none!important}</style>');await lay();set('wx',true);await W(3000);row('wx');${go('101.6,14.1', 7.4)}`, { after: 9000 });
/* ทิศทางควันจากจุดความร้อน (30 พ.ย. 69) — จุดตัวอย่าง + ลมพยากรณ์จริงขณะถ่าย · ซูมพอดีภาพความหนาแน่นควัน */
job('sw_sk', `document.head.insertAdjacentHTML('beforeend','<style>#orb{display:none!important}</style>');await demo();await lay();set('sk',true);for(let i=0;i<120&&!SKM.k;i++)await W(250);await W(1500);row('sk');{const c=map.getSource('sk-img').coordinates;map.fitBounds([c[3],c[1]],{padding:{top:40,bottom:90,left:70,right:380},duration:0,maxZoom:9})}`, { after: 7000 });
/* มือถือ: แผ่นชั้นข้อมูลด้านล่าง แผนที่พอดีภาพควันเหนือแผ่น */
job('sw_sk_m', `fzTipOff();document.head.insertAdjacentHTML('beforeend','<style>#orb{display:none!important}</style>');await demo();await lay();set('sk',true);for(let i=0;i<120&&!SKM.k;i++)await W(250);await W(1500);row('sk');await W(400);{const t=document.querySelector('#right').getBoundingClientRect().top,c=map.getSource('sk-img').coordinates;map.fitBounds([c[3],c[1]],{padding:{top:24,bottom:Math.max(40,innerHeight-t+16),left:16,right:80},duration:0,maxZoom:9})}`, { w: 390, h: 844, dpr: 2, q: 70, after: 7000 });
job('sw_vr',`await lay();S.orb=false;S.vrg='max';set('vr',true);await W(6000);row('vr');document.querySelector('#right .rb').scrollTop+=10;${go('101.9,14.3', 7.6)}await W(300);{const p=map.project([101.75,14.3]),[x,y,a]=vrCtr();map.panBy([p.x-(x-a.m.left),p.y-(y-a.m.top)],{duration:0})}`, { after: 9000 });
job('sw_him', `document.head.insertAdjacentHTML('beforeend','<style>#orb{display:none!important}</style>');await lay();S.hmb='ct';set('him',true);await W(5000);row('him');${go('101.0,13.4', 5.2)}`, { after: 9000 });
job('sw_rad', `document.head.insertAdjacentHTML('beforeend','<style>#orb{display:none!important}</style>');await lay();set('rad',true);await W(3000);row('rad');${go('101.0,13.4', 5.4)}`, { after: 8000 });
job('sw_pm', `document.head.insertAdjacentHTML('beforeend','<style>#orb{display:none!important}</style>');await lay();set('pm',true);await W(4000);row('pm');${go('101.6,14.0', 5.9)}`, { after: 12000 }); /* สถานี Air4Thai + แบบจำลอง CAMS (รวมแถว 14 พ.ย. 69) */
job('sw_tmd', `document.head.insertAdjacentHTML('beforeend','<style>#orb{display:none!important}</style>');await lay();set('tmd',true);await W(5000);row('tmd');${go('101.55,14.25', 8.2)}`, { after: 8000 });
job('sw_cons', `await lay();row('cons');${go('101.95,14.25', 8.9)}`, { after: 4000 });
job('sw_resp', `await lay();set('resp',true);await W(1500);row('resp');${go('101.95,14.25', 9.0)}`, { after: 5000 });
job('sw_stn', `await lay();set('stn',true);set('resp',true);await W(1500);row('stn');${go('101.55,14.25', 10.8)}`, { after: 6000 });
job('sw_wch', `await lay();set('wch',true);await W(1500);row('wch');document.querySelector('#right .rb').scrollTop-=45;${go('101.16,14.32', 11.2)}`, { after: 6000 });
job('sw_adm', `await lay();set('prov',true);set('amp',true);set('tam',true);await W(3000);row('prov');${go('101.50,14.10', 10.0)}`, { after: 7000 });
job('sw_strm', `await lay();S.orb=false;S.rvs={tw:true,sea:true};set('strm',true);for(let i=0;i<60&&!map.getLayer('twr-f');i++)await W(250);row('strm');${go('101.75,14.10', 10.4)}`, { after: 7000 });
/* แม่น้ำ ลำน้ำ (ThaiWater) + ทางน้ำถึงทะเล (13 ธ.ค. 69) — ซูมออกเห็นปากน้ำทั้ง 3 แห่ง */
job('sw_twr', `await lay();S.orb=false;S.rvs={tw:true,sea:true};set('strm',true);for(let i=0;i<60&&!map.getLayer('twr-f');i++)await W(250);row('strm');${go('104.9,12.3', 6.2)}`, { after: 6000 });
/* ลุ่มน้ำ สทนช. (19 ธ.ค. 69) */
job('sw_lvn', `await lay();S.orb=false;set('lvn',true);for(let i=0;i<60&&!map.getLayer('lvn-f');i++)await W(250);await W(1500);LVF=2569;LVR();row('lvn');${go('102.35,14.25', 8.3)}`, { after: 5000 });

// ---------- ภูมิประเทศ / โปรไฟล์ความสูง / พิมพ์แผนที่ (2 ธ.ค. 69 — เดิมถ่ายมือ 9 พ.ย.) 1440×860 ----------
const PX = `const px=a=>a.map(p=>{const l=map.unproject(p);return[l.lng,l.lat]});const trWait=async()=>{for(let i=0;i<120&&!(TR.R&&!TR.job);i++)await W(250);await W(1500)};
document.head.insertAdjacentHTML('beforeend','<style>#orb{display:none!important}</style>');`;
job('terrain_slope', PX + go('101.405,14.425', 12.25) + `await W(2500);TR.t='s';TR.res=30;trUse(px([[502,78],[960,137],[1073,480],[878,740],[455,670]]));await trWait();`, { w: 1440, h: 860, q: 70, after: 3000 });
job('terrain_contours', PX + go('101.40,14.44', 13.6) + `await W(2500);TR.t='c';TR.iv=10;trUse(px([[520,120],[1040,120],[1040,720],[520,720]]));await trWait();`, { w: 1440, h: 860, q: 70, after: 3000 });
job('elev_profile', PX + go('101.415,14.445', 13.3) + `await W(2500);msSet(true);await W(400);for(const p of [[420,247],[684,520],[1037,430]]){const l=map.unproject(p);msAdd([l.lng,l.lat],{x:p[0],y:p[1]},12);await W(200)}msFinish(0);await W(5000);`, { w: 1440, h: 860, q: 70, after: 3000 });
/* เล่นย้อนการดับไฟป่า (11 ธ.ค. 69): แท็บการดับไฟป่า → ▶ ย้อนดูการดับไฟป่า · หยุดที่วันที่ดับไฟมากสุดของปีงบล่าสุด (เห็นเหตุวันนั้นขอบแดง + สะสมจาง) */
job('play_xt', `document.head.insertAdjacentHTML('beforeend','<style>#orb{display:none!important}</style>');hOpen(false,'xt');await W(1500);document.querySelector('#x-pb').click();await W(2500);{const F=xtfilt(),fy=Math.max(...F.map(r=>r.fy)),c=new Map();F.forEach(r=>{if(r.fy===fy)c.set(r.d,(c.get(r.d)||0)+1)});const d=[...c].sort((x,y)=>y[1]-x[1]||y[0]-x[0])[0][0],s=document.querySelector('#pb-s');s.value=PB.days.indexOf(d);s.dispatchEvent(new Event('input'))}await W(1500);`, { w: 1440, h: 860, q: 70, after: 4000 });
/* มือถือ: ปิดการ์ดสถิติแล้วแผงเล่นย้อนลงไปแทนที่แผ่นเมนู (hClose keep) */
job('play_xt_m', `fzTipOff();document.head.insertAdjacentHTML('beforeend','<style>#orb{display:none!important}</style>');hOpen(false,'xt');await W(1500);document.querySelector('#x-pb').click();await W(2500);{const F=xtfilt(),fy=Math.max(...F.map(r=>r.fy)),c=new Map();F.forEach(r=>{if(r.fy===fy)c.set(r.d,(c.get(r.d)||0)+1)});const d=[...c].sort((x,y)=>y[1]-x[1]||y[0]-x[0])[0][0],s=document.querySelector('#pb-s');s.value=PB.days.indexOf(d);s.dispatchEvent(new Event('input'))}await W(800);document.querySelector('#h-x').click();await W(2500);`, { w: 390, h: 844, dpr: 2, q: 70, after: 4000 });
job('print_composer', PX + go('101.40,14.43', 11.5) + `await W(2500);await pmOpen();await W(9000);document.getElementById('lg-pm')?.remove();`, { w: 1440, h: 860, q: 70, after: 4000 });
/* ติดตามทีม (SQD) ใช้ในสไลด์ present/ (24 ธ.ค. 69): ข้อมูลสมมุติในหน้า แทน sqdApi — ไม่ยิง Worker จริง ไม่มีบัญชีจริง */
const SQM = FZW + `const PC=(()=>{const c=document.createElement('canvas');c.width=640;c.height=430;const g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,430);q.addColorStop(0,'#c9b8a4');q.addColorStop(1,'#8b8378');g.fillStyle=q;g.fillRect(0,0,640,430);[['#6f7a66',210,60],['#2c3a27',340,30]].forEach(([f,y,a],k)=>{g.fillStyle=f;g.beginPath();g.moveTo(0,430);for(let x=0;x<=640;x+=8)g.lineTo(x,y+a*Math.sin(x/90+k*2));g.lineTo(640,430);g.fill()});g.fillStyle='#e8590c';g.beginPath();g.ellipse(330,298,34,11,0,0,7);g.fill();return c.toDataURL('image/jpeg',.85).split(',')[1]})();await lzJs('sqd');UL.tok='x';UL.me={u:'demo',d:'ศูนย์สั่งการ (สมมุติ)'};localStorage.setItem('fm-ultk','"x"');{const now=Date.now(),X=H.lon,Y=H.lat,M={id:'demo',n:'ตัวอย่าง ภารกิจดับไฟ',c:'DEMO24',t0:now-54e5,x:now+288e5,la:Y,lo:X,d:'ศูนย์สั่งการ',own:true},P=[],T=(h,x,y,dx,dy,n,e)=>{for(let i=0;i<=n;i++)P.push([h,now-e-(n-i)*12e4,Y+y+dy*i/n+Math.sin(i*1.3)*.0007,X+x+dx*i/n+Math.cos(i*1.7)*.0007,8,0,''])};
T('t1',-.034,-.022,.03,.018,18,3e4);T('t2',.03,-.03,-.012,.022,14,6e4);T('t3',-.03,.014,.012,-.004,8,66e4);P.push(['t1',now-9e5,Y-.006,X-.008,8,1,'ถึงจุดไฟ'],['t2',now-2e6,Y-.03,X+.03,8,1,'ถึงจุดจอดรถ']);P.sort((a,b)=>a[1]-b[1]);
sqdApi=async(p,q)=>!p?{list:[]}:{now:Date.now(),m:M,me:'me',mem:[{h:'me',d:'ศูนย์สั่งการ',tn:'ศูนย์สั่งการ',sh:0,t:now},{h:'t1',d:'สมาชิก 1',tn:'ทีม 1',sh:1,t:Date.now()-2e4},{h:'t2',d:'สมาชิก 2',tn:'ทีม 2',sh:1,t:Date.now()-4e4},{h:'t3',d:'สมาชิก 3',tn:'ทีม 3',sh:1,t:now-66e4}],p:/s=(?!0)/.test(p)||(q&&q.json&&q.json.s)?[]:P,s:P.length,i:[[1,'t1',now-8e5,Y-.004,X-.012,8,'แนวไฟด้านเหนือ',1],[2,'me',now-5e5,Y-.02,X+.008,null,'จุดนัดพบ',0]]};{const o=sqdApi;sqdApi=async(p,q)=>/pic/.test(p)?{b:PC}:o(p,q)}sqdOpen();await sqdEnter(M);await W(1500);}`;
/* แชทหน้างาน–ศูนย์ (25 ธ.ค. 69): เซิร์ฟเวอร์จำลอง ชื่อ/ข้อความสมมุติ */
const QCM = "await lzJs('qc');const now=Date.now(),X=101.45,Y=14.4,MM=[[1,0,'สมชาย ตัวอย่าง · พนักงานราชการ · สถานีควบคุมไฟป่าทับลาน',now-9e5,'ถึงจุดแล้ว',Y,X,8,0],[2,2,'สมหญิง ตัวอย่าง · ข้าราชการ · สบอ.1',now-84e4,'take',null,null,null,0],[3,1,'สมหญิง ตัวอย่าง · ข้าราชการ · สบอ.1',now-8e5,'รับทราบ ไฟลามไปทางไหน',null,null,null,0],[4,0,'สมชาย ตัวอย่าง · พนักงานราชการ · สถานีควบคุมไฟป่าทับลาน',now-6e5,'ลามขึ้นสันเขาทิศเหนือ ลมอ่อน',Y,X,8,0],[5,0,'สมชาย ตัวอย่าง · พนักงานราชการ · สถานีควบคุมไฟป่าทับลาน',now-3e5,'',Y+.008,X+.012,8,1],[6,1,'สมหญิง ตัวอย่าง · ข้าราชการ · สบอ.1',now-2e5,'จุดนัดพบ',Y+.012,X-.012,null,0],[7,0,'สมชาย ตัวอย่าง · พนักงานราชการ · สถานีควบคุมไฟป่าทับลาน',now-12e4,'ขอกำลังเพิ่ม',Y,X,8,0]],PC=(()=>{const c=document.createElement('canvas');c.width=640;c.height=430;const g=c.getContext('2d');const q=g.createLinearGradient(0,0,0,430);q.addColorStop(0,'#c9b8a4');q.addColorStop(1,'#8b8378');g.fillStyle=q;g.fillRect(0,0,640,430);[['#6f7a66',210,60],['#47573f',270,45],['#2c3a27',340,30]].forEach(([f,y,a],k)=>{g.fillStyle=f;g.beginPath();g.moveTo(0,430);for(let x=0;x<=640;x+=8)g.lineTo(x,y+a*Math.sin(x/90+k*2));g.lineTo(640,430);g.fill()});for(let i=0;i<46;i++){g.fillStyle='rgba(225,222,215,'+(.05+.004*i)+')';g.beginPath();g.arc(330+i*4.5+14*Math.sin(i),290-i*5,16+i*1.7,0,7);g.fill()}g.fillStyle='#e8590c';g.beginPath();g.ellipse(330,298,34,11,0,0,7);g.fill();return c.toDataURL('image/jpeg',.85).split(',')[1]})(),CC={id:'a',st:1,by:'สมหญิง ตัวอย่าง',t0:now-9e5,rf:9,rc:5};LOC.p=[X,Y,8];LOC.q={timestamp:now+6e5};LOC.w=LOC.w==null?-1:LOC.w;qchApi=async p=>p[0]==='p'?{b:PC}:({now,m:MM,s:7,...(p[0]==='c'?{ph:[],du:['สมหญิง ตัวอย่าง','สมปอง ตัวอย่าง'],c:'a',L:[{id:'b',d:'สมศักดิ์ ตัวอย่าง · พนักงานจ้างเหมา · อุทยานแห่งชาติปางสีดา',tn:'',st:0,bd:'',t0:now-5e5,tu:now-5e5,la:Y+.03,lo:X-.05,rf:0,rc:0,ln:8,lx:'ไม่พบไฟ',lf:0},{id:'a',d:'สมชาย ตัวอย่าง · พนักงานราชการ · สถานีควบคุมไฟป่าทับลาน',tn:'',st:1,bd:'สมหญิง ตัวอย่าง',t0:now-9e5,tu:now-12e4,la:Y,lo:X,rf:9,rc:7,ln:7,lx:'ขอกำลังเพิ่ม',lf:0}]}:{du:2,dn:['สมหญิง ตัวอย่าง','สมปอง ตัวอย่าง'],c:CC})});UL.tok='x';";
job('qc_field', 'fzTipOff();' + QCM + "UL.me={u:'demo',d:'ชุดตัวอย่าง 1',qc:1};await fzSet(true,true);map.jumpTo({center:[X,Y],zoom:13});acPos();await W(1500);qchOpen();await W(1500);", { w: 390, h: 844, dpr: 2, q: 72, after: 3000 });
job('qc_desk', QCM + "UL.me={u:'demo',d:'ศูนย์ตัวอย่าง',qc:1,dk:true};QCH.du=now;acPos();qchOpen();await W(900);qchPick('a');await W(1500);document.activeElement.blur();", { w: 1280, h: 760, q: 76, after: 3500 });
/* ห้องเหตุการณ์ */
const QRM = "await lzJs('qc');const PC=(()=>{const c=document.createElement('canvas');c.width=640;c.height=430;const g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,430);q.addColorStop(0,'#c9b8a4');q.addColorStop(1,'#8b8378');g.fillStyle=q;g.fillRect(0,0,640,430);[['#6f7a66',210,60],['#2c3a27',340,30]].forEach(([f,y,a],k)=>{g.fillStyle=f;g.beginPath();g.moveTo(0,430);for(let x=0;x<=640;x+=8)g.lineTo(x,y+a*Math.sin(x/90+k*2));g.lineTo(640,430);g.fill()});g.fillStyle='#e8590c';g.beginPath();g.ellipse(330,298,34,11,0,0,7);g.fill();return c.toDataURL('image/jpeg',.85).split(',')[1]})();const now=Date.now(),X=101.45,Y=14.4,N=['สมชาย ตัวอย่าง · พนักงานราชการ · สถานีควบคุมไฟป่าทับลาน','วิชัย ตัวอย่าง · พนักงานจ้างเหมา · อุทยานแห่งชาติเขาใหญ่','ประสิทธิ์ ตัวอย่าง · พนักงานราชการ · อุทยานแห่งชาติเขาใหญ่'],DN='สมหญิง ตัวอย่าง · ข้าราชการ · สบอ.1',LL=[[Y,X],[Y+.012,X+.02],[Y-.012,X+.012]],MM=[[1,2,'ศูนย์',now-9e5,'room:ไฟเขาแหลม (ตัวอย่าง)',null,null,null,0,'',''],[2,0,N[1],now-7e5,'แนวไฟด้านเหนือ',Y+.012,X+.02,8,1,'b',''],[3,3,DN,now-5e5,'ทุกคนถอยไปจุดรวมพลที่ลานจอดรถ',null,null,null,0,'','']];qchApi=async(p,j)=>{if(p[0]==='p')return{b:PC};const A={now:Date.now(),s:3};if(p[0]==='c'){const id=((j&&j.c)||(/c=(\\w*)/.exec(p.slice(1))||[])[1]);const L=N.map((d,i)=>({id:'abc'[i],d,tn:'',st:1,bd:DN,t0:now-9e5,tu:now-5e5,la:LL[i][0],lo:LL[i][1],rf:i<2?3:0,rc:3,ln:1,lx:'',lf:0,k:0,g:'g',n0:0,ak:i?0:3,ts:i<2?now-6e4:0,lt:now,o:i}));L.push({id:'g',d:'ไฟเขาแหลม (ตัวอย่าง)',tn:'',st:1,bd:DN,t0:now-9e5,tu:now-5e5,la:null,lo:null,rf:3,rc:3,ln:3,lx:'ทุกคนถอยไปจุดรวมพลที่ลานจอดรถ',lf:1,k:1,g:''},{id:'d',d:'อนุชา ตัวอย่าง · พนักงานราชการ · อุทยานแห่งชาติเขาใหญ่',tn:'',st:0,bd:'',t0:now-6e4,tu:now-6e4,la:Y+.006,lo:X-.014,rf:0,rc:0,ln:4,lx:'พบไฟ',lf:0,k:0,g:''});return{...A,rm:1,du:[DN],ph:[],c:'g',L,m:MM.slice(1)}}return{...A,du:1,dn:[DN],m:MM,c:{id:'a',ci:'a.g',st:1,by:DN,t0:now-9e5,rf:3,rc:3,g:{id:'g',n:'ไฟเขาแหลม (ตัวอย่าง)',st:1,ak:0,m:N.map((d,i)=>['abc'[i],d,...LL[i],now])}}}};LOC.p=[X,Y,8];LOC.q={timestamp:now+6e5};LOC.w=LOC.w==null?-1:LOC.w;UL.tok='x';";
job('qc_room', QRM + "UL.me={u:'demo',d:'ศูนย์ตัวอย่าง',qc:1,dk:true};QCH.du=now;acPos();qchOpen();await W(900);qchPick('g');await W(1500);qchGo();await W(1200);document.activeElement.blur();", { w: 1280, h: 820, q: 76, after: 3500 });
job('qc_live', QRM + "MM.push([4,3,DN,now-4e5,'เส้นทางเข้า: ทางห้วยใหญ่ (2.9 กม.)',null,null,null,0,'','',{k:'in',n:'ทางห้วยใหญ่',p:[[X-.022,Y+.02],[X-.01,Y+.014],[X-.004,Y+.004]]}],[5,3,DN,now-3e5,'เขตห้ามเข้า: หน้าผา (620 ไร่)',null,null,null,0,'','',{k:'no',n:'หน้าผา',p:[[X+.006,Y+.007],[X+.026,Y+.004],[X+.02,Y-.004]]}],[6,3,DN,now-2e5,'แนวกันไฟ (2.7 กม.)',null,null,null,0,'','',{k:'fb',n:'',p:[[X-.012,Y-.006],[X+.002,Y-.009],[X+.01,Y-.016]]}]);const q0=qchApi;qchApi=async(p,j)=>{const r=await q0(p,j);if(p[0]==='c'){r.ic=1;r.s=6;for(const c of r.L){if(c.id==='a')c.lv=[1,now,1];if(c.id==='b')c.lv=[1,now-13*6e4,1];if(c.k)c.tm={id:'m',x:now+36e5}}}return r};UL.me={u:'demo',d:'ศูนย์ตัวอย่าง',qc:1,dk:true};acPos();qchOpen();await W(900);qchPick('g');await W(1500);map.jumpTo({center:[X+.002,Y],zoom:12.6});await W(1500);document.getElementById('toast').classList.remove('show','act');document.activeElement.blur();", { w: 1280, h: 820, q: 76, after: 3000 });
job('qc_roomf', 'fzTipOff();' + QRM + "UL.me={u:'demo',d:'สมชาย ตัวอย่าง',qc:1};await fzSet(true,true);map.jumpTo({center:[X+.008,Y-.03],zoom:12.3});acPos();await W(1500);qchOpen();await W(1500);", { w: 390, h: 844, dpr: 2, q: 72, after: 3000 });
job('sqd_panel', SQM + `document.getElementById('sqd-pb').click();document.getElementById('sqd-pm').scrollIntoView({block:'center'});map.jumpTo({center:[H.lon,H.lat-.004],zoom:12.6});await W(800);`, { w: 390, h: 844, dpr: 2, q: 72, after: 3000 });
job('sqd_map', SQM + `document.getElementById('sqd-mn').click();await W(500);map.jumpTo({center:[H.lon,H.lat-.004],zoom:12.1});await W(800);`, { w: 390, h: 844, dpr: 2, q: 72, after: 4000 });
/* ภาพก่อน/หลังไฟ ใช้ในสไลด์ present/ (22 ธ.ค. 69) */
job('ba_view', `lcSet(true);await baOpen('20240222-14488-102115');await W(3000);`, { q: 76, after: 4000 });
/* พิมพ์แผนที่ ปรับปรุง 11 ธ.ค. 69: 1:50,000 + กริดภูมิศาสตร์ + ตารางพิกัดจุด (จุดตัวอย่าง) + แผนภาพระวาง + QR */
job('print_extras', `await demo();const h=HS.find(x=>x.lat>14.3&&x.lat<14.5)||HS[0];map.jumpTo({center:[h.lon,h.lat],zoom:12});await W(1500);await pmOpen();await W(7000);document.getElementById('lg-pm')?.remove();PMAP.jumpTo({center:[h.lon+.025,h.lat-.02]});PMAP.setZoom(pmZoomFor(50000));const E=pmL().E,M=E.map;['tab','sheet','qr'].forEach(k=>E[k].hid=0);E.tab.h=34;E.tab.y=M.y+M.h-E.tab.h-16;E.tab.w=118;PP.geo='g';pmKeep();pmPanel();await W(6000);pmRedraw0();`, { w: 1440, h: 860, q: 72, after: 3000 });

// ภาพอื่น (แผงรายละเอียด สถิติ ตาราง ฯลฯ) อยู่ใน manual_shots_base.json
const B = JSON.parse(fs.readFileSync(path.join(__dirname, 'manual_shots_base.json'), 'utf8'));
/* ทุกงาน: ล้างสถานะค้างจากงานก่อนหน้า (เส้นทางที่บันทึกไม่จบใน IndexedDB fm-tk, นำทางเดินเท้า fm-wk, โหมดภาคสนาม fm-fz)
   — ไม่งั้นงานถัดไปมีหน้าต่าง "พบเส้นทางที่ยังบันทึกไม่จบ"/แถบ "นำทางเดินเท้าค้างอยู่" บัง (2 ธ.ค. 69) · ทุกงานสร้างสถานะของตัวเองอยู่แล้ว */
const RESET = "['fm-tk','fm-wk','fm-fz'].forEach(k=>localStorage.removeItem(k));await new Promise(r=>{const q=indexedDB.deleteDatabase('fm-tk');q.onsuccess=q.onerror=q.onblocked=r})";
const ALL = [...J, ...B].map(j => j.url ? { ...j, reset: RESET + (/^field_/.test(j.name) ? `;localStorage.setItem('fm-syx','["x-fzrp","x-lq"]')` : ''), /* ภาคสนามแบบซ่อนรายงาน = แถบ 6 ปุ่ม (28 ธ.ค. 69) */ resetUrl: U + 'manual/field.html' } : j);
fs.writeFileSync(path.join(__dirname, 'manual_shots.json'), JSON.stringify(ALL, null, 1));
console.log(J.length + B.length, 'งาน');
