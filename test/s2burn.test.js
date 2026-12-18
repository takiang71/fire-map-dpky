// ยอดพื้นที่ไหม้ปีงบ 2561–2569 (data/burn/s2y.json ← scripts/s2burn/export.js) + bz2Sum ใน lz-hx
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {HTML,ROOT}=require('./helpers.cjs');
const J=JSON.parse(fs.readFileSync(path.join(ROOT,'data/burn/s2y.json'),'utf8'));
const src=/^function bz2Sum\(.*$/m.exec(HTML)[0],sum=new Function(src+';return bz2Sum')();
test('s2y.json: ครบ 9 ปีงบ · ลำดับพื้นที่ตรง burn/index.json · ไม่มีค่าติดลบ',()=>{
  assert.deepEqual(Object.keys(J.fy),['2561','2562','2563','2564','2565','2566','2567','2568','2569']);
  assert.deepEqual(J.ar,JSON.parse(fs.readFileSync(path.join(ROOT,'data/burn/index.json'),'utf8')).ar);
  for(const y in J.fy)for(const [i,v] of Object.entries(J.fy[y].a)){assert.ok(+i>0&&J.ar[i]);assert.ok(v.length===2&&v.every(x=>x>=0))}
});
test('bz2Sum: ตัดดงใหญ่ตามปุ่ม · ยอดตรงกับที่ผู้ใช้ดูแล้ว',()=>{
  assert.deepEqual(Object.keys(J.fy).map(y=>Math.round(sum(J,y,true)[0])),[16226,62123,115274,9559,16760,45365,41662,26541,13449]);
  assert.deepEqual(sum(J,2563,false).map(Math.round),[118870,13619]);
});
