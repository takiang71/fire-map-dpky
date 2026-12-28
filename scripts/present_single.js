// สไลด์นำเสนอฉบับไฟล์เดียว (ผู้ใช้ขอ 28 ธ.ค. 69): ฝังภาพ ฟอนต์ ไอคอน และตัวสร้าง QR ลงใน present/index.html
// → dist/FireMapDPKY-slides.html คัดลอกไปไฟล์เดียว ดับเบิลคลิกเปิดได้โดยไม่ต้องมีอินเทอร์เน็ต
// รัน: node scripts/present_single.js   (แก้สไลด์แล้วต้องรันใหม่ ไฟล์ผลไม่อยู่ใน git)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'present');
const MIME = { '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const WEB = 'https://takiang71.github.io/fire-map-dpky/';

function single(h, date) {
  const one = (a, b) => { const n = h.split(a).length - 1; if (n !== 1) throw new Error('พบ ' + n + ' ที่: ' + a.slice(0, 80)); h = h.split(a).join(b); };
  const uri = rel => { const f = path.join(SRC, rel), t = MIME[path.extname(f)]; if (!t) throw new Error('ไม่รู้จักชนิดไฟล์ ' + rel); return 'data:' + t + ';base64,' + fs.readFileSync(f).toString('base64'); };
  const files = new Set([...h.matchAll(/(?:src|href)="(\.\.\/[^"]+\.\w+)"/g), ...h.matchAll(/url\((\.\.\/[^)]+)\)/g)].map(m => m[1]));
  for (const f of files) { const u = uri(f); h = h.split('"' + f + '"').join('"' + u + '"').split('(' + f + ')').join('(' + u + ')'); }
  h = h.split('href="../"').join('href="' + WEB + '"');
  const qr = fs.readFileSync(path.join(ROOT, 'app/vendor/qrcode.min.js'), 'utf8').split('</script').join('<\\/script');
  const a = h.indexOf("  var sc=document.createElement('script');"), z = h.indexOf('document.head.appendChild(sc);', a);
  if (a < 0 || z < 0) throw new Error('ไม่พบตัวโหลด QR');
  h = h.slice(0, a) + '  qrAll();' + h.slice(z + 'document.head.appendChild(sc);'.length);
  one('<div id="notes"></div>', '<script>' + qr + '</script>\n<div id="notes"></div>');
  one(' · มือถือ: ปัดซ้าย/ขวา</div>', ' · มือถือ: ปัดซ้าย/ขวา<br>ฉบับไฟล์เดียว ใช้ได้โดยไม่ต้องมีอินเทอร์เน็ต · สร้างเมื่อ ' + date + '</div>');
  const left = h.match(/(?:src|href)="\.\.?\/|url\(\.\.?\/|cdnjs/);
  if (left) throw new Error('ยังอ้างไฟล์ภายนอก: ' + left[0]);
  return h;
}

if (require.main === module) {
  const date = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'Asia/Bangkok' });
  const h = single(fs.readFileSync(path.join(SRC, 'index.html'), 'utf8'), date), out = path.join(ROOT, 'dist', 'FireMapDPKY-slides.html');
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, h);
  console.log('✅ ' + out + ' ' + (Buffer.byteLength(h) / 1048576).toFixed(1) + ' MB · ' + date);
}
module.exports = { single };
