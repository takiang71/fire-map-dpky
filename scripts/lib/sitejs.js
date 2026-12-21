// ไฟล์โค้ดที่ _site/index.html อ้าง (build_site.js) — ตัวอ่านเดียวให้ check_site, lint_html, verify_numbers, serve.js (CSP)
//  - #embapp = [url…] สคริปต์แอปที่รันตอนเปิดหน้า js/app.<sha8>.js ตามลำดับ (B1 เฟส 3, 21 ธ.ค. 69 — splitApp)
//  - #lzix   = {ชื่อ: url} โค้ดโหลดเมื่อใช้ js/<n>.<sha8>.js (B1 เฟส 2 — splitLz)
// index.html ใน repo ไม่มีทั้งสองดัชนี = คืนรายการว่าง (โค้ดอยู่ในหน้าเอง)
'use strict';
const fs = require('fs'), path = require('path');
const J = (html, id) => { const m = html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`)); return m ? JSON.parse(m[1]) : null };
// { app: [url…] (ลำดับรัน อาจซ้ำ), lz: [[ชื่อ, url]…] }
function siteJs(html) { return { app: J(html, 'embapp') || [], lz: Object.entries(J(html, 'lzix') || {}) } }
// ข้อความ index.html + โค้ดในไฟล์ที่อ้าง (ไฟล์ที่ไม่มีข้าม) — lz:false = เฉพาะโค้ดที่รันตอนเปิดหน้า
function siteCode(html, dir, { lz = true } = {}) {
  const S = siteJs(html), U = [...S.app, ...(lz ? S.lz.map(x => x[1]) : [])], out = [html];
  for (const u of U) { try { out.push(fs.readFileSync(path.join(dir, u), 'utf8')) } catch (e) { } }
  return out.join('\n');
}
module.exports = { siteJs, siteCode };
