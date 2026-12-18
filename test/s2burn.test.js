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
