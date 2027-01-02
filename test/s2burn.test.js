// ยอดพื้นที่ไหม้คำนวณเอง (scripts/s2burn/s2y.json ใช้ภายใน) + คำเตือนความถูกต้องของ B4 (.bzw)
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {HTML,ROOT}=require('./helpers.cjs');
const J=JSON.parse(fs.readFileSync(path.join(ROOT,'scripts/s2burn/s2y.json'),'utf8'));
test('s2y.json: ครบ 9 ปีงบ · ยอดไฟไม่รวมดงใหญ่ตรงกับที่ตรวจแล้ว',()=>{
  assert.deepEqual(Object.values(J.fy).map(f=>Math.round(Object.entries(f.a).reduce((s,[i,v])=>s+(/ดงใหญ่/.test(J.ar[i])?0:v[0]),0))),[16226,62123,115274,9559,16760,45365,41662,26541,13449]);
});
test('ยอดคำนวณเองไม่อยู่บนเว็บ · คำเตือน B4 อยู่ในการ์ด ชั้นพื้นที่เผาไหม้ และเผาซ้ำซาก ข้อความเดียวกัน',()=>{
  assert.ok(!/s2y\.json|bz-s2/.test(HTML));assert.ok(!fs.existsSync(path.join(ROOT,'data/burn/s2y.json')));
  const w=HTML.match(/<div class="bzw"[^]*?<\/div>/g);assert.equal(w.length,3);assert.equal(new Set(w).size,1);assert.match(w[0],/ยังไม่ได้ประเมินความถูกต้องในพื้นที่ป่า/);
  const at=s=>HTML.indexOf(s),b=[...HTML.matchAll(/<div class="bzw"/g)].map(m=>m.index);
  assert.ok(b[0]>at('id="bzcard"')&&b[0]<at('id="bz-kp"'));assert.ok(b[1]<at('id="bn-src"')&&b[2]>at('id="bn-src"')&&b[2]<at('id="rp-src"'));
});
test('คำเตือน B4 อยู่ในการ์ด LINE ใบแรกและข้อความ Telegram · การ์ดไม่เกินเพดาน LINE',async()=>{
  const W=await import(require('url').pathToFileURL(path.join(ROOT,'worker/line-webhook.mjs')).href),bs={...require('../scripts/lib/burnsum').burnSummary()};
  const m=W.burnCard(bs,{site:'https://example.test/'}),s=JSON.stringify(m);assert.ok(JSON.stringify(m.contents.contents[0]).includes(W.BURN_WARN));assert.equal(s.split(W.BURN_WARN).length,2);assert.ok(Buffer.byteLength(s)<5e4);
  assert.match(fs.readFileSync(path.join(ROOT,'scripts/telegram_notify.js'),'utf8'),/⚠ <i>\$\{BURN_WARN\}<\/i>/);
  assert.ok(fs.readFileSync(path.join(ROOT,'scripts/monthly_report.js'),'utf8').includes(W.BURN_WARN));
});
test('สัดส่วนพื้นที่ที่มีภาพ (ob): การ์ด LINE/Telegram/เว็บ ไม่บอกว่า "ไม่พบรอยเผา" เมื่อภาพไม่พอ · เกณฑ์ตรงกันทุกที่',async()=>{
  const W=await import(require('url').pathToFileURL(path.join(ROOT,'worker/line-webhook.mjs')).href),rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
  const tp='อุทยานแห่งชาติตาพระยา',tl='อุทยานแห่งชาติทับลาน',Z={p:'20261210_20261216',d0:'20261210',d1:'20261216',rai:0,hs:0,radius_m:1000,ar:{},st:{},areas:{},fy:2570,fy_rai:0,miss:1};
  const txt=(bs,i)=>JSON.stringify(W.burnCard(bs).contents.contents[i]),ix=(bs,n)=>W.burnCard(bs).contents.contents.findIndex(c=>JSON.stringify(c.header).includes(n));
  const a={...Z,ob:{[tp]:0,[tl]:90}};
  assert.deepEqual(W.burnOb(a),{l:[['อช.ตาพระยา',0],['อช.ทับลาน',90]],low:['อช.ตาพระยา'],t:'อช.ตาพระยา 0% · อช.ทับลาน 90%'});
  assert.match(txt(a,0),/บางพื้นที่ภาพไม่พอ/);assert.match(txt(a,ix(a,tp)),/ยังสรุปไม่ได้ว่าไม่มีไฟไหม้/);assert.doesNotMatch(txt(a,ix(a,tp)),/ไม่พบรอยเผาไหม้ในพื้นที่นี้รอบนี้/);
  assert.match(txt(a,ix(a,tl)),/ไม่พบรอยเผาไหม้ในพื้นที่นี้รอบนี้/);
  assert.equal(W.burnOb(Z),null);assert.match(txt(Z,0),/ต้นทางไม่มีภาพบางส่วน/); /* รอบเก่าที่ไม่มี ob = ข้อความเดิม */
  assert.equal(+HTML.match(/OBMIN=(\d+)/)[1],W.OB_MIN);assert.equal(+rd('scripts/monthly_report.js').match(/OB_MIN = (\d+)/)[1],W.OB_MIN);
  const bs=require('../scripts/lib/burnsum').burnSummary();assert.ok(bs.ob&&!Object.keys(bs.ob).some(n=>/ดงใหญ่/.test(n)),'ob ไม่รวมดงใหญ่');
});
test('ob: ทุกรอบของปีงบ 2569 มีสัดส่วนภาพครบทุกพื้นที่ ค่า 0–100 (บรรทัด "ปีงบก่อนช่วงเดียวกัน" ต้องใช้)',()=>{
  const I=JSON.parse(fs.readFileSync(path.join(ROOT,'data/burn/index.json'),'utf8')),L=I.periods.filter(p=>p.d1>='20251005'&&p.d1<'20261001');
  assert.equal(L.length,42);
  L.forEach(p=>{assert.ok(p.ob,p.p+' ไม่มี ob');for(let i=1;i<I.ar.length;i++)assert.ok(p.ob[i]>=0&&p.ob[i]<=100,p.p+' พื้นที่ '+i)});
});
