// ตัวกรองชั้นพื้นที่เผาไหม้ BNX (27 ธ.ค. 69 กดช่องสรุปในการ์ด BZ) — ดึงจาก index.html
const test=require('node:test'),assert=require('node:assert/strict');
const {HTML}=require('./helpers.cjs');
const src=HTML.match(/let BNX=null;const BNAC=[^]*?\n(?=\/\/ วาดไทล์บน main thread)/)[0];
const mk=()=>new Function('BNV','BCC','BNC','bnDay',"let BNK='fy2570';"+src+';return{bnFx,bnXk,bnXp,bnXc,bnXn,set:(x,k)=>{BNX=x;BNK=k||BNK}}')('#v',['c1','c2'],['n1','n2','n3'],Number);
test('ตัวกรองใช้ได้เฉพาะช่วงที่ตั้งไว้ · เปลี่ยนช่วงแล้วเลิกกรอง',()=>{const F=mk();assert.equal(F.bnFx(),'');F.set({k:'fy2570',f:'a1',n:''});assert.equal(F.bnFx(),'a1');F.set({k:'fy2570',f:'a1',n:''},'fy2569');assert.equal(F.bnFx(),'')});
test('กรองพื้นที่/ป่าไม้ · ไม่กรอง = ทุกแถว',()=>{const F=mk(),R=[{a:1,v:1},{a:11,v:2},{a:0,v:1}],n=f=>R.filter(F.bnXk(f)).length;assert.deepEqual([n('a1'),n('a0'),n('c1'),n(''),n('d'),n('h')],[1,1,2,3,3,3])});
test('สีตามวันที่ของภาพ: ขอบ 0/30/90 วันจากรอบล่าสุด · จุดความร้อนใกล้ · ดัชนีสีไม่เกินจำนวนสี/ชื่อ',()=>{const F=mk(),D={ps:[9,10,69,70,100].map(d=>({d1:d})),C:false},c=F.bnXc(D,'d');
 assert.deepEqual([0,1,2,3,4].map(l=>c({l})),[3,2,2,1,0]);const h=F.bnXc(D,'h');assert.deepEqual([h({hs:true}),h({hs:false})],[0,1]);assert.equal(F.bnXc(D,'')({v:9}),2);assert.equal(F.bnXc({ps:D.ps,C:true},'c1')({v:1}),0);
 assert.equal(F.bnXp(false,'d').length,F.bnXn(false,{},'d').length);assert.equal(F.bnXp(false,'h').length,F.bnXn(false,{},'h').length)});
