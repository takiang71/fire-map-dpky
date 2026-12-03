// สร้างภาพต้นฉบับไอคอน/สแปลชของแอป Android จาก img/icon-maskable.svg (ไอคอนเดียวกับ PWA) → app/assets/ แล้วให้ @capacitor/assets สร้างขนาดต่าง ๆ ลง app/android
// ใช้: node scripts/app_icons.js   (ต้องติดตั้ง devDependencies ใน app/ แล้ว — ใช้ sharp ที่มากับ @capacitor/assets)
'use strict';
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const APP = path.join(__dirname, '..', 'app'), sharp = require(path.join(APP, 'node_modules', 'sharp'));
const RED = '#c0392b', svg = fs.readFileSync(path.join(__dirname, '..', 'img', 'icon-maskable.svg'), 'utf8');
// เปลวไฟอย่างเดียว (ตัดสี่เหลี่ยมพื้นแดง) = ชั้นหน้าของ adaptive icon
const fg = svg.replace(/<rect[^>]*\/>/, '');
if (fg === svg) throw new Error('ไม่พบ <rect> พื้นหลังใน icon-maskable.svg');
const out = path.join(APP, 'assets'); fs.mkdirSync(out, { recursive: true });
const png = (s, n, f) => sharp(Buffer.from(s), { density: Math.ceil(72 * n / 64) }).resize(n, n).png().toFile(path.join(out, f));
const flat = (n, f, scale) => sharp({ create: { width: n, height: n, channels: 4, background: RED } })
  .composite([{ input: Buffer.from(fg.replace('viewBox="0 0 64 64"', `viewBox="0 0 64 64" width="${Math.round(n * scale)}" height="${Math.round(n * scale)}"`)), gravity: 'center' }]).png().toFile(path.join(out, f));
(async () => {
  await png(svg, 1024, 'icon-only.png');
  await png(fg, 1024, 'icon-foreground.png');
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: RED } }).png().toFile(path.join(out, 'icon-background.png'));
  await flat(2732, 'splash.png', 0.25);
  await flat(2732, 'splash-dark.png', 0.25);
  console.log('app/assets: ' + fs.readdirSync(out).join(', '));
  execSync(`npx capacitor-assets generate --android --iconBackgroundColor "${RED}" --iconBackgroundColorDark "${RED}" --splashBackgroundColor "${RED}" --splashBackgroundColorDark "${RED}"`, { cwd: APP, stdio: 'inherit' });
})().catch(e => { console.error('❌ ' + e.message); process.exit(1) });
