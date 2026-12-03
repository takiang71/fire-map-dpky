# แอป Android (Capacitor) — โครงสร้างที่ทำแล้ว

> แผนเต็ม 9 เฟส + prompt สั่ง AI อื่น: [../android-app-plan.md](../android-app-plan.md) · ไฟล์นี้บันทึก**สิ่งที่ทำจริงแล้ว**
> สถานะ 3 ธ.ค. 69: **เฟส 1 เสร็จ** (สร้าง `app/www` ที่ไม่พึ่ง CDN) · ยังไม่มีโปรเจกต์ Capacitor / APK

## ไฟล์

| ที่อยู่ | ใน git | หน้าที่ |
|---|---|---|
| `scripts/build_app.js` | ✅ | สร้าง `app/www/` จาก `_site/` (ดูด้านล่าง) · export `vendorize` `appHtml` `VENDOR` `SKIP` `MANIFEST` ให้เทสต์ |
| `app/src/ap.js` | ✅ | โมดูลแอป (prefix `AP`) — build_app แทรกก่อน `</head>` แรกของ `app/www/index.html` · ตอนนี้แค่ `window.AP={native,build}` + คลาส `ap-native` บน `<html>` เมื่อรันใน Capacitor |
| `app/vendor/` | ✅ | ไลบรารีจาก cdnjs ที่เก็บไว้ในเครื่อง: maplibre-gl 4.7.1 (js+css), xlsx 0.18.5, proj4 2.11.0, qrcode-generator 1.4.4 (หน้า `present/`) · **ตรง SRI** (`integrity` ใน index.html) ตรวจโดย `test/app.test.js` |
| `app/www/` | ❌ (ignore) | ผลของ build_app — เปิดทดสอบด้วย launch config `app-test` (`node scripts/serve.js 8003 app/www`) |
| `.gitignore` | | `app/www/` `app/node_modules/` `app/android/app/build/` `app/android/.gradle/` `app/android/key.properties` `*.jks` |

## build_app.js

```
node scripts/build_app.js              # รัน build_site.js ก่อน (ดึง API เหมือน build ปกติ) แล้วสร้าง app/www
node scripts/build_app.js --skip-site  # ใช้ _site/ ที่มีอยู่
```

1. คัดลอก `_site/` → `app/www/` ยกเว้น `SKIP` ที่ราก: `sw.js` `.nojekyll` `health.json` `notify.json` `tg_notify.json` `numcheck.json` `check.json`
2. คัดลอก `app/vendor/*` → `app/www/vendor/`
3. แทน URL `https://cdnjs.cloudflare.com/ajax/libs/<VENDOR>` ด้วย `vendor/<ไฟล์>` ใน `index.html`, `js/*.js`, `present/index.html` (`../vendor/`) ด้วย `split().join()` — **ไลบรารีใดไม่เจอเลย = throw** และ**ยังเหลือ cdnjs ที่ไม่รู้จักในไฟล์ .html/.js/.css ใดๆ = throw** (เว็บเปลี่ยนรุ่นไลบรารี → แก้ `VENDOR` + ดาวน์โหลดไฟล์ใหม่ลง `app/vendor/` + ตรวจ SRI)
4. ลบ `<link rel="manifest" href="manifest.webmanifest">` (ต้องเจอ 1 จุดพอดี)
5. แทรก `<script>` จาก `app/src/ap.js` (แทน `__AP_BUILD__` ด้วยเวลา build UTC) ก่อน `</head>` แรก — ต้องอยู่ก่อน `<body` (มี `</head>` ในสตริงของโมดูลพิมพ์แผนที่ด้วย จึงใช้ตัวแรก)
6. พิมพ์ขนาด www รายโฟลเดอร์

ขนาด 3 ธ.ค. 69: **102 MB** (data 82.9 — dem15 36.9, fwi 22.9, chm15 10.5, burn 4.0 · manual 11.2 · open 3.0 · vendor 1.8 · index.html 1.6) · ยังไม่ตัด `data/fwi/g` เก่า (ตัดสินใจตอนเฟส 3/5 เมื่อรู้ขนาด APK จริง)

## จุดเกาะใน index.html (เว็บไม่เปลี่ยนพฤติกรรม)

- `fetchT`: `return (window.APF?window.APF(u,o,ms):fetch(u,o)).catch(…)` — แอปตั้ง `window.APF(url, opt, ms)` (เฟส 5) ได้ `opt.signal` ที่รวมเวลารอแล้ว ต้องคืน Promise ของ Response รูปเดียวกับ fetch · เว็บไม่มี APF
- PWA: `const OK=…&&'serviceWorker' in navigator&&!window.Capacitor` → ในแอปไม่ลงทะเบียน sw.js และไม่แสดง `#pwa-box` (Capacitor ฉีด `window.Capacitor` ก่อนสคริปต์ของหน้า)

## ตรวจแล้ว (3 ธ.ค. 69)

- `node --test test/` 317 ผ่าน (รวม `app.test.js` 5 ข้อ) · `node scripts/check_site.js` ✅ ผ่าน (index.html ที่ราก)
- `app/www` ผ่าน serve.js ใน Browser pane: ไม่มีคำขอไป cdnjs/Google Fonts · MapLibre/CSS จาก `vendor/` · ข้อมูลฝัง 6 ไฟล์จาก `data/emb` · การ์ดสถิติย้อนหลังเปิดได้ · `loadXLSX()` ได้ XLSX จาก vendor · proj4 โหลดจาก vendor พร้อม integrity เดิมได้ · หน้า `present/` ได้ qrcode จาก `../vendor/`
- ข้อผิดพลาดใน `__LOG`: `vfSetup` `fdSetup` (มีใน `_site` เดิมด้วย — ไม่เกี่ยวกับแอป) · `sw register` 404 (เปิดในเบราว์เซอร์ไม่มี `window.Capacitor` จึงพยายามลงทะเบียน sw.js ที่ไม่ได้คัดลอก — ในแอปจริงไม่เกิด)
- **ยังไม่ได้ตรวจ**: แบบไม่มีเน็ตจริง (Browser pane ตั้งออฟไลน์ไม่ได้ — ส่วนที่ยังออนไลน์คือไทล์ Esri, DEM AWS นอกชุด dem15, Worker fire-layers ตามที่คาด) · บน WebView ของ Android (ต้องรอเฟส 3)

## เฟสถัดไป

ดูแผน: เฟส 0 (ติดตั้ง Android Studio + JDK) → เฟส 2 PMTiles → เฟส 3 Capacitor
