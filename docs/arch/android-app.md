# แอป Android (Capacitor) — โครงสร้างที่ทำแล้ว

> แผนเต็ม 9 เฟส + prompt สั่ง AI อื่น: [../android-app-plan.md](../android-app-plan.md) · ไฟล์นี้บันทึก**สิ่งที่ทำจริงแล้ว**
> สถานะ 3 ธ.ค. 69: **เฟส 0, 1, 3 เสร็จ** — `app/www` ไม่พึ่ง CDN + โปรเจกต์ Capacitor 9 + APK debug ที่เปิดได้ใน emulator

## ไฟล์

| ที่อยู่ | ใน git | หน้าที่ |
|---|---|---|
| `scripts/build_app.js` | ✅ | สร้าง `app/www/` จาก `_site/` (ดูด้านล่าง) · export `vendorize` `appHtml` `VENDOR` `SKIP` `MANIFEST` ให้เทสต์ |
| `app/src/ap.js` | ✅ | โมดูลแอป (prefix `AP`) — build_app แทรกก่อน `</head>` แรกของ `app/www/index.html` · `window.AP={native,build}` + คลาส `ap-native` บน `<html>` เมื่อรันใน Capacitor · เฟส 4: ตัวครอบ Web API (หัวข้อ "เฟส 4") |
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

## เครื่องมือบนเครื่องผู้ดูแล (เฟส 0, 3 ธ.ค. 69)

- JDK 21: winget `Microsoft.OpenJDK.21` → `C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot` · ตัวแปรผู้ใช้ `JAVA_HOME` `ANDROID_HOME` (`%LOCALAPPDATA%\Android\Sdk`) และ PATH เพิ่ม platform-tools, cmdline-tools\latest\bin, emulator
- Android SDK แบบไม่มี Android Studio: cmdline-tools 24 (zip จาก dl.google.com ตรวจ sha1) · `platform-tools` `platforms/android-37.0` `build-tools/37.0.0` `emulator` `system-images/android-37.0/google_apis/x86_64` · ผู้ใช้อนุญาตให้ยอมรับ Android SDK License และ license ของ OpenJDK แล้ว (3 ธ.ค. 69)
  · `sdkmanager.bat` ใน Git Bash: ชื่อแพ็กเกจที่มี `;` ถูก cmd ตัด → ใช้รูปแบบ `/` (`platforms/android-37.0`) · sdkmanager ถูกประกาศเลิกใช้ ให้ใช้ `android sdk` แทนในอนาคต
- Emulator: AVD `firemap37` (pixel_6, Android 17, WebView 145) · WHPX ใช้ได้ · เปิด: `emulator -avd firemap37`

## โปรเจกต์ Capacitor (เฟส 3)

| ที่อยู่ | หน้าที่ |
|---|---|
| `app/package.json` | Capacitor 9.0 (`@capacitor/core` `android`, dev: `cli` `assets`) · สคริปต์ `npm run www` / `sync` |
| `app/capacitor.config.json` | appId **`io.github.takiang71.firemap` (ห้ามเปลี่ยนหลังแจกแอป)** · appName FireMapDPKY · webDir www · `server.androidScheme:'https'` · `allowMixedContent:false` · `CapacitorHttp` ปิด · สแปลชแดง 0.8 วิ |
| `app/android/` | โปรเจกต์ Gradle จาก `cap add android` (Gradle 9.8.2, AGP 9.4.1, compile/target SDK 37, **minSdk 26 = Android 8.0**) · versionName 0.1.0 · `assets/public` (= www) ไม่อยู่ใน git |
| `app/android/app/src/main/AndroidManifest.xml` | สิทธิ์ INTERNET, ACCESS_FINE/COARSE_LOCATION, CAMERA (+ uses-feature gps/camera ไม่บังคับ) · `usesCleartextTraffic=false` |
| `app/android/gradle.properties` | **`-Duser.language=en -Duser.country=US`** ใน `org.gradle.jvmargs` (ดูกับดักข้อ 2) |
| `app/assets/` + `scripts/app_icons.js` | ภาพต้นฉบับไอคอน/สแปลชจาก `img/icon-maskable.svg` (พื้น #c0392b เปลวไฟขาว) → `npx capacitor-assets generate` 74 ไฟล์ใน res/ |
| `scripts/app_apk.js` | build APK (ดูด้านล่าง) |

### build และติดตั้ง

```
node scripts/build_app.js          # หรือ --skip-site
cd app && npx cap sync android
node scripts/app_apk.js            # --www = build_app --skip-site + cap sync ก่อน · --release = เฟส 6
adb install -r app/android/app/build/outputs/apk/debug/app-debug.apk
```

### กับดักที่เจอ (Windows + โฟลเดอร์ชื่อไทย + locale ไทย)

1. **path มีอักษรไทย**: `gradlew.bat` อ่าน path เพี้ยน และ AGP ไม่ยอม build (b.android.com/95744) → `app_apk.js` ทำ `subst` ไดรฟ์ว่าง (R: ถอยลงไป) ชี้รากโปรเจกต์ เรียก `java -classpath gradle-wrapper.jar org.gradle.wrapper.GradleWrapperMain` จาก `R:\app\android` แล้ว `--stop` daemon และ `subst R: /d` ใน finally · ใน Git Bash ต้องใช้ `MSYS_NO_PATHCONV=1 subst R: /d` (ไม่งั้น `/d` กลายเป็น `D:/`)
2. **locale ไทย = ปฏิทินพุทธ**: Java ได้ปี 2569 → `apkzlib MsDosDateTimeUtils.packDate` โยน `VerifyException` (รับปี 1980–2107) ที่ `mergeDebugJavaResource` → บังคับ locale อังกฤษทั้ง daemon (gradle.properties) และ client (app_apk.js)
3. `local.properties` (sdk.dir) เขียนใหม่ทุกครั้งโดย app_apk.js (ignore ไว้)

### ตรวจแล้วใน emulator (3 ธ.ค. 69)

- APK debug 92.4 MB ติดตั้งและเปิดได้ · logcat: ทุกไฟล์มาจาก `https://localhost/` (ฟอนต์, vendor/maplibre, data/emb 6 ไฟล์, live.json, tle, wxsrc, dem15/index.json) · ไม่มี error ของแอป
- **โหมดเครื่องบิน** (ping ออกไม่ได้) → ปิด-เปิดแอปใหม่: หน้าแรก + การ์ดสถิติย้อนหลัง (2,687 จุด ปีงบ 2561–2569) + จุดย้อนหลังบนแผนที่ขึ้นครบ · แผนที่ฐานยังเห็นเพราะ WebView เก็บแคช HTTP ของไทล์ Esri จากรอบที่มีเน็ต (ไม่รับประกัน — เฟส 2 PMTiles)
- พบ: แผนที่วาดใต้แถบสถานะ (edge-to-edge บน Android 15+) — ตรวจในเฟส 4 แล้ว ปุ่ม/แผงอยู่ใต้แถบสถานะเพราะเว็บใช้ `viewport-fit=cover` + `env(safe-area-inset-*)` อยู่แล้ว → **ไม่ต้องแก้** · คำเตือน `map error layers.tmd-a.layout.icon-size` มาจากโค้ดเว็บเดิม (`zoom` ซ้อนใน `*` ซึ่ง MapLibre ไม่อนุญาต) ไม่เกี่ยวกับแอป
- ยังไม่ได้ตรวจ: โทรศัพท์จริง

## เฟส 4 — ตัวครอบ Web API (3 ธ.ค. 69)

สำรวจ WebView 145 (Android 17) ด้วย `scripts/app_cdp.js` ก่อน แล้วครอบเฉพาะที่ใช้ไม่ได้จริง

| Web API | ใน WebView | ทำอย่างไร |
|---|---|---|
| `<a download>` (CSV/PNG/PDF/ZIP/GPX ฯลฯ ทุกจุดใช้ `a.click()`) | ไม่ทำอะไร | ap.js ครอบ `HTMLAnchorElement.prototype.click` + ดักคลิกลิงก์จริง (capture) → `fetch` เป็น blob → `Filesystem.writeFile` ที่ **Documents/FireMapDPKY/<ชื่อ>** (ไม่ได้ = แคช `export/`) → toast + แผ่นแชร์ของ Android (`Share.share({files})`) · ชื่อไฟล์ไทยคงเดิม (ตัดเฉพาะ `\ / : * ? " < > |`) |
| `navigator.share`/`canShare` | **ไม่มี** | `defineProperty` → ปลั๊กอิน Share (ไฟล์เขียนแคช `share/` ก่อน) · ผู้ใช้ยกเลิก = `DOMException AbortError` เหมือนเบราว์เซอร์ (โค้ดเว็บเงียบ) |
| `window.print()` (รายงาน 5 แบบ: `buildReport`/B/H/X/W) | ไม่ทำอะไร | ปลั๊กอิน Java `PrintPlugin` (`Print.print`) → `createPrintDocumentAdapter` ของ WebView หลัก → หน้าต่างพิมพ์ Android (เครื่องพิมพ์/บันทึก PDF) · ใช้ `@media print` ของเว็บตามเดิม |
| `iframe.contentWindow.print()` (พิมพ์แผนที่ `PP`) | ไม่ทำอะไร | ap.js ครอบ getter `contentWindow` → `AP.printFrame` แปลงภาพ `blob:` เป็น `data:` → `Print.printHtml` (WebView ชั่วคราว) · ภาพกว้างกว่าสูง = กระดาษแนวนอน |
| ปุ่ม Back ของเครื่อง | ปิดแอปทันที | `App.addListener('backButton')` → `AP.back()` ส่ง Escape (ทุกแผงของเว็บปิดด้วย Escape) เทียบ "ลายเซ็น" (id ที่มองเห็น + คลาส body/#right) ก่อน-หลัง 150 ms: เปลี่ยน = ปิดแผงแล้ว · ไม่เปลี่ยน = toast "กดย้อนกลับอีกครั้งเพื่อออกจากแอป" · กดซ้ำใน 2 วิ = `App.exitApp()` |
| ตำแหน่ง, wakeLock, clipboard | **ใช้ได้เอง** | Capacitor ขอสิทธิ์ตำแหน่งให้ (หน้าต่างขอสิทธิ์ของ Android ขึ้นแล้วได้พิกัด) · ไม่ต้องครอบ (`@capacitor/geolocation` ไม่จำเป็นในเฟสนี้ — ขณะจอดับเป็นเฟส 4b) |
| ลิงก์ภายนอก (`target=_blank`, `location.href` ไปโดเมนอื่น) | **ใช้ได้เอง** | Capacitor ส่งไปแอป Google Maps/Chrome ให้ แอปยังอยู่ที่ `https://localhost/` |
| แถบสถานะ/safe area | **ใช้ได้เอง** | ดูข้างบน — ไม่แก้ |

ปลั๊กอินที่เพิ่ม: `@capacitor/filesystem` 9.0.0, `@capacitor/share` 9.0.2, `@capacitor/app` 9.0.2 · ปลั๊กอินในแอปเอง `app/android/app/src/main/java/io/github/takiang71/firemap/PrintPlugin.java` (ลงทะเบียนใน `MainActivity` ด้วย `registerPlugin` ก่อน `super.onCreate`) · สิทธิ์ `WRITE_EXTERNAL_STORAGE` (maxSdk 29) / `READ_EXTERNAL_STORAGE` (maxSdk 32) สำหรับ Documents บน Android เก่า

**PrintPlugin:** กระดาษเริ่มต้น **A4** (Android ไม่อ่าน `@page size` และค่าตั้งต้นระบบคือ Letter) · พื้นหลัง WebView หลักเป็นสีแดงสแปลช (`backgroundColor` ใน capacitor.config) ทำให้**ขอบกระดาษเป็นสีแดง** → ตั้งเป็นขาวระหว่างพิมพ์แล้วคืนค่าใน `onFinish` (ห่อ `PrintDocumentAdapter`)

**ทดสอบในแอป:** `node scripts/app_cdp.js "<JS>"` (หรือ `--file`) รัน JS ใน WebView ของ APK debug ผ่าน CDP (`adb forward` → `webview_devtools_remote_<pid>`) รองรับ `await`/`return` · ภาพหน้าจอ `adb exec-out screencap -p > s.png` · กด Back `adb shell input keyevent 4` · Git Bash ต้อง `MSYS_NO_PATHCONV=1` เมื่อส่ง path `/sdcard/...` ให้ adb

**ตรวจแล้วใน emulator (3 ธ.ค. 69):** `a.click()` CSV → ไฟล์อยู่ใน `/sdcard/Documents/FireMapDPKY/` + แผ่นแชร์ขึ้น · `navigator.share` ข้อความ → แผ่นแชร์ขึ้น ยกเลิกแล้วได้ AbortError · `printReport()` → หน้าต่างพิมพ์ A4 3 หน้า ขอบขาว · พิมพ์แผนที่ผ่าน iframe (จำลองแบบเดียวกับโค้ด `PP`) → A4 แนวนอนเต็มหน้า · Back: แผงชั้นข้อมูลปิด → toast เตือน → กดซ้ำออกจากแอป
**ยังไม่ได้ตรวจ:** โทรศัพท์จริง · สั่งพิมพ์ออกเครื่องพิมพ์/บันทึก PDF จริง · ปุ่มส่งออกทุกปุ่มผ่าน UI (ตรวจผ่าน `a.click()` ร่วม) · กล้อง (`<input capture>` ของ F1) · Back ในโหมดภาคสนาม `?field` และป๊อปอัปบนแผนที่ · Android รุ่นเก่า (Documents ผ่านสิทธิ์ storage)

**กับดัก build:** ถ้า Gradle แจ้ง `Unable to delete directory ...mergeDebugAssets` = มีโปรเซสเปิดโฟลเดอร์นั้นอยู่ (เคยเป็นเชลล์ของเซสชันเองที่ `cd` เข้าไป) → ออกจากโฟลเดอร์แล้วลบ `app/android/app/build`

## เฟสถัดไป

เฟส 4b (บันทึกเส้นทางขณะจอดับ) · เฟส 2 PMTiles · เฟส 5 APF/OTA
