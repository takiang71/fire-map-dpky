// ขั้น 4: node export.js [โฟลเดอร์ S6_] — S6_<ปี>.json → data/burn/s2y.json (ยอดรายปีที่การ์ดพื้นที่เผาไหม้แสดง)
const fs=require('fs'),path=require('path'),D=process.argv[2]||'.',ROOT=path.resolve(__dirname,'../..');
const AR=JSON.parse(fs.readFileSync(path.join(ROOT,'data/burn/index.json'),'utf8')).ar,fy={};
for(const f of fs.readdirSync(D).filter(f=>/^S6_\d{4}\.json$/.test(f)).sort()){const s=JSON.parse(fs.readFileSync(path.join(D,f),'utf8')),a={};
 for(const [n,v] of [...Object.entries(s.ar),['เขตรักษาพันธุ์สัตว์ป่าดงใหญ่',[s.dyF,s.dyA]]]){const i=AR.indexOf(n);if(i<1)throw new Error('ไม่รู้จักพื้นที่ '+n);if(v[0]+v[1]>0)a[i]=v}
 const t=k=>Object.entries(a).reduce((p,[i,v])=>p+(/ดงใหญ่/.test(AR[i])?0:v[k]),0);
 if(Math.abs(t(0)-s.fire)>.01||Math.abs(t(1)-s.agri)>.01)throw new Error(s.Y+' ยอดรวมไม่เท่าผลรวมรายพื้นที่');
 fy[s.Y]={cov:s.cov,a}}
const upd=process.argv[3]||new Date(Date.now()+7*36e5).toISOString().slice(0,10);
fs.writeFileSync(path.join(ROOT,'data/burn/s2y.json'),JSON.stringify({v:1,upd,src:'คำนวณเองจาก Sentinel-2 (ไม่ใช่ค่าทางการ)',ar:AR,fy})+'\n');
for(const y in fy){const n=Object.entries(fy[y].a).filter(([i])=>!/ดงใหญ่/.test(AR[i]));console.log(y,'ไฟ',n.reduce((p,q)=>p+q[1][0],0),'นอกป่า',n.reduce((p,q)=>p+q[1][1],0))}
