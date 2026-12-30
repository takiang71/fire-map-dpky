// Cloudflare Worker (ฟรี) ระบบหลังบ้านชั้นข้อมูลของแผนที่ไฟป่า — คู่มือติดตั้ง docs/layers-backend.md
// ตั้งค่าใน Cloudflare: KV binding ชื่อ LAYERS · Secret ADMIN_PASS (รหัสผ่านผู้ดูแลหลัก ชื่อผู้ใช้ admin)
//   ไม่บังคับ: Secret TOKEN_KEY (กุญแจลงชื่อ token — ไม่ตั้ง = ใช้ ADMIN_PASS) · Variable ADMIN_USER (ไม่ตั้ง = admin)
// KV: "meta" = {users:{ชื่อ:{d,s,h,g[],a,x,v,c}}, groups:[{id,n}], layers:[{id,name,desc,color,on,dl,acl,n,kb,upd,by}]}
//     "d:<id>" = GeoJSON ของชั้น (เก็บเป็นข้อความตามที่อัปโหลด ไม่ parse — Worker ฟรีจำกัด CPU 10 ms)
// สิทธิ์ดูชั้น acl.m: all = ทุกคน (ไม่ต้องล็อกอิน) · login = ผู้ที่ล็อกอิน · some = เฉพาะกลุ่ม acl.g / ผู้ใช้ acl.u · ผู้ดูแลเห็นทุกชั้น
// แก้ไขได้เฉพาะผู้ดูแล (a = true หรือผู้ดูแลหลัก)
// F1 (16 พ.ย. 69) รายงานผลตรวจสอบจุดความร้อน/การดับไฟจากหน้างาน — docs/arch/ui-modules.md หัวข้อ "รายงานผลตรวจสอบ"
//     "rep:<ปีงบ>" = [ระเบียน] (ดัชนีต่อปีงบ อ่าน 1 ครั้งต่อรอบ site) · "r:<id>" = สำเนาระเบียนเดี่ยว (ตาข่ายนิรภัย: POST /reports/repair สร้างดัชนีใหม่จากสำเนา)
//     ระเบียน {id,fy,hk,hs:{la,lo,t,sat},res,rai,cs,rp,ta,te,un,pl,moo,note,pos,ar,st,tm,trk,by:{u,d},c,m} — เฟสแรกไม่เก็บภาพ (ผู้ใช้ตัดสิน 16 พ.ย. 69)
//     F7 (18 พ.ย. 69) เส้นทางเดินที่แนบ: ส่ง trk {c:[lon,lat,…] ≤500 จุด, t0,t1,km,up,dn,n} → พิกัดเก็บแยกคีย์ "t:<id>" (ไม่อยู่ในดัชนี rep:<fy> — ดัชนีใหญ่ = JSON.parse เกิน CPU 10 ms)
//       ระเบียนเก็บแค่สรุป trk {m,n,km,up,dn,t0,t1} · GET /reports/<id>/trk อ่านได้ทุกคน (เหมือนรายงาน) · trk:null = ลบ · ผิดรูป = ไม่ใช้ · body ≤ 8 KB + เส้นทาง 16 KB
//     FD (18 พ.ย. 69) บันทึกการดับไฟป่าจากเมนู "ไฟป่าที่ตรวจพบ" (ไม่ต้องผูกจุดความร้อน): kd='fd' · tn = เวลารับแจ้งเหตุ (ms) · ag = หน่วยงานที่ปฏิบัติ · crew = จำนวนผู้ปฏิบัติ (คน)
//       19 พ.ย. 69: csx = สาเหตุอื่นๆ (พิมพ์เอง) · rn = ชื่อผู้รายงาน · rt = เบอร์โทรผู้รายงาน (ไม่เปิดเผย: GET /reports ตัด rt ออก ยกเว้นผู้ดูแล/เจ้าของ)
//       ปีงบ = hs.t → tn → เวลาบันทึก · แก้ไขแล้วปีงบเปลี่ยน = ย้ายดัชนี rep:<ปีงบ> ให้
//     อ่าน = ทุกคน (สาธารณะ) · บันทึก = ผู้ใช้ที่ล็อกอิน · แก้/ลบ = เจ้าของภายใน 24 ชม. หรือผู้ดูแล
// E3 (17 พ.ย. 69): อัปโหลดชั้นไม่เกิน 8 MB (ตอบ 413) · POST /logout-all = ออกจากระบบทุกอุปกรณ์ (เปลี่ยน v ของบัญชีตัวเอง; ผู้ดูแลหลักใช้ meta.rv)
//     "log" = บันทึกการใช้งาน 200 รายการล่าสุด [{t,u,d,a,k,id,n,fy,x}] (ใคร/การกระทำ/ชั้นหรือรายงาน/เวลา — ไม่เก็บรหัสผ่าน/token/เนื้อหาข้อมูล) · GET /log เฉพาะผู้ดูแล
// SG (3 ธ.ค. 69) คำขอบัญชี: POST /signup ไม่ต้องล็อกอิน (ผู้ขอตั้งรหัสผ่านเอง เก็บเป็น PBKDF2 · 4 ธ.ค. ชื่อผู้ใช้ = "ชื่อ นามสกุล") → KV "sgn" = [{id,u,d,pos,o,ct,nt,s,h,i,c}] ≤ SG_MAX รายการ อายุ 30 วัน
//     จำกัด 3 คำขอ/ชม./IP (คีย์ "sq:<sha IP>" TTL 1 ชม.) · GET /signup, POST /signup/<id> (อนุมัติ = สร้างบัญชีด้วยรหัสที่ผู้ขอตั้ง), DELETE /signup/<id> (ปฏิเสธ) = ผู้ดูแล · สวิตช์ flags.sgn (ปิด = 403)
// LQ (22 ธ.ค. 69 ผู้ใช้สั่ง) รายงานดับไฟจากกลุ่ม LINE รอตรวจ — docs/arch/line-report.md · KV แยก binding LINEQ (ผูกกับ Worker fire-line ด้วย — บอตไม่เห็น KV LAYERS ที่มีบัญชีผู้ใช้)
//     "q:<message id>" = {id,t,x,d:[จุดที่บันทึกแล้ว]} อายุ 30 วัน · metadata {z:1} = บันทึกครบแล้ว · GET /lineq, DELETE /lineq/<id> = ผู้ดูแล หรือสมาชิกกลุ่มผู้ใช้ชื่อ LQ_GRP
//     ยืนยัน = POST/PUT /reports พร้อม lq {id,k,n} → กันบันทึกซ้ำ (409) แล้วทำเครื่องหมายจุด k
// DA (19 ธ.ค. 69 เงื่อนไข Google Play) ลบบัญชีตัวเอง: POST /account/delete {p} + Bearer หรือ {u,p} ไม่ต้องล็อกอิน (หน้า privacy/delete.html) — ต้องยืนยันรหัสผ่านทุกครั้ง · นับรหัสผิดร่วมกับ /login
//     ลบ: บัญชี (meta.users) · คำขอบัญชีที่ค้าง · ชื่อในสิทธิ์ดูชั้น · D1 seen · ชื่อในบันทึก log · รายงานผลตรวจสอบ/ดับไฟคงไว้เป็นข้อมูลราชการ แต่ตัดตัวตนผู้บันทึก (by/ed) ชื่อและเบอร์ผู้รายงาน (rn/rt)
// SQ (24 ธ.ค. 69 ผู้ใช้สั่ง) ติดตามตำแหน่งทีม แบบแชร์สด + เช็กอิน — ฐาน D1 (binding DB) ตาราง sqm/sqp/sqt · docs/arch/ui/41-sqd.md
//     ทุกคำสั่งต้องล็อกอิน · เห็นได้เฉพาะคนที่เข้าภารกิจด้วยรหัส 6 ตัว (ผู้ดูแลระบบก็ต้องมีรหัส) · อายุภารกิจ ≤ 24 ชม. · จบ/หมดอายุ = ลบตำแหน่งทั้งหมด · ถอนตัว = ลบของตัวเอง
//     ภาพ/จุดที่เลือกบนแผนที่ (25 ธ.ค. 69): POST /team/<id>/pic {k,t,x,la,lo,ac,p} · GET /team/<id>/pic/<n> — ตาราง sqi ลบพร้อมภารกิจ/เมื่อถอนตัว
//     GET /team (ภารกิจของฉัน) · POST /team {n,h,tn,la,lo} · POST /team/join {c,tn} · GET|POST /team/<id> {s,sh,p:[[t,la,lo,ac,k,x]]} · POST /team/<id>/end (ผู้สร้าง) · POST /team/<id>/leave
// QC (25 ธ.ค. 69 ผู้ใช้สั่ง) แชทหน้างาน–ศูนย์ — ฐาน D1 (binding DB) ตาราง qct เรื่อง · qcm ข้อความ · qcp ภาพ · qcd คนเฝ้า · docs/arch/ui/42-qch.md
//     ทุกคำสั่งต้องล็อกอิน · เห็นเฉพาะผู้แจ้งกับเจ้าหน้าที่ศูนย์ (meta.users[u].dk ที่ผู้ดูแลติ๊กให้ หรือผู้ดูแลหลัก — ผู้ดูแลทั่วไปที่ไม่ได้ติ๊ก = ไม่เห็น) · ลบเมื่อไม่มีความเคลื่อนไหว 90 วัน
//     GET|POST /desk/me {ci,s,rd,tn,del,q:[{k,t,x,la,lo,ac,p}]} (หน้างาน) · GET|POST /desk/c {c,ci,s,rd,q,act,du,h} (ศูนย์) · GET /desk/p/<ลำดับข้อความ> ภาพ · GET /desk/x ส่งออก (ศูนย์)
//     ห้องเหตุการณ์ (25 ธ.ค. 69): ห้อง = แถวใน qct ที่ u = '#<id>' · ตาราง qcg = เรื่องไหนอยู่ห้องไหน (n0 จุดเริ่ม ak รับทราบถึงข้อความที่ ts ติดต่อล่าสุด lt เวลาของตำแหน่ง) · f 3 = คำสั่งที่ขอให้กดรับทราบ
//       ศูนย์ POST /desk/c {act:'room',n,m:[เรื่อง]} {c:ห้อง,act:'add'|'out',m} {c:ห้อง,to:เรื่อง,q} · หน้างาน q[].g = ห้องที่รู้ตอนพิมพ์ (ไม่ตรง = ส่งถึงศูนย์เท่านั้น) · ak = รับทราบ
//     POST /desk/push {t รหัสเครื่องจาก Firebase, on, test} แจ้งเตือนเข้าแอป Android เมื่อปิดแอป (25 ธ.ค. 69) — Secret FCM_SA = ไฟล์ service account ทั้งไฟล์ (ไม่ตั้ง = ปิดฟังก์ชันนี้) · หัวข้อ PU ในไฟล์
//     GET /desk/w?k=&d=&f=&c= ถามค้าง (25 ธ.ค. 69): ตอบ {k} ทันทีที่มีอะไรเปลี่ยน หรือเมื่อครบ ~24 วิ — ไม่ส่งข้อความ หน้าเว็บเห็น k เปลี่ยนแล้วจึงถาม /desk/me /desk/c ตามปกติ
//     GET /desk/s/<เรื่อง> ข้อมูลหน้าสรุปเหตุการณ์ (ศูนย์) · POST /desk/c {act:'team'|'teamend'} ขอ/จบตำแหน่งสดของห้อง · {act:'undraw',n} ลบเส้น · q[].j = เส้นที่วาด · POST /team/join {g:ห้อง} (28 ธ.ค. 69)
//     ศูนย์ของหน่วยงาน (30 ธ.ค. 69): meta.users[u].dh = ประจำศูนย์ของหน่วยงาน o · qct.o/up/ua · POST /desk/c {c,act:'up'} ส่งต่อ สบอ.1 · ov = จำนวนเรื่องต่อหน่วยงาน (สบอ.1)
//     ภารกิจ (30 ธ.ค. 69): GET /desk/j[?p=1] กระดานของศูนย์ · POST /desk/j {act:'new'|'cancel'|'ppl'} ศูนย์ · {act:'ak'|'go'} ผู้ได้รับมอบหมาย · เรื่องปกปิด: GET /desk/v/<เรื่อง> · POST /desk/c {c,act:'sc',v} · สรุปรายเดือน: GET /desk/r?m=YYYY-MM
//     นัดเวลากลับ (30 ธ.ค. 69): POST /desk/b {nw,q:[{k,act:'go'|'ok'|'ext'|'back',b,t,t1,n,p,np,ph,la,lo,j}]} หน้างาน · GET /desk/b[/<id>] · POST {b,act:'ak'|'ext'|'back'|'up',t1,x} ศูนย์ · ตาราง qcb qcbl · เตือนตามเวลาใน qbSweep
//     KV ไม่มี transaction: สองคำขอพร้อมกันอาจทำให้บันทึกหายบางรายการ (บันทึกเป็นตัวช่วยตรวจสอบ ไม่ใช่หลักฐานครบถ้วน)
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS', 'access-control-allow-headers': 'authorization,content-type,x-meta', 'access-control-expose-headers': 'x-upd', 'access-control-max-age': '86400' };
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS } });
const E = (m, s = 400) => J({ error: m }, s);
const te = new TextEncoder(), td = new TextDecoder();
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ub64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const MAXD = 8 * 1024 * 1024; // E3: 8 MB ต่อชั้น (KV รับค่าได้ 25 MiB — เดิมยอม 20 MB) · นับเป็นไบต์ของ body
const USER_RE = /^[a-z0-9_.-]{3,32}$/;
const SG_MAX = 30, SG_TTL = 30 * 864e5, SG_IP = 3; // คำขอบัญชีรออนุมัติสูงสุด · อายุคำขอ · คำขอต่อชั่วโมงต่อ IP
const getSg = async (env, now = Date.now()) => ((await env.LAYERS.get('sgn', { type: 'json' })) || []).filter(r => now - r.c < SG_TTL);
const sgSum = L => ({ n: L.length, last: L.reduce((t, r) => Math.max(t, r.c || 0), 0) }); // สาธารณะใน GET /flags → _site/flags.json → health.js แจ้งผู้ดูแล (ไม่มีชื่อ/ติดต่อ)
const pubSg = r => ({ id: r.id, u: r.u, d: r.d, pos: r.pos || '', o: r.o, ct: r.ct, nt: r.nt, c: r.c });
// SG (4 ธ.ค. 69 ผู้ใช้สั่ง): ชื่อผู้ใช้ของบัญชีที่ขอเอง = "ชื่อ นามสกุล" จริง (ไทย/อังกฤษ เว้นวรรค 1 ช่อง) · ตำแหน่งเลือกจากรายการ
const SG_NM = /^[\u0E01-\u0E4Ea-zA-Z][\u0E01-\u0E4Ea-zA-Z.'-]{0,39}$/, SG_POS = ['ข้าราชการ', 'พนักงานราชการ', 'บุคคลภายนอกช่วยปฏิบัติงานฯ', 'พนักงานจ้างเหมา'];
const nmU = s => String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLowerCase(); // ชื่อผู้ใช้ตอน login/ค้น: ตัดช่องว่างซ้ำ (บัญชีเดิม a-z ไม่มีช่องว่าง จึงไม่กระทบ)
const ITER = 10000; // PBKDF2 — มากกว่านี้เสี่ยงเกิน CPU 10 ms ของ Worker ฟรี (เก็บจำนวนรอบไว้ในบัญชี r.i เผื่อเปลี่ยนภายหลัง)

async function pwHash(p, salt, it = ITER) {
  const k = await crypto.subtle.importKey('raw', te.encode(p), 'PBKDF2', false, ['deriveBits']);
  return b64u(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: it }, k, 256));
}
const same = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return !r };
async function hmac(env, s) {
  const k = await crypto.subtle.importKey('raw', te.encode(env.TOKEN_KEY || 'tok:' + env.ADMIN_PASS), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, te.encode(s)));
}

// TP (12 ธ.ค. 69 ผู้ใช้สั่ง "แบบ B ตัดตามแนวเขต+2 กม." แล้วเลือก D1 แทน R2 — D1 อยู่ใน Workers Free ไม่ต้องผูกวิธีชำระเงิน): แผนที่ภูมิประเทศ L7018 กรมแผนที่ทหาร — เฉพาะสมาชิกที่ล็อกอิน
//  · ฐาน D1 แยก (binding TOPODB) ตาราง tile(id = ลำดับไทล์ตามสเปก PMTiles, d = WebP) — อัปโหลดด้วย scripts/upload_topo.js (ผู้ดูแล) จากไฟล์ของ scripts/build_topo.js
//  · POST /topo-pass (Bearer token) → บัตรผ่าน {k,exp} — อ่าน KV ครั้งเดียวตอนออกบัตร · ไทล์ตรวจแค่ HMAC (ไม่อ่าน KV — โควตาอ่าน KV 100k/วัน) · 1 ไทล์ = อ่าน D1 1 แถว (ฟรี 5 ล้าน/วัน)
//  · GET /topo/z/x/y?k=<บัตร> → image/webp · ไม่มีไทล์ = 204 · บัตรผิด/หมดอายุ = 401 · ยังไม่อัปโหลด = 204 (ตารางว่าง) · ยังไม่ผูก D1 = 503
//    บัตรอยู่ใน URL (ไม่ใช่ header) เพราะ header พิเศษทำให้เบราว์เซอร์ส่ง OPTIONS ก่อนทุกไทล์ (preflight แคชต่อ URL) = คำขอ Worker 2 เท่า
//    บัตรไม่มีชื่อผู้ใช้ (แค่แฮช 8 ตัว) · หมดอายุตามช่วง 6 ชม. ของ UTC + 6 ชม. (URL คงที่ทั้งช่วง เบราว์เซอร์แคชไทล์ได้) — ถอดสมาชิกแล้วยังใช้บัตรเดิมได้ ≤12 ชม.
//  · POST /topo-up (ผู้ดูแล) เนื้อหา = ต่อกัน [id float64 LE][ยาว uint32 LE][ข้อมูล] ≤ TP_UPN ไทล์ (ฟรี 50 คำสั่ง D1 ต่อคำขอ) · ?clear=1 ลบทั้งหมดก่อน · GET /topo-up = {n, mb}
const TP_SLOT = 6 * 36e5, TP_UPN = 40, TP_PKN = 40; /* TP_PKN ไทล์ต่อคำขอ /topo-pack (~0.3 MB · ไทล์ใหญ่สุด 24 KB — เวลา CPU ของ Workers ฟรี) */
async function tpSig(env, e, h) { return (await hmac(env, 'tp|' + e + '|' + h)).slice(0, 22) }
async function tpPass(env, U) { const e = (Math.floor(Date.now() / TP_SLOT) + 2) * TP_SLOT, h = await sha('tpu|' + U.u, 8); return { k: e.toString(36) + '.' + h + '.' + await tpSig(env, e, h), exp: e } }
async function tpOk(env, k) { const [a, h, s] = String(k || '').split('.'), e = parseInt(a, 36); return !!(e && h && s && e > Date.now() && e < Date.now() + 3 * TP_SLOT && same(s, await tpSig(env, e, h))) }
/* ลำดับไทล์ตามสเปก PMTiles v3 (เส้นโค้ง Hilbert) — ตรงกับ scripts/lib/pmtiles.js zxyToId (test/topo.test.js) */
function tpId(z, x, y) { let acc = 0; for (let i = 0; i < z; i++) acc += 4 ** i; const xy = [x, y]; let d = 0;
  for (let s = 2 ** z / 2; s >= 1; s /= 2) { const rx = (xy[0] & s) > 0 ? 1 : 0, ry = (xy[1] & s) > 0 ? 1 : 0; d += s * s * ((3 * rx) ^ ry); if (ry === 0) { if (rx === 1) { xy[0] = s - 1 - xy[0]; xy[1] = s - 1 - xy[1] } const t = xy[0]; xy[0] = xy[1]; xy[1] = t } }
  return acc + d }
const TPI = new WeakSet(); /* สร้างตารางแล้ว (ต่อ isolate) */
async function tpInit(db) { if (TPI.has(db)) return; await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS tile (id INTEGER PRIMARY KEY, d BLOB NOT NULL)'), db.prepare('CREATE TABLE IF NOT EXISTS tmeta (k TEXT PRIMARY KEY, v TEXT NOT NULL)')]); TPI.add(db) }
/* เลขรุ่นข้อมูล (12 ธ.ค. 69): เปลี่ยนทุกครั้งที่อัปโหลด → หน้าเว็บแนบ &v= ในที่อยู่ไทล์ = เบราว์เซอร์ไม่ใช้ไทล์/204 เก่าที่แคชไว้ (ผู้ใช้เจอ จปร. ไม่ขึ้นหลังอัปโหลดใหม่) */
async function tpVer(db) { try { return (await db.prepare("SELECT v FROM tmeta WHERE k = 'ver'").first('v')) || '' } catch (e) { return '' } }
const tpU8 = v => v instanceof ArrayBuffer ? new Uint8Array(v) : ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : Array.isArray(v) ? Uint8Array.from(v) : null;
async function tpTile(env, z, x, y) { if (z > 22 || x >= 2 ** z || y >= 2 ** z) return null; await tpInit(env.TOPODB); return tpU8(await env.TOPODB.prepare('SELECT d FROM tile WHERE id = ?').bind(tpId(z, x, y)).first('d')) }
function tpParse(buf) { const v = new DataView(buf), T = []; let o = 0;
  while (o < buf.byteLength) { if (o + 12 > buf.byteLength) throw Object.assign(new Error('ข้อมูลอัปโหลดขาด'), { s: 400 }); const id = v.getFloat64(o, true), n = v.getUint32(o + 8, true); o += 12;
    if (!Number.isSafeInteger(id) || id < 0 || o + n > buf.byteLength || n > 1048576) throw Object.assign(new Error('ข้อมูลอัปโหลดไม่ถูกต้อง'), { s: 400 }); T.push([id, buf.slice(o, o + n)]); o += n }
  if (T.length > TP_UPN) throw Object.assign(new Error('ส่งได้ครั้งละไม่เกิน ' + TP_UPN + ' ไทล์'), { s: 400 }); return T }
async function sha(s, n = 10) { return b64u(await crypto.subtle.digest('SHA-256', te.encode(s))).slice(0, n) } // n = 10: รุ่นรหัสใน token
const rid = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); // ตัวอักษร a-f0-9 เท่านั้น (หน้าเว็บใช้รหัสชั้นในชื่อเลเยอร์)

async function getMeta(env) {
  const m = await env.LAYERS.get('meta', { type: 'json' });
  return Object.assign({ users: {}, groups: [], layers: [] }, m || {});
}
const putMeta = (env, m) => env.LAYERS.put('meta', JSON.stringify(m));
const rootV = (env, M) => sha(M.rv ? env.ADMIN_PASS + '|' + M.rv : env.ADMIN_PASS);
// บันทึกการใช้งาน (E3) — รับเฉพาะช่องที่กำหนด ตัดความยาว · ไม่ให้ความล้มเหลวของบันทึกทำให้คำสั่งหลักล้ม
const LOG_MAX = 200, LOGK = ['k', 'id', 'n', 'fy', 'x'];
async function audit(env, U, a, o = {}) {
  try {
    const L = await env.LAYERS.get('log', { type: 'json' }) || [], e = { t: Date.now(), u: U ? String(U.u) : '', d: U ? txt(U.d, 80) : '', a };
    for (const k of LOGK) if (o[k] != null && o[k] !== '') e[k] = typeof o[k] === 'number' ? o[k] : txt(o[k], 160);
    L.unshift(e); await env.LAYERS.put('log', JSON.stringify(L.slice(0, LOG_MAX)));
  } catch (e) { }
}

// ผู้ใช้จาก token: {u, d, a, g[]} หรือ null · v = รุ่นรหัสผ่าน (เปลี่ยนรหัส/ปิดบัญชี = token เก่าใช้ไม่ได้)
async function who(req, env, M) {
  const h = req.headers.get('authorization') || '', t = h.startsWith('Bearer ') ? h.slice(7) : '';
  const [p, s] = t.split('.');
  if (!p || !s || !same(s, await hmac(env, p))) return null;
  let o; try { o = JSON.parse(td.decode(ub64(p))) } catch { return null }
  if (!o.exp || o.exp < Date.now()) return null;
  const AU = env.ADMIN_USER || 'admin';
  if (o.u === AU) return o.v === await rootV(env, M) ? { u: AU, d: 'ผู้ดูแลหลัก', a: true, g: [], root: true, dk: true, ou: '', dh: false } : null;
  const r = M.users[o.u];
  if (!r || r.x || r.v !== o.v) return null;
  return { u: o.u, d: r.d || o.u, a: !!r.a, g: r.g || [], dk: !!r.dk, ou: qcO(r.o), dh: !!(r.dh && qcO(r.o)), pos: r.pos || '', o: r.o || '' };
}
/* หน่วยงานที่มีศูนย์ของตัวเองได้ (30 ธ.ค. 69): ชื่อหน่วยงานในบัญชี → รูปเดียวกัน · ว่าง/สบอ.1/มีอักขระนอกชุด = '' (คุยกับศูนย์ สบอ.1) — ชุดอักขระไม่มีเครื่องหมายคำพูด จึงใส่ใน SQL ได้ */
const qcO = o => { const s = txt(o, 120).replace(/\s+/g, ' ').trim().split(' - ').join('-'); return /^[\u0E01-\u0E5BA-Za-z0-9 ().,\/-]{2,120}$/.test(s) && !/^(สำนักบริหารพื้นที่อนุรักษ์ที่ 1( |$)|สบอ)/.test(s) ? s : '' };
const canSee = (L, U) => U && U.a || L.acl.m === 'all' || U && (L.acl.m === 'login' || (L.acl.g || []).some(g => U.g.includes(g)) || (L.acl.u || []).includes(U.u));
const pubL = (L, U) => { const o = { id: L.id, name: L.name, desc: L.desc || '', color: L.color, on: !!L.on, dl: L.dl !== false, n: L.n || 0, kb: L.kb || 0, upd: L.upd, typ: L.typ || '' }; if (U && U.a) { o.acl = L.acl; o.by = L.by } return o };
const pubU = (k, r) => ({ u: k, d: r.d || '', g: r.g || [], a: !!r.a, dk: !!r.dk, dh: !!r.dh, x: !!r.x, c: r.c || 0, last: r.last || 0, pos: r.pos || '', o: r.o || '' });
function cleanAcl(a, M) {
  a = a || {}; const m = ['all', 'login', 'some'].includes(a.m) ? a.m : 'login';
  const gs = new Set(M.groups.map(g => g.id));
  return { m, g: (a.g || []).filter(g => gs.has(g)), u: (a.u || []).filter(u => M.users[u]) };
}
const QCNO = 'เจ้าหน้าที่ศูนย์ของหน่วยงาน ต้องระบุชื่อหน่วยงานก่อน (ไม่ใช่ สบอ.1)';
const UPO = [['pos', 60, 'ตำแหน่ง'], ['o', 120, 'หน่วยงาน']]; /* ตำแหน่ง/หน่วยงานของบัญชี — ผู้ดูแลแก้ได้ · แสดงหลังชื่อในแชท QC */
const txt = (s, n) => String(s == null ? '' : s).slice(0, n);
const COLOR = /^#[0-9a-f]{6}$/i;
function applyLayer(L, b, M) {
  if (b.name != null) L.name = txt(b.name, 120) || 'ชั้นข้อมูล';
  if (b.desc != null) L.desc = txt(b.desc, 2000);
  if (b.color != null && COLOR.test(b.color)) L.color = b.color;
  if (b.on != null) L.on = !!b.on;
  if (b.dl != null) L.dl = !!b.dl;
  if (b.acl != null) L.acl = cleanAcl(b.acl, M);
  if (b.n != null) L.n = Math.max(0, b.n | 0);
  if (b.typ != null) L.typ = txt(b.typ, 40);
}
function metaHdr(req) { const h = req.headers.get('x-meta'); if (!h) return {}; try { return JSON.parse(td.decode(ub64(h))) } catch { return {} } }
const tooBig = n => Object.assign(new Error(`ไฟล์ใหญ่เกิน 8 MB (ขนาด ${(n / 1048576).toFixed(1)} MB) — ลดจำนวนวัตถุ/จุดของเส้น หรือแบ่งเป็นหลายชั้น`), { s: 413 });
async function readData(req) {
  const cl = +req.headers.get('content-length'); if (cl > MAXD) throw tooBig(cl); // ตัดก่อนอ่าน body
  const ab = await req.arrayBuffer(); if (ab.byteLength > MAXD) throw tooBig(ab.byteLength);
  const t = td.decode(ab);
  if (!/^\s*\{/.test(t) || !/"FeatureCollection"/.test(t.slice(0, 2000))) throw Object.assign(new Error('ข้อมูลต้องเป็น GeoJSON FeatureCollection'), { s: 400 });
  return t;
}


// ---- F1 รายงานผลตรวจสอบจากหน้างาน ----
const RES = ['fire', 'none', 'out', 'plan']; // พบไฟกำลังไหม้ · ไม่พบไฟ · ดับแล้ว · เผาตามแผน (ชิงเผา)
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/, REP_EDIT_MS = 24 * 36e5, REP_MAX = 8 * 1024;
const fyOfMs = ms => { const d = new Date(ms + 7 * 36e5); return d.getUTCFullYear() + 543 + (d.getUTCMonth() >= 9 ? 1 : 0) }; // ปีงบไทย (ต.ค. = ปีถัดไป)
const num = (v, lo, hi, dp) => { v = +v; if (!isFinite(v) || v < lo || v > hi) return null; return dp == null ? v : +v.toFixed(dp) };
const idx = (v, hi) => v == null || v === '' ? null : (Number.isInteger(+v) && +v >= 0 && +v <= hi ? +v : null);
const repKey = fy => 'rep:' + fy;
const TRK_MAX = 16 * 1024, TRK_PTS = 500; // F7: ส่วนเส้นทางของ body (ตัวอักษร) · จำนวนจุดสูงสุด (หน้าเว็บย่อด้วย Douglas-Peucker ก่อนส่ง)
// เส้นทางที่แนบ → {c (พิกัดปัด 5 ตำแหน่ง ≈1 ม.), s (สรุปในระเบียน)} · ผิดรูป/เกิน 500 จุด = null (ไม่ใช้ ตามกติกาค่าผิดรูปของ applyRep)
function trkClean(t) {
  if (!t || !Array.isArray(t.c) || t.c.length < 4 || t.c.length > TRK_PTS * 2 || t.c.length % 2) return null;
  const c = []; for (let i = 0; i < t.c.length; i += 2) { const lo = num(t.c[i], -180, 180, 5), la = num(t.c[i + 1], -90, 90, 5); if (lo == null || la == null) return null; c.push(lo, la) }
  const t0 = num(t.t0, 0, 4e12, 0), t1 = num(t.t1, 0, 4e12, 0);
  return { c, s: { m: c.length / 2, n: num(t.n, 0, 1e7, 0) ?? c.length / 2, km: num(t.km, 0, 1e4, 3), up: num(t.up, 0, 1e5, 0), dn: num(t.dn, 0, 1e5, 0), t0, t1: t0 != null && t1 != null && t1 >= t0 ? t1 : null } };
}
// อ่าน body รายงาน: ≤ 8 KB ไม่นับเส้นทาง (เดิม) + เส้นทาง ≤ 16 KB
async function repBody(req) {
  const t = await req.text(); if (t.length > REP_MAX + TRK_MAX) throw Object.assign(new Error('ข้อมูลรายงานใหญ่เกิน 8 KB (+ เส้นทาง 16 KB)'), { s: 413 });
  let b; try { b = JSON.parse(t) } catch { throw Object.assign(new Error('ข้อมูลไม่ใช่ JSON'), { s: 400 }) }
  if (!b || typeof b !== 'object') throw Object.assign(new Error('ข้อมูลไม่ใช่ JSON'), { s: 400 });
  const tl = b.trk ? JSON.stringify(b.trk).length : 0;
  if (t.length - tl > REP_MAX) throw Object.assign(new Error('ข้อมูลรายงานใหญ่เกิน 8 KB'), { s: 413 });
  return b;
}
// บันทึก/ลบเส้นทางของระเบียน r ตาม b.trk (undefined = ไม่แตะ) — เรียกก่อนเขียน r:<id>/ดัชนี
async function repTrk(env, r, b) {
  if (b.trk === undefined) return;
  const k = b.trk === null ? null : trkClean(b.trk);
  if (k) { await env.LAYERS.put('t:' + r.id, JSON.stringify({ c: k.c, ...k.s })); r.trk = k.s }
  else { if (r.trk) await env.LAYERS.delete('t:' + r.id); r.trk = null }
}
async function getRep(env, fy) { return await env.LAYERS.get(repKey(fy), { type: 'json' }) || [] }
async function putRep(env, fy, L) { await env.LAYERS.put(repKey(fy), JSON.stringify(L)) }
// ค่าที่รับจากฟอร์ม (สร้างและแก้ใช้ตัวเดียวกัน) — ค่าผิดรูป = ไม่ใช้/ตัด ไม่ปฏิเสธทั้งระเบียน ยกเว้น res
function applyRep(r, b) {
  if (b.res != null) { if (!RES.includes(b.res)) throw Object.assign(new Error('ผลการตรวจสอบไม่ถูกต้อง'), { s: 400 }); r.res = b.res }
  if (b.hk !== undefined) r.hk = b.hk == null ? null : txt(b.hk, 60);
  if (b.hs !== undefined) { const h = b.hs || {}, la = num(h.la, -90, 90, 5), lo = num(h.lo, -180, 180, 5), t = num(h.t, 0, 4e12, 0); r.hs = la != null && lo != null && t != null ? { la, lo, t, sat: txt(h.sat, 20) } : null }
  if (b.rai !== undefined) r.rai = num(b.rai, 0, 1e5, 2) ?? 0;
  if (b.cs !== undefined) r.cs = idx(b.cs, 99);
  if (b.rp !== undefined) r.rp = idx(b.rp, 99);
  if (b.ta !== undefined) r.ta = HHMM.test(b.ta || '') ? b.ta : null;
  if (b.te !== undefined) r.te = HHMM.test(b.te || '') ? b.te : null;
  if (b.tn !== undefined) r.tn = num(b.tn, 0, 4e12, 0);
  if (b.crew !== undefined) r.crew = b.crew == null || b.crew === '' ? null : num(b.crew, 0, 9999, 0);
  if (b.kd !== undefined) r.kd = b.kd === 'fd' ? 'fd' : null;
  if (b.rt !== undefined) { const t = String(b.rt || '').replace(/[\s-]/g, ''); r.rt = /^0\d{8,9}$/.test(t) ? t : '' }
  for (const [k, n] of [['ag', 120], ['csx', 120], ['rn', 120], ['un', 200], ['pl', 200], ['moo', 20], ['note', 1000], ['ar', 120], ['st', 120], ['tm', 160]]) if (b[k] !== undefined) r[k] = txt(b[k], n);
  if (b.pos !== undefined) { const p = Array.isArray(b.pos) ? b.pos : [], lo = num(p[0], -180, 180, 6), la = num(p[1], -90, 90, 6); r.pos = lo != null && la != null ? [lo, la, num(p[2], 0, 1e6, 0) ?? 0] : null }
}
// ---- LQ รายงานจากกลุ่ม LINE รอตรวจ ----
const LQ_GRP = 'ผู้ตรวจรายงาน LINE', LQ_TTL = 30 * 86400;
const lqOk = (M, U) => !!U && (U.a || M.groups.some(g => g.n === LQ_GRP && U.g.includes(g.id)));
// ตรวจก่อนบันทึก: ไม่มีสิทธิ์/ไม่พบ/บันทึกแล้ว = error · คืนฟังก์ชันทำเครื่องหมาย (เรียกหลังบันทึกสำเร็จ) · ไม่มี lq = null
async function lqTake(env, M, U, q) {
  if (!q) return null; const bad = (m, s) => { throw Object.assign(new Error(m), { s }) };
  if (!lqOk(M, U)) bad('ไม่มีสิทธิ์ตรวจรายงานจากกลุ่ม LINE', 403); if (!env.LINEQ) bad('ยังไม่ได้ผูก KV ชื่อ LINEQ กับ Worker นี้', 503);
  const k = +q.k, n = Math.min(50, Math.max(1, +q.n || 1)); if (!/^\d{1,30}$/.test(q.id) || !Number.isInteger(k) || k < 0 || k >= n) bad('รหัสรายงาน LINE ไม่ถูกต้อง', 400);
  const it = await env.LINEQ.get('q:' + q.id, { type: 'json' }); if (!it) bad('ไม่พบรายงานนี้ในรายการรอตรวจ (อาจถูกลบแล้ว)', 409);
  const d = it.d || []; if (d.includes(k)) bad('มีคนบันทึกรายงานนี้แล้ว', 409);
  return () => { it.d = [...d, k]; return env.LINEQ.put('q:' + q.id, JSON.stringify(it), { expirationTtl: LQ_TTL, metadata: { z: it.d.length >= n ? 1 : 0 } }) };
}
const repFy = (r, now) => fyOfMs(r.hs ? r.hs.t : r.tn || r.c || now); // ปีงบของระเบียน: เวลาจุดความร้อน → เวลารับแจ้งเหตุ → เวลาบันทึก
const repPub = (r, U) => { if (!('rt' in r) || U && (U.a || r.by && r.by.u === U.u)) return r; const { rt, ...o } = r; return o }; // เบอร์โทรผู้รายงานเห็นเฉพาะผู้ดูแล/เจ้าของ
const repOwn = (r, U, now) => !!U && (U.a || (r.by && r.by.u === U.u && now - r.c < REP_EDIT_MS));
// ---- SQ ติดตามตำแหน่งทีม (24 ธ.ค. 69) ----
const SQ_H = 24, SQ_PTS = 300, SQ_OWN = 5, SQ_BAD = 20, SQ_PIC = 200, SQ_AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', SQI = new WeakSet();
const sqErr = (m, s = 400) => Object.assign(new Error(m), { s });
async function sqInit(db) {
  if (SQI.has(db)) return; if (await dbHas(db, 'SELECT a.id, b.n, c.n AS cn, d.n AS dn, e.h FROM sqm a, sqt b, sqi c, sqf d, sqp e LIMIT 1')) return void SQI.add(db);
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS sqm (id TEXT PRIMARY KEY, c TEXT NOT NULL UNIQUE, n TEXT NOT NULL, u TEXT NOT NULL, d TEXT NOT NULL, t0 INTEGER NOT NULL, x INTEGER NOT NULL, la REAL, lo REAL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS sqp (m TEXT NOT NULL, u TEXT NOT NULL, h TEXT NOT NULL, d TEXT NOT NULL, tn TEXT NOT NULL DEFAULT '', sh INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL, PRIMARY KEY (m, u))"),
    db.prepare("CREATE TABLE IF NOT EXISTS sqt (n INTEGER PRIMARY KEY AUTOINCREMENT, m TEXT NOT NULL, h TEXT NOT NULL, t INTEGER NOT NULL, la REAL NOT NULL, lo REAL NOT NULL, ac INTEGER, k INTEGER NOT NULL DEFAULT 0, x TEXT NOT NULL DEFAULT '', UNIQUE (m, h, t))"),
    db.prepare("CREATE TABLE IF NOT EXISTS sqi (n INTEGER PRIMARY KEY AUTOINCREMENT, m TEXT NOT NULL, h TEXT NOT NULL, t INTEGER NOT NULL, la REAL, lo REAL, ac INTEGER, x TEXT NOT NULL DEFAULT '', p INTEGER NOT NULL DEFAULT 0, b TEXT NOT NULL DEFAULT '', k TEXT NOT NULL UNIQUE)"),
    db.prepare('CREATE INDEX IF NOT EXISTS sqi_m ON sqi (m, n)'),
    db.prepare("CREATE TABLE IF NOT EXISTS sqf (u TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (u, day))")]);
  SQI.add(db);
}
const sqDel = (db, id) => ['sqi', 'sqt', 'sqp'].map(t => db.prepare(`DELETE FROM ${t} WHERE m = ?`).bind(id)).concat(db.prepare('DELETE FROM sqm WHERE id = ?').bind(id));
// ลบภารกิจที่หมดอายุ — เรียกจาก GET /flags (build_site ทุกรอบ) และตอนเปิดรายการ/สร้าง
async function sqClean(env, now = Date.now()) {
  if (!env.DB) return; const db = env.DB; await sqInit(db);
  const R = (await db.prepare('SELECT id FROM sqm WHERE x < ?').bind(now).all()).results || [];
  for (const r of R.slice(0, 10)) await db.batch(sqDel(db, r.id));
  if (R.length) await db.prepare('DELETE FROM sqf WHERE day < ?').bind(thDay(now - 2 * 864e5)).run();
}
/* ภารกิจของห้องเหตุการณ์: u = '#'+ห้อง (ไม่มีใครเป็นเจ้าของ — จบได้จากศูนย์เท่านั้น ไม่นับโควตาภารกิจของเจ้าหน้าที่) */
const sqRow = (n, u, d, b, now) => { const r = { id: rid(), c: [...crypto.getRandomValues(new Uint8Array(6))].map(v => SQ_AL[v & 31]).join(''), n, u, d: txt(d, 80), t0: now, x: now + (num(b.h, 1, SQ_H, 0) || 12) * 36e5, la: b.la == null ? null : num(b.la, 5, 21, 5), lo: b.lo == null ? null : num(b.lo, 97, 106, 5) }; if (r.la == null || r.lo == null) r.la = r.lo = null; return r };
const sqIns = (db, r) => db.prepare('INSERT INTO sqm (id, c, n, u, d, t0, x, la, lo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(r.id, r.c, r.n, r.u, r.d, r.t0, r.x, r.la, r.lo);
const sqOne = async (st) => ((await st.all()).results || [])[0] || null;
const sqPub = (r, U) => ({ id: r.id, n: r.n, c: r.c, t0: r.t0, x: r.x, la: r.la, lo: r.lo, d: r.d, own: r.u === U.u });
// จุดจากเครื่อง → รูปที่เก็บ · เวลาต้องไม่ก่อนเริ่มภารกิจเกิน 10 นาที / ไม่ล้ำอนาคตเกิน 5 นาที · k 0 = แชร์สด 1 = เช็กอิน
function sqPts(p, r, now) {
  const O = []; for (const q of (Array.isArray(p) ? p : []).slice(0, SQ_PTS)) {
    if (!Array.isArray(q)) continue; const t = num(q[0], r.t0 - 6e5, now + 3e5, 0), la = num(q[1], 5, 21, 6), lo = num(q[2], 97, 106, 6);
    if (t == null || la == null || lo == null || q[1] == null || q[2] == null) continue;
    O.push([t, la, lo, q[3] == null ? null : num(q[3], 0, 1e5, 0), q[4] === 1 ? 1 : 0, q[4] === 1 ? txt(q[5], 60).trim() : ''])
  } return O;
}
async function sqSync(env, U, r, me, b, now, s0) {
  const db = env.DB, Q = [];
  if (b) {
    const O = sqPts(b.p, r, now), sh = b.sh === undefined ? me.sh : b.sh ? 1 : 0;
    if (O.length) Q.push(db.prepare("INSERT OR IGNORE INTO sqt (m, h, t, la, lo, ac, k, x) SELECT ?, ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]'), json_extract(value, '$[4]'), json_extract(value, '$[5]') FROM json_each(?)").bind(r.id, me.h, JSON.stringify(O)));
    Q.push(db.prepare('UPDATE sqp SET sh = ?, t = ? WHERE m = ? AND u = ?').bind(sh, now, r.id, U.u)); await db.batch(Q);
  }
  /* +m = ปิดการใช้ดัชนี m เพื่อไล่จาก n (อ่านเฉพาะแถวใหม่ ไม่อ่านทั้งภารกิจทุกครั้ง) */
  const s = Math.max(0, Math.floor(+(b ? b.s : s0) || 0)), C = 'SELECT n, h, t, la, lo, ac, k, x FROM sqt WHERE ';
  const T = s ? (await db.prepare(C + 'n > ? AND +m = ? ORDER BY n LIMIT 3000').bind(s, r.id).all()).results || []
    : ((await db.prepare(C + 'm = ? ORDER BY n DESC LIMIT 5000').bind(r.id).all()).results || []).reverse();
  const P = (await db.prepare('SELECT h, d, tn, sh, t FROM sqp WHERE m = ? ORDER BY rowid').bind(r.id).all()).results || [];
  const I = (await db.prepare('SELECT n, h, t, la, lo, ac, x, p FROM sqi WHERE m = ? ORDER BY n DESC LIMIT 60').bind(r.id).all()).results || [];
  return { now, m: sqPub(r, U), me: me.h, mem: P, i: I.reverse().map(q => [q.n, q.h, q.t, q.la, q.lo, q.ac, q.x, q.p]), p: T.map(q => [q.h, q.t, q.la, q.lo, q.ac, q.k, q.x]), s: T.length ? T[T.length - 1].n : s };
}
async function team(req, env, U, P, m, url, now = Date.now()) {
  if (!U) throw sqErr('กรุณาเข้าสู่ระบบ', 401);
  if (!env.DB) throw sqErr('ยังไม่ได้ผูกฐาน D1 ชื่อ DB กับ Worker นี้', 503);
  const db = env.DB, [, r1, r2, r3] = P; await sqInit(db);
  let b = null; if (m === 'POST') { const t = await req.text(); if (t.length > (r2 === 'pic' ? QC_PIC + 32 * 1024 : 64 * 1024)) throw sqErr('ข้อมูลใหญ่เกินไป', 413); try { b = JSON.parse(t) || {} } catch { b = {} } }
  const join = async (r, tn) => { const h = await sha('sq|' + r.id + '|' + U.u, 10);
    await db.prepare("INSERT INTO sqp (m, u, h, d, tn, sh, t) VALUES (?, ?, ?, ?, ?, 0, ?) ON CONFLICT (m, u) DO UPDATE SET d = excluded.d, tn = CASE WHEN excluded.tn = '' THEN sqp.tn ELSE excluded.tn END").bind(r.id, U.u, h, txt(U.d, 80), txt(tn, 40).trim(), now).run() };
  if (!r1 && m === 'GET') { await sqClean(env, now);
    return { list: ((await db.prepare('SELECT sqm.* FROM sqp JOIN sqm ON sqm.id = sqp.m WHERE sqp.u = ? AND sqm.x > ? ORDER BY sqm.t0 DESC').bind(U.u, now).all()).results || []).map(r => sqPub(r, U)) } }
  if (!r1 && m === 'POST') { await sqClean(env, now);
    const n = txt(b.n, 60).trim(); if (!n) throw sqErr('กรุณาตั้งชื่อภารกิจ');
    const c0 = await sqOne(db.prepare('SELECT COUNT(*) AS n FROM sqm WHERE u = ?').bind(U.u)); if (c0 && c0.n >= SQ_OWN) throw sqErr('สร้างภารกิจพร้อมกันได้ไม่เกิน ' + SQ_OWN + ' ภารกิจ — จบภารกิจเดิมก่อน');
    const r = sqRow(n, U.u, U.d, b, now); await sqIns(db, r).run();
    await join(r, b.tn); await audit(env, U, 'team-new', { k: 'team', id: r.id, n: r.n }); return { m: sqPub(r, U) } }
  if (r1 === 'join' && m === 'POST' && b.g) { /* เข้าจากห้องเหตุการณ์ ไม่ต้องใช้รหัส: คนในห้องหรือเจ้าหน้าที่ศูนย์ · ห้องต้องยังไม่ปิด */
    await qcInit(db); const g = txt(b.g, 40), r = await sqOne(db.prepare('SELECT sqm.* FROM qcs JOIN sqm ON sqm.id = qcs.m JOIN qct ON qct.id = qcs.g WHERE qcs.g = ? AND qct.st < 2 AND sqm.x > ?').bind(g, now));
    if (!r || !(await qcGate(db, U, g) || await sqOne(db.prepare('SELECT c FROM qcg WHERE g = ? AND u = ?').bind(g, U.u)))) throw sqErr('ห้องนี้ไม่ได้เปิดแชร์ตำแหน่งสดอยู่', 404);
    await join(r, b.tn); return { m: sqPub(r, U) } }
  if (r1 === 'join' && m === 'POST') { const day = thDay(now), f = await sqOne(db.prepare('SELECT n FROM sqf WHERE u = ? AND day = ?').bind(U.u, day));
    if (f && f.n >= SQ_BAD) throw sqErr('ใส่รหัสภารกิจผิดหลายครั้ง กรุณาลองใหม่พรุ่งนี้', 429);
    const c = txt(b.c, 20).toUpperCase().replace(/[^A-Z0-9]/g, ''), r = await sqOne(db.prepare('SELECT * FROM sqm WHERE c = ? AND x > ?').bind(c, now));
    if (!r) { await db.prepare('INSERT INTO sqf (u, day, n) VALUES (?, ?, 1) ON CONFLICT (u, day) DO UPDATE SET n = n + 1').bind(U.u, day).run(); throw sqErr('ไม่พบภารกิจรหัสนี้ (รหัสผิด หรือภารกิจจบแล้ว)', 404) }
    await join(r, b.tn); return { m: sqPub(r, U) } }
  const r = await sqOne(db.prepare('SELECT * FROM sqm WHERE id = ? AND x > ?').bind(String(r1), now)), me = r && await sqOne(db.prepare('SELECT h, sh FROM sqp WHERE m = ? AND u = ?').bind(r.id, U.u));
  if (!me) return { gone: true }; /* จบ/หมดอายุ/ไม่ได้อยู่ในภารกิจ = คำตอบเดียวกัน (ไม่บอกว่ามีภารกิจนี้) */
  if (!r2 && m === 'GET') return sqSync(env, U, r, me, null, now, url.searchParams.get('s'));
  if (!r2 && m === 'POST') return sqSync(env, U, r, me, b, now);
  if (r2 === 'pic' && m === 'POST') { const O = qcQ([b], 'sq:' + r.id + ':' + me.h, now)[0]; if (!O || !O.p && O.la == null) throw sqErr('ข้อมูลภาพหรือตำแหน่งไม่ถูกต้อง');
    const c = await sqOne(db.prepare('SELECT COUNT(*) AS n, SUM(k = ?) AS k FROM sqi WHERE m = ?').bind(O.k, r.id)); if (!c.k && c.n >= SQ_PIC) throw sqErr('ภารกิจนี้มีภาพและจุดครบ ' + SQ_PIC + ' รายการแล้ว', 429);
    await db.prepare('INSERT OR IGNORE INTO sqi (m, h, t, la, lo, ac, x, p, b, k) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(r.id, me.h, Math.max(O.t, r.t0), O.la, O.lo, O.ac, txt(O.x, 200), O.p ? 1 : 0, O.p, O.k).run(); return { ok: true } }
  if (r2 === 'pic' && r3 && m === 'GET') { const q = await sqOne(db.prepare('SELECT b FROM sqi WHERE n = ? AND m = ? AND p = 1').bind(Math.floor(+r3 || 0), r.id)); if (!q) throw sqErr('ไม่พบภาพ', 404); return { b: q.b } }
  if (r2 === 'end' && m === 'POST') { if (r.u !== U.u) throw sqErr('จบภารกิจได้เฉพาะผู้สร้าง', 403); await db.batch(sqDel(db, r.id)); await audit(env, U, 'team-end', { k: 'team', id: r.id, n: r.n }); return { ok: true } }
  if (r2 === 'leave' && m === 'POST') { if (r.u === U.u) throw sqErr('ผู้สร้างถอนตัวไม่ได้ — ใช้ "จบภารกิจ"'); await db.batch([db.prepare('DELETE FROM sqi WHERE m = ? AND h = ?').bind(r.id, me.h), db.prepare('DELETE FROM sqt WHERE m = ? AND h = ?').bind(r.id, me.h), db.prepare('DELETE FROM sqp WHERE m = ? AND u = ?').bind(r.id, U.u)]); return { ok: true } }
  throw sqErr('ไม่พบคำสั่ง', 404);
}
// ---- QC แชทหน้างาน–ศูนย์ (25 ธ.ค. 69) ----
const QC_KEEP = 90 * 864e5, QC_ON = 3 * 6e4, QC_BEAT = 45e3, QC_Q = 10, QC_HR = 120, QC_PIC = 3e5, QC_RM = 40, QC_WS = 1500, QC_WN = 16, QC_DP = 100, QCI = new WeakSet();
/* ชื่อที่เก็บในแชท = "ชื่อ · ตำแหน่ง · หน่วยงาน" ณ เวลาส่ง (หน้าเว็บแยกที่ ' · ' ตัวแรก) */
const qcD = U => [txt(U.d, 80).split(' · ').join(' '), txt(U.pos, 60), txt(U.o, 120)].map(s => s.trim()).filter(Boolean).join(' · ');
/* ตารางครบแล้วหรือยัง: 1 คำสั่งแทนการสั่งสร้างซ้ำ ~25 คำสั่งทุกครั้งที่ Worker เริ่มใหม่ (ฟรีจำกัด 50 คำสั่งต่อคำขอ) */
const dbHas = async (db, q) => { try { await db.prepare(q).all(); return true } catch { return false } };
async function qcInit(db) {
  if (QCI.has(db)) return; if (await dbHas(db, 'SELECT ' + ['j FROM qcm', 'g FROM qcs', 'n FROM qca', 'ua FROM qct', 'ty FROM qct', 'sc FROM qct', 'sc FROM qcj', 'jn FROM qcja', 'u FROM qcv', 'np FROM qcz', 'k FROM qcb', 'u FROM qcbl'].map(s => '(SELECT ' + s + ' LIMIT 1)').join(', '))) return void QCI.add(db); /* เพิ่มตาราง/คอลัมน์ใหม่ = เติมในคำสั่งนี้ด้วย */
  await db.batch([
    /* st 0 รอรับ 1 กำลังดูแล 2 ปิดแล้ว · rf/rc = ข้อความล่าสุดที่หน้างาน/ศูนย์อ่าน · ln = ข้อความล่าสุดจากหน้างาน · lx/lf = ข้อความล่าสุด (แสดงในรายการ) */
    db.prepare("CREATE TABLE IF NOT EXISTS qct (id TEXT PRIMARY KEY, u TEXT NOT NULL, d TEXT NOT NULL, tn TEXT NOT NULL DEFAULT '', st INTEGER NOT NULL DEFAULT 0, bu TEXT NOT NULL DEFAULT '', bd TEXT NOT NULL DEFAULT '', t0 INTEGER NOT NULL, tu INTEGER NOT NULL, la REAL, lo REAL, rf INTEGER NOT NULL DEFAULT 0, rc INTEGER NOT NULL DEFAULT 0, ln INTEGER NOT NULL DEFAULT 0, lx TEXT NOT NULL DEFAULT '', lf INTEGER NOT NULL DEFAULT 0)"),
    db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS qct_u ON qct (u) WHERE st < 2'), /* เปิดค้างได้คนละ 1 เรื่อง */
    db.prepare('CREATE INDEX IF NOT EXISTS qct_t ON qct (tu)'),
    /* f 0 หน้างาน 1 ศูนย์ 2 ระบบ (x = take/done) · k = รหัสกันส่งซ้ำ · p = มีภาพ */
    db.prepare("CREATE TABLE IF NOT EXISTS qcm (n INTEGER PRIMARY KEY AUTOINCREMENT, c TEXT NOT NULL, f INTEGER NOT NULL, u TEXT NOT NULL, d TEXT NOT NULL, t INTEGER NOT NULL, ts INTEGER NOT NULL, x TEXT NOT NULL DEFAULT '', la REAL, lo REAL, ac INTEGER, p INTEGER NOT NULL DEFAULT 0, k TEXT NOT NULL UNIQUE)"),
    db.prepare('CREATE INDEX IF NOT EXISTS qcm_c ON qcm (c, n)'), db.prepare('CREATE INDEX IF NOT EXISTS qcm_u ON qcm (u, ts)'),
    db.prepare('CREATE TABLE IF NOT EXISTS qcp (k TEXT PRIMARY KEY, c TEXT NOT NULL, b TEXT NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS qcp_c ON qcp (c)'),
    db.prepare('CREATE TABLE IF NOT EXISTS qcg (c TEXT PRIMARY KEY, g TEXT NOT NULL, u TEXT NOT NULL, n0 INTEGER NOT NULL DEFAULT 0, ak INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL DEFAULT 0, lt INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE INDEX IF NOT EXISTS qcg_g ON qcg (g)'),
    db.prepare('CREATE TABLE IF NOT EXISTS qcx (c TEXT PRIMARY KEY)'), /* เรื่องที่หน้างานลบออกจากจอตัวเอง (ปิดแล้วเท่านั้น) — ศูนย์ยังเห็นจนครบ 90 วัน */
    db.prepare('CREATE TABLE IF NOT EXISTS qcy (c TEXT PRIMARY KEY)'), /* เรื่อง/ห้องที่ศูนย์ลบออกจากรายการ (ปิดแล้วเท่านั้น) — ยังอยู่ในไฟล์ส่งออกและฝั่งหน้างานจนครบ 90 วัน */
    db.prepare('CREATE TABLE IF NOT EXISTS qca (c TEXT NOT NULL, n INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (c, n))'), /* เวลาที่กดรับทราบ (รับทราบคำสั่ง ≤ n) — ใช้ในหน้าสรุปเหตุการณ์ */
    db.prepare('CREATE TABLE IF NOT EXISTS qcs (g TEXT PRIMARY KEY, m TEXT NOT NULL)'), /* ห้อง → ภารกิจติดตามทีมที่แชร์ตำแหน่งสด */
    /* ภารกิจ (30 ธ.ค. 69): st 0 รอเริ่ม 1 กำลังทำ 2 เสร็จ 3 ยกเลิก · g = ห้องที่เปิดเมื่อเริ่ม · j = เส้น/พื้นที่ · qcja: ak 0 ยังไม่ตอบ 1 รับทราบ -1 ไปไม่ได้ (no = เหตุผล) · jn = เคยเข้าห้องแล้ว (ถูกแยกออก = ไม่ดึงกลับเอง) */
    db.prepare("CREATE TABLE IF NOT EXISTS qcj (id TEXT PRIMARY KEY, o TEXT NOT NULL, ty TEXT NOT NULL, n TEXT NOT NULL, t1 INTEGER NOT NULL, t2 INTEGER NOT NULL, x TEXT NOT NULL DEFAULT '', j TEXT NOT NULL DEFAULT '', la REAL, lo REAL, u TEXT NOT NULL, d TEXT NOT NULL, st INTEGER NOT NULL DEFAULT 0, g TEXT NOT NULL DEFAULT '', t0 INTEGER NOT NULL DEFAULT 0, tc INTEGER NOT NULL, tu INTEGER NOT NULL, sc INTEGER NOT NULL DEFAULT 0)"), db.prepare('CREATE INDEX IF NOT EXISTS qcj_t ON qcj (tu)'), db.prepare('CREATE INDEX IF NOT EXISTS qcj_g ON qcj (g)'),
    db.prepare("CREATE TABLE IF NOT EXISTS qcja (j TEXT NOT NULL, u TEXT NOT NULL, d TEXT NOT NULL, ak INTEGER NOT NULL DEFAULT 0, no TEXT NOT NULL DEFAULT '', jn INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (j, u))"), db.prepare('CREATE INDEX IF NOT EXISTS qcja_u ON qcja (u)'),
    db.prepare('CREATE TABLE IF NOT EXISTS qcv (c TEXT NOT NULL, u TEXT NOT NULL, d TEXT NOT NULL, PRIMARY KEY (c, u))'), db.prepare('CREATE INDEX IF NOT EXISTS qcv_u ON qcv (u)'), /* เรื่องปกปิด (qct.sc = 1): เจ้าหน้าที่ศูนย์ที่เห็นได้ */
    db.prepare('CREATE TABLE IF NOT EXISTS qcz (id TEXT PRIMARY KEY, k TEXT NOT NULL, o TEXT NOT NULL, up INTEGER NOT NULL, ty TEXT NOT NULL, t0 INTEGER NOT NULL, la REAL, lo REAL, du INTEGER NOT NULL, np INTEGER NOT NULL)'), db.prepare('CREATE INDEX IF NOT EXISTS qcz_t ON qcz (t0)'), /* สถิติแบบไม่ระบุตัวหลังลบแชท 90 วัน: ไม่มีชื่อ ข้อความ ภาพ */
    /* นัดเวลากลับ (30 ธ.ค. 69): st 0 ยังไม่กลับ 1 กลับแล้ว · t1 เวลานัด · te เวลาที่ตั้ง t1 ล่าสุด · tl รายงานตัวล่าสุด · la/lo/lt ตำแหน่งล่าสุด la0/lo0 จุดออก · na ขั้นเตือนที่ทำไปแล้ว · rm เตือนก่อนถึงเวลาแล้ว · ak* เจ้าหน้าที่ที่กำลังตาม · bb* เจ้าหน้าที่ที่ปิดให้ · k รหัสจากเครื่อง · qcbl = ประวัติ (k กันส่งซ้ำ) */
    db.prepare("CREATE TABLE IF NOT EXISTS qcb (id TEXT PRIMARY KEY, k TEXT NOT NULL, u TEXT NOT NULL, d TEXT NOT NULL, o TEXT NOT NULL DEFAULT '', up INTEGER NOT NULL DEFAULT 0, n TEXT NOT NULL, p TEXT NOT NULL DEFAULT '', np INTEGER NOT NULL DEFAULT 1, ph TEXT NOT NULL DEFAULT '', t0 INTEGER NOT NULL, t1 INTEGER NOT NULL, te INTEGER NOT NULL, tl INTEGER NOT NULL, la REAL, lo REAL, lt INTEGER NOT NULL DEFAULT 0, la0 REAL, lo0 REAL, j TEXT NOT NULL DEFAULT '', st INTEGER NOT NULL DEFAULT 0, tc INTEGER NOT NULL DEFAULT 0, bbu TEXT NOT NULL DEFAULT '', bbd TEXT NOT NULL DEFAULT '', na INTEGER NOT NULL DEFAULT 0, rm INTEGER NOT NULL DEFAULT 0, aku TEXT NOT NULL DEFAULT '', akd TEXT NOT NULL DEFAULT '', akt INTEGER NOT NULL DEFAULT 0, tu INTEGER NOT NULL)"),
    db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS qcb_u ON qcb (u) WHERE st = 0'), db.prepare('CREATE INDEX IF NOT EXISTS qcb_v ON qcb (u, t0)'), db.prepare('CREATE INDEX IF NOT EXISTS qcb_s ON qcb (st, t1)'), db.prepare('CREATE INDEX IF NOT EXISTS qcb_t ON qcb (tu)'),
    db.prepare("CREATE TABLE IF NOT EXISTS qcbl (k TEXT PRIMARY KEY, b TEXT NOT NULL, u TEXT NOT NULL, d TEXT NOT NULL, t INTEGER NOT NULL, ts INTEGER NOT NULL, act TEXT NOT NULL, x TEXT NOT NULL DEFAULT '', la REAL, lo REAL)"), db.prepare('CREATE INDEX IF NOT EXISTS qcbl_b ON qcbl (b, t)'), db.prepare('CREATE INDEX IF NOT EXISTS qcbl_u ON qcbl (u, ts)'),
    db.prepare('CREATE TABLE IF NOT EXISTS qcd (u TEXT PRIMARY KEY, d TEXT NOT NULL, t INTEGER NOT NULL)'),
    /* PU: เครื่องที่เปิดแจ้งเตือน · v = รุ่นรหัสของบัญชีตอนเปิด (เปลี่ยนรหัสผ่าน/ออกจากระบบทุกอุปกรณ์/ปิดบัญชี = เครื่องนั้นไม่ได้รับอีก) */
    db.prepare('CREATE TABLE IF NOT EXISTS qck (t TEXT PRIMARY KEY, u TEXT NOT NULL, v TEXT NOT NULL, ts INTEGER NOT NULL)'), db.prepare('CREATE INDEX IF NOT EXISTS qck_u ON qck (u, ts)')]);
  /* j = เส้นที่ศูนย์วาด {k,n,p} (เพิ่มคอลัมน์ในฐานเดิมครั้งเดียว) */
  try { await db.prepare('SELECT j FROM qcm LIMIT 1').all() } catch { try { await db.prepare("ALTER TABLE qcm ADD COLUMN j TEXT NOT NULL DEFAULT ''").run() } catch (e) { if (!/duplicate column/i.test(e.message)) throw e } }
  /* o = หน่วยงานที่ดูแลเรื่อง ('' = ศูนย์ สบอ.1) · up = เวลาที่ส่งถึง สบอ.1 (0 = เห็นเฉพาะหน่วยงาน) · ua = เจ้าหน้าที่ สบอ.1 ที่รับเรื่องส่งต่อ (ห้ามส่งออก) */
  for (const [c, d] of [['o', "TEXT NOT NULL DEFAULT ''"], ['up', 'INTEGER NOT NULL DEFAULT 0'], ['ua', "TEXT NOT NULL DEFAULT ''"], ['ty', "TEXT NOT NULL DEFAULT ''"], ['sc', 'INTEGER NOT NULL DEFAULT 0']]) try { await db.prepare('SELECT ' + c + ' FROM qct LIMIT 1').all() } catch { try { await db.prepare('ALTER TABLE qct ADD COLUMN ' + c + ' ' + d).run() } catch (e) { if (!/duplicate column/i.test(e.message)) throw e } }
  QCI.add(db);
}
/* ประเภทเรื่อง (30 ธ.ค. 69) — รหัสต้องตรงกับ QCTY ในหน้าเว็บ · '' = ยังไม่ระบุ */
const QC_TY = { fire: 'ไฟป่า', wild: 'ช้างป่า/สัตว์ป่า', pat: 'ลาดตระเวน', law: 'ลักลอบตัดไม้/ล่าสัตว์/บุกรุก', help: 'ช่วยเหลือ/ค้นหาคน', etc: 'อื่นๆ' };
const qcTy = x => typeof x === 'string' && Object.hasOwn(QC_TY, x) ? x : '';
const qcDel = (db, sel, v) => ['DELETE FROM qcv WHERE c', 'DELETE FROM qca WHERE c', 'DELETE FROM qcp WHERE c', 'DELETE FROM qcm WHERE c', 'DELETE FROM qct WHERE id'].map(s => db.prepare(s + ' IN (' + sel + ')').bind(v));
/* เหตุการณ์ 1 แถวต่อเรื่องเดี่ยวหรือห้อง: พิกัดปัดเหลือ ~100 ม. · ไม่นับเรื่องปกปิด เรื่องที่อยู่ในห้องแล้ว ห้องของภารกิจ (นับแยกเป็นภารกิจ) และเรื่องที่เปิดเพราะเข้าภารกิจแต่ไม่เคยส่งข้อความ */
const QC_EV = (() => { const L = c => 'ROUND(COALESCE((SELECT z.' + c + ' FROM qcg q JOIN qct z ON z.id = q.c WHERE q.g = t.id AND z.la IS NOT NULL ORDER BY q.rowid LIMIT 1), (SELECT m.' + c + ' FROM qcm m WHERE m.c = t.id AND m.la IS NOT NULL ORDER BY m.n LIMIT 1), t.' + c + '), 3)'; return "SELECT t.id, 't' AS k, t.o, t.up > 0 AS up, t.ty, t.t0, " + L('la') + ' AS la, ' + L('lo') + " AS lo, CASE WHEN t.st = 2 THEN MAX(0, t.tu - t.t0) ELSE 0 END AS du, MAX(1, (SELECT COUNT(*) FROM qcg WHERE g = t.id)) AS np FROM qct t WHERE t.sc = 0 AND t.id NOT IN (SELECT c FROM qcg) AND t.id NOT IN (SELECT g FROM qcj) AND (substr(t.u, 1, 1) = '#' OR t.ln > 0)" })();
const QC_JV = "SELECT j.id, 'j' AS k, j.o, 0 AS up, j.ty, j.t0, ROUND(j.la, 3) AS la, ROUND(j.lo, 3) AS lo, MAX(0, j.tu - j.t0) AS du, (SELECT COUNT(*) FROM qcja WHERE j = j.id AND jn = 1) AS np FROM qcj j WHERE j.sc = 0 AND j.st = 2", QZ_KEEP = 3 * 365 * 864e5, QZ_INS = 'INSERT OR IGNORE INTO qcz (id, k, o, up, ty, t0, la, lo, du, np) ';
async function qcClean(env, now = Date.now()) { if (!env.DB) return; await sqInit(env.DB); await qcInit(env.DB); const cut = now - QC_KEEP; await env.DB.batch([env.DB.prepare(QZ_INS + QC_EV + ' AND t.tu < ?').bind(cut), env.DB.prepare(QZ_INS + QC_JV + ' AND j.tu < ?').bind(cut), ...qcDel(env.DB, 'SELECT id FROM qct WHERE tu < ?', cut), env.DB.prepare("DELETE FROM qcj WHERE tu < ?1 AND t1 < ?1 AND (g = '' OR g NOT IN (SELECT id FROM qct))").bind(cut), env.DB.prepare('DELETE FROM qcja WHERE j NOT IN (SELECT id FROM qcj)'), env.DB.prepare('DELETE FROM qcz WHERE t0 < ?').bind(now - QZ_KEEP), env.DB.prepare('DELETE FROM qcb WHERE MAX(t1, tc, tl) < ?').bind(cut), env.DB.prepare('DELETE FROM qcbl WHERE b NOT IN (SELECT id FROM qcb)')]); await env.DB.batch([env.DB.prepare('DELETE FROM qcg WHERE c NOT IN (SELECT id FROM qct) OR g NOT IN (SELECT id FROM qct)'), env.DB.prepare('DELETE FROM qcs WHERE m NOT IN (SELECT id FROM sqm)'), env.DB.prepare('DELETE FROM qcx WHERE c NOT IN (SELECT id FROM qct)'), env.DB.prepare('DELETE FROM qcy WHERE c NOT IN (SELECT id FROM qct)'), env.DB.prepare('DELETE FROM qck WHERE ts < ?').bind(now - PU_KEEP)]) }
/* เรื่องล่าสุดของหน้างาน ไม่รวมที่ลบไปแล้ว */
const qcMine = (db, u) => sqOne(db.prepare('SELECT * FROM qct WHERE u = ? AND id NOT IN (SELECT c FROM qcx) ORDER BY st = 2, t0 DESC LIMIT 1').bind(u));
/* ---- ศูนย์ของหน่วยงาน (30 ธ.ค. 69) ---- → docs/arch/ui/42-qch.md
   เห็นเต็ม (qcS/qcSv): สบอ.1 (dk) = เรื่องที่ไม่มีหน่วยงานดูแล + เรื่องที่ส่งต่อมาแล้ว · หน่วยงาน (dh) = เรื่องของหน่วยงานตัวเอง
   เห็นในห้องร่วม (qcL): หน่วยงานเห็นห้องที่มีคนของตัวเองอยู่ และคนอื่นในห้องนั้น แต่ไม่เห็นแชทก่อนเข้าห้องของหน่วยงานอื่น */
const qcCt = U => !!(U && (U.dk || U.dh));
/* เรื่องปกปิด (30 ธ.ค. 69): sc = 1 → เห็นเฉพาะเจ้าหน้าที่ศูนย์ในตาราง qcv ไม่ว่าอยู่ศูนย์ไหน (สบอ.1 และผู้ดูแลระบบก็ไม่เห็นผ่านเว็บ) · แถวที่ส่งให้ qcSv ต้องมี sc และ sv (qcSx) — ไม่มี = ถือว่าไม่เห็น */
const qcUq = U => "'" + String(U.u).split("'").join("''") + "'", qcSc = (U, t) => `${t}.sc = 1 AND ${t}.id IN (SELECT c FROM qcv WHERE u = ${qcUq(U)})`, qcSx = (U, t) => `${t}.sc, (${qcSc(U, t)}) AS sv`;
const qcSv = (U, r) => !!(r && r.sc != null && (r.sc ? r.sv : U.dk && (!r.o || r.up) || U.dh && r.o === U.ou));
const qcS = (U, t) => `(${t}.sc = 0 AND (` + [U.dk && `${t}.o = '' OR ${t}.up > 0`, U.dh && `${t}.o = '${U.ou}'`].filter(Boolean).join(' OR ') + `) OR ${qcSc(U, t)})`;
const qcRo = U => `SELECT y.g FROM qcg y JOIN qct z ON z.id = y.c WHERE z.o = '${U.ou}'`;
const qcL = (U, t) => U.dh ? `(${qcS(U, t)} OR ${t}.sc = 0 AND (${t}.id IN (${qcRo(U)}) OR ${t}.id IN (SELECT c FROM qcg WHERE g IN (${qcRo(U)}))))` : qcS(U, t);
/* เปิดเรื่อง/ห้องนี้ได้ไหม → แถว หรือ null · เรื่องเดี่ยวต้องเห็นเต็ม ห้องเห็นร่วมได้ */
const qcGate = async (db, U, id) => { if (!id || !qcCt(U)) return null; const r = await sqOne(db.prepare("SELECT t.id, t.d, t.st, t.o, t.up, t.ua, " + qcSx(U, 't') + ", substr(t.u, 1, 1) = '#' AS k FROM qct t WHERE t.id = ? AND " + qcL(U, 't')).bind(id)); return r && (r.k || qcSv(U, r)) ? r : null };
/* เจ้าหน้าที่ของศูนย์ไหนบ้าง: dk(u) · ou(u) = หน่วยงานที่ u ประจำศูนย์ · all() = หน่วยงานที่มีเจ้าหน้าที่ศูนย์ → จำนวนคน */
function qcStaff(env, M) { const AU = env.ADMIN_USER || 'admin', R = (M && M.users) || {}, ok = r => r && !r.x, ou = u => ok(R[u]) && R[u].dh ? qcO(R[u].o) : ''; return { dk: u => u === AU || !!(ok(R[u]) && R[u].dk), ou, ok: u => u === AU || !!ok(R[u]), usr: () => [...(R[AU] ? [] : [[AU, { d: 'ผู้ดูแลระบบ', dk: true }]]), ...Object.entries(R).filter(([, r]) => ok(r))], all: () => { const S = new Map(); for (const u in R) { const o = ou(u); if (o) S.set(o, (S.get(o) || 0) + 1) } return S } } }
/* เจ้าหน้าที่ที่เลือกให้เห็นเรื่องปกปิดได้: ศูนย์ของหน่วยงานที่ดูแล (ห้อง = ทุกหน่วยงานที่มีคนในห้อง) + ศูนย์ สบอ.1 · h = รหัสแทนชื่อผู้ใช้ (ห้ามส่ง u ออก) */
const qcHu = u => sha('qj|' + u, 12), qcOs = async (db, r) => [r.o, ...(r.k ? (await qcAll(db.prepare('SELECT DISTINCT t.o FROM qcg q JOIN qct t ON t.id = q.c WHERE q.g = ?').bind(r.id))).map(x => x.o) : [])].filter(Boolean), qcStf = async (T, O) => Promise.all(T.usr().filter(([u]) => T.dk(u) || O.includes(T.ou(u))).map(async ([u, r]) => ({ u, h: await qcHu(u), d: qcD(r), k: T.dk(u) ? 1 : 0 })));
/* ส่งถึง สบอ.1 · x = up (เจ้าหน้าที่กดส่งต่อ) / up:auto (ไม่มีคนเฝ้าหรือไม่มีคนรับ) · ห้อง = สมาชิกทุกเรื่องด้วย */
const qcUp = (db, id, U, now, x) => [qcSys(db, id, x, U, now, "< 2 AND o <> '' AND up = 0 AND sc = 0"), db.prepare("UPDATE qct SET up = ?1, tu = ?1 WHERE id = ?2 AND st < 2 AND o <> '' AND up = 0 AND sc = 0").bind(now, id), db.prepare("UPDATE qct SET up = ? WHERE o <> '' AND up = 0 AND sc = 0 AND id IN (SELECT c FROM qcg WHERE g = ?)").bind(now, id)];
/* ua: ว่าง = รอ สบอ.1 รับ · '-' = ระบบส่งให้เองแต่หน่วยงานรับเรื่องแล้ว (สบอ.1 เห็น ไม่ต้องรับ ไม่ต้องเตือน) · อื่นๆ = ผู้รับฝั่ง สบอ.1
   สบอ.1 รับเรื่องที่หน่วยงานส่งต่อ (ครั้งแรกเท่านั้น) · เรื่องที่ยังไม่มีใครรับ = ข้อความ take บอกอยู่แล้ว */
const qcUa = (db, id, U, now, r) => !r || !r.o || !r.up ? [] : U.dh && r.o === U.ou ? (r.st || r.ua ? [] : [db.prepare("UPDATE qct SET ua = '-' WHERE id = ? AND st = 0 AND ua = ''").bind(id)]) : !U.dk || r.ua && r.ua !== '-' ? [] : [...(r.st === 1 ? [qcSys(db, id, 'ua', U, now, '= 1')] : []), db.prepare("UPDATE qct SET ua = ? WHERE ua IN ('', '-') AND st < 2 AND (id = ? OR id IN (SELECT c FROM qcg WHERE g = ?))").bind(U.u, id, id)];
/* ห้องปกปิด: เรื่องของสมาชิกทุกคนปกปิดด้วยรายชื่อเดียวกับห้อง */
const qcHide = (db, g) => [db.prepare('UPDATE qct SET sc = 1 WHERE id IN (SELECT c FROM qcg WHERE g = ?)').bind(g), db.prepare('DELETE FROM qcv WHERE c IN (SELECT c FROM qcg WHERE g = ?)').bind(g), db.prepare('INSERT OR IGNORE INTO qcv (c, u, d) SELECT q.c, v.u, v.d FROM qcg q JOIN qcv v ON v.c = q.g WHERE q.g = ?').bind(g)];
/* หลังเพิ่มคนเข้าห้อง: มีหลายหน่วยงาน = ห้องของ สบอ.1 (o ว่าง) · ห้องที่ สบอ.1 เห็น → เรื่องของทุกคนในห้องต้องเห็นด้วย (บอกเจ้าของเรื่องด้วยข้อความ up) */
async function qcAlign(db, g, U, now) {
  const r = await sqOne(db.prepare("SELECT t.o, t.up, t.sc, (SELECT COUNT(*) FROM qcg q JOIN qct z ON z.id = q.c WHERE q.g = t.id AND z.o <> t.o) AS x, (SELECT COUNT(*) FROM qcg q JOIN qct z ON z.id = q.c WHERE q.g = t.id AND z.up > 0) AS y, (SELECT COUNT(*) FROM qcg q JOIN qct z ON z.id = q.c JOIN qcm m ON m.k = 'up:' || z.id WHERE q.g = t.id AND z.ua = '') AS w FROM qct t WHERE t.id = ?").bind(g)); if (!r) return; if (r.sc) return void await db.batch(qcHide(db, g)); const o = r.x ? '' : r.o, Q = [];
  if (o !== r.o) Q.push(db.prepare("UPDATE qct SET o = '' WHERE id = ?").bind(g));
  if (!o || r.up || r.y) Q.push(db.prepare("INSERT OR IGNORE INTO qcm (c, f, u, d, t, ts, x, k) SELECT t.id, 2, ?, ?, ?, ?, 'up', 'up:' || t.id FROM qct t JOIN qcg q ON q.c = t.id WHERE q.g = ? AND t.o <> '' AND t.up = 0").bind(U.u, qcD(U), now, now, g), db.prepare("UPDATE qct SET up = ? WHERE up = 0 AND (id = ? OR o <> '' AND id IN (SELECT c FROM qcg WHERE g = ?))").bind(now, g, g));
  if (o && !r.up && r.y && !r.w) Q.push(db.prepare("UPDATE qct SET ua = '-' WHERE id = ? AND ua = ''").bind(g));
  if (U.dk && !(U.dh && o === U.ou)) Q.push(db.prepare("UPDATE qct SET ua = ? WHERE ua IN ('', '-') AND up > 0 AND (id = ? OR id IN (SELECT c FROM qcg WHERE g = ?))").bind(U.u, g, g));
  if (Q.length) await db.batch(Q);
}
/* เรื่องของหน่วยงานที่รอเกิน 10 นาทีไม่มีใครรับ → ส่งถึง สบอ.1 ด้วย (เรียกจาก GET /flags ทุกรอบ build และตอนศูนย์ สบอ.1 ถาม) */
const QC_WAIT = 10 * 6e4, QC_BOT = { u: '', d: 'ระบบ' };
async function qcSweep(db, now, px, T) { const O = [...T.all().keys()].slice(0, 80), R = await qcAll(db.prepare("SELECT id, lx FROM qct WHERE st < 2 AND o <> '' AND up = 0 AND sc = 0 AND (st = 0 AND t0 < ?" + (O.length ? ' OR o NOT IN (' + O.map(() => '?').join(',') + ')' : ' OR 1') + ') LIMIT 5').bind(now - QC_WAIT, ...O)); /* หน่วยงานที่ไม่เหลือเจ้าหน้าที่ศูนย์แล้ว = ส่งถึง สบอ.1 ด้วย ไม่งั้นไม่มีใครเห็นเรื่องที่ค้าง */ if (!R.length) return; await db.batch(R.flatMap(r => qcUp(db, r.id, QC_BOT, now, 'up:auto'))); for (const r of R) px.push({ o: '', up: 0, bu: '', not: '', t: 'เรื่องของหน่วยงานยังไม่มีคนรับ', b: r.lx, id: r.id }) }
const qcAll = async st => (await st.all()).results || [];
/* [n,f,d,t,x,la,lo,ac,p, w ใครส่ง (รหัสเรื่องของผู้ส่งฝั่งหน้างาน), v ข้อความส่วนตัวของเรื่องไหนระหว่างอยู่ในห้อง] */
const QCF = 'm.n, m.c, m.f, m.u, m.d, m.t, m.x, m.la, m.lo, m.ac, m.p, m.j', qcRow = (r, w, v) => [r.n, r.f, r.d, r.t, r.x, r.la, r.lo, r.ac, r.p, w || '', v || '', ...(r.j ? [JSON.parse(r.j)] : [])];
const qcMs = async (db, c, s) => (await qcAll(db.prepare('SELECT ' + QCF + ' FROM qcm m WHERE m.c = ? AND m.n > ? ORDER BY m.n LIMIT 500').bind(c, s))).map(r => qcRow(r, r.f === 0 ? c : ''));
/* สมาชิกห้อง (ชื่อ/ตำแหน่งล่าสุดจากเรื่องของแต่ละคน) — u ใช้ในเซิร์ฟเวอร์เท่านั้น ห้ามส่งออก */
const qcMem = (db, g) => qcAll(db.prepare('SELECT q.c, q.u, q.n0, q.ak, q.ts, q.lt, t.d, t.la, t.lo FROM qcg q JOIN qct t ON t.id = q.c WHERE q.g = ? ORDER BY q.rowid').bind(g));
/* ข้อความที่ศูนย์เห็นในห้อง = ของห้อง + ข้อความส่วนตัวของสมาชิกตั้งแต่เข้าห้อง · หน้างาน = ของห้อง + เรื่องของตัวเองทั้งหมด */
async function qcRms(db, g, mem, s, own) {
  const W = new Map(mem.map(x => [x.u, x.c])), N = new Map(mem.map(x => [x.c, x.n0]));
  const R = await qcAll(own ? db.prepare('SELECT ' + QCF + ' FROM qcm m WHERE m.c IN (?, ?) AND m.n > ? ORDER BY m.n LIMIT 500').bind(g, own, s)
    : db.prepare('SELECT ' + QCF + ' FROM qcm m WHERE m.c = ? AND m.n > ? UNION ALL SELECT ' + QCF + ' FROM qcg q CROSS JOIN qcm m ON m.c = q.c AND m.n > q.n0 WHERE q.g = ? AND m.n > ? ORDER BY 1 LIMIT 500').bind(g, s, g, s));
  return R.map(r => qcRow(r, r.f === 0 ? r.c === g ? W.get(r.u) : r.c : '', r.c !== g && r.f !== 2 && r.n > (N.get(r.c) || 0) ? r.c : ''));
}
/* หน้าเว็บรุ่นก่อนมีห้องที่ยังเปิดค้าง (ไม่ส่ง w=2): ข้อความของคนอื่น/คำสั่ง → แสดงเป็นข้อความเข้า · ตัดข้อความระบบที่ไม่รู้จัก */
const qcNg = m => { const j = Array.isArray(m) && m[m.length - 1]; return j && /^(rt|ar)$/.test(j.k) ? m.slice(0, -1) : m }; /* เส้นทาง/พื้นที่ภารกิจ: หน้าเว็บก่อน w=4 วาดไม่เป็น */
const qcW3 = (M, w, f, x) => +w >= 4 ? M : M.filter(m => m[f] !== 2 || !(+w >= 3 ? /^sc(:|$)/ : /^(up|ua|sc)(:|$)/).test(m[x])).map(qcNg); /* หน้าเว็บก่อน 30 ธ.ค. 69 แสดงข้อความระบบที่ไม่รู้จักเป็น 'ปิดเรื่อง' */
const qcOld = (M, own) => M.filter(m => m[1] !== 2 || m[4] === 'take' || m[4] === 'done').map(m => m[1] === 3 || own && m[1] === 0 && m[9] && m[9] !== own ? [m[0], 1, ...m.slice(2)] : m);
const qcRoomOf = (db, c) => sqOne(db.prepare("SELECT q.*, t.d AS n, t.st, t.rc, t.bd, t.bu, t.o, t.up, t.ua, t.ty, t.sc FROM qcg q JOIN qct t ON t.id = q.g WHERE q.c = ?").bind(c));
const qcSay = (db, c, x, d, u, now) => db.prepare("INSERT INTO qcm (c, f, u, d, t, ts, x, k) VALUES (?, 2, ?, ?, ?, ?, ?, ?)").bind(c, u, d, now, now, x, 's:' + rid() + rid());
/* เพิ่มเรื่องเข้าห้อง: อยู่ห้องอื่นแล้ว/ปิดแล้ว/เป็นห้อง = ข้าม · n0 ตั้งหลังข้อความระบบ → ข้อความก่อนหน้าไม่เข้าห้อง */
async function qcJoin(db, g, name, ids, U, now) { /* คำสั่งเดียวต่อเรื่องเท่าที่ทำได้: 8 คน ≈ 45 คำสั่ง (ฟรีจำกัด 50 ต่อคำขอ) */
  if (!ids.length) return; const qs = ids.map(() => '?').join(','), R = new Map((await qcAll(db.prepare("SELECT t.id, t.u, t.d FROM qct t LEFT JOIN qcg q ON q.c = t.id WHERE t.id IN (" + qs + ") AND t.st < 2 AND q.c IS NULL AND t.u NOT LIKE '#%' AND (t.sc = 0 OR (SELECT sc FROM qct WHERE id = ?) = 1) AND " + qcS(U, 't')).bind(...ids, g))).map(r => [r.id, r])), I = [...new Set(ids)].filter(c => R.has(c)); if (!I.length) return;
  const is = I.map(() => '?').join(',');
  await db.batch([...I.flatMap(c => [qcTake(db, c, U, now)[0], qcSay(db, c, 'room:' + name, qcD(U), U.u, now), qcSay(db, g, 'add:' + c, R.get(c).d, R.get(c).u, now),
    db.prepare('INSERT OR IGNORE INTO qcg (c, g, u, n0, ts, lt) VALUES (?, ?, ?, (SELECT MAX(n) FROM qcm), 0, COALESCE((SELECT MAX(t) FROM qcm WHERE c = ? AND ac IS NOT NULL), 0))').bind(c, g, R.get(c).u, c)]),
    db.prepare('UPDATE qct SET st = 1, bu = ?, bd = ? WHERE st = 0 AND id IN (' + is + ')').bind(U.u, qcD(U), ...I), db.prepare('UPDATE qct SET tu = ? WHERE id IN (?,' + is + ')').bind(now, g, ...I)]);
  await qcAlign(db, g, U, now);
}
/* ---- ตำแหน่งสดของห้อง (28 ธ.ค. 69) ---- ใช้ระบบติดตามทีม: ห้อง → ภารกิจ (qcs) · ตำแหน่งล่าสุดต่อคนอ่านจากดัชนี (m,h,t) คนละ 1 แถว */
async function qcLive(db, now, g) {
  const R = await qcAll(db.prepare("SELECT s.g, s.m, j.x AS ex, p.u, p.sh, p.t, x.t AS pt, x.la, x.lo FROM qcs s JOIN sqm j ON j.id = s.m AND j.x > ? LEFT JOIN sqp p ON p.m = s.m LEFT JOIN sqt x ON x.n = (SELECT y.n FROM sqt y WHERE y.m = p.m AND y.h = p.h ORDER BY y.t DESC LIMIT 1)" + (g ? ' WHERE s.g = ?' : '')).bind(...(g ? [now, g] : [now])));
  const G = new Map(); for (const r of R) { let o = G.get(r.g); if (!o) G.set(r.g, o = { id: r.m, x: r.ex, P: new Map() }); if (r.u) o.P.set(r.u, r) } return G;
}
/* ทับตำแหน่งจากแชทเมื่อตำแหน่งสดใหม่กว่า · lv = [กำลังแชร์, ติดต่อเซิร์ฟเวอร์ล่าสุด, มีตำแหน่งสด] */
const qcPos = (z, V, u) => { const p = V && V.P.get(u); if (!p) return z; if (p.la != null && p.pt > (z.lt || 0)) { z.la = p.la; z.lo = p.lo; z.lt = p.pt } z.lv = [p.sh, p.t, p.la == null ? 0 : 1]; return z };
/* ออกจากห้อง = ออกจากการแชร์ตำแหน่งของห้อง (ลบตำแหน่งด้วย) */
const qcOff = (db, g, u) => [...['sqi', 'sqt'].map(t => db.prepare(`DELETE FROM ${t} WHERE EXISTS (SELECT 1 FROM sqp JOIN qcs ON qcs.m = sqp.m WHERE qcs.g = ? AND sqp.u = ? AND sqp.m = ${t}.m AND sqp.h = ${t}.h)`).bind(g, u)), db.prepare('DELETE FROM sqp WHERE u = ? AND m IN (SELECT m FROM qcs WHERE g = ?)').bind(u, g)];
const qcEnd = (db, g) => [...['sqi', 'sqt', 'sqp'].map(t => db.prepare(`DELETE FROM ${t} WHERE m IN (SELECT m FROM qcs WHERE g = ?)`).bind(g)), db.prepare('DELETE FROM sqm WHERE id IN (SELECT m FROM qcs WHERE g = ?)').bind(g), db.prepare('DELETE FROM qcs WHERE g = ?').bind(g)];
/* เส้นที่ศูนย์วาด: in เส้นทางเข้า fb แนวกันไฟ no เขตห้ามเข้า (รูปปิด) · จุดใดอยู่นอกประเทศไทย = ทิ้งทั้งเส้น */
function qcGeo(j) {
  if (!j || !/^(in|fb|no|rt|ar)$/.test(j.k) || !Array.isArray(j.p) || j.p.length > QC_DP) return ''; const P = [];
  for (const q of j.p) { const lo = Array.isArray(q) ? num(q[0], 97, 106, 5) : null, la = Array.isArray(q) ? num(q[1], 5, 21, 5) : null; if (lo == null || la == null) return ''; P.push([lo, la]) }
  return P.length < (j.k === 'no' || j.k === 'ar' ? 3 : 2) ? '' : JSON.stringify({ k: j.k, n: txt(j.n, 60).trim(), p: P });
}
/* ข้อความจากเครื่อง → รูปที่เก็บ · เวลาในเครื่องเชื่อได้เฉพาะช่วง 7 วันย้อนหลัง (ค้างส่งตอนไม่มีสัญญาณ) */
function qcQ(q, h, now) {
  const O = []; for (const m of (Array.isArray(q) ? q : []).slice(0, QC_Q)) {
    if (!m || !/^[a-z0-9]{8,24}$/.test(m.k || '')) continue;
    const x = txt(m.x, 500).trim(), p = typeof m.p === 'string' && m.p.length <= QC_PIC && /^\/9j\/[A-Za-z0-9+/]+=*$/.test(m.p) ? m.p : ''; if (!x && !p) continue;
    const t = num(m.t, now - 7 * 864e5, now + 3e5, 0); let la = m.la == null ? null : num(m.la, 5, 21, 6), lo = m.lo == null ? null : num(m.lo, 97, 106, 6); if (la == null || lo == null) la = lo = null;
    O.push({ k: h + ':' + m.k, t: t == null ? now : t, x, p, la, lo, ac: la == null || m.ac == null ? null : num(m.ac, 0, 1e5, 0), a: m.a ? 1 : 0, g: txt(m.g, 40), j: qcGeo(m.j) })
  } return O;
}
/* own = เรื่องของผู้ส่งเมื่อส่งเข้าห้อง (ตำแหน่งล่าสุดเก็บที่เรื่องของเขา) · f 0 หน้างาน 1 ศูนย์ 3 คำสั่งขอรับทราบ · INSERT … SELECT … WHERE: ปิดเรื่องไปแล้ว = ไม่เพิ่ม (ตรวจในธุรกรรมเดียวกัน) */
function qcPut(db, c, f, U, O, now, own) {
  const Q = []; for (const m of O) {
    Q.push(db.prepare('INSERT OR IGNORE INTO qcm (c, f, u, d, t, ts, x, la, lo, ac, p, k, j) SELECT id, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM qct WHERE id = ? AND st < 2').bind(f && m.a ? 3 : f, U.u, qcD(U), m.t, now, m.x, m.la, m.lo, m.ac, m.p ? 1 : 0, m.k, f ? m.j : '', c));
    if (m.p) Q.push(db.prepare('INSERT OR IGNORE INTO qcp (k, c, b) SELECT ?, c, ? FROM qcm WHERE k = ?').bind(m.k, m.p, m.k));
  }
  const l = O[O.length - 1], R = f ? [] : [...O].reverse(), g = R.find(m => m.ac != null), g2 = !g && R.find(m => m.la != null); /* หมุดของเรื่อง = ตำแหน่ง GPS ของผู้แจ้ง · จุดที่เลือกเอง (ac ว่าง) ใช้เมื่อยังไม่เคยมีตำแหน่ง */
  Q.push(db.prepare('UPDATE qct SET tu = ?, lx = ?, lf = ?, ln = COALESCE((SELECT MAX(n) FROM qcm WHERE c = qct.id AND f = 0), 0) WHERE id = ? AND st < 2').bind(now, (own ? txt(U.d, 24).split(' ')[0] + ': ' : '') + (l.x ? txt(l.x, 80) : 'ส่งภาพ'), f, c));
  if (g) Q.push(db.prepare('UPDATE qct SET la = ?, lo = ? WHERE id = ?').bind(g.la, g.lo, own || c), db.prepare('UPDATE qcg SET lt = MAX(lt, ?) WHERE c = ?').bind(g.t, own || c));
  if (g2) Q.push(db.prepare('UPDATE qct SET la = ?, lo = ? WHERE id = ? AND la IS NULL').bind(g2.la, g2.lo, own || c));
  if (own) Q.push(db.prepare('UPDATE qct SET tu = ? WHERE id = ?').bind(now, own));
  return Q;
}
const qcSys = (db, c, x, U, now, st) => db.prepare('INSERT OR IGNORE INTO qcm (c, f, u, d, t, ts, x, k) SELECT id, 2, ?, ?, ?, ?, ?, ? FROM qct WHERE id = ? AND st ' + st).bind(U.u, qcD(U), now, now, x, x + ':' + c, c);
const qcTake = (db, c, U, now) => [qcSys(db, c, 'take', U, now, '= 0'), db.prepare('UPDATE qct SET st = 1, bu = ?, bd = ?, tu = ? WHERE id = ? AND st = 0').bind(U.u, qcD(U), now, c)];
// ---- PU แจ้งเตือนแชทเข้าแอป Android แม้ปิดแอป (25 ธ.ค. 69 ผู้ใช้สั่ง) → docs/arch/ui/42-qch.md ----
// ส่งเป็นรายเครื่อง (ไม่ใช้ topic — ใครมีแอปก็สมัคร topic ได้) · ข้อความที่ผ่าน Google มีข้อความแชท (ผู้ใช้ขอ) แต่ไม่มีชื่อผู้ส่ง พิกัดที่แนบ หรือตัวภาพ
const PU_KEEP = 270 * 864e5, PU_MAX = 45 /* แผนฟรี 50 คำขอออกต่อครั้ง */, PU_DEV = 3, PU_TX = 200, PU_SITE = 'https://takiang71.github.io/fire-map-dpky/', FBT = { k: '', at: '', exp: 0 };
function fbSa(env) {
  const s = String(env.FCM_SA || '').trim(); if (!s) return null; let o = null;
  try { o = JSON.parse(s) } catch { try { o = JSON.parse(td.decode(ub64(s.replace(/\s/g, '')))) } catch { } }
  if (!o || !o.client_email || !o.private_key || !o.project_id) throw sqErr('Secret FCM_SA ไม่ใช่ไฟล์ service account ของ Firebase ทั้งไฟล์', 503);
  return o;
}
async function fbTok(sa, now) {
  const id = sa.client_email + '|' + sa.private_key_id; if (FBT.k === id && FBT.exp > now) return FBT.at;
  const url = 'https://oauth2.googleapis.com/token', iat = Math.floor(now / 1e3), enc = o => b64u(te.encode(JSON.stringify(o)));
  const h = enc({ alg: 'RS256', typ: 'JWT' }) + '.' + enc({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: url, iat, exp: iat + 3600 });
  const key = await crypto.subtle.importKey('pkcs8', ub64(sa.private_key.replace(/-----[^-]+-----|\s/g, '')), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const jwt = h + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, te.encode(h)));
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + jwt, signal: AbortSignal.timeout(1e4) }), j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw sqErr('กุญแจ Firebase ใช้ไม่ได้: ' + txt(j.error_description || j.error || 'HTTP ' + r.status, 160), 502);
  Object.assign(FBT, { k: id, at: j.access_token, exp: now + (Math.min(+j.expires_in || 3600, 3600) - 300) * 1e3 }); return FBT.at;
}
/* คืน '' = ส่งแล้ว · 'gone' = เครื่องนี้ถอนแอป/รหัสเปลี่ยน · อื่นๆ = ข้อความผิดพลาด */
async function fbSend(sa, t, d, now, again) {
  const r = await fetch('https://fcm.googleapis.com/v1/projects/' + encodeURIComponent(sa.project_id) + '/messages:send', { method: 'POST', headers: { authorization: 'Bearer ' + await fbTok(sa, now), 'content-type': 'application/json' },
    body: JSON.stringify({ message: { token: t, data: d, android: { priority: 'HIGH', ttl: '43200s' } } }), signal: AbortSignal.timeout(1e4) }), j = await r.json().catch(() => ({}));
  if (r.ok) return ''; if (r.status === 401 && !again) { FBT.exp = 0; return fbSend(sa, t, d, now, 1) }
  const e = j.error || {}; return r.status === 404 || (e.details || []).some(x => x && x.errorCode === 'UNREGISTERED') ? 'gone' : 'HTTP ' + r.status + ' ' + txt(e.message, 160);
}
/* ข้อความบนแจ้งเตือน (ผู้ใช้ขอ 25 ธ.ค. 69): ข้อความล่าสุดของรอบนี้ · คำสั่งมาก่อน · ไม่ใส่ชื่อผู้ส่ง พิกัดที่แนบ และตัวภาพ เพราะผ่านเซิร์ฟเวอร์ Google */
const puTxt = O => { const L = O.some(x => x.a) ? O.filter(x => x.a) : O, x = L[L.length - 1], C = [...(x.x || 'ส่งภาพ')]; return C.length > PU_TX ? C.slice(0, PU_TX).join('') + '…' : C.join('') };
const puMsg = (t, id, k, b) => ({ t, b: b || 'แตะเพื่อเปิดอ่าน', c: 'chat', g: 'qc-' + id, u: PU_SITE + '?qc=' + id, k: k || '' });
/* เรื่องปกปิด: ข้อความที่ผ่าน Google ไม่มีเนื้อหา/ประเภท และศูนย์ได้เฉพาะคนในรายชื่อ · c = เรื่องจริงของแจ้งเตือนที่เปิดเป็น me/job · หาเรื่องไม่พบ = ถือว่าปกปิด */
async function qcHush(db, X) {
  const I = [...new Set(X.map(x => x.c || x.id))].slice(0, 45), qs = I.map((_, i) => '?' + (i + 1)).join(','), S = new Map((await qcAll(db.prepare('SELECT id, sc FROM qct WHERE id IN (' + qs + ') UNION ALL SELECT id, sc FROM qcj WHERE id IN (' + qs + ') UNION ALL SELECT id, 0 AS sc FROM qcb WHERE id IN (' + qs + ')').bind(...I))).map(r => [r.id, r.sc]));
  for (const x of X) { const c = x.c || x.id; if (S.get(c) === 0) continue; x.t = x.id === 'job' ? 'มีภารกิจถึงคุณ' : 'มีความเคลื่อนไหวในแชท'; x.b = ''; if (!x.to) x.v = (await qcAll(db.prepare('SELECT u FROM qcv WHERE c = ? UNION SELECT u FROM qcj WHERE id = ? AND sc = 1').bind(c, c))).map(r => r.u) }
}
/* X = [{to:[u] หน้างาน | bu ศูนย์ผู้ดูแลเรื่อง ('' = ยังไม่มีคนรับ), not ผู้ส่ง, t หัวข้อ, id เรื่องที่เปิดเมื่อแตะ}]
   o หน่วยงานที่ดูแล · up ส่งถึง สบอ.1 แล้ว · ua คนรับฝั่ง สบอ.1 → ส่งถึงศูนย์ของหน่วยงาน และ/หรือ สบอ.1 แยกกันคิด
   ศูนย์: มีคนรับแล้ว = เฉพาะคนนั้น · คนนั้นไม่มีเครื่องที่เปิดแจ้งเตือนและไม่ได้เฝ้าอยู่ = เจ้าหน้าที่ศูนย์ทุกคนที่เปิดไว้ */
async function qcPush(env, M, X, now = Date.now()) {
  const sa = fbSa(env); if (!sa || !X.length) return 0; const db = env.DB; await qcHush(db, X); const AU = env.ADMIN_USER || 'admin', rv = await rootV(env, M);
  const K = (await qcAll(db.prepare('SELECT t, u, v FROM qck ORDER BY ts DESC LIMIT 2000'))).filter(k => k.u === AU ? k.v === rv : M.users[k.u] && !M.users[k.u].x && M.users[k.u].v === k.v), T = qcStaff(env, M);
  const one = async (w, is) => w && is(w) && (K.some(k => k.u === w) || await sqOne(db.prepare('SELECT u FROM qcd WHERE u = ? AND t > ?').bind(w, now - QC_ON))) ? u => u === w : is;
  const S = new Map(); for (const x of X) {
    let ok = k => x.to.includes(k.u);
    if (!x.to && x.v) ok = k => x.v.includes(k.u) && (T.dk(k.u) || !!T.ou(k.u)); else if (!x.to) { const A = x.o && !(x.bu && T.ou(x.bu) !== x.o && T.dk(x.bu)) ? await one(x.bu, u => T.ou(u) === x.o) : () => false, B = !x.o || x.up && x.ua !== '-' ? await one(x.o ? x.ua : x.bu, T.dk) : () => false; ok = k => A(k.u) || B(k.u) }
    const n = {}; for (const k of K) if (k.u !== x.not && ok(k)) { const i = n[k.u] = (n[k.u] || 0) + 1; if (i <= PU_DEV) S.set(k.t + '|' + x.id, [i, k.t, puMsg(x.t, x.id, '', x.b)]) }
  }
  const L = [...S.values()].sort((a, b) => a[0] - b[0]); if (L.length > PU_MAX) console.log('qcPush: เกิน', PU_MAX, 'เครื่อง ตัด', L.length - PU_MAX); /* เครื่องล่าสุดของทุกคนก่อน เครื่องที่ 2–3 ทีหลัง */
  if (!L.length) return 0; await fbTok(sa, now);
  const G = [], Z = await Promise.all(L.slice(0, PU_MAX).map(async ([, t, d]) => { const e = await fbSend(sa, t, d, now).catch(e => e.message); if (e === 'gone') G.push(t); else if (e) console.log('qcPush', e); return !e }));
  if (G.length) await db.batch(G.map(t => db.prepare('DELETE FROM qck WHERE t = ?').bind(t))); return Z.filter(Boolean).length;
}
/* ---- ภารกิจ (30 ธ.ค. 69) ---- → docs/arch/ui/42-qch.md · [ชื่อ, ประเภทเรื่องของห้อง] รหัสต้องตรงกับ QJTY ในหน้าเว็บ */
const QC_JT = { pat: ['ลาดตระเวน', 'pat'], fb: ['แนวกันไฟ', 'fire'], fuel: ['จัดการเชื้อเพลิง', 'fire'], hs: ['ตรวจจุดความร้อน', 'fire'], fire: ['ดับไฟ', 'fire'], wild: ['เฝ้าระวังช้างป่า', 'wild'], law: ['ปราบปราม', 'law'], help: ['ช่วยเหลือนักท่องเที่ยว', 'help'], etc: ['อื่นๆ', 'etc'] };
const QJ_OPEN = 60, qcJv = (U, t) => `(${t}.sc = 0 AND (` + [U.dk && `${t}.o = ''`, U.dh && `${t}.o = '${U.ou}'`].filter(Boolean).join(' OR ') + `) OR ${t}.sc = 1 AND ${t}.u = ${qcUq(U)})`; /* สบอ.1 เห็นภารกิจของตัวเอง ส่วนของหน่วยงานเห็นแค่จำนวน · ปกปิด = ผู้เปิดภารกิจเท่านั้น */
const qcjPub = r => ({ id: r.id, ty: r.ty, n: r.n, t1: r.t1, t2: r.t2, x: r.x, j: r.j ? JSON.parse(r.j) : null, la: r.la, lo: r.lo, d: r.d, st: r.st, g: r.g, t0: r.t0, tu: r.tu, sc: r.sc, o: r.o });
const qcjP = async (db, ids) => ids.length ? qcAll(db.prepare('SELECT j, u, d, ak, no, jn FROM qcja WHERE j IN (' + ids.map(() => '?').join(',') + ') ORDER BY rowid').bind(...ids)) : [];
/* ภารกิจที่ฉันได้รับและยังไม่จบ */
const qcjMe = (db, u) => qcAll(db.prepare('SELECT j.*, a.ak, a.jn, (SELECT COUNT(*) FROM qcja z WHERE z.j = j.id AND z.ak >= 0) AS np FROM qcja a JOIN qcj j ON j.id = a.j WHERE a.u = ? AND j.st < 2 ORDER BY j.t1 LIMIT 20').bind(u));
/* ดึงผู้ปฏิบัติงานเข้าห้องของภารกิจที่เริ่มแล้ว (ทั้งหมด หรือเฉพาะ u) — จำนวนคำสั่งคงที่ไม่ว่ากี่คน (ฟรีจำกัด 50 ต่อคำขอ)
   ไม่มีเรื่องเปิดค้าง = เปิดให้ · มีเรื่องเดี่ยวค้างกับศูนย์เดียวกัน = ใช้เรื่องนั้น (ข้อความก่อนหน้าไม่เข้าห้อง) · อยู่ห้องอื่นหรือค้างกับศูนย์อื่น = ข้าม แล้วเข้าให้เองรอบถามถัดไปที่ว่าง
   ภารกิจปกปิดใช้เฉพาะเรื่องที่เพิ่งเปิดให้ในรอบนี้ (ไม่เอาแชทเดิมของเขาไปปกปิด) */
async function qcjIn(db, J, now, u) {
  const by = { u: J.u, d: J.d }, ty = (QC_JT[J.ty] || QC_JT.etc)[1], A = 'a.j = ? AND a.ak >= 0 AND a.jn = 0' + (u ? ' AND a.u = ?' : ''), av = u ? [J.id, u] : [J.id];
  if (!await sqOne(db.prepare('SELECT id FROM qct WHERE id = ? AND st < 2').bind(J.g))) return [];
  await db.prepare("INSERT OR IGNORE INTO qct (id, u, d, st, bu, bd, t0, tu, lx, o, ty, sc) SELECT lower(hex(randomblob(8))), a.u, a.d, 1, ?, ?, ?, ?, 'เข้าภารกิจ', ?, ?, ? FROM qcja a WHERE " + A + ' AND NOT EXISTS (SELECT 1 FROM qct t WHERE t.u = a.u AND t.st < 2)').bind(by.u, by.d, now, now, J.o, ty, J.sc, ...av).run();
  const R = await qcAll(db.prepare("SELECT t.id, t.u FROM qct t JOIN qcja a ON a.u = t.u WHERE " + A + ' AND t.st < 2 AND t.o = ? AND t.id NOT IN (SELECT c FROM qcg) AND ' + (J.sc ? "t.sc = 1 AND t.t0 = ? AND t.lx = 'เข้าภารกิจ' AND t.id NOT IN (SELECT c FROM qcv)" : 't.sc = 0 AND t.t0 <= ?') + ' ORDER BY a.rowid LIMIT ?').bind(...av, J.o, now, QC_RM)); if (!R.length) return [];
  const I = R.map(r => r.id), q = 'id IN (' + I.map(() => '?').join(',') + ')', K = "'s:' || lower(hex(randomblob(12)))", M = 'INSERT INTO qcm (c, f, u, d, t, ts, x, k) SELECT ';
  await db.batch([db.prepare("INSERT OR IGNORE INTO qcm (c, f, u, d, t, ts, x, k) SELECT id, 2, ?, ?, ?, ?, 'take', 'take:' || id FROM qct WHERE st = 0 AND " + q).bind(by.u, by.d, now, now, ...I),
    db.prepare(M + "id, 2, ?, ?, ?, ?, ?, " + K + ' FROM qct WHERE ' + q).bind(by.u, by.d, now, now, 'room:' + J.n, ...I),
    db.prepare(M + "?, 2, u, d, ?, ?, 'add:' || id, " + K + ' FROM qct WHERE ' + q).bind(J.g, now, now, ...I),
    db.prepare('INSERT OR IGNORE INTO qcg (c, g, u, n0, ts, lt) SELECT id, ?, u, (SELECT MAX(n) FROM qcm), 0, COALESCE((SELECT MAX(t) FROM qcm WHERE c = qct.id AND ac IS NOT NULL), 0) FROM qct WHERE ' + q).bind(J.g, ...I),
    db.prepare('UPDATE qct SET st = 1, bu = ?, bd = ? WHERE st = 0 AND ' + q).bind(by.u, by.d, ...I), db.prepare('UPDATE qct SET tu = ? WHERE id = ? OR ' + q).bind(now, J.g, ...I),
    db.prepare('UPDATE qcja SET jn = 1 WHERE j = ? AND u IN (SELECT u FROM qct WHERE ' + q + ')').bind(J.id, ...I), db.prepare('UPDATE qcj SET tu = ? WHERE id = ?').bind(now, J.id), ...(J.sc ? qcHide(db, J.g) : [])]);
  return R.map(r => r.u);
}
/* เริ่มภารกิจ = เปิดห้องเหตุการณ์ (คนแรกที่กดเท่านั้น) → คนเข้าห้อง → คำสั่งแรกพร้อมเส้น/พื้นที่ */
async function qcjGo(db, J, now, px, by) {
  const g = rid(); await db.batch([db.prepare('UPDATE qcj SET st = 1, g = ?, t0 = ?, tu = ? WHERE id = ? AND st = 0').bind(g, now, now, J.id),
    db.prepare("INSERT INTO qct (id, u, d, st, bu, bd, t0, tu, lx, o, ty, sc) SELECT g, '#' || g, n, 1, u, d, ?, ?, 'เริ่มภารกิจ', o, ?, sc FROM qcj WHERE id = ? AND g = ?").bind(now, now, (QC_JT[J.ty] || QC_JT.etc)[1], J.id, g),
    db.prepare('INSERT OR IGNORE INTO qcv (c, u, d) SELECT g, u, d FROM qcj WHERE id = ? AND g = ? AND sc = 1').bind(J.id, g)]);
  const R = await sqOne(db.prepare('SELECT * FROM qcj WHERE id = ?').bind(J.id)); if (R.g !== g) return R; await qcjIn(db, R, now);
  if (R.x || R.j || R.la != null) await db.batch([db.prepare("INSERT INTO qcm (c, f, u, d, t, ts, x, la, lo, k, j) VALUES (?, 3, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(g, R.u, R.d, now, now, R.x || (R.j ? 'เส้นทางและพื้นที่ภารกิจ' : 'จุดปฏิบัติงาน'), R.j ? null : R.la, R.j ? null : R.lo, 'j:' + J.id, R.j), db.prepare("UPDATE qct SET rf = (SELECT MAX(n) FROM qcm WHERE c = ?1 AND f = 3), lx = ?2, lf = 1 WHERE id = ?1").bind(g, txt(R.x || 'เริ่มภารกิจ', 80))]);
  px.push({ to: (await qcjP(db, [J.id])).filter(a => a.ak >= 0).map(a => a.u), not: by.u, t: 'เริ่มภารกิจแล้ว', b: R.n, id: 'me', c: J.id }); return R;
}
/* ---- นัดเวลากลับ (30 ธ.ค. 69) ---- → docs/arch/ui/42-qch.md
   เห็น: ศูนย์ของหน่วยงาน (หน่วยงานที่ไม่มีเจ้าหน้าที่ศูนย์ = สบอ.1) + สบอ.1 เมื่อส่งต่อแล้ว · สบอ.1 เห็นของหน่วยงานที่ยังไม่ส่งต่อเป็นจำนวนเท่านั้น
   ขั้นเตือน (qbStage ตรงกับหน้าเว็บ): 1 ถึงเวลา 2 เลย 15 นาที 3 เลย 30 นาที แล้วทุก 30 นาทีจนครบ 6 ชม. · "กำลังตามอยู่" = เงียบ 60 นาที */
const QB_PRE = 9e5, QB_AK = 36e5, QB_FAR = 15 * 864e5, QB_TOP = 14, qbStage = l => l < 0 ? 0 : l < 9e5 ? 1 : l < 18e5 ? 2 : Math.min(QB_TOP, 2 + Math.floor(l / 18e5));
const qbV = (U, t) => '(' + [U.dk && `${t}.o = '' OR ${t}.up > 0`, U.dh && `${t}.o = '${U.ou}'`].filter(Boolean).join(' OR ') + ')';
const qbPub = r => r && { id: r.id, d: r.d, o: r.o, up: r.up ? 1 : 0, n: r.n, p: r.p, np: r.np, ph: r.ph, t0: r.t0, t1: r.t1, tl: r.tl, la: r.la, lo: r.lo, lt: r.lt, la0: r.la0, lo0: r.lo0, st: r.st, tc: r.tc, bb: r.bbd, na: r.na, ak: r.akd, akt: r.akt, tu: r.tu };
const qbLog = (db, b, act, by, t, now, x, k, la, lo) => db.prepare('INSERT OR IGNORE INTO qcbl (k, b, u, d, t, ts, act, x, la, lo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(k || rid(), b, by.u, by.u ? qcD(by) : by.d, t, now, act, x || '', la ?? null, lo ?? null);
/* ของฉัน: ที่ยังไม่กลับ หรือที่ปิดไปใน 24 ชม. (เครื่องต้องรู้ว่าศูนย์ปิดให้แล้ว) */
const qbMine = async (db, u, now) => { const r = await sqOne(db.prepare('SELECT * FROM qcb WHERE u = ? ORDER BY st, t0 DESC LIMIT 1').bind(u)); return r && (!r.st || r.tc > now - 864e5) ? { ...qbPub(r), k: r.k, j: r.j ? JSON.parse(r.j) : null } : null };
const qbTo = r => ({ o: r.o, up: r.up, ua: '', bu: '', id: 'bk' + r.id, c: r.id }), qbHm = t => new Date(t + 252e5).toISOString().slice(11, 16) + ' น.', qbN = r => r.n + ' · ' + r.np + ' คน'; /* ข้อความที่ผ่าน Google ไม่มีชื่อคน เบอร์โทร พิกัด */
/* เหตุการณ์จากเครื่องหน้างาน เรียงตามที่กด (ค้างส่งได้หลายรายการ แม้ออก–กลับหลายรอบ): คิดในหน่วยความจำแล้วเขียนรอบเดียว · ไม่โยนข้อผิดพลาดของรายการ ไม่งั้นคิวในเครื่องค้างตลอด
   m.b = k ของรอบที่กด · nw = เวลาของเครื่องตอนส่ง (นาฬิกาเครื่องเพี้ยนเกิน 2 นาที = ชดเชยให้) */
async function qbQ(db, U, T, b, h, now, px) {
  const q = b.q.slice(0, 12).filter(m => m && /^[a-z0-9]{8,24}$/.test(m.k || '') && ['go', 'ok', 'ext', 'back'].includes(m.act)); if (!q.length) return 0;
  const n = await sqOne(db.prepare('SELECT COUNT(*) AS n FROM qcbl WHERE u = ? AND ts > ?').bind(U.u, now - 36e5)); if (n.n >= 120) throw sqErr('ส่งข้อมูลถี่เกินไป กรุณารอสักครู่', 429);
  const had = new Set((await qcAll(db.prepare('SELECT k FROM qcbl WHERE k IN (' + q.map(() => '?').join(',') + ')').bind(...q.map(m => h + ':' + m.k)))).map(x => x.k)), df = Number.isFinite(+b.nw) && b.nw ? now - +b.nw : 0, off = Math.abs(df) > 12e4 ? df : 0;
  let r = await sqOne(db.prepare('SELECT * FROM qcb WHERE u = ? AND st = 0').bind(U.u)), dup = 0; const W = new Map(), L = [], al = r && r.na > 0 ? r : null, mk = (r, nw) => { if (!W.has(r.id)) W.set(r.id, { r, nw }) };
  for (const m of q) { const k = h + ':' + m.k; if (had.has(k)) continue; had.add(k);
    const t = Math.min(now, num(+m.t + off, now - 7 * 864e5, now + 3e5, 0) ?? now), t1 = m.t1 == null ? null : num(+m.t1 + off, t + 6e4, now + QB_FAR, 0); let la = m.la == null ? null : num(m.la, 5, 21, 6), lo = m.lo == null ? null : num(m.lo, 97, 106, 6); if (la == null || lo == null) la = lo = null;
    if (m.act === 'go') { if (r) { dup = 1; continue }
      r = { id: rid(), k: m.k, u: U.u, d: qcD(U), o: U.ou && T.all().has(U.ou) ? U.ou : '', up: 0, n: txt(m.n, 80).trim() || 'ไม่ได้ระบุสถานที่', p: txt(m.p, 200).trim(), np: num(m.np, 1, 99, 0) || 1, ph: txt(m.ph, 24).replace(/[^\d+\- ]/g, '').trim(), t0: t, t1: t1 ?? t + 4 * 36e5, te: t, tl: t, la, lo, lt: la == null ? 0 : t, la0: la, lo0: lo, j: qcGeo(m.j), st: 0, tc: 0, bbu: '', bbd: '', na: 0, rm: 0, aku: '', akd: '', akt: 0, tu: now }; mk(r, 1) }
    else { if (!r || m.b && m.b !== r.k) continue; mk(r, 0); r.tl = Math.max(r.tl, t); if (la != null && t >= r.lt) Object.assign(r, { la, lo, lt: t });
      if (m.act === 'back') Object.assign(r, { st: 1, tc: t, ph: '' });
      else { const x = t1 ?? (t >= r.t1 ? t + 36e5 : null); if (x != null && t >= r.te) Object.assign(r, { t1: x, te: t, na: 0, rm: 0, aku: '', akd: '', akt: 0 }) } } /* รายงานตัวหลังเลยเวลาโดยไม่บอกเวลาใหม่ = ให้อีก 1 ชม. · เวลาที่ศูนย์เพิ่งตั้งใหม่กว่าไม่ถูกทับ */
    L.push(qbLog(db, r.id, m.act, U, t, now, t1 != null && m.act !== 'back' ? String(t1) : '', k, la, lo)); if (r.st) r = null }
  if (!L.length) return dup; const C = ['k', 'u', 'd', 'o', 'up', 'n', 'p', 'np', 'ph', 't0', 't1', 'te', 'tl', 'la', 'lo', 'lt', 'la0', 'lo0', 'j', 'st', 'tc', 'bbu', 'bbd', 'na', 'rm', 'aku', 'akd', 'akt', 'tu'], Y = ['ph', 't1', 'te', 'tl', 'la', 'lo', 'lt', 'st', 'tc', 'na', 'rm', 'aku', 'akd', 'akt'];
  await db.batch([...[...W.values()].map(({ r, nw }) => nw ? db.prepare('INSERT OR IGNORE INTO qcb (id, ' + C.join(', ') + ') VALUES (?' + ', ?'.repeat(C.length) + ')').bind(r.id, ...C.map(c => r[c])) : db.prepare('UPDATE qcb SET ' + Y.map(c => c + ' = ?').join(', ') + ', tu = MAX(tu + 1, ?) WHERE id = ? AND st = 0').bind(...Y.map(c => r[c]), now, r.id)), ...L]);
  if (al && (al.st || !al.na)) px.push({ ...qbTo(al), not: U.u, t: al.st ? 'กลับถึงแล้ว' : 'รายงานตัวแล้ว ปลอดภัยดี', b: qbN(al) + (al.st ? '' : ' · นัดกลับใหม่ ' + qbHm(al.t1)) }); return dup; /* เคยเตือนศูนย์ไปแล้ว ต้องบอกว่าไม่ต้องตามแล้ว */
}
/* เตือนตามเวลา: เรียกจาก GET /flags (ทุกรอบ build ~5 นาที) และ /desk/c ของศูนย์ (~30 วิ) · UPDATE … RETURNING = รอบที่ชนกันส่งแจ้งเตือนครั้งเดียว · mx จำกัดจำนวนต่อรอบ (50 คำสั่งต่อคำขอ) */
async function qbSweep(db, now, px, T, mx = 8) {
  const R = await qcAll(db.prepare('SELECT * FROM qcb WHERE st = 0 AND t1 < ? AND na < ' + QB_TOP + ' AND (t1 <= ? OR rm = 0) ORDER BY t1 DESC LIMIT 80').bind(now + QB_PRE, now)); let n = 0, D = null;
  for (const r of R) { const l = now - r.t1, s = qbStage(l), claim = (set, w, ...a) => sqOne(db.prepare('UPDATE qcb SET ' + set + ' WHERE id = ? AND st = 0 AND t1 = ? AND ' + w + ' RETURNING id').bind(...a, r.id, r.t1));
    if (l < 0) { if (r.t1 - r.te < 2 * QB_PRE) continue; if (++n > mx) break; if (await claim('rm = 1', 'rm = 0')) px.push({ to: [r.u], t: 'อีก ' + Math.max(1, Math.round(-l / 6e4)) + ' นาทีถึงเวลานัดกลับ', b: r.n, id: 'back', c: r.id }); continue }
    if (s <= r.na) continue; if (++n > mx) break; if (!D) D = await qcAll(db.prepare('SELECT u FROM qcd WHERE t > ?').bind(now - QC_ON));
    const mute = r.akt && now - r.akt < QB_AK, up = r.o && !r.up && (!T.all().has(r.o) || !mute && (s >= 3 || !D.some(x => T.ou(x.u) === r.o))); /* หน่วยงานไม่มีคนเฝ้าตอนถึงเวลา หรือเลย 30 นาทียังไม่มีใครตาม = สบอ.1 เห็นและได้รับเตือนด้วย */
    if (!await claim('na = ?, up = ?, tu = MAX(tu + 1, ?)', 'na = ' + r.na, s, up ? now : r.up, now)) continue; if (up) r.up = now;
    if (s <= 3 || up) await db.batch([...(s <= 3 ? [qbLog(db, r.id, 'a', QC_BOT, now, now, String(s), 'a' + s + ':' + r.id + ':' + r.t1)] : []), ...(up ? [qbLog(db, r.id, 'upa', QC_BOT, now, now, '', 'upa:' + r.id)] : [])]);
    if (s === 1) px.push({ to: [r.u], t: 'ถึงเวลานัดกลับแล้ว', b: 'กดรายงานตัว เลื่อนเวลา หรือกลับถึงแล้ว ไม่งั้นศูนย์จะติดต่อหา', id: 'back', c: r.id });
    if (!mute) px.push({ ...qbTo(r), t: s === 1 ? 'ถึงเวลานัดกลับ ยังไม่รายงานตัว' : 'เลยเวลานัดกลับ ' + (l < 36e5 ? Math.round(l / 6e4) + ' นาที' : Math.floor(l / 36e5) + ' ชม.'), b: qbN(r) }) }
}
/* เรื่องเดี่ยวที่เห็นเต็ม + ห้องที่เห็นร่วม */
const qcVis = (U, t) => `(${qcS(U, t)} OR substr(${t}.u, 1, 1) = '#' AND ${qcL(U, t)})`;
async function desk(req, env, U, P, m, url, now = Date.now(), M = null, px = []) {
  if (!U) throw sqErr('กรุณาเข้าสู่ระบบ', 401);
  if (!env.DB) throw sqErr('ยังไม่ได้ผูกฐาน D1 ชื่อ DB กับ Worker นี้', 503);
  const db = env.DB, [, r1, r2] = P, G = k => url.searchParams.get(k); await sqInit(db); await qcInit(db);
  let b = null; if (m === 'POST') { const t = await req.text(); if (t.length > QC_PIC + 32 * 1024) throw sqErr('ภาพหรือข้อความใหญ่เกินไป', 413); try { b = JSON.parse(t) || {} } catch { b = {} } } else if (m !== 'GET') throw sqErr('ไม่รองรับ', 405);
  const v = b || { c: G('c'), ci: G('ci'), s: G('s'), h: G('h'), w: G('w') }, int = x => Math.max(0, Math.floor(+x || 0)), h = await sha('qc|' + U.u, 10), O = b ? qcQ(b.q, h, now) : [];
  const T = qcStaff(env, M), duty = async () => { const R = await qcAll(db.prepare('SELECT u, d FROM qcd WHERE t > ? ORDER BY d').bind(now - QC_ON)); return (o, up) => R.filter(r => o && T.ou(r.u) === o || (!o || up) && T.dk(r.u)).map(r => r.d) };
  if (O.length) { const c = await sqOne(db.prepare('SELECT COUNT(*) AS n FROM qcm WHERE u = ? AND ts > ?').bind(U.u, now - 36e5)); if (c.n >= QC_HR) throw sqErr('ส่งข้อความถี่เกินไป กรุณารอสักครู่', 429) }

  if (r1 === 'w' && !r2 && m === 'GET') { /* ถามค้าง: 1 รอบ = 1 คำสั่ง SQL อ่าน ≤ ~10 แถว (MAX(n) ใช้ดัชนี) · ฟรีจำกัด 50 คำสั่งต่อคำขอ → 16 รอบ */
    const own = G('f') ? await qcMine(db, U.u) : null, dk = !!(qcCt(U) && G('d')), c = dk ? txt(G('c'), 40) : '', a = own ? own.id : '';
    const st = db.prepare("SELECT " + (dk ? "(SELECT MAX(tu) FROM qcj) AS jd, (SELECT MAX(tu) FROM qcb) AS bd, (SELECT MAX(n) FROM qcm) AS n, (SELECT rf FROM qct WHERE id = ?1) AS r, (SELECT SUM(q.ak) || '.' || SUM(t.rf) FROM qcg q JOIN qct t ON t.id = q.c WHERE q.g = ?1) AS k, " : '')
      + (G('f') ? "(SELECT COUNT(*) || '.' || MAX(j.tu) FROM qcja y JOIN qcj j ON j.id = y.j WHERE y.u = ?3 AND j.st < 2) AS jf, (SELECT tu || '.' || st FROM qcb WHERE u = ?3 ORDER BY t0 DESC LIMIT 1) AS bf, " : '') + "(SELECT MAX(n) FROM qcm WHERE c = ?2) AS a, (SELECT st || '.' || rc || '.' || ty FROM qct WHERE id = ?2) AS b, (SELECT MAX(n) FROM qcm WHERE c = (SELECT g FROM qcg WHERE c = ?2)) AS e, (SELECT rc FROM qct WHERE id = (SELECT g FROM qcg WHERE c = ?2)) AS f, ?1 AS i").bind(...(G('f') ? [c, a, U.u] : [c, a]));
    const sig = async () => { const r = await sqOne(st); return [r.i, a, r.n, r.r, r.k, r.a, r.b, r.e, r.f, r.jd, r.jf, r.bd, r.bf].map(x => x == null ? '' : x).join('_') }, k0 = G('k') || '';
    let k = await sig(); for (let i = 0; i < QC_WN && k === k0; i++) { await new Promise(z => setTimeout(z, QC_WS)); k = await sig() }
    return { k } }
  if (r1 === 'me' && !r2) { /* หน้างาน: เรื่องล่าสุดของฉัน */
    if (b && b.del) await db.prepare('INSERT OR IGNORE INTO qcx (c) SELECT id FROM qct WHERE u = ? AND st = 2').bind(U.u).run(); /* ทุกเรื่องที่ปิดแล้ว ไม่งั้นเรื่องเก่ากว่าจะโผล่แทน */
    const mine = () => qcMine(db, U.u), on = await duty(), to = U.ou && T.all().has(U.ou) ? U.ou : '', alone = to && !on(to, 0).length; let r = await mine(); /* หน่วยงานที่ยังไม่มีเจ้าหน้าที่ศูนย์ = ถึง สบอ.1 ตามเดิม · ไม่มีคนเฝ้า = ถึงทั้งสองศูนย์ */
    let vs = r && r.sc ? await qcAll(db.prepare('SELECT u, d FROM qcv WHERE c = ?').bind(r.id)) : []; if (r && r.sc && r.st < 2) { vs = vs.filter(x => T.ok(x.u) && (T.dk(x.u) || T.ou(x.u))); /* ไม่เหลือเจ้าหน้าที่ที่เห็นเรื่องนี้แล้ว → ปิดให้ ไม่งั้นแจ้งเรื่องใหม่ไม่ได้ */ if (!vs.length) { await db.batch([qcSys(db, r.id, 'done', QC_BOT, now, '< 2'), db.prepare('UPDATE qct SET st = 2, tu = ? WHERE id = ?').bind(now, r.id), db.prepare('DELETE FROM qcg WHERE c = ?').bind(r.id)]); r = await mine() } }
    if (O.length) { /* ส่งซ้ำ (คำตอบรอบก่อนหาย) = ไม่เปิดเรื่องใหม่ */
      const had = new Set((await qcAll(db.prepare('SELECT k FROM qcm WHERE k IN (' + O.map(() => '?').join(',') + ')').bind(...O.map(x => x.k)))).map(x => x.k)), N = O.filter(x => !had.has(x.k)), tn = txt(b.tn, 40).trim();
      if (N.length) {
        if (!r || r.st === 2) { await db.prepare('INSERT OR IGNORE INTO qct (id, u, d, tn, t0, tu, o, ty) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(rid(), U.u, qcD(U), tn, now, now, to, qcTy(b.ty)).run(); r = await mine() }
        const rm = await qcRoomOf(db, r.id), G = rm && rm.st < 2 ? N.filter(x => x.g === rm.g) : [] /* ใส่ c ให้แจ้งเตือนที่เปิดเป็น me เสมอ (qcHush) */, V = N.filter(x => !G.includes(x)); /* พิมพ์ไว้ก่อนรู้ว่าเข้าห้อง = ถึงศูนย์เท่านั้น */
        await db.batch([...(V.length ? qcPut(db, r.id, 0, U, V, now) : []), ...(G.length ? qcPut(db, rm.g, 0, U, G, now, r.id) : []), db.prepare("UPDATE qct SET tn = ? WHERE id = ? AND ? <> ''").bind(tn, r.id, tn), db.prepare('UPDATE qct SET d = ? WHERE id = ?').bind(qcD(U), r.id), ...(alone && r.o && !r.up && r.st === 0 && r.t0 === now ? qcUp(db, r.id, QC_BOT, now, 'up:auto').slice(0, 2) : [])]); r = await mine();
        const z = rm && rm.st < 2 ? rm : r, ce = { bu: z.bu, o: z.o, up: z.up, ua: z.ua };
        if (V.length) px.push({ ...ce, not: U.u, t: r.st === 0 && r.t0 === now ? 'เรื่องใหม่จากหน้างาน' + (r.ty ? ' · ' + QC_TY[r.ty] : '') : 'ข้อความใหม่จากหน้างาน', b: puTxt(V), id: rm && rm.st < 2 ? rm.g : r.id });
        if (G.length) px.push({ ...ce, not: U.u, t: 'ข้อความใหม่จากหน้างาน', b: puTxt(G), id: rm.g }, { to: (await qcMem(db, rm.g)).map(x => x.u), not: U.u, t: 'ข้อความใหม่ในห้องเหตุการณ์', b: puTxt(G), id: 'me', c: rm.g }) } }
    if (r && r.st < 2 && b && b.ty != null && qcTy(b.ty) && qcTy(b.ty) !== r.ty) { await db.prepare('UPDATE qct SET ty = ? WHERE id = ? AND st < 2').bind(qcTy(b.ty), r.id).run(); r.ty = qcTy(b.ty) }
    let rm = r && await qcRoomOf(db, r.id); const J = await qcjMe(db, U.u); if (!(r && r.st < 2 && rm)) for (const j of J) if (j.st === 1 && j.ak >= 0 && !j.jn && (!r || r.st === 2 || r.o === j.o) && (await qcjIn(db, j, now, U.u)).length) { j.jn = 1; r = await mine(); rm = await qcRoomOf(db, r.id); break } /* ภารกิจเริ่มไปแล้วตอนเราติดเรื่องอื่น */
    const ci = r && r.id + (rm ? '.' + rm.g : '');
    if (rm && (now - rm.ts > QC_BEAT || b && int(b.ak) > rm.ak)) {
      if (b && int(b.ak) > rm.ak) b.ak = Math.min(int(b.ak), (await sqOne(db.prepare('SELECT MAX(n) AS n FROM qcm'))).n || 0); /* รับทราบล่วงหน้าคำสั่งที่ยังไม่มีไม่ได้ */
      await db.prepare('UPDATE qcg SET ts = ?, ak = MAX(ak, ?) WHERE c = ?').bind(now, b ? int(b.ak) : 0, r.id).run(); if (b && int(b.ak) > rm.ak) await db.prepare('INSERT OR IGNORE INTO qca (c, n, t) VALUES (?, ?, ?)').bind(r.id, int(b.ak), now).run(); rm.ak = Math.max(rm.ak, b ? int(b.ak) : 0) }
    if (r && b && (b.ci === r.id || b.ci === ci) && int(b.rd) > r.rf) { await db.prepare('UPDATE qct SET rf = MAX(rf, ?) WHERE id = ?').bind(int(b.rd), r.id).run(); r.rf = int(b.rd) }
    const w2 = int(v.w) >= 2, s = r && (v.ci === ci || !w2 && v.ci === r.id) ? int(v.s) : 0, mem = rm ? await qcMem(db, rm.g) : [], V = rm && rm.st < 2 ? (await qcLive(db, now, rm.g)).get(rm.g) : null, M = !r ? [] : rm ? await qcRms(db, rm.g, mem, s, r.id) : await qcMs(db, r.id, s);
    const dn = r && r.st < 2 ? r.sc ? on(r.o, 1).filter(d => vs.some(x => x.d === d)) : on(r.o, r.up) : on(to, alone); /* du = จำนวนคนเฝ้า · dn = ชื่อ (หน้างานเห็นว่ากำลังคุยกับใคร) */
    return { now, pu: env.FCM_SA ? 1 : 0, dl: 1, ty: 1, jb: 1, bk: 1, B: await qbMine(db, U.u, now), J: J.map(j => ({ ...qcjPub(j), ak: j.ak, jn: j.jn, np: j.np })), du: dn.length, dn: dn.slice(0, 30), o: to, c: r && { sc: r.sc, vs: vs.map(x => x.d), o: r.o, up: r.up ? 1 : 0, ty: r.ty, id: r.id, ci, st: r.st, by: r.bd, t0: r.t0, rf: r.rf, rc: Math.max(r.rc, rm ? rm.rc : 0), g: rm ? { id: rm.g, n: rm.n, ty: rm.ty, st: rm.st, ak: rm.ak, tm: V ? { id: V.id, x: V.x } : null, m: mem.map(x => qcPos(x, V, x.u)).map(x => [x.c, x.d, x.la, x.lo, x.lt, x.lv || null]) } : null }, m: w2 ? qcW3(M, v.w, 1, 4) : qcOld(M, r && r.id), s: M.length ? M[M.length - 1][0] : s };
  }
  if (r1 === 'b' && !r2 && b && Array.isArray(b.q)) { const dup = await qbQ(db, U, T, b, h, now, px); return { now, dup, B: await qbMine(db, U.u, now) } } /* นัดเวลากลับ: หน้างาน */
  if (r1 === 'push' && !r2 && b) { /* PU เปิด/ปิดแจ้งเตือนของเครื่องนี้ · test = ส่งจริง 1 ครั้งให้รู้ผลทันที */
    const t = txt(b.t, 500); if (!/^[\w:.-]{20,499}$/.test(t)) throw sqErr('รหัสเครื่องไม่ถูกต้อง');
    if (!b.on) { await db.prepare('DELETE FROM qck WHERE t = ?').bind(t).run(); return { ok: true, on: 0 } }
    const sa = fbSa(env); if (!sa) throw sqErr('ผู้ดูแลยังไม่ได้ตั้งค่าแจ้งเตือนเข้าแอป (Secret FCM_SA ของ Worker)', 503);
    if (b.test) { const e = await fbSend(sa, t, { ...puMsg('เปิดแจ้งเตือนแชทแล้ว', 'me', 'test'), b: 'ต่อไปเมื่อมีข้อความใหม่ จะแจ้งแบบนี้แม้ปิดแอปอยู่' }, now); if (e) throw sqErr(e === 'gone' ? 'Firebase ไม่รู้จักเครื่องนี้ — ปิดแล้วเปิดแอปใหม่ แล้วลองอีกครั้ง' : 'ส่งแจ้งเตือนไม่สำเร็จ: ' + e, 502) }
    const v = U.root ? await rootV(env, M) : M.users[U.u].v;
    await db.batch([db.prepare('INSERT INTO qck (t, u, v, ts) VALUES (?, ?, ?, ?) ON CONFLICT (t) DO UPDATE SET u = excluded.u, v = excluded.v, ts = excluded.ts').bind(t, U.u, v, now),
      db.prepare('DELETE FROM qck WHERE u = ? AND t NOT IN (SELECT t FROM qck WHERE u = ? ORDER BY ts DESC LIMIT ?)').bind(U.u, U.u, PU_DEV)]);
    return { ok: true, on: 1 } }
  if (r1 === 'p' && r2 && m === 'GET') { /* ภาพ: ผู้แจ้งหรือศูนย์ */
    const r = await sqOne(db.prepare("SELECT qcp.b, qct.u, qct.o, qct.up, " + (qcCt(U) ? qcSx(U, 'qct') : 'qct.sc') + ", substr(qct.u, 1, 1) = '#' AS k, qcm.c, (SELECT n0 FROM qcg WHERE c = qct.id) AS n0 FROM qcm JOIN qcp ON qcp.k = qcm.k JOIN qct ON qct.id = qcm.c WHERE qcm.n = ?").bind(int(r2)));
    if (!r || !(r.u === U.u || qcCt(U) && (qcSv(U, r) || (r.k || r.n0 != null && int(r2) > r.n0) && await sqOne(db.prepare('SELECT t.id FROM qct t WHERE t.id = ? AND ' + qcL(U, 't')).bind(r.c))) || await sqOne(db.prepare('SELECT c FROM qcg WHERE g = ? AND u = ?').bind(r.c, U.u)))) throw sqErr('ไม่พบภาพ', 404); return { b: r.b };
  }
  if (r1 === 'j' && !r2 && b && ['ak', 'go'].includes(b.act)) { /* หน้างาน: รับทราบ/ไปไม่ได้ · เริ่มภารกิจ (ผู้ที่รับทราบแล้ว หรือศูนย์ที่เห็นภารกิจ) */
    const J = await sqOne(db.prepare('SELECT * FROM qcj WHERE id = ?').bind(txt(b.j, 40))), a = J && await sqOne(db.prepare('SELECT ak FROM qcja WHERE j = ? AND u = ?').bind(J.id, U.u)), c = J && qcCt(U) && await sqOne(db.prepare('SELECT id FROM qcj j WHERE id = ? AND ' + qcJv(U, 'j')).bind(J.id)); if (!J || !a && !c) throw sqErr('ไม่พบภารกิจนี้', 404);
    if (J.st > 1) throw sqErr(J.st === 3 ? 'ภารกิจนี้ยกเลิกแล้ว' : 'ภารกิจนี้จบแล้ว', 409);
    if (b.act === 'ak') { if (!a) throw sqErr('คุณไม่ได้อยู่ในภารกิจนี้', 403); const no = b.v === -1; if (no && J.st) throw sqErr('ภารกิจเริ่มแล้ว — แจ้งศูนย์ในแชท', 409); const x = txt(b.no, 120).trim(); if (no && !x) throw sqErr('กรุณาบอกเหตุผล');
      await db.batch([db.prepare('UPDATE qcja SET ak = ?, no = ? WHERE j = ? AND u = ?').bind(no ? -1 : 1, no ? x : '', J.id, U.u), db.prepare('UPDATE qcj SET tu = MAX(tu + 1, ?) WHERE id = ?').bind(now, J.id)]); if (no) px.push({ to: [J.u], not: U.u, t: 'มีคนไปภารกิจไม่ได้', b: J.n, id: 'job', c: J.id }) }
    else { if (!c && a.ak !== 1) throw sqErr('กดรับทราบก่อน แล้วจึงเริ่มภารกิจ', 409); if (J.st) return { ok: true, g: J.g }; return { ok: true, g: (await qcjGo(db, J, now, px, U)).g } }
    return { ok: true } }
  if (!qcCt(U)) throw sqErr('เฉพาะเจ้าหน้าที่ศูนย์', 403);
  if (r1 === 'v' && r2 && m === 'GET') { const r = await qcGate(db, U, r2); if (!qcSv(U, r)) throw sqErr('ไม่พบเรื่องนี้', 404); const V = new Set((await qcAll(db.prepare('SELECT u FROM qcv WHERE c = ?').bind(r.id))).map(x => x.u)); return { sc: r.sc, p: (await qcStf(T, await qcOs(db, r))).map(x => [x.h, x.d, r.sc ? V.has(x.u) ? 1 : 0 : x.u === U.u ? 1 : 0, x.k, x.u === U.u ? 1 : 0]) } }
  if (r1 === 'r' && !r2 && m === 'GET') { /* สรุปรายเดือน + 12 เดือนย้อนหลังสำหรับหาจุดเกิดซ้ำ · E = ทุกเหตุการณ์ใน 12 เดือน (หน้าเว็บแยกเดือนจากเวลาเอง) ไม่มีชื่อหรือข้อความ · O = ของหน่วยงานที่ไม่ได้ส่งต่อ: จำนวนเท่านั้น */
    const mm = /^(20\d\d)-(0[1-9]|1[0-2])$/.exec(G('m') || ''); if (!mm) throw sqErr('เดือนไม่ถูกต้อง'); const y = +mm[1], mo = +mm[2], t1 = Date.UTC(y, mo, 1) - 252e5, t0 = Date.UTC(y, mo - 1, 1) - 252e5, ta = Date.UTC(y - 1, mo, 1) - 252e5;
    const own = '(' + [U.dk && "o = '' OR up > 0", U.dh && `o = '${U.ou}'`].filter(Boolean).join(' OR ') + ')', A = '(' + QC_EV + ' AND t.t0 >= ?1 AND t.t0 < ?2 UNION ALL ' + QC_JV + " AND j.t0 >= ?1 AND j.t0 < ?2 UNION ALL SELECT id, k, o, up, ty, t0, la, lo, du, np FROM qcz WHERE t0 >= ?1 AND t0 < ?2 AND id NOT IN (SELECT id FROM qct) AND id NOT IN (SELECT id FROM qcj))";
    const E = await qcAll(db.prepare('SELECT k, o, ty, t0, la, lo, du, np FROM ' + A + ' WHERE ' + own + ' ORDER BY t0 DESC LIMIT 5000').bind(ta, t1)), O = U.dk ? await qcAll(db.prepare('SELECT o, k, ty, COUNT(*) AS n FROM ' + A + " WHERE o <> '' AND up = 0" + (U.dh ? ` AND o <> '${U.ou}'` : '') + ' GROUP BY o, k, ty ORDER BY o').bind(t0, t1)) : [];
    const S = await sqOne(db.prepare('SELECT (SELECT COUNT(*) FROM qct t WHERE t.sc = 1 AND t.t0 >= ?1 AND t.t0 < ?2 AND t.id NOT IN (SELECT c FROM qcg) AND t.id IN (SELECT c FROM qcv WHERE u = ?3)) AS n').bind(t0, t1, U.u));
    return { now, t0, t1, E: E.map(r => [r.k, r.o, r.ty, r.t0, r.la, r.lo, r.du, r.np]), O: O.map(r => [r.o, r.k, r.ty, r.n]), sc: S.n, cut: E.length >= 5000 ? 1 : 0 } }
  if (r1 === 'b') { /* นัดเวลากลับ: ศูนย์ — GET รายการ · GET /<id> เส้นทาง+ประวัติ · POST {b,act:ak|ext|back|up,t1,x: tel|radio} */
    const one = async id => { const r = await sqOne(db.prepare('SELECT * FROM qcb b WHERE id = ? AND ' + qbV(U, 'b')).bind(txt(id, 40))); if (!r) throw sqErr('ไม่พบรายการนี้', 404); return r };
    if (r2 && m === 'GET') { const r = await one(r2); return { now, r: { ...qbPub(r), j: r.j ? JSON.parse(r.j) : null }, l: (await qcAll(db.prepare('SELECT t, act, d, x FROM qcbl WHERE b = ? ORDER BY t DESC, rowid DESC LIMIT 60').bind(r.id))).reverse().map(x => [x.t, x.act, x.d, x.x]) } }
    if (b) { const r = await one(b.b), by = qcD(U), x = b.x === 'radio' ? 'radio' : 'tel', put = async (set, a, act, lx) => { if (r.st || !await sqOne(db.prepare('UPDATE qcb SET ' + set + ', tu = MAX(tu + 1, ?) WHERE id = ? AND st = 0 RETURNING id').bind(...a, now, r.id))) throw sqErr('รายการนี้ปิดไปแล้ว', 409); await qbLog(db, r.id, act, U, now, now, lx).run() };
      if (b.act === 'ak') await put('aku = ?, akd = ?, akt = ?', [U.u, by, now], 'ak');
      else if (b.act === 'ext') { const t1 = num(b.t1, now + 6e4, now + QB_FAR, 0); if (t1 == null) throw sqErr('เวลานัดกลับใหม่ต้องอยู่หลังเวลานี้ และไม่เกิน 15 วัน'); await put("t1 = ?, te = ?, tl = ?, na = 0, rm = 0, aku = '', akd = '', akt = 0", [t1, now, now], 'cext', x + '|' + t1); px.push({ to: [r.u], not: U.u, t: 'ศูนย์ตั้งเวลานัดกลับใหม่เป็น ' + qbHm(t1), b: r.n, id: 'back', c: r.id }) }
      else if (b.act === 'back') { await put("st = 1, tc = ?, bbu = ?, bbd = ?, ph = ''", [now, U.u, by], 'cback', x); px.push({ to: [r.u], not: U.u, t: 'ศูนย์บันทึกว่าคุณกลับถึงแล้ว', b: r.n, id: 'back', c: r.id }) }
      else if (b.act === 'up') { if (!(U.dh && r.o && r.o === U.ou)) throw sqErr('ส่งต่อได้เฉพาะรายการของหน่วยงานตัวเอง', 403); if (!r.up) { await put('up = ?', [now], 'up'); px.push({ ...qbTo(r), o: '', up: 0, not: U.u, t: 'หน่วยงานขอให้ช่วยตามคนที่ยังไม่กลับ', b: qbN(r) }) } }
      else throw sqErr('ไม่รู้จักคำสั่ง') }
    const d0 = Math.floor((now + 252e5) / 864e5) * 864e5 - 252e5, L = await qcAll(db.prepare('SELECT * FROM qcb b WHERE (st = 0 OR st = 1 AND tc >= ?) AND ' + qbV(U, 'b') + ' ORDER BY st, t1 LIMIT 200').bind(d0)), out = { now, L: L.map(qbPub) };
    if (U.dk) out.ov = (await qcAll(db.prepare("SELECT o, COUNT(*) AS a, SUM(t1 <= ?) AS b FROM qcb WHERE st = 0 AND o <> '' AND up = 0" + (U.dh ? ` AND o <> '${U.ou}'` : '') + ' GROUP BY o ORDER BY o').bind(now))).map(r => [r.o, r.a, r.b]);
    return out }
  if (r1 === 'j' && !r2) { /* กระดานภารกิจของศูนย์ */
    const id = b ? txt(b.j, 40) : '', one = async () => { const r = await sqOne(db.prepare('SELECT * FROM qcj j WHERE id = ? AND ' + qcJv(U, 'j')).bind(id)); if (!r) throw sqErr('ไม่พบภารกิจนี้', 404); return r };
    const pool = async () => T.usr().filter(([u, r]) => U.dk || T.ou(U.u) && qcO(r.o) === U.ou), pick = async L => { const H = new Set((Array.isArray(L) ? L : []).map(x => txt(x, 20))), R = []; for (const [u, r] of await pool()) if (H.has(await qcHu(u))) R.push([u, qcD(r)]); if (R.length > QC_RM) throw sqErr('ภารกิจละไม่เกิน ' + QC_RM + ' คน'); return R };
    const ins = (j, R) => db.prepare('INSERT OR IGNORE INTO qcja (j, u, d) VALUES ' + R.map(() => '(?, ?, ?)').join(', ')).bind(...R.flatMap(([u, d]) => [j, u, d])), put = (j, R) => { const Q = []; for (let i = 0; i < R.length; i += 30) Q.push(ins(j, R.slice(i, i + 30))); return Q }; let nj = '';
    if (b && b.act === 'new') {
      if (!Object.hasOwn(QC_JT, b.ty)) throw sqErr('กรุณาเลือกประเภทภารกิจ'); const n = txt(b.n, 60).trim(); if (!n) throw sqErr('กรุณาตั้งชื่อภารกิจ'); const t1 = num(b.t1, now - 864e5, now + 60 * 864e5, 0), t2 = num(b.t2, now - 864e5, now + 75 * 864e5, 0); if (t1 == null || t2 == null || t2 <= t1) throw sqErr('เวลาเริ่มและเวลาจบไม่ถูกต้อง');
      const o = U.dh && !(U.dk && b.o === '') ? U.ou : '', c = await sqOne(db.prepare('SELECT COUNT(*) AS n FROM qcj WHERE st < 2 AND o = ?').bind(o)); if (c.n >= QJ_OPEN) throw sqErr('มีภารกิจที่ยังไม่จบ ' + QJ_OPEN + ' ภารกิจแล้ว — จบหรือยกเลิกภารกิจเดิมก่อน', 409);
      const R = await pick(b.m); if (!R.length) throw sqErr('กรุณาเลือกผู้ปฏิบัติงานอย่างน้อย 1 คน'); const j = qcGeo(b.g), p = j ? JSON.parse(j).p : null; let la = b.la == null ? null : num(b.la, 5, 21, 6), lo = b.lo == null ? null : num(b.lo, 97, 106, 6); if (p) { la = +(p.reduce((s, q) => s + q[1], 0) / p.length).toFixed(6); lo = +(p.reduce((s, q) => s + q[0], 0) / p.length).toFixed(6) } if (la == null || lo == null) la = lo = null;
      const k = /^[a-f0-9]{16}$/.test(b.k || '') ? b.k : rid(), J = { id: k, o, ty: b.ty, n, t1, t2, x: txt(b.x, 500).trim(), j, la, lo, u: U.u, d: qcD(U), sc: b.sc ? 1 : 0 }; nj = k; const had = await sqOne(db.prepare('SELECT u FROM qcj WHERE id = ?').bind(k)); if (had && had.u !== U.u) throw sqErr('รหัสภารกิจซ้ำ ลองใหม่', 409); /* k จากหน้าเว็บ = กดซ้ำ/สัญญาณหลุดแล้วส่งใหม่ ไม่เกิดภารกิจซ้ำ */
      if (!had) { await db.batch([db.prepare('INSERT INTO qcj (id, o, ty, n, t1, t2, x, j, la, lo, u, d, tc, tu, sc) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(J.id, o, J.ty, n, t1, t2, J.x, j, la, lo, J.u, J.d, now, now, J.sc), ...put(J.id, R)]); await audit(env, U, 'desk-job', { k: 'desk', id: J.id, n: J.sc ? '' : n });
        if (b.go) await qcjGo(db, J, now, px, U); else px.push({ to: R.map(x => x[0]), not: U.u, t: 'ภารกิจใหม่ · ' + QC_JT[J.ty][0], b: n, id: 'job', c: J.id }) } }
    if (b && b.act === 'cancel') { const J = await one(); if (J.st) throw sqErr(J.st === 1 ? 'ภารกิจเริ่มแล้ว — ปิดจากห้องเหตุการณ์' : 'ภารกิจนี้จบไปแล้ว', 409); await db.prepare('UPDATE qcj SET st = 3, tu = ? WHERE id = ? AND st = 0').bind(now, J.id).run(); px.push({ to: (await qcjP(db, [J.id])).filter(a => a.ak >= 0).map(a => a.u), not: U.u, t: 'ยกเลิกภารกิจ', b: J.n, id: 'job', c: J.id }); await audit(env, U, 'desk-jobx', { k: 'desk', id: J.id, n: J.sc ? '' : J.n }) }
    if (b && b.act === 'ppl') { const J = await one(); if (J.st > 1) throw sqErr('ภารกิจนี้จบไปแล้ว', 409); const P = await qcjP(db, [J.id]), R = await pick(b.m), H = new Set(R.map(x => x[0])), W = new Set(P.map(x => x.u)), N = R.filter(x => !W.has(x[0])), X = P.filter(x => !H.has(x.u) && !x.jn); /* เข้าห้องแล้ว = แยกออกจากห้องแทน */
      if (P.length - X.length + N.length > QC_RM) throw sqErr('ภารกิจละไม่เกิน ' + QC_RM + ' คน'); if (P.length - X.length + N.length < 1) throw sqErr('ต้องมีผู้ปฏิบัติงานอย่างน้อย 1 คน');
      await db.batch([...put(J.id, N), ...(X.length ? [db.prepare('DELETE FROM qcja WHERE j = ? AND jn = 0 AND u IN (' + X.map(() => '?').join(',') + ')').bind(J.id, ...X.map(x => x.u))] : []), db.prepare('UPDATE qcj SET tu = MAX(tu + 1, ?) WHERE id = ?').bind(now, J.id)]); if (J.st === 1 && N.length) await qcjIn(db, J, now);
      if (N.length) px.push({ to: N.map(x => x[0]), not: U.u, t: 'ภารกิจใหม่ · ' + QC_JT[J.ty][0], b: J.n, id: J.st ? 'me' : 'job', c: J.id }) }
    const L = await qcAll(db.prepare('SELECT * FROM qcj j WHERE (st < 2 OR tu > ?) AND ' + qcJv(U, 'j') + ' ORDER BY st, t1 LIMIT 90').bind(now - 7 * 864e5)), P = await qcjP(db, L.map(j => j.id)), out = { now, nj, L: await Promise.all(L.map(async j => ({ ...qcjPub(j), P: await Promise.all(P.filter(a => a.j === j.id).map(async a => [await qcHu(a.u), a.d, a.ak, a.no, a.jn])) }))) };
    if (U.dk) out.ov = (await qcAll(db.prepare("SELECT o, SUM(st = 0) AS a, SUM(st = 1) AS b FROM qcj WHERE st < 2 AND sc = 0 AND o <> '' GROUP BY o ORDER BY o"))).map(r => [r.o, r.a, r.b]);
    if (G('p')) { /* คนที่มอบหมายได้ + ติดภารกิจ/ห้องไหนอยู่ (ชื่อภารกิจเฉพาะที่ศูนย์นี้เห็น) */
      const B = new Map((await qcAll(db.prepare("SELECT q.u, CASE WHEN " + qcL(U, 't') + " THEN t.d ELSE '' END AS n FROM qcg q JOIN qct t ON t.id = q.g WHERE t.st < 2"))).map(r => [r.u, r.n])); out.p = (await Promise.all((await pool()).map(async ([u, r]) => [await qcHu(u), qcD(r), B.has(u) ? 1 : 0, B.get(u) || '']))).sort((a, b) => a[1].localeCompare(b[1], 'th')) }
    return out }
  if (r1 === 'x' && m === 'GET') return { m: qcW3(await qcAll(db.prepare('SELECT qct.id AS c, qct.d AS who, qct.tn, qct.st, qct.o, qct.up, qct.ty, qcm.t, qcm.f, qcm.d, qcm.x, qcm.la, qcm.lo, qcm.p FROM qcm JOIN qct ON qct.id = qcm.c WHERE qct.sc = 0 AND ' + qcVis(U, 'qct') + ' ORDER BY qct.t0, qcm.n LIMIT 10000')), url.searchParams.get('w'), 'f', 'x') };
  if (r1 === 's' && r2 && m === 'GET') { /* หน้าสรุปเหตุการณ์: ข้อความทั้งห้อง + เรื่องของทุกคนที่เคยอยู่ในห้อง (pv = คุยส่วนตัวกับศูนย์/ก่อนเข้าห้อง — หน้าเว็บไม่ใส่จนกว่าเจ้าหน้าที่เลือก) */
    const r = await sqOne(db.prepare("SELECT id, d, tn, st, bd, t0, tu, la, lo, o, up, ty, sc, substr(u, 1, 1) = '#' AS k FROM qct WHERE id = ?").bind(r2)); if (!r || !await qcGate(db, U, r2)) throw sqErr('ไม่พบเรื่องนี้', 404);
    const Z = r.k ? await qcAll(db.prepare("SELECT t.id AS c, t.u, t.d, t.t0, t.la, t.lo, COALESCE(q.ak, 0) AS ak, COALESCE(q.lt, 0) AS lt, q.g IS NOT NULL AS i, t.o, t.up, q.n0, " + qcSx(U, 't') + " FROM qct t LEFT JOIN qcg q ON q.c = t.id AND q.g = ?1 WHERE t.id IN (SELECT substr(x, 5) FROM qcm WHERE c = ?1 AND f = 2 AND x LIKE 'add:%') ORDER BY t.t0 LIMIT 90").bind(r.id)) : [], ids = [r.id, ...Z.map(z => z.c)], qs = ids.map(() => '?').join(',');
    const R = await qcAll(db.prepare('SELECT ' + QCF + ', m.ts FROM qcm m WHERE m.c IN (' + qs + ') ORDER BY m.n LIMIT 3000').bind(...ids)), W = new Map(Z.map(z => [z.u, z.c])), X = new Map(), N0 = new Map(Z.filter(z => !qcSv(U, z)).map(z => [z.c, z.n0 == null ? 1 / 0 : z.n0])); /* คนของหน่วยงานอื่นในห้องร่วม: ไม่เอาแชทก่อนเข้าห้อง */
    for (const q of R) if (q.c === r.id && q.f === 2) { const k = /^(add|left):(.+)$/.exec(q.x); if (k) k[1] === 'left' ? X.set(k[2], q.n) : X.delete(k[2]) } /* ออกจากห้องแล้ว = ไม่เอาที่คุยหลังจากนั้น */
    return { now, c: { id: r.id, o: r.o, ty: r.ty, sc: r.sc, d: r.d, tn: r.tn, st: r.st, bd: r.bd, t0: r.t0, tu: r.tu, k: r.k, la: r.la, lo: r.lo }, mem: Z.map(({ u, o, up, n0, sc, sv, ...z }) => z), cut: R.length >= 3000 ? 1 : 0,
      m: qcW3(R, url.searchParams.get('w'), 'f', 'x').filter(q => q.c === r.id || !(q.n > X.get(q.c)) && !(N0.has(q.c) && !(q.n > N0.get(q.c)))).map(q => [q.n, q.f, q.d, q.t, q.ts, q.x, q.la, q.lo, q.ac, q.p, q.c === r.id ? q.f === 0 && r.k ? W.get(q.u) || '' : '' : q.c, q.c === r.id ? 0 : 1, ...(q.j ? [JSON.parse(q.j)] : [])]),
      a: (await qcAll(db.prepare('SELECT c, n, t FROM qca WHERE c IN (' + qs + ') ORDER BY n').bind(...ids))).map(q => [q.c, q.n, q.t]) } }
  if (r1 === 'c' && !r2) {
    if (b && b.du != null) { /* เฝ้าอยู่ = ต้องต่ออายุเรื่อยๆ เงียบเกิน 3 นาทีถือว่าไม่ได้เฝ้า */
      if (b.du) await db.prepare('INSERT INTO qcd (u, d, t) VALUES (?, ?, ?) ON CONFLICT (u) DO UPDATE SET d = excluded.d, t = excluded.t WHERE excluded.t - qcd.t > ?').bind(U.u, qcD(U), now, QC_BEAT).run();
      else await db.prepare('DELETE FROM qcd WHERE u = ?').bind(U.u).run() }
    const Tq = await qcGate(db, U, txt(v.c, 40)), id = Tq ? Tq.id : '', Q = [], ids = b ? [...new Set((Array.isArray(b.m) ? b.m : []).map(x => txt(x, 40)))].slice(0, QC_RM) : []; let nr = '';
    const room = Tq && Tq.k ? Tq : null; if (U.dk) await qcSweep(db, now, px, T); await qbSweep(db, now, px, T, 3);
    if (b && b.act === 'room') { /* รวมหลายเรื่องเป็นห้องเหตุการณ์ */
      const n = txt(b.n, 60).trim(); if (!n) throw sqErr('กรุณาตั้งชื่อเหตุการณ์'); if (Array.isArray(b.m) && new Set(b.m).size > QC_RM) throw sqErr('ห้องละไม่เกิน ' + QC_RM + ' คน — เลือกมา ' + new Set(b.m).size + ' คน'); /* เดิมตัดคนที่เกินออกโดยไม่บอก (29 ธ.ค. 69) */
      const ok = ids.length ? await qcAll(db.prepare("SELECT t.id, t.o, t.ty FROM qct t LEFT JOIN qcg q ON q.c = t.id WHERE t.st < 2 AND q.c IS NULL AND t.sc = 0 AND t.u NOT LIKE '#%' AND " + qcS(U, 't') + " AND t.id IN (" + ids.map(() => '?').join(',') + ')').bind(...ids)) : [];
      if (ok.length < 2) throw sqErr('ต้องเลือกอย่างน้อย 2 เรื่องที่ยังไม่ปิดและยังไม่อยู่ในเหตุการณ์อื่น');
      const Y = [...new Set(ok.map(x => x.ty).filter(Boolean))]; /* ทุกเรื่องที่ระบุไว้เป็นประเภทเดียวกัน = ห้องเป็นประเภทนั้น */
      nr = rid(); await db.prepare("INSERT INTO qct (id, u, d, tn, st, bu, bd, t0, tu, lx, o, ty) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, 'เปิดห้องเหตุการณ์', ?, ?)").bind(nr, '#' + nr, n, n, U.u, qcD(U), now, now, ok.every(x => x.o === ok[0].o) ? ok[0].o : '', Y.length === 1 ? Y[0] : '').run();
      await qcJoin(db, nr, n, ids.filter(i => ok.some(x => x.id === i)), U, now) /* ลำดับคน = ลำดับที่ศูนย์เลือก */; px.push({ to: (await qcMem(db, nr)).map(x => x.u), not: U.u, t: 'ศูนย์รวมคุณเข้าห้องเหตุการณ์', id: 'me', c: nr }); await audit(env, U, 'desk-room', { k: 'desk', id: nr, n }) }
    if (b && id && b.act === 'del') { /* ศูนย์ลบแชทที่ปิดแล้ว = หายจากรายการของเจ้าหน้าที่ทุกคน · ห้อง = ไปทั้งห้อง (ไม่งั้นเรื่องของสมาชิกจะโผล่เป็นเรื่องเดี่ยว) · สมาชิกของห้องลบเดี่ยวไม่ได้ */
      const r = Tq; if (r.sc ? !r.sv : r.o ? !(U.dh && r.o === U.ou) : !U.dk) throw sqErr(!r.o ? 'ห้องร่วมหลายหน่วยงาน ลบได้เฉพาะศูนย์ สบอ.1' : 'เรื่องนี้เป็นของหน่วยงาน — ลบได้เฉพาะเจ้าหน้าที่ศูนย์ของหน่วยงานนั้น', 403); if (r && r.st < 2) throw sqErr('เรื่องนี้ยังไม่ปิด ลบไม่ได้', 409);
      if (r) { await db.prepare('INSERT OR IGNORE INTO qcy (c) SELECT id FROM qct WHERE id = ?1 AND id NOT IN (SELECT c FROM qcg) UNION SELECT c FROM qcg WHERE g = ?1').bind(id).run(); await audit(env, U, 'desk-del', { k: 'desk', id, n: room && !room.sc ? room.d : '' }) } } /* บันทึกชื่อเฉพาะห้อง — เรื่องเดี่ยว d เป็นชื่อคน */
    if (b && room && !room.o && !U.dk && !room.sc && ['done', 'out', 'teamend'].includes(b.act)) throw sqErr('ห้องร่วมหลายหน่วยงาน ปิดหรือแยกคนได้เฉพาะศูนย์ สบอ.1', 403);
    if (b && id && b.act === 'ty') { /* แก้ประเภท — แก้ได้แม้ปิดแล้ว ไม่ต่ออายุ 90 วัน (ไม่แตะ tu) */
      if (!qcSv(U, Tq)) throw sqErr('แก้ประเภทได้เฉพาะศูนย์ที่ดูแลเรื่องนี้', 403); await db.prepare('UPDATE qct SET ty = ? WHERE id = ?').bind(qcTy(b.ty), id).run() }
    if (b && id && b.act === 'sc') { /* ปกปิดเรื่อง/แก้รายชื่อผู้เห็น — ปกปิดแล้วยกเลิกไม่ได้ (หน้างานได้รับแจ้งว่าใครเห็น) */
      if (!qcSv(U, Tq) || !Tq.sc && !(Tq.o ? U.dh && Tq.o === U.ou : U.dk)) throw sqErr('ปกปิดได้เฉพาะศูนย์ที่ดูแลเรื่องนี้', 403); if (Tq.st === 2) throw sqErr('เรื่องนี้ปิดแล้ว', 409);
      if (!room && await sqOne(db.prepare('SELECT g FROM qcg WHERE c = ?').bind(id))) throw sqErr('เรื่องนี้อยู่ในห้องเหตุการณ์ — ปกปิดจากห้อง', 409);
      const S = await qcStf(T, await qcOs(db, Tq)), H = new Set((Array.isArray(b.v) ? b.v : []).map(x => txt(x, 20))), V = S.filter(x => H.has(x.h) || !Tq.sc && x.u === U.u).slice(0, 20); if (!V.length) throw sqErr('ต้องมีเจ้าหน้าที่ศูนย์อย่างน้อย 1 คนที่เห็นเรื่องนี้');
      await db.batch([db.prepare('UPDATE qct SET sc = 1, tu = ? WHERE id = ?').bind(now, id), db.prepare('DELETE FROM qcv WHERE c = ?').bind(id), ...V.map(x => db.prepare('INSERT OR IGNORE INTO qcv (c, u, d) VALUES (?, ?, ?)').bind(id, x.u, x.d)), ...(room ? qcHide(db, id) : []),
        db.prepare("UPDATE qct SET bu = ?, bd = ? WHERE (id = ? OR id IN (SELECT c FROM qcg WHERE g = ?)) AND bu <> '' AND bu NOT IN (SELECT u FROM qcv WHERE c = ?)").bind(V[0].u, V[0].d, id, id, id), qcSay(db, id, 'sc:' + V.map(x => x.d.split(' · ')[0]).join(', ').slice(0, 300), qcD(U), U.u, now)]); await audit(env, U, 'desk-sc', { k: 'desk', id }) }
    if (b && id && b.act === 'up') { /* หน่วยงานส่งต่อ สบอ.1 = สบอ.1 เห็นข้อความทั้งหมดของเรื่อง (รวมก่อนส่งต่อ) และตอบได้ · ย้อนกลับไม่ได้ */
      if (Tq.sc) throw sqErr('เรื่องปกปิดส่งต่อไม่ได้ — เพิ่มเจ้าหน้าที่ สบอ.1 ในรายชื่อผู้เห็นแทน', 409); if (!(U.dh && Tq.o === U.ou)) throw sqErr('ส่งต่อได้เฉพาะเรื่องของหน่วยงานตัวเอง', 403); if (Tq.st === 2) throw sqErr('เรื่องนี้ปิดแล้ว ส่งต่อไม่ได้', 409);
      if (!room && await sqOne(db.prepare('SELECT g FROM qcg WHERE c = ?').bind(id))) throw sqErr('เรื่องนี้อยู่ในห้องเหตุการณ์ — กดส่งต่อจากห้อง', 409);
      if (!Tq.up || Tq.ua === '-') { await db.batch([...(room ? [] : qcTake(db, id, U, now)), ...(Tq.up ? [qcSys(db, id, 'up', U, now, '< 2'), db.prepare("UPDATE qct SET ua = '', tu = ? WHERE id = ? AND ua = '-'").bind(now, id)] : qcUp(db, id, U, now, 'up'))]); Tq.up = now; Tq.ua = ''; px.push({ o: '', up: 0, bu: '', not: U.u, t: 'หน่วยงานส่งต่อเรื่องถึง สบอ.1', b: U.ou, id }); await audit(env, U, 'desk-up', { k: 'desk', id, n: room ? room.d : '', x: U.ou }) } }
    if (b && room && room.st < 2 && b.act === 'add') { const c = await sqOne(db.prepare('SELECT COUNT(*) AS n FROM qcg WHERE g = ?').bind(id)); if (c.n + ids.length > QC_RM) throw sqErr('ห้องละไม่เกิน ' + QC_RM + ' คน'); const o = new Set((await qcMem(db, id)).map(x => x.c)); await qcJoin(db, id, room.d, ids, U, now); px.push({ to: (await qcMem(db, id)).filter(x => !o.has(x.c)).map(x => x.u), not: U.u, t: 'ศูนย์รวมคุณเข้าห้องเหตุการณ์', id: 'me', c: id }) }
    if (b && room && room.st < 2 && b.act === 'team') { /* ขอตำแหน่งสดจากทุกคนในห้อง (แต่ละคนกดยอมรับเอง) · เปิดอยู่แล้ว = ส่งคำขอซ้ำให้คนที่ยังไม่แชร์ */
      let V = (await qcLive(db, now, id)).get(id); if (!V) { const r = sqRow(room.sc ? 'ตำแหน่งสดของห้อง' : room.d, '#' + id, U.d, { h: 12 }, now); await db.batch([sqIns(db, r), db.prepare('INSERT OR REPLACE INTO qcs (g, m) VALUES (?, ?)').bind(id, r.id)]); await audit(env, U, 'desk-team', { k: 'desk', id, n: room.sc ? '' : room.d }) }
      await qcSay(db, id, 'team', qcD(U), U.u, now).run(); px.push({ to: (await qcMem(db, id)).map(x => x.u).filter(u => !(V && (V.P.get(u) || {}).sh)), not: U.u, t: 'ศูนย์ขอให้แชร์ตำแหน่งสด', id: 'me', c: id }) }
    if (b && room && b.act === 'teamend' && (await qcLive(db, now, id)).has(id)) await db.batch([...qcEnd(db, id), qcSay(db, id, 'team0', qcD(U), U.u, now)]);
    if (b && id && b.act === 'undraw') { const q = await sqOne(db.prepare("SELECT n, c FROM qcm WHERE n = ?1 AND j <> '' AND (c = ?2 OR c IN (SELECT c FROM qcg WHERE g = ?2))").bind(int(b.n), id)); if (q) Q.push(qcSys(db, q.c, 'undraw:' + q.n, U, now, '< 2')) }
    if (b && room && b.act === 'out') for (const c of ids) { const q = await sqOne(db.prepare('SELECT t.d, t.u FROM qcg q JOIN qct t ON t.id = q.c WHERE q.c = ? AND q.g = ?').bind(c, id)); if (q) await db.batch([...qcOff(db, id, q.u), db.prepare('DELETE FROM qcg WHERE c = ? AND g = ?').bind(c, id), qcSay(db, c, 'out:' + room.d, qcD(U), U.u, now), qcSay(db, id, 'left:' + c, q.d, q.u, now)]) }
    if (b && id) {
      const to = room && b.to ? await sqOne(db.prepare('SELECT c FROM qcg WHERE c = ? AND g = ?').bind(txt(b.to, 40), id)) : null; if (O.length && room && b.to && !to) throw sqErr('คนนี้ไม่ได้อยู่ในเหตุการณ์แล้ว', 409);
      if (b.act === 'take' || O.length) Q.push(...qcUa(db, id, U, now, Tq));
      if (!room && (b.act === 'take' || O.length)) Q.push(...qcTake(db, id, U, now));
      if (O.length) Q.push(...qcPut(db, to ? to.c : id, 1, U, O, now));
      if (room && !to && O.some(x => x.a)) Q.push(db.prepare('UPDATE qct SET rf = (SELECT MAX(n) FROM qcm WHERE c = ? AND f = 3) WHERE id = ?').bind(id, id)); /* rf ของห้อง = คำสั่งล่าสุดถึงทุกคน */
      if (O.length && to) Q.push(db.prepare('UPDATE qct SET tu = ? WHERE id = ?').bind(now, id));
      if (room && b.act === 'done') Q.push(db.prepare('UPDATE qct SET st = 2, tu = ? WHERE st < 2 AND id IN (SELECT c FROM qcg WHERE g = ?)').bind(now, id));
      if (room && b.act === 'done') Q.push(...qcEnd(db, id), db.prepare('UPDATE qcj SET st = 2, tu = ? WHERE g = ? AND st = 1').bind(now, id)); /* ปิดเหตุการณ์ = จบการแชร์ตำแหน่ง ลบตำแหน่งทันที */
      if (!room && b.act === 'done') { const g = await sqOne(db.prepare('SELECT g, u FROM qcg WHERE c = ?').bind(id)); if (g) Q.push(...qcOff(db, g.g, g.u)) }
      if (!room && b.act === 'done') Q.push(db.prepare('DELETE FROM qcg WHERE c = ?').bind(id)); /* ปิดเรื่องเดียวที่อยู่ในห้อง = ออกจากห้องด้วย */
      if (room && int(b.rd)) Q.push(db.prepare('UPDATE qct SET rc = MAX(rc, ?) WHERE id IN (SELECT c FROM qcg WHERE g = ?)').bind(int(b.rd), id));
      if (b.act === 'done') Q.push(qcSys(db, id, 'done', U, now, '< 2'), db.prepare('UPDATE qct SET st = 2, tu = ? WHERE id = ? AND st < 2').bind(now, id));
      if (int(b.rd)) Q.push(db.prepare('UPDATE qct SET rc = ? WHERE id = ? AND rc < ?').bind(int(b.rd), id, int(b.rd)));
      const nk = async () => O.length ? (await sqOne(db.prepare('SELECT COUNT(*) AS n FROM qcm WHERE k IN (' + O.map(() => '?').join(',') + ')').bind(...O.map(x => x.k)))).n : 0, n0 = await nk();
      if (Q.length) await db.batch(Q);
      if (O.length && await nk() > n0) { /* บันทึกจริงเท่านั้น (ส่งซ้ำ/ปิดเรื่องไปแล้ว = ไม่แจ้ง) */
        const c = to ? to.c : id, W = room && !to ? (await qcMem(db, id)).map(x => x.u) : (await qcAll(db.prepare('SELECT u FROM qct WHERE id = ?').bind(c))).map(x => x.u);
        px.push({ to: W, not: U.u, t: O.some(x => x.a) ? 'คำสั่งจากศูนย์ — กรุณากดรับทราบ' : 'ศูนย์สั่งการฯ ส่งข้อความถึงคุณ', b: puTxt(O), id: 'me', c: to ? to.c : id }) }
    }
    const C = "SELECT t.id, t.d, t.tn, t.st, t.bd, t.t0, t.tu, t.la, t.lo, t.rf, t.rc, t.ln, t.lx, t.lf, t.ty, t.o AS ou, t.up, t.ua, " + qcSx(U, 't') + ", (SELECT ty FROM qcj WHERE g = t.id) AS jt, substr(t.u, 1, 1) = '#' AS k, COALESCE(q.g, '') AS g, q.rowid AS o, q.n0, q.ak, q.ts, q.lt, q.u AS mu FROM qct t LEFT JOIN qcg q ON q.c = t.id WHERE " + qcL(U, 't') + ' AND ', L = [...await qcAll(db.prepare(C + 't.st < 2 ORDER BY t.t0 LIMIT 200')), ...await qcAll(db.prepare(C + 't.st = 2 AND t.tu > ? AND t.id NOT IN (SELECT c FROM qcy) ORDER BY t.tu DESC LIMIT 200').bind(now - (+v.h ? QC_KEEP : 864e5)))];
    /* ข้อความส่วนตัวถึงศูนย์ระหว่างอยู่ในห้อง นับเป็นข้อความใหม่ของห้องด้วย */
    { const R = new Map(L.filter(x => x.k).map(x => [x.id, x])); for (const x of L) { const g = x.g && R.get(x.g); if (g && x.ln > x.n0 && x.ln > g.ln) { g.ln = x.ln; g.lx = x.lx } } }
    { const E = await qcLive(db, now); for (const x of L) { const V = E.get(x.k ? x.id : x.g); if (V && x.st < 2) x.k ? x.tm = { id: V.id, x: V.x } : qcPos(x, V, x.mu); delete x.mu; if (!x.k && !qcSv(U, { o: x.ou, up: x.up, sc: x.sc, sv: x.sv }) && !(x.ln > x.n0)) x.lx = ''; x.ud = x.ua === '-' ? 2 : x.ua ? 1 : 0; x.up = x.up ? 1 : 0; delete x.ua; delete x.sv } }
    const s = id && v.ci === id ? int(v.s) : 0, M = !id ? [] : room ? await qcRms(db, id, await qcMem(db, id), s) : await qcMs(db, id, s), on = await duty();
    /* ph = ภาพ/จุดที่เลือกของทุกเรื่องที่ยังไม่ปิด (หมุดบนแผนที่) · CROSS JOIN บังคับไล่จากเรื่องที่เปิดอยู่ ไม่กวาดข้อความทั้งตาราง */
    const ph = (await qcAll(db.prepare('SELECT m.n, m.f, m.d, m.t, m.x, m.la, m.lo, m.ac, m.p, m.c FROM qct CROSS JOIN qcm m ON m.c = qct.id WHERE qct.st < 2 AND ' + qcVis(U, 'qct') + ' AND m.la IS NOT NULL AND (m.p = 1 OR m.ac IS NULL) ORDER BY m.n DESC LIMIT 40'))).map(r => [r.n, r.f, r.d, r.t, r.x, r.la, r.lo, r.ac, r.p, r.c]);
    /* ภาพรวมของ สบอ.1: หน่วยงานที่มีเจ้าหน้าที่ศูนย์ [ชื่อ, รอรับ, กำลังดูแล, คนเฝ้า] — จำนวนเท่านั้น ไม่มีชื่อคนหรือข้อความ */
    let ov; if (U.dk) { const S = T.all(), N = new Map(S.size ? (await qcAll(db.prepare("SELECT o, SUM(st = 0) AS w, SUM(st = 1) AS g FROM qct WHERE st < 2 AND sc = 0 AND o <> '' AND substr(u, 1, 1) <> '#' GROUP BY o"))).map(r => [r.o, r]) : []); ov = [...S.keys()].sort().map(o => [o, (N.get(o) || {}).w || 0, (N.get(o) || {}).g || 0, on(o, 0).length]) }
    const bl = (await sqOne(db.prepare("SELECT COUNT(*) || '.' || COALESCE(MAX(tu), 0) AS k FROM qcb b WHERE " + (U.dk ? '1' : qbV(U, 'b'))))).k;
    const jk = (await sqOne(db.prepare('SELECT COUNT(*) || \'.\' || COALESCE(MAX(tu), 0) AS k FROM qcj j WHERE ' + (U.dk ? '1' : qcJv(U, 'j'))))).k, vs = id && (await sqOne(db.prepare('SELECT sc FROM qct WHERE id = ?').bind(id)) || {}).sc && L.some(x => x.id === id) ? (await qcAll(db.prepare('SELECT d FROM qcv WHERE c = ? ORDER BY rowid').bind(id))).map(r => r.d) : undefined;
    return { now, pu: env.FCM_SA ? 1 : 0, rm: 1, dl: 1, ic: 1, un: 1, ty: 1, jb: 1, bk: 1, bl, jk, vs, ov, nr, du: [...new Set([...(U.dk ? on('', 0) : []), ...(U.dh ? on(U.ou, 0) : [])])], L, ph, c: txt(v.c, 40), m: int(v.w) >= 2 ? qcW3(M, v.w, 1, 4) : qcOld(M, ''), s: M.length ? M[M.length - 1][0] : s };
  }
  throw sqErr('ไม่พบคำสั่ง', 404);
}
// ---- DA ลบบัญชีตัวเอง (19 ธ.ค. 69) ----
const DA_BY = { u: '', d: 'ผู้ใช้ที่ลบบัญชีแล้ว' };
// ตัดตัวตนของผู้ใช้ u ออกจากระเบียน (แก้ในที่) → true ถ้ามีการแก้ · รายงานที่คนอื่นบันทึกแต่ u แก้ = ตัดเฉพาะ ed
function daAnon(r, u) {
  let c = false;
  if (r.by && r.by.u === u) { r.by = { ...DA_BY }; delete r.rt; if (r.rn) r.rn = ''; c = true }
  if (r.ed && r.ed.u === u) { r.ed = { ...DA_BY }; c = true }
  return c;
}
// ตัดตัวตนออกจากทุกปีงบ: อ่านเป็นข้อความก่อน — ไม่มีชื่อผู้ใช้นี้ = ไม่ parse (CPU 10 ms) · คืนจำนวนรายงานที่แก้
async function daReports(env, u) {
  const q = '"u":' + JSON.stringify(u); let n = 0, cur;
  do {
    const l = await env.LAYERS.list({ prefix: 'rep:', cursor: cur });
    for (const k of l.keys) {
      const t = await env.LAYERS.get(k.name); if (!t || !t.includes(q)) continue;
      const L = JSON.parse(t), C = L.filter(r => daAnon(r, u)); if (!C.length) continue;
      for (const r of C) await env.LAYERS.put('r:' + r.id, JSON.stringify(r));
      await env.LAYERS.put(k.name, JSON.stringify(L)); n += C.length;
    }
    cur = l.list_complete ? null : l.cursor;
  } while (cur);
  return n;
}
// ลบข้อมูลรอบบัญชีก่อน แล้วลบตัวบัญชีเป็นขั้นสุดท้าย — ล้มกลางทาง = บัญชียังอยู่ กดลบซ้ำได้
async function daRun(env, u) {
  const n = await daReports(env, u);
  const G = await env.LAYERS.get('sgn', { type: 'json' }) || []; if (G.some(r => r.u === u)) await env.LAYERS.put('sgn', JSON.stringify(G.filter(r => r.u !== u)));
  if (env.DB) { await dbInit(env); await env.DB.prepare('DELETE FROM seen WHERE u = ?').bind(u).run();
    /* SQ: ภารกิจที่สร้าง = ลบทั้งภารกิจ · ภารกิจของคนอื่น = ลบตำแหน่งของผู้ใช้นี้ */
    const db = env.DB; await sqInit(db); for (const r of (await db.prepare('SELECT id FROM sqm WHERE u = ?').bind(u).all()).results || []) await db.batch(sqDel(db, r.id));
    await db.batch([db.prepare('DELETE FROM sqi WHERE EXISTS (SELECT 1 FROM sqp WHERE sqp.m = sqi.m AND sqp.h = sqi.h AND sqp.u = ?)').bind(u), db.prepare('DELETE FROM sqt WHERE EXISTS (SELECT 1 FROM sqp WHERE sqp.m = sqt.m AND sqp.h = sqt.h AND sqp.u = ?)').bind(u), db.prepare('DELETE FROM sqp WHERE u = ?').bind(u), db.prepare('DELETE FROM sqf WHERE u = ?').bind(u)]);
    /* QC: เรื่องที่แจ้ง = ลบทั้งเรื่อง · ข้อความที่ตอบในฐานะศูนย์ = คงไว้ แต่ตัดชื่อ */
    await qcInit(db); await db.batch([...qcDel(db, 'SELECT id FROM qct WHERE u = ?', u), db.prepare('DELETE FROM qcp WHERE k IN (SELECT k FROM qcm WHERE u = ? AND f = 0)').bind(u), db.prepare('DELETE FROM qcm WHERE u = ? AND f = 0').bind(u), db.prepare('DELETE FROM qcg WHERE u = ?').bind(u), db.prepare('UPDATE qcm SET u = \'\', d = ? WHERE u = ?').bind(DA_BY.d, u), db.prepare('UPDATE qct SET bu = \'\', bd = ? WHERE bu = ?').bind(DA_BY.d, u), db.prepare("UPDATE qct SET ua = '?' WHERE ua = ?").bind(u), db.prepare('DELETE FROM qcd WHERE u = ?').bind(u), db.prepare('DELETE FROM qck WHERE u = ?').bind(u), db.prepare('DELETE FROM qcv WHERE u = ?').bind(u), db.prepare("UPDATE qcj SET tu = tu + 1 WHERE id IN (SELECT j FROM qcja WHERE u = ?)").bind(u), db.prepare('DELETE FROM qcja WHERE u = ?').bind(u), db.prepare("UPDATE qcj SET u = '', d = ? WHERE u = ?").bind(DA_BY.d, u),
      db.prepare('DELETE FROM qcbl WHERE b IN (SELECT id FROM qcb WHERE u = ?)').bind(u), db.prepare('DELETE FROM qcb WHERE u = ?').bind(u), db.prepare("UPDATE qcbl SET u = '', d = ? WHERE u = ?").bind(DA_BY.d, u), db.prepare("UPDATE qcb SET bbu = '', bbd = ? WHERE bbu = ?").bind(DA_BY.d, u), db.prepare("UPDATE qcb SET aku = '', akd = ? WHERE aku = ?").bind(DA_BY.d, u)]) }
  const M = await getMeta(env); delete M.users[u]; /* อ่านใหม่ใกล้เวลาเขียนที่สุด */
  M.layers.forEach(L => { L.acl.u = (L.acl.u || []).filter(x => x !== u); if (L.by === u) L.by = '' });
  if (M.flags && M.flags.by === u) M.flags.by = '';
  await putMeta(env, M);
  /* บันทึกการใช้งาน: รายการของผู้ใช้นี้ตัดชื่อ/รหัส + เพิ่มเหตุการณ์ลบแบบไม่ระบุตัว (เขียนครั้งเดียว) */
  const L = (await env.LAYERS.get('log', { type: 'json' }) || []).map(e => e.u === u || e.k === 'user' && e.id === u ? { t: e.t, u: e.u === u ? '' : e.u, d: e.u === u ? DA_BY.d : e.d, a: e.a, k: e.k } : e);
  L.unshift({ t: Date.now(), u: '', d: DA_BY.d, a: 'acct-del', k: 'user' }); await env.LAYERS.put('log', JSON.stringify(L.slice(0, LOG_MAX)));
  return n;
}
// ---- SYS ภาพรวมระบบสำหรับผู้ดูแล (20 พ.ย. 69 — docs/layers-backend.md หัวข้อ SYS) ----
//  · สวิตช์ฟังก์ชัน meta.flags — ไม่เพิ่มการอ่าน KV: GET /layers (ทุกหน้าเว็บเรียกอยู่แล้ว) ส่ง flags ไปด้วย · GET /flags สำหรับ build_site.js (การแจ้งเตือน)
//  · ผู้เข้าชม + สมาชิกที่ใช้งานล่าสุด เก็บใน D1 (binding DB ไม่บังคับ — ไม่มี = POST /hit ตอบ 204 เฉยๆ) เพราะ KV เขียนได้แค่ 1,000 ครั้ง/วัน
//  · โควตา Cloudflare วันนี้ (Worker/KV/D1) ผ่าน GraphQL Analytics — ตั้ง Secret CF_API_TOKEN (สิทธิ์ Account Analytics: Read) + CF_ACCOUNT_ID (ไม่บังคับ)
const NOFF = ['LINE_DAILY', 'LINE_BURN', 'LINE_REP', 'LINE_MREP', 'TG_DAILY', 'TG_BURN', 'TG_REP', 'TG_MREP', 'TG_SUBS']; // ปิดได้อย่างเดียว — scripts/lib/flags.js ตั้งตัวแปรเหล่านี้เป็น off
// LG (4 ธ.ค. 69 ผู้ใช้สั่ง): กลุ่มฟังก์ชันที่หน้าเว็บให้ใช้เฉพาะผู้ที่เข้าสู่ระบบ — flags.lgo = กลุ่มที่ผู้ดูแลเปิดให้ทุกคนใช้ · POST /gate นับครั้งที่ถูกกัน (D1 ตาราง gate) · ต้องตรงกับ LGK ใน index.html
const LGK = ['csv', 'pm', 'img', 'imp', 'exp', 'draw', 'off'];
const ANN_LV = ['info', 'warn', 'crit'], HL_RE = /^[a-zA-Z0-9_-]{1,24}$/;
const pubFlags = (M, now = Date.now()) => { const f = M.flags || {}, a = f.ann && f.ann.t && !(f.ann.until && f.ann.until < now) ? f.ann : null;
  return { ann: a, login: f.login !== false, rep: f.rep !== false, sgn: f.sgn !== false, hl: f.hl || [], lnd: !!f.lnd, off: f.off || [], lgo: f.lgo || [], upd: f.upd || 0 } };
function setFlags(M, b, U) {
  const f = { ...(M.flags || {}) }, o = pubFlags(M, 0), ch = [];
  if ('ann' in b) { const a = b.ann || {}, t = txt(a.t, 300).trim();
    f.ann = t ? { t, lv: ANN_LV.includes(a.lv) ? a.lv : 'info', until: num(a.until, 0, 4e12) || 0, id: o.ann && o.ann.t === t ? o.ann.id : rid().slice(0, 8) } : null;
    if (JSON.stringify(f.ann) !== JSON.stringify(o.ann)) ch.push(t ? 'ประกาศ' : 'ลบประกาศ') }
  if ('login' in b) { f.login = b.login !== false; if (f.login !== o.login) ch.push(f.login ? 'เปิดเข้าสู่ระบบ' : 'ปิดเข้าสู่ระบบ') }
  if ('sgn' in b) { f.sgn = b.sgn !== false; if (f.sgn !== o.sgn) ch.push(f.sgn ? 'เปิดรับคำขอบัญชี' : 'ปิดรับคำขอบัญชี') }
  if ('rep' in b) { f.rep = b.rep !== false; if (f.rep !== o.rep) ch.push(f.rep ? 'เปิดรับรายงาน' : 'ปิดรับรายงาน') }
  if ('hl' in b) { f.hl = [...new Set((Array.isArray(b.hl) ? b.hl : []).map(String).filter(k => HL_RE.test(k)))].slice(0, 80); if (f.hl.join() !== o.hl.join()) ch.push('ซ่อนชั้น ' + f.hl.length) }
  if ('lnd' in b) { f.lnd = !!b.lnd; if (f.lnd !== o.lnd) ch.push(f.lnd ? 'LINE เฉพาะสรุป' : 'LINE ทุกแจ้งเตือน') }
  if ('lgo' in b) { f.lgo = LGK.filter(k => (Array.isArray(b.lgo) ? b.lgo : []).includes(k)); if (f.lgo.join() !== o.lgo.join()) ch.push('เปิดให้ทุกคน ' + (f.lgo.join(' ') || '-')) }
  if ('off' in b) { f.off = NOFF.filter(k => (Array.isArray(b.off) ? b.off : []).includes(k)); if (f.off.join() !== o.off.join()) ch.push('ปิด ' + (f.off.join(' ') || '-')) }
  f.upd = Date.now(); f.by = U.u; M.flags = f; return ch;
}
const DBI = new WeakSet(), thDay = ms => new Date(ms + 7 * 36e5).toISOString().slice(0, 10);
async function dbInit(env) {
  if (DBI.has(env.DB)) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS hit (day TEXT NOT NULL, h INTEGER NOT NULL, pv INTEGER NOT NULL DEFAULT 0, uv INTEGER NOT NULL DEFAULT 0, nu INTEGER NOT NULL DEFAULT 0, mob INTEGER NOT NULL DEFAULT 0, app INTEGER NOT NULL DEFAULT 0, ln INTEGER NOT NULL DEFAULT 0, tg INTEGER NOT NULL DEFAULT 0, fb INTEGER NOT NULL DEFAULT 0, ot INTEGER NOT NULL DEFAULT 0, dl INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, h))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS seen (u TEXT PRIMARY KEY, t INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS gate (day TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, k))')]);
  DBI.add(env.DB);
}
const HIT_COLS = ['uv', 'nu', 'mob', 'app', 'ln', 'tg', 'fb', 'ot', 'dl'];
const HIT_SQL = `INSERT INTO hit (day, h, pv, ${HIT_COLS.join(', ')}) VALUES (?, ?, 1, ${HIT_COLS.map(() => '?').join(', ')}) ON CONFLICT (day, h) DO UPDATE SET pv = pv + 1, ${HIT_COLS.map(c => `${c} = ${c} + excluded.${c}`).join(', ')}`;
// 1 การเปิดหน้าเว็บ = เขียน D1 1 แถว (โควตาฟรี 100,000 แถว/วัน) · ไม่เก็บ IP/รหัสเครื่อง/ที่อยู่หน้า — เก็บแค่ตัวนับรายชั่วโมง
async function hit(req, env, now = Date.now()) {
  if (!env.DB || /bot|crawl|spider|slurp|headless|preview|lighthouse/i.test(req.headers.get('user-agent') || '')) return;
  if (+(req.headers.get('content-length') || 0) > 512) return;
  const t = await req.text(); if (te.encode(t).length > 512) return;
  let b = {}; try { b = JSON.parse(t) || {} } catch { }
  const s = String(b.s || ''), d = new Date(now + 7 * 36e5);
  await dbInit(env);
  await env.DB.prepare(HIT_SQL).bind(thDay(now), d.getUTCHours(), b.n ? 1 : 0, b.f ? 1 : 0, b.d === 'm' ? 1 : 0, b.a ? 1 : 0, s === 'ln' ? 1 : 0, s === 'tg' ? 1 : 0, s === 'fb' ? 1 : 0, s === 'ot' ? 1 : 0, b.l ? 1 : 0).run();
}
// LG: คนที่ยังไม่เข้าสู่ระบบกดปุ่มที่จำกัด = +1 ต่อวันต่อกลุ่ม (ไม่เก็บ IP/ผู้ใช้) · ไม่มี DB/บอต/กลุ่มที่ไม่รู้จัก = ไม่นับ
async function gate(req, env, now = Date.now()) {
  if (!env.DB || /bot|crawl|spider|slurp|headless|preview|lighthouse/i.test(req.headers.get('user-agent') || '')) return;
  const t = await req.text(); if (t.length > 200) return;
  let b = {}; try { b = JSON.parse(t) || {} } catch { }
  if (!LGK.includes(b.k)) return;
  await dbInit(env);
  await env.DB.prepare('INSERT INTO gate (day, k, n) VALUES (?, ?, 1) ON CONFLICT (day, k) DO UPDATE SET n = n + 1').bind(thDay(now), b.k).run();
}
// สมาชิกที่ใช้งานล่าสุด: บันทึกตอน login และ GET /me (เปิดหน้าเว็บขณะล็อกอิน) — เขียนเมื่อห่างจากครั้งก่อนเกิน 1 ชม. เท่านั้น
async function seen(env, U, now = Date.now()) {
  if (!env.DB || !U) return;
  try { await dbInit(env); await env.DB.prepare('INSERT INTO seen (u, t, n) VALUES (?, ?, 1) ON CONFLICT (u) DO UPDATE SET t = excluded.t, n = seen.n + 1 WHERE excluded.t - seen.t > 3600000').bind(U.u, now).run() } catch (e) { console.log('seen', e.message) }
}
const bg = (ctx, p) => ctx && ctx.waitUntil ? ctx.waitUntil(p) : p;
async function cfQ(env, vars, body, v) {
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { authorization: 'Bearer ' + String(env.CF_API_TOKEN).trim(), 'content-type': 'application/json' },
    body: JSON.stringify({ query: `query($a:String!${vars}){viewer{accounts(filter:{accountTag:$a}){x:${body}}}}`, variables: { a: String(env.CF_ACCOUNT_ID).trim(), ...v } }) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || j.errors && j.errors.length) throw new Error(j && j.errors && j.errors[0] ? j.errors[0].message : 'HTTP ' + r.status);
  return ((j.data.viewer.accounts || [])[0] || {}).x || [];
}
// ยอดใช้วันนี้ (โควตาฟรีนับรอบวันตามเวลา UTC = 07:00 น. ไทย) — แต่ละชุดถามแยก ชุดใดผิดพลาดไม่ทำให้ชุดอื่นหาย
async function cfStats(env, now = Date.now()) {
  const d = new Date(now).toISOString().slice(0, 10), d0 = new Date(now - 2 * 864e5).toISOString().slice(0, 10), iso = ms => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
  const latest = (rows, id, f) => { const m = {}; for (const r of rows) { const k = r.dimensions[id]; if (!m[k] || r.dimensions.date > m[k].dimensions.date) m[k] = r } return Object.values(m).reduce((s, r) => s + (+r.max[f] || 0), 0) };
  const Q = {
    w: ['$t0:Time!,$t1:Time!', 'workersInvocationsAdaptive(limit:100,filter:{datetime_geq:$t0,datetime_leq:$t1}){sum{requests errors subrequests}dimensions{scriptName}}', { t0: d + 'T00:00:00Z', t1: iso(now) },
      R => { const s = {}; for (const r of R) { const k = r.dimensions.scriptName, o = s[k] || (s[k] = { s: k, r: 0, e: 0, sub: 0 }); o.r += r.sum.requests; o.e += r.sum.errors; o.sub += r.sum.subrequests } return Object.values(s).sort((a, b) => b.r - a.r) }],
    kv: ['$d:Date!', 'kvOperationsAdaptiveGroups(limit:100,filter:{date:$d}){sum{requests}dimensions{actionType}}', { d }, R => { const o = { read: 0, write: 0, delete: 0, list: 0 }; for (const r of R) o[r.dimensions.actionType] = (o[r.dimensions.actionType] || 0) + r.sum.requests; return o }],
    ks: ['$d:Date!', 'kvStorageAdaptiveGroups(limit:100,filter:{date_geq:$d}){max{keyCount byteCount}dimensions{namespaceId date}}', { d: d0 }, R => ({ keys: latest(R, 'namespaceId', 'keyCount'), bytes: latest(R, 'namespaceId', 'byteCount') })],
    d1: ['$d:Date!', 'd1AnalyticsAdaptiveGroups(limit:100,filter:{date:$d}){sum{rowsRead rowsWritten readQueries writeQueries}dimensions{databaseId}}', { d }, R => R.reduce((o, r) => ({ rr: o.rr + r.sum.rowsRead, rw: o.rw + r.sum.rowsWritten }), { rr: 0, rw: 0 })],
    ds: ['$d:Date!', 'd1StorageAdaptiveGroups(limit:100,filter:{date_geq:$d}){max{databaseSizeBytes}dimensions{databaseId date}}', { d: d0 }, R => ({ bytes: latest(R, 'databaseId', 'databaseSizeBytes') })],
  };
  const out = { day: d, err: {} };
  await Promise.all(Object.entries(Q).map(async ([k, [vars, body, v, f]]) => { try { out[k] = f(await cfQ(env, ',' + vars, body, v)) } catch (e) { out.err[k] = String(e.message || e).slice(0, 200) } }));
  return out;
}
async function sysInfo(env, M, now = Date.now()) {
  const fy = fyOfMs(now), [R0, R1, LG, SG] = await Promise.all([getRep(env, fy), getRep(env, fy - 1), env.LAYERS.get('log', { type: 'json' }), getSg(env, now)]), us = Object.entries(M.users), lg = LG || [];
  const o = { at: now, flags: pubFlags(M, now), fby: (M.flags || {}).by || '', noff: NOFF,
    users: { n: us.length, adm: us.filter(([, r]) => r.a).length, off: us.filter(([, r]) => r.x).length },
    groups: M.groups.length, sgn: SG.length,
    layers: { n: M.layers.length, kb: M.layers.reduce((s, L) => s + (L.kb || 0), 0), all: M.layers.filter(L => L.acl.m === 'all').length, some: M.layers.filter(L => L.acl.m === 'some').length },
    reports: { fy, n: R0.length, fd: R0.filter(r => r.kd === 'fd').length, fire: R0.filter(r => r.res === 'fire').length, trk: R0.filter(r => r.trk).length, prev: R1.length, last: R0.reduce((t, r) => Math.max(t, r.c || 0), 0) },
    log: { n: lg.length, max: LOG_MAX, last: lg[0] ? lg[0].t : 0, login7: lg.filter(e => e.a === 'login' && now - e.t < 7 * 864e5).length, lock7: lg.filter(e => e.a === 'lock' && now - e.t < 7 * 864e5).length },
    kv: { meta: te.encode(JSON.stringify(M)).length },
    db: !!env.DB, cf: !!(env.CF_API_TOKEN && env.CF_ACCOUNT_ID) };
  if (env.DB) try {
    await dbInit(env);
    const day = n => thDay(now - n * 864e5), sumC = ['pv', ...HIT_COLS].map(c => `SUM(${c}) AS ${c}`).join(', ');
    const [D, Hr, Mo, S, X, G] = await env.DB.batch([
      env.DB.prepare(`SELECT day, ${sumC} FROM hit WHERE day >= ? GROUP BY day ORDER BY day`).bind(day(89)),
      env.DB.prepare('SELECT day, h, pv, uv FROM hit WHERE day >= ? ORDER BY day, h').bind(day(1)),
      env.DB.prepare('SELECT substr(day, 1, 7) AS mo, SUM(pv) AS pv, SUM(uv) AS uv FROM hit GROUP BY mo ORDER BY mo DESC LIMIT 13'),
      env.DB.prepare('SELECT u, t, n FROM seen ORDER BY t DESC LIMIT 300'),
      env.DB.prepare('DELETE FROM hit WHERE day < ?').bind(day(400)), // เก็บ 400 วัน
      env.DB.prepare('SELECT k, SUM(CASE WHEN day >= ? THEN n ELSE 0 END) AS d7, SUM(n) AS d30 FROM gate WHERE day >= ? GROUP BY k').bind(day(6), day(29))]);
    o.visits = { days: D.results, hours: Hr.results, months: Mo.results, today: thDay(now) };
    o.db_bytes = (X.meta && X.meta.size_after) || null;
    o.gate = G.results.map(r => ({ k: r.k, d7: r.d7 || 0, d30: r.d30 || 0 })); // LG ครั้งที่ถูกกัน 7/30 วัน
    const AU = env.ADMIN_USER || 'admin';
    o.seen = S.results.filter(r => r.u === AU || M.users[r.u]).map(r => ({ u: r.u, d: r.u === AU ? 'ผู้ดูแลหลัก' : M.users[r.u].d || '', t: r.t, n: r.n }));
  } catch (e) { o.db_err = String(e.message || e).slice(0, 200) }
  if (o.cf) o.cfq = await cfStats(env, now);
  return o;
}

// EWS สถานีเตือนภัยน้ำป่า กรมทรัพยากรน้ำ (12 ธ.ค. 69 ผู้ใช้สั่ง "ลอง Worker ก่อน") — ews.dwr.go.th ไม่ตอบเครื่อง GitHub (fetch failed)
//   GET /ews → ดึง POST ews.dwr.go.th/ews/web-service/stn (action=LoadStation ~2.8 MB) ตัดเหลือสถานีวัดระดับน้ำ (stn_type wl) ในกรอบรอบกลุ่มป่า
//   สำเร็จ = เก็บสำเนา KV 'ews:last' · ล้ม = ตอบสำเนาล่าสุด (src 'kv') พร้อม err · ไม่ต้องล็อกอิน (ข้อมูลสาธารณะ) · ผู้เรียก: scripts/sync_rvr.js (ไม่ใช่หน้าเว็บ)
const EWS_SRC = 'https://ews.dwr.go.th/ews/web-service/stn', EWS_BB = [100.8, 13.4, 103.3, 15.2];
const EWS_K = ['stn', 'name', 'stn_type', 'amphoe', 'province', 'sub_basin', 'latitude', 'longitude', 'status', 'rain', 'rain12h', 'wl', 'date'];
async function ews(req, env) {
  const colo = req.cf && req.cf.colo || null;
  try {
    const fd = new FormData(); fd.append('action', 'LoadStation');
    const r = await fetch(EWS_SRC, { method: 'POST', body: fd, signal: AbortSignal.timeout(25000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const a = await r.json(); if (!Array.isArray(a)) throw new Error('ไม่ใช่รายการสถานี');
    const o = a.filter(x => String(x.stn_type || '').trim().toLowerCase() === 'wl' && +x.longitude >= EWS_BB[0] && +x.longitude <= EWS_BB[2] && +x.latitude >= EWS_BB[1] && +x.latitude <= EWS_BB[3])
      .map(x => Object.fromEntries(EWS_K.map(k => [k, x[k] ?? null])));
    const out = { ok: true, src: 'live', at: new Date().toISOString(), colo, n: a.length, r: o };
    if (env.LAYERS) try { await env.LAYERS.put('ews:last', JSON.stringify(out)) } catch (e) { console.log('ews kv', e.message) }
    return J(out);
  } catch (e) {
    const err = String(e && e.message || e).slice(0, 200);
    let c = null; if (env.LAYERS) try { c = await env.LAYERS.get('ews:last', 'json') } catch (x) { }
    return c ? J({ ...c, ok: false, src: 'kv', err, colo }) : J({ ok: false, err, colo, r: [] }, 502);
  }
}

export default {
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url), P = url.pathname.replace(/\/+$/, '').split('/').filter(Boolean).map(s => { try { return decodeURIComponent(s) } catch { return s } }), m = req.method; // ชื่อผู้ใช้ภาษาไทยใน /users/<ชื่อ>
    if (!P.length) return J({ ok: true, app: 'fire-map layers', kv: !!env.LAYERS, admin: !!env.ADMIN_PASS, rep: true, log: true, trk: true, fd: 2, sgn: 1, lg: 1, da: 1, max_mb: MAXD / 1048576, sys: 1, db: !!env.DB, cf: !!(env.CF_API_TOKEN && env.CF_ACCOUNT_ID), topo: !!env.TOPODB, ews: 1, lineq: !!env.LINEQ, team: env.DB ? 3 : 0, desk: env.DB ? 13 : 0, push: env.DB && env.FCM_SA ? 1 : 0 });
    // SYS นับผู้เข้าชม — ก่อนอ่าน meta (ไม่ใช้ KV เลย) · ผิดพลาดก็ตอบ 204 (หน้าเว็บไม่ต้องรู้)
    if (P[0] === 'gate' && P.length === 1 && m === 'POST') { try { await gate(req, env) } catch (e) { console.log('gate', e.message) } return new Response(null, { status: 204, headers: CORS }) }
    if (P[0] === 'ews' && P.length === 1 && m === 'GET') return ews(req, env);
    if (P[0] === 'hit' && P.length === 1 && m === 'POST') { try { await hit(req, env) } catch (e) { console.log('hit', e.message) } return new Response(null, { status: 204, headers: CORS }) }
    if (!env.LAYERS) return E('ยังไม่ได้ผูก KV ชื่อ LAYERS กับ Worker นี้', 500);
    if (!env.ADMIN_PASS) return E('ยังไม่ได้ตั้ง Secret ADMIN_PASS', 500);
    // TP ไทล์แผนที่ภูมิประเทศ — ก่อนอ่าน meta (ไม่ใช้ KV) · ตรวจบัตรด้วย HMAC อย่างเดียว
    if (P[0] === 'topo' && P.length === 4 && m === 'GET') {
      const [z, x, y] = P.slice(1).map(Number);
      if (![z, x, y].every(Number.isInteger)) return E('พิกัดไทล์ไม่ถูกต้อง');
      if (!await tpOk(env, url.searchParams.get('k'))) return E('บัตรผ่านแผนที่ภูมิประเทศหมดอายุหรือไม่ถูกต้อง — เข้าสู่ระบบใหม่', 401);
      if (!env.TOPODB) return E('ยังไม่ได้ผูกฐาน D1 ชื่อ TOPODB กับ Worker นี้', 503);
      try {
        const t = await tpTile(env, z, x, y), h = { ...CORS, 'cache-control': t ? 'private, max-age=43200' : 'private, max-age=3600' }; /* ไม่มีไทล์ = จำแค่ 1 ชม. */
        return t ? new Response(t, { headers: { ...h, 'content-type': 'image/webp' } }) : new Response(null, { status: 204, headers: h });
      } catch (e) { return E('อ่านฐานแผนที่ภูมิประเทศไม่ได้: ' + (e.message || e), 503) }
    }
    // TP ชุดไทล์สำหรับเก็บในแอป Android ไว้ดูออฟไลน์ (12 ธ.ค. 69 ผู้ใช้สั่ง) — GET /topo-pack?k=<บัตร>&a=<id เริ่ม>&n=<≤TP_PKN>
    //  · ไทล์ id ≥ a เรียงตาม id ครั้งละ n แผ่น = ทั้งชุด ~220 คำขอ (แทน ~8,800 คำขอทีละไทล์ — โควตา Workers 100k/วันใช้ร่วมกับ LINE)
    //  · เนื้อหา: [ยาวหัว uint32 LE][หัว JSON {v, next, n?, b?}][id float64 LE][ยาว uint32 LE][ข้อมูล]… · next = null คือหมดแล้ว · n/b (จำนวน/ไบต์ทั้งชุด) เฉพาะ a=0
    if (P[0] === 'topo-pack' && P.length === 1 && m === 'GET') {
      if (!await tpOk(env, url.searchParams.get('k'))) return E('บัตรผ่านแผนที่ภูมิประเทศหมดอายุหรือไม่ถูกต้อง — เข้าสู่ระบบใหม่', 401);
      if (!env.TOPODB) return E('ยังไม่ได้ผูกฐาน D1 ชื่อ TOPODB กับ Worker นี้', 503);
      try {
        const db = env.TOPODB, a = Math.max(0, Math.floor(+url.searchParams.get('a') || 0)), n = Math.min(TP_PKN, Math.max(1, Math.floor(+url.searchParams.get('n') || TP_PKN)));
        await tpInit(db); const R = ((await db.prepare('SELECT id, d FROM tile WHERE id >= ? ORDER BY id LIMIT ?').bind(a, n).all()).results || []).map(r => [r.id, tpU8(r.d)]).filter(r => r[1]);
        const hd = { v: await tpVer(db), next: R.length === n ? R[R.length - 1][0] + 1 : null };
        if (!a) { const c = await db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(d)), 0) AS b FROM tile').first(); hd.n = c.n; hd.b = c.b }
        const H = te.encode(JSON.stringify(hd)); let L = 4 + H.length; for (const [, d] of R) L += 12 + d.length;
        const out = new Uint8Array(L), dv = new DataView(out.buffer); dv.setUint32(0, H.length, true); out.set(H, 4); let o = 4 + H.length;
        for (const [id, d] of R) { dv.setFloat64(o, id, true); dv.setUint32(o + 8, d.length, true); out.set(d, o + 12); o += 12 + d.length }
        return new Response(out, { headers: { ...CORS, 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } });
      } catch (e) { return E('อ่านฐานแผนที่ภูมิประเทศไม่ได้: ' + (e.message || e), 503) }
    }
    try {
      const M = await getMeta(env), U = await who(req, env, M), AU = env.ADMIN_USER || 'admin';
      const body = async () => { try { return await req.json() } catch { return {} } };
      const adm = () => { if (!U || !U.a) throw Object.assign(new Error(U ? 'ต้องเป็นผู้ดูแล' : 'กรุณาเข้าสู่ระบบ'), { s: U ? 403 : 401 }) };
      const [r0, r1, r2] = P;

      if (r0 === 'login' && m === 'POST') {
        const b = await body(), u = nmU(b.u), p = String(b.p || '');
        const fk = 'f:' + u.slice(0, 40), f = await env.LAYERS.get(fk, { type: 'json' }) || { n: 0 };
        if (f.n >= 8) return E('ใส่รหัสผิดหลายครั้ง กรุณารอ 15 นาที', 429);
        let ok = null;
        if (u === AU) { if (same(await sha(p, 99), await sha(env.ADMIN_PASS, 99))) ok = { u, v: await rootV(env, M), d: 'ผู้ดูแลหลัก', a: true, g: [], root: true } }
        else { const r = M.users[u]; if (r && !r.x && same(await pwHash(p, ub64(r.s), r.i || ITER), r.h)) ok = { u, v: r.v, d: r.d || u, a: !!r.a, g: r.g || [], dk: !!r.dk, ou: qcO(r.o), dh: !!(r.dh && qcO(r.o)) } }
        if (ok && !ok.a && !pubFlags(M).login) return E('ผู้ดูแลระบบปิดการเข้าสู่ระบบของผู้ใช้ทั่วไปชั่วคราว — ติดต่อผู้ดูแล', 403); // SYS สวิตช์ login (ผู้ดูแลยังเข้าได้)
        if (!ok) { await env.LAYERS.put(fk, JSON.stringify({ n: f.n + 1 }), { expirationTtl: 900 });
          if (f.n + 1 === 8 && (u === AU || M.users[u])) await audit(env, { u, d: (M.users[u] || {}).d || '' }, 'lock', { k: 'auth', x: 'ใส่รหัสผิด 8 ครั้ง ล็อก 15 นาที' }); // บันทึกเฉพาะชื่อที่มีจริง (กันรหัสผ่านที่พิมพ์ผิดช่องลงบันทึก)
          return E('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 401) }
        await audit(env, ok, 'login', { k: 'auth' }); await bg(ctx, seen(env, ok));
        const pay = b64u(te.encode(JSON.stringify({ u, v: ok.v, exp: Date.now() + 30 * 864e5 })));
        return J({ token: pay + '.' + await hmac(env, pay), user: { u, d: ok.d, a: ok.a, g: ok.g, root: !!ok.root, dk: !!(ok.dk || ok.root), dh: !!ok.dh, ou: ok.ou || '', qc: env.DB ? 1 : 0 } });
      }
      if (r0 === 'topo-pass' && m === 'POST') { if (!U) return E('กรุณาเข้าสู่ระบบ', 401); if (!env.TOPODB) return E('ยังไม่ได้ตั้งค่าแผนที่ภูมิประเทศ (ฐาน D1 ชื่อ TOPODB)', 503); await tpInit(env.TOPODB); return J({ ...await tpPass(env, U), v: await tpVer(env.TOPODB) }) }
      if (r0 === 'topo-up') { adm(); if (!env.TOPODB) return E('ยังไม่ได้ผูกฐาน D1 ชื่อ TOPODB กับ Worker นี้', 503); const db = env.TOPODB; await tpInit(db);
        if (m === 'GET') { const r = await db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(d)), 0) AS b FROM tile').first(); return J({ n: r.n, mb: Math.round(r.b / 1048576 * 10) / 10 }) }
        if (m !== 'POST') return E('ไม่รองรับ', 405);
        const T = tpParse(await req.arrayBuffer()), Q = T.map(([id, d]) => db.prepare('INSERT OR REPLACE INTO tile (id, d) VALUES (?, ?)').bind(id, d));
        if (url.searchParams.get('clear') === '1') Q.unshift(db.prepare('DELETE FROM tile'));
        if (Q.length) Q.push(db.prepare("INSERT OR REPLACE INTO tmeta (k, v) VALUES ('ver', ?)").bind(Date.now().toString(36)));
        if (Q.length) await db.batch(Q); return J({ ok: true, n: T.length }) }
      if (r0 === 'me' && m === 'GET') { if (U) await bg(ctx, seen(env, U)); return J({ user: U && { u: U.u, d: U.d, a: U.a, g: U.g, root: !!U.root, dk: !!U.dk, dh: !!U.dh, ou: U.ou || '', qc: env.DB ? 1 : 0 } }) }
      if (r0 === 'flags' && !r1) { // SYS สวิตช์ฟังก์ชัน: อ่านได้ทุกคน (build_site.js → _site/flags.json) · แก้ = ผู้ดูแล
        if (m === 'GET') await bg(ctx, sqClean(env).catch(e => console.log('sqClean', e.message)).then(() => qcClean(env)).then(async () => { if (!env.DB) return; const px = []; await qcSweep(env.DB, Date.now(), px, qcStaff(env, M)); await qbSweep(env.DB, Date.now(), px, qcStaff(env, M)); if (px.length && env.FCM_SA) await qcPush(env, M, px) }).catch(e => console.log('qcClean', e.message))); /* ลบภารกิจทีมที่หมดอายุ + แชทเก่า 90 วัน */
        if (m === 'GET') return J({ flags: pubFlags(M), req: sgSum(await getSg(env)) }); // req = จำนวน/เวลาคำขอบัญชีล่าสุด (SG แจ้งผู้ดูแล)
        if (m === 'PUT') { adm(); const ch = setFlags(M, await body(), U); await putMeta(env, M); if (ch.length) await audit(env, U, 'flags', { k: 'sys', x: ch.join(' · ') }); return J({ flags: pubFlags(M) }) }
      }
      if (r0 === 'team') return J(await team(req, env, U, P, m, url));
      if (r0 === 'desk') { const px = [], r = await desk(req, env, U, P, m, url, undefined, M, px); if (px.length && env.FCM_SA) await bg(ctx, qcPush(env, M, px).catch(e => console.log('qcPush', e.message))); return J(r) } /* ตอบก่อน แล้วค่อยส่งแจ้งเตือน */
      if (r0 === 'sys' && !r1 && m === 'GET') { adm(); return J(await sysInfo(env, M)) }
      if (r0 === 'logout-all' && m === 'POST') { // E3 ออกจากระบบทุกอุปกรณ์ (รวมเครื่องนี้) — token ทุกใบของบัญชีนี้ใช้ไม่ได้ทันที
        if (!U) return E('กรุณาเข้าสู่ระบบ', 401);
        if (U.root) M.rv = rid(); else M.users[U.u].v = rid();
        await putMeta(env, M); await audit(env, U, 'logout-all', { k: 'auth' }); return J({ ok: true });
      }
      if (r0 === 'log' && m === 'GET') { adm(); return J({ log: await env.LAYERS.get('log', { type: 'json' }) || [], max: LOG_MAX }) }
      if (r0 === 'password' && m === 'POST') { // เปลี่ยนรหัสผ่านตัวเอง (ผู้ดูแลหลักเปลี่ยนที่ Secret ADMIN_PASS)
        if (!U) return E('กรุณาเข้าสู่ระบบ', 401); if (U.root) return E('ผู้ดูแลหลักเปลี่ยนรหัสผ่านที่ Secret ADMIN_PASS ใน Cloudflare');
        const b = await body(), r = M.users[U.u];
        if (!same(await pwHash(String(b.old || ''), ub64(r.s), r.i || ITER), r.h)) return E('รหัสผ่านเดิมไม่ถูกต้อง', 401);
        if (String(b.p || '').length < 8) return E('รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร');
        const s = crypto.getRandomValues(new Uint8Array(16)); r.s = b64u(s); r.h = await pwHash(String(b.p), s); r.i = ITER; r.v = rid(); await putMeta(env, M);
        await audit(env, U, 'password', { k: 'auth' }); return J({ ok: true });
      }

      if (r0 === 'account' && r1 === 'delete' && !r2 && m === 'POST') { // DA ลบบัญชีตัวเอง — ใช้ได้แม้ผู้ดูแลปิดสวิตช์เข้าสู่ระบบ
        const b = await body(), u = U ? U.u : nmU(b.u), p = String(b.p || '');
        if (!u || !p) return E('กรุณาใส่ชื่อผู้ใช้และรหัสผ่าน');
        if (u === AU) return E('ผู้ดูแลหลักลบบัญชีจากหน้านี้ไม่ได้ (ตั้งค่าใน Cloudflare)', 403);
        const fk = 'f:' + u.slice(0, 40), f = await env.LAYERS.get(fk, { type: 'json' }) || { n: 0 };
        if (f.n >= 8) return E('ใส่รหัสผิดหลายครั้ง กรุณารอ 15 นาที', 429);
        const r = M.users[u] || (await getSg(env)).find(x => x.u === u); // บัญชี หรือคำขอที่ยังรออนุมัติ
        if (!r || r.x || !same(await pwHash(p, ub64(r.s), r.i || ITER), r.h)) { await env.LAYERS.put(fk, JSON.stringify({ n: f.n + 1 }), { expirationTtl: 900 }); return U ? E('รหัสผ่านไม่ถูกต้อง', 403) : E('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 401) } // มี token = 403 (หน้าเว็บถือ 401 = หมดเวลาเข้าสู่ระบบ แล้วออกจากระบบให้)
        const n = await daRun(env, u); await env.LAYERS.delete(fk); return J({ ok: true, reports: n });
      }
      if (r0 === 'signup') { // SG คำขอบัญชี
        const now = Date.now();
        if (!r1 && m === 'POST') {
          if (!pubFlags(M).sgn) return E('ผู้ดูแลระบบปิดรับคำขอบัญชีชั่วคราว — ติดต่อผู้ดูแลโดยตรง', 403);
          const t = await req.text(); if (t.length > 2048) return E('ข้อมูลยาวเกินไป', 413);
          let b; try { b = JSON.parse(t) || {} } catch { return E('ข้อมูลไม่ใช่ JSON') }
          const fn = String(b.fn || '').trim(), ln = String(b.ln || '').trim(), pos = String(b.pos || ''), o = txt(b.o, 120).trim().replace(/\s+/g, ' '), p = String(b.p || '');
          if (!fn || !ln) return E('กรุณาใส่ชื่อและนามสกุล');
          if (!SG_NM.test(fn) || !SG_NM.test(ln)) return E('ชื่อ/นามสกุลใช้ได้เฉพาะตัวอักษรไทยหรืออังกฤษ (ไม่มีช่องว่าง ตัวเลข หรือคำนำหน้าชื่อ)');
          if (!SG_POS.includes(pos)) return E('กรุณาเลือกตำแหน่ง'); if (!o) return E('กรุณาเลือกหน่วยงาน');
          // 5 ธ.ค. 69 (ผู้ใช้สั่ง): ผู้ขอตั้งชื่อผู้ใช้เอง (USER_RE เหมือนผู้ดูแลเพิ่มผู้ใช้) ใช้เข้าสู่ระบบเท่านั้น · ชื่อที่แสดง/ในรายงาน = ชื่อ นามสกุลจริง (d → by.d) · ไม่ส่ง u (หน้าเว็บรุ่นเก่าในแคช) = ใช้ชื่อ นามสกุลแบบเดิม
          const d = fn + ' ' + ln, uIn = String(b.u ?? '').trim().toLowerCase(), u = uIn || nmU(d);
          if (uIn && !USER_RE.test(uIn)) return E('ชื่อผู้ใช้ใช้ได้เฉพาะ a-z 0-9 _ . - ยาว 3–32 ตัว');
          if (p.length < 8) return E('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'); if (p.length > 200) return E('รหัสผ่านยาวเกินไป');
          if (u === AU || M.users[u]) return E((uIn ? 'ชื่อผู้ใช้นี้มีคนใช้แล้ว — ตั้งชื่ออื่น' : 'มีบัญชีชื่อนี้แล้ว') + ' (ถ้าเป็นบัญชีของคุณ ให้เข้าสู่ระบบ · ลืมรหัสผ่าน ติดต่อผู้ดูแล)', 409);
          const L = await getSg(env, now);
          if (L.some(r => r.u === u)) return E(uIn ? 'ชื่อผู้ใช้นี้มีคำขอรออนุมัติอยู่แล้ว — ตั้งชื่ออื่น' : 'มีคำขอของชื่อนี้รออนุมัติอยู่แล้ว', 409);
          if (L.length >= SG_MAX) return E('คำขอรออนุมัติเต็ม กรุณาติดต่อผู้ดูแลโดยตรง', 429);
          const qk = 'sq:' + await sha(req.headers.get('cf-connecting-ip') || 'x', 16), q = await env.LAYERS.get(qk, { type: 'json' }) || { n: 0 };
          if (q.n >= SG_IP) return E('ส่งคำขอบ่อยเกินไป กรุณารอ 1 ชั่วโมง', 429);
          const s = crypto.getRandomValues(new Uint8Array(16)), r = { id: rid(), u, d, pos, o, ct: txt(b.ct, 80).trim(), nt: txt(b.nt, 300).trim(), s: b64u(s), h: await pwHash(p, s), i: ITER, c: now };
          L.push(r); await env.LAYERS.put('sgn', JSON.stringify(L)); await env.LAYERS.put(qk, JSON.stringify({ n: q.n + 1 }), { expirationTtl: 3600 });
          await audit(env, { u, d }, 'sgn', { k: 'user', id: u, n: d, x: pos + ' · ' + o }); return J({ ok: true });
        }
        adm(); const L = await getSg(env, now);
        if (!r1 && m === 'GET') return J({ req: L.map(pubSg), max: SG_MAX });
        const r = L.find(x => x.id === r1); if (!r) return E('ไม่พบคำขอ (อาจถูกอนุมัติ/ปฏิเสธไปแล้ว)', 404);
        if (m === 'POST') { // อนุมัติ = สร้างบัญชีด้วยรหัสผ่านที่ผู้ขอตั้ง
          if (r.u === AU || M.users[r.u]) return E('มีชื่อผู้ใช้นี้แล้ว — ปฏิเสธคำขอนี้ แล้วให้ผู้ขอส่งใหม่ด้วยชื่ออื่น', 409);
          const b = await body(), gs = new Set(M.groups.map(g => g.id));
          M.users[r.u] = { d: txt(b.d != null ? b.d : r.d, 80), pos: r.pos || '', o: r.o || '', s: r.s, h: r.h, i: r.i, g: (b.g || []).filter(g => gs.has(g)), a: !!b.a, x: false, v: rid(), c: now };
          await putMeta(env, M); await env.LAYERS.put('sgn', JSON.stringify(L.filter(x => x !== r)));
          await audit(env, U, 'user-add', { k: 'user', id: r.u, n: M.users[r.u].d, x: 'อนุมัติคำขอ' + (b.a ? ' · ผู้ดูแล' : '') }); return J({ user: pubU(r.u, M.users[r.u]) });
        }
        if (m === 'DELETE') { await env.LAYERS.put('sgn', JSON.stringify(L.filter(x => x !== r))); await audit(env, U, 'sgn-no', { k: 'user', id: r.u, n: r.d }); return J({ ok: true }) }
      }
      if (r0 === 'layers') {
        if (!r1 && m === 'GET') return J({ layers: M.layers.filter(L => canSee(L, U)).map(L => pubL(L, U)), groups: U && U.a ? M.groups : undefined, sgn: U && U.a ? (await getSg(env)).length : undefined, flags: pubFlags(M) });
        if (!r1 && m === 'POST') { // body = GeoJSON, x-meta = ข้อมูลชั้น (base64url JSON)
          adm(); const d = await readData(req), b = metaHdr(req), L = { id: rid(), name: 'ชั้นข้อมูล', color: '#e8741c', on: false, dl: true, acl: { m: 'login', g: [], u: [] } };
          applyLayer(L, b, M); L.kb = Math.round(d.length / 1024); L.upd = Date.now(); L.by = U.u;
          await env.LAYERS.put('d:' + L.id, d); M.layers.push(L); await putMeta(env, M);
          await audit(env, U, 'layer-add', { k: 'layer', id: L.id, n: L.name, x: L.kb + ' KB' }); return J({ layer: pubL(L, U) });
        }
        const L = M.layers.find(x => x.id === r1);
        if (!L) return E('ไม่พบชั้นข้อมูล', 404);
        if (!r2 && m === 'GET') {
          if (!canSee(L, U)) return E(U ? 'ไม่มีสิทธิ์ดูชั้นนี้' : 'กรุณาเข้าสู่ระบบ', U ? 403 : 401);
          const s = await env.LAYERS.get('d:' + L.id, { type: 'stream' });
          if (!s) return E('ไม่พบข้อมูลของชั้น', 404);
          return new Response(s, { headers: { 'content-type': 'application/geo+json; charset=utf-8', 'cache-control': 'no-store', 'x-upd': String(L.upd), ...CORS } });
        }
        adm();
        if (!r2 && m === 'PUT') { applyLayer(L, await body(), M); L.upd = Date.now(); await putMeta(env, M); await audit(env, U, 'layer-edit', { k: 'layer', id: L.id, n: L.name }); return J({ layer: pubL(L, U) }) }
        if (r2 === 'data' && m === 'PUT') {
          const d = await readData(req); applyLayer(L, metaHdr(req), M); L.kb = Math.round(d.length / 1024); L.upd = Date.now(); L.by = U.u;
          await env.LAYERS.put('d:' + L.id, d); await putMeta(env, M); await audit(env, U, 'layer-data', { k: 'layer', id: L.id, n: L.name, x: L.kb + ' KB' }); return J({ layer: pubL(L, U) });
        }
        if (!r2 && m === 'DELETE') { M.layers = M.layers.filter(x => x !== L); await putMeta(env, M); await env.LAYERS.delete('d:' + L.id); await audit(env, U, 'layer-del', { k: 'layer', id: L.id, n: L.name }); return J({ ok: true }) }
      }

      if (r0 === 'users') {
        adm();
        if (!r1 && m === 'GET') return J({ users: Object.entries(M.users).map(([k, r]) => pubU(k, r)).sort((a, b) => a.u.localeCompare(b.u)), groups: M.groups, root: AU });
        if (!r1 && m === 'POST') {
          const b = await body(), u = String(b.u || '').trim().toLowerCase();
          if (!USER_RE.test(u)) return E('ชื่อผู้ใช้ใช้ได้เฉพาะ a-z 0-9 _ . - ยาว 3–32 ตัว');
          if (u === AU || M.users[u]) return E('มีชื่อผู้ใช้นี้แล้ว', 409);
          if (String(b.p || '').length < 8) return E('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร');
          const s = crypto.getRandomValues(new Uint8Array(16)), gs = new Set(M.groups.map(g => g.id));
          M.users[u] = { d: txt(b.d, 80), s: b64u(s), h: await pwHash(String(b.p), s), i: ITER, g: (b.g || []).filter(g => gs.has(g)), a: !!b.a, x: false, v: rid(), c: Date.now() }; if (b.dk) M.users[u].dk = true; if (b.dh) { if (!qcO(b.o)) return E(QCNO); M.users[u].dh = true } for (const [k, n] of UPO) if (txt(b[k], n).trim()) M.users[u][k] = txt(b[k], n).trim();
          await putMeta(env, M); await audit(env, U, 'user-add', { k: 'user', id: u, n: M.users[u].d, x: [M.users[u].a ? 'ผู้ดูแล' : '', M.users[u].dk ? 'เจ้าหน้าที่ศูนย์' : '', M.users[u].dh ? 'เจ้าหน้าที่ศูนย์ของหน่วยงาน' : ''].filter(Boolean).join(' · ') }); return J({ user: pubU(u, M.users[u]) });
        }
        const r = M.users[r1]; if (!r) return E('ไม่พบผู้ใช้', 404);
        if (m === 'PUT') {
          const b = await body(), gs = new Set(M.groups.map(g => g.id)), ch = [];
          if ((b.dh != null ? b.dh : r.dh) && !qcO(b.o != null ? b.o : r.o)) return E(QCNO);
          if (b.d != null && txt(b.d, 80) !== (r.d || '')) { r.d = txt(b.d, 80); ch.push('ชื่อที่แสดง') }
          for (const [k, n, l] of UPO) if (b[k] != null) { const t = txt(b[k], n).trim(); if (t !== (r[k] || '')) { r[k] = t; ch.push(l) } }
          if (b.g != null) { const g = b.g.filter(g => gs.has(g)); if (g.join() !== (r.g || []).join()) ch.push('กลุ่ม'); r.g = g }
          if (b.a != null && !!b.a !== !!r.a) { r.a = !!b.a; ch.push(r.a ? 'ให้สิทธิ์ผู้ดูแล' : 'ถอนสิทธิ์ผู้ดูแล') }
          if (b.dk != null && !!b.dk !== !!r.dk) { if (b.dk) r.dk = true; else delete r.dk; ch.push(r.dk ? 'ให้สิทธิ์เจ้าหน้าที่ศูนย์' : 'ถอนสิทธิ์เจ้าหน้าที่ศูนย์') }
          if (b.dh != null && !!b.dh !== !!r.dh) { if (b.dh) r.dh = true; else delete r.dh; ch.push((r.dh ? 'ให้สิทธิ์' : 'ถอนสิทธิ์') + 'เจ้าหน้าที่ศูนย์ของหน่วยงาน') }
          if (b.x != null && !!b.x !== !!r.x) { r.x = !!b.x; r.v = rid(); ch.push(r.x ? 'ปิดใช้งาน' : 'เปิดใช้งาน') }
          if (b.p) { if (String(b.p).length < 8) return E('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'); const s = crypto.getRandomValues(new Uint8Array(16)); r.s = b64u(s); r.h = await pwHash(String(b.p), s); r.i = ITER; r.v = rid(); ch.push('ตั้งรหัสผ่านใหม่') }
          await putMeta(env, M); await audit(env, U, 'user-edit', { k: 'user', id: r1, n: r.d, x: ch.join(' · ') }); return J({ user: pubU(r1, r) });
        }
        if (m === 'DELETE') { const dn = r.d; delete M.users[r1]; M.layers.forEach(L => { L.acl.u = (L.acl.u || []).filter(u => u !== r1) }); await putMeta(env, M); await audit(env, U, 'user-del', { k: 'user', id: r1, n: dn }); return J({ ok: true }) }
      }

      if (r0 === 'groups') {
        adm();
        if (!r1 && m === 'GET') return J({ groups: M.groups });
        if (!r1 && m === 'POST') { const b = await body(), n = txt(b.n, 80).trim(); if (!n) return E('กรุณาใส่ชื่อกลุ่ม'); const g = { id: rid().slice(0, 8), n }; M.groups.push(g); await putMeta(env, M); await audit(env, U, 'group-add', { k: 'group', id: g.id, n }); return J({ group: g }) }
        const g = M.groups.find(x => x.id === r1); if (!g) return E('ไม่พบกลุ่ม', 404);
        if (m === 'PUT') { const b = await body(), o = g.n; if (b.n) g.n = txt(b.n, 80).trim() || g.n; await putMeta(env, M); await audit(env, U, 'group-edit', { k: 'group', id: g.id, n: g.n, x: o !== g.n ? 'เดิม ' + o : '' }); return J({ group: g }) }
        if (m === 'DELETE') {
          M.groups = M.groups.filter(x => x !== g);
          Object.values(M.users).forEach(r => { r.g = (r.g || []).filter(x => x !== g.id) });
          M.layers.forEach(L => { L.acl.g = (L.acl.g || []).filter(x => x !== g.id) });
          await putMeta(env, M); await audit(env, U, 'group-del', { k: 'group', id: g.id, n: g.n }); return J({ ok: true });
        }
      }
      if (r0 === 'lineq') {
        if (!U) return E('กรุณาเข้าสู่ระบบ', 401); if (!lqOk(M, U)) return E('ไม่มีสิทธิ์ตรวจรายงานจากกลุ่ม LINE', 403); if (!env.LINEQ) return E('ยังไม่ได้ผูก KV ชื่อ LINEQ กับ Worker นี้', 503);
        if (!r1 && m === 'GET') {
          const l = await env.LINEQ.list({ prefix: 'q:' }), K = l.keys.filter(k => !(k.metadata && k.metadata.z)).slice(-100);
          return J({ items: (await Promise.all(K.map(k => env.LINEQ.get(k.name, { type: 'json' })))).filter(Boolean).sort((a, b) => b.t - a.t) });
        }
        if (/^\d{1,30}$/.test(r1 || '') && m === 'DELETE') { await env.LINEQ.delete('q:' + r1); await audit(env, U, 'lq-del', { k: 'report', id: r1, n: 'LINE' }); return J({ ok: true }) }
      }
      if (r0 === 'reports') {
        const now = Date.now();
        if (!r1 && m === 'GET') { const fy = +url.searchParams.get('fy') || fyOfMs(now); return J({ fy, reports: (await getRep(env, fy)).map(r => repPub(r, U)) }) }
        if (r1 && P[2] === 'trk' && m === 'GET') { const t = /^[a-f0-9]{1,32}$/.test(r1) ? await env.LAYERS.get('t:' + r1, { type: 'json' }) : null; return t ? J({ id: r1, trk: t }) : E('ไม่พบเส้นทางของรายงานนี้', 404) }
        if (!U) return E('กรุณาเข้าสู่ระบบ', 401);
        if (!U.a && !pubFlags(M).rep) return E('ผู้ดูแลระบบปิดรับบันทึกผลตรวจสอบ/การดับไฟชั่วคราว', 403); // SYS สวิตช์ rep (ผู้ดูแลยังบันทึก/แก้ได้)
        if (!r1 && m === 'POST') {
          const b = await repBody(req), lqd = await lqTake(env, M, U, b.lq);
          if (!RES.includes(b.res)) return E('กรุณาเลือกผลการตรวจสอบ');
          const r = { id: rid(), hk: null, hs: null, res: b.res, rai: 0, cs: null, rp: null, ta: null, te: null, un: '', pl: '', moo: '', note: '', pos: null, ar: '', st: '', tm: '', by: { u: U.u, d: U.d }, c: now, m: now };
          applyRep(r, b); r.fy = repFy(r, now); r.trk = null; await repTrk(env, r, b);
          const L = await getRep(env, r.fy); L.push(r);
          await env.LAYERS.put('r:' + r.id, JSON.stringify(r)); await putRep(env, r.fy, L); if (lqd) await lqd();
          await audit(env, U, 'rep-add', { k: 'report', id: r.id, fy: r.fy, n: r.tm || r.ar, x: r.res }); return J({ report: r });
        }
        if (r1 === 'repair' && m === 'POST') { // ผู้ดูแล: สร้างดัชนี rep:<fy> ใหม่จากสำเนา r:<id> (กรณีเขียนชนกัน)
          adm(); const fy = +url.searchParams.get('fy') || fyOfMs(now), L = [];
          let cur; do { const l = await env.LAYERS.list({ prefix: 'r:', cursor: cur }); for (const k of l.keys) { const r = await env.LAYERS.get(k.name, { type: 'json' }); if (r && r.fy === fy) L.push(r) } cur = l.list_complete ? null : l.cursor } while (cur);
          L.sort((a, b) => a.c - b.c); await putRep(env, fy, L); await audit(env, U, 'rep-repair', { k: 'report', fy, x: L.length + ' รายการ' }); return J({ fy, n: L.length });
        }
        const fy = +url.searchParams.get('fy') || fyOfMs(now), L = await getRep(env, fy), r = L.find(x => x.id === r1);
        if (!r) return E('ไม่พบรายงาน (ระบุ ?fy= ให้ตรงปีงบ)', 404);
        if (!repOwn(r, U, now)) return E(r.by && r.by.u === U.u ? 'แก้ไขได้ภายใน 24 ชม. หลังบันทึก (ติดต่อผู้ดูแล)' : 'แก้ไขได้เฉพาะเจ้าของรายงานหรือผู้ดูแล', 403);
        if (m === 'PUT') {
          const b = await repBody(req), lqd = await lqTake(env, M, U, b.lq);
          applyRep(r, b); await repTrk(env, r, b); r.m = now; r.ed = { u: U.u, d: U.d };
          const nf = repFy(r, now); // แก้วันที่ข้ามปีงบ = ย้ายไปดัชนีปีงบใหม่
          if (nf !== fy) { r.fy = nf; await putRep(env, fy, L.filter(x => x !== r)); const N = await getRep(env, nf); N.push(r); await env.LAYERS.put('r:' + r.id, JSON.stringify(r)); await putRep(env, nf, N) }
          else { await env.LAYERS.put('r:' + r.id, JSON.stringify(r)); await putRep(env, fy, L) } if (lqd) await lqd(); await audit(env, U, 'rep-edit', { k: 'report', id: r.id, fy, n: r.tm || r.ar, x: r.res }); return J({ report: r });
        }
        if (m === 'DELETE') { await putRep(env, fy, L.filter(x => x !== r)); await env.LAYERS.delete('r:' + r.id); if (r.trk) await env.LAYERS.delete('t:' + r.id); await audit(env, U, 'rep-del', { k: 'report', id: r.id, fy, n: r.tm || r.ar, x: r.res }); return J({ ok: true }) }
      }
      return E('ไม่พบคำสั่ง', 404);
    } catch (e) { return E(e.message || String(e), e.s || 500) }
  },
};
