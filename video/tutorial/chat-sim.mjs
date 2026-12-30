/* เซิร์ฟเวอร์แชทจำลองในหน้าที่อัด (แทน qchApi แบบเดียวกับ scripts/check_site.js) — ไม่ได้ล็อกอินจริง ไม่ส่งข้อความถึงศูนย์จริง
   __CH: du มีคนเฝ้า · off ไม่มีสัญญาณ · __chOp(ข้อความ) ศูนย์ตอบ · __chRd() ศูนย์อ่านแล้ว · __chRoom() เข้าห้องเหตุการณ์ + คำสั่ง */
export const CHAT = `(async()=>{await lzJs('qc');const OP='เจ้าหน้าที่ศูนย์ 1 · อช.เขาใหญ่',OU='อุทยานแห่งชาติเขาใหญ่',ME='เจ้าหน้าที่ 1 · ชุดดับไฟ',M=[],C={id:'c1',st:0,by:'',t0:Date.now(),rf:0,rc:0},S=window.__CH={du:1,off:0,g:0,ak:0,pics:[],M,C,B:null,T:null};
  UL.tok='x';UL.me={u:'demo',d:'เจ้าหน้าที่ 1',qc:1};localStorage.setItem('fm-ultk','"x"');window.confirm=()=>true;
  const add=(f,d,x,o={})=>M.push([M.length+1,f,d,Date.now(),x,o.la??null,o.lo??null,o.ac??null,o.p?1:0,f===0?'c1':'','']);
  qchApi=async(p,j)=>{if(p[0]==='w')throw Error('ไม่พบคำสั่ง');if(S.off)throw Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');if(p[0]==='p')return{b:S.pics[S.pics.length-1]};if(p==='b'){for(const m of j.q){if(m.act==='go')S.B={id:'b1',k:m.k,n:m.n,p:m.p||'',np:m.np,ph:m.ph||'',t0:m.t,t1:m.t1,tl:m.t,tu:m.t,j:null,st:0};else if(S.B){S.B={...S.B,tl:m.t,tu:m.t+1,t1:m.t1||S.B.t1,st:m.act==='back'?1:0}}}return{B:S.B}}const b=j||Object.fromEntries(new URLSearchParams(p.split('?')[1]||''));
    for(const z of b.q||[]){if(z.p)S.pics.push(z.p);add(0,ME,z.x,z)}if(b.ty)C.ty=b.ty;if(b.rd)C.rf=b.rd;if(b.ak)S.ak=b.ak;const ci=S.g?'c1.g':'c1',s=b.ci===ci?+b.s:0;C.o=OU;
    return{now:Date.now(),ty:1,bk:1,B:S.B&&!S.B.st?S.B:null,o:OU,du:S.du,dn:S.du?[OP]:[],dl:0,c:M.length?{...C,...(S.g?{ci,g:{id:'g',n:'ไฟ ต.โพธิ์งาม (จำลอง)',st:1,ak:S.ak,m:[['c1',ME,14.4295,101.4375,Date.now()],['c2','เจ้าหน้าที่ 2 · ทีม 2',14.4246,101.4478,Date.now()]]}}:{})}:null,m:M.filter(z=>z[0]>s),s:M.length}};
  window.__chOp=async x=>{if(!C.st){C.st=1;C.by=OP;add(2,OP,'take')}C.rc=M.length;add(1,OP,x);await qchSync()};
  window.__chRd=async()=>{C.rc=M.length;await qchSync()};
  window.__chRoom=async x=>{S.g=1;add(2,OP,'room:ไฟ ต.โพธิ์งาม (จำลอง)');add(3,OP,x);await qchSync()};
  /* ถ่ายภาพ = ใช้ภาพจากกล้องจำลองแทนหน้ากล้องของเครื่อง */
  const cam=async()=>{const v=document.createElement('video');v.muted=true;v.srcObject=await navigator.mediaDevices.getUserMedia({video:true});await v.play();await new Promise(r=>setTimeout(r,900));const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);const d=new DataTransfer(),e=document.getElementById('qc-fp');d.items.add(new File([await new Promise(r=>c.toBlob(r,'image/jpeg',.85))],'a.jpg',{type:'image/jpeg'}));e.files=d.files;e.dispatchEvent(new Event('change'))};
  document.getElementById('qc-fp').click=()=>{cam()};
  acPos();qchPos();qchRen()})()`;
