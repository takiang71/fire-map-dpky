// ภาพหน้าร้าน Google Play: ไอคอน 512 + ภาพปก 1024×500 → app/store/ (docs/play-store.md) · ภาพหน้าจอถ่ายแยกด้วย manual_shots.mjs + store_shots.json
// ใช้: node scripts/store_assets.js   (ใช้ sharp ใน app/node_modules)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), O = path.join(R, 'app', 'store'), sharp = require(path.join(R, 'app', 'node_modules', 'sharp'));
const flame = fs.readFileSync(path.join(R, 'img', 'icon-maskable.svg'), 'utf8').replace(/<rect[^>]*\/>/, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500"><rect width="1024" height="500" fill="#c0392b"/>
<svg x="70" y="90" width="320" height="320" viewBox="13 13 38 38">${flame}</svg>
<g fill="#fff" font-family="Noto Sans Thai,Leelawadee UI,Tahoma,sans-serif"><text x="410" y="225" font-size="76" font-weight="700">FireMapDPKY</text>
<text x="412" y="290" font-size="34">แผนที่จุดความร้อนและไฟป่า</text><text x="412" y="338" font-size="34">กลุ่มป่าดงพญาเย็น-เขาใหญ่</text></g></svg>`;
(async () => {
  fs.mkdirSync(O, { recursive: true });
  await sharp(path.join(R, 'app', 'assets', 'icon-only.png')).resize(512, 512).png().toFile(path.join(O, 'icon-512.png'));
  await sharp(Buffer.from(svg)).flatten({ background: '#c0392b' }).png().toFile(path.join(O, 'feature-1024x500.png'));
  for (const f of fs.readdirSync(O)) { const m = await sharp(path.join(O, f)).metadata(); console.log(f, m.width + '×' + m.height, (fs.statSync(path.join(O, f)).size / 1024).toFixed(0) + ' KB') }
})();
