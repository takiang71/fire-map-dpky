// ตรวจหน้าเว็บก่อนขึ้น GitHub Pages (ผู้ใช้ขอ 11 พ.ย. 69) — ไม่ต้องติดตั้งแพ็กเกจ (Node 22+ มี WebSocket)
//  1) syntax: แยก <script> ทุกบล็อกใน index.html (+ manual/index.html) คอมไพล์ด้วย vm.Script / JSON.parse บล็อกข้อมูล
//  1b) ไฟล์ workflow .github/workflows/*.yml (scripts/lib/wfcheck.js): ค่าว่าง/key ซ้ำ/สะกดผิด/step ไม่มี run|uses/อ้าง steps.id ที่ไม่มี — ในเครื่อง = ไม่ผ่าน · --ci = คำเตือน
//  2) smoke test: เปิดหน้าใน Chrome headless (เดสก์ท็อป 1440 + มือถือ 390) กดปุ่มเมนู/เครื่องมือหลัก
//     แล้วนับ error ที่ไม่ถูกจับ (Runtime.exceptionThrown) — error เครือข่าย (โหลดไทล์/API ไม่ได้) ไม่นับ
//  3) ?debug=1: มี __LOG/dbg/fetchT + ปุ่ม #dg-cp · fetchT('/__hang', 0.8 วิ) ต้องได้ TimeoutError · ออฟไลน์แล้วกด ↻ ต้องมี toast ภายใน 22 วิ
//     และ __LOG เพิ่ม · ปุ่มคัดลอกได้ JSON (ua/ver/log) · info.debug ใน check.json
//  3b) F4 แดชบอร์ด ?dash ที่ 1920×1080 และ 390: เปิดเอง, KPI ตรง summary.json, ไทล์ 24 ชม. = การ์ดหลัก, ไม่ล้น, ปุ่ม #bDash/×/ดงใหญ่
//  4) จำลองเบราว์เซอร์รุ่นเก่า (ลบ DecompressionStream ก่อนโหลดหน้า) → ต้องขึ้นกล่อง #oldb เต็มจอ
//
// ใช้ในเครื่อง:  node scripts/check_site.js            (ตรวจ index.html ในโฟลเดอร์โปรเจกต์)
//               node scripts/check_site.js _site       (ตรวจผลของ build_site)
//               node scripts/check_site.js --quick     (13 ธ.ค. 69 ผู้ใช้ขอ: เฉพาะข้อ 1/1b + lint ไม่กี่วินาที ไม่เปิด Chrome — สำหรับแก้เล็ก ดู docs/arch/testing.md)
// ใน Actions (16 ธ.ค. 69 แยกเป็นสองส่วน — scripts/lib/ckgate.js):
//   check.yml: node scripts/check_site.js _site --full = ตรวจเต็ม เขียน _site/check.json (ล้มในเบราว์เซอร์ = ลองใหม่ 1 รอบ) · exit 0 เมื่อได้ผลผ่าน/ไม่ผ่าน, 2 = ตรวจไม่ได้
//   site.yml:  node scripts/check_site.js _site --ci   = ด่าน ไม่เปิด Chrome: ใช้ผลของ sha นี้ (index.html + โค้ดไฟล์นี้) จาก .state/check.json (branch check) หรือ check.json บนเว็บ
//          ไม่มีผล = สั่ง workflow check แล้วใช้หน้าเว็บฉบับเดิมไปก่อน (check.json pending + since) · ไม่ผ่าน = ใช้ฉบับเดิม
//          "ใช้ฉบับเดิม" = แทน _site/index.html + sw.js ด้วยฉบับบนเว็บ — live.json/ข้อมูลอื่นยังขึ้นตามปกติ · exit 0 เสมอ
//   exit code (ไม่ใช่ --ci): 0 ผ่าน · 1 ไม่ผ่าน · 2 ตรวจในเบราว์เซอร์ไม่ได้ (หา/เปิด Chrome ไม่ได้)
// ตัวแปร: CHROME = ที่อยู่ Chrome · SITE_URL = เว็บที่ใช้เทียบ/ดึงฉบับก่อนหน้า · CHECK_FORCE=1 ตรวจใหม่แม้ sha เดิม
//        UNIT=failure (--ci, site.yml ส่งผลขั้น node --test test/) = ชุดทดสอบหน่วยไม่ผ่าน → ถือว่าไม่ผ่าน ใช้ฉบับบนเว็บ ไม่ใช้ผลเดิม
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm'), http = require('http'), crypto = require('crypto');
const { spawn } = require('child_process');
const WF = require('./lib/wfcheck'), CSP = require('./lib/csp'), LINT = require('./lint_html'), CHP = require('./lib/chprof'), GATE = require('./lib/ckgate'), { siteJs, siteCode } = require('./lib/sitejs');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2), FULL = args.includes('--full'), CI = args.includes('--ci') || FULL, QUICK = !CI && args.includes('--quick'), UNIT_FAIL = CI && process.env.UNIT === 'failure';
const PART = CI ? '' : process.env.CK_PART || ''; const STEP = !CI && process.env.CK_STEP ? new RegExp(process.env.CK_STEP) : null; /* CK_STEP=regex = รันเฉพาะขั้นที่ชื่อตรง (หาสาเหตุ — ผลผ่านไม่นับเป็นรันเต็ม) */
/* CK_PART=desk|mob|rest (ในเครื่อง) = แบ่งตรวจ 3 ส่วนรันพร้อมกันได้ ต้องผ่านครบทั้ง 3 จึงเท่ากับรันเต็ม */
const DIR = path.resolve(ROOT, args.find(a => !a.startsWith('--')) || '.');
const SITE = (process.env.SITE_URL || 'https://takiang71.github.io/fire-map-dpky/').replace(/\/?$/, '/');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const STEP_TO = 180e3; // ขั้นใน DESK/MOB: นานกว่าเพดานรอในหน้าที่ยาวที่สุด (TRKY 600×250 ms = 150 วิ) — เดิม 30 วิ ทำให้ DEM โหลดช้าแล้วขั้นล้มทั้งที่ยังรออยู่
const t0 = Date.now();
// ปิดโปรแกรมหลังปล่อย handle ที่ค้าง (process.exit ทันทีบน Windows เคยเจอ assertion UV_HANDLE_CLOSING)
const quit = c => { process.exitCode = c; setTimeout(() => process.exit(c), 800) };

// ---------- 1) syntax ----------
// สำเนา scripts/lib/orbit.js ที่ฝังใน index.html ต้องตรงกับไฟล์ต้นฉบับ (แก้ที่ lib แล้วลืม node scripts/embed_orbit.js)
// F2 (16 พ.ย. 69): scripts/lib/risk.js (RISK-LIB) ตรวจแบบเดียวกัน — node scripts/embed_risk.js
function orbLib(file, name = 'orbit', tag = 'ORB') {
  const B = `/*${tag}-LIB-BEGIN*/`, E = `/*${tag}-LIB-END*/`, cut = t => { const i = t.indexOf(B), j = t.indexOf(E); return i < 0 || j < i ? null : t.slice(i, j + E.length) };
  const lib = path.join(ROOT, 'scripts', 'lib', name + '.js'); if (!fs.existsSync(file) || !fs.existsSync(lib)) return [];
  /* _site: โค้ดอยู่ใน js/ (#embapp #lzix — B1 เฟส 2/3) */
  const a = cut(siteCode(fs.readFileSync(file, 'utf8'), path.dirname(file))), b = cut(fs.readFileSync(lib, 'utf8').replace(/\r\n/g, '\n'));
  return a === b || a && b && a === require('./lib/stripjs').stripJs(b) /* _site ตัดหมายเหตุแล้ว (25 ธ.ค. 69) */ ? [] : [`${path.relative(ROOT, file).replace(/\\/g, '/')}: สำเนา scripts/lib/${name}.js ${a ? 'ไม่ตรงกับต้นฉบับ' : 'หายไป'} — รัน node scripts/embed_${name}.js`];
}
function syntax(file) {
  const errs = [];
  if (!fs.existsSync(file)) return errs;
  const h = fs.readFileSync(file, 'utf8'), rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi; let m, n = 0;
  while ((m = re.exec(h))) {
    const at = m[1] || '', code = m[2], line = h.slice(0, m.index + m[0].indexOf('>') + 1).split('\n').length;
    if (/\ssrc\s*=/.test(at)) continue;
    const ty = (at.match(/type\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || '';
    n++;
    if (/json/i.test(ty)) { try { JSON.parse(code) } catch (e) { errs.push(`${rel}:${line} ข้อมูล JSON ${(at.match(/id="([^"]+)"/) || [])[1] || ''} อ่านไม่ได้: ${e.message}`) } continue }
    /* x-emb-app = สคริปต์แอปที่ build_site พักไว้ให้ตัวโหลดรันหลังข้อมูลฝังมาครบ (B1) · x-lazy = โค้ดโหลดเมื่อใช้ใน repo (B1 เฟส 2 — lzJs) */
    if (ty && !/javascript|module|x-emb-app|x-lazy/i.test(ty)) continue;
    try { new vm.Script(code, { filename: rel, lineOffset: line - 1 }) }
    catch (e) { const w = (e.stack || '').split('\n')[0]; errs.push(`${w.includes(rel) ? w : rel + ':' + line} ${e.name}: ${e.message}`) }
  }
  // B1: _site/index.html มีดัชนี #emb → ไฟล์ data/emb/*.json ต้องมีและเป็น JSON
  const ix = h.match(/<script type="application\/json" id="emb">([\s\S]*?)<\/script>/);
  if (ix) for (const [id, u] of Object.entries(JSON.parse(ix[1]))) { try { JSON.parse(fs.readFileSync(path.join(path.dirname(file), u), 'utf8')) } catch (e) { errs.push(`${rel} ข้อมูลฝัง ${id} (${u}) อ่านไม่ได้: ${e.message.slice(0, 120)}`) } }
  // B1 เฟส 2: _site/index.html มีดัชนี #lzix → ไฟล์ js/<n>.<sha8>.js ต้องมีและคอมไพล์ได้
  // B1 เฟส 3: #embapp → สคริปต์แอป js/app.<sha8>.js (รันตอนเปิดหน้า) ตรวจแบบเดียวกัน
  const SJ = siteJs(h), LZ = [...SJ.lz, ...[...new Set(SJ.app)].map(u => ['แอป', u])];
  for (const [n, u] of LZ) { const f = path.join(path.dirname(file), u);
    try { new vm.Script(fs.readFileSync(f, 'utf8'), { filename: path.relative(ROOT, f).replace(/\\/g, '/') }) }
    catch (e) { errs.push(`${rel} โค้ดโหลดเมื่อใช้ ${n} (${u}) ${e.code === 'ENOENT' ? 'ไม่มีไฟล์' : (e.stack || '').split('\n')[0] + ' ' + e.name + ': ' + e.message}`) } }
  console.log(`syntax ${rel}: ${n} บล็อก${ix ? ' + ข้อมูลฝังแยกไฟล์ ' + Object.keys(JSON.parse(ix[1])).length : ''}${SJ.app.length ? ' + โค้ดแอป ' + new Set(SJ.app).size + ' ไฟล์' : ''}${SJ.lz.length ? ' + โค้ดโหลดเมื่อใช้ ' + SJ.lz.length + ' ไฟล์' : ''}, ผิด ${errs.length}`);
  return errs;
}

// ---------- 2) smoke test ใน Chrome ----------
function findChrome() {
  const c = [process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  return c.find(p => p && fs.existsSync(p));
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.gz': 'application/gzip' };
function serve(dir) {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    // ปลายทางที่ไม่ตอบ 5 วิ — ใช้ตรวจว่า fetchT ตัดตามเวลาที่กำหนด (A2)
    if (p === '/__hang') { setTimeout(() => { try { r.writeHead(204); r.end() } catch (e) { } }, 5000); return }
    const f = path.join(dir, p);
    if (!f.startsWith(dir) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end() }
    const hd = { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' };
    // E2: หน้า HTML ได้ CSP แบบรายงานอย่างเดียว (scripts/lib/csp.js) เหมือน serve.js / sw.js บนโฮสต์ — ไม่บล็อกอะไร
    if (path.extname(f).toLowerCase() === '.html') hd[CSP.HEADER] = CSP.policy(siteCode(fs.readFileSync(f, 'utf8'), path.dirname(f)));
    r.writeHead(200, hd); fs.createReadStream(f).pipe(r);
  });
  return new Promise(res => s.listen(0, '127.0.0.1', () => res(s)));
}
// error ที่มาจากเครือข่าย/ต้นทางภายนอก ไม่ใช่โค้ดเรา
const NET = /Failed to fetch|NetworkError|Load failed|AJAXError|AbortError|aborted|timed? ?out|ERR_|net::|status (0|4\d\d|5\d\d)|HTTP [45]\d\d|Unexpected token '<'|is not valid JSON|webgl|WebGL/i;

// D4 ค้นหา (16 พ.ย. 69): พิมพ์ในช่อง #gz-q แล้วรอผลแรกตรงเงื่อนไข ≤10 วิ (admin.json/ranger.json โหลดตอนเปิดช่องครั้งแรก)
const GZQ = (q, cond) => `(async()=>{const i=document.getElementById('gz-q');if(!i||document.getElementById('gz').hidden)return 'error: ช่องค้นหาไม่เปิด';i.value=${JSON.stringify(q)};i.dispatchEvent(new Event('input'));const ok=e=>e&&(${cond});for(let k=0;k<40&&!ok(GZ.R[0]);k++)await new Promise(r=>setTimeout(r,250));const e=GZ.R[0];return ok(e)?'':'error: ค้น '+${JSON.stringify(JSON.stringify(q))}+' ได้ '+(e?e.k+' '+e.n:'ไม่มีผล')+' · '+document.getElementById('gz-n').textContent})()`;
const GZ4 = [['  ค้น "บุพราหมณ์"', GZQ('บุพราหมณ์', "e.k==='tm'&&e.n==='ต.บุพราหมณ์'&&/อ\.นาดี/.test(e.s)")], ['  ค้น "ทับลาน"', GZQ('ทับลาน', "e.k==='pa'&&e.n==='อุทยานแห่งชาติทับลาน'")], ['  ค้น "47 820000 1560000"', GZQ('47 820000 1560000', "e.k==='co'&&Math.abs(e.pt[1]-14.09275)<1e-4&&Math.abs(e.pt[0]-101.96324)<1e-4")], ['  ค้น "14.1,101.9"', GZQ('14.1,101.9', "e.k==='co'&&Math.abs(e.pt[1]-14.1)<1e-6&&Math.abs(e.pt[0]-101.9)<1e-6")]];
/* 25 ธ.ค. 69: ค้นหมู่บ้านจาก Longdo (GZL, คำตอบจำลอง) — พบในเว็บ = ไม่เรียกเอง · ไม่พบ = เรียกเอง 1 ครั้ง · ชื่อเป็น HTML ไม่รัน · ป๊อปอัปมีเครดิต · คีย์ถูกปฏิเสธ = ปุ่มลองใหม่ */
const GZLK = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),w=async f=>{for(let i=0;i<60&&!f();i++)await sl(100);return f()},F0=fetchT,I=document.getElementById('gz-q'),B=document.getElementById('gz-l'),K='k'.repeat(32),R0=RDT,U=[];let bad=0;
 const T=q=>{I.value=q;I.dispatchEvent(new Event('input'))},lg=()=>GZ.R.filter(e=>e.k==='lg');
 try{RDT=null;GZL.c.clear();window.fetchT=function(u,...a){u=String(u);if(u.includes('radar/index.json'))return Promise.resolve(new Response(JSON.stringify({lk:K})));if(u.includes('search.longdo.com')){U.push(u);return Promise.resolve(new Response(bad?"throw 'Search Service API Key Error';":JSON.stringify({data:[{type:'poi',name:'บ้านทดสอบ<img src=x onerror=window.__gzx=1>',lat:14.36,lon:101.88,tag:['village_official'],address:'หมู่ที่ 5 ต.ไทยสามัคคี อ.วังน้ำเขียว จ.นครราชสีมา 30370'}]})))}return F0.call(this,u,...a)};
  if(!await w(()=>!Object.values(GZ.st).includes('…')))return 'error: รายชื่อในเว็บโหลดไม่เสร็จ';
  T('ทับลาน');await sl(1500);if(U.length)return 'error: พบในเว็บแล้วแต่ยังเรียก Longdo เอง (เปลืองโควตา)';if(B.hidden||B.getBoundingClientRect().height<40)return 'error: ไม่มีปุ่มค้นเพิ่มจาก Longdo';
  B.click();if(!await w(()=>lg().length===1))return 'error: กดค้นเพิ่มแล้วไม่มีผล Longdo';if(GZ.R[GZ.sel].k!=='lg'||!/จาก Longdo Map/.test(document.getElementById('gz-r').textContent)||!B.hidden)return 'error: ไม่เลื่อนไปผล Longdo/ไม่มีหัวข้อ';
  T('14.1,101.9');await sl(1300);if(U.length!==1||!B.hidden)return 'error: ส่งพิกัดไป Longdo';
  T('ฆฆทดสอบ');if(!await w(()=>lg().length===1))return 'error: ไม่พบในเว็บแล้วไม่ค้น Longdo เอง';if(U.length!==2||!U[1].includes('key='+K))return 'error: เรียก Longdo '+U.length+' ครั้ง';
  I.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await sl(400);const p=GZ.pop&&GZ.pop.getElement();if(!p||!/หมู่บ้าน/.test(p.textContent)||!p.querySelector('a[href="https://map.longdo.com/"]'))return 'error: ป๊อปอัปไม่มีชนิด/เครดิต Longdo';if(window.__gzx||p.querySelector('img'))return 'error: ชื่อจาก Longdo รันเป็น HTML';
  bad=1;T('ฆฆผิดพลาด');if(!await w(()=>/ลองใหม่/.test(B.textContent)))return 'error: คีย์ถูกปฏิเสธแล้วไม่บอก';return ''}
 finally{window.fetchT=F0;RDT=R0;GZL.c.clear();GZL.st='';GZL.q='';clearTimeout(GZL.t);gzClr();T('');await sl(200)}})()`;
// B2 (17 พ.ย. 69) งานหนักใน Web Worker (WJ): ต้องรอข้อความ "กำลังคำนวณ…" หายก่อนอ่านตัวเลข · ตัวเลขต้องเท่ากับการคำนวณบน main thread (fallback) · Worker ต้องถูกใช้จริง (ไม่งั้นเตือน)
// ลูกศรทิศลมสถานีกรมอุตุฯ (24 ธ.ค. 69): ชั้น tmd-a เคยไม่ถูกสร้างเพราะสูตร icon-size ผิด แล้ว catch กลืนไป
const TMARR = `(async()=>{for(let k=0;k<40&&!map.getLayer('tmd-c');k++)await new Promise(r=>setTimeout(r,250));if(!map.getLayer('tmd-c'))return 'ข้อมูลสถานีกรมอุตุฯ โหลดไม่ได้ (ข้ามการตรวจลูกศร)';return map.getLayer('tmd-a')?'':'error: ชั้นลูกศรลม tmd-a ไม่ถูกสร้าง'})()`;
const WAIT = (cond, n) => `for(let k=0;k<${n}&&!(${cond});k++)await new Promise(r=>setTimeout(r,250));`;
// ชั้นความสูงเรือนยอด GEM-15 (19 พ.ย. 69): ตารางในกล่อง #ch-a ขึ้น (มีไร่) · chAt กลางเขาใหญ่ได้ 0–60 ม. · ถอดไทล์ซูม 13 ได้ค่าไม่ใช่ 255 ทั้งแผ่น
const CHWAIT = `(async()=>{const T=()=>document.getElementById('ch-a').textContent;${WAIT(`/ไร่|ไม่สำเร็จ/.test(T())`, 160)}if(!/ไร่/.test(T()))return 'error: กล่องความสูงเรือนยอดไม่ขึ้นตาราง ('+T().slice(0,60)+')';
 const v=await chAt(101.37,14.40);if(!(v>=0&&v<=60))return 'error: chAt กลางเขาใหญ่ได้ '+v;const j=CHX.ix,y=Object.keys(j.rows)[5],x=j.rows[y][0],d=await chPx(13,x,+y);return d.some(q=>q!==255)?'':'error: ไทล์ความสูงเรือนยอดว่างทั้งแผ่น'})()`;
const HC2563 = `(async()=>{const s=document.getElementById('hc-s');if(!s||!s.querySelector('option[value="y2563"]'))return 'ไม่พบตัวเลือกปีงบ 2563 ในกล่องกองจุดความร้อน';s.value='y2563';s.dispatchEvent(new Event('change'));
 const T=()=>document.getElementById('hc-a').textContent;${WAIT(`!/กำลังคำนวณ/.test(T())&&HCC&&HCC.k.startsWith('y2563|')`, 240)}
 if(/กำลังคำนวณ/.test(T()))return 'error: กองจุดความร้อนปีงบ 2563 ยังขึ้น "กำลังคำนวณ…" หลัง 60 วิ';if(!HCC||!HCC.k.startsWith('y2563|'))return 'error: HCC ไม่ใช่ปีงบ 2563 ('+(HCC&&HCC.k.slice(0,20))+')';
 if(!HCC.P.length||!HCC.C.length||!T().includes(nf(HCC.P.length)+' จุด'))return 'error: กล่องกองจุดความร้อนไม่แสดงตัวเลข ('+T().slice(0,80)+')';
 window.__ckWJ=Object.assign(window.__ckWJ||{},{worker:!!WJ.w&&!WJ.dead,hc:{n:HCC.P.length,C:HCC.C.length,G:HCC.G.length,rai:Math.round(HCC.G.reduce((s,g)=>s+g.rai,0))}});
 return WJ.w&&!WJ.dead?'':'Worker ไม่ได้ถูกใช้ (คำนวณบน main thread: '+(WJ.dead?'dead':'ไม่ได้สร้าง')+')'})()`;
// คำนวณซ้ำบน main thread ด้วยโค้ดชุดเดียวกับ fallback (WJ.main0 + hcFin) แล้วเทียบกับผลจาก Worker ทุกค่า (จำนวนกอง, ไร่, วงแหวน, จุดเริ่มต้น)
const HCSYNC = `(()=>{const H=HCC;if(!H)return 'error: ไม่มี HCC';const P=H.P,N=P.length,lo=new Float64Array(N),la=new Float64Array(N),d=new Float64Array(N);P.forEach((p,i)=>{lo[i]=p.lo;la[i]=p.la;d[i]=p.d});
 const M=hcFin(H.k,H.R,P.map(p=>Object.assign({},p)),WJ.main0('hcGroups',[{lo,la,d,HCD,HCG,HCR}])),key=X=>JSON.stringify([X.C.map(c=>[c.n,c.d,c.c,c.g]),X.G.map(g=>[g.n,g.rai,g.ring,g.path,g.ign.c,g.ign.d,g.ign.t,g.cl])]);
 return key(M)===key(H)?'':'error: ผล Worker ≠ main thread (กอง '+H.C.length+'/'+M.C.length+' กองรวม '+H.G.length+'/'+M.G.length+')'})()`;
const BNWAIT = `(async()=>{const T=()=>document.getElementById('bn-a').textContent;${WAIT(`!/กำลังโหลด|กำลังคำนวณ/.test(T())&&T().length>10&&(!BNCUR||BNCUR.k===BNK)`, 360)}
 if(/ไม่สำเร็จ/.test(T()))return 'พื้นที่เผาไหม้: '+T().slice(0,100);if(/กำลัง/.test(T()))return 'error: พื้นที่เผาไหม้ยังขึ้น "'+T().slice(0,30)+'" หลัง 90 วิ';
 if(!BNCUR||BNCUR.k!==BNK||!/ไร่/.test(T()))return 'error: กล่องพื้นที่เผาไหม้ไม่แสดงตัวเลข ('+T().slice(0,80)+')';
 window.__ckWJ=Object.assign(window.__ckWJ||{},{bn:{k:BNK,runs:BNCUR.R.length,rai:Math.round(BNCUR.R.reduce((s,o)=>s+(S.xdy&&o.dy?0:o.n*BNPX),0))}});return ''})()`;
// B2 ต่อ (17 พ.ย. 69): ไทล์ burn/brep วาดใน Worker ต้องได้พิกเซลเท่ากับวาดบน main thread (bnTile0/rpTile0 = ทางเดิม) ทุกไทล์ที่สุ่ม
// และจุดความร้อนใกล้รอยเผา (bnHotP ใน Worker) ต้องเท่ากับ bnHot เดิมทุกแถว · Worker วาดไม่ได้ (คืน null) = error
const PXH = `const hash=async ab=>{const bm=await createImageBitmap(new Blob([ab],{type:'image/png'})),c=new OffscreenCanvas(256,256),g=c.getContext('2d');g.drawImage(bm,0,0);const d=g.getImageData(0,0,256,256).data;let h=2166136261,n=0;for(let i=0;i<d.length;i++)h=Math.imul(h^d[i],16777619)>>>0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return h+':'+n};
 const pick=(R,zs)=>{const L=[];for(const z of zs)for(const f of [0,.5,.99]){const o=R[Math.floor(f*(R.length-1))];if(o)L.push([z,Math.floor((o.bb[0]+o.bb[2])/2*2**z),Math.floor((o.bb[1]+o.bb[3])/2*2**z)])}return L};`;
const BNTILE = `(async()=>{const D=BNCUR;if(!D||!D.pk||!D.R.length)return 'ข้าม';if(typeof OffscreenCanvas==='undefined')return 'ไม่มี OffscreenCanvas';${PXH}
 const C=Object.assign({},D,{R:D.R.map(o=>Object.assign({},o)),hsDone:0,hsP:null});bnHot(C);const dh=D.R.findIndex((o,i)=>o.hs!==C.R[i].hs);if(dh>=0||C.hsPre!==D.hsPre)return 'error: จุดความร้อนใกล้รอยเผา Worker ≠ main thread (แถว '+dh+')';
 let n=0;for(const xh of [false,true])for(const [z,x,y] of pick(D.R,[9,12,15])){const w=await bnTileW(D,z,x,y,!!S.xdy,xh);if(!w)return 'error: Worker วาดไทล์พื้นที่เผาไหม้ไม่ได้ ('+z+'/'+x+'/'+y+')';
  const a=await hash(w),b=await hash(await bnTile0(D,z,x,y,!!S.xdy,xh));if(a!==b)return 'error: ไทล์พื้นที่เผาไหม้ '+z+'/'+x+'/'+y+(xh?' (เน้นสี)':'')+' Worker ≠ main thread ('+a+' / '+b+')';n++}
 window.__ckWJ=Object.assign(window.__ckWJ||{},{bnTiles:n,hs:D.R.filter(o=>o.hs).length});return ''})()`;
const RPTILE = `(async()=>{const T=()=>document.getElementById('rp-a').textContent;${WAIT(`typeof RPV!=='undefined'&&RPV&&!/กำลัง/.test(T())`, 240)}
 if(!RPV)return /ไม่สำเร็จ/.test(T())?'เผาซ้ำซาก: '+T().slice(0,80):'error: พื้นที่เผาซ้ำซากไม่ขึ้นใน 60 วิ';if(typeof OffscreenCanvas==='undefined')return '';${PXH}
 let n=0;for(const mn of [1,2])for(const [z,x,y] of pick(RPV.R.filter(o=>o.c>=mn),[9,13])){const w=await rpTileW(RPV,z,x,y,mn,!!S.xdy);if(!w)return 'error: Worker วาดไทล์เผาซ้ำซากไม่ได้';
  const a=await hash(w),b=await hash(await rpTile0(RPV,z,x,y,mn,!!S.xdy));if(a!==b)return 'error: ไทล์เผาซ้ำซาก '+z+'/'+x+'/'+y+' m'+mn+' Worker ≠ main thread';n++}
 window.__ckWJ=Object.assign(window.__ckWJ||{},{rpTiles:n,rpRows:RPV.R.length});return ''})()`;
// ภูมิประเทศ: อช.เขาใหญ่ (รูปใหญ่สุดของแนวเขต) เส้นชั้นความสูง 20 ม. แล้วความลาดชัน — DEM จาก AWS (เน็ต) โหลดไม่ได้ = เตือน
const TRWAIT = (cond, n) => `${WAIT(`(TR.R&&TR.st===''&&(${cond}))||(TR.st&&!/^กำลัง/.test(TR.st))`, n)}if(TR.st&&/โหลดข้อมูลความสูง/.test(TR.st))return 'ภูมิประเทศ: '+TR.st;if(TR.st)return 'error: ภูมิประเทศ: '+TR.st;if(!TR.R||!(${cond}))return 'error: ภูมิประเทศไม่มีผลตามที่คาด';`;
const TRKY = `(async()=>{const g=JSON.parse(document.getElementById('geo').textContent).cons.features.find(f=>/เขาใหญ่/.test(f.properties.name)).geometry,P=g.type==='Polygon'?g.coordinates[0]:g.coordinates.map(p=>p[0]).sort((a,b)=>msArea(b)-msArea(a))[0];
 TR.t='c';TR.iv=20;trUse(P,0);${TRWAIT(`TR.R.t==='c'&&TR.R.iv===20`, 600)}if(!(TR.R.nl>0&&TR.R.el.mx>TR.R.el.mn))return 'error: เส้นชั้นความสูงเขาใหญ่ว่าง';
 window.__ckWJ=Object.assign(window.__ckWJ||{},{tr:{rai:Math.round(TR.R.A/1600),mn:Math.round(TR.R.el.mn),mx:Math.round(TR.R.el.mx),nl:TR.R.nl,km:Math.round(TR.R.len/1000)}});return ''})()`;
const TRSLOPE = `(async()=>{if(!TR.R)return 'ข้าม';TR.t='s';trRun();${TRWAIT(`TR.R.t==='s'`, 600)}const ok=TR.R.sw>0&&TR.R.cnt.length===7;TR.t='c';TR.iv=10;return ok?'':'error: ความลาดชันเขาใหญ่ว่าง'})()`;
// ขั้นตอนที่กดในหน้า: [ชื่อ, โค้ด JS] — ไม่พบปุ่ม = เตือน (ไม่นับเป็นผิด) · ปุ่มปิดกดเฉพาะเมื่อมองเห็น
// E2 (16 พ.ย. 69): KML ที่ชื่อไฟล์/ชื่อชั้น/ชื่อวัตถุ/คำอธิบาย (CDATA)/ExtendedData เป็น <img src=x onerror=alert(1)> ผ่าน GIO.load (ulImport)
// → รายการชั้น + ป๊อปอัปวัตถุต้องแสดงเป็นข้อความ: alert ไม่ถูกเรียก, ไม่มี <img src="x"> ในหน้า, ข้อความ "<img src=x" อยู่ใน textContent · แล้วลบชั้นทดสอบ
const XSS = `(async()=>{const P='<img src=x onerror=alert(1)>',X=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'),sl=ms=>new Promise(r=>setTimeout(r,ms));
 window.__xss=0;window.alert=()=>{window.__xss++};
 const kml='<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>'+X(P)+'</name><Placemark><name>'+X(P)+'</name><description><![CDATA['+P+' <b>ตัวหนา</b>]]></description><ExtendedData><Data name="'+X(P)+'"><value>'+X(P)+'</value></Data><SchemaData><SimpleData name="f">'+X(P)+'</SimpleData></SchemaData></ExtendedData><Point><coordinates>101.9,14.3,0</coordinates></Point></Placemark></Document></kml>';
 if(typeof ulImport!=='function'||typeof GIO==='undefined')return 'error: ไม่มี ulImport/GIO';
 const n0=UL.L.length;await ulImport([new File([kml],P+'.kml',{type:'application/vnd.google-earth.kml+xml'})]);await sl(700);
 if(UL.L.length!==n0+1)return 'error: นำเข้า KML ทดสอบไม่ได้';
 const l=UL.L[UL.L.length-1],k='l'+l.id,f=l.fc.features[0];ulList();ulPop(k,f.properties._id,{lng:101.9,lat:14.3});await sl(500);
 const pp=document.querySelector('.maplibregl-popup'),e=[];
 if(window.__xss)e.push('alert ถูกเรียก '+window.__xss+' ครั้ง');
 if(document.querySelector('img[src="x"]'))e.push('มี <img src="x"> ในหน้า (HTML จากไฟล์ถูกแปลเป็นแท็ก)');
 if(!pp)e.push('ไม่มีป๊อปอัปวัตถุ');else if(!pp.textContent.includes(P))e.push('ป๊อปอัปไม่แสดงชื่อ/คำอธิบายเป็นข้อความ');
 if(!(document.getElementById('ul-ll')||document.body).textContent.includes(P))e.push('รายการชั้นไม่แสดงชื่อเป็นข้อความ');
 window.__ckXss={popup:pp?pp.textContent.split(P).length-1:0,list:(document.getElementById('ul-ll')||document.body).textContent.split(P).length-1,alert:window.__xss};
 UL.L=UL.L.filter(x=>x!==l);clearTimeout(ulT[l.id]);try{ULDB.del(l.id).catch(()=>{})}catch(_){}try{ulDrop(k)}catch(_){}if(ULP)ULP.remove();ulList();
 return e.length?'error: XSS — '+e.join(' · '):''})()`;
// E3 (17 พ.ย. 69): หลังบ้านชั้นข้อมูล — แท็บ "บันทึกการใช้งาน" (ผู้ดูแล) + ปุ่ม "ออกจากระบบทุกอุปกรณ์" + ตรวจขนาด 8 MB ก่อนอัปโหลด
// ใช้ ulApi จำลองในหน้า (ไม่ต่อ Worker จริง ไม่ล็อกอินจริง) แล้วคืนค่าเดิม · ชื่อชั้นในบันทึกเป็น HTML ต้องแสดงเป็นข้อความ · มือถือ: ตารางบันทึกต้องไม่ล้นแนวนอน
// B1 เฟส 2: โค้ดหลังบ้านอยู่ในบล็อก/ไฟล์ lz-adm — ขั้นนี้กด ulAdmin (สตับ → lzJs โหลด → ฟังก์ชันจริง) ตามทางของผู้ใช้จริง แล้วจึงตรวจว่า ulALog มีแล้ว
const E3UI = `(async()=>{if(typeof ulAdmin!=='function'||typeof ulLogAll!=='function'||typeof lzJs!=='function')return 'error: ไม่มี ulAdmin/ulLogAll/lzJs';
 window.__ckLZ={stub:typeof ulALog!=='function',via:document.getElementById('lzix')?'js/ (_site)':document.getElementById('lz-adm')?'บล็อกในหน้า':'?'};
 const o=ulApi,me=UL.me,tk=UL.tok,op=UL.open,sl=ms=>new Promise(r=>setTimeout(r,ms)),calls=[],c0=window.confirm,X='<img src=x onerror=alert(1)>';window.__xss=window.__xss||0;window.alert=()=>{window.__xss++};
 ulApi=async(p,x={})=>{calls.push(p);if(p==='/users')return{users:[],groups:[],root:'admin'};if(p==='/layers')return{layers:[],groups:[]};
  if(p==='/log')return{log:[{t:Date.now(),u:'admin',d:'ผู้ดูแลหลัก',a:'layer-add',k:'layer',id:'ab12',n:X,x:'12 KB'},{t:Date.now()-6e4,u:'somchai',d:'สมชาย',a:'rep-add',k:'report',id:'cd34',fy:2570,n:'บุพราหมณ์|นาดี|ปราจีนบุรี',x:'none'},{t:Date.now()-12e4,u:'somchai',d:'สมชาย',a:'login',k:'auth'}],max:200};
  if(p==='/logout-all')return{ok:true};return o(p,x)};
 try{UL.me={u:'admin',d:'ผู้ดูแลหลัก',a:true,root:true,g:[]};UL.tok='ck-fake';
  const big='{"type":"FeatureCollection","features":[{"properties":{"n":"'+'ก'.repeat(2.9e6)+'"}}]}';let er='';try{await o('/layers',{method:'POST',body:big})}catch(e){er=e.message}
  if(!/ใหญ่เกิน 8 MB/.test(er))return 'error: ไม่ตรวจขนาด 8 MB ก่อนอัปโหลด ('+er+')';
  await ulAdmin('log');if(typeof ulALog!=='function')return 'error: กดหลังบ้านแล้วโหลดโค้ด lz-adm ไม่ได้ (ไม่มี ulALog)';for(let k=0;k<20&&!document.getElementById('ua-lt');k++)await sl(100);
  const b=document.getElementById('ua-b'),t=b?b.textContent:'';if(!document.getElementById('ua-lt'))return 'error: แท็บบันทึกการใช้งานไม่มีตาราง: '+t.slice(0,100);
  if(!/อัปโหลดชั้นใหม่/.test(t)||!/บันทึกผลตรวจสอบ/.test(t)||!/ต\\.บุพราหมณ์ อ\\.นาดี/.test(t)||!/ไม่พบไฟ/.test(t)||!t.includes(X))return 'error: บันทึกแสดงไม่ครบ: '+t.slice(0,160);
  if(document.querySelector('img[src="x"]')||window.__xss)return 'error: XSS ในบันทึกการใช้งาน';
  const sel=document.getElementById('ua-lk');sel.value='report';sel.dispatchEvent(new Event('change'));if(document.querySelectorAll('#ua-lt tr').length!==2)return 'error: กรองประเภท "ผลตรวจสอบ" ไม่ได้ 1 แถว';
  const md=document.getElementById('md-b'),ov=md&&md.scrollWidth-md.clientWidth;window.__ckE3={rows:3,ov};if(ov>2)return 'error: ตารางบันทึกล้นแนวนอน '+ov+' px';
  closeModal();if(!UL.open)ulOpen(true);ulList();/* AC 7 ธ.ค. 69: ลิงก์บัญชีย้ายไปเมนู #ac-m — แผงวาดเหลือลิงก์ จัดการบัญชี */const ac=document.querySelector('#ul-acc [data-a="acct"]');if(!ac)return 'error: แผงชั้นข้อมูลของฉันไม่มีลิงก์ จัดการบัญชี';ac.click();for(let k=0;k<50&&!document.querySelector('#ac-u [data-a="lall"]');k++)await sl(100);const a=document.querySelector('#ac-u [data-a="lall"]');if(!a||document.getElementById('ac-m').hidden)return 'error: ไม่มีปุ่ม "ออกจากระบบทุกอุปกรณ์" ในเมนูบัญชีและระบบ';
  window.confirm=()=>true;a.click();for(let k=0;k<20&&UL.tok;k++)await sl(100);
  if(!calls.includes('/logout-all'))return 'error: ไม่ได้เรียก /logout-all';if(UL.tok||UL.me)return 'error: กดแล้วยังไม่ออกจากระบบในเครื่องนี้';
  return ''}finally{window.confirm=c0;await sl(200);ulApi=o;UL.tok=tk;UL.me=me;try{closeModal()}catch(_){}if(!op&&UL.open)ulOpen(false);else ulList()}})()`;
// SYS (20 พ.ย. 69): หลังบ้าน แท็บภาพรวมระบบ (health จำลองมีค่า XSS · กราฟผู้เข้าชม · ไม่ล้นแนวนอน) + ตั้งค่าระบบ (ซ่อนชั้นจุดความร้อนไม่ได้ · บันทึกส่งค่าถูก) + แถบประกาศ + สวิตช์ปิดรับรายงาน
//  ulApi/fetchT/GitHub จำลองทั้งหมด (ไม่ต่อเน็ต) · คืนค่าเดิมทุกอย่างใน finally
const SYUI = `(async()=>{try{await lzJs('adm')}catch(e){return 'error: โหลดโค้ดหลังบ้าน lz-adm ไม่ได้: '+e.message}if(typeof syDash!=='function'||typeof syCfg!=='function')return 'error: ไม่มี syDash/syCfg (SYS)';
 const o=ulApi,ft=fetchT,me=UL.me,tk=UL.tok,f0=SY.f,gh=SY.gh,ght=SY.ght,sl=ms=>new Promise(r=>setTimeout(r,ms)),X='<img src=x onerror=alert(1)>',c0=window.confirm;window.__xss=window.__xss||0;window.alert=()=>{window.__xss++};let put=null;
 const now=Date.now(),day=k=>new Date(now+7*36e5-k*864e5).toISOString().slice(0,10),FL={ann:null,login:true,rep:true,hl:[],lnd:false,off:[],upd:0};
 ulApi=async(p,x={})=>{if(p==='/users')return{users:[],groups:[],root:'admin'};if(p==='/layers')return{layers:[],groups:[],flags:FL};if(p==='/flags'&&x.method==='PUT'){put=x.json;Object.assign(FL,x.json,{ann:x.json.ann&&Object.assign({id:'ck1'},x.json.ann),upd:Date.now()});return{flags:Object.assign({},FL)}}if(p==='/flags')return{flags:FL};
  if(p==='/sys')return{at:now,flags:FL,noff:[],users:{n:1,adm:0,off:0},groups:0,layers:{n:0,kb:0,all:0,some:0},reports:{fy:2570,n:0,fd:0,fire:0,trk:0,prev:0,last:0},log:{n:0,max:200,last:0,login7:0,lock7:0},kv:{meta:100},db:true,cf:false,visits:{days:[{day:day(0),pv:5,uv:3,mob:2}],hours:[{day:day(0),h:1,pv:5,uv:3}],months:[{mo:day(0).slice(0,7),pv:5,uv:3}],today:day(0)},seen:[{u:'somchai',d:X,t:now,n:1}]};return o(p,x)};
 fetchT=(u,op,t)=>/(health|notify|tg_notify|numcheck|summary|wxsrc|risk|sysinfo|flags)[.]json/.test(String(u))?Promise.resolve(new Response(JSON.stringify(/health/.test(String(u))?{checks:{api:{since:now,msg:X}},updated:new Date(now).toISOString()}:{}),{status:200})):ft(u,op,t);
 SY.gh={wf:[[{status:'completed',conclusion:'success',created_at:new Date(now-6e4).toISOString(),run_started_at:new Date(now-6e4).toISOString(),updated_at:new Date(now).toISOString(),html_url:'https://github.com/x',event:'workflow_dispatch'}],[],[]],size:1000,pushed:now};SY.ght=now;
 try{UL.me={u:'admin',d:'ผู้ดูแลหลัก',a:true,root:true,g:[]};UL.tok='ck-fake';
  await ulAdmin('sys');for(let k=0;k<40&&!/งานอัตโนมัติ/.test((document.getElementById('ua-b')||{}).textContent||'');k++)await sl(100);
  const t=(document.getElementById('ua-b')||{}).textContent||'';if(!/พบ 1 เรื่อง/.test(t)||!/ผู้เข้าชม/.test(t)||!/สมาชิก/.test(t)||!t.includes(X))return 'error: ภาพรวมระบบแสดงไม่ครบ: '+t.slice(0,160);
  if(!document.querySelector('#ua-b svg.sy-ch'))return 'error: ไม่มีกราฟผู้เข้าชม';
  const md=document.getElementById('md-b'),ov=md.scrollWidth-md.clientWidth;if(ov>2)return 'error: ภาพรวมระบบล้นแนวนอน '+ov+' px';
  await ulAdmin('cfg');for(let k=0;k<30&&!document.getElementById('sy-f');k++)await sl(100);if(!document.getElementById('sy-f'))return 'error: แท็บตั้งค่าระบบไม่ขึ้น';{const g=[...document.querySelectorAll('#sy-hg section')];if(g.length<6||document.querySelectorAll('#sy-hg [name=sy-hl]').length!==new Set([...document.querySelectorAll('#right .sw[data-k]')].map(x=>x.dataset.k).filter(k=>k!=='d3'&&k!=='hot')).size)return 'error: ซ่อนชั้นข้อมูลจัดหมวดไม่ครบ ('+g.length+' หมวด)'}
  if(document.querySelector('[name=sy-hl][value="hot"]'))return 'error: ซ่อนชั้นจุดความร้อนได้';
  document.getElementById('sy-at').value='ประกาศ '+X;document.getElementById('sy-rep').checked=false;document.querySelector('#sy-f [type=submit]').click();for(let k=0;k<30&&!put;k++)await sl(100);
  if(!put||put.rep!==false||!put.ann||put.ann.t!=='ประกาศ '+X)return 'error: บันทึกตั้งค่าส่งค่าไม่ถูก '+JSON.stringify(put);
  await sl(300);const a=document.getElementById('sy-ann');if(!a||!a.textContent.includes(X))return 'error: แถบประกาศไม่ขึ้น';
  if(document.querySelector('img[src="x"]')||window.__xss)return 'error: XSS ในภาพรวมระบบ/ประกาศ';
  const m=UL.me;UL.me={u:'u',a:false,g:[]};const g=syGate('rep');UL.me=m;if(!g)return 'error: ปิดรับรายงานแล้วผู้ใช้ทั่วไปยังเปิดฟอร์มได้';
  window.__ckSY={ov};return ''}
 finally{ulApi=o;fetchT=ft;UL.me=me;UL.tok=tk;SY.gh=gh;SY.ght=ght;try{closeModal()}catch(_){}syFlags(f0||{ann:null,login:true,rep:true,hl:[],lnd:false,off:[]});const a=document.getElementById('sy-ann');if(a)a.remove();window.confirm=c0}})()`;
// F5 (18 พ.ย. 69): แผงรายละเอียดจุด → โมเดลไฟ: ที่มาของทุกค่า (#fq-src) · ข้อความศักยภาพ + พื้นที่ 1 ชม. (#fq-pot) · ค่าทดสอบ 7.3 = หัวไฟ 4.7
// · ไม่มีปุ่มสลับ FFMC/EMC แล้ว (18 ธ.ค. 69) · หัวแผงเห็นชื่อดาวเทียมเต็ม · มือถือ: ตารางที่มาไม่ล้นแนวนอน
// · (7) Lagrangian + ค่าทดสอบ ≈1,999 ไร่ ไม่ใช้รายชั่วโมง, ไม่ปรับเอง = P.hrly
const FQCK = `(async()=>{if(typeof fqPick!=='function')return 'error: ไม่มีโมดูล fq (F5)';
 openDetail({id:9001,lat:14.4302,lon:101.3712,t:Date.now()-36e5,sat:'NOAA-20',frp:5,conf:'n',prov:'ไม่ระบุ',amp:'ไม่ระบุ',tam:'ไม่ระบุ',demo:true,ns:'sample'});
 ${WAIT(`FQ.stOk&&FQ.ffOk&&FQ.om`, 60)}
 ${WAIT(`MT.st!=='run'&&MT.k===mtKey(CUR)`, 120)} /* 30 พ.ย. 69: พื้นที่ 1 ชม. มาจาก MTT (ขึ้นหลังคำนวณเสร็จ) */
 const s=document.getElementById('fq-src').textContent,p=document.getElementById('fq-pot').textContent;
 if(!/ลำดับที่มา/.test(s)||!/ความชื้นเชื้อเพลิง/.test(s)||!/ความลาดชัน/.test(s))return 'error: ไม่แสดงที่มาของค่า: '+s.slice(0,80);
 if(!/ศักยภาพเมื่อไฟลามอิสระโดยไม่มีการดับ ไม่ใช่การพยากรณ์รอยไหม้จริง/.test(p)||!/ที่ 1 ชม/.test(p))return 'error: ไม่มีข้อความศักยภาพ/พื้นที่ 1 ชม.: '+p;
 if(FQ.om&&!(WS&&WS.rh&&WS.T))return 'error: Open-Meteo รายชั่วโมงไม่มีความชื้น/อุณหภูมิ (WS.rh/WS.T)';window.__ckFqL=FQ.om?{hrly:P.hrly,rh0:WS.rh[0],rh6:WS.rh[6]}:null;
 if(document.getElementById('d-test'))return 'error: ยังมีปุ่มใช้ค่าทดสอบ (เอาออกแล้ว 1 ธ.ค. 69)';fqTest();if(Math.abs(LASTR.Rh-4.7)>1e-9)return 'error: ค่าทดสอบ 7.3 ได้หัวไฟ '+LASTR.Rh;
 if(document.getElementById('fq-mm')||/FFMC/.test(document.getElementById('fuel-why').textContent+s))return 'error: ยังมีปุ่ม/ข้อความ FFMC กรมป่าไม้ (เอาออก 18 ธ.ค. 69)';if(P.fm!=null)return 'error: ความชื้นเชื้อเพลิงไม่ใช่ EMC';
 if(document.getElementById('sm'))return 'error: ยังมีปุ่มเลือกโมเดลควัน (เอา Gaussian ออกแล้ว)';upd();${WAIT(`MT.st!=='run'&&MT.k===mtKey(CUR)`, 120)}const lr=LASTR.rai;if(P.sm!=='l'||P.hrly||Math.abs(lr/1999-1)>.05)return 'error: Lagrangian ค่าทดสอบควร ≈1,999 ไร่ ไม่ใช้รายชั่วโมง ได้ '+Math.round(lr)+' hrly '+P.hrly;
 FQ.test=0;FQ.man={};FQ.mo=null;fqApply();upd();if(!P.hrly)return 'error: ไม่ได้ปรับเอง แต่ P.hrly ไม่ถูกตั้ง';
 {const a=document.getElementById('d-sat');if(!a.textContent.includes('NOAA-20')||a.scrollWidth-a.clientWidth>1)return 'error: หัวแผงแสดงชื่อดาวเทียมไม่เต็ม: '+a.textContent}
 const b=document.getElementById('fq-src'),ov=b.scrollWidth-b.clientWidth;window.__ckFq={st:FQ.st&&FQ.st.n,ff:FQ.ffOk,ov};if(ov>2)return 'error: ตารางที่มาล้นแนวนอน '+ov+' px';
 return ''})()`;
// MTT (23 พ.ย. 69): จุดตัวอย่างเขาใหญ่ → วงคาดการณ์ 3 วงเป็น MultiPolygon k='mtt' จาก Worker (ล็อก lz-mt) · ไม่ถึงขอบกริด · พื้นที่ใกล้วงรีภายในสิบเท่า · ค่าทดสอบ = วงรีเดิม 1,999 ไร่
const MTCK = `(async()=>{openDetail({id:9002,lat:14.4302,lon:101.3712,t:Date.now()-36e5,sat:'NOAA-20',frp:5,conf:'n',prov:'ไม่ระบุ',amp:'ไม่ระบุ',tam:'ไม่ระบุ',demo:true,ns:'sample'});
 ${WAIT(`(MT.st==='ok'||MT.st==='err')&&MT.k===mtKey(CUR)&&ADM&&FT`, 160)}
 if(MT.st!=='ok')return 'error: วง MTT ไม่เสร็จใน 40 วิ: '+MT.st+' '+MT.e;const f=FXD.features.filter(x=>x.properties.k==='mtt');
 if(f.length!==3||f.some(x=>x.geometry.type!=='MultiPolygon'||!x.geometry.coordinates.length))return 'error: วง MTT ไม่ครบ 3 วง';if(MT.r.edge)return 'error: วง MTT ถึงขอบกริด';if(!MT.r.wt||!MT.r.ch||MT.r.cp<5)return 'error: วง MTT ไม่มีแหล่งน้ำ/พืชนอกป่า wt '+MT.r.wt+' cp '+MT.r.cp;if(!admAt(CUR.lon,CUR.lat)||MT.r.cp!==cropAt(CUR).i)return 'error: พืชเริ่มต้นไม่ตรงจังหวัด';
 const r0=calc(P),q=LASTR.rai/(P.sm==='l'?hyAdj(r0,huy(r0)).rai:r0.rai);if(!(q>.1&&q<10))return 'error: พื้นที่ MTT ต่างจาก'+(P.sm==='l'?'ขอบไฟ Huygens (ลมรายชั่วโมงชุดเดียวกัน)':'วงรี')+'ผิดปกติ '+q; /* 1 ธ.ค. 69: โหมด Lagrangian ใช้ลม/ความชื้นพยากรณ์รายชั่วโมง ต่างจากวงรีลมคงที่ได้เป็นร้อยเท่า (เช้าชื้น 91% ลม 3.6 → วงรี 8 ไร่ · Huygens 438 · MTT 791) */if(!/MTT/.test(document.getElementById('mt-lg').textContent))return 'error: คำอธิบายสัญลักษณ์ไม่บอก MTT';
 const cs0=MT.r.cs;{const s=document.getElementById('fuel');for(const[i,w]of[[5,.3],[6,.93],[7,.92]]){s.value=i;s.onchange({target:s});const r=LASTR;if(r.f.w!==w||Math.abs(r.bio/(r.rai*w*r.f.cf)-1)>1e-6||!/แปลงเกษตร/.test(document.getElementById('tb').textContent)||!/เป็นป่า/.test(document.getElementById('fuel-why').textContent))return 'error: เชื้อเพลิงเกษตร '+i+' ไม่ถูกต้อง'}if(s.querySelectorAll('optgroup').length!==2)return 'error: รายการเชื้อเพลิงไม่แยกกลุ่ม';for(let k=0;k<80&&!((MT.st==='ok'||MT.st==='err')&&MT.k===mtKey(CUR));k++)await new Promise(r=>setTimeout(r,250));if(MT.st!=='ok'||!MT.r.fc[7])return 'error: วง MTT เชื้อเพลิงอ้อยไม่เสร็จ '+MT.st+' '+MT.e}fqTest();if(FXD.features.some(x=>/ell|mtt/.test(x.properties.k))||document.getElementById('k-a').textContent!=='…')return 'error: ระหว่างคำนวณ MTT ต้องไม่วาดวงรี';${WAIT(`MT.st!=='run'&&MT.k===mtKey(CUR)`, 120)}if(MT.st!=='ok'||!MT.r.un||Math.abs(LASTR.rai/1999-1)>.05||FXD.features.filter(x=>x.properties.k==='mtt').length!==3||Math.abs(LASTR.Rh-4.7)>1e-9)return 'error: ค่าทดสอบต้องเป็นวง MTT ≈1,999 ไร่ (±5%) ได้ '+Math.round(LASTR.rai)+' '+MT.st+' un '+(MT.r&&MT.r.un);if(!/ที่ 1 ชม/.test(document.getElementById('fq-pot').textContent))return 'error: ไม่มีพื้นที่ 1 ชม. จาก MTT';
 window.__ckMt={cs:cs0,q};return ''})()`;
// FD เมนูไฟป่าที่ตรวจพบ (18 พ.ย. 69): เลือกปีงบก่อน = ต้องมีตัวเลข + รายพื้นที่ · ฟอร์มเลือกแหล่งแจ้งแล้วกดบันทึก = ต้องเตือนให้ระบุตำแหน่ง (ไม่ส่งจริง)
const FDFY = `(()=>{const s=document.getElementById('fd-fys');if(!s||s.options.length<2)return 'ไม่พบตัวเลือกปีงบ';s.value=s.options[1].value;s.dispatchEvent(new Event('change'));return /ครั้ง/.test(document.getElementById('fd-kp').textContent)&&document.querySelectorAll('#fd-pl .hb').length?'':'error: การ์ดไฟป่าที่ตรวจพบไม่แสดงตัวเลข/รายพื้นที่'})()`;
// 22 ธ.ค. 69 ผู้ใช้สั่ง: ปุ่ม #fd-add กลับมา (เจ้าหน้าที่สำนักงานลงแทนภาคสนาม · ตัดซ้ำกับแบบรับแจ้งเหตุ) — กดแล้วต้องเปิดฟอร์ม · บรรทัดที่มายังต้องบอกแหล่งแบบรับแจ้งเหตุ
// LQ รายงานจากกลุ่ม LINE รอตรวจ (22 ธ.ค. 69): API จำลอง → แถบในการ์ด → รายการ (คำเตือนตำบล) → ฟอร์มเติมค่า → ส่ง body มี lq · คืนค่าเดิมทุกอย่าง
const LQCK = `(async()=>{const sl=t=>new Promise(r=>setTimeout(r,t)),A=window.ulApi,me=UL.me,G=window.fdGot,dr=localStorage.getItem('fm-fdd'),X='วันที่ 22 ธันวาคม 2569 ได้รับแจ้งเมื่อเวลา 14.40 น. จุดความร้อน ต.สำโรงใหม่ อ.ละหานทราย เข้าถึงพื้นที่ เวลา 15.20 น. อุทยานแห่งชาติตาพระยา พิกัด 48P 0277079 E 1567135 N สถานะไฟป่า ดับแล้ว เวลา 16.25 น.\\nสาเหตุ หาของป่า\\nพื้นที่ไฟไหม้ 50 ไร่ รวม 6 นาย';let sent=null,done=0;
 try{UL.me={u:'ck',d:'ck',a:true,g:[]};window.ulApi=async(p,o)=>{if(p==='/lineq')return{items:done?[]:[{id:'1',t:Date.now(),x:X}]};if(p==='/')return{fd:2};if(o&&o.method==='POST'){sent=o.json;done=1;return{report:{id:'x'}}}return{}};
 LQ.at=0;await lqGet(true);const b=document.getElementById('lq-go');if(!b||!b.offsetParent)return 'error: ไม่มีแถบรายงาน LINE รอตรวจ';b.click();for(let i=0;i<80&&!document.querySelector('[data-lq="n"]');i++)await sl(100);
 const q=document.querySelector('[data-lq="n"]');if(!q)return 'error: ไม่มีรายการรอตรวจ';if(!/ต.ทัพไทย/.test(document.querySelector('.lqw')?.textContent||''))return 'error: ไม่เตือนพิกัดคนละตำบล';window.fdGot=()=>{};q.click();await sl(200);
 const v=i=>document.getElementById(i)?.value;if([v('fd-dt'),v('fd-tn'),v('fd-te'),v('fd-rai'),v('fd-crew'),v('fd-uz'),v('fd-ue'),v('fd-uy')].join()!=='2026-12-22,14:40,16:25,50,6,48,277079,1567135')return 'error: ฟอร์มเติมค่าผิด '+[v('fd-dt'),v('fd-tn'),v('fd-te'),v('fd-rai'),v('fd-crew')].join();
 {const E=document.getElementById('fd-ue'),ip=(e,x)=>{e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}))};ip(E,'2770');if(!FD.dr.pb)return 'error: UTM ไม่ครบหลักแต่ไม่เตือน';ip(E,'277100');if(FD.dr.pb||FD.dr.pm!=='utm')return 'error: แก้ UTM แล้วตำแหน่งไม่เปลี่ยน';document.getElementById('fd-una').click();const R=[...document.querySelectorAll('#fd-un .fdur')],r=R[R.length-1];ip(r.children[0],'หน่วยทดสอบ');ip(r.children[1],'2')}
 {const E=document.getElementById('fd-adt');if(v('fd-adt')!=='ทัพไทย'||v('fd-ada')!=='ตาพระยา'||v('fd-adp')!=='สระแก้ว')return 'error: ตำบล/อำเภอ/จังหวัดไม่เติมตามพิกัด';E.value='ต.ทดสอบ';E.dispatchEvent(new Event('input',{bubbles:true}));if(document.querySelectorAll('#fd-rpc button').length!==10||document.querySelector('#fd-rpc .on')?.dataset.v!=='81')return 'error: ตัวเลือกแจ้งเหตุไม่ตรงแบบกรมฯ';document.querySelector('#fd-rpc [data-v="90"]').click();const x=document.getElementById('fd-rpx');if(!x.offsetParent)return 'error: อื่นๆ ไม่มีช่องพิมพ์';x.value='War room';x.dispatchEvent(new Event('input',{bubbles:true}))}
 const cf=window.confirm;window.confirm=()=>true;document.getElementById('fd-f').requestSubmit();for(let i=0;i<30&&!sent;i++)await sl(100);window.confirm=cf;await sl(300);
 if(!sent)return 'error: ส่งไม่ได้ '+(document.getElementById('fd-e')?.textContent||'');if(!sent.lq||sent.lq.id!=='1'||sent.res!=='out'||!/หน่วยทดสอบ 2 คน$/.test(sent.un)||sent.tm!=='ทดสอบ|ตาพระยา|สระแก้ว'||sent.rp!==90||!/^ได้รับแจ้งจาก: War room · /.test(sent.note))return 'error: body ผิด';if(!document.getElementById('lq-bx').hidden)return 'error: แถบไม่หายหลังบันทึก';if(localStorage.getItem('fm-fdd')!==dr)return 'error: ทับร่างเดิม';return ''}
 catch(e){return 'error: '+e.message}finally{window.ulApi=A;window.fdGot=G;UL.me=me;LQ.L=[];LQ.at=0;lqBadge();FD.dr=null;FD.ed=null;closeModal()}})()`;
const FDSRC = `(async()=>{const b=document.getElementById('fd-add');if(!b||!b.offsetParent)return 'error: ไม่มีปุ่มบันทึกการดับไฟป่าในการ์ด';b.click();for(let i=0;i<30&&!document.getElementById('fd-f');i++)await new Promise(r=>setTimeout(r,100));const f=document.getElementById('fd-f');closeModal();if(!f)return 'error: กดบันทึกการดับไฟป่าแล้วไม่เปิดฟอร์ม';return ''})().then(e=>e||(/แบบรับแจ้งเหตุไฟป่า กรมอุทยานฯ/.test(document.getElementById('fd-src').textContent)?'':'error: บรรทัดที่มาไม่บอกแบบรับแจ้งเหตุ'))`;
// B1 เฟส 2: ปุ่ม #bPm → สตับ pmOpen → lzJs('pm') (repo = บล็อกในหน้า, _site = js/pm.<sha8>.js) → รอแผง #pm-x และแผนที่ในหน้าพิมพ์ (PMAP)
// + จำลองแผนที่หลักยังไม่พร้อม (getSource('dem') ว่าง 1.2 วิ เฉพาะที่ pmMainOk ถาม — ไม่กระทบ setup() ของแผนที่หลัก) → ต้องขึ้น toast "กำลังรอแผนที่หลัก…" แล้วเปิดได้เอง (20 พ.ย. 69 เดิมได้หน้าพิมพ์ว่างเงียบ ๆ)
const PMOPEN = `(async()=>{const b=document.getElementById('bPm');if(!b)return 'ไม่พบ #bPm';if(!b.offsetParent)return 'ข้าม';const sl=ms=>new Promise(r=>setTimeout(r,ms));
 const g=map.getSource;map.getSource=function(k){return k==='dem'&&/pmMainOk/.test(new Error().stack)?undefined:g.call(this,k)};let t='';
 try{b.click();for(let k=0;k<30&&!/กำลังรอแผนที่หลัก/.test(t);k++){await sl(50);t=(document.getElementById('toast')||{}).textContent||''}await sl(1200)}finally{delete map.getSource}
 if(!/กำลังรอแผนที่หลัก/.test(t))return 'error: แผนที่หลักยังไม่พร้อมแต่ไม่ขึ้นข้อความรอ ('+t.slice(0,60)+')';
 for(let k=0;k<100&&!(document.getElementById('pm-x')&&typeof PMAP!=='undefined'&&PMAP);k++)await sl(100);
 if(!document.getElementById('pm-x'))return 'error: กดพิมพ์แผนที่แล้วแผงไม่ขึ้นใน 10 วิ (โหลดบล็อก lz-pm ไม่ได้?)';
 return typeof PMAP!=='undefined'&&PMAP?'':'error: หน้าพิมพ์ขึ้นแต่ไม่มีแผนที่ (PMAP)'})()`;
// FZ โหมดภาคสนาม (29 พ.ย. 69): ปุ่ม #fz-en ซ้ายปุ่มโฮม ไม่ทับแถบดาวเทียม/แผ่นล่าง → กด = สตับ fzSet โหลดบล็อก lz-fz → แถบพิกัด UTM/MGRS + แผ่น 4 แบบไม่ทับแถบปุ่มล่าง → ออกจากเมนู ⋯ = หน้าปกติกลับ (แผ่นอากาศเรียกเน็ต ไม่ตรวจ)
const FZCK = `(async()=>{/* ไม่ขึ้นกับชั้นที่ผู้ดูแลซ่อนจริงบนเซิร์ฟเวอร์ (FZHL ตรวจแยก) */const __sf=SY.f;SY.f=Object.assign({},__sf||{},{hl:[]});syHide();const __r=await (async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),R=s=>{const e=document.querySelector(s);if(!e||!e.getClientRects().length||getComputedStyle(e).display==='none')return null;return e.getBoundingClientRect()},X=(a,b)=>a&&b&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
 const en=R('#fz-en'),hm=R('#bHome'),o=R('#orb'),lf=R('#left');
 if(!en)return 'error: ไม่มีปุ่มเข้าโหมดภาคสนาม #fz-en';if(!hm||Math.abs(en.top-hm.top)>1||en.right>hm.left-4)return 'error: ปุ่มเข้าโหมดไม่อยู่ซ้ายปุ่มโฮม';if(X(en,o))return 'error: ปุ่มเข้าโหมดทับแถบดาวเทียม';if(lf&&en.bottom>lf.top)return 'error: ปุ่มเข้าโหมดทับแผ่นล่าง';
 const q=document.querySelector('#orb .obq');if(q&&q.scrollWidth>q.clientWidth+1)return 'error: แถบดาวเทียมถูกตัด (เวลานับถอยหลังไม่ครบ)';
 {/* 19 ธ.ค. 69: มุมมองทั้งกลุ่มป่าบนมือถือ = ขอบล่าง ขหล.เขาฉกรรจ์ ตรงขอบบนกล่องสัญลักษณ์แบบย่อ */const m0=MOVED;fitHome(false);await sl(200);const g=R('#hlg'),y=map.project([102,CKS]).y;if(g&&HLGM==='cp'&&!S.d3&&Math.abs(g.top-y)>3)return 'error: ขอบล่างเขาฉกรรจ์ '+Math.round(y)+' ไม่ตรงขอบบนกล่องสัญลักษณ์ '+Math.round(g.top);MOVED=m0}
 document.getElementById('fz-en').click();for(let i=0;i<50&&!document.getElementById('fz-top');i++)await sl(100);await sl(700);
 if(!document.body.classList.contains('fzon')||!document.getElementById('fz-top'))return 'error: กดแล้วไม่เข้าโหมด (โหลดบล็อก lz-fz ไม่ได้?)';
 const t=R('#fz-top'),b=R('#fz-bar'),c=R('#ctl');if(!t||!b)return 'error: ไม่มีแถบพิกัด/แถบปุ่มล่าง';if(R('#left'))return 'error: แผ่นล่างยังแสดงในโหมดภาคสนาม';if(c)return 'error: คอลัมน์ปุ่มยังแสดงในโหมดภาคสนาม';if(!R('#fz-lc'))return 'error: ไม่มีปุ่มตำแหน่งของฉันในแถบพิกัด';if(S.orb){/* 3 ธ.ค. 69: เทียบกับ #orb .obq (มีสถานะ "สแกนแล้ว · รอข้อมูล" ด้วย — regex เดิมไม่ครอบ) ตัดตัวเลขเพราะนับถอยหลังเปลี่ยนทุกวินาที */const ob=R('#fz-ob'),nd=s=>(s||'').replace(/[0-9:]/g,'').trim(),ot=nd((document.querySelector('#orb .obq')||{}).textContent),ft=nd(document.getElementById('fz-ob').textContent);if(!ob||ob.top<t.bottom||!ot||ft!==ot)return 'error: ไม่มีป้ายดาวเทียมรอบถัดไปใต้แถบพิกัด ('+ft+' ≠ '+ot+')'}{/* 7 ธ.ค. 69: แตะป้ายดาวเทียม = กางทุกดวง (แถวละดวง + นับถอยหลัง) แตะอีกครั้ง = ย่อ */const o=document.getElementById('fz-ob'),n=document.querySelectorAll('#orb .obr:not([hidden])').length;o.click();await sl(200);const k=o.querySelectorAll('.fzo').length;if(n>1&&k!==n)return 'error: แตะป้ายดาวเทียมแล้วไม่กางครบทุกดวง ('+k+'/'+n+')';o.click();await sl(200);if(o.querySelector('.fzo'))return 'error: แตะอีกครั้งแล้วป้ายดาวเทียมไม่ย่อ'}if(t.width<innerWidth-30)return 'error: แถบพิกัดไม่เต็มความกว้าง ('+Math.round(t.width)+')';
 {/* 19 ธ.ค. 69: ปัดแถบพิกัด = ซ่อน (ไม่นับเป็นแตะ, จุดใต้กากบาทเดิม) · แท็บ = กลับ · ภาพดาวเทียม Google (ค่าเริ่มต้น)/Esri + วันที่ + แถบภาพย้อนหลัง */
  const e=document.getElementById('fz-c'),p0=fzCtr(),P=(t,x)=>e.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:9,button:0,clientX:x,clientY:30}));
  P('pointerdown',250);for(const x of [230,180,120])P('pointermove',x);P('pointerup',120);e.click();await sl(450);
  if(R('#fz-top')||R('#fz-ob')||!R('#fz-tg'))return 'error: ปัดแถบพิกัดแล้วไม่ซ่อน/ไม่มีแท็บ';if(wkM(p0,fzCtr())>3)return 'error: ซ่อนแถบแล้วจุดใต้กากบาทเปลี่ยน';
  const b0=S.base,i0=S.img,ly=async q=>{if(!R('#fz-sh'))document.querySelector('#fz-bar [data-zf="ly"]').click();await sl(250);const b=document.querySelector('#fz-b '+q);if(!b)return false;b.click();await sl(400);return true};
  S.img='s2';if(!await ly('[data-b="sat"]')||S.base!=='sat'||S.img!=='google')return 'error: ดาวเทียมในโหมดภาคสนามไม่เริ่มที่ Google ('+S.base+'/'+S.img+')';
  const im=R('#fz-im');if(!im||im.top>30||!document.getElementById('fz-it').textContent||R('#fz-ir')||X(im,R('#fz-tg')))return 'error: ป้ายวันที่ภาพไม่อยู่บนสุดของจอ/ทับแท็บ';
  if(!await ly('[data-im="esri"]')||S.img!=='esri'||!R('#fz-ir'))return 'error: เลือก Esri แล้วไม่มีแถบเลื่อนภาพย้อนหลัง';
  document.getElementById('fz-tg').click();await sl(250);if(!R('#fz-top')||R('#fz-tg')||!/^4[78][A-Z] /.test(document.getElementById('fz-cv').textContent))return 'error: แตะแท็บแล้วแถบพิกัดไม่กลับ/รูปแบบพิกัดเปลี่ยน';if(X(R('#fz-im'),R('#fz-ob')||R('#fz-top')))return 'error: ป้ายวันที่ภาพทับป้ายดาวเทียม';
  await ly('[data-b="'+(b0==='sat'?'natural':b0)+'"]');S.img=i0;sync();document.getElementById('fz-sx').click();await sl(200);if(R('#fz-im'))return 'error: เลิกใช้ภาพดาวเทียมแล้วป้ายวันที่ยังอยู่'}
 const cv=()=>document.getElementById('fz-cv').textContent;if(!/^4[78][A-Z] [0-9]{6} [0-9]{7}$/.test(cv()))return 'error: พิกัด UTM ผิดรูปแบบ '+cv();
 {const h0=R('#fz-top').height;document.getElementById('fz-c').click();if(Math.abs(R('#fz-top').height-h0)>1)return 'error: แตะเปลี่ยนเป็นองศาแล้วกล่องพิกัดสูงเปลี่ยน '+h0+' → '+R('#fz-top').height}if(!/^1[0-9][.][0-9]{5}, 10[0-9][.][0-9]{5}$/.test(cv()))return 'error: แตะแถบพิกัดต้องเป็นองศา (ไม่มี MGRS) ได้ '+cv();document.getElementById('fz-c').click();if(!/^4[78][A-Z] /.test(cv()))return 'error: แตะอีกครั้งต้องกลับเป็น UTM';
 for(const k of ['hs','tl','rp','ly','wx']){if(k==='wx'){document.querySelector('#fz-bar [data-zf="wx"]').click();await sl(250);if(document.querySelectorAll('#fz-b [data-wl]').length<4)return 'error: แผ่นอากาศไม่มีปุ่มชั้น Windy';if(!(document.querySelector('#fz-b .fzov').compareDocumentPosition(document.querySelector('#fz-b [data-wl]'))&4)||!(document.querySelector('#fz-b [data-wl]').compareDocumentPosition(document.getElementById('fz-w'))&4))return 'error: Windy ไม่อยู่ต่อจากปุ่มชั้นอากาศ';
  {const s0=[S.vr,S.pm,S.rad];for(const q of ['vr','pm','rad']){if(q==='rad'&&document.querySelector('.row[data-nd] .sw[data-k="rad"]')){if(document.querySelector('#fz-b .fzov [data-k="rad"]'))return 'error: ไม่มีภาพเรดาร์แต่แผ่นอากาศยังมีปุ่ม';continue}const g=()=>document.querySelector('#fz-b .fzov [data-k="'+q+'"]');if(!g())return 'error: แผ่นอากาศไม่มีปุ่ม '+q;if(g().getAttribute('aria-pressed')==='true'){g().click();await sl(300)}g().click();await sl(700);if(!g()||g().getAttribute('aria-pressed')!=='true'||!document.getElementById('fz-ov').textContent.trim())return 'error: ปุ่มอากาศ '+q+' ไม่เปิด/ไม่มีคำอธิบายสี';g().click();await sl(300);if(g().getAttribute('aria-pressed')==='true')return 'error: ปุ่มอากาศ '+q+' ปิดไม่ได้'}}document.querySelector('#fz-bar [data-zf="wx"]').click();await sl(100)}document.querySelector('#fz-bar [data-zf="'+k+'"]').click();await sl(250);const s=R('#fz-sh');if(!s||!document.getElementById('fz-b').children.length)return 'error: แผ่น '+k+' ไม่ขึ้น';if(X(s,R('#fz-bar')))return 'error: แผ่น '+k+' ทับแถบปุ่มล่าง';if(k==='ly'&&!document.querySelector('#fz-b [data-k="hlp"]'))return 'error: แผ่นชั้นข้อมูลไม่มีลานจอดเฮลิคอปเตอร์';if(k==='tl'){if(!document.querySelector('#fz-b [data-lv]'))return 'error: ไม่มีปุ่มระดับน้ำในแผ่นเครื่องมือ';fzShow('lv');await sl(150);const D=(b,g)=>{for(const t of ['deviceorientationabsolute','deviceorientation'])dispatchEvent(new DeviceOrientationEvent(t,{alpha:0,beta:b,gamma:g,absolute:true}))};for(let i=0;i<25;i++){D(12,-5);await sl(40)}const v=parseFloat(document.getElementById('fz-lvv').textContent);if(!(Math.abs(v-13)<1))return 'error: ระดับน้ำอ่าน '+v+' (ควร ~13°)';fzShow('tl');await sl(150)}if(k==='ly'&&!document.querySelector('#fz-b button[data-b] ~ button[data-k="topo"]'))return 'error: แผ่นชั้นข้อมูลภาคสนามไม่มีปุ่มแผนที่ภูมิประเทศ L7018 (TP)'}
 {/* 6 ธ.ค. 69: แถบจับ #fz-gr แตะ = ขยายเต็ม (ขอบบนใต้แถบพิกัด/ดาวเทียม ไม่ทับแถบล่าง) แตะอีกครั้ง = กลับความสูงเดิม */const g=document.getElementById('fz-gr');if(!R('#fz-gr'))return 'error: แผ่นไม่มีแถบจับลาก #fz-gr';const h0=R('#fz-sh').height;g.click();await sl(150);const s1=R('#fz-sh'),t1=R('#fz-top');if(s1.height<h0+20||s1.top<t1.bottom||X(s1,R('#fz-bar')))return 'error: แตะแถบจับแล้วแผ่นไม่ขยาย/ทับแถบ '+Math.round(h0)+' → '+Math.round(s1.height);g.click();await sl(150);if(Math.abs(R('#fz-sh').height-h0)>2)return 'error: แตะแถบจับครั้งที่ 2 ไม่กลับความสูงเดิม'}
 /* เฟส 2: วาดพื้นที่ 3 จุดด้วยกากบาท → บันทึกลงชั้นงานภาคสนาม · ปักหมุด · รายงานด่วน = ฟอร์ม VF เลือกผลไว้ · ข้อความส่งพิกัด */
 document.querySelector('#fz-bar [data-zf="tl"]').click();await sl(200);document.querySelector('#fz-b [data-d="pg"]').click();await sl(300);
 if(!document.body.classList.contains('fzd')||!R('#fz-tb')||R('#fz-bar'))return 'error: เครื่องมือกากบาทไม่ขึ้น (แถบเครื่องมือ/ซ่อนแถบล่าง)';if(X(R('#fz-dr'),R('#fz-tb')))return 'error: กล่องผลวัดทับแถบเครื่องมือ';
 const A=()=>document.querySelector('#fz-tb [data-dt="a"]').click();A();map.panBy([0,-120],{duration:0});fzDUpd();A();map.panBy([120,0],{duration:0});fzDUpd();A();
 if(!/พื้นที่/.test(document.getElementById('fz-dv').textContent))return 'error: วาด 3 จุดแล้วไม่แสดงพื้นที่';document.querySelector('#fz-tb [data-dt="ok"]').click();for(let i=0;i<30&&document.body.classList.contains('fzd');i++)await sl(100);
 fzDStart('pt');await sl(100);document.getElementById('fz-dn').value='ทดสอบหมุด';A();for(let i=0;i<30&&document.body.classList.contains('fzd');i++)await sl(100);
 const fl=UL.L.find(x=>x.src==='field');const gt=fl?fl.fc.features.map(f=>f.geometry.type).join():'';
 if(fl){UL.L=UL.L.filter(x=>x!==fl);clearTimeout(ulT[fl.id]);try{await ULDB.del(fl.id)}catch(e){}ulDrop('l'+fl.id)}
 if(gt!=='Polygon,Point')return 'error: ชั้นงานภาคสนามไม่ได้ พื้นที่+หมุด ('+gt+')';
 {/* 24 ธ.ค. 69: บรรทัดล่างของแถบพิกัด ความสูง+ความชัน+ระยะ/ทิศ ต้องไม่ถูกตัดเป็น … บนจอ 320–412 px */const t=document.getElementById('fz-top'),m=document.getElementById('fz-m'),c0=t.style.cssText,L0=LOC.p,E0=[FZ.el,FZ.sl,FZ.elp],bad=[];
  try{for(const w of [320,360,390,412]){t.style.setProperty('right','auto','important');t.style.setProperty('width',(w-24)+'px','important');for(const [el,sl,dk] of [[779,[19,45],.03],[1349,[32,90],.11]]){const p=fzCtr();LOC.p=[p[0]+dk*.7,p[1]-dk];FZ.el=el;FZ.sl=sl;FZ.elp=p;fzMeta(p);if(m.scrollWidth>m.clientWidth||!/[0-9]+°$/.test(m.textContent)||(w>=360&&!/ชัน/.test(m.textContent)))bad.push(w+': '+m.textContent)}}}
  finally{t.style.cssText=c0;LOC.p=L0;[FZ.el,FZ.sl,FZ.elp]=E0;fzMeta()}
  if(bad.length)return 'error: แถบพิกัดตัดเลขทิศ/ไม่มีความชัน '+bad.join(' | ')}
 {/* 22 ธ.ค. 69: การ์ดจุด → ฟอร์มบันทึกการดับไฟป่า ผูกจุด + แจ้งจากดาวเทียม (เลิกรายงานผลตรวจจุด) */const d0=localStorage.getItem('fm-fdd');FZ.sel={id:'ckq',lat:14.43,lon:101.37,t:Date.now()-36e5,sat:'NOAA-20',tam:'ทดสอบ',amp:'ทดสอบ',prov:'ทดสอบ'};fzShow('hs');await sl(200);const fb=document.querySelector('#fz-b [data-a="fd"]');if(!fb)return 'error: การ์ดจุดไม่มีปุ่มบันทึกการดับไฟป่า';fb.click();for(let i=0;i<30&&!document.getElementById('fd-f');i++)await sl(100);const ok=!!document.getElementById('fd-f')&&FD.dr&&FD.dr.hk&&fdRpF(FD.dr.rp)?.[1]==='ดาวเทียม (Hotspot)';closeModal();FD.dr=null;if(d0==null)localStorage.removeItem('fm-fdd');else localStorage.setItem('fm-fdd',d0);if(!ok)return 'error: ฟอร์มบันทึกการดับไฟไม่ผูกจุด/ไม่ได้ตั้งแจ้งจากดาวเทียม'}
 const sh=navigator.share;navigator.share=undefined;const wt=navigator.clipboard&&navigator.clipboard.writeText;let cp='';try{if(navigator.clipboard)navigator.clipboard.writeText=async t=>{cp=t};await fzShare(0)}finally{navigator.share=sh;if(wt)navigator.clipboard.writeText=wt}
 if(!/^UTM 4[78][A-Z] /m.test(fzShare.last||'')||!/[?]field&v=/.test(fzShare.last||''))return 'error: ข้อความส่งพิกัดผิดรูปแบบ';
 /* เข็มทิศ (30 พ.ย. 69): เครื่องมือ → เข็มทิศ · เหตุการณ์จำลอง alpha 40 (absolute) = หันหน้า 320° · ปิดแผ่น = เลิกฟัง */
 document.querySelector('#fz-bar [data-zf="tl"]').click();await sl(250);document.querySelector('#fz-b [data-cm]').click();await sl(300);for(let i=0;i<10;i++){dispatchEvent(new DeviceOrientationEvent(FZCM.ev,{alpha:40,beta:5,gamma:0,absolute:true}));await sl(60)}await sl(200);
 {const v=document.getElementById('fz-cmv');if(!v||v.textContent!=='320°')return 'error: เข็มทิศไม่แสดง 320° (ได้ '+(v&&v.textContent)+')'}document.getElementById('fz-sx').click();await sl(150);if(FZCM.on)return 'error: ปิดแผ่นแล้วเข็มทิศยังฟังเหตุการณ์';
 /* เฟส 3: เมนู ⋯ กริด UTM (เส้น + ป้าย กม.) · โหมดกลางคืน (คลาส + ฟิลเตอร์แผนที่) · แผ่นเตรียมก่อนออก · ปิดกลับ */
 const mi=async k=>{document.getElementById('fz-mb').click();await sl(120);document.querySelector('#fz-mn [data-m="'+k+'"]').click();await sl(300)};
 await mi('gr');fzGr();{const lb=document.querySelector('#fz-bar button');if(getComputedStyle(document.body).display==='grid'||(lb&&getComputedStyle(lb).borderTopWidth!=='0px'))return 'error: เปิดกริดแล้วสไตล์ทั้งหน้าเพี้ยน (คลาส body ชน .fzg)'}const gl=document.getElementById('fz-gl'),gs=map.getSource('fzgr');if(!document.body.classList.contains('fzgd')||!gl||gl.children.length<3||!gs||!(gs._data&&gs._data.features||[]).length)return 'error: กริด UTM ไม่ขึ้น (ป้าย '+(gl?gl.children.length:0)+')';
 {document.querySelector('#fz-bar [data-zf="ly"]').click();await sl(300);document.getElementById('fz-sx').click();await sl(300);const ys=[...document.querySelectorAll('#fz-gl i:not(.n):not(.gi)')].map(i=>parseFloat(i.style.top)),g=document.querySelector('#fz-gl .gi'),o=R('#fz-ob');if(!ys.length||Math.max(...ys)<innerHeight*.7)return 'error: ปิดแผ่นแล้วกริดไม่วาดใหม่ (ป้าย E ค้างที่ y '+Math.max(...ys)+')';if(o&&g&&Math.abs(g.getBoundingClientRect().top-o.top)>2)return 'error: ป้ายกริดไม่อยู่แถวเดียวกับป้ายดาวเทียม';if(o&&g&&X(o,g.getBoundingClientRect()))return 'error: ป้ายกริดทับป้ายดาวเทียม'}
 await mi('nt');{const gp=document.querySelector('#fz-gl svg path');if(!gp||(gp.getAttribute('d')||'').length<50||getComputedStyle(gp).stroke==='none')return 'error: กริด UTM โหมดกลางคืนไม่มีเส้น SVG นอก canvas (ผู้ใช้แจ้ง 2 ธ.ค. 69 มองไม่เห็น)'}if(!document.body.classList.contains('fzn')||!/brightness/.test(getComputedStyle(document.querySelector('.maplibregl-canvas')).filter))return 'error: โหมดกลางคืนไม่ทำงาน';
 await mi('pr');if(!/แผนที่ถนนสำหรับตอนไม่มีสัญญาณ/.test(document.getElementById('fz-b').textContent))return 'error: แผ่นเตรียมก่อนออกไม่ขึ้น';
 await mi('gr');await mi('nt');if(document.body.classList.contains('fzgd')||document.body.classList.contains('fzn'))return 'error: ปิดกริด/กลางคืนไม่ได้';
 /* 1 ธ.ค. 69: ตั้งจุดจอดรถ → กลับจุดจอดรถ (WK t.k car) · นำทางไปกากบาท (t.k pt) · ภาพประทับพิกัด (ภาพสังเคราะห์) · VF ออฟไลน์ → คิว FD.q + ป้าย #fz-bq (ไม่ส่งจริง) · ตำแหน่งจำลองด้วย watchPosition ชั่วคราว แล้วคืนค่าทั้งหมด */
 {if(LOC.w!=null)locStop();const G=navigator.geolocation,gw=G.watchPosition,gc=G.clearWatch,gp=G.getCurrentPosition,C0=FZ.car,M0=UL.me,q0=FD.q.slice();let cb=null;const fx=(lo,la)=>cb&&cb({coords:{longitude:lo,latitude:la,accuracy:8,heading:null,speed:null},timestamp:Date.now()});
  G.watchPosition=ok=>{cb=ok;setTimeout(()=>fx(101.37,14.43),0);return 77};G.clearWatch=()=>{};G.getCurrentPosition=ok=>setTimeout(()=>ok({coords:{longitude:101.3712,latitude:14.4388,accuracy:5},timestamp:Date.now()}),50);
  try{const x0=fzCtr();document.querySelector('#fz-bar [data-zf="tl"]').click();await sl(200);if(wkM(x0,fzCtr())>3)return 'error: เปิดแผ่นเครื่องมือแล้วจุดใต้กากบาทเปลี่ยน '+Math.round(wkM(x0,fzCtr()))+' ม.'; /* 3 ธ.ค. 69 */
   locOn();await sl(200);if(!LOC.p)return 'error: ตำแหน่งจำลองไม่เข้า';
   /* 24 ธ.ค. 69: เส้นเชื่อมตำแหน่งของฉัน → กากบาท + ป้ายระยะ · เลื่อนแผนที่ = ปลายเส้นอยู่ที่กากบาท ป้ายไม่ทับกากบาท ระยะตรงกับแถบพิกัด · ทับกัน = ซ่อน */
   {const go=async(x,y)=>{map.easeTo({center:[101.37,14.43],zoom:14,duration:0,offset:fzOff()});await sl(200);map.panBy([x,y],{duration:0});await sl(300)},E=document.getElementById('fz-ln');
    for(const[x,y]of[[90,60],[-110,20],[0,50],[900,0]]){await go(x,y);const l=E.querySelector('line+line'),n=k=>+l.getAttribute(k),b=E.lastChild,o=b.getBoundingClientRect(),q=FZ.xy,A=fzArea();if(getComputedStyle(E).display==='none'||E.hidden)return 'error: ไม่มีเส้นเชื่อมกากบาท ที่ '+[x,y];
     if(Math.abs(Math.hypot(n('x2')-q[0],n('y2')-q[1])-21)>2)return 'error: ปลายเส้นไม่อยู่ที่กากบาท ที่ '+[x,y];if(b.textContent!==fzDs(wkM([101.37,14.43],fzCtr())))return 'error: ป้ายระยะไม่ตรง '+b.textContent;
     if(o.left<A.x0||o.right>A.x1||o.top<A.y0-1||o.bottom>A.y1+1)return 'error: ป้ายระยะหลุดกรอบแผนที่ ที่ '+[x,y];if(o.left<q[0]+12&&o.right>q[0]-12&&o.top<q[1]+12&&o.bottom>q[1]-12)return 'error: ป้ายระยะทับกากบาท ที่ '+[x,y]}
    await go(90,60);const tg=async()=>{document.getElementById('fz-mb').click();await sl(100);const b=document.querySelector('#fz-mn [data-m="ln"]'),c=b.getAttribute('aria-checked');b.click();await sl(150);return c},sv=()=>JSON.parse(localStorage.getItem('fm-fz')||'{}').ln,c1=await tg();
    if(c1!=='true'||!E.hidden||sv()!==0)return 'error: ปิดเส้นระยะจากเมนู ⋯ ไม่ได้/ไม่จำ';await go(-90,60);if(!E.hidden)return 'error: ปิดเส้นระยะแล้วเลื่อนแผนที่เส้นกลับมา';if(await tg()!=='false'||E.hidden||sv()!==1)return 'error: เปิดเส้นระยะกลับไม่ได้';
    await go(0,0);if(!E.hidden)return 'error: อยู่ตรงกากบาทแล้วเส้นยังแสดง'}
   document.querySelector('#fz-b [data-cr="set"]').click();await sl(150);if(!FZ.car||!FZ.cmk||!(JSON.parse(localStorage.getItem('fm-fz')||'{}').car||[]).length)return 'error: ตั้งจุดจอดรถแล้วไม่จำ/ไม่มีหมุด P';
   {FZ.cmk.getElement().click();await sl(150);const b=document.getElementById('wk-cd');if(!b||document.querySelectorAll('.maplibregl-popup').length!==1)return 'error: แตะหมุด P แล้วไม่มีปุ่มลบจุดจอดรถ (หรือป๊อปอัปพิกัดแผนที่ซ้อน)';b.click();await sl(150); /* ลบจุดจอดรถ 3 ธ.ค. 69 */
    if(FZ.car||FZ.cmk||document.querySelector('.wkcar')||(JSON.parse(localStorage.getItem('fm-fz')||'{}').car||[]).length)return 'error: ลบจุดจอดรถแล้วหมุด P ยังอยู่/ยังจำ';
    document.querySelector('#fz-b [data-cr="set"]').click();await sl(150);if(!FZ.car||!document.querySelector('#fz-b [data-cr="del"]'))return 'error: ตั้งจุดจอดรถใหม่หลังลบไม่ได้/ไม่มีปุ่มลบในแผ่นเครื่องมือ'}
   fx(101.3755,14.432);await sl(100);fzRender();const go=document.querySelector('#fz-b [data-cr="go"]');if(!go||!/กลับจุดจอดรถ/.test(go.textContent))return 'error: ไม่มีปุ่มกลับจุดจอดรถ';go.click();await sl(400);
   {const d=(document.getElementById('wk-d')||{}).textContent;if(!WK.on||WK.m!=='c'||!WK.t||WK.t.k!=='car'||document.getElementById('wk-c')||!/^6[0-9]{2} ม[.]$/.test(d||''))return 'error: กลับจุดจอดรถไม่ถูก (m='+WK.m+' ระยะ '+d+')'}
   fx(101.37008,14.43005);await sl(150);if(!(WK.arr&2)||!/ถึงจุดจอดรถ/.test(document.getElementById('wk-a').textContent))return 'error: ถึงจุดจอดรถแล้วไม่แจ้ง';
   wkStop();await sl(100);fzShow('tl');await sl(150);document.querySelector('#fz-b [data-cr="x"]').click();await sl(400);closeModal();
   if(!WK.on||!WK.t||WK.t.k!=='pt'||WK.t.nm!=='จุดกากบาท'||!document.getElementById('wk-c')||map.getSource('wks')._data.features.some(f=>f.properties.k==='px'))return 'error: นำทางไปกากบาทไม่ถูก';
   {const T=WK.t;fx(T.lo+1e-4,T.la);await sl(150);if(!(WK.arr&1)||!/ถึงจุดกากบาทแล้ว/.test(document.getElementById('wk-a').textContent)||document.getElementById('wk-f'))return 'error: ถึงกากบาทแล้วไม่แจ้ง/มีปุ่มบันทึกผลตรวจ'}
   wkStop();if(TK.on){TK.cf=1;tkStopAsk();for(let i=0;i<40&&TK.on;i++)await sl(250)}closeModal();
   const cv=document.createElement('canvas');cv.width=800;cv.height=600;cv.getContext('2d').fillRect(0,0,800,600);const bl=await new Promise(r=>cv.toBlob(r,'image/jpeg'));
   FZ.ph={h:{lat:14.431,lon:101.371,t:Date.now()-36e5,sat:'NOAA-20'},hd:300};FZ.phl=null;await fzPhoto(new File([bl],'a.jpg',{type:'image/jpeg',lastModified:Date.now()}));const pl=FZ.phl;closeModal();
   if(!pl||!/^fire_[0-9]{8}_[0-9]{6}[.]jpg$/.test(pl.fn)||!(pl.size>3000)||!/^UTM 4[78][A-Z] /.test(pl.L[1])||!/ถ่ายภาพ /.test(pl.L[0])||pl.L.some(s=>/ตำแหน่งจาก|ประทับ/.test(s))||!/^จุดความร้อน NOAA-20/.test(pl.L[2])||pl.L.some(s=>/แผนที่สถานการณ์/.test(s))||!pl.L.some(s=>/^พื้นที่อนุรักษ์: /.test(s)))return 'error: ภาพประทับพิกัดผิด '+JSON.stringify(pl);if(!pl.L.some(s=>/กล้องหันไปทาง 300°/.test(s)&&/สูง /.test(s)))return 'error: ภาพประทับไม่มีทิศกล้อง/ความสูง '+JSON.stringify(pl.L);if(!/±5 ม/.test(pl.L[1]))return 'error: ภาพไม่ได้ใช้ตำแหน่ง GPS ที่ขอใหม่ '+pl.L[1];
   /* 2 ธ.ค. 69: ไม่มี GPS (ขอไม่ได้ + ตำแหน่งเดิมเก่า >60 วิ) = ไม่สร้างภาพ — ไม่ใช้กากบาท */
   {const q0=LOC.q;LOC.q=Object.assign({},q0,{timestamp:Date.now()-9e5});G.getCurrentPosition=(ok,er)=>setTimeout(()=>er({code:2,message:'x'}),20);FZ.phl=null;FZ.ph={h:null};try{await fzPhoto(new File([bl],'b.jpg',{type:'image/jpeg',lastModified:Date.now()}))}finally{LOC.q=q0}closeModal();if(FZ.phl)return 'error: ไม่มี GPS แต่ยังสร้างภาพประทับ (ต้องใช้ตำแหน่งจริงเท่านั้น)'}
   /* ข้อ 4/5/10: ส่วนเสริมการ์ดจุด (ลม-ลาดเขา · แสงที่เหลือ · ใกล้จุดไฟที่สุด — ลมอาจโหลดไม่ได้ใน CI แต่หัวข้อต้องมี) */
   FZ.sel={id:'ck1',lat:14.4302,lon:101.3712,t:Date.now()-36e5,sat:'NOAA-20',tam:'ทดสอบ',amp:'ทดสอบ',prov:'ทดสอบ'};FZ.nr=null;fzShow('hs');await sl(300);
   {const cx=()=>(document.getElementById('fz-cx')||{}).textContent||'';if(!/ความปลอดภัย/.test(cx())||!/แสงที่เหลือ/.test(cx())||!/ใกล้จุดไฟที่สุด/.test(cx()))return 'error: การ์ดจุดไม่มีส่วนลม-ลาดเขา/แสงที่เหลือ/ใกล้สุด';
    for(let i=0;i<100&&!FZ.nr;i++)await sl(100);if(!FZ.nr)return 'error: ไม่ค้นสิ่งที่ใกล้จุดไฟ (fzNear)'}
   FZ.sel=null;fzShow(null);
   /* ข้อ 8: จุดความร้อนใหม่ (อายุ 10 นาที) = จับได้ · คืน HS */
   {const H0=HS.slice(),a0=FZ.an;FZ.ids=null;fzNew();HS.push({id:'ckn',lat:14.43,lon:101.37,t:Date.now()-6e5,sat:'NOAA-21'});FZ.an=1;fzNew();const ok=FZ.nw.has('ckn');HS.length=0;H0.forEach(h=>HS.push(h));FZ.nw.delete('ckn');FZ.ids=null;FZ.an=a0;if(!ok)return 'error: ไม่จับจุดความร้อนใหม่ (loadedAt '+loadedAt+')'}
   /* ข้อ 9: เดินรอบแนวไฟ (GPS จำลอง สี่เหลี่ยม ~110 ม.) → พื้นที่ในชั้นงานภาคสนาม · ข้อ 11: ส่งออก GPX (ไม่ดาวน์โหลดจริง) */
   fzShow('tl');await sl(150);document.querySelector('#fz-b [data-d="gw"]').click();await sl(200);if(!FZ.d||FZ.d.k!=='gw')return 'error: เดินรอบแนวไฟไม่เริ่ม';
   for(const [i,j] of [[0,0],[1,0],[2,0],[3,0],[4,0],[4,1],[4,2],[4,3],[4,4],[3,4],[2,4],[1,4],[0,4],[0,3],[0,2],[0,1],[0,0]]){fx(101.37+i*25e-5,14.43+j*25e-5);await sl(8);fzGwTick()}
   if(!(FZ.d.P.length>=15)||!/ไร่/.test(document.getElementById('fz-dv').textContent))return 'error: เดินรอบแล้วไม่เก็บจุด/ไม่แสดงไร่ ('+FZ.d.P.length+')';
   document.querySelector('#fz-tb [data-dt="ok"]').click();for(let i=0;i<30&&FZ.d;i++)await sl(100);
   {const fl=UL.L.find(x=>x.src==='field'),g=fl&&fl.fc.features.find(f=>f.properties['วิธี']==='เดินรอบด้วย GPS'),rai=g&&g.properties['พื้นที่_ไร่'];
    fzShow('tl');await sl(150);document.querySelector('#fz-b [data-cr="ex"]').click();await sl(200);const dl=window.ulDl,cs=navigator.canShare;let got=null;window.ulDl=(b,n)=>{got=[n,b.size]};navigator.canShare=()=>false;
    try{const b=document.querySelector('#fz-b [data-xf="gpx"]');if(b)b.click()}finally{window.ulDl=dl;navigator.canShare=cs}
    if(fl){fzShow('ly');await sl(200);const cf=window.confirm;window.confirm=()=>true;try{const d=document.querySelector('#fz-b [data-ld="'+fl.id+'"]');if(!d)return 'error: แผ่นชั้นข้อมูลไม่มีปุ่มลบชั้น';d.click()}finally{window.confirm=cf}await sl(200);if(UL.L.includes(fl)||document.querySelector('#fz-b [data-ld="'+fl.id+'"]'))return 'error: กดลบชั้นแล้วชั้นยังอยู่'}fzShow(null);
    if(!g||g.geometry.type!=='Polygon'||!(rai>6.9&&rai<8))return 'error: พื้นที่เดินรอบผิด ('+rai+' ไร่ ควร ~7.45)';if(!got||!/[.]gpx$/.test(got[0])||!(got[1]>300))return 'error: ส่งออก GPX ไม่ได้ '+JSON.stringify(got)}
   UL.me=UL.me||{u:'ck',d:'ตรวจ'};Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true});
   FD.q.push({b:{kd:'fd'},at:Date.now()});fdLS('fm-fdq',JSON.stringify(FD.q));fzBadge();fzShow('rp');await sl(150); /* 22 ธ.ค. 69: รายงานผลตรวจ (VF) เลิกแล้ว — คิวออฟไลน์ของฟอร์ม FD ใส่ตรง (ส่งจริงต้องกรอกครบทุกช่อง) */
   if(document.getElementById('fz-bq').textContent!==String(FD.q.length)||!document.getElementById('fz-qb'))return 'error: ไม่มีป้าย/กล่องรายงานรอส่ง';
  }finally{delete navigator.onLine;FD.q=q0;fdLS('fm-fdq',JSON.stringify(q0));fdQueue();UL.me=M0;try{if(WK.on)wkStop()}catch(e){}closeModal();locStop();G.watchPosition=gw;G.clearWatch=gc;G.getCurrentPosition=gp;FZ.car=C0;fzSave();fzCarMk();fzShow(null)}}
 document.getElementById('fz-sx').click();document.getElementById('fz-mb').click();await sl(150);document.querySelector('#fz-mn [data-m="out"]').click();await sl(900);
 if(document.body.classList.contains('fzon')||R('#fz-top')||!R('#left'))return 'error: ออกจากโหมดแล้วหน้าปกติไม่กลับ';
 return JSON.parse(localStorage.getItem('fm-fz')||'{}').on?'error: ออกแล้วยังจำว่าอยู่ในโหมด':''})();/* 3 ธ.ค. 69: ล้มกลางทาง = ออกจากโหมดก่อน ไม่งั้น body.fzon ซ่อน #left ทำขั้นหลังๆ ล้มต่อกัน */if(__r&&document.body.classList.contains('fzon'))try{fzSet(false)}catch(e){}SY.f=__sf;try{syHide()}catch(e){}return __r})()`;
// SK โมเดลควัน Lagrangian (30 พ.ย. 69): ค่าเริ่มต้น Lagrangian · ลม 925/850 hPa + ชั้นผสม · ชั้น "ทิศทางควันจากจุดความร้อน" (จุดสมมติ 2 จุด → ทางควัน + ภาพความหนาแน่น)
const SKCK = `(async()=>{openDetail({id:9003,lat:14.4302,lon:101.3712,t:Date.now()-36e5,sat:'NOAA-20',frp:5,conf:'n',prov:'ไม่ระบุ',amp:'ไม่ระบุ',tam:'ไม่ระบุ',demo:true,ns:'sample'});if(FXD.features.some(f=>f.properties.k==='cone'))return 'error: ยังวาดกรวยควัน Gaussian';
 const OMF=()=>/ดึงสภาพอากาศไม่ได้/.test(document.getElementById('d-wx').textContent);
 ${WAIT(`window.SKL&&((WS&&WS.u9)||OMF())&&FXD.features.some(f=>f.properties.k==='trace')&&!UC.wait`, 120)}
 /* 2 ธ.ค. 69: เครื่อง GitHub ดึง Open-Meteo ไม่ได้เป็นพัก ๆ (ลองซ้ำแล้ว) = ต้นทาง ไม่ใช่โค้ดพัง → ตรวจว่ายังวาดทางควันด้วยลมผิวพื้น แล้วเตือน */
 if(OMF()&&!(WS&&WS.u9)){if(!FXD.features.some(f=>f.properties.k==='trace'))return 'error: Open-Meteo ไม่ตอบ และไม่วาดทางควันด้วยลมผิวพื้น';document.getElementById('d-x').click();return 'ข้าม: Open-Meteo ไม่ตอบเครื่องตรวจ (ลองซ้ำแล้ว) — ตรวจลม 925 hPa/ชั้นทิศทางควันไม่ได้รอบนี้'}
 if(!WS||!WS.u9)return 'error: ไม่มีลม 925 hPa';if(!FXD.features.some(f=>f.properties.k==='trace'))return 'error: ไม่มีทางควัน Lagrangian';
 if(!/925 hPa/.test(document.getElementById('eq').textContent)||!/ชั้นผสม/.test(document.getElementById('tb').textContent))return 'error: คำอธิบายไม่บอกลมหลายระดับ/ชั้นผสม';
 document.getElementById('d-x').click();S.sk=true;apply();${WAIT('window.SKON', 40)}if(!window.SKON)return 'error: โหลดบล็อก lz-sk ไม่ได้';
 const H0=HS;HS=[{id:1,lat:14.43,lon:101.37,t:Date.now()-36e5},{id:2,lat:14.2,lon:101.9,t:Date.now()-2*36e5}];SKM.k='';SKM.hr=24;try{await skRun2()}finally{HS=H0}
 const st=document.getElementById('sk-st').textContent,ok=/จาก 2 จุด 2 กลุ่ม/.test(st)&&map.getLayer('sk-l')&&map.getLayer('sk-i');S.sk=false;apply();
 if(!ok&&/ดึงลมพยากรณ์ไม่ได้/.test(st))return 'ข้าม: ชั้นทิศทางควัน — '+st;
 return ok?'':'error: ชั้นทิศทางควันไม่วาด: '+st})()`;
// SK บนมือถือ (30 พ.ย. 69): เปิดสวิตช์ในแผ่นชั้นข้อมูล → #skbox อยู่ในแผ่นไม่ล้น · กด 24 ชม. (จุดสมมติ 2 จุด) → คำนวณใหม่ · ปิดสวิตช์ = ซ่อนกล่องและชั้น
const SKMOB = `(async()=>{const s=document.querySelector('.sw[data-k="sk"]');if(!s)return 'error: ไม่พบสวิตช์ทิศทางควัน';s.scrollIntoView({block:'center'});s.click();
 ${WAIT(`window.SKON&&document.getElementById('skbox')&&map.getLayer('sk-l')`, 40)}const b=document.getElementById('skbox');if(!window.SKON||!b||b.hidden)return 'error: เปิดชั้นทิศทางควันแล้วไม่มีกล่อง #skbox';
 const r=b.getBoundingClientRect(),sr=document.getElementById('right').getBoundingClientRect();if(r.width<200||r.left<sr.left-1||r.right>sr.right+1)return 'error: #skbox ล้นแผ่น '+Math.round(r.left)+'–'+Math.round(r.right)+' แผ่น '+Math.round(sr.left)+'–'+Math.round(sr.right);
 const h24=document.querySelector('#sk-hr [data-h="24"]'),H0=HS;HS=[{id:1,lat:14.43,lon:101.37,t:Date.now()-36e5},{id:2,lat:14.2,lon:101.9,t:Date.now()-2*36e5}];SKM.k='';document.getElementById('sk-st').textContent='';try{h24.click()}finally{HS=H0}
 ${WAIT(`SKM.k.startsWith('24|')||/ดึงลมพยากรณ์ไม่ได้/.test(document.getElementById('sk-st').textContent)`, 120)}const st=document.getElementById('sk-st').textContent;
 /* 6 ธ.ค. 69: Open-Meteo ตอบ 429 (จำกัดอัตรา IP เครื่อง GitHub ที่ใช้ร่วมกัน) = ต้นทาง ไม่ใช่โค้ดพัง → ข้าม/เตือน เหมือนขั้นเดสก์ท็อป (SKCK) */
 if(!/จาก 2 จุด 2 กลุ่ม/.test(st)&&/ดึงลมพยากรณ์ไม่ได้/.test(st)){s.click();await new Promise(r=>setTimeout(r,300));SKM.hr=12;SKM.k='';return 'ข้าม: ชั้นทิศทางควัน (มือถือ) — '+st}
 if(!SKM.k.startsWith('24|')||!/จาก 2 จุด 2 กลุ่ม/.test(st))return 'error: กด 24 ชม. แล้วไม่คำนวณใหม่: '+st;if(!h24.classList.contains('on'))return 'error: ปุ่ม 24 ชม. ไม่ติดสถานะเลือก';
 s.click();await new Promise(r=>setTimeout(r,300));SKM.hr=12;SKM.k='';return b.hidden&&map.getLayoutProperty('sk-l','visibility')==='none'?'':'error: ปิดสวิตช์แล้วกล่อง/ชั้นยังแสดง'})()`;
// 1 ธ.ค. 69 (ผู้ใช้สั่ง): มือถือ #dp ตำแหน่ง/ความสูงเดียวกับแผ่นล่าง #left (--sh0) ชิดขอบจอ และซ่อน #left ขณะเปิด
const DPM = `(()=>{const d=document.getElementById('dp').getBoundingClientRect(),h=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sh0'));if(getComputedStyle(document.getElementById('left')).display!=='none')return 'error: เปิดแผงรายละเอียดแล้วแผงซ้ายยังแสดง';if(Math.abs(d.left)>1||Math.abs(d.right-innerWidth)>1||Math.abs(d.bottom-innerHeight)>1||Math.abs(d.height-h)>2)return 'error: #dp ไม่ตรงแผ่นล่าง '+[d.left,d.top,d.right,d.bottom].map(Math.round)+' sh0 '+h;{const R=document.getElementById('right');R.classList.add('open');R.style.transition='none';const q=R.getBoundingClientRect();R.classList.remove('open');R.style.transition='';if(Math.abs(q.left)>1||Math.abs(q.right-innerWidth)>1||Math.abs(q.height-h)>2)return 'error: แผงชั้นข้อมูล #right ไม่ชิดขอบ/ไม่เท่าแผ่นล่าง '+[q.left,q.right,q.height].map(Math.round)} /* 1 ธ.ค. 69 #right ชิดขอบแบบเดียวกัน */return ''})()`;
// SG (3 ธ.ค. 69): ฟอร์มขอบัญชี (ลิงก์ในหน้าเข้าสู่ระบบ → lz-ul) ส่งค่าถูก + หลังบ้าน แท็บผู้ใช้ มีคำขอรออนุมัติ (ตัวเลขบนแท็บ · ค่า XSS · อนุมัติเรียก POST /signup/<id>) · ulApi จำลอง ไม่ต่อเน็ต
// LG ฟังก์ชันสำหรับสมาชิก: ขั้นอื่นกดปุ่มได้เพราะ HELP ตั้ง __ckLG=1 · ขั้นนี้ปิดชั่วคราว: กด #bPm ตอนยังไม่เข้าสู่ระบบ = เมนูพิมพ์เปิดได้ · กด PDF ในเมนู = หน้าต่างชวนลงทะเบียน (ข้อความ + ปุ่ม 3 ปุ่มตามผู้ใช้) ไม่ส่งออก · ไม่มีรูปกุญแจ · ผู้ดูแลเปิดกลุ่ม = กดได้
const LGUI = `(async()=>{const me=UL.me,tk=UL.tok,f=SY.f,sl=ms=>new Promise(r=>setTimeout(r,ms));let fired=0;const h=()=>{fired++};
 try{window.__ckLG=0;UL.me=null;UL.tok=null;ulLS('fm-lgtmp',{d:'ck',x:Date.now()-1});SY.f=Object.assign({},f||{},{lgo:[]});if(document.getElementById('lg-css'))return 'error: ยังมีรูปกุญแจ';
  const b=document.getElementById('bPm');if(!b)return 'error: ไม่มี #bPm';b.click();let pd=null;for(let k=0;k<100&&!(pd=document.querySelector('#pm:not([hidden]) [data-out="pdf"]'));k++)await sl(100);
  if(document.getElementById('lg-g'))return 'error: กดเมนูพิมพ์แผนที่แล้วถูกกัน (ต้องเปิดได้)';if(!pd)return 'error: ยังไม่เข้าสู่ระบบแล้วเปิดเมนูพิมพ์แผนที่ไม่ได้';
  const ib=document.querySelector('#pm .pmv #lg-pm');if(!ib||!ib.offsetParent)return 'error: ไม่มีกล่องชวนลงทะเบียนในพื้นที่จัดหน้า';if(!ib.textContent.includes(LGTX))return 'error: ข้อความในกล่องไม่ตรง';
  const ir=ib.getBoundingClientRect(),vr=ib.parentNode.getBoundingClientRect();if(ir.left<vr.left-1||ir.right>vr.right+1)return 'error: กล่องชวนลงทะเบียนล้นพื้นที่จัดหน้า';
  if([...ib.querySelectorAll('button')].map(x=>x.textContent).join('|')!=='เข้าสู่ระบบ|ลงทะเบียน|ไว้ทีหลัง')return 'error: ปุ่มในกล่องไม่ครบ';
  pd.addEventListener('click',h);pd.click();for(let k=0;k<50&&!document.getElementById('lg-g');k++)await sl(100);pd.removeEventListener('click',h);
  if(fired)return 'error: ยังไม่เข้าสู่ระบบแต่กด PDF ได้';const g=document.getElementById('lg-g');if(!g)return 'error: กด PDF แล้วไม่ขึ้นหน้าต่างชวนลงทะเบียน';
  if(document.getElementById('md-t').textContent!=='สำหรับผู้ลงทะเบียน')return 'error: หัวข้อหน้าต่างไม่ตรง';if(+getComputedStyle(document.getElementById('md')).zIndex<=+getComputedStyle(document.getElementById('pm')).zIndex)return 'error: หน้าต่างอยู่หลังหน้าพิมพ์แผนที่';
  if(!document.getElementById('lg-gt'))return 'error: บัตรผ่านหมดแล้วไม่บอกให้รออนุมัติ/เข้าสู่ระบบ';if(g.querySelector('p').textContent!==LGTX)return 'error: ข้อความไม่ตรง: '+g.querySelector('p').textContent;
  const bt=[...g.querySelectorAll('button')].map(x=>x.textContent).join('|');if(bt!=='เข้าสู่ระบบ|ลงทะเบียน|ไว้ทีหลัง')return 'error: ปุ่มไม่ครบ: '+bt;
  const md=document.getElementById('md-b'),ov=md.scrollWidth-md.clientWidth;if(ov>2)return 'error: หน้าต่างล้นแนวนอน '+ov+' px';
  closeModal();await pmOut('png');if(!document.getElementById('lg-g'))return 'error: pmOut ไม่ถูกกัน';
  document.getElementById('lg-gb').click();for(let k=0;k<30&&!document.getElementById('lg-f');k++)await sl(100);if(!document.getElementById('lg-f'))return 'error: ปุ่มเข้าสู่ระบบไม่เปิดหน้าเข้าสู่ระบบ';
  ib.querySelector('[data-lg="x"]').click();if(document.getElementById('lg-pm'))return 'error: ไว้ทีหลัง แล้วกล่องไม่หาย';
  SY.f=Object.assign({},f||{},{lgo:['pm']});if(!lgOk('pm')||lgOk('csv'))return 'error: สวิตช์เปิดรายกลุ่ม (lgo) ไม่ทำงาน';UL.me={u:'ck'};if(!lgOk('csv'))return 'error: เข้าสู่ระบบแล้วยังถูกกัน';return ''}
 finally{UL.me=me;UL.tok=tk;SY.f=f;window.__ckLG=1;ulLS('fm-lgtmp',null);closeModal();try{pmClose()}catch(e){}}})()`;
/* DA ลบบัญชีตัวเอง (19 ธ.ค. 69): เมนูบัญชี → ลบบัญชี → รหัสผิดยังอยู่ในระบบ · ถูก = ออกจากระบบ · ผู้ดูแลหลักไม่มีปุ่ม · ลิงก์นโยบาย (API จำลอง) */
const DAUI = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),$i=i=>document.getElementById(i),o=ulApi,me=UL.me,tk=UL.tok,ST=['fm-ultk','fm-ulme','fm-lgtmp'].map(k=>[k,ulLS(k)]);let n=0;
 if(!$i('ac-pv')||!/privacy/.test($i('ac-pv').getAttribute('href')))return 'error: เมนูบัญชีไม่มีลิงก์นโยบายความเป็นส่วนตัว';
 ulApi=async(p,x={})=>{if(p==='/account/delete'){n++;if(x.json.p!=='ok-pass')throw Error('รหัสผ่านไม่ถูกต้อง');return{ok:true}}if(p==='/layers')return{layers:[],groups:[]};return o(p,x)};
 try{UL.me={u:'ck.del',d:'<img src=x>',a:false,g:[]};UL.tok='ck-fake';$i('ac-b').click();for(let i=0;i<50&&$i('ac-m').hidden;i++)await sl(100);acRen();const d=document.querySelector('#ac-u [data-a=del]');if(!d)return 'error: เมนูบัญชีไม่มี ลบบัญชี';d.click();await sl(100);
  if(!$i('da-f'))return 'error: กดลบบัญชีแล้วหน้าต่างไม่ขึ้น';$i('da-p').value='bad';$i('da-ok').click();await sl(100);if(!UL.me||!/ไม่ถูกต้อง/.test($i('da-e').textContent)||$i('da-ok').disabled)return 'error: รหัสผิดแล้วไม่เตือน/ถูกออกจากระบบ';
  $i('da-p').value='ok-pass';$i('da-ok').click();await sl(200);if(UL.me||UL.tok||n!==2||!$i('md').hidden)return 'error: ลบแล้วไม่ออกจากระบบ';
  UL.me={u:'admin',d:'x',a:true,root:true,g:[]};acRen();return document.querySelector('#ac-u [data-a=del]')?'error: ผู้ดูแลหลักมีปุ่มลบบัญชี':''}
 finally{ulApi=o;UL.me=me;UL.tok=tk;ST.forEach(([k,v])=>ulLS(k,v));closeModal();acOpen(false);acRen();ulList()}})()`;
const SGUI = `(async()=>{if(typeof ulLogin!=='function'||typeof rqForm!=='function')return 'error: ไม่มี ulLogin/rqForm';
 const o=ulApi,me=UL.me,tk=UL.tok,sg=UL.sgn,sl=ms=>new Promise(r=>setTimeout(r,ms)),X='<img src=x onerror=alert(1)>',calls=[],G0=UL.G;let sent=null,ok=null,put=null;window.__xss=window.__xss||0;window.alert=()=>{window.__xss++};
 ulApi=async(p,x={})=>{calls.push((x.method||'GET')+' '+p);if(p==='/signup'&&x.method==='POST'){sent=x.json;return{ok:true}}if(p==='/signup')return{req:[{id:'q1',u:'ck user',d:X,pos:X,o:X,ct:X,nt:X,c:Date.now()}],max:30};
  if(p==='/signup/q1'&&x.method==='POST'){ok=x.json;return{user:{u:'ck.user',d:'ck',g:x.json.g,a:false,x:false,c:0,last:0}}}if(p==='/groups'&&x.method==='POST')return{group:{id:'gq',n:x.json.n}};if(p==='/users/ck.user'&&x.method==='PUT'){put=x.json;return{user:{u:'ck.user',d:'ck',g:x.json.g,a:false,x:false,c:0,last:0}}}if(p==='/users')return{users:[],groups:[],root:'admin'};if(p==='/layers')return{layers:[],groups:[],sgn:1};return o(p,x)};
 try{UL.me=null;UL.tok=null;await ulLogin();await sl(100);const l=document.getElementById('lg-rq');if(!l)return 'error: หน้าเข้าสู่ระบบไม่มีลิงก์ "ขอบัญชีใหม่"';l.click();for(let k=0;k<50&&!document.getElementById('rq-f');k++)await sl(100);
  if(!document.getElementById('rq-f'))return 'error: กด "ขอบัญชีใหม่" แล้วฟอร์มไม่ขึ้น (โหลด lz-ul ไม่ได้?)';
  const S=(i,v)=>{document.getElementById(i).value=v},sel=document.getElementById('rq-o');if(!document.getElementById('rq-s')||document.getElementById('rq-s').options.length!==5)return 'error: drop down ตำแหน่งไม่ครบ 4 ตัวเลือก';
  if(sel.querySelectorAll('optgroup').length!==2||!sel.querySelector('option[value="_"]'))return 'error: drop down หน่วยงานไม่มีกลุ่มพื้นที่อนุรักษ์/สถานีฯ/อื่นๆ';
  S('rq-fn','นาย สมชาย');S('rq-ln','ทดสอบ');S('rq-s','พนักงานราชการ');S('rq-o','_');sel.dispatchEvent(new Event('change'));const ox=document.getElementById('rq-ox');if(ox.style.display==='none')return 'error: เลือก "อื่นๆ" แล้วไม่มีช่องพิมพ์หน่วยงาน';
  if(!document.getElementById('rq-u'))return 'error: ฟอร์มไม่มีช่องชื่อผู้ใช้';S('rq-u','CK.User');S('rq-ox','อบต.ทดสอบ');S('rq-c','');S('rq-p','pass-12345');S('rq-p2','pass-12345');S('rq-n','');
  document.querySelector('#rq-f [type=submit]').click();await sl(100);if(sent||!/คำนำหน้า/.test(document.getElementById('rq-e').textContent))return 'error: ชื่อมีคำนำหน้า/ช่องว่างแต่ไม่เตือน';
  S('rq-fn','สมชาย');S('rq-p2','pass-99999');
  document.querySelector('#rq-f [type=submit]').click();await sl(100);if(sent||!/ไม่ตรงกัน/.test(document.getElementById('rq-e').textContent))return 'error: รหัสผ่านสองช่องไม่ตรงกันแต่ไม่เตือน/ส่งไปแล้ว';
  S('rq-p2','pass-12345');document.querySelector('#rq-f [type=submit]').click();for(let k=0;k<30&&!document.getElementById('rq-ok');k++)await sl(100);
  if(!sent||sent.u!=='ck.user'||sent.fn!=='สมชาย'||sent.ln!=='ทดสอบ'||sent.pos!=='พนักงานราชการ'||sent.p!=='pass-12345'||sent.o!=='อบต.ทดสอบ'||!document.getElementById('rq-ok'))return 'error: ส่งคำขอไม่ถูก '+JSON.stringify(sent);
  {const t=ulLS('fm-lgtmp'),ck=window.__ckLG;window.__ckLG=0;const ok=t&&t.d==='สมชาย ทดสอบ'&&Math.abs(t.x-Date.now()-18e5)<6e4&&lgOk('csv')&&/30 นาที/.test(document.getElementById('rq-ok').textContent);ulLS('fm-lgtmp',null);const no=lgOk('csv');window.__ckLG=ck;if(!ok)return 'error: ส่งคำขอแล้วไม่ได้บัตรผ่าน 30 นาที '+JSON.stringify(t);if(no)return 'error: ลบบัตรผ่านแล้วยังใช้ได้'}
  closeModal();UL.me={u:'admin',d:'ผู้ดูแลหลัก',a:true,root:true,g:[]};UL.tok='ck-fake';
  await ulAdmin('users');for(let k=0;k<40&&!document.querySelector('[data-rq]');k++)await sl(100);const b=document.querySelector('[data-rq]');if(!b)return 'error: แท็บผู้ใช้ไม่มีคำขอรออนุมัติ';
  const tab=document.querySelector('#md-b .tabs [data-t=users]').textContent;if(tab!=='ผู้ใช้ (1)')return 'error: แท็บผู้ใช้ไม่บอกจำนวนคำขอ: '+tab;
  const md=document.getElementById('md-b'),ov=md.scrollWidth-md.clientWidth;if(ov>2)return 'error: ตารางคำขอล้นแนวนอน '+ov+' px';
  b.click();await sl(100);if(!document.getElementById('ua-a'))return 'error: กดพิจารณาแล้วไม่มีฟอร์มอนุมัติ';if(document.getElementById('ua-d').value!==X)return 'error: ชื่อที่แสดงในฟอร์มอนุมัติเพี้ยน';
  document.getElementById('ua-lq').click();document.querySelector('#ua-f [type=submit]').click();for(let k=0;k<30&&!ok;k++)await sl(100);if(!ok||ok.a!==false)return 'error: อนุมัติไม่ได้เรียก POST /signup/q1 '+JSON.stringify(ok);
  if(ok.g.join()!=='gq'||!calls.includes('POST /groups'))return 'error: ติ๊กผู้ช่วยตรวจ LINE แล้วไม่ได้เข้ากลุ่มสิทธิ์ '+JSON.stringify(ok);await sl(200);
  {const e=document.querySelector('[data-x="ed"][data-u="ck.user"]');if(!e||!/ผู้ช่วยตรวจ LINE/.test(e.closest('tr').textContent))return 'error: รายชื่อผู้ใช้ไม่บอกว่าเป็นผู้ช่วยตรวจ LINE';e.click();await sl(100);const c=document.getElementById('ua-lq');if(!c.checked||document.querySelector('[name=ug]'))return 'error: ฟอร์มแก้ผู้ใช้แสดงสิทธิ์ผู้ช่วยผิด';c.click();document.querySelector('#ua-f [type=submit]').click();for(let k=0;k<30&&!put;k++)await sl(100);if(!put||put.g.length)return 'error: เอาติ๊กออกแล้วสิทธิ์ไม่ถูกถอน'}
  await sl(200);if(document.querySelector('img[src="x"]')||window.__xss)return 'error: XSS ในคำขอบัญชี';
  return ''}finally{await sl(200);ulApi=o;UL.tok=tk;UL.me=me;UL.sgn=sg;UL.G=G0;try{closeModal()}catch(_){}}})()`;
// AC เมนูบัญชีและระบบ (7 ธ.ค. 69): ปุ่ม #ac-b ไม่ทับกล่องดาวเทียม/ปุ่มควบคุม/ปุ่มโหมดภาคสนาม → กด = โหลด lz-ul เปิดเมนู มีส่วนบัญชี + ปุ่มเก็บออฟไลน์/ล้างแคช/รุ่น ในเมนู → Esc ปิด
const ACCK = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),R=s=>{const e=document.querySelector(s);if(!e||!e.getClientRects().length||getComputedStyle(e).display==='none')return null;return e.getBoundingClientRect()},X=(a,b)=>a&&b&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
 const b=R('#ac-b');if(!b)return 'error: ไม่มีปุ่มบัญชี #ac-b';for(const q of ['#orb','#fz-en','#hsc',...[...document.querySelectorAll('#ctl .cb')].map((e,i)=>'#ctl .cb:nth-of-type('+(i+1)+')')])if(q!=='#ac-b'&&X(b,R(q)))return 'error: ปุ่มบัญชีทับ '+q;
 for(const e of document.querySelectorAll('#ctl .cb'))if(e.getClientRects().length&&X(b,e.getBoundingClientRect()))return 'error: ปุ่มบัญชีทับปุ่ม '+e.id;
 if(document.querySelector('#right #pwa-box'))return 'error: กล่องออฟไลน์ยังอยู่ในแผงชั้นข้อมูล';
 document.getElementById('ac-b').click();for(let i=0;i<50&&document.getElementById('ac-m').hidden;i++)await sl(100);await sl(200);const m=R('#ac-m');if(!m)return 'error: กดแล้วเมนูไม่ขึ้น (โหลด lz-ul ไม่ได้?)';
 if(m.left<0||m.right>innerWidth+1||m.bottom>innerHeight+1)return 'error: เมนูล้นจอ';if(!document.querySelector('#ac-u [data-a]'))return 'error: เมนูไม่มีส่วนบัญชี';
 if(!document.querySelector('#ac-m #pwa-save')||!document.querySelector('#ac-m #pwa-all')||!document.querySelector('#ac-m #pwa-ver'))return 'error: ไม่มีเก็บออฟไลน์/ล้างแคช/รุ่น ในเมนู';
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));await sl(100);return document.getElementById('ac-m').hidden?'':'error: Esc แล้วเมนูไม่ปิด'})()`;
// AK ตาราง Attribute ของชั้น (11 ธ.ค. 69): + Join จาก CSV (คีย์ ชื่อ ↔ name) หลัง CSV · ชั้นทดสอบ ck-ak 3 วัตถุ → ปุ่ม "ตารางข้อมูล" ในแผง ⋯ → เพิ่มฟิลด์ตัวเลข + ค่าเริ่มต้น → แก้ช่อง (ผิด = เตือน) → เลือกทั้งหมด + ใส่ค่า → ย้อนกลับ → เปลี่ยนชื่อ/ชนิดฟิลด์ → เรียง/ค้นหา → CSV → ลบแถว → ซูม (ปิดตาราง + ป๊อปอัป) · ลบชั้นทดสอบทิ้งเสมอ
const AKCK = `(async()=>{const w=t=>new Promise(r=>setTimeout(r,t)),E=[],op=UL.open,cf=window.confirm,dl=window.ulDl,sf=SY.f;let got='';if(!op)ulOpen(true);SY.f=Object.assign({},sf||{},{lgo:['exp','draw']}); /* ไม่ให้ LG กันปุ่ม CSV/วาด (ทดสอบ LG แยกใน LGUI) */
 const l=ulNewL('ck-ak',{type:'FeatureCollection',features:[{type:'Feature',properties:{_id:'k1',name:'ก',ระยะ:3},geometry:{type:'Point',coordinates:[101.5,14.3]}},{type:'Feature',properties:{_id:'k2',name:'ข'},geometry:{type:'LineString',coordinates:[[101.5,14.3],[101.6,14.4]]}},{type:'Feature',properties:{_id:'k3'},geometry:{type:'Polygon',coordinates:[[[101.5,14.3],[101.6,14.3],[101.6,14.4],[101.5,14.3]]]}}]}),k='l'+l.id,P=i=>l.fc.features.find(f=>f.properties._id===i)||{properties:{}},Q=s=>document.querySelector('#ak '+s),key=(el,kk)=>el.dispatchEvent(new KeyboardEvent('keydown',{key:kk,bubbles:true}));
 try{ulRender(k);UL.x=k;ulList();await w(100);const b=document.querySelector('#ul-ll .ulr[data-k="'+k+'"] + .ulx [data-a=akt]');if(!b)return 'error: แผง ⋯ ของชั้นไม่มีปุ่ม "ตารางข้อมูล"';b.click();
  for(let i=0;i<60&&!document.querySelector('#ak-t tbody tr');i++)await w(150);const n=document.querySelectorAll('#ak-t tbody tr').length;if(n!==3)return 'error: ตารางข้อมูลไม่แสดง 3 แถว ('+n+') — โหลด lz-ul ไม่ได้?';
  if(!/พื้นที่/.test(Q('#ak-t').textContent)||!/ไร่/.test(Q('#ak-t').textContent))E.push('ไม่มีคอลัมน์ชนิด/ขนาด (ไร่)');
  Q('[data-k=af]').click();await w(50);Q('#ak-n').value='จนท';Q('#ak-ty').value='n';Q('#ak-v').value='4';Q('[data-k=afok]').click();await w(150);
  if(!l.fc.features.every(f=>f.properties['จนท']===4)||!document.querySelector('#ak-t th[data-c="จนท"]'))E.push('เพิ่มฟิลด์ตัวเลข + ค่าเริ่มต้นไม่ได้');
  let td=document.querySelector('#ak-t tr[data-f=k2] td[data-n="จนท"]');td.click();await w(50);let inp=td.querySelector('input');
  if(!inp)E.push('คลิกช่องแล้วไม่มีช่องพิมพ์');else{inp.value='abc';key(inp,'Enter');await w(50);if(!inp.classList.contains('bad')||P('k2').properties['จนท']!==4)E.push('ใส่ค่าไม่ใช่ตัวเลขแล้วไม่เตือน/บันทึกไป');inp.value='1,200';key(inp,'Enter');await w(150);if(P('k2').properties['จนท']!==1200)E.push('แก้ค่าในช่องแล้วไม่บันทึก: '+P('k2').properties['จนท'])}
  td=document.querySelector('#ak-t tr[data-f=k1] td[data-n="name"]');td.click();await w(50);inp=td.querySelector('input');if(inp){inp.value='เปลี่ยน';key(inp,'Escape');await w(80);if(P('k1').properties.name!=='ก'||$('#md').hidden)E.push('Esc ในช่องไม่ยกเลิก หรือปิดตารางไปด้วย')}
  Q('[data-k=all]').click();await w(120);if(AK.sel.size!==3)E.push('ติ๊กหัวตารางแล้วไม่เลือกทุกแถว ('+AK.sel.size+')');
  Q('[data-k=bs]').click();await w(50);Q('#ak-bf').value='name';Q('#ak-bf').dispatchEvent(new Event('change',{bubbles:true}));Q('#ak-v').value='จุดตรวจ';Q('[data-k=bsok]').click();await w(150);
  if(!l.fc.features.every(f=>f.properties.name==='จุดตรวจ'))E.push('ใส่ค่าให้หลายแถวไม่ได้');
  Q('[data-k=un]').click();await w(150);if(P('k1').properties.name!=='ก'||'name' in P('k3').properties)E.push('ย้อนกลับไม่คืนค่าเดิม');
  const cm=document.querySelector('#ak-t th[data-c="จนท"] [data-k=cm]');if(!cm)E.push('หัวคอลัมน์ไม่มีปุ่มแก้ไขฟิลด์');else{cm.click();await w(50);Q('#ak-n').value='เจ้าหน้าที่';Q('#ak-n').dispatchEvent(new Event('input'));if(!/10 ไบต์/.test(Q('#ak-h').textContent))E.push('ชื่อฟิลด์ยาวเกิน 10 ไบต์ไม่เตือนเรื่อง Shapefile');Q('#ak-ty').value='t';Q('[data-k=cmok]').click();await w(150);
   if(P('k2').properties['เจ้าหน้าที่']!=='1200'||'จนท' in P('k2').properties)E.push('เปลี่ยนชื่อ+ชนิดฟิลด์ไม่ได้: '+JSON.stringify(P('k2').properties))}
  /* รายการค่าให้เลือก (dropdown) 11 ธ.ค. 69 */
  {const b=document.querySelector('#ak-t th[data-c="เจ้าหน้าที่"] [data-k=cm]');if(!b)E.push('รายการค่า: ไม่มีปุ่มแก้ฟิลด์');else{b.click();await w(50);if(!Q('#ak-L'))E.push('รายการค่า: ฟอร์มฟิลด์ไม่มีช่องรายการ');else{Q('#ak-L').value='1200\\n5';Q('#ak-Lx').checked=true;Q('[data-k=cmok]').click();await w(150);
   const td=document.querySelector('#ak-t tr[data-f=k1] td[data-n="เจ้าหน้าที่"]');td.click();await w(50);const se=td.querySelector('select');
   if(!se||[...se.options].map(o=>o.value).join('|')!=='|1200|5|4')E.push('รายการค่า: ช่องในตารางไม่เป็นรายการให้เลือก (ค่าเดิมนอกรายการต้องอยู่ท้าย)');else{se.value='5';se.dispatchEvent(new Event('change',{bubbles:true}));await w(150);if(P('k1').properties['เจ้าหน้าที่']!=='5')E.push('รายการค่า: เลือกแล้วไม่บันทึก')}
   if(!/รายการ/.test(document.querySelector('#ak-t th[data-c="เจ้าหน้าที่"]').textContent))E.push('รายการค่า: หัวคอลัมน์ไม่บอกว่ามีรายการ');
   if(!/ไม่อยู่ในรายการ/.test(akSet(l.fc,new Set(['k3']),'เจ้าหน้าที่','99')))E.push('รายการค่า: ใส่ค่านอกรายการได้');
   Q('[data-k=un]').click();await w(100);Q('[data-k=un]').click();await w(150);if(akCols(l.fc).some(c=>c[2]))E.push('รายการค่า: ย้อนกลับไม่ลบรายการ')}}}
  document.querySelector('#ak-t th[data-c="ระยะ"]').click();await w(80);if(document.querySelector('#ak-t tbody tr').dataset.f!=='k1'||!/▲/.test(document.querySelector('#ak-t th[data-c="ระยะ"]').textContent))E.push('กดหัวคอลัมน์แล้วไม่เรียง');
  Q('#ak-q').value='ข';Q('#ak-q').dispatchEvent(new Event('input'));await w(80);if(document.querySelectorAll('#ak-t tbody tr').length!==1)E.push('ค้นหาในตารางไม่กรองแถว');Q('#ak-q').value='';Q('#ak-q').dispatchEvent(new Event('input'));await w(50);
  window.ulDl=(bl,nm)=>{got=nm};Q('[data-k=all]').click();await w(100);if(AK.sel.size)E.push('ติ๊กหัวตารางซ้ำแล้วไม่ยกเลิกการเลือก');Q('[data-k=ex]').click();await w(80);{const x=document.querySelector('#ak-f input[name=ak-xf][value=csv]');if(!x)E.push('ส่งออก: ไม่มีฟอร์มส่งออก');else{x.checked=true;x.dispatchEvent(new Event('change',{bubbles:true}));Q('[data-k=exgo]').click();await w(150)}}if(!/ck-ak\\.csv/.test(got))E.push('ส่งออก CSV ไม่ได้ ('+got+')');
  Q('[data-k=jn]').click();await w(80);{const dt=new DataTransfer();dt.items.add(new File(['\\ufeffชื่อ,คะแนน\\r\\nข,7\\r\\nไม่มี,1\\r\\n'],'j.csv'));const fi=Q('#ak-jf');fi.files=dt.files;fi.dispatchEvent(new Event('change',{bubbles:true}))}
  for(let i=0;i<40&&!Q('#ak-jp');i++)await w(100);if(!Q('#ak-jp')||!/ตรงกัน 1 /.test(Q('#ak-jp').textContent))E.push('Join: อ่าน CSV/จับคู่คีย์ไม่ได้ '+((Q('#ak-e')||{}).textContent||'')+((Q('#ak-jp')||{}).textContent||''));else{Q('[data-k=jgo]').click();await w(150);if(P('k2').properties['คะแนน']!=='7'||P('k1').properties['คะแนน']!=null)E.push('Join ไม่ใส่ค่าตามคีย์: '+JSON.stringify(P('k2').properties))}
  if(Q('[data-k=jun]')){Q('[data-k=jun]').click();await w(100);if(AK.sel.has('k2')||!AK.sel.has('k1'))E.push('Join: ปุ่มเลือกวัตถุที่ไม่ตรงเลือกผิด');Q('[data-k=all]').click();await w(80);if(AK.sel.size)Q('[data-k=all]').click();await w(80)}
  /* คำนวณฟิลด์ + เลือกในตาราง ↔ แผนที่ (11 ธ.ค. 69) */
  {const cg=async(v,f)=>{Q('[data-k=fc]').click();await w(80);Q('#ak-ck').value=v;Q('#ak-ck').dispatchEvent(new Event('change',{bubbles:true}));await w(30);const nm=Q('#ak-cn').value;Q('[data-k=cgo]').click();for(let i=0;i<50&&Q('#ak-ck');i++)await w(100);return nm};
   const nm=await cg('lk');const v=P('k2').properties[nm];if(nm!=='ความยาว_กม'||!(v>14&&v<16)||nm in P('k1').properties)E.push('คำนวณฟิลด์: ความยาวเส้น (กม.) ไม่ถูก '+nm+'='+v);
   const pa=await cg('pa');if(!/อุทยาน|เขตรักษา|ป่า/.test(P('k1').properties[pa]||''))E.push('คำนวณฟิลด์: พื้นที่อนุรักษ์ไม่ได้ค่า '+JSON.stringify(P('k1').properties[pa])+' '+((Q('#ak-e')||{}).textContent||''));
   const hn=await cg('hn');if(typeof P('k3').properties[hn]!=='number')E.push('คำนวณฟิลด์: จำนวนจุดความร้อนไม่ได้ตัวเลข '+((Q('#ak-e')||{}).textContent||''));
   Q('[data-k=un]').click();await w(120);if(hn in P('k3').properties)E.push('คำนวณฟิลด์: ย้อนกลับไม่ลบฟิลด์ที่คำนวณ');
   AK.sel=new Set(['k1']);akBar();Q('[data-k=mp]').click();const M=s=>document.querySelector('#akm '+s),hl=()=>{try{return map.getSource('ak-hl').serialize().data.features.length}catch(e){return -1}};for(let i=0;i<40&&hl()!==1;i++)await w(150);
   if(!document.getElementById('akm')||!$('#md').hidden||!/เลือก 1 วัตถุ/.test(document.getElementById('akm').textContent)||hl()!==1)E.push('เลือกบนแผนที่: ไม่ปิดตาราง/ไม่มีแถบ/ไม่ไฮไลต์ ('+hl()+')');
   else{const b=GIO.bbox(l.fc.features);map.fitBounds([[b[0],b[1]],[b[2],b[3]]],{padding:80,animate:false});await w(300);M('[data-m=v]').click();await w(100);if(AK.sel.size!==3||hl()!==3)E.push('เลือกบนแผนที่: "เลือกทั้งหมดในจอ" ไม่เลือกครบ ('+AK.sel.size+')');
    let ok=0;for(let i=0;i<15&&!ok;i++){await w(200);if(UL.pk)UL.pk({point:map.project([101.58,14.33])});ok=!AK.sel.has('k3')&&AK.sel.size===2}
    if(!ok)E.push('เลือกบนแผนที่: แตะวัตถุแล้วไม่เลิกเลือก ('+[...AK.sel]+')');
    M('[data-m=t]').click();await w(250);if($('#md').hidden||document.getElementById('akm')||UL.pk||document.querySelectorAll('#ak-t tr.aks').length!==AK.sel.size)E.push('เลือกบนแผนที่: "กลับไปตาราง" ไม่คืนตารางพร้อมแถวที่เลือก')}
   AK.sel.clear();closeModal();await w(80);const g=P('k1').geometry.coordinates;ulPop(k,'k1',{lng:g[0],lat:g[1]});await w(80);const ua=ULP&&ULP.getElement().querySelector('[data-u=a]');
   if(!ua)E.push('ป๊อปอัปวัตถุไม่มีลิงก์ "ดูในตาราง"');else{ua.click();await w(300);if($('#md').hidden||!AK.sel.has('k1')||!document.querySelector('#ak-t tr[data-f=k1].aks'))E.push('"ดูในตาราง" ไม่เปิดตาราง/ไม่เลือกแถวของวัตถุ')}
   if(!UL.open)ulOpen(true);if($('#md').hidden)akOpen(k);await w(150);AK.sel.clear();akBar();akBody()}
  /* ส่งออกที่เลือก (GeoJSON) · ลงสีตามค่า · คำอธิบายสีในแผงชั้นข้อมูลและหน้าพิมพ์ (11 ธ.ค. 69) */
  {AK.sel=new Set([l.fc.features[0].properties._id]);akBar();Q('[data-k=ex]').click();await w(80);const x=document.querySelector('#ak-f input[name=ak-xf][value=geojson]');let bl=null;window.ulDl=(b,nm)=>{got=nm;bl=b};
   if(!x)E.push('ส่งออก: ไม่มีตัวเลือก GeoJSON');else{x.checked=true;x.dispatchEvent(new Event('change',{bubbles:true}));Q('[data-k=exgo]').click();await w(250);if(!/_ที่เลือก\\.geojson$/.test(got)||!bl)E.push('ส่งออกที่เลือก GeoJSON ไม่ได้ ('+got+')');else{const n=JSON.parse(await bl.text()).features.length;if(n!==1)E.push('ส่งออกที่เลือกได้ '+n+' วัตถุ (ควร 1)')}}
   window.ulDl=(b,nm)=>{got=nm};AK.sel.clear();akBar();akBody()}
  {Q('[data-k=sy]').click();await w(80);const sf=Q('#ak-yf');if(!sf)E.push('ลงสี: ไม่มีฟอร์ม');else{sf.value='ระยะ';sf.dispatchEvent(new Event('change',{bubbles:true}));await w(300);
   const pp=['-o','-f','-p','-c'].map(x=>{try{const id='ul-'+AK.k+x;return map.getLayer(id)?JSON.stringify(map.getPaintProperty(id,x==='-o'?'line-color':x==='-f'?'fill-color':x==='-p'?'icon-color':'circle-color')):''}catch(e){return''}}).join(' ');
   if(!/ระยะ/.test(pp))E.push('ลงสี: แผนที่ไม่เปลี่ยนสีตามค่า '+pp.slice(0,120));if(!(l.fc._sy&&l.fc._sx))E.push('ลงสี: ไม่ได้เก็บค่าตั้งกับชั้น');
   if(!document.querySelectorAll('#md-b .ulyl i, .ulyl i').length)E.push('ลงสี: แผงชั้นข้อมูลไม่มีคำอธิบายสี');
   try{await lzJs('pm');const PL=await pmLegAuto();if(!PL.some(i=>String(i.id).indexOf('ul-'+AK.k+'-y')===0))E.push('ลงสี: หน้าพิมพ์ไม่มีคำอธิบายสี ('+PL.map(i=>i.id).join(',')+')')}catch(e){E.push('ลงสี: เรียกคำอธิบายหน้าพิมพ์ไม่ได้ '+e.message)}
   Q('[data-k=yoff]').click();await w(300);if(l.fc._sy||document.querySelector('#ul-ll .ulr[data-k="'+AK.k+'"] .ulyl'))E.push('ลงสี: เลิกลงสีตามค่าไม่ได้')}}
  /* สรุปสถิติ/จัดกลุ่ม (11 ธ.ค. 69) */
  {Q('[data-k=sm]').click();await w(120);const sg=Q('#ak-sg');if(!sg)E.push('สรุปสถิติ: ไม่มีฟอร์ม');else{sg.value='#ty';sg.dispatchEvent(new Event('change',{bubbles:true}));await w(80);
   const rows=[...document.querySelectorAll('#ak-sr tbody tr')].map(r=>r.textContent);if(rows.length!==4||!/รวมทั้งหมด\s*3/.test(rows[3]||''))E.push('สรุปสถิติ: จัดกลุ่มตามชนิดไม่ได้ 3 กลุ่ม + รวม '+JSON.stringify(rows));
   if(document.querySelectorAll('#ak-f [data-sv]').length<2)E.push('สรุปสถิติ: ไม่มีความยาว/พื้นที่ให้สรุป');
   const a=Q('#ak-sr [data-k=sgsel]');if(!a)E.push('สรุปสถิติ: ไม่มีปุ่มเลือกของกลุ่ม');else{a.click();await w(100);if(AK.sel.size!==1)E.push('สรุปสถิติ: ปุ่มเลือกของกลุ่มเลือกผิด ('+AK.sel.size+')')}
   window.ulDl=(bl,nm)=>{got=nm};Q('[data-k=scsv]').click();await w(80);if(!/_สรุป\\.csv$/.test(got))E.push('สรุปสถิติ: ส่งออก CSV ไม่ได้ ('+got+')');Q('[data-k=fx]').click()}
   AK.sel.clear();akBar();akBody()}
  /* เลือกตามเงื่อนไข · กรองแผนที่ · สูตร · ป้ายจากฟิลด์ (11 ธ.ค. 69 "ทำเรียง 1-6") */
  {Q('[data-k=ws]').click();await w(120);const sf=Q('[data-wf="0"]');if(!sf)E.push('เลือกตามเงื่อนไข: ไม่มีฟอร์ม');else{sf.value='#ty';sf.dispatchEvent(new Event('change',{bubbles:true}));await w(80);const v=Q('[data-wv="0"]');v.value='หมุด';v.dispatchEvent(new Event('change',{bubbles:true}));await w(250);
   if(!/ตรงเงื่อนไข 1 จาก 3/.test(Q('#ak-wn').textContent))E.push('เลือกตามเงื่อนไข: นับไม่ถูก "'+Q('#ak-wn').textContent+'"');Q('[data-k=wgo]').click();await w(200);if(AK.sel.size!==1||!AK.sel.has('k1'))E.push('เลือกตามเงื่อนไข: เลือกผิด '+[...AK.sel]);
   Q('[data-k=wfl]').click();await w(300);const fl=l.fc._fl;if(!fl||fl.n!==1||fl.h.length!==2)E.push('กรองแผนที่: ไม่ได้เก็บ '+JSON.stringify(fl));
   const f=map.getLayer('ul-'+AK.k+'-c')?JSON.stringify(map.getFilter('ul-'+AK.k+'-c')):'';if(map.getLayer('ul-'+AK.k+'-c')&&!/k2/.test(f))E.push('กรองแผนที่: ชั้นย่อยไม่มีตัวกรอง '+f.slice(0,100));
   if(!/กรองแสดง 1/.test(document.body.textContent))E.push('กรองแผนที่: แผงชั้นข้อมูลไม่บอก "กรองแสดง"');Q('[data-k=wfx]').click();await w(300);if(l.fc._fl)E.push('กรองแผนที่: เลิกกรองไม่ได้')}
   {const n=Q('#ak-wqn');if(!n)E.push('บันทึกเงื่อนไข: ไม่มีช่องชื่อ');else{n.value='ck-หมุด';Q('[data-k=wqsv]').click();await w(150);if(!l.fc._wq||l.fc._wq.length!==1)E.push('บันทึกเงื่อนไข: ไม่ได้เก็บกับชั้น');Q('[data-k=wadd]').click();await w(80);const q=Q('#ak-wq');q.value='0';q.dispatchEvent(new Event('change',{bubbles:true}));await w(250);
    if(document.querySelectorAll('#ak .akwr').length!==1||!/ตรงเงื่อนไข 1 จาก 3/.test(Q('#ak-wn').textContent))E.push('บันทึกเงื่อนไข: เรียกใช้ชุดที่บันทึกไม่ได้');window.confirm=()=>true;Q('#ak-wq').value='0';Q('[data-k=wqdel]').click();await w(150);if(l.fc._wq)E.push('บันทึกเงื่อนไข: ลบไม่ได้')}}
   {const l2=ulNewL('ck-ak-แปลง',{type:'FeatureCollection',features:[{type:'Feature',properties:{_id:'g1',name:'แปลงทดสอบ'},geometry:{type:'Polygon',coordinates:[[[101.49,14.29],[101.51,14.29],[101.51,14.31],[101.49,14.31],[101.49,14.29]]]}}]},{color:'#1e88e5'}),k2='l'+l2.id,ev=x=>x.dispatchEvent(new Event('change',{bubbles:true}));
    try{akWRows();const s0=Q('[data-wf="0"]');if(!s0.querySelector('option[value="#a:'+k2+'"]'))E.push('เทียบชั้นอื่น: ไม่มีตัวเลือกของอีกชั้น');else{s0.value='#a:'+k2;ev(s0);await w(60);const o=Q('[data-wo="0"]');o.value='nm';ev(o);await w(300);
     if(!/ตรงเงื่อนไข 1 จาก 3/.test(Q('#ak-wn').textContent))E.push('เทียบชั้นอื่น: อยู่ในแปลงนับผิด "'+Q('#ak-wn').textContent+'"');
     const s1=Q('[data-wf="0"]');s1.value='#d:'+k2;ev(s1);await w(60);const o1=Q('[data-wo="0"]');o1.value='le';ev(o1);const v=Q('[data-wv="0"]');v.value='10';ev(v);await w(300);if(!/ตรงเงื่อนไข 3 จาก 3/.test(Q('#ak-wn').textContent))E.push('เทียบชั้นอื่น: ระยะนับผิด "'+Q('#ak-wn').textContent+'"')}}
    finally{UL.L=UL.L.filter(x=>x!==l2);clearTimeout(ulT[l2.id]);try{ULDB.del(l2.id).catch(()=>{})}catch(_){}try{ulDrop(k2)}catch(_){}AK.w=null;akWForm()}}
   AK.sel.clear();akBar();akBody()}
  {Q('[data-k=sm]').click();await w(120);const sg=Q('#ak-sg');sg.value='#ty';sg.dispatchEvent(new Event('change',{bubbles:true}));await w(120);const g=Q('#ak-scg svg');if(!g||g.querySelectorAll('rect').length!==4)E.push('กราฟ: ไม่มีกราฟแท่ง 3 กลุ่ม');
   const t=Q('#ak-sct');t.value='p';t.dispatchEvent(new Event('change',{bubbles:true}));await w(80);if((Q('#ak-scg svg')||document).querySelectorAll('path').length!==3)E.push('กราฟ: ไม่มีกราฟวงกลม 3 ส่วน');
   let png=null;window.ulDl=(b,nm)=>{got=nm;png=b};Q('[data-k=spng]').click();for(let i=0;i<20&&!png;i++)await w(150);if(!png||png.type!=='image/png'||!/_กราฟ\\.png$/.test(got))E.push('กราฟ: ดาวน์โหลด PNG ไม่ได้ ('+got+')');Q('[data-k=fx]').click()}
  {Q('[data-k=nr]').click();await w(120);const h=(Q('#ak-f b')||{}).textContent||'';if(!/รายการที่ 1 \\/ 3/.test(h))E.push('กรอกทีละรายการ: ไม่เปิด "'+h+'"');else{const j=[...document.querySelectorAll('#ak-nf [data-nj]')];const i=j.find(x=>x.closest('label').textContent.indexOf('เจ้าหน้าที่')===0);if(!i)E.push('กรอกทีละรายการ: ไม่มีช่อง เจ้าหน้าที่');else{const id=AK.nr.id;i.value='ck9';Q('[data-k=nn]').click();await w(200);
    const p=l.fc.features.find(x=>x.properties._id===id).properties;if(p['เจ้าหน้าที่']!=='ck9'||!/รายการที่ 2 \\/ 3/.test(Q('#ak-f b').textContent))E.push('กรอกทีละรายการ: บันทึกแล้วไปถัดไปไม่ได้ '+JSON.stringify(p));Q('[data-k=un]').click();await w(150)}}window.confirm=()=>true;Q('[data-k=fx]').click();await w(50)}
  /* คำนวณฟิลด์จากชั้นอื่น + ประวัติการแก้ไข (11 ธ.ค. 69) */
  {const l2=ulNewL('ck-ak-จุดน้ำ',{type:'FeatureCollection',features:[{type:'Feature',properties:{_id:'w1',name:'จุดน้ำทดสอบ'},geometry:{type:'Point',coordinates:[101.51,14.3]}}]},{}),k2='l'+l2.id,ev=x=>x.dispatchEvent(new Event('change',{bubbles:true}));
   try{Q('[data-k=fc]').click();await w(100);const ck=Q('#ak-ck');if(!ck.querySelector('option[value="on:'+k2+'"]'))E.push('คำนวณจากชั้นอื่น: ไม่มีตัวเลือก');else{ck.value='on:'+k2;ev(ck);await w(60);Q('#ak-cn').value='ck_ใกล้สุด';Q('[data-k=cgo]').click();await w(600);
    const p=l.fc.features.find(x=>x.properties._id==='k1').properties;if(p['ck_ใกล้สุด']!=='จุดน้ำทดสอบ')E.push('คำนวณจากชั้นอื่น: ชื่อใกล้สุดผิด '+JSON.stringify(p['ck_ใกล้สุด']));
    await w(900);Q('[data-k=hx]').click();await w(150);const tx=(Q('#ak-hl')||{}).textContent||'';if(!/ck_ใกล้สุด: \\(ว่าง\\) → จุดน้ำทดสอบ/.test(tx))E.push('ประวัติ: ไม่มีรายการแก้ค่า "'+tx.slice(0,120)+'"');
    const tr=[...document.querySelectorAll('#ak-hl tbody tr')].find(t=>t.querySelector('[data-k=hgo][data-id=k1]')),re=tr&&tr.querySelector('[data-k=hre]');if(!re)E.push('ประวัติ: ไม่มีปุ่มกู้ค่าเดิม');else{re.click();await w(300);if(l.fc.features.find(x=>x.properties._id==='k1').properties['ck_ใกล้สุด']!=null)E.push('ประวัติ: กู้ค่าเดิมไม่ได้')}
    window.ulDl=(b,nm)=>{got=nm};Q('[data-k=hcsv]').click();await w(80);if(!/_ประวัติ\\.csv$/.test(got))E.push('ประวัติ: ส่งออก CSV ไม่ได้ ('+got+')');Q('[data-k=fx]').click();Q('[data-k=un]').click();await w(100);Q('[data-k=un]').click();await w(150)}}
   finally{UL.L=UL.L.filter(x=>x!==l2);clearTimeout(ulT[l2.id]);try{ULDB.del(l2.id).catch(()=>{})}catch(_){}try{ulDrop(k2)}catch(_){}}}
  {Q('[data-k=fc]').click();await w(100);const ck=Q('#ak-ck');ck.value='fx';ck.dispatchEvent(new Event('change',{bubbles:true}));await w(60);if(Q('#ak-cql').hidden)E.push('สูตร: ไม่มีช่องสูตร');
   Q('#ak-cn').value='สูตรทดสอบ';Q('#ak-cq').value='[ชื่อ] & "-" & ([ระยะ] + 1)';Q('[data-k=cgo]').click();await w(300);const p=l.fc.features.find(x=>x.properties._id==='k1').properties;
   if(typeof p['สูตรทดสอบ']!=='string'||!/^ก-\\d/.test(p['สูตรทดสอบ']))E.push('สูตร: ผลไม่ถูก '+JSON.stringify(p['สูตรทดสอบ']));Q('[data-k=un]').click();await w(150);if(akCols(l.fc).some(c=>c[0]==='สูตรทดสอบ'))E.push('สูตร: ย้อนกลับไม่ได้')}
  {const x=document.querySelector('#ul-ll .ulr[data-k="'+AK.k+'"] + .ulx select[data-a=lf]');if(!x)E.push('ป้ายจากฟิลด์: แผง ⋯ ไม่มีตัวเลือก');else{x.value='ระยะ';x.dispatchEvent(new Event('change',{bubbles:true}));await w(200);
   const L=(UL.lb[AK.k]||[]).map(m=>m.getElement().textContent);if(l.fc._lf!=='ระยะ'||!L.length||!L.every(t=>/^[\\d,.]+$/.test(t)))E.push('ป้ายจากฟิลด์: ไม่แสดงค่าฟิลด์ '+JSON.stringify(L));const c=document.querySelector('#ul-ll .ulr[data-k="'+AK.k+'"] + .ulx [data-a=lab]');if(c&&c.checked)c.click();await w(50)}}
  window.confirm=()=>true;document.querySelector('#ak-t tr[data-f=k3] [data-k=sel]').click();await w(80);Q('[data-k=bd]').click();await w(150);if(l.fc.features.length!==2)E.push('ลบแถวที่เลือกไม่ได้');
  document.querySelector('#ak-t tr[data-f=k1] [data-k=z]').click();await w(800);if(!$('#md').hidden||!ULP)E.push('ปุ่มซูมไม่ปิดตาราง/ไม่เปิดป๊อปอัปวัตถุ');if(ULP)ULP.remove();
  UL.tg=l.id;udSet('pt');UD.pts=[[101.55,14.35]];udFinish();await w(100);const n0=l.fc.features.length;UD.kv=[['ระยะ','ไกล']];udKV();udSaveF();await w(400);
  if(l.fc.features.length!==n0||!/ต้องเป็นตัวเลข/.test(($('#toast')||document.body).textContent))E.push('ฟอร์มหลังวาด: ค่าไม่ใช่ตัวเลขในฟิลด์ตัวเลขแล้วยังบันทึก/ไม่แจ้ง');
  UD.kv=[['ระยะ','1,500'],['เจ้าหน้าที่','7']];udKV();if(!/ตัวเลข/.test((document.querySelector('#ud-kv input[data-kv="0"][data-j="1"]')||{}).placeholder||''))E.push('ฟอร์มหลังวาด: ช่องค่าไม่บอกชนิดฟิลด์');udSaveF();await w(400);const nf=l.fc.features[l.fc.features.length-1].properties;
  if(l.fc.features.length!==n0+1||nf['ระยะ']!==1500||nf['เจ้าหน้าที่']!=='7')E.push('ฟอร์มหลังวาด: ไม่แปลงค่าตามชนิดฟิลด์ '+JSON.stringify(nf));udSet(null);
  return E.length?'error: '+E.join(' · '):''}
 catch(e){return 'error: '+e.message}
 finally{window.confirm=cf;window.ulDl=dl;SY.f=sf;if(typeof AK!=='undefined'&&AK.mp)akMapOff();if(ULP)ULP.remove();closeModal();UL.L=UL.L.filter(x=>x!==l);clearTimeout(ulT[l.id]);ULDB.del(l.id).catch(()=>{});if(UL.tg===l.id){UL.tg=UL.L[0]?UL.L[0].id:null;ulLS('fm-ultg',UL.tg)}ulDrop(k);UL.x=null;if(typeof AK!=='undefined')AK.k=null;ulList();if(!op)ulOpen(false)}})()`;
// พิมพ์แผนที่ ปรับปรุง 11 ธ.ค. 69: ย้อนกลับ/ทำซ้ำ (#pm-un/#pm-re) · แม่แบบ (#pm-tl) · กริดภูมิศาสตร์ · ตาราง/ระวาง/QR วาดได้ · รายการชุดแผนที่ (#pm-al) · สีพิมพ์ขาวดำ · เส้นจัดแนว (ไม่บันทึก/ส่งออกจริง)
/* 14 ธ.ค. 69: ป้ายชื่อชั้นวาด (.ullb) ตามไปหน้าพิมพ์ + ติ๊กระวางในตัวแก้ไขกล่องข้อความท้ายแผนที่ + สัญลักษณ์แยกสี (pmCatLeg) */
const PMLB = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));if(!document.getElementById('pm-x'))return 'ข้าม';if(typeof pmCatLeg!=='function')return 'error: ไม่มี pmCatLeg';
 const el=document.createElement('div');el.className='ullb';el.textContent='ทดสอบป้าย';UL.lb.__ck=[new maplibregl.Marker({element:el}).setLngLat(PMAP.getCenter()).addTo(map)];
 try{pmMarks();await sl(100);if(!document.querySelector('#pm-m .ullb'))return 'error: ป้ายชื่อชั้นวาดไม่ตามไปหน้าพิมพ์'}finally{UL.lb.__ck[0].remove();delete UL.lb.__ck;pmMarks()}
 PMSEL='info';pmEd();const c=document.querySelector('#pm-ed [data-pc="shn"]');PMSEL=null;pmEd();if(!c)return 'error: ไม่มีติ๊กระวางในตัวแก้ไขกล่องข้อความท้ายแผนที่';return 'ok'})()`;
/* 14 ธ.ค. 69: รายงาน → หน้าต่างเลือก → ดาวน์โหลด PDF (rpPdf ใน lz-pm) · ดักไฟล์ด้วย ulDl */
const RPDF = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));if(typeof rpGo!=='function')return 'error: ไม่มี rpGo';rpGo(buildReport,'รายงานทดสอบ');await sl(100);const d=document.getElementById('rpo');if(!d||d.hidden)return 'error: ไม่ขึ้นหน้าต่างเลือกพิมพ์/PDF';
 const o=window.ulDl;let got=null;window.ulDl=(b,n)=>{got={b,n}};try{d.querySelector('[data-r=pdf]').click();for(let i=0;i<120&&!got;i++)await sl(500)}finally{window.ulDl=o}
 if(!got)return 'error: ไม่ได้ไฟล์ PDF ใน 60 วิ · toast='+((document.getElementById('toast')||{}).textContent||'')+' log='+JSON.stringify((window.__LOG||[]).slice(-3));const t=await got.b.text();if(!t.startsWith('%PDF-')||!/%%EOF\\s*$/.test(t))return 'error: ไฟล์ไม่ใช่ PDF';const n=+(t.match(/\\/Count (\\d+)/)||[])[1];if(!(n>=1))return 'error: PDF ไม่มีหน้า';return 'ok '+n+' หน้า '+Math.round(got.b.size/1024)+' KB'})()`;
/* 14 ธ.ค. 69: โหมดมืด สวิตช์ #dmo-sw → html.dmo + กฎ #dmo-css · คืนค่าเดิม */
const DMO = `(async()=>{const sw=document.getElementById('dmo-sw');if(!sw)return 'error: ไม่มีสวิตช์โหมดมืด';const ib=document.getElementById('dmo-b'),vs=e=>!!(e&&e.getClientRects().length),pc=innerWidth>=768;if(vs(ib)!==pc||document.getElementById('dmo-r').hidden!==pc)return 'error: ไอคอน/แถวโหมดมืดแสดงไม่ตรงขนาดจอ';if(pc){const a=ib.getBoundingClientRect();for(const q of ['#ac-b','#orb']){const e=document.querySelector(q);if(!vs(e))continue;const b=e.getBoundingClientRect();if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)return 'error: ไอคอนโหมดมืดทับ '+q}}const h=document.documentElement,o=h.classList.contains('dmo');const b0=S.base;(pc?ib:sw).click();await new Promise(r=>setTimeout(r,200));const b1=S.base;
 const on=h.classList.contains('dmo'),n=(document.getElementById('dmo-css')||{textContent:''}).textContent.length,bg=getComputedStyle(document.getElementById('right')).backgroundColor;(pc?ib:sw).click();await new Promise(r=>setTimeout(r,100));for(let i=0;i<150&&!map.getSource('cons');i++)await new Promise(r=>setTimeout(r,100));if(!o&&(b1!=='dark'||S.base!==b0))return 'error: แผนที่ฐานไม่ตามโหมดมืด '+[b0,b1,S.base];
 if(on===o)return 'error: สวิตช์ไม่เปลี่ยนโหมด';if(!o&&(n<1000))return 'error: ไม่ได้สร้างกฎสีโหมดมืด';if(h.classList.contains('dmo')!==o)return 'error: ปิดแล้วไม่คืนโหมดเดิม';if(!o&&/255, 255, 255/.test(bg))return 'error: แผงชั้นข้อมูลยังพื้นขาวในโหมดมืด';return 'ok'})()`;
/* แผนที่ฐานโทนมืด: เงาภูเขา hs ใต้เส้นชั้นความสูง dct ใต้ชื่อสถานที่ แล้วกลับแผนที่เดิม (16 ธ.ค. 69) */
const DCTK = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),b0=S.base,w=async f=>{for(let i=0;i<150&&!f();i++)await sl(100);return f()};document.querySelector('#seg [data-b="dark"]').click();const ok=await w(()=>map.getLayer('dct')&&map.getLayer('hs'));let e='';if(!ok)e='ไม่มีชั้น hs/dct ในแผนที่โทนมืด';else{const L=map.getStyle().layers.map(l=>l.id),c=map.getStyle().layers.findIndex(l=>l.type==='symbol');if(!(L.indexOf('hs')<L.indexOf('dct')&&L.indexOf('dct')<c))e='ลำดับชั้น hs/dct ผิด'}
 document.querySelector('#seg [data-b="'+b0+'"]').click();await w(()=>!map.getLayer('dct')&&map.getSource('cons'));return e?'error: '+e:'ok'})()`;
const PMX = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),$=s=>document.querySelector(s);if(!$('#pm-x'))return 'ข้าม';
 for(const id of ['pm-un','pm-re','pm-tl','pm-ts','pm-ak','pm-ag'])if(!document.getElementById(id))return 'error: ไม่มี #'+id;if(!document.querySelectorAll('#pm-al [data-ai]').length)return 'error: รายการชุดแผนที่ว่าง';
 const ti=$('#pm-ti'),t0=ti.value;ti.value=t0+' ก';ti.dispatchEvent(new Event('input',{bubbles:true}));await sl(500);$('#pm-un').click();await sl(50);if(PP.title!==t0||$('#pm-ti').value!==t0)return 'error: ปุ่มย้อนกลับไม่คืนชื่อแผนที่';$('#pm-re').click();await sl(50);if(PP.title!==t0+' ก')return 'error: ปุ่มทำซ้ำไม่ได้ค่ากลับ';$('#pm-un').click();await sl(50);
 const E=pmL().E,h0={};['tab','sheet','qr'].forEach(k=>{h0[k]=E[k].hid;E[k].hid=0});const g0=PP.geo;PP.geo='g';pmRedraw0();const ok=['tab','sheet','qr'].every(k=>PMB[k])&&PMG&&PMG.geo&&PMG.geo.X.length;['tab','sheet','qr'].forEach(k=>{E[k].hid=h0[k]});PP.geo=g0;
 if(!ok)return 'error: ตารางพิกัด/ระวาง/QR/กริดภูมิศาสตร์ไม่ถูกวาด';if(!pmQr(pmQrUrl()))return 'error: ลิงก์ QR ยาวเกิน';
 $('[data-pk="ink"] [data-v="g"]').click();await sl(100);const gy=$('#pm-pg').classList.contains('pmgy');$('[data-pk="ink"] [data-v="c"]').click();await sl(100);if(!gy)return 'error: สีพิมพ์ขาวดำไม่เปลี่ยนหน้าจัดพิมพ์';
 if(!document.querySelector('[data-out=vpdf]')||!document.querySelector('[data-out=svg]'))return 'error: ไม่มีปุ่ม PDF เวกเตอร์/SVG';const vs=await pmVec(48,'');if(!/<text [^>]*>[^<]*แผนที่/.test(vs)||!/<image /.test(vs))return 'error: pmVec ไม่มีข้อความ/ภาพแผนที่';PMGD=[{x:20},{y:30}];pmRedraw0();const n=document.querySelectorAll('#pm-o2 .pmgd').length;PMGD=[];pmRedraw0();return n===2?'':'error: เส้นจัดแนวไม่แสดง'})()`;
// TP แผนที่ภูมิประเทศ L7018 (lz-tp): ยังไม่เข้าสู่ระบบ = สวิตช์ดีดกลับ/ชั้นซ่อน · เข้าสู่ระบบ (API จำลอง) = ขอบัตรผ่านครั้งเดียว + ขอไทล์ /topo/z/x/y?k= + แถบความทึบเปลี่ยน raster-opacity
const TPUI = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),sw=document.querySelector('.sw[data-k="topo"]');if(!sw)return 'error: ไม่มีสวิตช์แผนที่ภูมิประเทศ';
 const me=UL.me,tk=UL.tok,o=ulApi,f0=window.fetch,c0=map.getCenter(),z0=map.getZoom();let pass=0,tiles=0;
 const png=await new Promise(r=>{const c=document.createElement('canvas');c.width=c.height=256;c.getContext('2d').fillRect(0,0,9,9);c.toBlob(r,'image/png')});
 try{UL.me=null;UL.tok=null;S.topo=false;apply();sw.click();await sl(800);if(S.topo||map.getLayoutProperty('topo','visibility')!=='none')return 'error: ยังไม่เข้าสู่ระบบแต่เปิดชั้นแผนที่ภูมิประเทศได้';
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  UL.me={u:'ck',d:'ตรวจ'};UL.tok='ck.tok';if(typeof TPP!=='undefined')TPP=null;ulApi=async(p,x)=>{if(p==='/topo-pass'){pass++;return{k:'ab.cd.ef',exp:Date.now()+36e5}}return o(p,x)};
  window.fetch=(u,x)=>{if(String(u).includes('/topo/')){tiles++;if(!/[?]k=ab\.cd\.ef$/.test(String(u)))return Promise.resolve(new Response('',{status:401}));return Promise.resolve(new Response(png,{headers:{'content-type':'image/png'}}))}return f0(u,x)};
  map.jumpTo({center:[101.38,14.43],zoom:12.5});sw.click();for(let k=0;k<60&&!tiles;k++)await sl(100);await sl(400);
  if(!S.topo||map.getLayoutProperty('topo','visibility')!=='visible')return 'error: เข้าสู่ระบบแล้วเปิดชั้นแผนที่ภูมิประเทศไม่ได้';
  if(!tiles)return 'error: เปิดชั้นแล้วไม่ขอไทล์ /topo/';if(pass!==1)return 'error: ขอบัตรผ่าน '+pass+' ครั้ง (ต้อง 1)';
  const b=document.getElementById('tpbox'),r=document.getElementById('tp-o');if(!b||b.hidden||!r)return 'error: ไม่มีแถบความทึบ';
  r.value=40;r.dispatchEvent(new Event('input',{bubbles:true}));await sl(100);if(Math.abs(map.getPaintProperty('topo','raster-opacity')-.4)>1e-6)return 'error: แถบความทึบไม่เปลี่ยน raster-opacity';
  if(document.getElementById('attr-tp').hidden)return 'error: ไม่มีเครดิตกรมแผนที่ทหาร';
  sw.click();await sl(300);if(map.getLayoutProperty('topo','visibility')!=='none'||!b.hidden)return 'error: ปิดสวิตช์แล้วชั้นยังแสดง';return ''
 }finally{window.fetch=f0;ulApi=o;UL.me=me;UL.tok=tk;S.topo=false;delete S.tpo;try{apply()}catch(e){}map.jumpTo({center:c0,zoom:z0})}})()`;
// TP เก็บไว้ดูออฟไลน์ในแอป (12 ธ.ค. 69): บนเว็บไม่มีปุ่ม · จำลองแอป (คลาส ap-native) + API จำลอง /topo-pack 2 ชุด → Cache API ครบ → เปิดชั้นใหม่ต้องไม่ขอไทล์ทางเน็ตเลย → ลบออกจากเครื่อง
const TPOFF = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),sw=document.querySelector('.sw[data-k="topo"]');if(!sw)return 'error: ไม่มีสวิตช์แผนที่ภูมิประเทศ';
 const me=UL.me,tk=UL.tok,o=ulApi,f0=window.fetch,cf=window.confirm,c0=map.getCenter(),z0=map.getZoom(),H=document.documentElement;let net=0,pk=0;
 const png=new Uint8Array(await (await new Promise(r=>{const c=document.createElement('canvas');c.width=c.height=256;c.getContext('2d').fillRect(0,0,9,9);c.toBlob(r,'image/png')})).arrayBuffer());
 try{UL.me={u:'ck',d:'ตรวจ'};UL.tok='ck.tok';if(typeof TPP!=='undefined')TPP=null;ulApi=async(p,x)=>p==='/topo-pass'?{k:'ab.cd.ef',exp:Date.now()+36e5,v:'v1'}:o(p,x);
  window.confirm=()=>true;map.jumpTo({center:[101.38,14.43],zoom:12.5});S.topo=false;apply();
  window.fetch=(u,x)=>{u=String(u);if(u.includes('/topo/')){net++;return Promise.resolve(new Response(png,{headers:{'content-type':'image/png'}}))}
   if(u.includes('/topo-pack')){if(window.__tpFail>0){window.__tpFail--;return Promise.reject(new TypeError('Failed to fetch'))}pk++;const ID=[];for(let z=11;z<=15;z++){const n=2**z,X=v=>Math.floor((v+180)/360*n),Y=v=>Math.floor((1-Math.log(Math.tan(v*Math.PI/180)+1/Math.cos(v*Math.PI/180))/Math.PI)/2*n);for(let x=X(101.2);x<=X(101.56);x++)for(let y=Y(14.6);y<=Y(14.26);y++)ID.push(tpIdc(z,x,y))}
    ID.sort((a,b)=>a-b);const a=+new URL(u).searchParams.get('a'),h=Math.floor(ID.length/2),T=a?ID.filter(i=>i>=a):ID.slice(0,h),hd=new TextEncoder().encode(JSON.stringify(a?{v:'v1',next:null}:{v:'v1',next:ID[h],n:ID.length,b:ID.length*png.length}));
    const out=new Uint8Array(4+hd.length+T.length*(12+png.length)),dv=new DataView(out.buffer);dv.setUint32(0,hd.length,true);out.set(hd,4);let q=4+hd.length;for(const id of T){dv.setFloat64(q,id,true);dv.setUint32(q+8,png.length,true);out.set(png,q+12);q+=12+png.length}
    window.__tpN=ID.length;return Promise.resolve(new Response(out))}return f0(u,x)};
  sw.click();await sl(500);const dl=document.getElementById('tp-dl');if(!dl)return 'error: ไม่มีกล่องเก็บไว้ในเครื่อง #tp-dl';if(!dl.hidden)return 'error: บนเว็บ (ไม่ใช่แอป) ไม่ควรมีปุ่มเก็บไว้ในเครื่อง';
  sw.click();await sl(200);H.classList.add('ap-native');await tpDel();sw.click();await sl(300);if(dl.hidden)return 'error: ในแอปไม่มีปุ่มเก็บไว้ในเครื่อง';
  /* เน็ตขาด 1 ครั้งระหว่างทาง = ลองใหม่เอง (รอ 3 วิ) ไม่ล้ม */window.__tpFail=1;const g=dl.querySelector('button[data-t="g"]');if(!g)return 'error: ไม่มีปุ่มดาวน์โหลดเก็บในเครื่อง';g.click();for(let k=0;k<900&&!(TPD&&TPD.done);k++)await sl(100);if(window.__tpFail)return 'error: API จำลองไม่ได้ทำให้เน็ตขาด';
  if(!TPD||!TPD.done)return 'error: ดาวน์โหลดเก็บในเครื่องไม่เสร็จ '+JSON.stringify(TPD)+' log='+JSON.stringify((window.__LOG||[]).filter(x=>/^tp/.test(x.tag)).slice(-4));if(pk!==2)return 'error: ขอชุดไทล์ '+pk+' ครั้ง (ต้อง 2)';if(TPD.c!==window.__tpN||TPD.n!==window.__tpN)return 'error: เก็บได้ '+TPD.c+'/'+TPD.n+' ไทล์ (ต้อง '+window.__tpN+')';
  if((await (await caches.open('ap-tp')).keys()).length!==window.__tpN)return 'error: Cache API ap-tp ไม่ครบ';if(!/เก็บในเครื่องแล้ว/.test(dl.textContent))return 'error: สถานะไม่ขึ้นว่าเก็บในเครื่องแล้ว: '+dl.textContent;
  /* แคชหาย (เครื่องลบเมื่อพื้นที่เต็ม): ลบ 5 แผ่น → tpChk แจ้ง + กลับเป็นค้าง → ดาวน์โหลดต่อ = ครบอีกครั้ง */
  {const cc=await caches.open('ap-tp'),ks=await cc.keys();for(const k of ks.slice(0,5))await cc.delete(k);TPZ=0;await tpChk();
   if(TPD.done||TPD.lost!==5||TPD.c!==window.__tpN-5)return 'error: แคชหาย 5 แผ่นแล้ว tpChk ไม่ตรวจพบ '+JSON.stringify(TPD);if(!/หายไป 5 ไทล์/.test(dl.textContent))return 'error: สถานะไม่บอกว่าแผนที่หาย: '+dl.textContent;
   const g2=dl.querySelector('button[data-t="g"]');if(!g2)return 'error: ไม่มีปุ่มดาวน์โหลดต่อหลังแคชหาย';g2.click();for(let k=0;k<900&&!(TPD&&TPD.done);k++)await sl(100);
   if(!TPD.done||TPD.c!==window.__tpN||TPD.lost)return 'error: ดาวน์โหลดต่อหลังแคชหายไม่ครบ '+JSON.stringify(TPD)+' กำลังโหลด='+!!TPX+' ขอชุด='+pk+' log='+JSON.stringify((window.__LOG||[]).filter(x=>/^tp/.test(x.tag)).slice(-4));if((await cc.keys()).length!==window.__tpN)return 'error: เติมแคชแล้วไม่ครบ'}
  net=0;const src=map.getSource('topo');src.setTiles(['topo://{z}/{x}/{y}?r=1']);map.jumpTo({center:[101.4,14.45],zoom:13.2});for(let k=0;k<60&&!map.isSourceLoaded('topo');k++)await sl(100);await sl(300);
  src.setTiles(['topo://{z}/{x}/{y}']);if(net)return 'error: เก็บครบแล้วยังขอไทล์ทางเน็ต '+net+' แผ่น';
  const d=dl.querySelector('button[data-t="d"]');if(!d)return 'error: ไม่มีปุ่มลบออกจากเครื่อง';d.click();for(let k=0;k<30&&TPD;k++)await sl(100);
  if(TPD||localStorage.getItem('tp-off')||(await caches.keys()).includes('ap-tp'))return 'error: ลบออกจากเครื่องแล้วยังเหลือข้อมูล TPD='+!!TPD+' tp-off='+!!localStorage.getItem('tp-off')+' แคช='+(await caches.keys()).join();return ''
 }finally{window.fetch=f0;window.confirm=cf;ulApi=o;UL.me=me;UL.tok=tk;H.classList.remove('ap-native');try{await tpDel()}catch(e){}S.topo=false;try{apply()}catch(e){}map.jumpTo({center:c0,zoom:z0})}})()`;
// ผู้ดูแลซ่อนชั้น (flags.hl → syHide) ต้องมีผลในโหมดภาคสนามด้วย (12 ธ.ค. 69 ผู้ใช้แจ้ง: ซ่อน L7018 แล้วยังเห็นในโหมดภาคสนาม)
//  ผู้ใช้ทั่วไป: แผ่นชั้นข้อมูลไม่มีปุ่ม topo/cons · แผ่นอากาศไม่มีปุ่ม Windy · ผู้ดูแล: ยังเห็นครบ · คืนค่าแล้วกลับมา
const FZHL = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),f0=SY.f,me=UL.me,tk=UL.tok,on0=FZ.on,cs0=S.cons;
 const has=k=>!!document.querySelector('#fz-b button[data-k="'+k+'"]'),wl=()=>!!document.querySelector('#fz-b [data-wl]');
 try{UL.me={u:'ck',d:'ตรวจ'};UL.tok='ck.tok';if(!document.querySelector('.sw[data-k="topo"]'))return 'error: ไม่มีสวิตช์ topo';
  SY.f=Object.assign({},f0||{},{hl:[]});syHide();/* ไม่ขึ้นกับค่าจริงบนเซิร์ฟเวอร์ */fzSet(true,1);await sl(200);fzShow('ly');await sl(300);if(!has('topo')||!has('cons'))return 'error: ก่อนซ่อน แผ่นชั้นข้อมูลไม่มีปุ่ม topo/cons';
  fzShow('wx');await sl(300);if(!wl())return 'error: ก่อนซ่อน แผ่นอากาศไม่มีปุ่ม Windy';
  SY.f=Object.assign({},f0||{},{hl:['topo','cons','wyl']});syHide();
  fzShow('ly');await sl(300);if(has('topo'))return 'error: ผู้ดูแลซ่อน L7018 แล้วยังมีปุ่มในโหมดภาคสนาม';if(has('cons'))return 'error: ผู้ดูแลซ่อนพื้นที่อนุรักษ์แล้วยังมีปุ่มในโหมดภาคสนาม';if(!has('hot'))return 'error: ปุ่มจุดความร้อนหายไปด้วย';
  if(S.cons)return 'error: ชั้นที่ซ่อนยังเปิดอยู่';fzShow('wx');await sl(300);if(wl())return 'error: ผู้ดูแลซ่อน Windy แล้วแผ่นอากาศยังมีปุ่ม Windy';
  UL.me={u:'ck',d:'ตรวจ',a:true};syHide();fzShow('ly');await sl(300);if(!has('topo')||!has('cons'))return 'error: ผู้ดูแลต้องยังเห็นปุ่มชั้นที่ซ่อน';
  UL.me={u:'ck',d:'ตรวจ'};SY.f=Object.assign({},f0||{},{hl:[]});syHide();fzShow('ly');await sl(300);if(!has('topo')||!has('cons'))return 'error: ยกเลิกซ่อนแล้วปุ่มไม่กลับมา';return ''
 }finally{SY.f=f0;UL.me=me;UL.tok=tk;try{syHide()}catch(e){}if(cs0&&!S.cons){S.cons=true;try{apply()}catch(e){}}try{fzShow(null);if(!on0)fzSet(false,1)}catch(e){}}})()`;
// TP ในหน้าพิมพ์: ช่อง "ซ้อนแผนที่ภูมิประเทศ L7018" · ยังไม่เข้าสู่ระบบ = ติ๊กไม่ติด · เข้าสู่ระบบ (จำลอง) = ชั้น topo ใน PMAP แสดง + เครดิตกรมแผนที่ทหาร · ติ๊กออก = ซ่อน
const PMTP = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),sf0=SY.f;SY.f=Object.assign({},sf0||{},{hl:[]});syHide();pmPanel();/* ไม่ขึ้นกับการซ่อนชั้นจริงบนเซิร์ฟเวอร์ */const cb=document.querySelector('#pm [data-pc="tp"]');if(!cb)return 'error: หน้าพิมพ์ไม่มีช่องแผนที่ภูมิประเทศ L7018';
 if(typeof PMAP==='undefined'||!PMAP||!PMAP.getLayer('topo'))return 'error: แผนที่ในหน้าพิมพ์ไม่มีชั้น topo';
 const me=UL.me,tk=UL.tok,o=ulApi,f0=window.fetch,tp0=PP.tp;
 try{UL.me=null;UL.tok=null;PP.tp=0;cb.checked=false;cb.click();await sl(300);document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  if(cb.checked||PP.tp)return 'error: ยังไม่เข้าสู่ระบบแต่ติ๊กแผนที่ภูมิประเทศได้';
  UL.me={u:'ck',d:'ตรวจ'};UL.tok='ck.tok';ulApi=async(p,x)=>p==='/topo-pass'?{k:'ab.cd.ef',exp:Date.now()+36e5}:o(p,x);
  window.fetch=(u,x)=>String(u).includes('/topo/')?Promise.resolve(new Response(null,{status:204})):f0(u,x);
  cb.click();for(let k=0;k<40&&PMAP.getLayoutProperty('topo','visibility')!=='visible';k++)await sl(100);
  if(PMAP.getLayoutProperty('topo','visibility')!=='visible')return 'error: ติ๊กแล้วชั้นแผนที่ภูมิประเทศในหน้าพิมพ์ไม่แสดง';
  if(!pmInfo().some(x=>/กรมแผนที่ทหาร/.test(x.t)))return 'error: ข้อความท้ายแผนที่ไม่มีเครดิตกรมแผนที่ทหาร';
  cb.click();await sl(300);if(PMAP.getLayoutProperty('topo','visibility')!=='none')return 'error: ติ๊กออกแล้วชั้นแผนที่ภูมิประเทศยังแสดง';return ''
 }finally{window.fetch=f0;ulApi=o;UL.me=me;UL.tok=tk;PP.tp=tp0;SY.f=sf0;try{syHide();pmPanel();pmKeep();pmTp()}catch(e){}}})()`;
/* จุดใน ขสป.ดงใหญ่ (ผู้ใช้ขอ 15 ธ.ค. 69): ขึ้นแผนที่เสมอ แต่ไม่นับในการ์ด/ตารางเมื่อปุ่ม "ไม่รวม ขสป.ดงใหญ่" เปิด · คืน LIVE/S.xdy */
const DYCK = `(()=>{const L0=LIVE,x0=S.xdy,r0=DT.rg,s0=DT.sat,out=[];const h={lat:14.213613,lon:102.603516,t:loadedAt-36e5,sat:'NOAA-21',conf:'n',tam:'ทดสอบดงใหญ่',amp:'ทดสอบ',prov:'บุรีรัมย์'};
  const n=()=>{DT.rg='24';DT.sat='all';return{m:map.getSource('hot').serialize().data.features.length,k:+document.querySelector('#p-kp b').textContent.replace(/[^0-9]/g,''),t:dtRows().length,s:+document.querySelector('#stats b').textContent,d:!!document.getElementById('st-dy')}};
  try{LIVE=[];S.xdy=true;refreshHS();const a=n();LIVE=[h];refreshHS();const b=n();S.xdy=false;refreshHS();const c=n();
   if(!dyLive(h))out.push('จุดทดสอบไม่อยู่ในดงใหญ่');if(b.m!==a.m+1||c.m!==a.m+1)out.push('จุดดงใหญ่ไม่ขึ้นแผนที่');if(b.s!==a.s+1||!b.d||c.s!==a.s+1||c.d)out.push('กล่องหัวเว็บไม่แสดงจุดดงใหญ่/หมายเหตุ');if(b.k!==a.k||b.t!==a.t)out.push('ดงใหญ่ถูกนับในสถิติ');if(c.k!==a.k+1||c.t!==a.t+1)out.push('ปิดปุ่มแล้วไม่นับดงใหญ่')}
  finally{LIVE=L0;S.xdy=x0;DT.rg=r0;DT.sat=s0;refreshHS()}return out.length?'error: '+out.join(' ; '):''})()`;
// FO ความทึบพื้นภายใน + SV บันทึกภาพแผนที่ (16 ธ.ค. 69): 0 = เส้นขอบอย่างเดียว ค่าคงอยู่หลัง apply()/วาดชั้นใหม่ · ปุ่มกล้องได้ PNG เต็มจอ
const FOCK = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),c0=S.cons,r0=S.resp,a0=S.cfo,b0=S.rfo,E=[];S.cons=S.resp=true;apply();await sl(200);
 const st=(i,v)=>{i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))},op=l=>map.getPaintProperty(l,'fill-opacity');
 for(const [k,v] of [['cons',0],['resp',60]]){const b=document.getElementById('fo-'+k);if(!b||b.hidden){E.push('ไม่มีแถบความทึบ '+k);continue}st(b.querySelector('input'),v);apply();if(Math.abs(op(k+'-f')-v/100)>.001)E.push(k+' ความทึบ '+op(k+'-f'));if(!v&&!/เส้นขอบ/.test(b.textContent))E.push('0 ไม่ขึ้นคำว่าเส้นขอบ')}
 S.cfo=a0;S.rfo=b0;S.cons=c0;S.resp=r0;apply();
 await lzJs('ul');await UL.rd;ulNewL('ck-fo',{type:'FeatureCollection',features:[{type:'Feature',properties:{name:'ก'},geometry:{type:'Polygon',coordinates:[[[101.3,13.7],[101.6,13.7],[101.6,14],[101.3,13.7]]]}}]});const l=UL.L.find(x=>x.name==='ck-fo'),k='l'+l.id,w0=UL.open;ulOpen(true);ulList();ulRender(k);await sl(200);
 const row=[...document.querySelectorAll('#ul-b .ulr')].find(r=>r.dataset.k===k);row.querySelector('[data-a=more]').click();await sl(200);const i=document.querySelector('#ul-b [data-a=po]');if(!i)E.push('ชั้นผู้ใช้ไม่มีแถบความทึบ');else{st(i,0);ulRender(k);if(l.fc._fo!==0)E.push('ชั้นผู้ใช้ไม่จำความทึบ '+l.fc._fo)}
 try{UL.L=UL.L.filter(x=>x!==l);clearTimeout(ulT[l.id]);await ULDB.del(l.id)}catch(e){E.push('ลบชั้นทดสอบ: '+e.message)}ulRender(k);ulList();ulOpen(w0);return E.length?'error: '+E.join(' · '):''})()`;
const SVCK = `(async()=>{const b=document.getElementById('bSv');if(!b||!b.offsetParent)return 'error: ไม่มีปุ่มบันทึกภาพ #bSv';const g=window.ulDl,w0=S.wyl;let f=null;S.wyl=false;window.ulDl=(x,n)=>{f=[x,n]};
 try{b.click();for(let k=0;k<120&&!f;k++)await new Promise(r=>setTimeout(r,250))}finally{window.ulDl=g;S.wyl=w0}
 if(!f)return 'error: กดบันทึกภาพแล้วไม่ได้ไฟล์ใน 30 วิ ('+(document.getElementById('toast')||{}).textContent+')';if(!/[.]png$/.test(f[1])||f[0].type!=='image/png')return 'error: ไม่ใช่ PNG '+f[1];
 const m=await createImageBitmap(f[0]),c=map.getContainer();if(Math.abs(m.width/m.height-c.clientWidth/c.clientHeight)>.02)return 'error: สัดส่วนภาพไม่เท่าจอ '+m.width+'x'+m.height;return document.body.classList.contains('svon')?'error: แผงยังซ่อนอยู่หลังบันทึก':''})()`;
const BACK = `(async()=>{const w=async f=>{for(let k=0;k<60&&!f();k++)await new Promise(r=>setTimeout(r,250));return f()},q=s=>document.querySelector(s);closeModal();document.getElementById('ba-o').click();if(!await w(()=>q('#ba-g [data-i]')))return 'แกลเลอรีภาพก่อน/หลังไฟไม่ขึ้น';const n=document.querySelectorAll('#ba-g [data-i]').length,s=q('#md-b [data-f="v"]'),y=q('#md-b [data-f="fy"]'),y0=y.value;y.value='';y.onchange();const cn=()=>+q('#ba-n').textContent.replace(/,/g,'').match(/[0-9]+/)[0],N=document.querySelectorAll('#ba-g [data-i]').length,T=cn();s.value='a';s.onchange();const m=cn();s.value='';s.onchange();y.value=y0;y.onchange();if(!(y0&&N>n&&document.querySelectorAll('#ba-g [data-i]').length===n))return 'ตัวกรองปีงบไม่ทำงาน '+n+'/'+N;if(!(m>0&&m<T))return 'ตัวกรองผลที่เห็นไม่ทำงาน '+m+'/'+T;{const f=k=>q('#md-b [data-f="'+k+'"]'),ch=(k,v)=>{f(k).value=v;f(k).onchange()},O=k=>[...f(k).options].map(o=>o.value).filter(Boolean),y1=f('fy').value;ch('fy','');const c0=cn(),t0=O('tm').length;ch('pv',O('pv').find(v=>v==='ปราจีนบุรี')||O('pv')[0]);const p=f('pv').value;if(!O('am').length||O('am').some(v=>v.split('|')[1]!==p))return 'error: อำเภอไม่แปรผันตามจังหวัด '+O('am').join();ch('am',O('am')[0]);const a=f('am').value;if(!O('tm').length||O('tm').length>=t0||O('tm').some(v=>v.split('|').slice(1).join('|')!==a))return 'error: ตำบลไม่แปรผันตามอำเภอ '+O('tm').join();ch('tm',O('tm')[0]);const x=cn();if(!(x>0&&x<c0))return 'error: กรองตำบลแล้วจำนวนผิด '+x+'/'+c0;const p2=O('pv').find(v=>v!==p);if(p2){ch('pv',p2);if(f('am').value||f('tm').value)return 'error: เปลี่ยนจังหวัดแล้วอำเภอ/ตำบลเดิมยังค้าง'}ch('pv','');ch('am','');ch('tm','');if(cn()!==c0)return 'error: ล้างตัวกรองจังหวัดแล้วจำนวนไม่กลับ '+cn()+'/'+c0;ch('fy',y1)}q('#ba-g [data-i]').click();const im=q('#ba-p .A');if(!await w(()=>im.naturalWidth>0&&q('#ba-p .B').naturalWidth>0))return 'ภาพก่อน/หลังไม่โหลด';const a=im.src;q('#ba-m [data-v="c"]').click();if(im.src===a)return 'สลับสีจริงไม่เปลี่ยนภาพ';q('#ba-m [data-v="i"]').click();q('#ba-z').click();q('#ba-sh').click();if(!await w(()=>baShare.last))return 'ปุ่มแชร์ลิงก์ไม่ทำงาน';if(!/[?]ba=\\d{8}-\\d+-\\d+$/.test(baShare.last))return 'ลิงก์ตรงผิดรูป: '+baShare.last;const ev=(await baIndex()).ev,r=ev.find(e=>e.ra>0);for(const k of ['ดงใหญ่','พื้นที่เฝ้าระวังพิเศษ'])if(!ev.some(e=>e.ar.includes(k)))return 'ไม่มีเหตุการณ์ '+k;if(!r)return 'ไม่มีเหตุการณ์ที่มีไร่จากภาพ';await baOpen(r.id);const M=q('#ba-p .M'),E=q('#ba-e');if(!M||!E||!await w(()=>M.naturalWidth>0))return 'เส้นขอบรอยไหม้ไม่โหลด '+r.id;E.click();if(M.style.display!=='none')return 'ปิดเส้นขอบรอยไหม้ไม่ได้';E.click();if(M.style.display==='none'||!/ไร่/.test(q('.ba-w dl').textContent))return 'แถวพื้นที่เผาไหม้/เส้นขอบผิด';q('#ba-g0').click();return q('#md').hidden?'':'กดดูบนแผนที่แล้วกล่องไม่ปิด'})()`;
// BZ เมนูหลัก "พื้นที่เผาไหม้" (18 ธ.ค. 69): เปิดการ์ด = เปิดชั้น burn ปีงบเดียวกับการ์ด · ตัวเลขขึ้น · ไทล์เมนูมีไร่ · ปิดการ์ด = คืนค่าชั้นเดิม
const BZWAIT = `(async()=>{const T=()=>document.getElementById('bz-kp').textContent;${WAIT(`/ไร่|ไม่สำเร็จ/.test(T())`, 360)}if(/ไม่สำเร็จ/.test(T()))return 'พื้นที่เผาไหม้: '+T().slice(0,100);if(!/ไร่/.test(T()))return 'error: การ์ดพื้นที่เผาไหม้ไม่ขึ้นตัวเลขหลัง 90 วิ';const E=[];if(!S.burn||map.getLayoutProperty('burn','visibility')!=='visible')E.push('เปิดการ์ดแล้วชั้นพื้นที่เผาไหม้ไม่เปิด');if(BNK!=='fy'+BZ.fy)E.push('คีย์ชั้น '+BNK+' ≠ ปีงบการ์ด '+BZ.fy);if(!document.getElementById('pcard').hidden)E.push('การ์ดจุดความร้อนยังแสดง');if(!/[0-9]/.test(document.getElementById('mn-bz').textContent))E.push('ไทล์เมนูไม่มีตัวเลขไร่');for(let k=0;k<160&&!document.querySelector('#bz-pl button')&&!/ไม่พบ/.test(document.getElementById('bz-pl').textContent);k++)await new Promise(r=>setTimeout(r,250));if(!document.querySelector('#bz-pl button')&&!/ไม่พบ/.test(document.getElementById('bz-pl').textContent))E.push('ไม่มีรายพื้นที่หลัง 40 วิ');return E.length?'error: '+E.join(' · '):''})()`;
const BZX = `(()=>{const b=window.__bz0;document.getElementById('bz-x').click();const E=[];if(!!S.burn!==!!b)E.push('ปิดการ์ดแล้วชั้นไม่กลับค่าเดิม ('+S.burn+')');if(document.getElementById('pcard').hidden)E.push('การ์ดจุดความร้อนไม่กลับมา');if(!document.getElementById('bzcard').hidden)E.push('การ์ดยังแสดง');return E.length?'error: '+E.join(' · '):''})()`;
/* แท็บแยกพื้นที่เผาไหม้ (18 ธ.ค. 69): ทุกแท็บรวมแล้วเท่ากัน · มีจำนวนกลุ่ม · แท็บจังหวัดมีชิปย่อย อำเภอ/ตำบล */
/* ปุ่มท้ายการ์ด 4 ปุ่ม (23 ธ.ค. 69): ตารางเปิดและจำนวนตรงการ์ด · CSV/ภาพถูกสร้าง (ดักลิงก์ดาวน์โหลด) · รายงานเติม #rpt */
const OUT4 = (p, chk) => `(async()=>{const E=[],G=k=>document.getElementById('${p}-'+k),W=async f=>{for(let i=0;i<240&&!f();i++)await new Promise(r=>setTimeout(r,250));return f()},DL=[],o=HTMLAnchorElement.prototype.click;
 for(const k of['tbl','csv','img','pdf'])if(!G(k)||!G(k).offsetParent)return 'error: ไม่มีปุ่ม ${p}-'+k;
 HTMLAnchorElement.prototype.click=function(){if(this.download)DL.push(this.download);else o.call(this)};
 try{G('tbl').click();if(!await W(()=>document.querySelector('#md-b .dtw')))E.push('ตารางไม่ขึ้น');else{${chk}}closeModal();
  for(let n=1;n<=2;n++){G('csv').click();if(!await W(()=>DL.filter(f=>/csv$/.test(f)).length>=n))E.push('CSV ครั้งที่ '+n+' ไม่ออก')}
  G('img').click();if(!await W(()=>DL.some(f=>/png$/.test(f))))E.push('ภาพไม่ออก');
  G('pdf').click();const d=document.getElementById('rpo');if(!d||d.hidden)E.push('หน้าต่างรายงานไม่เปิด');else{await d._b.b();if(!/<h1>/.test(document.getElementById('rpt').innerHTML)||/undefined|NaN/.test(document.getElementById('rpt').textContent))E.push('รายงานว่างหรือมี undefined/NaN');d.hidden=true}
 }catch(e){E.push(e.message)}finally{HTMLAnchorElement.prototype.click=o;closeModal()}return E.length?'error: '+E.join(' · '):''})()`;
const FDOUT = OUT4('fd', "const n=fdRows(FD.fy).length,m=document.querySelectorAll('#md-b .dtw tbody tr').length;if(m!==Math.min(300,n))E.push('ตาราง '+m+' แถว ≠ การ์ด '+n)");
const BZOUT = OUT4('bz', "if(bzGrp(BZ.D,'ar').size&&!document.querySelector('#md-b .dtw tbody tr'))E.push('ตารางว่างทั้งที่การ์ดมีไร่')");
const BZTB = `(()=>{const E=[],t0=BZ.tb,q=s=>document.querySelector(s),sum=t=>[...bzGrp(BZ.D,t).values()].reduce((a,b)=>a+b[0],0),a=sum('ar');for(const t of ['pv','am','tm','sb','st'])if(Math.abs(sum(t)-a)>.5)E.push('ยอดแท็บ '+t+' '+sum(t).toFixed(1)+' ≠ พื้นที่อนุรักษ์ '+a.toFixed(1));
 for(const s of ['#bz-tb [data-t="sb"]','#bz-tb [data-t="pv"]','#bz-tb2 [data-t="tm"]','#bz-tb2 [data-t="am"]']){const b=q(s);if(!b){E.push('ไม่มี '+s);continue}b.click();if(a&&!q('#bz-pl button'))E.push(s+' ไม่มีรายการ');if(!/[0-9]/.test((q(s+' em')||{}).textContent))E.push(s+' ไม่มีจำนวน')}
 q('#bz-tb [data-t="sb"]').click();if(!q('#bz-tb2').hidden)E.push('ชิปจังหวัด/อำเภอ/ตำบล ไม่ซ่อนในแท็บ สบอ.');BZ.tb=t0;bzArea();return E.length?'error: '+E.join(' · '):''})()`;
/* TH (24 ธ.ค. 69): แท็บรอบล่าสุด = ไทล์ในการ์ด · กรองหัวตารางแล้วจำนวน/CSV ตรงกัน · กดแถวแล้วมีไอคอน/หมุดบนแผนที่ ครบ 3 ตาราง */
const THCK = `(async()=>{const E=[],sl=ms=>new Promise(r=>setTimeout(r,ms)),W=async f=>{for(let i=0;i<120&&!f();i++)await sl(250);return f()},q=s=>document.querySelector(s),n=s=>document.querySelectorAll(s+' tbody tr[data-i]').length,rg0=DT.rg,s0=DT.sat,pm0=PM,b0=S.burn,k0=BNK;
 const set=(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},sel=(w,h)=>q(w+' select[aria-label="กรอง '+h+'"]');
 try{q('#p-md [data-m="rd"]').click();const t=+document.querySelectorAll('#p-kp b')[1].textContent.replace(/[^0-9]/g,'');if(areaPts().length!==t)E.push('แท็บรอบล่าสุด '+areaPts().length+' ≠ ไทล์ '+t);
  openTable();if(!await W(()=>q('#dt-w')))return 'error: ตารางจุดไม่เปิด';if(q('#dt-rg [data-v="48"]')||!q('#dt-rg [data-v="rd"]'))E.push('ปุ่มช่วงไม่มีรอบล่าสุด');
  q('#dt-rg [data-v="fyp"]').click();const N=dtRows().length,ar=sel('#dt-w','พื้นที่อนุรักษ์');if(N&&ar){const v=ar.options[1].value,x=dtRows().filter(r=>paShort(r.ar)===v).length;set(ar,v);if(n('#dt-w')!==Math.min(300,x)||dtSel().R.length!==x)E.push('กรองพื้นที่ '+n('#dt-w')+' ≠ '+x);
   q('#dt-w tbody tr[data-i]').click();if(!q('#md').hidden||!CUR)E.push('กดแถวแล้วแผงรายละเอียดไม่เปิด');if(map.getSource('selpt').serialize().data.features.length!==1)E.push('กดแถวแล้วจุดไม่ขึ้นแผนที่');closeDetail()}
  openXTable({R:fdRows(2569),fy:2569,lb:'ปีงบ 2569 · ทดสอบ'});await W(()=>q('#xt-w tbody tr[data-i]'));set(sel('#xt-w','ไร่'),'10');const xn=fdRows(2569).filter(r=>r.rai>=10).length;if(n('#xt-w')!==Math.min(300,xn))E.push('ดับไฟ กรองไร่ '+n('#xt-w')+' ≠ '+xn);
  q('#xt-w tbody tr[data-i]').click();if(document.querySelectorAll('.thm').length!==1)E.push('ดับไฟ: ไม่มีหมุด');await W(()=>q('.maplibregl-popup-close-button'));const c=q('.maplibregl-popup-close-button');if(!c)E.push('ดับไฟ: ไม่มีป๊อปอัป');else{c.click();if(q('.thm'))E.push('ปิดป๊อปอัปแล้วหมุดค้าง')}
  await bzTable();if(!await W(()=>n('#bz-tw')))E.push('ตารางเผาไหม้ว่าง');else{q('#bz-rg button').click();await W(()=>n('#bz-tw')&&q('#bz-rg button').getAttribute('aria-pressed')==='true');q('#bz-tw tbody tr[data-i]').click();if(document.querySelectorAll('.thm').length!==1||!q('.thm.bzq'))E.push('เผาไหม้: ต้องมีวงชมพูวงเดียว');await LB();if(map.getLayoutProperty('bnring','visibility')!=='none')E.push('เผาไหม้: วงส้มยังแสดงตอนเลือกแปลง');const nx=q('.bzn [data-n="1"]');if(nx){const t0=q('.bzn span').textContent;nx.click();if(q('.bzn span').textContent===t0||document.querySelectorAll('.thm').length!==1)E.push('เผาไหม้: ปุ่มแปลงถัดไปไม่ทำงาน')}if(!S.burn)E.push('เผาไหม้: ชั้นไม่เปิด');await W(()=>q('.maplibregl-popup-close-button'));const d=q('.maplibregl-popup-close-button');if(d){d.click();if(q('.thm')||map.getLayoutProperty('bnring','visibility')!=='visible')E.push('เผาไหม้: ปิดป๊อปอัปแล้ววงไม่คืนสภาพ')}else E.push('เผาไหม้: ไม่มีป๊อปอัป')}
 }catch(e){E.push(e.message)}finally{DT.rg=rg0;DT.sat=s0;q('#p-md [data-m="'+pm0+'"]').click();if(S.burn!==b0||BNK!==k0){S.burn=b0;BNK=k0;sync();LB()}}return E.length?'error: '+E.join(' · '):''})()`;
/* กรอบรอยประ 375 ม. เฉพาะจุดที่เปิดอยู่ (จุดใหม่ + ย้อนหลัง ชื่อดาวเทียมเต็ม) · จุดตัวอย่างครบทั้ง 7 พื้นที่อนุรักษ์ + เหตุการณ์ภาพก่อน/หลังไฟ */
const HPCK = `(async()=>{const E=[],sl=ms=>new Promise(r=>setTimeout(r,ms)),km=(a,b)=>Math.hypot((a[1]-b[1])*110574,(a[0]-b[0])*111320*Math.cos(a[1]*Math.PI/180));
 const box=h=>{const f=hpxFC();if(!f.features.length)return 'ไม่มีกรอบ';const g=f.features.find(x=>/Polygon|LineString/.test(x.geometry.type)).geometry,r=g.type==='Polygon'?g.coordinates[0]:g.coordinates,w=km(r[0],r[1]),v=km(r[1],r[2]);return Math.abs(w-375)<4&&Math.abs(v-375)<4?'':'กรอบ '+w.toFixed(0)+'×'+v.toFixed(0)};
 const D=genDemo(),ar=new Set(D.map(h=>{const g=geoAt(h.lon,h.lat);return g.cons&&g.cons.properties.name}));if(ar.has(null)||ar.size!==GEO.cons.features.length)E.push('จุดตัวอย่างไม่ครบพื้นที่อนุรักษ์ '+[...ar]);
 await lzJs('ba');const I=await baIndex();for(const h of D)if(!I.ev.some(e=>e.v==='a'&&e.p.some(p=>baKm(p[2],p[3],h.lat,h.lon)<.05)))E.push('จุดตัวอย่างไม่มีภาพรอยชัด '+h.lat);
 openDetail(D[0]);await sl(300);let m=box();if(m)E.push('จุดใหม่: '+m);if(!/NOAA-2[01]/.test(document.getElementById('d-sat').textContent)||!/ไม่ใช่การตรวจพบจริง/.test(document.getElementById('d-nmn').textContent))E.push('หัวแผงจุดตัวอย่าง');
 const r=HD.find(r=>r.fy===2569);openDetail(hsRecH(r));await sl(300);m=box();if(m)E.push('ย้อนหลัง: '+m);if(!/Suomi NPP/.test(document.getElementById('d-sat').textContent))E.push('ชื่อดาวเทียมย้อนหลัง '+document.getElementById('d-sat').textContent);
 document.getElementById('d-x').click();await sl(300);if(hpxFC().features.length)E.push('ปิดแผงแล้วกรอบไม่หาย');return E.length?'error: '+E.join(' · '):''})()`;
const LMSWI = `(async()=>{const j=await (await fetch('data/swi/index.json')).json(),b=document.querySelector('#lm-md [data-v="w"]'),w=f=>(async()=>{for(let k=0;k<60&&!f();k++)await new Promise(r=>setTimeout(r,250));return f()})();if(!(j.days||[]).length)return b.hidden?'':'ปุ่ม SWI ขึ้นทั้งที่ไม่มีข้อมูล';if(!await w(()=>!b.hidden))return 'ปุ่ม SWI ไม่ขึ้น';b.click();const t=()=>document.querySelector('#lm-a').textContent;if(!await w(()=>/SWI.*ช่วง 10–90%: \\d+%/.test(t())))return 'SWI ไม่มีค่า: '+t().slice(0,80);const tb=()=>[...document.querySelectorAll('#lm-tb .vrtb .c')],hd=()=>document.querySelectorAll('#lm-tb .vrtb .h').length;if(!await w(()=>hd()>=9&&tb().length>30))return 'ตาราง 7 วัน SWI ไม่ครบ: หัว '+hd()+' ช่อง '+tb().length;if(!/[▲▼≈]/.test([...document.querySelectorAll('#lm-tb .lmtr')].map(x=>x.textContent).join('')))return 'ตาราง SWI ไม่มีแนวโน้ม';if(!/ดงใหญ่/.test([...document.querySelectorAll('#lm-tb .n')].map(x=>x.textContent).join()))return 'ตาราง 7 วันไม่มีแถวดงใหญ่';if(lmTrend([[0,10],[3,13],[6,16]])!==6||lmTrend([[0,1],[6,2]])!==null)return 'lmTrend ผิด';const c=tb().find(x=>x.dataset.d&&!x.classList.contains('on')),dd=c.dataset.d;c.click();if(!await w(()=>document.querySelector('#lm-s').value===dd&&document.querySelector('#lm-tb .c.on[data-d="'+dd+'"]')))return 'แตะตาราง 7 วันแล้ววันไม่เปลี่ยน';document.querySelector('#lm-w [data-v="w60"]').click();return await w(()=>/ดินลึก.*ช่วง 10–90%: \\d+%/.test(t()))?'':'SWI T=60 ไม่ขึ้น'})()`;
// mlFast (25 ธ.ค. 69): ตัวตรวจสไตล์ของ MapLibre ต้องยังปฏิเสธชั้นที่ผิดรูปแบบ (กฎ 'map error layers.…' = ไม่ผ่าน พึ่งตัวนี้) และ getStyle() ยังได้ครบทุกชั้น
const MLCK = `(()=>{const P=Object.getPrototypeOf(map.style);if(!P.__mlf)return 'error: mlFast ไม่ทำงาน';const w=console.warn,n0=map.getStyle().layers.length;let m='';const h=e=>{m+=(e.error&&e.error.message)||''};console.warn=()=>{};map.on('error',h);
 try{map.addLayer({id:'ck-ml',type:'line',source:'cons',paint:{'line-colour':'#fff'}});map.addLayer({id:'ck-ml2',type:'line',source:'ck-none'})}finally{map.off('error',h);console.warn=w}
 const b=['ck-ml','ck-ml2'].filter(k=>map.getLayer(k));b.forEach(k=>map.removeLayer(k));if(b.length)return 'error: ชั้นผิดรูปแบบถูกสร้าง '+b;if(!/line-colour/.test(m)||!/ck-none/.test(m))return 'error: ตัวตรวจไม่แจ้ง: '+m.slice(0,200);
 const n=map.getStyle().layers.length;return n===n0&&n>60?'ok '+n+' ชั้น':'error: getStyle ได้ '+n+' ชั้น (ก่อน '+n0+')'})()`;
/* 25 ธ.ค. 69: เรดาร์ฝน Longdo (คำตอบจำลอง ไม่ใช้คีย์จริง) — ไม่มีภาพ = ซ่อนแถว · มีคีย์ = แถวกลับมาโดยไม่ถาม Longdo · เปิด = 1 ชั้น เล่น = 13 ชั้น · คีย์ถูกปฏิเสธ = ซ่อนอีกครั้ง */
const RDCK = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),w=async f=>{for(let i=0;i<80&&!f();i++)await sl(100);return f()},F0=fetchT,s0=S.rad,K='k'.repeat(32),n={list:0,tile:0},row=document.querySelector('.sw[data-k="rad"]').closest('.row'),vis=()=>getComputedStyle(row).display!=='none',ly=()=>RDL.filter(i=>map.getLayer(i)),on=()=>ly().filter(i=>map.getLayoutProperty(i,'visibility')==='visible');
 const px=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='),c=>c.charCodeAt(0)),t1=Math.floor(Date.now()/9e5)*900;let ix={f:[]},lc=200;
 const js=(o,s)=>new Response(JSON.stringify(o),{status:s||200});
 try{window.fetchT=function(u,...a){u=String(u);if(u.includes('radar/index.json'))return Promise.resolve(js(ix));if(u.includes('weather.longdo.com')){if(!u.includes('key='+K))throw new Error('ไม่มีคีย์ในคำขอ');if(u.includes('/list')){n.list++;return Promise.resolve(js({radar:{past:Array.from({length:20},(_,i)=>({time:t1-900*i}))}},lc))}n.tile++;return Promise.resolve(new Response(px))}return F0.call(this,u,...a)};
  if(S.rad){S.rad=false;apply()}RDT=null;await rdChk();if(vis())return 'error: ไม่มีภาพแต่แถวเรดาร์ยังแสดง';
  ix={f:[],lk:K};await rdChk();if(!vis())return 'error: มีคีย์ Longdo แต่แถวเรดาร์ไม่กลับมา';if(n.list)return 'error: สวิตช์ปิดอยู่แต่เรียก Longdo (เปลืองโควตา)';
  row.querySelector('.sw').click();if(!await w(()=>RDT&&on().length===1))return 'error: เปิดแล้วไม่มีชั้นเรดาร์ Longdo';if(on()[0]!=='rdl'+t1)return 'error: ไม่ใช่ภาพล่าสุด '+on()[0];if(document.getElementById('rd-r').max!=='12'||!/Longdo/.test(document.getElementById('rd-n').textContent)||!/Longdo Weather/.test(document.getElementById('rd-nt').textContent)||!/หนักมาก/.test(document.getElementById('rd-lg').textContent))return 'error: แถบเวลา/ชื่อ/คำอธิบายสีไม่ใช่ของ Longdo';if(document.getElementById('attr-rd').hidden)return 'error: ไม่มีเครดิต Longdo ในแถบล่าง';
  if(!await w(()=>n.tile>0))return 'error: ไม่ได้ขอไทล์เรดาร์';if(ly().length!==1)return 'error: สร้างชั้นเกินที่ดู '+ly().length;
  document.getElementById('rd-pl').click();if(!await w(()=>ly().length===13))return 'error: เล่นภาพแล้วได้ '+ly().length+' ชั้น';document.getElementById('rd-0').click();await sl(150);if(on().length!==1||RDTP)return 'error: กดล่าสุดแล้วยังเล่น/เหลือหลายชั้น '+on().length;
  lc=403;await rdtLoad(true);if(!vis())return 'error: Longdo สะดุดแต่ภาพยังไม่เก่า ไม่ควรซ่อนแถว';RDT.f=RDT.f.map(t=>String(+t-30000));await rdtLoad(true);if(vis()||!document.getElementById('radbox').hidden||on().length||!document.getElementById('attr-rd').hidden)return 'error: ไม่มีภาพใช้ได้แล้วแต่แถว/ชั้นเรดาร์ยังอยู่';
  lc=200;await rdtLoad(true);if(!vis()||on().length!==1)return 'error: ภาพกลับมาแล้วแถวไม่กลับมาเอง';return ''}
 finally{window.fetchT=F0;rdStop();S.rad=false;apply();RDT=null;if(s0){S.rad=true;apply()}else rdChk()}})()`;
/* 25 ธ.ค. 69: แชทหน้างาน–ศูนย์ (lz-qc) เซิร์ฟเวอร์จำลองในหน้า (แทน qchApi — ไม่ยิง Worker จริง) */
const QCCK = `(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),E=i=>document.getElementById('qc-'+i),o={tok:UL.tok,me:UL.me,lp:LOC.p,lq:LOC.q,lw:LOC.w,cf:window.confirm,ls:localStorage.getItem('fm-qch')},hit=(a,b)=>a.width&&b.width&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
 let real;const M=[],C={id:'c1',st:0,by:'',t0:Date.now(),rf:0,rc:0},S={off:0,du:0,fail:0};
 try{UL.tok='';UL.me=null;await lzJs('qc');acPos();qchPos();if(E('b').hidden||!/ติดต่อศูนย์/.test(E('b').textContent))return 'error: ยังไม่ล็อกอินแล้วปุ่มแชทไม่ขึ้น';E('b').click();{const t=Date.now();while(!document.getElementById('lg-f')&&Date.now()-t<8000)await w(80)}if(!document.getElementById('lg-f')||!E('f').hidden||!QCV.wt)return 'error: กดแชทตอนยังไม่ล็อกอินแล้วไม่พาไปเข้าสู่ระบบ';closeModal();QCV.wt=0;UL.tok='x';UL.me={u:'ck',d:'ผู้ทดสอบ',qc:1};real=qchApi;LOC.w=o.lw==null?-1:o.lw;LOC.p=[101.45,14.4,8];LOC.q={coords:{longitude:101.45,latitude:14.4,accuracy:8},timestamp:Date.now()};
  const pic=(()=>{const c=document.createElement('canvas');c.width=60;c.height=40;c.getContext('2d').fillRect(0,0,60,40);return c.toDataURL('image/jpeg').split(',')[1]})();qchApi=async(p,j)=>{if(p[0]==='p')return{b:pic};if(S.off)throw Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');const b=j||Object.fromEntries(new URLSearchParams(p.split('?')[1]||'')),dk=p[0]==='c',s=b.ci?+b.s:0;for(const z of b.q||[])M.push([M.length+1,dk?1:0,dk?'ศูนย์ 1 · ข้าราชการ · สบอ.1':'ผู้ทดสอบ · พนักงานราชการ · ชุด <u>2',z.t,z.x,z.la??null,z.lo??null,z.ac??null,z.p?1:0]);if(dk&&'du'in b)S.du=b.du;if(b.act){C.st=b.act==='done'?2:1;C.by='ศูนย์ 1';M.push([M.length+1,2,'ศูนย์ 1',Date.now(),b.act,null,null,null,0])}if(b.rd)C[dk?'rc':'rf']=b.rd;if(b.del&&C.st===2)S.rm=1;
   const R={now:Date.now(),m:M.filter(z=>z[0]>s),s:M.length};if(!dk&&S.rm)return{...R,m:[],s:0,dl:1,du:0,dn:[],c:null};if(!dk)return{...R,dl:S.dl||0,du:S.du,dn:S.du?['ศูนย์ <b>1 · ข้าราชการ · สบอ.1']:[],c:M.length?{...C}:null};const l=M[M.length-1];return{...R,m:b.c?R.m:[],du:S.du?['ศูนย์ 1']:[],c:b.c,L:l?[{id:'c1',d:'ผู้ทดสอบ · พนักงานราชการ · ชุด <u>2',tn:'ชุด <i>1',st:C.st,bd:C.by,t0:C.t0,tu:l[3],la:14.4,lo:101.45,rf:C.rf,rc:C.rc,ln:l[0],lx:l[4],lf:l[1]}]:[]}};
  const T=async(f,n,ms)=>{const t=Date.now();while(Date.now()-t<(ms||6000)){if(f())return;await w(80)}throw Error(n)};
  acPos();qchPos();await w(300);obPos();await w(100);if(E('b').hidden)return 'error: ล็อกอินแล้วปุ่มติดต่อศูนย์ไม่ขึ้น';const r=E('b').getBoundingClientRect();if(r.height<42)return 'error: ปุ่มเล็กกว่า 42 px';for(const q of['#ac-b','#dmo-b','#orb','#fz-en','#ctl','#tk']){const e=document.querySelector(q);if(e&&!e.hidden&&hit(r,e.getBoundingClientRect()))return 'error: ปุ่มติดต่อศูนย์ทับ '+q}
  E('b').click();await T(()=>!E('fn').hidden,'ไม่มีคนเฝ้าแล้วไม่ขึ้นคำเตือน');if(E('fc').hidden)return 'error: ไม่มีคนเฝ้าแล้วส่งไม่ได้ (ต้องส่งได้)';S.du=1;await qchSync();if(!E('fn').hidden)return 'error: มีคนเฝ้าแล้วคำเตือนยังค้าง';if(!/เจ้าหน้าที่ศูนย์: ศูนย์ <b>1$/.test(E('fd').textContent))return 'error: ใต้หัวแชทไม่มีชื่อเจ้าหน้าที่ศูนย์ '+E('fd').textContent;
  S.off=1;document.querySelector('#qc-f [data-qx="ขอกำลังเพิ่ม"]').click();await T(()=>/ยังไม่ถึงศูนย์/.test(E('fm').textContent),'ไม่มีสัญญาณแล้วไม่ขึ้นรอส่ง');if(JSON.parse(localStorage.getItem('fm-qch')).q.length!==1)return 'error: คิวไม่ถูกเก็บในเครื่อง';S.off=0;await qchSync();await T(()=>/ถึงศูนย์แล้ว/.test(E('fm').textContent)&&!QCH.q.length,'สัญญาณกลับแล้วไม่ส่งคิว');if(!/47P 7/.test(E('fm').textContent))return 'error: ไม่แนบพิกัด UTM';
  if(document.documentElement.scrollWidth>innerWidth+1)return 'error: หน้ากว้างเกินจอ';if(!/^ศูนย์สั่งการฯ สบอ\\.1 \\(ปราจีนบุรี\\)$/.test(document.querySelector('#qc-f .hd b').textContent))return 'error: หัวแชทไม่ตรง';if(E('fp').getAttribute('capture')!=='environment'||E('ff').hasAttribute('capture')||document.querySelector('#qc-f [data-qa=ph]').getClientRects().length)return 'error: เมนู + ไม่ควรเปิดเอง';document.querySelector('#qc-f [data-qa=pl]').click();for(const a of['ph','pt'])if(document.querySelector('#qc-f [data-qa='+a+']').getBoundingClientRect().height<44)return 'error: เมนู + ไม่มี '+a;if(innerWidth<768&&matchMedia('(pointer:coarse)').matches&&!E('fk').getClientRects().length)return 'error: มือถือไม่มีปุ่มถ่ายภาพ';document.querySelector('#qc-f [data-qa=pt]').click();if(E('p').hidden||E('f').getClientRects().length||!E('po').disabled)return 'error: เลือกตำแหน่งไม่เปิด';map.fire('click',{lngLat:maplibregl.LngLat.convert([101.5,14.45]),point:map.project([101.5,14.45]),originalEvent:{target:map.getCanvas()}});if(E('po').disabled||!/47P 7/.test(E('pt').textContent))return 'error: แตะแผนที่แล้วไม่ได้จุด';E('px').value='จุดนัด <b>';E('po').click();await T(()=>M.some(z=>/จุดนัด/.test(z[4])&&z[5]===14.45&&z[7]==null)&&document.querySelector('.qct span'),'ส่งตำแหน่งที่เลือกไม่ได้/ไม่มีหมุด');if(QCV.pt||UL.pk||!E('f').getClientRects().length)return 'error: โหมดเลือกตำแหน่งค้าง';M.push([M.length+1,0,'ผู้ทดสอบ',Date.now(),'',14.41,101.46,6,1]);await qchSync();M.push([M.length+1,0,'ผู้ทดสอบ',Date.now(),'',14.46,101.52,6,1]);await qchSync();await T(()=>document.querySelectorAll('.qcf img').length===2,'ภาพไม่ปักบนแผนที่');for(const q of QCV.pn.values()){const e=q.mk.getElement(),r=e.getBoundingClientRect(),c=map.getContainer().getBoundingClientRect(),p=map.project(q.mk.getLngLat()),dy=e.className.includes('qcf')?22:0,ex=Math.abs(r.left+r.width/2-c.left-p.x),ey=Math.abs(r.bottom-c.top-(p.y-dy));if(ex>3||ey>3)return 'error: หมุดแชทไม่ตรงตำแหน่ง '+Math.round(ex)+','+Math.round(ey)+' px'}document.querySelector('.qcf').click();await T(()=>document.querySelector('#qc-big img').naturalWidth>0,'แตะหมุดภาพแล้วไม่ขยาย');closeModal();document.querySelector('#qc-f [data-qa=fx]').click();if(!E('f').hidden)return 'error: ย่อแชทไม่ได้';{const s0=QCV.sd||0;M.push([M.length+1,1,'ศูนย์ 1 · ข้าราชการ · สบอ.1',Date.now(),'รับทราบแล้ว',null,null,null,0]);await qchSync();await T(()=>(QCV.sd||0)===s0+1&&/รับทราบแล้ว/.test(document.getElementById('toast').textContent)&&!E('b').querySelector('b').hidden,'ศูนย์ตอบตอนย่อแชทแล้วไม่มีเสียง/ป้าย');await qchSync();if(QCV.sd!==s0+1)return 'error: ข้อความเดิมดังซ้ำ';E('b').click();await T(()=>{const n=E('fm').querySelector('.qnm');return n&&/ศูนย์ 1 · ข้าราชการ · สบอ.1/.test(n.textContent)},'ไม่มีตำแหน่ง/หน่วยงานหลังชื่อ');document.querySelector('#qc-f [data-qa=fx]').click()}
  UL.me={u:'ck',d:'ศูนย์ 1',qc:1,dk:true};qchOpen();await T(()=>document.querySelector('#qc-li .it'),'ศูนย์ไม่เห็นเรื่อง');if(!/พนักงานราชการ/.test(E('li').textContent))return 'error: รายการไม่มีตำแหน่ง/หน่วยงาน';if(document.querySelector('#qc-li .it i,#qc-li .it u'))return 'error: ชื่อทีมไม่ผ่าน esc';E('du').click();await T(()=>S.du===1&&E('du').getAttribute('aria-checked')==='true','เปิดเฝ้าไม่ได้');document.querySelector('#qc-li .it').click();await T(()=>/ขอกำลังเพิ่ม/.test(E('cm').textContent)&&document.querySelector('.qcm'),'เปิดเรื่องแล้วไม่มีข้อความ/หมุด');await T(()=>C.rc>0,'ไม่ส่งสถานะอ่านแล้ว');if(document.querySelectorAll('#qc-li .qsc h3').length!==3)return 'error: หัวข้อรายการไม่ครบ 3 กล่อง';{await T(()=>!QCV.bz,'ค้าง');const s0=QCV.sd||0;M.push([M.length+1,0,'ผู้ทดสอบ',Date.now(),'ลามแล้ว',null,null,null,0]);await qchSync();await T(()=>QCV.sd===s0+1,'เปิดแชทค้างไว้แล้วข้อความเข้าไม่มีเสียง');await qchSync();if(QCV.sd!==s0+1)return 'error: ศูนย์ดังซ้ำ'}
  E('ca').click();await T(()=>C.st===1&&/ปิดเรื่อง/.test(E('ca').textContent),'รับเรื่องไม่ได้');E('ci').value='รับทราบ <b>';document.querySelector('#qc-c form').requestSubmit();await T(()=>M.some(z=>z[1]===1&&/<b>/.test(z[4]))&&!QCV.c.sn,'ศูนย์ตอบไม่ได้');if(document.querySelector('#qc-cm .bb b'))return 'error: ข้อความไม่ผ่าน esc';await T(()=>!QCV.bz,'ค้าง');E('ca').click();await T(()=>C.st===2&&E('cc').hidden,'ปิดเรื่องแล้วยังตอบได้');
  await T(()=>!QCV.bz,'ค้าง');qchOpen(1);await T(()=>!E('fe').hidden&&!QCV.bz,'หน้างานไม่เห็นว่าเรื่องปิดแล้ว');if(!E('fr').hidden)return 'error: Worker เก่าแต่มีปุ่มลบแชท';S.dl=1;await qchSync();if(E('fr').hidden||E('fr').getBoundingClientRect().height<44)return 'error: ไม่มีปุ่มลบแชทที่ปิดแล้ว';window.confirm=()=>false;E('fr').click();if(S.rm||QCV.f.dq)return 'error: กดยกเลิกแล้วยังลบ';window.confirm=()=>true;E('fr').click();await T(()=>S.rm&&!QCV.f.c&&!E('fm').querySelector('.qmg')&&E('fe').hidden&&!E('fc').hidden,'ลบแชทที่ปิดแล้วไม่ได้');window.confirm=o.cf;
  UL.tok='';UL.me=null;qchTick();if(E('b').hidden||!/ติดต่อศูนย์/.test(E('b').textContent)||!E('l').hidden||document.querySelector('.qcm')||E('cm').querySelector('.qmg')&&!E('c').hidden)return 'error: ออกจากระบบแล้วแชทยังค้าง';return ''}
 catch(e){return 'error: '+e.message}finally{if(real){QCV.f.o=QCV.c.o=0;qchOut();qchApi=real;Object.assign(QCH,{u:'',q:[],op:0,du:0})}UL.tok=o.tok;UL.me=o.me;LOC.p=o.lp;LOC.q=o.lq;LOC.w=o.lw;window.confirm=o.cf;if(o.ls==null)localStorage.removeItem('fm-qch');else localStorage.setItem('fm-qch',o.ls);if(window.qchRen)qchRen();document.getElementById('toast').classList.remove('show','act')}})()`;
const QRCK = `(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),E=i=>document.getElementById('qc-'+i),o={tok:UL.tok,me:UL.me,cf:window.confirm,ls:localStorage.getItem('fm-qch')},T=async(f,n)=>{const t=Date.now();while(Date.now()-t<6000){if(f())return;await w(80)}throw Error(n)};let real;const now=Date.now(),R=[],B=[],mk=(id,d,la,lo)=>({id,d,tn:'',st:0,bd:'',t0:now,tu:now,la,lo,rf:0,rc:0,ln:1,lx:'พบไฟ',lf:0,k:0,g:'',n0:0,ak:0,ts:0,lt:now,o:1}),L=[mk('a','สมชาย <b>ใจ · ชุด 1',14.4,101.45),mk('b','วิชัย',14.41,101.46),mk('c','ไกล มาก',15.4,102.4),mk('d','อนุชา',14.405,101.455)],G={...mk('g','','',''),la:null,lo:null,k:1,st:1};
 try{await lzJs('qc');UL.tok='x';UL.me={u:'ck',d:'ศูนย์ 1',qc:1,dk:true};window.confirm=()=>true;real=qchApi;qchApi=async(p,j)=>{const b=j||Object.fromEntries(new URLSearchParams(p.split('?')[1]||''));let nr='';if(p[0]!=='c')return{now:Date.now(),du:0,dn:[],c:null,m:[],s:0};if(j)B.push(j);if(b.act==='room'){nr='g';G.d=b.n;L.push(G);for(const x of L)if(b.m.includes(x.id)){x.g='g';x.st=1;x.o=b.m.indexOf(x.id)}}if(b.act==='add')L.find(x=>x.id===b.m[0]).g='g';if(b.act==='out')L.find(x=>x.id===b.m[0]).g='';if(b.act==='done')for(const x of L)if(x.g==='g'||x===G)x.st=2;for(const z of b.q||[]){R.push([R.length+10,z.a?3:1,'ศูนย์ 1',z.t,z.x,null,null,null,0,'',b.to||'']);if(z.a&&!b.to){G.rf=G.ln=R.length+9;G.lx=z.x;G.lf=1;L[0].ak=L[0].rf=G.rf}}const s=b.ci?+b.s:0;return{now:Date.now(),rm:1,nr,du:[],L,ph:[],c:b.c,m:b.c==='g'?R.filter(m=>m[0]>s):[],s:b.c==='g'&&R.length?R[R.length-1][0]:s}};
  qchOpen();await T(()=>!E('mg').hidden,'ไม่มีปุ่มรวมเรื่อง');E('mg').firstChild.click();const it=x=>document.querySelector('#qc-li [data-qs="'+x+'"].it');it('a').click();if(!E('lk').disabled)return 'error: เลือกเรื่องเดียวแล้วรวมได้';if(document.querySelectorAll('#qc-li .qnr').length!==2)return 'error: คำแนะนำเรื่องใกล้กันผิด';document.querySelector('#qc-li .qnr [data-qs]').click();if(E('lk').disabled||it('b').getAttribute('aria-checked')!=='true')return 'error: ปุ่มเลือกเพิ่มไม่ทำงาน';E('lx').value='ไฟ <i>เขา';E('lk').click();await T(()=>QCV.c.id==='g'&&!E('mm').hidden&&/ห้องเหตุการณ์/.test(E('cs').textContent),'รวมแล้วไม่เปิดห้อง');
  if(document.querySelectorAll('#qc-li .qge .it').length!==1||document.querySelector('#qc-l .it i,#qc-ct i,#qc-mm b'))return 'error: กล่องเหตุการณ์ผิด/ไม่ผ่าน esc';if(document.querySelectorAll('#qc-mm [data-qw]').length!==2||E('to').options.length!==3)return 'error: สมาชิกห้องไม่ครบ';const nb=document.querySelector('#qc-li .qnr [data-qj]');if(!nb)return 'error: ไม่แนะนำเรื่องใกล้ห้อง';await T(()=>!QCV.bz,'ค้าง');nb.click();await T(()=>document.querySelectorAll('#qc-mm [data-qw]').length===3,'รวมเพิ่มจากคำแนะนำไม่ได้');
  await T(()=>!QCV.bz,'ค้าง');E('ci').value='ถอยก่อน';document.querySelector('#qc-c form').requestSubmit();await T(()=>/รับทราบ 1 จาก 3 คน/.test(E('cm').textContent)&&/ยังไม่ตอบ: วิชัย/.test(E('cm').textContent),'คำสั่งไม่แสดงจำนวนรับทราบ');await T(()=>!QCV.bz,'ค้าง');E('to').value='b';E('to').onchange();E('ci').value='เฉพาะวิชัย';document.querySelector('#qc-c form').requestSubmit();await T(()=>/คำสั่งถึง วิชัย คนเดียว/.test(E('cm').textContent)&&B.some(b=>b.to==='b'),'ส่งเฉพาะคนไม่ได้');E('to').value='';
  document.querySelector('#qc-mm .ad').click();await T(()=>document.querySelector('#qc-mb [data-m="out|d"]'),'กล่องเพิ่ม/แยกคนไม่ขึ้น');await T(()=>!QCV.bz,'ค้าง');document.querySelector('#qc-mb [data-m="out|d"]').click();await T(()=>document.querySelectorAll('#qc-mm [data-qw]').length===2,'แยกคนไม่ได้');closeModal();E('cg').click();if(document.documentElement.scrollWidth>innerWidth+1)return 'error: หน้ากว้างเกินจอ';await T(()=>!QCV.bz,'ค้าง');E('ca').click();await T(()=>E('cc').hidden&&L.filter(x=>x.st===2).length===3,'ปิดเหตุการณ์ไม่ได้');
  /* หน้างาน */QCV.f.o=QCV.c.o=0;qchOut();UL.me={u:'ck2',d:'สมชาย',qc:1};const F={ak:0},H=[[1,0,'สมชาย',now,'เดิม',null,null,null,0,'a',''],[2,2,'ศูนย์ 1',now,'room:ไฟ <i>เขา',null,null,null,0,'',''],[3,0,'วิชัย',now,'ของวิชัย',14.41,101.46,5,0,'b',''],[4,3,'ศูนย์ 1',now,'ถอย',null,null,null,0,'','']];qchApi=async(p,j)=>{const b=j||Object.fromEntries(new URLSearchParams(p.split('?')[1]||''));if(b.ak)F.ak=b.ak;for(const z of b.q||[]){F.g=z.g;H.push([H.length+1,0,'สมชาย',z.t,z.x,null,null,null,0,'a',''])}const s=b.ci==='a.g'?+b.s:0;return{now:Date.now(),du:1,dn:['ศูนย์ 1'],c:{id:'a',ci:'a.g',st:1,by:'ศูนย์ 1',t0:now,rf:b.rd||0,rc:0,g:{id:'g',n:'ไฟ <i>เขา',st:1,ak:F.ak,m:[['a','สมชาย',14.4,101.45,now],['b','วิชัย มั่น',14.41,101.46,now]]}},m:H.filter(m=>m[0]>s),s:H.length}};
  qchOpen();await T(()=>document.querySelector('#qc-fm .qkb'),'หน้างานไม่มีปุ่มรับทราบ');if(!/ไฟ <i>เขา/.test(document.querySelector('#qc-f .qhn').textContent)||!document.querySelector('#qc-fm .qrn')||document.querySelector('#qc-fm i:not(.qcd0)'))return 'error: หัวห้อง/ข้อความแจ้งรวมห้องผิด';if(document.querySelectorAll('#qc-fm .qmg.me').length!==1)return 'error: แยกข้อความของตัวเองกับเพื่อนผิด';if(!/วิชัย/.test((document.querySelector('.qcm')||{}).textContent))return 'error: แผนที่หน้างานไม่มีหมุดเพื่อน';if(document.querySelector('#qc-fm .qkb').getBoundingClientRect().height<44)return 'error: ปุ่มรับทราบเล็ก';document.querySelector('#qc-fm .qkb').click();await T(()=>F.ak===4&&/คุณรับทราบแล้ว/.test(E('fm').textContent),'รับทราบไม่ได้');E('fi').value='ถึงทุกคน';document.querySelector('#qc-f form').requestSubmit();await T(()=>F.g==='g'&&!QCH.q.length,'ส่งเข้าห้องไม่ได้');return ''}
 catch(e){return 'error: '+e.message}finally{closeModal();window.confirm=o.cf;if(real){QCV.f.o=QCV.c.o=0;qchOut();qchApi=real;Object.assign(QCH,{u:'',q:[],op:0,du:0,ak:0})}UL.tok=o.tok;UL.me=o.me;if(o.ls==null)localStorage.removeItem('fm-qch');else localStorage.setItem('fm-qch',o.ls);if(window.qchRen)qchRen();document.getElementById('toast').classList.remove('show','act')}})()`;
const QWCK = `(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),o={tok:UL.tok,me:UL.me,ls:localStorage.getItem('fm-qch')},T=async(f,n,ms)=>{const t=Date.now();while(Date.now()-t<(ms||6000)){if(f())return;await w(60)}throw Error(n)};let real,W=[],nc=0,old=0,ln=1;
 try{await lzJs('qc');qchOut();UL.tok='x';UL.me={u:'ck',d:'ศูนย์ 1',qc:1,dk:true};real=qchApi;qchApi=(p,j,q)=>{if(p[0]==='w'){if(old)return Promise.reject(Error('ไม่พบคำสั่ง'));if(/k=$/.test(p))return Promise.resolve({k:'k0'});return new Promise((a,b)=>{const z={p,a};W.push(z);q.sg.addEventListener('abort',()=>{z.x=1;b(Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'))})})}nc++;return Promise.resolve({now:Date.now(),rm:1,du:[],ph:[],m:[],s:0,c:'',L:[{id:'a',d:'สมชาย',tn:'',st:1,bd:'',t0:1,tu:Date.now(),la:null,lo:null,rf:0,rc:0,ln,lx:'ใหม่',lf:0,k:0,g:''}]})};
  qchTick();await T(()=>W.length===1&&QCV.c.L,'ไม่ถามค้าง');qchPick('a');await T(()=>W.length===2&&W[0].x&&/c=a/.test(W[1].p),'เปิดเรื่องแล้วไม่เริ่มถามค้างใหม่');await T(()=>!QCV.bz,'ค้าง');const n0=nc,s0=QCV.sd||0;ln=2;const t=Date.now();W[1].a({k:'k1'});await T(()=>nc>n0&&QCV.sd===s0+1,'มีข้อความใหม่แล้วไม่ถามทันที/ไม่มีเสียง',1500);await T(()=>W.length===3&&/k=k1$/.test(W[2].p),'ไม่ถามค้างต่อ',4000);
  QCV.net=0;const x=nc;await qchSync();if(nc===x)return 'error: ถามปกติถูกบล็อกระหว่างถามค้าง';old=1;W[2].a({k:'k1'});await T(()=>QCV.lw.nx>Date.now()+3e5&&!QCV.lw.ok,'Worker เก่าแล้วยังถามค้างซ้ำ',4000);UL.tok='';UL.me=null;qchTick();if(QCV.lw.b||QCV.lw.k)return 'error: ออกจากระบบแล้วยังถามค้าง';return ''}
 catch(e){return 'error: '+e.message}finally{if(real){QCV.f.o=QCV.c.o=0;qchOut();qchApi=real;Object.assign(QCH,{u:'',q:[],op:0,du:0,ak:0})}UL.tok=o.tok;UL.me=o.me;if(o.ls==null)localStorage.removeItem('fm-qch');else localStorage.setItem('fm-qch',o.ls);if(window.qchRen)qchRen();document.getElementById('toast').classList.remove('show','act')}})()`;
const QPCK = `(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),o={tok:UL.tok,me:UL.me,ap:window.AP,ut:localStorage.getItem('fm-ultk'),ue:localStorage.getItem('fm-ulme'),ls:localStorage.getItem('fm-qch')},T=async(f,n,ms)=>{const t=Date.now();while(Date.now()-t<(ms||6000)){if(f())return;await w(60)}throw Error(n)},E=i=>document.getElementById('qc-'+i);let real,B=[],S=[],bad=0,pu=1;
 try{await lzJs('qc');qchOut();QCH.np=0;UL.tok='x';UL.me={u:'ck',d:'ก',qc:1};window.AP={native:true,qc:{on:false},fcmUi(){},qcBye(){S.push('bye')},qcSet:async on=>{S.push(on);return{token:'TT'}}};real=qchApi;qchApi=async(p,j)=>{if(p==='push'){B.push(j);if(bad&&j.on)throw Error('กุญแจ Firebase ใช้ไม่ได้');return{ok:true}}return p[0]==='w'?new Promise(()=>{}):{now:Date.now(),pu,rm:1,du:p[0]==='c'?[]:0,dn:[],L:[],ph:[],c:null,m:[],s:0}};
  qchOpen();await T(()=>!E('fu').hidden,'ไม่ชวนเปิดแจ้งเตือน');const b=document.querySelector('#qc-fu [data-qa=pu]');if(b.getBoundingClientRect().height<44)return 'error: ปุ่มเปิดแจ้งเตือนเล็ก';if(document.documentElement.scrollWidth>innerWidth+1)return 'error: หน้ากว้างเกินจอ';
  bad=1;b.click();await T(()=>/กุญแจ Firebase/.test(document.getElementById('toast').textContent)&&!QCV.pb,'ล้มเหลวแล้วไม่บอกเหตุ');if(AP.qc.on||S[S.length-1]!==false||E('fu').hidden)return 'error: ล้มเหลวแล้วยังค้างว่าเปิด';bad=0;b.click();await T(()=>AP.qc.on&&E('fu').hidden&&!QCV.pb,'เปิดแจ้งเตือนไม่ได้');{const z=B[B.length-1];if(z.t!=='TT'||!z.on||!z.test)return 'error: ไม่ส่งแจ้งเตือนทดสอบตอนเปิด'}
  QCV.pr=0;const n=B.length;qchTick();await T(()=>B.length===n+1&&!QCV.pb,'เปิดแอปใหม่แล้วไม่ต่ออายุ');if(B[n].test)return 'error: ต่ออายุแล้วส่งแจ้งเตือนซ้ำ';qchTick();await w(150);if(B.length!==n+1)return 'error: ต่ออายุซ้ำ';await qchPu(0);if(AP.qc.on||B[B.length-1].on)return 'error: ปิดแล้วไม่ลบที่เซิร์ฟเวอร์';
  if(E('fu').hidden)return 'error: ปิดแล้วไม่ชวนอีก';pu=0;await qchSync();await T(()=>!QCV.bz&&E('fu').hidden,'เซิร์ฟเวอร์ยังไม่ตั้งค่าแต่ยังชวน');pu=1;QCV.f.o=0;UL.me={u:'ck',d:'ศ',qc:1,dk:true};qchOpen();await T(()=>!E('lu').hidden&&!QCV.bz,'ศูนย์ไม่มีคำชวน');document.querySelector('#qc-lu [data-qa=pz]').click();if(!E('lu').hidden||!JSON.parse(localStorage.getItem('fm-qch')).np)return 'error: กดไม่ต้องแล้วยังขึ้น';ulBye();if(S[S.length-1]!=='bye'||UL.tok||UL.me)return 'error: ออกจากระบบแล้วไม่ปิดแจ้งเตือน';UL.tok='x';UL.me={u:'ck',d:'ก',qc:1};QCV.c.o=0;qchGoto('me');if(E('f').hidden)return 'error: แตะแจ้งเตือนแล้วแชทไม่เปิด';return ''}
 catch(e){return 'error: '+e.message}finally{if(real){QCV.f.o=QCV.c.o=0;qchOut();qchApi=real;Object.assign(QCH,{u:'',q:[],op:0,du:0,ak:0,np:0});QCV.pu=0;QCV.pb=0}if(o.ap===undefined)delete window.AP;else window.AP=o.ap;for(const[k,v]of[['fm-ultk',o.ut],['fm-ulme',o.ue]])if(v!=null)localStorage.setItem(k,v);UL.tok=o.tok;UL.me=o.me;if(o.ls==null)localStorage.removeItem('fm-qch');else localStorage.setItem('fm-qch',o.ls);if(window.qchRen)qchRen();document.getElementById('toast').classList.remove('show','act')}})()`;
const SPCK = `(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),o={tok:UL.tok,me:UL.me,cf:window.confirm,tk:localStorage.getItem('fm-ultk'),lp:LOC.p,lq:LOC.q},T=async(f,n)=>{const t=Date.now();while(Date.now()-t<8000){if(f())return;await w(80)}throw Error(n)},I=[],S={off:0},now=Date.now(),M={id:'m2',n:'ภาพ',c:'ABC234',t0:now,x:now+36e5,la:null,lo:null,d:'ก',own:true};let real;
 try{await lzJs('sqd');await lzJs('qc');UL.tok='x';UL.me={u:'ck',d:'ผู้ทดสอบ'};localStorage.setItem('fm-ultk','"x"');window.confirm=()=>true;const c=document.createElement('canvas');c.width=900;c.height=600;c.getContext('2d').fillRect(0,0,900,600);const J=c.toDataURL('image/jpeg').split(',')[1];real=sqdApi;sqdApi=async(p,q)=>{if(S.off)throw Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');if(!p)return{list:[]};if(p==='/m2/end')return{ok:true};if(p.startsWith('/m2/pic/'))return{b:J};if(p==='/m2/pic'){const z=q.json;if(!I.some(i=>i.k===z.k))I.push(z);return{ok:true}}return{now:Date.now(),m:M,me:'me',mem:[{h:'me',d:'ผู้ทดสอบ',tn:'ทีม <i>1',sh:0,t:Date.now()}],p:[],s:0,i:I.map((z,n)=>[n+1,'me',z.t,z.la??null,z.lo??null,z.ac??null,z.x||'',z.p?1:0])}};
  SQV.op=1;SQV.mn=0;sqdUI();sqdE().hidden=false;await sqdEnter(M);const B=q=>document.querySelector('#sqd [data-sp='+q+']');await T(()=>!B('pl').hidden,'ไม่มีปุ่ม +');if(B('pl').getBoundingClientRect().height<44)return 'error: ปุ่ม + เล็ก';LOC.p=[101.45,14.4,8];LOC.q={coords:{longitude:101.45,latitude:14.4,accuracy:8},timestamp:Date.now()};B('pl').click();if(!B('ph').getClientRects().length||!B('pt').getClientRects().length)return 'error: เมนู + ไม่เปิด';if(innerWidth<768&&matchMedia('(pointer:coarse)').matches&&!B('cam').getClientRects().length)return 'error: มือถือไม่มีปุ่มถ่ายภาพ';
  document.getElementById('sqd-ct').value='แนวไฟ <b>';S.off=1;window.qchUse('ph',z=>0);await sqdPlus('ph');const fi=document.getElementById('qc-ff'),bl=await new Promise(r=>c.toBlob(r,'image/jpeg')),dt=new DataTransfer();dt.items.add(new File([bl],'a.jpg',{type:'image/jpeg'}));fi.files=dt.files;fi.dispatchEvent(new Event('change'));await T(()=>JSON.parse(localStorage.getItem('fm-sqdp')||'{"q":[]}').q.length===1&&/รอส่งภาพ/.test(document.getElementById('sqd-p').textContent),'ไม่มีสัญญาณแล้วภาพไม่เข้าคิว');await T(()=>!SQV.pb,'ค้าง');S.off=0;await sqdSync();await T(()=>I.length===1&&!localStorage.getItem('fm-sqdp')&&SQV.I.length===1,'สัญญาณกลับแล้วภาพไม่ส่ง');if(I[0].x!=='แนวไฟ <b>'||I[0].la!==14.4)return 'error: ข้อความ/พิกัดไม่ติดไปกับภาพ';
  await T(()=>document.querySelector('.qcf img')&&document.querySelector('#sqd-g img'),'ไม่มีภาพย่อบนแผนที่/ในรายการ');if(document.querySelector('#sqd-g .sqv b b,#sqd-g .sqv i'))return 'error: ไม่ผ่าน esc';document.querySelector('.qcf').click();await T(()=>{const i=document.querySelector('#qc-big img');return i&&i.naturalWidth===900},'แตะภาพย่อแล้วไม่ขยาย');closeModal();await sqdPlus('pt');if(document.getElementById('qc-p').hidden||sqdE().getClientRects().length)return 'error: โหมดเลือกตำแหน่งไม่เปิด';map.fire('click',{lngLat:maplibregl.LngLat.convert([101.5,14.45]),point:map.project([101.5,14.45]),originalEvent:{target:map.getCanvas()}});document.getElementById('qc-px').value='จุดนัด';document.getElementById('qc-po').click();await T(()=>I.length===2&&document.querySelector('.qct:not(.qpp)'),'ส่งจุดที่เลือกไม่ได้');if(I[1].p||I[1].x!=='จุดนัด')return 'error: จุดที่เลือกผิด';await sqdEnd();if(document.querySelector('.qcf,.qct')||SQD.m)return 'error: จบแล้วหมุดภาพยังค้าง';return ''}
 catch(e){return 'error: '+e.message}finally{if(SQD.m)sqdClear();if(real)sqdApi=real;SQV.op=0;if(sqdE())sqdE().hidden=true;window.confirm=o.cf;UL.tok=o.tok;UL.me=o.me;LOC.p=o.lp;LOC.q=o.lq;localStorage.removeItem('fm-sqdp');if(o.tk==null)localStorage.removeItem('fm-ultk');else localStorage.setItem('fm-ultk',o.tk);closeModal();if(window.qchPins)qchPins();document.getElementById('toast').classList.remove('show','act')}})()`;
const DESK = [
  ['กรอบ 375 ม. + จุดตัวอย่าง + ชื่อดาวเทียมเต็ม', HPCK],
  ['จุดใน ขสป.ดงใหญ่: ขึ้นแผนที่ ไม่นับสถิติ', DYCK],
  ['ตรวจสไตล์แผนที่โดยไม่คัดลอกชั้น (mlFast)', MLCK],
  ['เมนูบัญชีและระบบ (AC)', ACCK], ['แชทหน้างาน–ศูนย์ (QC, API จำลอง)', QCCK], ['ห้องเหตุการณ์ในแชท (QC, API จำลอง)', QRCK], ['แชท: ถามค้างรอข้อความใหม่ (QC, API จำลอง)', QWCK], ['แชท: เปิดแจ้งเตือนในแอป Android (QC, แอปจำลอง)', QPCK], ['ติดตามทีม: ปุ่ม + ภาพ/ตำแหน่ง (SQD, API จำลอง)', SPCK],
  ['ปุ่มเข้าโหมดภาคสนามซ่อนบนจอใหญ่ (FZ)', `(()=>document.body.classList.contains('fzen')?'error: ปุ่มเข้าโหมดภาคสนามขึ้นบนจอเดสก์ท็อป':'')()`],
  ['แท็บแผงขวา: เปิดแผงชั้นข้อมูล', `C('rcol')`], ['  ซ่อนแผงชั้นข้อมูล', `C('rcol')`], ['กล่องอายุจุด: ซ่อน', `C('hlg')`], ['  แสดง', `C('hlg')`],
  ['การ์ดสถิติย้อนหลัง', `C('bStat')`], ['  แท็บการดับไฟป่า', `Q('#h-tab [data-v="xt"]')`], ['  ตารางการดับไฟ', `C('x-tbl')`], ['  ปิดตาราง', `C('md-x',1)`], ['  Excel แบบ อส. (F1)', `C('x-xls')`], ['  แถวที่ควรตรวจพิกัด (C4)', `C('x-chk')`], ['  ย้อนดูการดับไฟป่า', `C('x-pb')`], ['  เล่น', `C('pb-p')`], ['  หยุด', `C('pb-p')`], ['  เฟรมการดับไฟ', `/ดับไฟวันนั้น/.test(document.getElementById('pb-d').textContent)&&/การดับไฟ/.test(document.getElementById('pb-h').textContent)?'':'แผงเล่นย้อนไม่แสดงเฟรมการดับไฟ: '+document.getElementById('pb-d').textContent.slice(0,80)`], ['  ปิดแผงเล่นย้อน', `C('pb-x',1)`], ['  CSV/รายงานการดับไฟ (lz-hx)', `(async()=>{await lzJs('hx');return /lzCall/.test(String(window.xtCSV))||/lzCall/.test(String(window.buildXReport))?'xtCSV/buildXReport ไม่ถูกแทนสตับหลังโหลด lz-hx':''})()`], ['  แท็บจุดความร้อน', `Q('#h-tab [data-v="hs"]')`], ['  ตารางสถิติ', `C('h-tbl')`], ['  ปิดตาราง', `C('md-x',1)`], ['  นำเข้าไฟล์จุดความร้อน', `C('h-imp')`], ['  ปิดหน้านำเข้า', `C('md-x',1)`], ['  ซ่อนจุดพื้นที่เฝ้าระวังพิเศษ', `C('h-wa')`], ['  แสดงจุดพื้นที่เฝ้าระวังพิเศษ', `C('h-wa')`], ['  แท็บทุกดาวเทียม', `Q('#h-tab [data-v="ha"]')`], ['  ตารางทุกดาวเทียม', `C('h-tbl')`], ['  ปิดตาราง', `C('md-x',1)`], ['  รายงานประจำเดือน (F3)', `(async()=>{const b=document.getElementById('h-mrep');if(!b)return 'ไม่พบ #h-mrep';b.click();const B=()=>document.getElementById('md-b').textContent;for(let k=0;k<40&&/กำลังโหลด/.test(B());k++)await new Promise(r=>setTimeout(r,250));return document.querySelector('#md-b table.dt a[href*="reports/"]')||/ยังไม่มีรายงาน/.test(B())?'':'รายการรายงานประจำเดือนไม่ขึ้น: '+B().slice(0,80)})()`], ['  ปิด', `C('md-x',1)`], ['  ปิดการ์ดสถิติ', `C('h-x',1)`],
  ['ไฟป่าที่ตรวจพบ (FD)', `C('bFd')`], ['  ปีงบก่อน', FDFY], ['  พื้นที่เสียหาย (ไร่)', `Q('#fd-w [data-w="a"]')`], ['  แท็บพื้นที่อนุรักษ์', `Q('#fd-tb [data-t="ar"]')`], ['  ปุ่มบันทึกการดับไฟป่า + ที่มา: แบบรับแจ้งเหตุ', FDSRC], ['  รายงานจากกลุ่ม LINE รอตรวจ', LQCK], ['  ตาราง/CSV/ภาพ/รายงานไฟป่า', FDOUT], ['  ปิดการ์ด', `C('bFd')`],
  ['พื้นที่เผาไหม้ (BZ)', `(()=>{window.__bz0=S.burn;return __ck.C('bBn')})()`], ['  รอตัวเลข + ชั้นเปิด', BZWAIT], ['  แท็บแยกข้อมูล + ชิปย่อย', BZTB], ['  ตาราง/CSV/ภาพ/รายงานพื้นที่เผาไหม้', BZOUT], ['  แท็บสถานีฯ', `Q('#bz-tb [data-t="st"]')`], ['  ปีงบก่อน', `(()=>{const s=document.getElementById('bz-fys');if(!s||s.options.length<2)return 'ไม่พบตัวเลือกปีงบ';s.value=s.options[1].value;s.dispatchEvent(new Event('change'));return ''})()`], ['  รอตัวเลขปีงบก่อน', BZWAIT], ['  ปิดการ์ด คืนค่าชั้น', BZX],
  ['พื้นที่เฝ้าระวังพิเศษ', `C('bWch')`], ['  ตาราง จปร.', `C('w-tbl')`], ['  ปิดตาราง', `C('md-x',1)`], ['  ปิด', `C('bWch')`],
  ['ย้อนดูการลามของไฟ (ปีงบนี้)', `C('bPlay')`], ['  90 วันล่าสุด', `Q('#pb-w [data-v="90"]')`], ['  ×0.5', `Q('#pb-sp [data-v="0.5"]')`], ['  เล่น', `C('pb-p')`], ['  หยุด', `C('pb-p')`], ['  1 วัน (รายชั่วโมง)', `Q('#pb-w [data-v="1"]')`], ['  สถิติย้อนหลัง', `C('pb-m')`], ['  เล่น', `C('pb-p')`], ['  หยุด', `C('pb-p')`], ['  ปิด', `C('pb-x',1)`], ['  ปิดการ์ดสถิติ', `C('h-x',1)`],
  ['ตารางจุดความร้อน', `C('p-tbl')`], ['  ปีงบย้อนหลัง (ทุกดาวเทียม)', `(()=>{const y=document.getElementById('dt-y');if(!y||y.options.length<2)return 'ไม่พบตัวเลือกปีงบย้อนหลัง';y.value=y.options[1].value;y.dispatchEvent(new Event('change'));return ''})()`], ['  ตัวกรองหัวตาราง + กดแถวแล้วจุดขึ้นแผนที่ (TH)', THCK], ['  ปิดตาราง', `C('md-x',1)`],
  ['แผงชั้นข้อมูล', `C('bLay')`], ['  แผนที่โทนมืด: เงาภูเขา + เส้นชั้นความสูง', DCTK], ['  โหมดมืด เปิด/ปิด', DMO], ['  ภาพเมฆ Himawari-9', `Q('.sw[data-k="him"]')`], ['  ยอดเมฆ', `Q('#hmseg [data-v="ct"]')`], ['  เล่นภาพ', `C('hm-pl')`], ['  หยุด', `C('hm-pl')`], ['  อินฟราเรด', `Q('#hmseg [data-v="ir"]')`], ['  เรดาร์ฝน กรมอุตุฯ (เปิดคู่กับเมฆ)', `Q('.sw[data-k="rad"]')`], ['  เล่นเรดาร์', `C('rd-pl')`], ['  หยุดเรดาร์', `C('rd-pl')`], ['  ปิดภาพเมฆดาวเทียม', `Q('.sw[data-k="him"]')`], ['  ปิดเรดาร์ฝน', `Q('.sw[data-k="rad"]')`], ['  เรดาร์ฝน Longdo + ซ่อนแถวเมื่อไม่มีภาพ (คำตอบจำลอง)', RDCK], ['  สภาพอากาศแบบจำลอง', `Q('.sw[data-k="wx"]')`], ['  ลม', `Q('#wxseg [data-v="ws"]')`], ['  ชั่วโมงถัดไป', `C('wx-nx')`], ['  ปิดเส้นลม', `Q('.sw[data-k="wxw"]')`], ['  อุณหภูมิ', `Q('#wxseg [data-v="t"]')`], ['  เปิดเส้นลม', `Q('.sw[data-k="wxw"]')`], ['  ปิดสภาพอากาศแบบจำลอง', `Q('.sw[data-k="wx"]')`], ['  ฝุ่น PM2.5', `Q('.sw[data-k="pm"]')`], ['  วันพรุ่งนี้ (CAMS)', `Q('#cm-dc .chip:nth-child(3)')`], ['  เล่น (CAMS)', `C('cm-pl')`], ['  หยุด (CAMS)', `C('cm-pl')`], ['  ตอนนี้ (CAMS)', `C('cm-0')`], ['  ปิดแบบจำลอง CAMS', `Q('.sw[data-k="pmc"]')`], ['  ปิดสถานี', `Q('.sw[data-k="pmst"]')`], ['  เปิดสถานี', `Q('.sw[data-k="pmst"]')`], ['  เปิดแบบจำลอง CAMS', `Q('.sw[data-k="pmc"]')`], ['  ปิดฝุ่น PM2.5', `Q('.sw[data-k="pm"]')`], ['  อัตราการระบายอากาศ', `Q('.sw[data-k="vr"]')`], ['  วันถัดไป (GFS)', `Q('#vr-dc [data-i="3"]')`], ['  สูงสุดของวัน', `Q('#vr-gm [data-v="max"]')`], ['  เลื่อนแถบรายชั่วโมง', `(()=>{const r=document.getElementById('vr-gr');if(!r)return 'ไม่พบแถบ';r.value=+r.value+5;r.dispatchEvent(new Event('input'));return ''})()`], ['  ชั่วโมงถัดไป', `C('vr-gn')`], ['  ชั่วโมงก่อนหน้า', `C('vr-gp')`], ['  เฉลี่ยทั้งวัน', `Q('#vr-gm [data-v="mean"]')`], ['  วันนี้', `C('vr-g0')`], ['  ปิดระบายอากาศ', `Q('.sw[data-k="vr"]')`], ['  พื้นที่เสี่ยงไฟป่า (F2)', `Q('.sw[data-k="rk"]')`], ['  รอตารางพื้นที่เสี่ยง', `(async()=>{for(let k=0;k<40&&!document.querySelector('#rk-tb table')&&!/ไม่ได้|ไม่มีข้อมูล/.test(document.getElementById('rk-n').textContent);k++)await new Promise(r=>setTimeout(r,250));return document.querySelector('#rk-tb tr[data-i]')&&map.getLayer('rk-f')?'':'ตาราง/ชั้นพื้นที่เสี่ยงไม่ขึ้น (ไม่มี risk.json?): '+document.getElementById('rk-n').textContent.slice(0,80)})()`], ['  แปลงสถานีฯ', `Q('#rk-u [data-v="st"]')`], ['  พรุ่งนี้', `Q('#rk-dc [data-i="1"]')`], ['  แตะแถวแรก', `Q('#rk-tb tr[data-i="0"]')`], ['  ตำบล', `Q('#rk-u [data-v="tm"]')`], ['  ปิดพื้นที่เสี่ยง', `Q('.sw[data-k="rk"]')`], ['  ดัชนีอันตรายไฟป่า FWI', `Q('.sw[data-k="fwi"]')`], ['  วันพยากรณ์ (FWI)', `Q('#fwi-dc .chip.fc')`], ['  ดัชนี FFMC', `Q('#fwi-v [data-v="FFMC"]')`], ['  วันของรอบ (FWI)', `Q('#fwi-dc .chip:not(.fc)')`], ['  เลือกวันจากตาราง', `Q('#fwi-pt [data-i="0"]')`], ['  ดัชนี FWI', `Q('#fwi-v [data-v="FWI"]')`], ['  ปิดดัชนี FWI', `Q('.sw[data-k="fwi"]')`], ['  วันแล้งต่อเนื่อง CDD', `Q('.sw[data-k="kdd"]')`], ['  รอตาราง CDD', `(async()=>{for(let k=0;k<40&&!document.querySelector('#kd-ar .n')&&!/ไม่ได้/.test((document.getElementById('kd-dv')||{}).textContent||'');k++)await new Promise(r=>setTimeout(r,250));return document.querySelector('#kd-ar .n')&&map.getLayer('kd-f')?'':'ตาราง/ชั้นวันแล้งต่อเนื่องไม่ขึ้น (ไม่มี data/cdd?): '+((document.getElementById('kd-dv')||{}).textContent||'').slice(0,80)})()`], ['  เลือกวันแรก (CDD)', `Q('#kd-dc .chip')`], ['  แตะหัววัน (CDD)', `Q('#kd-ar .h[data-d]')`], ['  ปิดวันแล้งต่อเนื่อง', `Q('.sw[data-k="kdd"]')`], ['  ความแห้งของพืช NDMI (lz-nd)', `Q('.sw[data-k="ndmi"]')`], ['  รอข้อมูล NDMI', `(async()=>{const t=()=>(document.getElementById('nd-a')||{}).textContent||'';for(let k=0;k<40&&!document.querySelector('#nd-a .fub')&&!/ไม่สำเร็จ/.test(t());k++)await new Promise(r=>setTimeout(r,250));if(/HTTP 404/.test(t()))return '';/* ยังไม่เคยรัน workflow ndmi */return document.querySelector('#nd-a .fub')&&map.getLayer('nd-r')&&!document.getElementById('ndbox').hidden&&document.querySelectorAll('#nd-lg i').length===5?'':'กล่อง/ชั้นความแห้งของพืชไม่ขึ้น: '+t().slice(0,80)})()`], ['  เทียบค่าปกติ (NDMI)', `(async()=>{const b=document.querySelector('#nd-md [data-v="a"]');if(!b)return 'ไม่มีปุ่มเทียบค่าปกติ';if(b.disabled||!document.querySelector('#nd-a .fub'))return '';b.click();for(let k=0;k<20&&!/แห้งกว่าปกติ/.test(document.getElementById('nd-a').textContent);k++)await new Promise(r=>setTimeout(r,100));return b.classList.contains('on')&&/แห้งกว่าปกติ/.test(document.getElementById('nd-a').textContent)?'':'สลับเป็นเทียบค่าปกติไม่ได้'})()`], ['  ปิดความแห้งของพืช', `Q('.sw[data-k="ndmi"]')`], ['  เวลาเข้าถึงจากหน่วย/ฐาน (lz-ax)', `Q('.sw[data-k="axs"]')`], ['  รอข้อมูลเวลาเข้าถึง', `(async()=>{const t=()=>(document.getElementById('ax-a')||{}).textContent||'';for(let k=0;k<40&&!document.querySelector('#ax-a .fub')&&!/ไม่สำเร็จ/.test(t());k++)await new Promise(r=>setTimeout(r,250));return document.querySelector('#ax-a .fub')&&map.getLayer('ax-r')?'':'ไม่มีสรุปเวลาเข้าถึง: '+t().slice(0,80)})()`], ['  ปิดเวลาเข้าถึง', `Q('.sw[data-k="axs"]')`], ['  อุณหภูมิผิวดิน/ความชื้นดิน (lz-lm)', `Q('.sw[data-k="lsm"]')`], ['  รอข้อมูลผิวดิน (NASA GIBS)', `(async()=>{const t=()=>(document.getElementById('lm-a')||{}).textContent||'';for(let k=0;k<120&&!/ช่วง 10–90%|เฉลี่ยในกลุ่มป่า|ไม่สำเร็จ|ไม่มีค่า|ไม่มีภาพ/.test(t());k++)await new Promise(r=>setTimeout(r,250));/* ต้นทางภายนอก: ล้ม = แสดงข้อความไทย ถือว่าผ่าน */return /ช่วง 10–90%|เฉลี่ยในกลุ่มป่า|ไม่สำเร็จ|ไม่มีค่า|ไม่มีภาพ/.test(t())?'':'กล่องผิวดินค้าง: '+t().slice(0,80)})()`], ['  ดัชนีน้ำในดิน SWI (ไม่มีข้อมูล = ปุ่มต้องซ่อน)', LMSWI], ['  ปิดอุณหภูมิผิวดิน/ความชื้นดิน', `Q('.sw[data-k="lsm"]')`], ['  ปริมาณน้ำในอ่างเก็บน้ำ', `Q('.sw[data-k="rsv"]')`], ['  รอจุดอ่าง + แตะจุด (lz-rw, ป๊อปอัป + กราฟย้อนหลัง)', `(async()=>{for(let k=0;k<40&&!(window.RWM&&RWM.length);k++)await new Promise(r=>setTimeout(r,250));if(!(window.RWM&&RWM.length>=20))return 'จุดอ่างเก็บน้ำไม่ขึ้น (ไม่มี data/rsv?): '+(window.RWM?RWM.length:'ไม่มี RWM');RWM[0].getElement().click();for(let k=0;k<40&&!document.querySelector('.maplibregl-popup-content svg polyline');k++)await new Promise(r=>setTimeout(r,250));const p=document.querySelector('.maplibregl-popup-content');const t=p?p.textContent:'';document.querySelector('.maplibregl-popup-close-button')?.click();return /ล้าน ลบ\\.ม\\./.test(t)&&/กรมชลประทาน/.test(t)?(p.querySelector('svg polyline')?'':'ป๊อปอัปอ่างไม่มีกราฟย้อนหลัง (hist.json?)'):'ป๊อปอัปอ่างเก็บน้ำไม่ขึ้น: '+t.slice(0,80)})()`], ['  ปิดอ่างเก็บน้ำ', `Q('.sw[data-k="rsv"]')`], ['  แหล่งน้ำในป่า (lz-rw)', `Q('.sw[data-k="wqd"]')`], ['  รอชั้นแหล่งน้ำ + คำอธิบายสี + ป๊อปอัป', `(async()=>{for(let k=0;k<40&&!(window.WQJ&&map.getLayer('wq-p'));k++)await new Promise(r=>setTimeout(r,250));if(!map.getLayer('wq-p')||map.getLayoutProperty('wq-p','visibility')!=='visible')return 'ชั้นแหล่งน้ำไม่ขึ้น (data/wpond?)';const t=document.getElementById('wq-lg').textContent;return /ยังไม่ตรวจภาคสนาม/.test(t)&&/มีน้ำช่วงแล้งครบ 3 ปี \\d/.test(t)?'':'คำอธิบายแหล่งน้ำผิด: '+t.slice(0,80)})()`], ['  ปิดแหล่งน้ำในป่า', `Q('.sw[data-k="wqd"]')`], ['  ระดับน้ำในแม่น้ำ', `Q('.sw[data-k="rvr"]')`], ['  รอจุดสถานี + แตะจุด (lz-rw, ป๊อปอัป + กราฟย้อนหลัง)', `(async()=>{for(let k=0;k<40&&!(window.RLM&&RLM.length);k++)await new Promise(r=>setTimeout(r,250));if(!(window.RLM&&RLM.length>=10))return 'จุดระดับน้ำในแม่น้ำไม่ขึ้น (ไม่มี data/rvr?): '+(window.RLM?RLM.length:'ไม่มี RLM');RLM.find(m=>m.getElement().dataset.id[0]==='T').getElement().click();for(let k=0;k<40&&!document.querySelector('.maplibregl-popup-content svg polyline');k++)await new Promise(r=>setTimeout(r,250));const p=document.querySelector('.maplibregl-popup-content');const t=p?p.textContent:'';document.querySelector('.maplibregl-popup-close-button')?.click();return /ม\\.รทก\\./.test(t)&&/ThaiWater/.test(t)?(p.querySelector('svg polyline')?'':'ป๊อปอัประดับน้ำไม่มีกราฟย้อนหลัง (hist.json?)'):'ป๊อปอัประดับน้ำไม่ขึ้น: '+t.slice(0,80)})()`], ['  ปิดระดับน้ำในแม่น้ำ', `Q('.sw[data-k="rvr"]')`], ['  สถานีเตือนภัยน้ำป่า (แยกเมนู)', `Q('.sw[data-k="rve"]')`], ['  แตะจุดเตือนภัยน้ำป่า กรมทรัพยากรน้ำ (EWS) · จุด ThaiWater ต้องซ่อน', `(async()=>{const m=RLM.find(m=>m.getElement().dataset.id[0]==='E');if(!m)return 'ไม่มีจุด EWS ในชั้นระดับน้ำ (sync_rvr ดึง EWS ไม่ได้?)';const vis=k=>RLM.filter(m=>m.getElement().dataset.id[0]===k&&m.getElement().style.display!=='none').length;if(!vis('E')||vis('T'))return 'สวิตช์แยกไม่ทำงาน: แสดง E '+vis('E')+' T '+vis('T');m.getElement().click();await new Promise(r=>setTimeout(r,500));const p=document.querySelector('.maplibregl-popup-content');const t=p?p.textContent:'';document.querySelector('.maplibregl-popup-close-button')?.click();return /สถานะเตือนภัยน้ำป่า/.test(t)&&/กรมทรัพยากรน้ำ/.test(t)?'':'ป๊อปอัป EWS ไม่ขึ้น: '+t.slice(0,80)})()`], ['  ปิดสถานีเตือนภัยน้ำป่า', `Q('.sw[data-k="rve"]')`], ['  แม่น้ำ ลำน้ำ (lz-rw)', `Q('.sw[data-k="strm"]')`], ['  รอเส้น ThaiWater + ทางน้ำถึงทะเล', `(async()=>{for(let k=0;k<60&&!(map.getLayer('twr-f')&&map.querySourceFeatures(map.getLayer('twr-f').source).length);k++)await new Promise(r=>setTimeout(r,250));return map.getLayer('twr-f')&&map.getLayoutProperty('twr-f','visibility')==='visible'&&map.querySourceFeatures(map.getLayer('twr-f').source).length?'':'ชั้นแม่น้ำ ลำน้ำ ThaiWater ไม่ขึ้น (data/twriv?)'})()`], ['  ตัวเลือก: ปิดทางน้ำถึงทะเล', `Q('#rvseg [data-v="sea"]')`], ['  ทางน้ำถึงทะเลซ่อน', `(()=>map.getLayoutProperty('twr-f','visibility')==='none'&&document.getElementById('tw-fit').hidden&&map.getLayoutProperty('twr-t','visibility')==='visible'?'':'ตัวเลือกทางน้ำถึงทะเลไม่ซ่อนชั้น')()`], ['  ตัวเลือก: เปิดทางน้ำถึงทะเล', `Q('#rvseg [data-v="sea"]')`], ['  ดูทั้งเส้นทางถึงทะเล', `C('tw-fit')`], ['  ปิดแม่น้ำ ลำน้ำ', `Q('.sw[data-k="strm"]')`], ['  ลุ่มน้ำ (lz-rw)', `Q('.sw[data-k="lvn"]')`], ['  รอชั้นลุ่มน้ำ', `(async()=>{for(let k=0;k<60&&!(map.getLayer('lvn-f')&&document.querySelector('#lvseg button'));k++)await new Promise(r=>setTimeout(r,250));return map.getLayer('lvn-f')&&map.getLayoutProperty('lvn-f','visibility')==='visible'?'':'ชั้นลุ่มน้ำไม่ขึ้น (data/basin?)'})()`], ['  ลุ่มน้ำหลัก', `Q('#lvseg [data-v="m"]')`], ['  กรองลุ่มน้ำหลัก', `JSON.stringify(map.getFilter('lvn-f')).includes('"m"')?'':'ตัวกรองลุ่มน้ำหลักไม่เปลี่ยน'`], ['  กลับลุ่มน้ำสาขา', `Q('#lvseg [data-v="s"]')`], ['  ไฟรายลุ่มน้ำ: ยอดรวมทุกปีงบเท่าสถิติย้อนหลัง', `(async()=>{const W=f=>(async()=>{for(let k=0;k<60&&!f();k++)await new Promise(r=>setTimeout(r,250));return f()})();if(!await W(()=>document.querySelector('#lv-tb table')&&LVB))return 'ตารางไฟรายลุ่มน้ำไม่ขึ้น';if(LVB.err)return 'โหลด data/burn/basin.json ไม่ได้';const Y=lvYrs(),e=[];for(const F of Y)for(const l of ['m','s']){const n=Object.values(lvHs(l,F)).reduce((a,b)=>a+b,0),r=F===Y[0]?fyPts(false).length:fyCum(F)[365];if(n!==r)e.push(l+F+' '+n+'/'+r)}if(e.length)return 'ยอดไม่ตรง '+e.join(', ');const s=document.getElementById('lv-fy');s.value=Y[1];s.dispatchEvent(new Event('change'));const t=document.getElementById('lv-th').textContent,w=nf(fyCum(Y[1])[365]);return t===w?'':'เลือกปีงบแล้วรวม '+t+' ≠ '+w})()`], ['  ปิดลุ่มน้ำ', `Q('.sw[data-k="lvn"]')`], ['  ชั้นลุ่มน้ำซ่อน', `map.getLayoutProperty('lvn-f','visibility')==='none'&&document.getElementById('lvbox').hidden?'':'ปิดลุ่มน้ำแล้วยังแสดง'`], ['  ฐานปฏิบัติการป้องกันรักษาป่า (lz-rw)', `Q('.sw[data-k="fbs"]')`], ['  รอจุดฐาน', `(async()=>{for(let k=0;k<40&&!(window.FBM&&FBM.length);k++)await new Promise(r=>setTimeout(r,250));return window.FBM&&FBM.length?'':'จุดฐานปฏิบัติการไม่ขึ้น (fbLoad ใน lz-rw)'})()`], ['  ปิดฐานปฏิบัติการ', `Q('.sw[data-k="fbs"]')`], ['  ลานจอดเฮลิคอปเตอร์ (lz-rw)', `Q('.sw[data-k="hlp"]')`], ['  รอจุดลานจอด', `(async()=>{for(let k=0;k<40&&!(window.HPM&&HPM.length);k++)await new Promise(r=>setTimeout(r,250));return window.HPM&&HPM.length?'':'จุดลานจอดเฮลิคอปเตอร์ไม่ขึ้น (hpLoad ใน lz-rw)'})()`], ['  ปิดลานจอด', `Q('.sw[data-k="hlp"]')`], ['  สถานีตรวจอากาศ กรมอุตุฯ', `Q('.sw[data-k="tmd"]')`], ['  ความชื้น (กรมอุตุฯ)', `Q('#tmseg [data-v="rh"]')`], ['  ลม (กรมอุตุฯ)', `Q('#tmseg [data-v="ws"]')`], ['  ลูกศรลม (tmd-a)', TMARR], ['  ฝน 7 วัน (กรมอุตุฯ)', `Q('#tmseg [data-v="r7"]')`], ['  แตะสถานีในตาราง', `Q('#tm-ar [data-tm]')`], ['  อุณหภูมิ (กรมอุตุฯ)', `Q('#tmseg [data-v="t"]')`], ['  ปิดสถานีกรมอุตุฯ', `Q('.sw[data-k="tmd"]')`],
  ['  กองจุดความร้อนรายวัน', `Q('.sw[data-k="hcl"]')`], ['  กองรวม + จุดเริ่มต้นไฟ', `Q('.sw[data-k="hgp"]')`], ['  ปีงบ 2563 (รอ "กำลังคำนวณ…" หาย — Worker B2)', HC2563], ['  fallback บน main thread ให้ค่าเท่ากัน', HCSYNC], ['  ปิดกองรวม', `Q('.sw[data-k="hgp"]')`], ['  ปิดกองรายวัน', `Q('.sw[data-k="hcl"]')`],
  ['  พื้นที่เผาไหม้', `Q('.sw[data-k="burn"]')`], ['  รอตัวเลขพื้นที่เผาไหม้ (Worker B2)', BNWAIT], ['  ไทล์/จุดความร้อนใกล้รอยเผา Worker = main thread', BNTILE], ['  ปิดพื้นที่เผาไหม้', `Q('.sw[data-k="burn"]')`], ['  พื้นที่เผาซ้ำซาก', `Q('.sw[data-k="rep"]')`], ['  ไทล์เผาซ้ำซาก Worker = main thread', RPTILE], ['  ปิดพื้นที่เผาซ้ำซาก', `Q('.sw[data-k="rep"]')`], ['  ความสูงเรือนยอด', `Q('.sw[data-k="chm"]')`], ['  ตาราง/ค่าที่จุด/ไทล์ความสูงเรือนยอด', CHWAIT], ['  ปิดความสูงเรือนยอด', `Q('.sw[data-k="chm"]')`], ['  ปิดแผง', `C('xr',1)`],
  ['ข้อมูลพื้นฐาน', `C('bKnow')`], ['  ปิด', `C('kb-x',1)`],
  ['ความทึบพื้นภายใน/เส้นขอบ (FO)', FOCK], ['บันทึกภาพแผนที่ (lz-sv)', SVCK],
  ['เครื่องมือวัด', `C('bMs')`], ['  ปิด', `C('bMs')`],
  ['ชั้นข้อมูลของฉัน', `C('bUl')`], ['  นำเข้า KML ชื่อ/คำอธิบายเป็น HTML (E2)', XSS], ['  ตาราง Attribute ของชั้น (AK)', AKCK], ['  หลังบ้าน: บันทึกการใช้งาน + ออกจากระบบทุกอุปกรณ์ + 8 MB (E3, API จำลอง)', E3UI], ['  หลังบ้าน: ภาพรวมระบบ + ตั้งค่าระบบ + ประกาศ (SYS, API จำลอง)', SYUI], ['  ขอบัญชี + อนุมัติในหลังบ้าน (SG, API จำลอง)', SGUI], ['  ลบบัญชีตัวเอง (DA, API จำลอง)', DAUI], ['  ฟังก์ชันสมาชิก: กดพิมพ์ตอนยังไม่เข้าสู่ระบบ (LG)', LGUI], ['  แผนที่ภูมิประเทศ L7018 (TP, API จำลอง)', TPUI], ['  ปิด', `C('bUl')`],
  ['วิเคราะห์ภูมิประเทศ', `C('bTr')`], ['  เขาใหญ่ เส้นชั้นความสูง 20 ม. (รอ "กำลังคำนวณ…" หาย — Worker B2)', TRKY], ['  ความลาดชัน (Worker B2)', TRSLOPE], ['  ปิด', `C('bTr')`],
  ['พิมพ์แผนที่ (โหลดบล็อก lz-pm เมื่อกด — B1 เฟส 2)', PMOPEN], ['  ย้อนกลับ/แม่แบบ/กริดภูมิศาสตร์/ตาราง/ระวาง/QR/ขาวดำ/จัดแนว', PMX], ['  ป้ายชื่อชั้นวาด + ติ๊กระวางในกล่องข้อความท้ายแผนที่', PMLB], ['  รายงานจุดความร้อน → ดาวน์โหลดไฟล์ PDF', RPDF], ['  ซ้อนแผนที่ภูมิประเทศ L7018 ในหน้าพิมพ์ (TP)', PMTP], ['  ปิด', `C('pm-x',1)`],
  ['ดาวเทียมรอบถัดไป: ย่อ', `Q('#orb .obh')`], ['  ขยาย', `Q('#orb .obh')`], ['  แถว NOAA-21', `Q('#orb .obr[data-ob="NOAA21"]')`], ['  แผนที่โลกย่อ', `Q('#orb .obwm')`], ['  รอบที่ผ่านแล้ว + เมฆ (lz-vc)', `Q('#vc-h')`], ['  รอค่าเมฆ (NASA GIBS)', `(async()=>{const L=()=>[...document.querySelectorAll('#vc-l .vcr .vcc')];for(let k=0;k<80&&(!L().length||L().some(e=>e.textContent==='…'));k++)await new Promise(r=>setTimeout(r,250));if(!L().length)return /ไม่มีรอบ/.test(document.getElementById('vc-l').textContent)?'':'error: รายการรอบที่ผ่านแล้วไม่ขึ้น';if(!L().every(e=>/เมฆ \\d+%|ยังไม่มีภาพ|ดึงภาพไม่ได้/.test(e.textContent)))return 'error: ค่าเมฆไม่ขึ้น: '+L().map(e=>e.textContent).join(',');return L().some(e=>/ดึงภาพไม่ได้/.test(e.textContent))?'ดึงภาพ NASA GIBS ไม่ได้บางรอบ (เครือข่าย?)':''})()`], ['  แตะรอบที่มีภาพ (ชั้น vc-r)', `(async()=>{const r=[...document.querySelectorAll('#vc-l .vcr')].find(x=>!x.dataset.na);if(!r)return '';r.click();await new Promise(r=>setTimeout(r,800));return map.getLayer('vc-r')&&!document.getElementById('vc-lg').hidden?'':'error: แตะรอบแล้วไม่มีชั้นภาพเมฆ'})()`], ['  ซ่อนภาพเมฆ', `(()=>{const b=document.getElementById('vc-x');if(!b)return '';b.click();return map.getLayer('vc-r')?'error: กดซ่อนภาพแล้วชั้นยังอยู่':''})()`], ['  ปิดรายการรอบที่ผ่านแล้ว', `Q('#vc-h')`], ['  สวิตช์บนแผนที่ สลับ', `(()=>{const v=()=>map.getLayer('ob-tf')&&map.getLayoutProperty('ob-tf','visibility');const a=v(),r=__ck.Q('#orb .obh .hsp');return r||(v()!==a?'':'error: กดสวิตช์บนแผนที่แล้วชั้นวงโคจรไม่เปลี่ยน')})()`], ['  สวิตช์บนแผนที่ คืนค่า', `Q('#orb .obh .hsp')`], ['  ปิดชั้น', `Q('.sw[data-k="orb"]')`], ['  เปิดกลับ', `Q('.sw[data-k="orb"]')`],
  ['ค้นหาสถานที่/พิกัด', `C('bSr')`], ...GZ4, ['  Enter = ซูมไปผลแรก + ป๊อปอัป', `(async()=>{document.getElementById('gz-q').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await new Promise(r=>setTimeout(r,400));if(!GZ.pop||!GZ.mk)return 'error: Enter แล้วไม่มีป๊อปอัป/หมุด';const t=GZ.pop.getElement().querySelector('.maplibregl-popup-content').innerText.split('\\n').map(s=>s.trim()).filter(Boolean);return t[0]==='UTM 47N 813156 1560718'&&t[1]==='14.10000, 101.90000'&&(t.join('|').match(/UTM/g)||[]).length===1?'':'error: ป๊อปอัปพิกัดเรียงไม่ถูก '+t.join('|')})()`], ['  ค้นหาหมู่บ้านจาก Longdo (คำตอบจำลอง)', GZLK], ['  ปิดการค้นหา', `C('gz-x')`],
  ['คัดลอกลิงก์มุมมองนี้ (D3)', `(async()=>{const u0=location.href;document.getElementById('vw-cp').click();await new Promise(r=>setTimeout(r,300));return /[?]v=-?[0-9]+[.][0-9]{5},-?[0-9]+[.][0-9]{5},[0-9]+[.][0-9]{2}/.test(vwCopy.last||'')&&/[?&]v=/.test(location.search)?'':'error: ลิงก์มุมมองผิดรูปแบบ '+vwCopy.last})()`],
  ['ฟอร์มผลตรวจสอบจากหน้างาน (F1 — สตับ vfForm โหลดบล็อก lz-vf)', `(async()=>{await vfForm({lat:14.26532,lon:101.98765,t:Date.now()-36e5,sat:'NOAA-20',tam:'บุพราหมณ์',amp:'นาดี',prov:'ปราจีนบุรี'},null);return document.getElementById('vf-f')?'':'ไม่พบฟอร์ม #vf-f'})()`], ['  เลือกผล "ไม่พบไฟ"', `Q('#vf-res [data-v="none"]')`], ['  ปิด', `C('md-x',1)`],
  ['แผงรายละเอียดจุด: โมเดลไฟ ที่มาของค่า/FFMC/ค่าทดสอบ (F5)', FQCK], ['  การเข้าถึงจากหน่วย/ฐาน (#ax-d, lz-ax)', `(async()=>{const t=()=>(document.getElementById('ax-d')||{}).textContent||'';for(let k=0;k<40&&/กำลังคำนวณ/.test(t());k++)await new Promise(r=>setTimeout(r,250));return /กำลังคำนวณ/.test(t())?'การเข้าถึงค้าง':/ไม่สำเร็จ/.test(t())?'ดึงข้อมูลเวลาเข้าถึงไม่สำเร็จ':''})()`], ['  สภาพพื้นที่ ณ จุดนี้ (#pf-d, lz-pf)', `(async()=>{const t=()=>(document.getElementById('pf-d')||{}).textContent||'';for(let k=0;k<80&&/กำลังโหลด/.test(t());k++)await new Promise(r=>setTimeout(r,250));return !/สภาพพื้นที่ ณ จุดนี้/.test(t())?'ไม่มีกล่องสภาพพื้นที่':/กำลังโหลด/.test(t())?'สภาพพื้นที่ค้าง: '+t().slice(0,120):(document.querySelectorAll('#pf-d .pfl').length===5?'':'แถวสภาพพื้นที่ไม่ครบ 5')})()`], ['  ปิดแผงรายละเอียด', `C('d-x',1)`], ['ภาพก่อน/หลังไฟ: แกลเลอรี → กรอง → เทียบภาพ → แผนที่ (lz-ba)', BACK],
  ['แผงรายละเอียดจุด: วงคาดการณ์ MTT บนภูมิประเทศจริง', MTCK], ['  ปิดแผงรายละเอียด', `C('d-x',1)`],
  ['โมเดลควัน Lagrangian (ค่าเริ่มต้น) + ชั้นทิศทางควันจากจุดความร้อน (lz-sk)', SKCK],
  ['กลับมุมมองกลุ่มป่า', `C('bHome')`],
];
/* 19 ธ.ค. 69: มือถือ ป้ายวันที่ภาพดาวเทียมอยู่ใต้กล่องดาวเทียม ไม่ทับปุ่ม · เปิดวัด/วิเคราะห์ภูมิประเทศ = ซ่อนกล่องดาวเทียม ปิดแล้วกลับมา */
const IMCK = `(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)),R=q=>document.querySelector(q).getBoundingClientRect(),b0=S.base,hit=(a,b)=>a.width&&b.width&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;try{S.base='sat';apply();imgDate();await sl(1500);const i=R('#imgdate'),o=R('#orb');if(!i.width)return 'error: ไม่มีป้ายวันที่ภาพ';if(!o.width)return 'error: ไม่มีกล่องดาวเทียม';if(i.top<o.bottom)return 'error: ป้ายวันที่ภาพไม่อยู่ใต้กล่องดาวเทียม '+i.top+'<'+o.bottom;for(const q of['#ac-b','#fz-en','#bHome','#bTo'])if(hit(i,R(q)))return 'error: ป้ายวันที่ภาพทับ '+q;for(const t of[false,true]){msSet(true,t);await sl(300);if(R('#orb').width)return 'error: เปิดเครื่องมือแล้วกล่องดาวเทียมไม่ซ่อน tr='+t;if(hit(R('#imgdate'),R('#msr')))return 'error: ป้ายวันที่ภาพทับแผงวัด';msSet(false);await sl(1200);if(!R('#orb').width)return 'error: ปิดเครื่องมือแล้วกล่องดาวเทียมไม่กลับ'}return ''}finally{if(MS.on)msSet(false);S.base=b0;apply();imgDate()}})()`;
const MOB = [['มือถือ: ป้ายวันที่ภาพใต้กล่องดาวเทียม + ซ่อนกล่องขณะวัด', IMCK], ['เมนูบัญชีและระบบ (AC)', ACCK], ['แชทหน้างาน–ศูนย์ (มือถือ, QC API จำลอง)', QCCK], ['ห้องเหตุการณ์ในแชท (มือถือ, QC API จำลอง)', QRCK], ['แชท: ถามค้างรอข้อความใหม่ (มือถือ, QC API จำลอง)', QWCK], ['แชท: เปิดแจ้งเตือนในแอป Android (มือถือ, QC แอปจำลอง)', QPCK], ['ติดตามทีม: ปุ่ม + ภาพ/ตำแหน่ง (มือถือ, SQD API จำลอง)', SPCK], ['ภาพก่อน/หลังไฟ (lz-ba)', BACK], ['โหมดภาคสนาม (FZ): ปุ่มซ้ายปุ่มโฮม → พิกัด/แผ่น → ออกจากเมนู ⋯', FZCK], ['ปุ่มเครื่องมือ (มือถือ)', `C('bTo')`], ['  ปิด', `C('bTo')`], ['ดาวเทียมรอบถัดไป: ขยาย/ย่อ', `Q('#orb .obh')`], ['  ย่อ/ขยาย', `Q('#orb .obh')`], ['แผงชั้นข้อมูล', `C('bLay')`], ['  โหมดมืด เปิด/ปิด', DMO], ['  วันแล้งต่อเนื่อง CDD', `Q('.sw[data-k="kdd"]')`], ['  รอตาราง CDD', `(async()=>{for(let k=0;k<40&&!document.querySelector('#kd-ar .n')&&!/ไม่ได้/.test((document.getElementById('kd-dv')||{}).textContent||'');k++)await new Promise(r=>setTimeout(r,250));return document.querySelector('#kd-ar .n')&&map.getLayer('kd-f')?'':'ตาราง/ชั้นวันแล้งต่อเนื่องไม่ขึ้น (ไม่มี data/cdd?): '+((document.getElementById('kd-dv')||{}).textContent||'').slice(0,80)})()`], ['  ปิดวันแล้งต่อเนื่อง', `Q('.sw[data-k="kdd"]')`], ['  ความแห้งของพืช NDMI (lz-nd)', `Q('.sw[data-k="ndmi"]')`], ['  รอข้อมูล NDMI', `(async()=>{const t=()=>(document.getElementById('nd-a')||{}).textContent||'';for(let k=0;k<40&&!document.querySelector('#nd-a .fub')&&!/ไม่สำเร็จ/.test(t());k++)await new Promise(r=>setTimeout(r,250));if(/HTTP 404/.test(t()))return '';/* ยังไม่เคยรัน workflow ndmi */return document.querySelector('#nd-a .fub')&&map.getLayer('nd-r')&&!document.getElementById('ndbox').hidden&&document.querySelectorAll('#nd-lg i').length===5?'':'กล่อง/ชั้นความแห้งของพืชไม่ขึ้น: '+t().slice(0,80)})()`], ['  เทียบค่าปกติ (NDMI)', `(async()=>{const b=document.querySelector('#nd-md [data-v="a"]');if(!b)return 'ไม่มีปุ่มเทียบค่าปกติ';if(b.disabled||!document.querySelector('#nd-a .fub'))return '';b.click();for(let k=0;k<20&&!/แห้งกว่าปกติ/.test(document.getElementById('nd-a').textContent);k++)await new Promise(r=>setTimeout(r,100));return b.classList.contains('on')&&/แห้งกว่าปกติ/.test(document.getElementById('nd-a').textContent)?'':'สลับเป็นเทียบค่าปกติไม่ได้'})()`], ['  ปิดความแห้งของพืช', `Q('.sw[data-k="ndmi"]')`], ['  เวลาเข้าถึงจากหน่วย/ฐาน (lz-ax)', `Q('.sw[data-k="axs"]')`], ['  รอข้อมูลเวลาเข้าถึง', `(async()=>{const t=()=>(document.getElementById('ax-a')||{}).textContent||'';for(let k=0;k<40&&!document.querySelector('#ax-a .fub')&&!/ไม่สำเร็จ/.test(t());k++)await new Promise(r=>setTimeout(r,250));return document.querySelector('#ax-a .fub')&&map.getLayer('ax-r')?'':'ไม่มีสรุปเวลาเข้าถึง: '+t().slice(0,80)})()`], ['  ปิดเวลาเข้าถึง', `Q('.sw[data-k="axs"]')`], ['  อุณหภูมิผิวดิน/ความชื้นดิน (lz-lm)', `Q('.sw[data-k="lsm"]')`], ['  รอข้อมูลผิวดิน (NASA GIBS)', `(async()=>{const t=()=>(document.getElementById('lm-a')||{}).textContent||'';for(let k=0;k<120&&!/ช่วง 10–90%|เฉลี่ยในกลุ่มป่า|ไม่สำเร็จ|ไม่มีค่า|ไม่มีภาพ/.test(t());k++)await new Promise(r=>setTimeout(r,250));/* ต้นทางภายนอก: ล้ม = แสดงข้อความไทย ถือว่าผ่าน */return /ช่วง 10–90%|เฉลี่ยในกลุ่มป่า|ไม่สำเร็จ|ไม่มีค่า|ไม่มีภาพ/.test(t())?'':'กล่องผิวดินค้าง: '+t().slice(0,80)})()`], ['  ดัชนีน้ำในดิน SWI (ไม่มีข้อมูล = ปุ่มต้องซ่อน)', LMSWI], ['  ปิดอุณหภูมิผิวดิน/ความชื้นดิน', `Q('.sw[data-k="lsm"]')`], ['  กองจุดความร้อนรายวัน', `Q('.sw[data-k="hcl"]')`], ['  ปีงบ 2563 (รอ "กำลังคำนวณ…" หาย — Worker B2)', HC2563], ['  ปิดกองรายวัน', `Q('.sw[data-k="hcl"]')`], ['  ทิศทางควันจากจุดความร้อน (มือถือ, lz-sk)', SKMOB], ['  ปิดแผง', `C('xr',1)`], ['การ์ดสถิติ', `C('bStat')`], ['  แท็บการดับไฟป่า', `Q('#h-tab [data-v="xt"]')`], ['  ย้อนดูการดับไฟป่า', `C('x-pb')`], ['  เล่น', `C('pb-p')`], ['  หยุด', `C('pb-p')`], ['  เฟรมการดับไฟ', `/ดับไฟวันนั้น/.test(document.getElementById('pb-d').textContent)&&/การดับไฟ/.test(document.getElementById('pb-h').textContent)?'':'แผงเล่นย้อนไม่แสดงเฟรมการดับไฟ: '+document.getElementById('pb-d').textContent.slice(0,80)`], ['  ปิดการ์ด = แผงแทนที่แผ่นเมนู (คงจุดดับไฟ)', `(async()=>{document.getElementById('h-x').click();await new Promise(r=>setTimeout(r,600));return !document.getElementById('pbf').hidden&&document.body.classList.contains('pbon')&&S.xt&&XFC.features.some(f=>f.properties.nw===1)?'':'ปิดการ์ดแล้วแผงเล่นย้อนการดับไฟไม่คงอยู่/ไม่มีจุดวันนั้น'})()`], ['  เปิดการ์ดกลับจากหัวแผง', `(async()=>{document.getElementById('pb-m').click();await new Promise(r=>setTimeout(r,600));return HOPEN&&HTAB==='xt'&&!document.getElementById('pbf').hidden?'':'ปุ่มสถิติย้อนหลังไม่เปิดการ์ดแท็บการดับไฟกลับ'})()`], ['  ปิดแผงเล่นย้อน', `C('pb-x',1)`], ['  แท็บจุดความร้อน', `Q('#h-tab [data-v="hs"]')`], ['  ปิด', `C('h-x',1)`], ['ย้อนดูการลามของไฟ', `C('bPlay')`], ['  เล่น', `C('pb-p')`], ['  ปิด', `C('pb-x',1)`],
  ['หลังบ้านชั้นข้อมูล (มือถือ, E3 API จำลอง)', E3UI], ['หลังบ้าน ภาพรวมระบบ (มือถือ, SYS API จำลอง)', SYUI], ['ขอบัญชี + อนุมัติ (มือถือ, SG API จำลอง)', SGUI], ['ลบบัญชี (มือถือ, DA API จำลอง)', DAUI], ['ฟังก์ชันสมาชิก (มือถือ, LG)', LGUI], ['แผนที่ภูมิประเทศ L7018 (มือถือ, TP)', TPUI], ['  เก็บไว้ดูออฟไลน์ในแอป Android (TP, API จำลอง)', TPOFF], ['ผู้ดูแลซ่อนชั้นข้อมูล มีผลในโหมดภาคสนาม (SYS hl)', FZHL], ['ตาราง Attribute ของชั้น (มือถือ, AK)', AKCK],
  ['ไฟป่าที่ตรวจพบ (มือถือ)', `C('bFd')`], ['  ปุ่มบันทึกการดับไฟป่า + ที่มา: แบบรับแจ้งเหตุ', FDSRC], ['  รายงานจากกลุ่ม LINE รอตรวจ', LQCK], ['  ตาราง/CSV/ภาพ/รายงานไฟป่า', FDOUT], ['  ปิดการ์ด', `C('fd-x')`],
  ['พื้นที่เผาไหม้ (มือถือ)', `(()=>{window.__bz0=S.burn;return __ck.C('bBn')})()`], ['  รอตัวเลข + ชั้นเปิด', BZWAIT], ['  แท็บแยกข้อมูล + ชิปย่อย', BZTB], ['  ตาราง/CSV/ภาพ/รายงานพื้นที่เผาไหม้', BZOUT], ['  ปิดการ์ด คืนค่าชั้น', BZX],
  ['แผงรายละเอียดจุด: โมเดลไฟ (มือถือ, F5)', FQCK], ['  แผ่นรายละเอียดตำแหน่งเดียวกับแผ่นล่าง + ซ่อนแผงซ้าย', DPM], ['  ปิดแผงรายละเอียด', `C('d-x',1)`], ['  ปิดแล้วแผงซ้ายกลับมา', `(()=>getComputedStyle(document.getElementById('left')).display==='none'?'error: ปิดแผงรายละเอียดแล้วแผงซ้ายไม่กลับมา':'')()`],
  ['ค้นหา (มือถือ)', `C('bSr')`], ['  ค้นหาหมู่บ้านจาก Longdo (คำตอบจำลอง)', GZLK], GZ4[0], ['  แผ่นผลค้นหาไม่บังคอลัมน์ปุ่ม', `(()=>{const s=document.getElementById('gz-s').getBoundingClientRect(),c=document.getElementById('ctl').getBoundingClientRect(),q=document.querySelector('#gz .gzh').getBoundingClientRect();if(document.getElementById('gz-s').hidden||s.height<40)return 'error: ไม่มีแผ่นผลค้นหา';if(Math.round(s.bottom)<innerHeight-2)return 'error: แผ่นผลไม่ชิดขอบล่าง';if(getComputedStyle(document.getElementById('ctl')).display!=='none'&&(s.top<c.bottom-1||q.right>c.left+1))return 'error: บังคอลัมน์ปุ่ม (แผ่นบน '+Math.round(s.top)+' ปุ่มล่าง '+Math.round(c.bottom)+')';return ''})()`], GZ4[2], ['  แตะผลแรก', `(async()=>{const b=document.querySelector('#gz-r button[data-i="0"]');if(!b)return 'error: ไม่มีผล';b.click();await new Promise(r=>setTimeout(r,400));return GZ.pop&&document.getElementById('gz-s').hidden?'':'error: แตะผลแล้วไม่มีป๊อปอัป/แผ่นไม่ปิด'})()`], ['  ปิดการค้นหา', `C('gz-x')`]];
const HELP = `window.__ckLG=1;window.__ck={C(id,vis){const e=document.getElementById(id);if(!e)return 'ไม่พบ #'+id;if(vis&&!e.offsetParent&&getComputedStyle(e).position!=='fixed')return 'ข้าม';e.click();return ''},
Q(s){const e=document.querySelector(s);if(!e)return 'ไม่พบ '+s;e.click();return ''},K(k){document.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true}));return ''}};`;

async function browser(dir) {
  const CH = findChrome(); if (!CH) return { skip: 'ไม่พบ Chrome (ตั้งตัวแปร CHROME)' };
  const srv = await serve(dir), url = `http://127.0.0.1:${srv.address().port}/index.html`;
  CHP.sweep('ck-'); /* โปรไฟล์ของรอบก่อนที่ค้าง (ไม่แก้ไขเกิน 1 ชม.) */
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'ck-')), port = 9400 + Math.floor(Math.random() * 400);
  const flags = ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio'];
  if (process.platform === 'linux') flags.push('--no-sandbox', '--disable-dev-shm-usage');
  if (process.env.CK_NO_OM) flags.push('--host-resolver-rules=MAP *.open-meteo.com ~NOTFOUND'); /* CK_NO_OM=1 = จำลอง Open-Meteo ไม่ตอบ (6 ธ.ค. 69) ทุกขั้นต้องผ่านหรือข้ามได้ ไม่ใช่ error */
  const ch = spawn(CH, [...flags, 'about:blank'], { stdio: 'ignore' });
  const errs = [], warn = [], net = []; let ws, id = 0; const pend = new Map(), done = async () => { try { ws && ws.close() } catch (e) { } srv.close(); if (!await CHP.close(ch, prof)) console.log('⚠ ลบโปรไฟล์ Chrome ชั่วคราวไม่ได้: ' + prof) };
  try {
    let wsu; for (let i = 0; i < 75 && !wsu; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = l.find(x => x.type === 'page'); if (p) wsu = p.webSocketDebuggerUrl } catch (e) { } if (!wsu) await sleep(200) }
    if (!wsu) return { skip: 'เปิด Chrome ไม่ได้' };
    ws = new WebSocket(wsu); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j });
    let stage = 'โหลดหน้า';
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id && pend.has(d.id)) { const p = pend.get(d.id); pend.delete(d.id); return d.error ? p.rej(new Error(d.error.message)) : p.res(d.result) }
      if (d.method === 'Runtime.exceptionThrown') {
        const x = d.params.exceptionDetails, msg = ((x.exception && x.exception.description) || x.text || '').split('\n').slice(0, 3).join(' | ');
        const where = x.url && x.url.includes('127.0.0.1') ? ` (index.html:${x.lineNumber + 1})` : x.url ? ` (${x.url.split('/').pop()})` : '';
        (NET.test(msg) || (x.url && !x.url.includes('127.0.0.1')) ? net : errs).push(`[${stage}] ${msg}${where}`);
      }
      // สไตล์แผนที่ผิดรูปแบบ (MapLibre ไม่ throw แค่ส่ง event error → 'map error layers.…') = ผิด เพราะชั้นนั้นไม่ถูกสร้าง
      if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'warning') { const s = d.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300); if (/^map error (layers|sources)[.\[]/.test(s)) errs.push(`[${stage}] สไตล์แผนที่ผิด: ${s}`) }
      if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') { const s = d.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300); (NET.test(s) ? net : warn).push(`[${stage}] console.error: ${s}`) }
    };
    // to = เพดานเวลารอคำตอบ CDP (ค่าปกติ 30 วิ) · ขั้นที่รอผลในหน้าเอง (B2: กองจุด/ภูมิประเทศเขาใหญ่/เผาไหม้ รอได้ถึง 150 วิ) ใช้ STEP_TO
    const send = (method, params = {}, to = 30e3) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); setTimeout(() => pend.has(i) && (pend.delete(i), rej(new Error('CDP timeout ' + method))), to) });
    const ev = async (e, to) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }, to); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text); return r.result.value };
    await send('Page.enable'); await send('Runtime.enable');
    /* ปุ่มส่งออก (CSV ตรวจพิกัด, GPX ฯลฯ) ดาวน์โหลดจริง: เก็บในโปรไฟล์ชั่วคราว (ลบเมื่อจบ) ไม่ให้ลง Downloads ของเครื่อง */
    try { await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: path.join(prof, 'dl') }) } catch (e) { warn.push('ตั้งโฟลเดอร์ดาวน์โหลดไม่ได้: ' + e.message) }
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const info = {};
    // รอแผนที่โหลดสไตล์ (สูงสุด 45 วิ)
    const waitMap = async () => { let ok = false; for (let i = 0; i < 90 && !ok; i++) { await sleep(500); try { ok = await ev(`typeof map!=='undefined'&&!!map&&map.isStyleLoaded&&map.isStyleLoaded()`) } catch (e) { } } return ok };
    for (const [nm, w, h, steps] of [['เดสก์ท็อป', 1440, 900, DESK], ['มือถือ', 390, 844, MOB]].filter((v, i) => !PART || PART === ['desk', 'mob'][i])) {
      const mob = w < 768; stage = `${nm}: โหลดหน้า`;
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: mob });
      await send('Emulation.setTouchEmulationEnabled', mob ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
      await send('Page.navigate', { url });
      // รอแผนที่โหลดสไตล์ แล้วรอข้อมูลอีก 4 วิ
      const ok = await waitMap();
      if (!ok) warn.push(`[${nm}] แผนที่โหลดสไตล์ไม่เสร็จใน 45 วิ (WebGL/เครือข่าย?)`);
      await sleep(4000);
      const st = await ev(`({left:!!document.querySelector('#left')&&document.querySelector('#left').innerText.length,card:!!document.querySelector('#pcard'),layers:(typeof map!=='undefined'&&map.getStyle&&map.getStyle())?map.getStyle().layers.length:0})`).catch(e => ({ err: e.message }));
      info[nm] = st;
      if (!st.left) errs.push(`[${nm}] แผงซ้ายว่างเปล่า (หน้าเว็บไม่ได้วาดเนื้อหา)`);
      if (ok && !st.layers) errs.push(`[${nm}] แผนที่ไม่มีเลเยอร์`);
      // ชั้นวงโคจรดาวเทียม (สคริปต์ท้ายไฟล์) — เคยไม่ถูกสร้างเมื่อ setup() ทำงานก่อนสคริปต์ (ผู้ใช้แจ้ง 13 พ.ย. 69) · รอ obTick อีก 1.5 วิ
      if (ok) { await sleep(1500); const ob = await ev(`(typeof S!=='undefined'&&S.orb&&typeof obLayers==='function')?['ob-tf','ob-bf','ob-ic'].filter(id=>!map.getLayer(id)).join(','):''`).catch(() => ''); if (ob) errs.push(`[${nm}] ชั้นวงโคจรดาวเทียมไม่ถูกสร้าง (${ob})`) }
      await ev(HELP);
      for (const [label, js] of steps) {
        if (STEP && !STEP.test(label)) continue;
        stage = `${nm}: ${label.trim()}`;
        const t1 = Date.now();
        const r = await ev(`(()=>{const{C,Q,K}=window.__ck;return ${js}})()`, STEP_TO).catch(e => 'error: ' + e.message);
        if (process.env.CK_TIME) console.log(`  ⏱ ${((Date.now() - t1) / 1000).toFixed(1)} วิ  ${stage}`); /* CK_TIME=1 = เวลาต่อขั้น (หาขั้นที่ทำให้ CI เกิน 6 นาที) */
        if (r && r !== 'ข้าม') (r.startsWith('error') ? errs : warn).push(`[${stage}] ${r}`);
        await sleep(r ? 150 : 1300);
      }
      await sleep(1500);
      if (!mob) { const x = await ev('window.__ckXss||null').catch(() => null); if (x) info.xss = x }
      const wj = await ev('window.__ckWJ||null').catch(() => null); if (wj) (info.wj = info.wj || {})[nm] = wj;
      // E2 CSP แบบรายงานอย่างเดียว: ต้องมี __CSPV (ตัวฟัง) และ header ทำงาน — ลองโหลดภาพจากโดเมนที่ไม่อยู่ในนโยบาย ต้องได้ violation แบบ report (ไม่ถูกบล็อก)
      stage = `${nm}: CSP แบบรายงานอย่างเดียว (E2)`;
      const cv = await ev(`(async()=>{if(!Array.isArray(window.__CSPV))return {e:'ไม่มี window.__CSPV (ตัวฟัง securitypolicyviolation)'};const n0=__CSPV.length;new Image().src='https://csp-probe.invalid/x.png?'+Date.now();await new Promise(r=>setTimeout(r,800));
        const p=__CSPV.slice(n0).find(v=>/csp-probe/.test(v.u));const L=__CSPV.filter(v=>!/csp-probe/.test(v.u)).map(v=>v.d+' '+v.u.replace(/^(https?:[/][/][^/]+).*$/,'$1'));
        return {probe:p?p.m:null,n:L.length,u:[...new Set(L)].slice(0,15)}})()`).catch(e => ({ e: e.message }));
      if (cv.e) errs.push(`[${stage}] ${cv.e}`);
      else { if (cv.probe !== 'report') errs.push(`[${stage}] header Content-Security-Policy-Report-Only ไม่ทำงาน (โดเมนนอกนโยบายไม่ขึ้น violation แบบ report: ${cv.probe})`);
        if (cv.n) warn.push(`[${stage}] ถ้าบังคับใช้จะบล็อก ${cv.n} ครั้ง: ${cv.u.join(' · ')}`);
        (info.csp = info.csp || {})[nm] = { probe: cv.probe, n: cv.n, u: cv.u } }
    }

    if (PART === 'desk' || PART === 'mob') return { errs, warn, net, info };
    // ---------- D3 ลิงก์มุมมอง ?v=&l= เปิดคืน (ตำแหน่ง/ซูม/ทิศ/ชั้น/แผนที่ฐาน) · URL ไม่ถูกเขียนเอง · ?bb มาก่อน v ----------
    {
      await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
      await send('Emulation.setTouchEmulationEnabled', { enabled: false });
      const VQ = '?v=14.20000,101.60000,11.50,15,0&l=base:flat,-cons,amp,fwi:FFMC,lvn';
      stage = 'ลิงก์มุมมอง ?v= (D3)'; await send('Page.navigate', { url: url + VQ });
      if (!await waitMap()) warn.push(`[${stage}] แผนที่โหลดสไตล์ไม่เสร็จใน 45 วิ`);
      await sleep(3000);
      const r = await ev(`(async()=>{const c=map.getCenter(),e=[];if(Math.abs(c.lat-14.2)>1e-4||Math.abs(c.lng-101.6)>1e-4||Math.abs(map.getZoom()-11.5)>.01||Math.round(map.getBearing())!==15)e.push('กล้อง '+c.lat.toFixed(4)+','+c.lng.toFixed(4)+' z'+map.getZoom().toFixed(2)+' b'+map.getBearing().toFixed(0));
        if(S.base!=='flat'||S.cons||!S.amp||!S.fwi||S.fwv!=='FFMC')e.push('ชั้น '+JSON.stringify({base:S.base,cons:S.cons,amp:S.amp,fwi:S.fwi,fwv:S.fwv}));if(map.getLayer('cons-f')&&map.getLayoutProperty('cons-f','visibility')!=='none')e.push('ชั้นพื้นที่อนุรักษ์ยังแสดง');
        if(location.search!==${JSON.stringify(VQ)})e.push('URL ถูกเขียนเองเป็น '+location.search);if(vwEnc()!=='base:flat,-cons,amp,fwi:FFMC,lvn')e.push('เข้ารหัสกลับได้ '+vwEnc());for(let k=0;k<60&&!map.getLayer('lvn-f');k++)await new Promise(r=>setTimeout(r,250));if(!map.getLayer('lvn-f'))e.push('ชั้นลุ่มน้ำ (lz-rw) จากลิงก์ไม่ขึ้น');return e.length?'error: '+e.join(' ; '):''})()`).catch(e => 'error: ' + e.message);
      if (r) (r.startsWith('error') ? errs : warn).push(`[${stage}] ${r}`); else info.viewlink = { url: VQ, ok: true };
      stage = 'ลิงก์ตรง ?bb มาก่อน ?v (D3)'; await send('Page.navigate', { url: url + '?bb=101.0,14.0,101.2,14.2&v=14.9,102.6,12&l=-cons,amp' });
      if (!await waitMap()) warn.push(`[${stage}] แผนที่โหลดสไตล์ไม่เสร็จใน 45 วิ`);
      await sleep(2500);
      const r2 = await ev(`(()=>{const c=map.getCenter();return S.cons&&!S.amp&&Math.abs(c.lat-14.9)+Math.abs(c.lng-102.6)>.05?'':'error: มี ?bb แต่ยังใช้ v/l ('+c.lat.toFixed(3)+','+c.lng.toFixed(3)+' cons '+S.cons+' amp '+S.amp+')'})()`).catch(e => 'error: ' + e.message);
      if (r2) (r2.startsWith('error') ? errs : warn).push(`[${stage}] ${r2}`);
    }

    // ---------- D7 M4 แตะสองครั้งที่กองรายวัน (มือถือ) — แตะจริงผ่าน Input.dispatchTouchEvent (18 พ.ย. 69: การแตะครั้งที่สองเบราว์เซอร์ไม่ส่ง click/dblclick เลย เดิมจึงไม่แตกบนมือถือจริง) ----------
    {
      stage = 'แตะสองครั้งที่กอง (D7 M4)';
      await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 1, mobile: true });
      await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await send('Page.navigate', { url });
      if (!await waitMap()) warn.push(`[${stage}] แผนที่โหลดสไตล์ไม่เสร็จใน 45 วิ`);
      await sleep(3000);
      const t = await ev(`(async()=>{try{closeDetail();closeModal()}catch(e){}document.querySelector('#right').classList.remove('open');if(typeof gzClose==='function')gzClose();const ob=document.getElementById('orb');if(ob)ob.style.display='none';S.hcp='fyp';S.hcl=true;apply();for(let i=0;i<60&&!(typeof HCC!=='undefined'&&HCC&&HCC.C.length);i++)await new Promise(r=>setTimeout(r,500));if(typeof HCC==='undefined'||!HCC||!HCC.C.length)return null;
        const c=HCC.C.filter(c=>c.n>=4).sort((a,b)=>b.n-a.n)[0];if(!c)return null;const i=HCC.C.indexOf(c);map.easeTo({center:c.c,zoom:10,offset:visOff(),duration:0});await new Promise(r=>setTimeout(r,2000));
        const p=map.project(c.c),r=map.getCanvas().getBoundingClientRect(),el=document.elementFromPoint(p.x+r.left,p.y+r.top);return{i,n:c.n,k:HCC.k,x:p.x+r.left,y:p.y+r.top,cv:!!(el&&el.classList.contains('maplibregl-canvas')),el:el&&(el.id||el.className||el.tagName)}})()`, 60e3).catch(e => ({ e: e.message }));
      if (!t || t.e || !t.cv) warn.push(`[${stage}] ข้าม: ${!t ? 'ไม่มีกองรายวัน ≥4 จุด' : t.e || 'จุดของกองไม่อยู่บนแผนที่ (บังโดย ' + t.el + ' ที่ ' + Math.round(t.x) + ',' + Math.round(t.y) + ')'}`);
      else {
        const tap = async () => { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: t.x, y: t.y }] }); await sleep(40); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) };
        // D7 M4 รอบ 3 (1 ธ.ค. 69): ล้มเป็นครั้งคราวเพราะเครื่องทำงานหนัก CDP ส่งแตะช้า (วัดได้ touchend ห่าง 474 ms) — แอปเดิมรับ <450 ms แต่ MapLibre ซูมให้ (<500 ms) = บั๊กจริงของแอป แก้ที่ HCTT
        //  ตัวตรวจ: วัดเวลาแตะจริงจาก timeStamp ในหน้า · ถ้าแตะห่าง/กดค้างเกินเกณฑ์ HCTT (เบราว์เซอร์จริงก็ไม่นับเป็นแตะสองครั้ง) = แตะใหม่ ≤3 ครั้ง ไม่นับว่าล้ม · ล้ม = แนบลำดับเหตุการณ์
        await ev(`(()=>{window.__m4=[];window.__m4t=[];const T0=performance.now(),lg=(...a)=>__m4.push(Math.round(performance.now()-T0)+' '+a.join(' '));['hcSpider','hcDbl','hcBurst','hcTap','hcPop','LC'].forEach(n=>{const f=window[n];window[n]=function(...a){lg(n,JSON.stringify(a).slice(0,20),'HCS='+(HCS&&HCS.i),'z='+map.getZoom().toFixed(2));return f.apply(this,a)}});['touchstart','touchend','click','dblclick','zoomstart','moveend'].forEach(t=>map.on(t,()=>lg(t,'z='+map.getZoom().toFixed(2))));document.addEventListener('touchstart',e=>__m4t.push(['s',e.timeStamp]),true);document.addEventListener('touchend',e=>{__m4t.push(['e',e.timeStamp]);lg('doc:touchend '+(e.target.className||e.target.tagName))},true)})()`).catch(() => {});
        let m = null, k = 0;
        for (; k < 3; k++) {
          if (k) await ev(`(async()=>{if(HCS)hcSpider(null);document.querySelectorAll('.maplibregl-popup').forEach(p=>p.remove());map.easeTo({center:HCC.C[${t.i}].c,zoom:10,offset:visOff(),duration:0});await new Promise(r=>setTimeout(r,1500));__m4.length=0;__m4t.length=0})()`).catch(() => {});
          await tap(); await sleep(150); await tap(); await sleep(3500);
          m = await ev(`(()=>{const s=__m4t.filter(x=>x[0]==='s').map(x=>x[1]),e=__m4t.filter(x=>x[0]==='e').map(x=>x[1]);return{ok:!!(HCS&&HCS.i===${t.i}),gap:Math.round(e[1]-e[0]),hold:Math.round(Math.max(e[0]-s[0],e[1]-s[1])),G:typeof HCTT!=='undefined'?HCTT:null,k:HCC&&HCC.k,log:__m4.join(' | ')}})()`).catch(e => ({ e: e.message }));
          if (m.e || m.ok || !m.G || m.gap < m.G.gap && m.hold < m.G.hold) break;
        }
        if (m.e) errs.push(`[${stage}] error: ${m.e}`);
        else if (m.ok) info.m4 = { n: t.n, ok: true, tries: k + 1, gap: m.gap, hold: m.hold };
        else if (k === 3) warn.push(`[${stage}] ข้าม: เครื่องช้า ส่งแตะสองครั้งตามเกณฑ์ไม่ได้ใน 3 ครั้ง (ล่าสุดห่าง ${m.gap} ms กดค้าง ${m.hold} ms เกณฑ์ ${JSON.stringify(m.G)})`);
        else errs.push(`[${stage}] error: แตะสองครั้งที่กอง ${t.n} จุด (ห่าง ${m.gap} ms กดค้าง ${m.hold} ms) แล้วจุดไม่กระจาย ที่ ${Math.round(t.x)},${Math.round(t.y)}${m.k !== t.k ? ' · กองถูกคำนวณใหม่ระหว่างตรวจ' : ''} · ${m.log}`);
        await send('Emulation.setTouchEmulationEnabled', { enabled: false });
      }
    }

    // ---------- ลากเปลี่ยนลำดับชั้นของฉันด้วยนิ้ว (30 พ.ย. 69 ผู้ใช้แจ้ง: Android ลากไม่ได้ / iPad ได้) — touch จริงผ่าน CDP: Chrome มือถือยึดนิ้วไปเลื่อนรายการ (pointercancel)
    //  ต้องได้: กดค้าง 600 ms ที่ชื่อชั้นแล้วลากขึ้น = ลำดับเปลี่ยน · จับ ⋮⋮ แล้วลากทันที = ลำดับเปลี่ยน · ไม่มี pointercancel
    {
      stage = 'ลากสลับชั้นด้วยนิ้ว (Android)';
      await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 1, mobile: true });
      await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      for (const grip of [false, true]) {
        await send('Page.navigate', { url }); await waitMap(); await sleep(2000);
        const t = await ev(`(async()=>{await UL.rd;for(const n of ['ck-A','ck-B','ck-C'])ulNewL(n,null);ulOpen(true);ulList();await new Promise(r=>setTimeout(r,600));window.__pc=0;document.getElementById('ul-ll').addEventListener('pointercancel',()=>window.__pc++);
          const R=[...document.querySelectorAll('#ul-ll .ulr')].filter(x=>/ck-[ABC]/.test(x.textContent)),r=R[R.length-1],e=r.querySelector(${grip ? "'.ulgr'" : "'span:not(.ulgr)'"})||r,b=e.getBoundingClientRect(),b0=R[0].getBoundingClientRect();return{x:b.left+b.width/2,y:b.top+b.height/2,y0:b0.top+4,o:UL.L.filter(l=>/^ck-/.test(l.name)).map(l=>l.name).join()}})()`);
        await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: t.x, y: t.y }] }); await sleep(grip ? 80 : 600);
        for (let k = 1; k <= 12; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: t.x, y: t.y + (t.y0 - t.y) * k / 12 }] }); await sleep(30) }
        await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
        const r = await ev(`(async()=>{const o=UL.L.filter(l=>/^ck-/.test(l.name)).map(l=>l.name).join(),pc=window.__pc;for(const l of UL.L.filter(l=>/^ck-/.test(l.name))){UL.L=UL.L.filter(x=>x!==l);clearTimeout(ulT[l.id]);try{await ULDB.del(l.id)}catch(e){}ulDrop('l'+l.id)}ulOpen(false);
          return o===${JSON.stringify(t.o)}?'error: ${grip ? 'จับ ⋮⋮' : 'กดค้าง'}แล้วลากขึ้น ลำดับชั้นไม่เปลี่ยน (pointercancel '+pc+')':pc?'error: มี pointercancel '+pc+' ครั้ง':''})()`).catch(e => 'error: ' + e.message);
        if (r) errs.push(`[${stage}] ${r}`);
      }
      // โฟลเดอร์ชั้นข้อมูล (30 พ.ย. 69 ผู้ใช้ขอ): จับ ⋮⋮ ของ ck-A ลากไปวางกลางแถว ck-B = โฟลเดอร์ใหม่ 2 ชั้น · ย่อ/ขยาย · ติ๊กซ่อนทั้งโฟลเดอร์ · เลือกโฟลเดอร์จากแผง ⋯ · ยกเลิกโฟลเดอร์
      stage = 'ลากชั้นวางทับกัน = โฟลเดอร์ (นิ้ว)';
      await send('Page.navigate', { url }); await waitMap(); await sleep(2000);
      const t = await ev(`(async()=>{await UL.rd;for(const n of ['ck-A','ck-B','ck-C'])ulNewL(n,null);ulOpen(true);ulList();await new Promise(r=>setTimeout(r,600));
        const R=[...document.querySelectorAll('#ul-ll .ulr')].filter(x=>/ck-[ABC]/.test(x.textContent)),a=R[R.length-1].querySelector('.ulgr').getBoundingClientRect(),b=R[1].getBoundingClientRect();return{x:a.left+a.width/2,y:a.top+a.height/2,y1:b.top+b.height/2}})()`);
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: t.x, y: t.y }] }); await sleep(80);
      for (let k = 1; k <= 12; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: t.x, y: t.y + (t.y1 - t.y) * k / 12 }] }); await sleep(30) }
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(900);
      const r = await ev(`(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),ck=()=>UL.L.filter(l=>/^ck-/.test(l.name)),E=[];const A=ck().find(l=>l.name==='ck-A'),B=ck().find(l=>l.name==='ck-B'),C=ck().find(l=>l.name==='ck-C');
        try{if(!A.g||A.g!==B.g)return 'error: วาง ck-A กลางแถว ck-B แล้วไม่ได้โฟลเดอร์ (A.g='+A.g+' B.g='+B.g+')';const g=A.g,d=()=>document.querySelector('#ul-ll .ulfd[data-g="'+g+'"]');
         if(!d()||d().querySelectorAll('.ulr').length!==2)return 'error: ไม่มีแถวโฟลเดอร์ที่มี 2 ชั้นในรายการ';if(!/โฟลเดอร์ 1|โฟลเดอร์/.test(d().querySelector('.ulfh').textContent))E.push('หัวโฟลเดอร์ไม่มีชื่อ');
         d().querySelector('.ulfc').click();await w(300);if(d().querySelector('.ulr')||UL.F[g].o)E.push('กดย่อแล้วยังเห็นชั้นในโฟลเดอร์');d().querySelector('.ulfc').click();await w(300);if(!d().querySelector('.ulr'))E.push('กดขยายแล้วไม่เห็นชั้น');
         const cb=d().querySelector('[data-a=fvis]');cb.click();await w(300);if(A.vis||B.vis||!C.vis)E.push('ติ๊กโฟลเดอร์ไม่ซ่อนเฉพาะชั้นในโฟลเดอร์');d().querySelector('[data-a=fvis]').click();await w(200);
         document.querySelector('#ul-ll .ulr[data-k="l'+C.id+'"] [data-a=more]').click();await w(200);const s=document.querySelector('#ul-ll .ulr[data-k="l'+C.id+'"] + .ulx select[data-a=mvf]');if(!s)E.push('แผง ⋯ ของชั้นไม่มีช่องเลือกโฟลเดอร์');else{s.value=g;s.dispatchEvent(new Event('change',{bubbles:true}));await w(400);if(C.g!==g)E.push('เลือกโฟลเดอร์จากแผง ⋯ แล้วชั้นไม่เข้าโฟลเดอร์')}
         if(d()&&d().querySelectorAll('.ulr').length!==3)E.push('โฟลเดอร์ไม่แสดง 3 ชั้น');d().querySelector('[data-a=fmore]').click();await w(200);const u=d().querySelector('[data-a=fun]');if(!u)E.push('ไม่มีปุ่มยกเลิกโฟลเดอร์');else{u.click();await w(400);if(d()||UL.F[g]||A.g||C.g)E.push('ยกเลิกโฟลเดอร์แล้วยังค้าง')}
         return E.length?'error: '+E.join(' · '):''}
        finally{for(const l of ck()){UL.L=UL.L.filter(x=>x!==l);clearTimeout(ulT[l.id]);try{await ULDB.del(l.id)}catch(e){}ulDrop('l'+l.id)}ulList();ulOpen(false)}})()`).catch(e => 'error: ' + e.message);
      if (r) errs.push(`[${stage}] ${r}`);
      await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    }

    // ---------- F7 บันทึกเส้นทาง (18 พ.ย. 69): ตำแหน่งจำลอง (CDP Emulation.setGeolocationOverride) เดิน 6 จุด มีจุดกระโดด 1 จุด → หยุด ----------
    //  ต้องได้: ชั้นของฉัน 1 เส้น 5 จุด (ช่อง เวลาเริ่ม/สิ้นสุด/ระยะ/ขึ้น-ลง/จำนวนจุด) · GPX 5 <trkpt> มี <time> ทุกจุด (+<ele> ทุกจุด — โหลด DEM จาก AWS ไม่ได้ = เตือน)
    //  · เลือกแนบในฟอร์มรายงาน F1 ได้ (ย่อ ≤500 จุด) · รีโหลดกลางทาง = กล่องถาม บันทึกต่อ/จบและเก็บ/ทิ้ง → บันทึกต่อได้จุดเดิมครบ · ทิ้ง = ลบจาก IndexedDB fm-tk
    //  · มือถือ 390: แถบ #tk ไม่ทับคอลัมน์ปุ่ม #ctl / ป้ายดาวเทียม #orb / แผ่นล่าง #left → info.track ใน check.json
    {
      const W = `const w=ms=>new Promise(r=>setTimeout(r,ms));`, S9 = 9 / 111195.08, LA = 14.4302, LO = 101.3712, tr = info.track = {};
      const geo = (k, lo = LO) => send('Emulation.setGeolocationOverride', { latitude: LA + k * S9, longitude: lo, accuracy: 8 });
      const step = async (nm, js, to = 60e3) => { stage = 'บันทึกเส้นทาง (F7): ' + nm; const r = await ev(`(async()=>{${W}${js}})()`, to).catch(e => 'error: ' + e.message); if (typeof r === 'string' && r) (r.startsWith('error') ? errs : warn).push(`[${stage}] ${r}`); return r };
      stage = 'บันทึกเส้นทาง (F7): อนุญาตตำแหน่ง';
      try { await send('Browser.grantPermissions', { origin: new URL(url).origin, permissions: ['geolocation'] }) } catch (e) { warn.push(`[${stage}] Browser.grantPermissions: ${e.message}`) }
      await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
      await send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await geo(0); stage = 'บันทึกเส้นทาง (F7): โหลดหน้า'; await send('Page.navigate', { url });
      if (!await waitMap()) warn.push(`[${stage}] แผนที่โหลดสไตล์ไม่เสร็จใน 45 วิ`); await sleep(2500);
      const okLoc = `document.getElementById('bLoc').click();for(let i=0;i<60&&!LOC.p;i++)await w(250);if(!LOC.p)return 'error: ตำแหน่งจำลองไม่มาถึง watchPosition';const t=document.getElementById('tk');if(!t||t.hidden||!document.getElementById('tk-b'))return 'error: เปิดตำแหน่งแล้วไม่มีปุ่มบันทึกเส้นทาง #tk-b';`;
      if (!await step('เปิดตำแหน่งของฉัน', okLoc + `return ''`)) {
        // Chrome ใส่เวลาของตำแหน่งจำลอง = ตอนตั้งค่า (หน้าโหลดช้า = เก่ากว่า 15 วิ จุดแรกไม่ถูกใช้) → ขยับ ~0.5 ม. ก่อนกดเริ่มทุกรอบ
        await geo(0.05); await sleep(600);
        await step('เริ่มบันทึก (กล่องก่อนเริ่มครั้งแรก)', `document.getElementById('tk-b').click();await w(300);const g=document.getElementById('tk-go');if(!g)return 'error: ไม่มีกล่องก่อนเริ่มครั้งแรก #tk-go';
          if(!/จอดับ/.test(document.getElementById('md-b').textContent)||!/ติดตั้งเป็นแอป/.test(document.getElementById('md-b').textContent))return 'error: กล่องไม่บอกข้อจำกัดจอดับ/ติดตั้งเป็นแอป';g.click();await w(400);
          return TK.on&&TK.P.length===1?'':'error: เริ่มแล้ว on='+TK.on+' จุด='+TK.P.length`);
        // เดิน 5 ก้าว ห่าง 9 ม. ทุก 3 วิ (~11 กม./ชม.) · ก้าวที่ 3 กระโดดไป ~1 กม. (ต้องถูกทิ้ง) แล้วเดินต่อจากจุดเดิม
        for (const [k, lo] of [[1], [2], [2, LO + 0.01], [3], [4]]) { await sleep(3000); stage = 'บันทึกเส้นทาง (F7): เดิน'; await geo(k, lo) }
        await sleep(1500);
        const n = await ev(`({n:TK.P.length,spd:TK.sk.spd,sw:!!(navigator.serviceWorker&&navigator.serviceWorker.controller)})`).catch(() => ({}));
        Object.assign(tr, { n: n.n, spd: n.spd, sw: n.sw }); // sw = หน้าอยู่ใต้ service worker (_site) — IndexedDB/ตำแหน่งต้องทำงานเหมือนเดิม if (n.n !== 5 || !(n.spd >= 1)) errs.push(`[บันทึกเส้นทาง (F7): กรองจุด] ต้องได้ 5 จุด และทิ้งจุดกระโดด ≥1 — ได้ ${n.n} จุด ทิ้งเพราะความเร็ว ${n.spd}`);
        await step('หยุด (แตะ ■ สองครั้ง)', `document.getElementById('tk-s').click();await w(200);if(!/แตะอีกครั้ง/.test(document.getElementById('tk-s').textContent))return 'error: แตะ ■ ครั้งแรกไม่ขึ้นยืนยัน';document.getElementById('tk-s').click();
          for(let i=0;i<240&&(TK.on||document.getElementById('md-t').textContent!=='บันทึกเส้นทางแล้ว');i++)await w(250);return TK.on?'error: หยุดแล้วยังบันทึกอยู่ (รอ 60 วิ)':''`, 90e3);
        const g = await ev(`(()=>{const L=UL.L.filter(l=>l.src==='gps'),f=L[0]&&L[0].fc.features[0];if(!f)return {e:'ไม่มีชั้น gps'};tkGpx(f,f.properties.name);const t=tkGpx.last,b=GIO.readGPX(t).features[0].properties,p=f.properties;closeModal();
          return {layers:L.length,feats:L[0].fc.features.length,type:f.geometry.type,n:f.geometry.coordinates.length,trkpt:(t.match(/<trkpt /g)||[]).length,time:(t.match(/<time>/g)||[]).length,ele:(t.match(/<ele>/g)||[]).length,rt:(b._t||[]).length,
           f:['เวลาเริ่ม','เวลาสิ้นสุด','ระยะ_กม','ขึ้นสะสม_ม','ลงสะสม_ม','จำนวนจุด'].filter(k=>p[k]==null),km:p['ระยะ_กม'],up:p['ขึ้นสะสม_ม'],dn:p['ลงสะสม_ม'],np:p['จำนวนจุด']}})()`).catch(e => ({ e: e.message }));
        stage = 'บันทึกเส้นทาง (F7): ชั้นของฉัน + GPX'; tr.gpx = g;
        if (g.e) errs.push(`[${stage}] ${g.e}`);
        else {
          if (g.layers !== 1 || g.feats !== 1 || g.type !== 'LineString' || g.n !== 5 || g.np !== 5) errs.push(`[${stage}] ต้องได้ 1 เส้น 5 จุด — ได้ ${g.layers} ชั้น ${g.feats} วัตถุ ${g.type} ${g.n} จุด`);
          if (g.trkpt !== 5 || g.time !== 5) errs.push(`[${stage}] GPX ต้องมี 5 <trkpt> และ <time> ทุกจุด — ได้ ${g.trkpt}/${g.time}`);
          if (g.rt !== 5) errs.push(`[${stage}] อ่าน GPX กลับได้เวลา ${g.rt} จุด`);
          if (g.ele !== 5 || g.f.length) warn.push(`[${stage}] <ele> ${g.ele}/5 · ช่องว่าง ${g.f.join(',') || '-'} (โหลดแบบจำลองความสูงจาก AWS ไม่ได้?)`);
        }
        await step('แนบกับรายงาน F1 (เลือกเส้นทางในฟอร์ม)', `await vfForm({lat:14.26532,lon:101.98765,t:Date.now()-36e5,sat:'NOAA-20',tam:'บุพราหมณ์',amp:'นาดี',prov:'ปราจีนบุรี'},null);const s=document.getElementById('vf-trk');if(!s)return 'error: ฟอร์มรายงานไม่มีช่องแนบเส้นทาง #vf-trk';
          if(s.options.length<2)return 'error: ไม่มีเส้นทางให้เลือก';s.value='0';const v=tkVfVal();closeModal();if(!v||v.c.length!==10||v.n!==5||!v.t0||!(v.t1>=v.t0))return 'error: ข้อมูลแนบผิด '+JSON.stringify(v);
          const D=tkDP(Array.from({length:3000},(_,i)=>[101+i*1e-5,14+Math.sin(i/30)*1e-4]),500);return D.length<=500?'':'error: ย่อแล้วเกิน 500 จุด'`);
        // รีโหลดกลางทาง → กล่องถาม → บันทึกต่อ
        await geo(4.05); await sleep(600);
        await step('เริ่มรอบที่ 2', `tkStart();await w(400);return TK.on?'':'error: เริ่มรอบที่ 2 ไม่ได้'`);
        for (const k of [5, 6]) { await sleep(3000); stage = 'บันทึกเส้นทาง (F7): เดินรอบที่ 2'; await geo(k) }
        await sleep(1500);
        const n0 = await ev(`(async()=>({n:TK.P.length,db:(await TKDB.pts(TK.k)).length}))()`, 30e3).catch(e => ({ e: e.message }));
        tr.reload = { n: n0.n, db: n0.db }; if (!(n0.n >= 2) || n0.db !== n0.n) errs.push(`[บันทึกเส้นทาง (F7): IndexedDB] ทุกจุดต้องอยู่ใน fm-tk — จุด ${n0.n} ใน DB ${n0.db}`);
        stage = 'บันทึกเส้นทาง (F7): รีโหลดกลางทาง'; await send('Page.reload', { ignoreCache: false }); if (!await waitMap()) warn.push(`[${stage}] แผนที่โหลดสไตล์ไม่เสร็จใน 45 วิ`);
        await step('รีโหลดกลางทาง → กล่องถาม → บันทึกต่อ', `for(let i=0;i<40&&!document.getElementById('tk-r1');i++)await w(250);if(!document.getElementById('tk-r1')||!document.getElementById('tk-r2')||!document.getElementById('tk-r3'))return 'error: รีโหลดแล้วไม่มีกล่องถาม บันทึกต่อ/จบและเก็บ/ทิ้ง';
          if(!/ยังบันทึกไม่จบ/.test(document.getElementById('md-t').textContent))return 'error: หัวกล่องผิด';document.getElementById('tk-r1').click();for(let i=0;i<40&&!LOC.p;i++)await w(250);await w(500);
          return TK.on&&!TK.ps&&TK.P.length===${n0.n | 0}&&LOC.w!=null?'':'error: บันทึกต่อแล้ว on='+TK.on+' ps='+TK.ps+' จุด='+TK.P.length+' (ควร ${n0.n | 0})'`);
        await step('บันทึกต่อแล้วหยุด = ชั้นที่ 2', `TK.cf=1;tkStopAsk();for(let i=0;i<240&&TK.on;i++)await w(250);closeModal();const L=UL.L.filter(l=>l.src==='gps');return L.length===2?'':'error: ชั้น gps '+L.length+' (ควร 2)'`, 90e3);
        // ทิ้ง = ลบจาก fm-tk (แตะสองครั้ง)
        await geo(6.05); await sleep(600);
        await step('เริ่มรอบที่ 3', `tkStart();await w(600);return TK.on&&TK.P.length>=1?'':'error: รอบที่ 3 ไม่มีจุดแรก (จุด '+TK.P.length+')'`);
        stage = 'บันทึกเส้นทาง (F7): รีโหลดรอบที่ 3'; await send('Page.reload', { ignoreCache: false }); await waitMap();
        await step('รีโหลด → ทิ้ง (แตะสองครั้ง)', `for(let i=0;i<40&&!document.getElementById('tk-r3');i++)await w(250);const b=document.getElementById('tk-r3');if(!b)return 'error: ไม่มีปุ่มทิ้ง';b.click();await w(150);if(document.getElementById('md').hidden)return 'error: แตะทิ้งครั้งแรกปิดกล่องทันที (ต้องยืนยัน)';
          b.click();await w(800);const A=await TKDB.all();return A.length?'error: ทิ้งแล้วยังเหลือใน fm-tk '+A.length:''`);
      }
      // มือถือ: แถบไม่ทับคอลัมน์ปุ่ม/ป้ายดาวเทียม/แผ่นล่าง (ก่อนและระหว่างบันทึก)
      await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      stage = 'บันทึกเส้นทาง (F7): มือถือ โหลดหน้า'; await send('Page.navigate', { url }); await waitMap(); await sleep(2500);
      const lay = `const R=s=>{const e=document.querySelector(s);if(!e||!e.getClientRects().length||getComputedStyle(e).display==='none')return null;const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom}},X=(a,b)=>a&&b&&a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1,
        k=R('#tk'),c=R('#ctl'),o=R('#orb'),s=R('#left');(window.__ckTk=window.__ckTk||[]).push({k,c,o,s});if(!k)return 'error: ไม่มีแถบ #tk';if(X(k,c))return 'error: แถบทับคอลัมน์ปุ่ม';if(s&&k.b>s.t+1)return 'error: แถบทับแผ่นล่าง';if(X(k,o))return o.b+8+(k.b-k.t)>((s&&s.t)||innerHeight)-8?'เตือน: ไม่มีที่ว่างใต้กล่องดาวเทียม (ขยายอยู่) แถบโหมดย่อทับส่วนล่างของกล่อง':'error: แถบทับป้ายดาวเทียมทั้งที่มีที่ว่าง';return ''`;
      const m0 = await step('มือถือ: เปิดตำแหน่ง', okLoc + lay);
      if (!m0 || !String(m0).startsWith('error')) {
        await step('มือถือ: ระหว่างบันทึก', `tkStart();await w(600);if(!TK.on)return 'error: เริ่มบันทึกไม่ได้';${lay}`);
        await step('มือถือ: หยุด (1 จุด = ไม่สร้างเส้น)', `TK.cf=1;tkStopAsk();for(let i=0;i<80&&TK.on;i++)await w(250);return TK.on?'error: ยังบันทึกอยู่':''`);
        // WK นำทางเดินเท้า (22 พ.ย. 69): ปุ่ม #d-wk ในแผงรายละเอียด → แผง #wk (ระยะ/จุดจอดรถ/บันทึกเส้นทาง F7) ไม่ทับคอลัมน์ปุ่ม/แถบ #tk/ไม่ล้นจอ
        //  · เข็มทิศจำลอง (หันตะวันตก เป้าหมายทิศเหนือ) = "เบี่ยงขวา 90° · ทาง 3 นาฬิกา" · เดินเข้าเขตพิกเซล 375 ม. = กล่องแจ้ง + ปุ่มบันทึกผลตรวจ · กลับจุดจอดรถ · จบ (แตะสองครั้ง) ล้าง fm-wk
        await geo(0.1); await sleep(600);
        const lw = `const R=s=>{const e=document.querySelector(s);if(!e||!e.getClientRects().length||getComputedStyle(e).display==='none')return null;const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom}},X=(a,b)=>a&&b&&a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1,
          k=R('#wk'),c=R('#ctl'),t=R('#tk');(window.__ckWk=window.__ckWk||[]).push({k,c,t});if(!k)return 'error: ไม่มีแผง #wk';if(X(k,c))return 'error: แผงนำทางทับคอลัมน์ปุ่ม';if(X(k,t))return 'error: แผงนำทางทับแถบบันทึกเส้นทาง';if(k.b>innerHeight+1)return 'error: แผงนำทางล้นจอล่าง';`;
        const w0 = await step('นำทางเดินเท้า (WK): เริ่มจากแผงรายละเอียด', `openDetail({lat:${LA}+600/111195.08,lon:${LO},t:Date.now()-36e5,sat:'NOAA-20',tam:'ทดสอบ',amp:'ทดสอบ',prov:'ทดสอบ',ns:'api'});await w(1200);const b=document.getElementById('d-wk');if(!b)return 'error: ไม่มีปุ่ม #d-wk';b.click();
          for(let i=0;i<40&&!(WK.car&&document.getElementById('wk-d')&&/ม\\./.test(document.getElementById('wk-d').textContent));i++)await w(250);
          if(!WK.on)return 'error: กดแล้วไม่เข้าโหมดนำทาง';if(!WK.car)return 'error: ไม่ปักจุดจอดรถ';const d=document.getElementById('wk-d').textContent;if(!/^(59|60)\\d ม\\.$/.test(d))return 'error: ระยะผิด (ควร ~600 ม.) '+d;if(!document.body.classList.contains('wkon'))return 'error: ไม่ซ่อนแผ่นล่าง (wkon)';
          ${lw}return TK.on?'':'เตือน: ไม่ได้เริ่มบันทึกเส้นทางให้'`);
        if (!w0 || !String(w0).startsWith('error')) {
          await step('นำทางเดินเท้า (WK): เข็มทิศจำลอง', `dispatchEvent(new DeviceOrientationEvent(WK.ori,{alpha:90,beta:10,gamma:0,absolute:true}));wkUpd();const r=document.getElementById('wk-r').textContent;
            return WK.h===270&&/ขวา 90°/.test(r)&&/3 นาฬิกา/.test(r)?'':'error: หันตะวันตก เป้าหมายทิศเหนือ ต้องได้ "เบี่ยงขวา 90° · ทาง 3 นาฬิกา" — ได้ h='+WK.h+' "'+r+'"'`);
          await geo(60); await sleep(1200);
          await step('นำทางเดินเท้า (WK): เข้าเขตพิกเซล', `const a=document.getElementById('wk-a');if(!(WK.arr&1)||!a||a.hidden||!/เขตพิกเซล/.test(a.textContent))return 'error: อยู่ห่างจุดกลาง 60 ม. ไม่แจ้งว่าอยู่ในเขตพิกเซล';if(!document.getElementById('wk-f'))return 'error: ไม่มีปุ่มบันทึกผลตรวจ';${lw}return ''`);
          // เดินกลับตามรอยเดิม (24 ธ.ค. 69): รอยจำลองรูปตัว L ใน TK.P (ไม่เขียน IndexedDB) → ระยะตามรอย ~700 ม. · ออกนอกรอย · สลับเส้นตรง
          await step('นำทางเดินเท้า (WK): ตามรอยเดิม', `const tk=TK.P,on=TK.on,car=WK.car,lp=LOC.p,X=(x,y)=>[car[0]+x/107680,car[1]+y/111195],R=[];for(let y=0;y<=300;y+=10)R.push([...X(0,y),1,5,300]);for(let x=10;x<=400;x+=10)R.push([...X(x,300),1,5,300]);
            const T=()=>document.getElementById('wk-n').textContent+' | '+document.getElementById('wk-d').textContent+' | '+document.getElementById('wk-w').textContent,F=async(x,y)=>{const p=X(x,y);LOC.p=[p[0],p[1],8];wkBkFix(p,8);wkUpd()};
            try{TK.P=R;TK.on=true;LOC.p=[...X(400,300),8];wkToggle();for(let i=0;i<40&&!WK.bk;i++)await w(250);if(!WK.bk)return 'error: กดกลับจุดจอดรถแล้วไม่ตามรอยเดิม';wkUpd();const t0=T();if(!/ตามรอยเดิม/.test(t0)||!/\\| 6[789]0 ม|\\| 700 ม/.test(t0))return 'error: ระยะตามรอยผิด (ควร ~690 ม.) '+t0;
              await F(200,300);if(WK.bk.off||Math.abs(wkBrg(X(200,300),WK.bk.q)-270)>3)return 'error: กลางรอยลูกศรต้องชี้ตะวันตก';
              await F(200,220);await F(200,215);if(!WK.bk.off||!/ออกนอกรอยเดิม/.test(T()))return 'error: ห่างรอย 85 ม. ไม่เตือน '+T();await F(0,150);if(WK.bk.off)return 'error: กลับเข้ารอยแล้วยังเตือน';
              if(map.getLayer('wk-bk')==null)return 'error: ไม่มีชั้นเส้นรอยเดิม';document.getElementById('wk-k').click();await w(100);if(WK.bk||/ตามรอยเดิม/.test(document.getElementById('wk-n').textContent))return 'error: สลับเป็นเส้นตรงไม่ได้';return ''}
            finally{TK.P=tk;TK.on=on;LOC.p=lp;if(WK.m==='c')wkToggle();wkArr([lp[0],lp[1]],8);wkBar()}`);
          // SQD ติดตามทีม (24 ธ.ค. 69): เซิร์ฟเวอร์จำลองในหน้า (แทน sqdApi — ไม่ยิง Worker จริง) → สร้างภารกิจ · แชร์สด · เช็กอิน · ไม่มีสัญญาณ = เข้าคิว · จบ
          await step('ติดตามทีม (SQD): สร้าง แชร์สด เช็กอิน จบ', `const o={tok:UL.tok,me:UL.me,lp:LOC.p,lq:LOC.q,cf:window.confirm,tk:localStorage.getItem('fm-ultk')},DB=[],S={off:0,sh:0};
            try{await lzJs('sqd');UL.tok='x';UL.me={u:'ck',d:'ผู้ทดสอบ'};localStorage.setItem('fm-ultk','"x"');window.confirm=()=>true;const real=sqdApi,now=Date.now(),M={id:'m1',n:'ทดสอบ <b>',c:'ABC234',t0:now,x:now+36e5,la:${LA},lo:${LO},d:'ผู้ทดสอบ',own:true};
              sqdApi=async(p,q)=>{if(S.off)throw Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');if(!p)return q&&q.method?{m:M}:{list:[]};if(p==='/m1/end')return{ok:true};const b=q&&q.json||{s:+p.split('s=')[1]};if('sh'in b)S.sh=b.sh;(b.p||[]).forEach(z=>DB.push(['me',...z]));return{now:Date.now(),m:M,me:'me',mem:[{h:'me',d:'ผู้ทดสอบ',tn:'ทีม 1',sh:S.sh,t:Date.now()},{h:'b2',d:'อื่น',tn:'ทีม <i>2',sh:1,t:Date.now()-6e5}],p:DB.slice(b.s||0).concat(b.s?[]:[['b2',Date.now()-6e5,${LA}+.01,${LO},9,0,'']]),s:DB.length}};
              try{sqdOpen();await w(400);if(document.getElementById('sqd').hidden)return 'error: แผงไม่เปิด';document.getElementById('sqd-nn').value='t';document.querySelector('#sqd [data-f=nw] button').click();await w(500);if(!SQD.m)return 'error: สร้างภารกิจไม่ได้';
                LOC.q={coords:{longitude:${LO},latitude:${LA},accuracy:8},timestamp:Date.now()};LOC.p=[${LO},${LA},8];document.getElementById('sqd-sh').click();await w(400);if(!SQD.sh||!DB.some(z=>z[5]===0))return 'error: แชร์สดไม่ส่งตำแหน่ง';
                S.off=1;document.querySelector('#sqd [data-ck="ถึงจุดไฟ"]').click();await w(300);if(SQD.q.length!==1||!/รอส่ง 1 จุด/.test(document.getElementById('sqd-p').textContent))return 'error: ไม่มีสัญญาณแล้วไม่เข้าคิว';
                S.off=0;await sqdSync();if(SQD.q.length||!DB.some(z=>z[5]===1&&z[6]==='ถึงจุดไฟ'))return 'error: สัญญาณกลับมาแล้วไม่ส่งคิว';const tx=document.getElementById('sqd-c');if(tx.querySelector('i:not(.d),#sqd-m b b'))return 'error: ชื่อทีมไม่ผ่าน esc';if(!/ขาดสัญญาณ/.test(tx.textContent))return 'error: ทีมที่เงียบ 10 นาทีไม่ขึ้นขาดสัญญาณ';
                if(!map.getLayer('sq-l')||!document.querySelector('.sqm'))return 'error: ไม่มีเส้น/หมุดทีมบนแผนที่';localStorage.removeItem('fm-ultk');sqdTick();if(SQD.sh||!SQD.m||document.querySelector('.sqm')||!document.getElementById('sqd').hidden)return 'error: ออกจากระบบแล้วตำแหน่งทีมยังค้าง';localStorage.setItem('fm-ultk','"x"');sqdOpen();await w(400);if(!document.querySelector('.sqm'))return 'error: เข้าสู่ระบบใหม่แล้วภารกิจไม่กลับมา';document.querySelector('#sqd [data-q=end]').click();await w(400);if(SQD.m||localStorage.getItem('fm-sqd')&&localStorage.getItem('fm-sqd')!=='null'||document.querySelector('.sqm'))return 'error: จบภารกิจแล้วยังค้าง';return ''}
              finally{sqdApi=real;if(SQD.m)sqdClear();SQV.op=0;document.getElementById('sqd').hidden=true}}
            finally{UL.tok=o.tok;UL.me=o.me;LOC.p=o.lp;LOC.q=o.lq;window.confirm=o.cf;if(o.tk==null)localStorage.removeItem('fm-ultk');else localStorage.setItem('fm-ultk',o.tk)}`);
          await step('นำทางเดินเท้า (WK): กลับจุดจอดรถ → จบ', `document.getElementById('wk-c').click();await w(300);if(WK.m!=='c'||!/จุดจอดรถ/.test(document.getElementById('wk-n').textContent))return 'error: สลับเป็นกลับจุดจอดรถไม่ได้';
            const x=document.getElementById('wk-x');x.click();await w(150);if(!WK.on)return 'error: แตะจบครั้งแรกจบทันที (ต้องยืนยัน)';document.getElementById('wk-x').click();await w(300);
            if(WK.on||!document.getElementById('wk').hidden||localStorage.getItem('fm-wk')||document.body.classList.contains('wkon'))return 'error: จบแล้วยังค้าง on='+WK.on;return ''`);
        }
        await step('นำทางเดินเท้า (WK): หยุดบันทึกเส้นทาง', `if(TK.on){TK.cf=1;tkStopAsk();for(let i=0;i<160&&TK.on;i++)await w(250)}closeModal();return TK.on?'error: ยังบันทึกอยู่':''`, 60e3);
        tr.walk = await ev('window.__ckWk||null').catch(() => null);
      }
      tr.mob = await ev('window.__ckTk||null').catch(() => null);
      await send('Emulation.clearGeolocationOverride').catch(() => { });
    }

    // ---------- F4 แดชบอร์ด ?dash (17 พ.ย. 69): จอ TV 1920×1080 + มือถือ 390 · ไม่มี error · KPI ตรง summary.json (และการ์ดหลัก) · ไม่ล้น ----------
    // KPI ที่คาด = ผลรวม areas ใน summary.json (ไม่รวมคีย์ "ดงใหญ่" เมื่อ S.xdy) คิดใน Node แยกจากโค้ดหน้าเว็บ · ไม่มี summary.json ในโฟลเดอร์ (ตรวจราก repo) = เทียบกับไฟล์ที่หน้าโหลดมาจากเว็บ
    {
      let SUM = null; try { SUM = JSON.parse(fs.readFileSync(path.join(DIR, 'summary.json'), 'utf8')) } catch (e) { }
      const exp = (J, x) => { const E = Object.entries(J.areas || {}).filter(([k]) => !(x && /ดงใหญ่/.test(k))), t = f => E.reduce((a, [, o]) => a + (o[f] || 0), 0), fy = t('fy'), prv = t('prv'); return { fy, prv, pfull: t('pfull'), pct: prv ? Math.round((fy - prv) / prv * 100) : null } };
      for (const [nm, w, h] of [['1920', 1920, 1080], ['390', 390, 844]]) {
        const mob = w < 768; stage = `แดชบอร์ด ?dash ${nm}`;
        await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: mob });
        await send('Emulation.setTouchEmulationEnabled', mob ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
        await send('Page.navigate', { url: url + '?dash' }); await waitMap(); await sleep(2000);
        const r = await ev(`(async()=>{for(let k=0;k<80&&!(typeof DS!=='undefined'&&DS.lt);k++)await new Promise(r=>setTimeout(r,250));
          const e=[],d=document.getElementById('ds');if(!d||d.hidden)return{e:'?dash แล้วไม่เปิดแผ่น #ds'};if(!DS.lt)return{e:'แดชบอร์ดไม่ได้โหลดข้อมูลใน 20 วิ'};
          const R=d.getBoundingClientRect();if(R.width<innerWidth-1||R.height<innerHeight-1)e.push('แผ่น #ds ไม่เต็มจอ');
          const kd=document.getElementById('ds-kp').dataset.k;let k=null;try{k=JSON.parse(kd)}catch(_){}
          const J=DS.J['summary.json'];if(J&&!k)e.push('ไม่มีค่า KPI (data-k)');
          if(J&&k){const c=dsKpi(J,!!S.xdy);if(c.fy!==k.fy||c.prv!==k.prv||c.pfull!==k.pfull)e.push('KPI ไม่ตรง dsKpi(summary)');
            const t=document.querySelector('#ds-kfy b').textContent.replace(/[^0-9]/g,'');if(t!==String(k.fy))e.push('ตัวเลขบนไทล์ '+t+' ≠ '+k.fy)}
          const ov=document.documentElement.scrollWidth-innerWidth,b=document.getElementById('ds-b'),hx=b.scrollWidth-b.clientWidth,vy=b.scrollHeight-b.clientHeight;
          if(ov>1||hx>1)e.push('ล้นแนวนอน '+Math.max(ov,hx)+' px');
          try{const fd=JSON.parse(document.getElementById('ds-fd').dataset.k||'null'),yr=JSON.parse(document.getElementById('ds-yr').dataset.k||'null');if(!fd||!yr)e.push('การ์ดไฟป่าที่ตรวจพบ/ตารางย้อนหลังไม่มี data-k');else{const n=XT.filter(r=>r.fy===fd.F&&xXT(r)).length,t=+document.querySelector('#ds-kfd b').textContent.replace(/[^0-9]/g,''),c=yr[yr.length-1];if(fd.n!==n||t!==n)e.push('ไฟป่าที่ตรวจพบ '+fd.n+'/ไทล์ '+t+' ≠ XT '+n);if(k&&c[0]===k.F&&c[1]!==k.fy)e.push('ตารางย้อนหลังปีงบ '+k.F+' '+c[1]+' ≠ KPI '+k.fy);if(k&&yr.length>1&&yr[yr.length-2][1]!==k.prv)e.push('ตารางย้อนหลังปีก่อนช่วงเดียวกัน '+yr[yr.length-2][1]+' ≠ KPI '+k.prv);if(c[3]!==n)e.push('ตารางย้อนหลังไฟป่าปีนี้ '+c[3]+' ≠ '+n)}}catch(x){e.push('ตรวจการ์ดไฟป่า: '+x.message)}
          const empty=[...document.querySelectorAll('#ds-g>section')].filter(s=>!s.textContent.trim()).map(s=>s.id);if(empty.length)e.push('การ์ดว่าง '+empty.join(','));
          const T0=thDay(),F=fyOfDay(T0),T=T0-fy0(F),cf=typeof fyNow==='function'&&fyNow(F,T)?fyNow(F,T)[T]:null;
          const n24=hsK().filter(h=>ageH(h)<24).length,d24=+document.querySelector('#ds-k24 b').textContent.replace(/[^0-9]/g,'');if(n24!==d24)e.push('ไทล์ 24 ชม. '+d24+' ≠ การ์ดหลัก '+n24);
          return{e:e.join(' ; '),k,x:!!S.xdy,web:Object.keys(DS.web),card:cf,vy,files:Object.keys(DS.J).length}})()`, 60e3).catch(e => ({ e: e.message }));
        if (r.e) errs.push(`[${stage}] ${r.e}`);
        if (r.k) {
          const ref = SUM && !r.web.includes('summary.json') ? SUM : null;
          if (ref) { const x = exp(ref, r.x); for (const f of ['fy', 'prv', 'pfull', 'pct']) if (x[f] !== r.k[f]) errs.push(`[${stage}] KPI ${f} ${r.k[f]} ≠ summary.json ${x[f]}`) }
          else warn.push(`[${stage}] ไม่มี summary.json ในโฟลเดอร์ที่ตรวจ — เทียบกับไฟล์ที่หน้าโหลดจากเว็บเท่านั้น (${r.web.join(', ') || '-'})`);
          if (ref && r.card != null && r.card !== r.k.fy) warn.push(`[${stage}] สะสมปีงบในการ์ดหลัก ${r.card} ≠ แดชบอร์ด ${r.k.fy} (live.json/API คนละรอบกับ summary.json?)`);
        }
        if (!mob && r.vy > 2) warn.push(`[${stage}] เนื้อหาเกินจอ 1080 (${r.vy} px) — จอ TV ต้องเลื่อน`);
        (info.dash = info.dash || {})[nm] = { k: r.k || null, xdy: r.x, card: r.card, web: r.web, files: r.files, vy: r.vy };
        if (!mob) { stage = 'แดชบอร์ด: ปิด/เปิดจากปุ่ม #bDash';
          const c = await ev(`(async()=>{document.getElementById('ds-x').click();if(!document.getElementById('ds').hidden)return 'error: กด × แล้วแดชบอร์ดไม่ปิด';const b=document.getElementById('bDash');if(!b)return 'error: ไม่มีปุ่ม #bDash ในแผงซ้าย';b.click();await new Promise(r=>setTimeout(r,800));if(document.getElementById('ds').hidden)return 'error: กด #bDash แล้วไม่เปิด';document.getElementById('ds-xd').click();await new Promise(r=>setTimeout(r,300));const k=JSON.parse(document.getElementById('ds-kp').dataset.k||'{}');document.getElementById('ds-xd').click();return k.x===!S.xdy?'':'error: ปุ่มดงใหญ่ในแดชบอร์ดไม่เปลี่ยน S.xdy'})()`).catch(e => 'error: ' + e.message);
          if (c) (c.startsWith('error') ? errs : warn).push(`[${stage}] ${c}`) }
      }
      await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    }

    // ---------- ?debug=1 (A3) · fetchT เกินเวลา + ออฟไลน์แล้วกด ↻ (A2) ----------
    stage = 'debug: โหลดหน้า ?debug=1';
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await send('Page.navigate', { url: url + '?debug=1' });
    if (!await waitMap()) warn.push(`[${stage}] แผนที่โหลดสไตล์ไม่เสร็จใน 45 วิ`);
    await sleep(2000);
    const chk = (r, ex) => { if (r) (r.startsWith('error') ? errs : warn).push(`[${stage}] ${r}`); if (ex) info.debug = Object.assign(info.debug || {}, ex) };
    stage = 'debug: __LOG/fetchT เกินเวลา';
    chk(await ev(`(async()=>{const r=[];
      if(!Array.isArray(window.__LOG)||typeof dbg!=='function'||typeof fetchT!=='function')return 'error: ไม่มี __LOG/dbg/fetchT';
      if(window.__OLD||document.getElementById('oldb'))r.push('error: เบราว์เซอร์ปกติแต่ขึ้นกล่องเบราว์เซอร์รุ่นเก่า');
      if(!document.querySelector('#attr #dg-cp'))r.push('error: ?debug=1 แล้วไม่มีปุ่ม #dg-cp ใน #attr');
      const t0=Date.now(),e=await fetchT('__hang',{},800).then(()=>null,e=>e),ms=Date.now()-t0;
      if(!e||e.name!=='TimeoutError')r.push('error: fetchT ไม่ตัดเมื่อเกินเวลา ('+(e&&e.name)+')');else if(ms>4000)r.push('error: fetchT ตัดช้า '+ms+' ms');
      if(!__LOG.some(x=>/__hang/.test(x.tag)&&x.name==='TimeoutError'))r.push('error: __LOG ไม่มีรายการเกินเวลาของ fetchT');
      return r.join(' ; ')})()`).catch(e => 'error: ' + e.message));
    stage = 'debug: ออฟไลน์แล้วกด ↻';
    await send('Network.enable');
    await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    const n0 = await ev('__LOG.length'), ts = Date.now();
    await ev(`(()=>{const t=document.getElementById('toast');if(t)t.classList.remove('show');document.getElementById('rf').click()})()`);
    let tt = '';
    for (let i = 0; i < 44 && !tt; i++) { await sleep(500); tt = await ev(`(()=>{const t=document.getElementById('toast');return t&&t.classList.contains('show')&&/ดึงข้อมูล|ต้นทาง/.test(t.textContent)?t.textContent:''})()`).catch(() => '') }
    const sec = Math.round((Date.now() - ts) / 100) / 10;
    await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    const n1 = await ev('__LOG.length');
    chk(!tt ? 'error: ออฟไลน์แล้วกด ↻ ไม่มี toast ภายใน 22 วิ (ค้าง?)' : /ดึงข้อมูลใหม่แล้ว/.test(tt) ? 'error: ออฟไลน์แต่ toast บอกว่าดึงข้อมูลสำเร็จ' : n1 > n0 ? '' : 'error: ออฟไลน์แล้ว __LOG ไม่มีรายการเพิ่ม', { offline: { toast: tt, sec, log: n1 - n0 } });
    stage = 'debug: คัดลอกบันทึกข้อผิดพลาด';
    await sleep(1500);
    chk(await ev(`(async()=>{document.getElementById('dg-cp').click();await new Promise(r=>setTimeout(r,800));let j;try{j=JSON.parse(dgCopy.last||'')}catch(e){return 'error: กดปุ่มแล้วไม่ได้ JSON'}
      const x=document.getElementById('dg-tx');if(x){x.onblur=null;x.remove()}return j.ua&&j.ver&&Array.isArray(j.log)&&j.log.length?'':'error: JSON ไม่มี ua/ver/log'})()`).catch(e => 'error: ' + e.message), { copy: await ev('dgCopy.how||""').catch(() => '') });

    // ---------- กล่องเบราว์เซอร์รุ่นเก่า (D8): ลบ DecompressionStream ก่อนสคริปต์ของหน้า ----------
    stage = 'เบราว์เซอร์รุ่นเก่า (จำลอง)';
    const e0 = errs.length, sc = await send('Page.addScriptToEvaluateOnNewDocument', { source: 'delete window.DecompressionStream' });
    await send('Page.navigate', { url }); await sleep(3000);
    const ob = await ev(`(async()=>{for(let i=0;i<48&&!document.getElementById('oldb');i++)await new Promise(r=>setTimeout(r,250));const d=document.getElementById('oldb');if(!d)return 'error: ไม่ขึ้นกล่อง #oldb';const r=d.getBoundingClientRect();
      if(getComputedStyle(d).display==='none'||r.width<innerWidth*.9||r.height<innerHeight*.9)return 'error: กล่องไม่เต็มจอ';return /เบราว์เซอร์รุ่นเก่า/.test(d.innerText)&&window.__OLD===1?'':'error: ข้อความ/ธง __OLD ไม่ตรง'})()`).catch(e => 'error: ' + e.message);
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: sc.identifier });
    // error ของแอปที่ยังทำงานต่อหลังกล่อง (เบราว์เซอร์จริงไม่ได้เก่า) ไม่นับ
    warn.push(...errs.splice(e0)); chk(ob);

    // ---------- PWA (D1): service worker ลงทะเบียน · manifest + ติดตั้งได้ (CDP) · ปิดเน็ต/เว็บล่มแล้วรีโหลดหน้ายังขึ้น ----------
    stage = 'PWA: ลงทะเบียน service worker';
    await send('Page.navigate', { url }); await waitMap(); await sleep(2000);
    const sw = await ev(`(async()=>{if(!('serviceWorker' in navigator))return{e:'ไม่มี serviceWorker'};const r=await Promise.race([navigator.serviceWorker.ready,new Promise(z=>setTimeout(()=>z(null),20000))]);
      if(!r)return{e:'service worker ไม่พร้อมใน 20 วิ'};const v=await new Promise(z=>{const c=new MessageChannel();navigator.serviceWorker.addEventListener('message',m=>z(m.data&&m.data.sw),{once:true});r.active.postMessage('version');setTimeout(()=>z('?'),3000)});
      return{scope:r.scope,state:r.active&&r.active.state,ctl:!!navigator.serviceWorker.controller,ver:v}})()`).catch(e => ({ e: e.message }));
    chk(sw.e ? 'error: ' + sw.e : sw.state !== 'activated' ? 'error: service worker ไม่ activated (' + sw.state + ')' : '', { pwa: { sw: sw.ver, scope: sw.scope && sw.scope.replace(/^https?:\/\/[^/]+/, '') } });
    // รีโหลดออนไลน์ 1 ครั้ง (หน้าอยู่ใต้ service worker แล้ว → เก็บแคชระหว่างใช้งาน)
    await send('Page.reload', { ignoreCache: false }); await waitMap(); await sleep(3000);
    // เก็บความสูงไว้ในเครื่อง (pwaDem 20 ธ.ค. 69): ครบทุกแผ่น → ฐาน "ถนน" มีเงาใต้ถนน · ปิดเน็ตแล้วอ่านได้ (ตรวจท้ายขั้นปิดเน็ต)
    stage = 'PWA: เก็บความสูง/เงาภูเขา';
    chk(await ev(`(async()=>{window.confirm=()=>true;if(document.getElementById('pwa-dem').hidden)return 'error: ไม่มีปุ่มเก็บความสูง';await pwaDem();const m=hsDem();if(!m||!m.ok)return 'error: เก็บไม่ครบ '+JSON.stringify(m);
      const b0=S.base,q=b=>document.querySelector('#seg [data-b="'+b+'"]').click();q('detail');let i=0;for(;i<60&&!(S.base==='detail'&&map.getLayer('hs')&&map.getLayer('cons-f'));i++)await new Promise(r=>setTimeout(r,250));
      const L=map.getStyle().layers.map(l=>l.id),h=L.indexOf('hs');q(b0);for(let k=0;k<60&&!(S.base===b0&&map.getLayer('cons-f'));k++)await new Promise(r=>setTimeout(r,250));
      return h<0?'error: ฐานถนนไม่มีเงาภูเขา':h>L.indexOf('cons-f')?'error: เงาอยู่เหนือแนวเขต':''})()`).catch(e => 'error: ' + e.message));
    stage = 'PWA: manifest/ติดตั้งได้';
    const man = await send('Page.getAppManifest').catch(e => ({ e: e.message }));
    const ins = await send('Page.getInstallabilityErrors').catch(e => ({ e: e.message }));
    const mErr = (man.errors || []).filter(x => x.critical).map(x => x.message), iErr = (ins.installabilityErrors || []).map(x => x.errorId + (x.errorArguments || []).map(a => ' ' + a.value).join(''));
    chk(man.e ? 'error: อ่าน manifest ไม่ได้ ' + man.e : !man.url ? 'error: ไม่พบ <link rel="manifest">' : mErr.length ? 'error: manifest ผิด ' + mErr.join(' ; ') : iErr.length ? 'error: ติดตั้งเป็นแอปไม่ได้ (' + iErr.join(', ') + ')' : '', { pwa: Object.assign(info.debug && info.debug.pwa || {}, { installable: !iErr.length && !mErr.length }) });
    // ปิดเน็ต: หน้าเว็บ offline + เซิร์ฟเวอร์ในเครื่องหยุดตอบ (service worker เป็นอีก target ที่ emulate ไม่ถึง จึงตัดต้นทางจริงด้วย)
    stage = 'PWA: ปิดเน็ตแล้วรีโหลด';
    const e1 = errs.length;
    await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    srv.close(); if (srv.closeAllConnections) srv.closeAllConnections();
    await send('Page.reload', { ignoreCache: false });
    let up = false; for (let i = 0; i < 50 && !up; i++) { await sleep(500); up = await ev(`typeof map!=='undefined'&&!!map&&!!map.getSource&&!!map.getSource('cons')`).catch(() => false) }
    await sleep(4000);
    const dem = await ev(`(async()=>{const e=await demTile(13,6400,3766);let a=1e9,b=-1e9;for(const v of e){if(v<a)a=v;if(v>b)b=v}const c=await fetch('data/dem15/6/49/29.png');return c.ok&&b>a&&b<1500&&a>-50?'':'error: ออฟไลน์อ่านความสูงไม่ได้ '+a+'..'+b})()`).catch(e => 'error: ความสูงออฟไลน์: ' + e.message);
    const off = await ev(`({title:document.title,kp:/\\d/.test((document.getElementById('p-kp')||{}).innerText||''),hd:typeof HD!=='undefined'?HD.length:0,cons:!!(map.getSource&&map.getSource('cons')),bar:((document.getElementById('pwa-bar')||{}).innerText||'').replace(/\\s+/g,' '),barOn:!!document.getElementById('pwa-bar')&&!document.getElementById('pwa-bar').hidden,at:typeof getHotspots!=='undefined'&&getHotspots.at||0,live:typeof LIVE!=='undefined'?LIVE.length:-1})`).catch(e => ({ e: e.message }));
    // error ระหว่างออฟไลน์ (ไทล์/ฟอนต์ภายนอกโหลดไม่ได้) เป็นเรื่องปกติ → คำเตือน
    warn.push(...errs.splice(e1));
    chk(off.e ? 'error: ' + off.e : !up ? 'error: ปิดเน็ตแล้วรีโหลด หน้าเว็บไม่ขึ้น (ไม่มีแผนที่/แนวเขต)' : !(off.kp && off.hd && off.cons) ? 'error: ออฟไลน์แล้วการ์ด/ข้อมูลย้อนหลัง/แนวเขตไม่ครบ ' + JSON.stringify(off) : !off.barOn ? 'error: ออฟไลน์แต่ไม่ขึ้นแถบสถานะออฟไลน์' : dem || '',
      { pwa: Object.assign(info.debug && info.debug.pwa || {}, { offline: { bar: off.bar, hd: off.hd, live: off.live, at: off.at ? new Date(off.at).toISOString() : null } }) });
    await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await send('Page.navigate', { url: 'about:blank' });
    return { errs, warn, net, info };
  } catch (e) { return { skip: 'ตรวจในเบราว์เซอร์ไม่สำเร็จ: ' + e.message, errs, warn, net } }
  finally { await done() }
}

(async () => {
  const file = path.join(DIR, 'index.html');
  if (!fs.existsSync(file)) { console.error('ไม่พบ', file); return quit(CI ? 0 : 1) }
  const html = fs.readFileSync(file), sha = crypto.createHash('sha1').update(html).update(fs.readFileSync(__filename)).digest('hex'); /* 1 ธ.ค. 69: รวมโค้ดตัวตรวจ — แก้แค่ check_site.js แล้ว index.html เดิม เคยใช้ผล 'ไม่ผ่าน' เก่าซ้ำทุกรอบ (Pages ค้างฉบับเก่า) */
  const res = { at: new Date().toISOString(), sha, ok: null, errs: [], warn: [], net: 0 };
  let prev = null;
  let web = null;
  if (CI && !FULL) {
    try { const r = await fetch(SITE + 'check.json?t=' + Date.now(), { signal: AbortSignal.timeout(15e3) }); if (r.ok) web = await r.json() } catch (e) { }
    let br = null; try { br = JSON.parse(fs.readFileSync(path.join(ROOT, '.state', 'check.json'), 'utf8')) } catch (e) { }
    if (!process.env.CHECK_FORCE) prev = GATE.pick(sha, [br, web]);
  }
  if (FULL && process.env.WANT && !sha.startsWith(process.env.WANT)) console.log(`::warning title=check::หน้าเว็บที่สร้างได้ ${sha.slice(0, 12)} ไม่ตรงกับที่ site ขอ ${process.env.WANT}`);
  // รอบก่อนไม่ผ่านเพราะชุดทดสอบหน่วย = ตรวจใหม่ (แก้แค่ scripts/ แล้ว index.html อาจ sha เดิม)
  if (!UNIT_FAIL && prev && prev.sha === sha && typeof prev.ok === 'boolean' && prev.unit !== false) {
    Object.assign(res, prev, { at: res.at, reused: prev.reused || prev.at });
    console.log(`index.html เหมือนรอบที่ตรวจแล้ว (${prev.reused || prev.at}) → ใช้ผลเดิม: ${prev.ok ? 'ผ่าน' : 'ไม่ผ่าน'}`);
  } else {
    if (UNIT_FAIL) { res.unit = false; res.errs.push('ชุดทดสอบหน่วยไม่ผ่าน (node --test test/) — ดู log ขั้น unit tests') }
    res.errs.push(...syntax(file), ...syntax(path.join(DIR, 'manual', 'index.html')), ...orbLib(file), ...orbLib(file, 'risk', 'RISK'));
    // ไฟล์ workflow (.github/workflows/*.yml) — 3 ธ.ค. 69 wx.yml มี env: ว่าง → GitHub ไม่รับไฟล์ ล้มทุก run ~1 วัน ไม่มีใครเห็น
    //   ในเครื่อง = ไม่ผ่าน (ก่อน push) · --ci = คำเตือน (ไม่เกี่ยวกับ index.html จึงไม่ถอยหน้าเว็บกลับฉบับเดิม)
    try { const WE = WF.checkDir(path.join(__dirname, "..", ".github", "workflows")); console.log(`workflow: ผิด ${WE.length}`);
      (CI ? res.warn : res.errs).push(...WE.map(e => "[workflow] " + e)) }
    catch (e) { res.warn.push("[workflow] ตรวจไม่ได้: " + e.message) }
    // E2: ค่าที่เข้า innerHTML/insertAdjacentHTML/setHTML โดยไม่ผ่าน esc() จุดใหม่ (นอก scripts/lint_html_base.json) = คำเตือน ไม่ทำให้ไม่ผ่าน
    try { const A = LINT.lintDir(DIR), N = LINT.fresh(A); res.lint = { all: A.length, new: N.length };
      console.log(`lint_html: ${A.length} จุดไม่ผ่าน esc() · ตรวจแล้ว ${A.length - N.length} · ใหม่ ${N.length}`);
      res.warn.push(...N.slice(0, 10).map(r => `[lint_html] ${r.file}:${r.line} ${r.sink} {${r.expr}} ไม่ผ่าน esc() — ค่าภายนอกให้ใส่ esc() · ค่าจากโค้ดใช้ node scripts/lint_html.js --update-base`)) }
    catch (e) { res.warn.push('[lint_html] ตรวจไม่ได้: ' + e.message) }
    if (res.errs.length) console.log((UNIT_FAIL ? 'ชุดทดสอบหน่วยไม่ผ่าน' : 'syntax ผิด') + ' → ข้ามการเปิดในเบราว์เซอร์');
    else if (QUICK) { res.quick = true; console.log('--quick: ข้ามการเปิดในเบราว์เซอร์ (ไม่ได้กดปุ่ม — แก้ฟังก์ชัน/ปุ่ม/แผง ต้องรันเต็ม)') }
    else if (CI && !FULL) {
      res.pending = true; res.since = web && web.pending && web.sha === sha && web.since || res.at;
      try { res.run = await GATE.dispatch(sha) } catch (e) { res.run = 'ผิดพลาด: ' + e.message }
      console.log(`ยังไม่มีผลตรวจของ ${sha.slice(0, 12)} (รอตั้งแต่ ${res.since}) → ${res.run}`);
    }
    else {
      let b = await browser(DIR);
      if (FULL && (b.skip || (b.errs || []).length)) { /* เครื่อง Actions ช้า/เน็ตสะดุด ล้มครั้งเดียวไม่นับ */
        console.log('รอบแรกไม่ผ่าน ลองใหม่:\n  ' + [b.skip, ...(b.errs || [])].filter(Boolean).slice(0, 10).join('\n  '));
        const b2 = await browser(DIR), f1 = (b.errs || []).slice(0, 5);
        if (!b2.skip || b.skip) { b = b2; b.warn = [...f1.map(x => '[ล้มรอบแรก ผ่าน/ซ้ำรอบสอง] ' + x), ...(b2.warn || [])] }
      }
      if (b.skip) { res.skip = b.skip; console.log('⚠', b.skip) }
      res.errs.push(...(b.errs || [])); res.warn.push(...(b.warn || [])); res.net = (b.net || []).length; res.info = b.info;
      if (b.net && b.net.length) console.log(`error เครือข่าย/ภายนอก ${b.net.length} รายการ (ไม่นับ):\n  ` + b.net.slice(0, 5).join('\n  '));
    }
    res.ok = res.errs.length ? false : res.skip || res.pending ? null : true;
  }
  res.sec = Math.round((Date.now() - t0) / 1000);
  if (res.info && res.info.debug) console.log('?debug=1:', JSON.stringify(res.info.debug));
  if (res.info && (res.info.xss || res.info.csp)) console.log('E2 XSS/CSP:', JSON.stringify({ xss: res.info.xss || null, csp: res.info.csp || null }));
  if (res.info && res.info.wj) console.log('B2 Worker:', JSON.stringify(res.info.wj));
  if (res.info && res.info.dash) console.log('F4 ?dash:', JSON.stringify(res.info.dash));
  if (res.info && res.info.m4) console.log('D7 M4 แตะสองครั้งที่กอง:', JSON.stringify(res.info.m4));
  if (res.info && res.info.track) { const t = res.info.track; console.log('F7 บันทึกเส้นทาง:', JSON.stringify({ n: t.n, spd: t.spd, sw: t.sw, gpx: t.gpx && { n: t.gpx.n, trkpt: t.gpx.trkpt, time: t.gpx.time, ele: t.gpx.ele, km: t.gpx.km, up: t.gpx.up, dn: t.gpx.dn }, reload: t.reload, mob: t.mob })) }
  if (res.warn.length) console.log('คำเตือน:\n  ' + res.warn.slice(0, 15).join('\n  '));
  if (res.errs.length) console.log('ข้อผิดพลาด:\n  ' + res.errs.slice(0, 15).join('\n  '));
  console.log(res.ok === true ? `✅ ผ่าน${PART ? ' เฉพาะส่วน ' + PART : ''}${STEP ? ' เฉพาะขั้น ' + STEP : ''}${res.quick ? ' แบบเร็ว (syntax/workflow/lint เท่านั้น)' : ''} (${res.sec} วิ)` : res.ok === false ? `❌ ไม่ผ่าน ${res.errs.length} รายการ` : res.pending ? '⏳ รอผลจาก workflow check (syntax ผ่าน)' : '⚠ ตรวจในเบราว์เซอร์ไม่ได้ (syntax ผ่าน)');
  if (!CI) return quit(res.ok === true ? 0 : res.ok === false ? 1 : 2);

  if (FULL) {
    if (res.ok === false) console.log(`::error title=หน้าเว็บไม่ผ่านการตรวจ::${res.errs.slice(0, 5).join(' ; ').replace(/\r?\n/g, ' ')}`);
    res.errs = res.errs.slice(0, 20); res.warn = res.warn.slice(0, 20);
    fs.writeFileSync(path.join(DIR, 'check.json'), JSON.stringify(res));
    return quit(res.ok === null ? 2 : 0);
  }
  // ---------- --ci: ไม่ผ่าน/รอผล → ใช้ index.html + sw.js ฉบับบนเว็บ ----------
  if (res.ok === false || res.pending) {
    if (res.ok === false) console.log(`::error title=หน้าเว็บฉบับใหม่ไม่ผ่านการตรวจ::${res.errs.slice(0, 3).join(' ; ').replace(/\r?\n/g, ' ')}`);
    try {
      const r = await fetch(SITE + 'index.html?t=' + Date.now(), { signal: AbortSignal.timeout(60e3) });
      const b = Buffer.from(await r.arrayBuffer());
      if (!r.ok || b.length < 1e5 || !b.includes('maplibre')) throw new Error('HTTP ' + r.status + ' ' + b.length + ' ไบต์');
      // B1: ฉบับบนเว็บอ้างไฟล์ข้อมูลฝัง data/emb/<id>.<sha8>.json ของรอบนั้น — ดึงมาด้วย (deploy ใหม่แทนทั้งเว็บ ไฟล์เก่าจะหาย)
      const ix = b.toString('utf8').match(/<script type="application\/json" id="emb">([\s\S]*?)<\/script>/);
      if (ix) for (const u of Object.values(JSON.parse(ix[1]))) { const t = path.join(DIR, u); if (fs.existsSync(t)) continue;
        const q = await fetch(SITE + u, { signal: AbortSignal.timeout(60e3) }); if (!q.ok) throw new Error('ข้อมูลฝัง ' + u + ' HTTP ' + q.status); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, Buffer.from(await q.arrayBuffer())) }
      // B1 เฟส 2: โค้ดโหลดเมื่อใช้ js/<n>.<sha8>.js ของฉบับบนเว็บ (ไม่มี = หลังบ้านเปิดไม่ได้) — ดึงมาด้วย (ไฟล์รอบใหม่ยังอยู่ให้ sw.js precache ได้ · ไฟล์ของฉบับบนเว็บ sw แคชเมื่อใช้ตาม SHELL_RE)
      // B1 เฟส 3: สคริปต์แอป js/app.<sha8>.js (#embapp) ของฉบับบนเว็บด้วย (ไม่มี = หน้าเว็บไม่ทำงาน)
      { const SJ = siteJs(b.toString('utf8'));
      for (const u of new Set([...SJ.lz.map(x => x[1]), ...SJ.app])) { const t = path.join(DIR, u); if (fs.existsSync(t)) continue;
        const q = await fetch(SITE + u, { signal: AbortSignal.timeout(60e3) }); if (!q.ok) throw new Error('โค้ด ' + u + ' HTTP ' + q.status); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, Buffer.from(await q.arrayBuffer())) } }
      // sw.js ต้องคู่กับ index.html: ปล่อย sw.js รุ่นใหม่ไปก่อน = เบราว์เซอร์ precache หน้าเดิมในชื่อรุ่นใหม่ แล้วไม่เห็นฉบับใหม่ตอนผ่านการตรวจ
      { const q = await fetch(SITE + 'sw.js?t=' + Date.now(), { signal: AbortSignal.timeout(30e3) }), t = q.ok ? await q.text() : ''; if (!t.includes('SW_VERSION')) throw new Error('sw.js HTTP ' + q.status); fs.writeFileSync(path.join(DIR, 'sw.js'), t) }
      fs.writeFileSync(file, b); res.fallback = crypto.createHash('sha1').update(b).digest('hex');
      console.log(`ใช้ index.html ฉบับบนเว็บแทน (${(b.length / 1024).toFixed(0)} KB) — live.json/ข้อมูลอื่นยังขึ้นตามปกติ`);
    } catch (e) { res.fallback = null; console.log('::warning::ดึง index.html ฉบับบนเว็บไม่ได้ (' + e.message + ') — ขึ้นฉบับใหม่ไปตามเดิม') }
  } else if (res.ok === null) console.log('::warning title=ตรวจหน้าเว็บในเบราว์เซอร์ไม่ได้::' + (res.skip || ''));
  res.errs = res.errs.slice(0, 20); res.warn = res.warn.slice(0, 20);
  fs.writeFileSync(path.join(DIR, 'check.json'), JSON.stringify(res));
  quit(0);
})().catch(e => { console.error(e); quit(CI ? 0 : 2) });
