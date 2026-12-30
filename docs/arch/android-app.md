# แอป Android (Capacitor) — โครงสร้างที่ทำแล้ว

> แผนเต็ม 9 เฟส + prompt สั่ง AI อื่น: [../android-app-plan.md](../android-app-plan.md) · ไฟล์นี้บันทึก**สิ่งที่ทำจริงแล้ว**
> สถานะ 3 ธ.ค. 69: **เฟส 0–5 เสร็จ** (2 แผนที่ฐานออฟไลน์ · 4 ครอบ Web API · 4b เส้นทางจอดับ · 5 APF/OTA) — `app/www` ไม่พึ่ง CDN + โปรเจกต์ Capacitor 9 + APK debug ที่เปิดได้ใน emulator

## ไฟล์

| ที่อยู่ | ใน git | หน้าที่ |
|---|---|---|
| `scripts/build_app.js` | ✅ | สร้าง `app/www/` จาก `_site/` (ดูด้านล่าง) · export `vendorize` `appHtml` `VENDOR` `SKIP` `MANIFEST` ให้เทสต์ |
| `app/src/ap.js` | ✅ | โมดูลแอป (prefix `AP`) — build_app แทรกก่อน `</head>` แรกของ `app/www/index.html` · `window.AP={native,build}` + คลาส `ap-native` บน `<html>` เมื่อรันใน Capacitor · เฟส 4: ตัวครอบ Web API (หัวข้อ "เฟส 4") |
| `app/vendor/` | ✅ | ไลบรารีจาก cdnjs ที่เก็บไว้ในเครื่อง: maplibre-gl 4.7.1 (js+css), xlsx 0.18.5, proj4 2.11.0, qrcode-generator 1.4.4 (หน้า `present/`) · **ตรง SRI** (`integrity` ใน index.html) ตรวจโดย `test/app.test.js` · CSS ของ MapLibre หน้าเว็บจริงก็ฝังจากไฟล์นี้ (`build_site.inlCss`) |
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

- JDK 21: winget `Microsoft.OpenJDK.21` → `C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot` · ตัวแปรผู้ใช้ `JAVA_HOME` `ANDROID_HOME` (`D:\Android\Sdk`) `ANDROID_AVD_HOME` (`D:\Android\avd`) และ PATH เพิ่ม platform-tools, cmdline-tools\latest\bin, emulator
- Android SDK แบบไม่มี Android Studio: cmdline-tools 24 (zip จาก dl.google.com ตรวจ sha1) · `platform-tools` `platforms/android-37.0` `build-tools/37.0.0` `emulator` `system-images/android-37.0/google_apis/x86_64` · ผู้ใช้อนุญาตให้ยอมรับ Android SDK License และ license ของ OpenJDK แล้ว (3 ธ.ค. 69)
  · `sdkmanager.bat` ใน Git Bash: ชื่อแพ็กเกจที่มี `;` ถูก cmd ตัด → ใช้รูปแบบ `/` (`platforms/android-37.0`) · sdkmanager ถูกประกาศเลิกใช้ ให้ใช้ `android sdk` แทนในอนาคต
- Emulator: AVD `firemap37` (pixel_6, Android 17, WebView 145) · WHPX ใช้ได้ · เปิด: `emulator -avd firemap37`
- 19 ธ.ค. 69 ย้าย SDK + AVD จาก C: ไป `D:\Android` (C: เต็ม · ของเดิมอยู่ในพื้นที่ส่วนตัวของแอป Claude ถอนแอปแล้วหาย) · ตรวจแล้ว: build debug ผ่าน, emulator บูตและเปิดแอปได้ · ค่า PATH เดิมอยู่ที่ `D:\Android\env-backup.txt` · `debug.keystore` ยังอยู่ `%USERPROFILE%\.android`
  · ใน AVD ติดตั้งแอปรุ่น release อยู่ → ติดตั้ง debug ทับไม่ได้ (ลายเซ็นคนละชุด) ต้องถอนของเดิมก่อน
  · แคชย้ายไป `D:\cache` ด้วย (19 ธ.ค. 69): Gradle ใช้ `GRADLE_USER_HOME=D:\cache\gradle`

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

1. **path มีอักษรไทย**: `gradlew.bat` อ่าน path เพี้ยน และ AGP ไม่ยอม build (b.android.com/95744) → `app_apk.js` ทำ `subst` ไดรฟ์ว่าง (R: ถอยลงไป) ชี้รากโปรเจกต์ เรียก `java -classpath gradle-wrapper.jar org.gradle.wrapper.GradleWrapperMain` จาก `R:\app\android` แล้ว `--stop` daemon และ `subst R: /d` ใน finally · ใน Git Bash ต้องใช้ `MSYS_NO_PATHCONV=1 subst R: /d` (ไม่งั้น `/d` กลายเป็น `D:/`) · **6 ธ.ค. 69 ย้ายโปรเจกต์ไป `D:\Ai\Claude\fire-map-project` (ไม่มีอักษรไทยแล้ว)** — `subst` ไม่จำเป็นแต่ยังใช้ได้ คงไว้เผื่อเครื่องอื่นที่ path เป็นไทย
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

## เฟส 4b — บันทึกเส้นทางขณะจอดับ (3 ธ.ค. 69)

เว็บ: เบราว์เซอร์หยุด `watchPosition` เมื่อจอดับ → เส้นทาง (TK/F7) ขาดช่วง · แอป: foreground service ของปลั๊กอินส่งตำแหน่งต่อ และ JS ใน WebView ยังรันอยู่ (โปรเซสไม่ถูกพัก)

- ปลั๊กอิน `@capacitor-community/background-geolocation` 1.3.2 · **`android.useLegacyBridge: true`** ใน capacitor.config.json (ไม่ตั้ง = ตำแหน่งเบื้องหลังหยุดหลัง 5 นาที — README ของปลั๊กอิน) · build.gradle ของปลั๊กอินไม่รองรับ AGP 9 → `scripts/app_apk.js` แก้ใน node_modules ทุกครั้งก่อน build (`PATCH`: proguard-android.txt → -optimize, lintOptions → lint)
- การแจ้งเตือน: ชื่อช่อง/ไอคอน/สี ใน `res/values/strings.xml` (`capacitor_background_geolocation_notification_*`) · ไอคอน `res/drawable/ic_tracking.xml` (เวกเตอร์ขาว — ห้ามใช้ไอคอนแอป) · สิทธิ์ POST_NOTIFICATIONS (Android 13+) ขอผ่านปลั๊กอินในแอป `ApPermPlugin.java` (`ApPerm.requestPermissions({permissions:['notify']})`) ก่อน `addWatcher`
- ap.js: `AP.bgTick` ทุก 1 วิ ดู `TK.on && !TK.ps && !TK.sv` → `addWatcher` / `removeWatcher` (เริ่ม/หยุดชั่วคราว/หยุดเกิดตอนจอเปิดเสมอ) · `AP.bgFeed` แปลงเป็นรูป `GeolocationPosition` แล้วเรียก `locFix` เดิม (ไม่มี LOC.w = `tkFix`) เฉพาะจุดที่**ใหม่กว่า `LOC.q`** (ตัดซ้ำกับ watchPosition ตอนจอเปิด) · ที่เหลือ `tkOk` กรองตามเดิม (ปลั๊กอินส่งทุก ~1 วิ จุดยืนนิ่ง <5 ม. = near)
- `AP.bgt` (true เมื่อมีปลั๊กอิน · เปิดไม่สำเร็จ = false + toast + `tkWake()` กลับไปแบบเว็บ) → index.html `tkBg()`: `tkWake` ไม่ขอกันจอดับ · visibilitychange ไม่นับ "ขาดช่วง" · แถบขึ้น "ปิดจอได้" · toast เริ่ม + `tkHelp` ข้อความแบบแอป · คู่มือ `#track-screen`
- **ตรวจแล้วใน emulator:** เริ่มบันทึก → หน้าต่างขอสิทธิ์แจ้งเตือน → การแจ้งเตือน "กำลังบันทึกเส้นทาง" · ปิดจอ (`keyevent 26`, `mWakefulness=Asleep`, `visibilityState=hidden`) ป้อน `adb emu geo fix` ทุก 10 วิ 39 ครั้ง (6.5 นาที เกิน 5 นาที) → **40 จุดครบ** ระยะ 0.775 กม. (ตรงกับที่ป้อน) `gap` ว่าง · หยุดชั่วคราว/หยุด → ปิดตัวเฝ้าและการแจ้งเตือน · เก็บเป็นชั้น "เส้นทาง …" 0.78 กม. 40 จุด
- **ยังไม่ได้ตรวจ:** เดินจริงบนโทรศัพท์ (Doze/ตัวประหยัดแบตของแต่ละยี่ห้อ เช่น Xiaomi/OPPO/Samsung อาจปิดแอป) · นานเกิน 7 นาที · เข็มทิศ WK และโหมดภาคสนามยังหยุดเมื่อจอดับ (ไม่ได้อยู่ในขอบเขต 4b) · Android < 13 (ไม่มีสิทธิ์แจ้งเตือนแยก)
- กับดัก build: Gradle ล้มกลางทางแล้วรอบต่อไปลบโฟลเดอร์ใน `app/android/app/build` ไม่ได้ ("process has files open") → ลบ `app/android/app/build` แล้ว build ใหม่

## เฟส 2 — แผนที่ฐานออฟไลน์ (3 ธ.ค. 69)

- **ไม่ใช้ .pmtiles ไฟล์เดียว:** เซิร์ฟเวอร์ในเครื่องของ Capacitor ตอบ `Range: bytes=100-109` เป็น 206 แต่ส่งตั้งแต่ offset ถึงท้ายไฟล์ (ตรวจใน emulator) → อ่านทีละแผ่นต้องโหลดหลาย MB · จึง**แตกเป็นไฟล์ `basemap/t/{z}/{x}/{y}.pbf`** (ไม่บีบอัด เพราะเซิร์ฟเวอร์ไม่ส่ง Content-Encoding) MapLibre โหลดด้วย fetch ปกติ ไม่ต้องมี pmtiles.js ในแอป
- `scripts/app_basemap.js` → `app/basemap/` (**ไม่อยู่ใน git** · .gitignore): อ่านเฉพาะแผ่นที่ต้องการจาก `https://build.protomaps.com/<build>.pmtiles` ด้วยไลบรารี `pmtiles` (devDependency ของ app/ · ทีละ 8 คำขอ · ดาวน์โหลดต่อได้ · build เดิมจาก meta.json — เปลี่ยน build ต้องลบ app/basemap ก่อน) · ขอบเขต `BBOX` 100.9,13.45–103.45,14.85 ซูม 0–14 = **10,564 แผ่น 28.8 MB** (build 20261202, schema 4.15.2)
- style: `@protomaps/basemaps` 5.7.2 flavor light `lang:'th'` · ฟอนต์จาก OpenFreeMap (ชุดเดียวกับเว็บ มีอักษรไทย) Regular/Bold/Italic ช่วง 0-255, 256-511, 3584-3839 (ไทย), 7680-7935, 8192-8447 · "Noto Sans Medium" ของ Protomaps (OpenFreeMap ไม่มี) แทนด้วย Bold · sprite light จาก protomaps basemaps-assets · URL เต็ม `https://localhost/basemap/...` · เครดิต Protomaps © OpenStreetMap
- `build_app.js` คัดลอก `app/basemap` → `www/basemap` และแทน `__AP_OFF__` ใน ap.js เป็น '1' (ไม่มี app/basemap = เตือน + ไม่มีตัวเลือก) → `AP.offStyle`
- index.html (จุดเกาะ): หลัง `const STY`: `STY.off=AP.offStyle` · ค่าค้าง 'off' บนเว็บ → natural · ปุ่ม `#seg [data-b="off"]` "ในเครื่อง" (เพิ่มก่อนผูก onclick) · เครดิตมุมจอ "© Protomaps © OSM" · แถบออฟไลน์ `pwaBar` ปุ่ม "ใช้แผนที่ในเครื่อง" · ตัวเปิด/ปิดแหล่งน้ำ/ถนน/เขตปกครองของแผนที่ฐานเวกเตอร์รู้จักชื่อชั้นของ Protomaps (`roads`, `boundaries` — regex `boundar`)
- **WebView รายงาน `navigator.onLine === true` แม้โหมดเครื่องบิน** (ตรวจใน emulator — แถบออฟไลน์ของเว็บไม่เคยขึ้นในแอป) → `@capacitor/network` 9.0.2: ap.js ครอบ getter `navigator.onLine` (= `AP.net !== false`) + ส่งเหตุการณ์ `offline`/`online` ให้โค้ดเว็บเดิม · เน็ตหาย (ตอนเปิดหรือระหว่างใช้) = `AP.goOff()` กดปุ่ม "ในเครื่อง" + toast · เน็ตกลับมา**ไม่สลับคืนเอง** (ผู้ใช้เลือกเอง)
- ขนาด: www 131.8 MB · APK debug 118.8 MB (เป้า < 150 MB)
- ใบอนุญาต: ไทล์ Protomaps/OSM ODbL (ต้องแสดงเครดิต OSM) · ฟอนต์ Noto OFL · sprite basemaps-assets

## เฟส 5 — ข้อมูลออนไลน์ก่อน (APF) + อัปเดตข้อมูล OTA (3 ธ.ค. 69)

### window.APF (ap.js) — fetchT ของเว็บเรียกทุกคำขอ
- `AP.route(u)` → `{k, p, q}`: URL ของแอป (`https://localhost/…`) หรือ URL เต็มของ Pages (`EMB_SITE`) แปลงเป็น path เดียวกัน · `SITE` ใน ap.js ต้องตรง `EMB_SITE` (มีเทสต์)
  - **`l2` ชั้นที่ 2** (regex `L2`): `live watch summary air4thai wxsrc wx_today day risk burn_summary flags sysinfo reports dnpform health numcheck firms_audit local_status .json` ที่ราก · `data/dfr/** data/fwi/** data/burn/**.json` · `data/fuel/index.json` `data/gfs_vr.json` `data/cams_grid.json` `data/tle.json` `data/wxsrc.json` · `reports/index.json`
    → Pages (query เดิม) → สำเร็จ: เก็บสำเนา Cache API `ap-l2` (คีย์ `https://localhost/__l2/<path>` ไม่มี query) + เวลา `localStorage['ap-l2t']` → ล้ม/5xx/404: สำเนา → ไฟล์ใน www · ไม่มีเน็ต (`AP.net===false` จากปลั๊กอิน Network) = ไม่ลองเว็บ · ผู้ใช้ยกเลิก (`AbortError`) = โยนต่อ · หมดเวลา (`TimeoutError`) = ถอยมาใช้สำเนา
  - **`app`** ไฟล์อื่นของแอป: ไฟล์ใน www ก่อน → 404 (ไฟล์ใหม่หลังออก APK เช่นรอบเผาไหม้/ไทล์เชื้อเพลิงใหม่) ค่อยลอง Pages · `basemap/` `vendor/` ไม่ลองเว็บ
  - **`ext`** โดเมนอื่น / POST = `fetch` ตรง
- **19 ธ.ค. 69 (ผู้ใช้แจ้งภาพก่อน/หลังไฟไม่แสดงในแอป):** `<img src>`/CSS url **ไม่ผ่าน APF** = หาไฟล์ใน APK/OTA เท่านั้น ไม่ถอยไปเว็บ → ภาพที่ไม่อยู่ใน APK ต้องใช้ URL เต็ม (`BA_IMG=window.AP?EMB_SITE+…`) · build_app ไม่ใส่ `data/ba` (~100 MB) ลง www · เพิ่ม `data/(ba|cdd|rsv|rvr|rain|ndmi)/*.json` ในชั้นที่ 2 (เดิมอ่านไฟล์ใน APK ก่อน อ่างเก็บน้ำ/วันแล้งจึงค้างที่วันออก APK)
- ไฟล์ใหญ่ที่ไม่ค่อยเปลี่ยน (admin prov ftype tourism ranger) **ไม่อยู่ในชั้นที่ 2** — สัญญาณอ่อนในป่าต้องไม่รอเว็บ 60 วิ ทุกครั้งที่เปิด · ไฟล์ JSON ใหม่บน Pages ที่ต้องสด → เพิ่มใน `L2` ของ ap.js
- `AP.src[path]` = แหล่งล่าสุด (`web`/`copy`/`app`) · `AP.copyAt(path)` = เวลาที่เก็บสำเนา

### OTA (ไม่ใช้ @capgo/capacitor-updater — รุ่นล่าสุด 8.54.2 peer `@capacitor/core ^8` ไม่รองรับ Capacitor 9)
- **บันเดิล** `scripts/lib/appota.js` — build_site เรียก `write(OUT, ROOT)` ทุกรอบ (~0.3 วิ) → `_site/app/bundle.zip` + `bundle.json {at, v, api, sha256, size, files, raw}`
  - เนื้อหา: `index.html` ของแอป (`appHtml` ของ build_app = vendor + ap.js) + `js/` (vendorize) + `data/emb/` + `data/*.json` < 200 KB ที่ไม่ใช่ชั้นที่ 2 · 23 ไฟล์ 3.0 → **0.84 MB**
  - `v` = sha256 (12 ตัว) ของ index.html ดิบ + ap.js ดิบ + ทุกไฟล์ · zip เวลาคงที่ + เรียงชื่อ = เนื้อหาเดิมได้ไบต์เดิม (cron 5 นาทีไม่ทำให้รุ่นเปลี่ยน) · zip เขียนเอง (deflate + ชื่อ UTF-8) ไม่มี dependency
  - ในบันเดิล `__AP_OFF__` = '1' (ทุก APK มี app/basemap) · `__AP_V__` = v · `__AP_BUILD__` = `ota <v>`
  - `build_app` ใส่ `AP.v0` = v ของเนื้อหาที่ติดมากับ APK (คำนวณแบบเดียวกัน) และไม่คัดลอก `_site/app/` ลง www
- **Java** `Ota.java` (RouteProcessor) + `OtaPlugin.java` (`info` `install` `ready`) · MainActivity: `Ota.boot()` + `bridgeBuilder.setRouteProcessor(new Ota())` ก่อน `super.onCreate`
  - ทุกคำขอของเซิร์ฟเวอร์ในเครื่อง: มี `files/ota/<cur>/<path>` = ใช้ไฟล์นั้น · ไม่มี = `assets/public/<path>` ของ APK → บันเดิลไม่ต้องมีไฟล์ใหญ่
  - `install({url,sha256,v})`: ดาวน์โหลดใน Java (≤64 MB) → ตรวจ sha256 → แตกไป `<v>.tmp` (กัน path ออกนอกโฟลเดอร์) → ต้องมี index.html → ย้ายเป็น `<v>` → `next = v`
  - `boot()` ตอนเปิดแอป: APK `lastUpdateTime` เปลี่ยน = ล้าง OTA ทั้งหมด · มี next = ใช้ (ยังไม่ยืนยัน) · เปิดครั้งที่ 2 แล้วยังไม่ `ready` = ย้อนกลับไปชุด ok เดิม/ของ APK + `rolledBack` (ap.js แจ้ง toast)
  - `ready()`: ap.js เรียกหลัง `load` 8 วิ ถ้า `fetchT` และ `map` มีอยู่ (สคริปต์หลักรันจบ) → ok = cur + ลบโฟลเดอร์เก่า
  - `Ota.API` (Java) = `API` (appota) — เพิ่มเมื่อ index.html/ap.js ต้องการโค้ด Java ใหม่ · บันเดิล api สูงกว่า = แอปขอให้ติดตั้ง APK ใหม่ (มีเทสต์ว่าเท่ากัน)
- **ap.js** `AP.otaCheck(manual)` / `AP.otaAuto()` (Wi-Fi + ห่าง ≥24 ชม. `localStorage['ap-ota-t']`) · UI: กล่อง `#pwa-box` ในเมนูบัญชีและระบบ `#ac-m` (7 ธ.ค. 69; เดิมในแผงชั้นข้อมูล · เว็บซ่อนในแอป) ซ่อนปุ่มของ PWA แล้วเขียน `#pwa-ver` = "ข้อมูลแอป <รุ่น> · สถานะ · ตรวจอัปเดตข้อมูล"
- **ตรวจแล้วใน emulator (Android 17 / WebView 145, 3 ธ.ค. 69) กับ Pages จริง:** มีเน็ต = ไฟล์ชั้นที่ 2 ทั้ง 6 ไฟล์ที่โหลดตอนเปิดมาจาก `web` + เก็บลง `ap-l2` · โหมดเครื่องบิน + เปิดแอปใหม่ = ทุกไฟล์มาจาก `copy` แถบออฟไลน์ "จุดความร้อนเมื่อ 3 ธ.ค. 17:45 น." (เวลาของสำเนา) · ตรวจเองตอนเปิด (Wi-Fi) ได้ `same` เพราะ bundle บน Pages = `AP.v0` · ตั้ง `AP.v0` ปลอม → ดาวน์โหลด/ตรวจ sha256/แตกได้ `files/ota/b857d7d5ae6a` (index.html js data) → เปิดใหม่ `AP.build = ota b857…` แผนที่ทำงาน ready → ok · basemap/dem15/vendor/manual ยังได้ 200 จาก APK · ใส่บันเดิลพัง (index.html ไม่มีแผนที่) เป็น next → เปิดครั้งที่ 1 หน้า "พัง" → ครั้งที่ 2 ย้อนกลับเป็น b857 เองและลบโฟลเดอร์พัง · `adb install -r` ทับ = OTA ถูกล้าง (`AP.build` กลับเป็นเวลา build ของ APK)
- **ยังไม่ได้ตรวจ:** toast "กลับไปใช้ชุดก่อนหน้าแล้ว" (ไม่ได้ดูจอตอนย้อนกลับ) · ปล่อยบันเดิลที่เนื้อหาเปลี่ยนจริงจาก Actions แล้วแอปรับเอง (ทดสอบด้วย v0 ปลอม) · โทรศัพท์จริง/เน็ตมือถือช้า

## เฟส 6 — APK/AAB ลงนาม (3 ธ.ค. 69)

- `app/android/app/build.gradle`: `signingConfigs.release` อ่าน `app/android/key.properties` (`storeFile` `storePassword` `keyAlias` `keyPassword`) หรือ env `AP_KS_FILE` `AP_KS_PASS` `AP_KEY_ALIAS` `AP_KEY_PASS` (ใช้กับ CI) · ไม่มี = release ไม่เซ็น · `versionCode`/`versionName` จาก `-PapVc` `-PapVn` (ค่าเริ่มต้น 1 / 0.1.0)
- `node scripts/app_apk.js --release` (APK) · `--aab` (bundleRelease สำหรับ Play Store) · `--vn 1.0.0` ตั้งชื่อรุ่นเอง
  - versionCode = `git rev-list --count HEAD` (เพิ่มทุก commit → ติดตั้งทับรุ่นก่อนได้) · versionName เริ่มต้น `0.9.<versionCode>` (ช่วงทดสอบ)
  - ไม่มีกุญแจ = หยุดก่อน build · ไฟล์ออกมาชื่อ `*-unsigned*` = throw · ผลคัดลอกไป `app/dist/FireMapDPKY-<versionName>.apk|.aab` (ignore)
  - minify (R8) เปิดอยู่ — ปลั๊กอินที่เขียนเอง (Print, ApPerm, Ota) รอดเพราะ proguard ของ capacitor-android keep คลาสที่มี `@CapacitorPlugin` + `@PluginMethod`
- **สร้างกุญแจจริง (ผู้ดูแลทำเองครั้งเดียว — Claude ไม่สร้าง/ไม่เห็นรหัส):** เก็บนอก repo และ**สำรองไว้อย่างน้อย 2 ที่** — กุญแจหาย = ปล่อยรุ่นใหม่ให้เครื่องที่ติดตั้งแล้วไม่ได้ (ต้องถอนแอป ข้อมูลในเครื่องหาย)
  ```powershell
  & "C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot\bin\keytool.exe" -genkeypair -keystore "$env:USERPROFILE\firemap-keys\firemap-release.jks" -alias firemap -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=FireMap DPKY"
  ```
  แล้วสร้าง `app/android/key.properties` (ใช้ `/` ในที่อยู่):
  ```
  storeFile=C:/Users/<ชื่อผู้ใช้>/firemap-keys/firemap-release.jks
  storePassword=<รหัส>
  keyAlias=firemap
  keyPassword=<รหัส>
  ```
- APK debug กับ release เซ็นคนละกุญแจ → ติดตั้ง release ทับ debug ไม่ได้ ต้องถอน debug ก่อน (ข้อมูลในเครื่องของรุ่น debug หาย — มีแต่เครื่องทดสอบ)
- แจกจ่าย: แนบ `app/dist/FireMapDPKY-<รุ่น>.apk` ใน GitHub Releases (ผู้ดูแลกดเอง) · Play Store ใช้ .aab + Internal testing · ยังไม่ทำ workflow `app.yml` (ต้องใส่ keystore เป็น secret ของ repo — ตัดสินใจภายหลัง)
- **ตรวจแล้ว (3 ธ.ค. 69) ด้วยกุญแจทดสอบชั่วคราว (CN=Test Only อายุ 30 วัน เก็บนอก repo · ลบ APK ทดสอบแล้ว):** ไม่มีกุญแจ = หยุดพร้อมข้อความ · release 0.9.822 (versionCode 822) build 13 นาที ได้ **112.5 MB** (debug 118.9) · `apksigner verify` ผ่าน v2 · ติดตั้งใน emulator (Android 17) เปิดได้ แผนที่/ข้อมูลสด/นับถอยหลังดาวเทียมขึ้น logcat ไม่มี FATAL/ClassNotFound · mapping.txt: Print/ApPerm/OtaPlugin ชื่อคลาสและเมธอดคงเดิม (`Ota` ถูก R8 รวมคลาส ไม่กระทบ)
- **กุญแจจริง (3 ธ.ค. 69):** ผู้ดูแลสร้างแล้ว (CN=FireMap DPKY, RSA 4096) · ลายนิ้วมือใบรับรอง SHA-256 `cc000516c9a81682db887d8c637b0b9b6b7b3dc8f85e148808a5b6dd83965004` (ใช้ตรวจ APK ที่แจก: `apksigner verify --print-certs`) · build 0.9.824 (versionCode 824) 112.5 MB เซ็น v2 ผ่าน ติดตั้ง/เปิดใน emulator ได้ ไม่มี FATAL
- **ยังไม่ได้ตรวจ:** ติดตั้งทับด้วย versionCode ที่สูงกว่าแล้วข้อมูลในเครื่องอยู่ครบ (release debug ไม่ได้ ใช้ run-as/CDP ดูไม่ได้) · Android 8–10 และโทรศัพท์จริง · .aab

## เฟส 7 — แจ้งเตือน Push (3 ธ.ค. 69 · ใช้งานได้ — โปรเจกต์ Firebase `firemap-dpky`)

- **topic** (ไม่เก็บ token ที่เซิร์ฟเวอร์): `hs` = จุดความร้อนใหม่ (ชุดเดียวกับกลุ่ม Telegram: ไม่รวมดงใหญ่, อายุ ≤12 ชม., near.js กันซ้ำ) · `burn` = พื้นที่เผาไหม้รอบใหม่ (≥1 ไร่ ไม่เก่ากว่า 30 วัน) · ผู้ใช้เปิดเองรายช่อง ค่าเริ่มต้นปิด
- **ฝั่งส่ง** `scripts/fcm_notify.js` (site.yml ต่อจาก telegram_notify · `|| true`) + `scripts/lib/fcm.js` (เซ็น JWT RS256 เอง → OAuth token → FCM HTTP v1 `messages:send` · ไม่มีแพ็กเกจเสริม)
  - secret `FCM_SA` = ไฟล์ JSON ของ service account ทั้งไฟล์ (หรือ base64) · ไม่ตั้ง = บันทึกเหตุใน `fcm_notify.json` ไม่ส่ง · var `FCM_HS`/`FCM_BURN`=off ปิดรายช่อง
  - ข้อความ data อย่างเดียว `{t,b,u,c}` priority HIGH ttl 12 ชม. collapse ตามช่อง · u = ลิงก์ตรงแบบปุ่ม Telegram (`?hs=` 1 จุด / `?bb=&pts=` / `?burn=`)
  - สถานะ `_site/fcm_notify.json` + branch state (save state) · รอบแรกจำไม่ส่ง · `--test` ส่ง 🧪 เข้า topic hs · ปุ่ม **Actions → fcm-test**
- **ฝั่งแอป** (Java): `FcmPlugin` (`status` {cfg,perm,topics} · `sub` {topic,on} รับแค่ hs/burn · `test` แจ้งเตือนในเครื่อง · สิทธิ์ notify) · `FcmService` สร้างการแจ้งเตือนเอง ช่อง "จุดความร้อนใหม่"/"พื้นที่เผาไหม้รอบใหม่" ไอคอน `ic_stat_fire` · แตะ = `MainActivity.openLink` รับเฉพาะลิงก์ที่ขึ้นต้นด้วย SITE + query อักขระปลอดภัย → `loadUrl(https://localhost/?…)` (deepLink ของเว็บทำต่อ)
  - firebase-bom 35.2.0 + firebase-messaging · google-services ใช้เมื่อมี `app/android/app/google-services.json` (**gitignore**) · ไม่มี = FirebaseApp ไม่เริ่ม `cfg:false` ไม่แสดงสวิตช์ (build ได้ตามเดิม)
  - ap.js `AP.fcmUi` สวิตช์ใต้บรรทัด "ข้อมูลแอป" (#ap-fcm) · `AP.fcmSet` เปิด = ขอสิทธิ์ก่อน ไม่อนุญาต = ไม่สมัคร · `AP.fcmTest`
- **ผู้ดูแลตั้งค่า (ครั้งเดียว — ต้องใช้บัญชี Google ของหน่วยงาน, Claude สร้างบัญชี/ดูกุญแจไม่ได้):**
  1. https://console.firebase.google.com → Add project (ปิด Google Analytics ได้) · แผน Spark ฟรี — FCM ไม่มีค่าใช้จ่าย
  2. Project overview → Add app → Android → package `io.github.takiang71.firemap` → ดาวน์โหลด `google-services.json` → วางที่ `app/android/app/` (ข้ามขั้น SDK ที่เหลือได้ โค้ดใส่ไว้แล้ว)
  3. Project settings → Service accounts → Generate new private key → GitHub repo → Settings → Secrets and variables → Actions → New repository secret ชื่อ `FCM_SA` วางเนื้อหาไฟล์ทั้งไฟล์ → ลบไฟล์ในเครื่องหรือเก็บที่ปลอดภัย (กุญแจนี้ส่งข้อความในนามแอปได้)
  4. build release ใหม่ (`app_apk.js --www --release`) → ติดตั้งทับ → เมนูบัญชีและระบบ (ปุ่มรูปคน) เปิด "จุดความร้อนใหม่" → Actions → fcm-test → Run workflow
- **ตรวจแล้ว:** ชุดทดสอบหน่วย (JWT ตรวจลายเซ็นผ่าน, รูปแบบคำขอ v1, ข้อความ/ลิงก์, fcm_notify กับ OAuth/FCM จำลอง: seed/ส่งครั้งเดียว/ดงใหญ่-เก่าไม่ส่ง/ไม่มี secret/เผาไหม้, สวิตช์ใน ap.js) · build debug + emulator: ไม่มี google-services.json แล้วแอปเปิดได้ `cfg:false` (logcat: FirebaseApp initialization unsuccessful — ไม่ล้ม · สวิตช์ไม่แสดง) · `Fcm.test` ขึ้นการแจ้งเตือนช่อง hs ไอคอนเปลวไฟพื้นแดง ข้อความไทยครบ · แตะแล้วเปิด `https://localhost/?hs=…` แผนที่ซูมไปพิกัด+วงแดง (เหมือนเว็บ) ไม่มี FATAL · APK debug 120.0 MB (+1.1 MB จาก firebase)
- **ส่งจริง (3 ธ.ค. 69 ผู้ดูแลตั้ง Firebase แล้ว):** โปรเจกต์ `firemap-dpky` · google-services.json วางในเครื่องผู้ดูแล · secret `FCM_SA` · fcm-test รอบแรก (ยังไม่มีผู้สมัคร) ได้ message id = กุญแจใช้ได้ · release 0.9.828 (112.8 MB) ใน emulator (มี Play services): Firebase เริ่มสำเร็จ · ติ๊ก "จุดความร้อนใหม่" → ขอสิทธิ์ → Allow → ติ๊กค้าง (สมัครสำเร็จ) · แอปอยู่เบื้องหลัง กด fcm-test → แจ้งเตือน 🧪 ขึ้นช่อง hs ไอคอนเปลวไฟ ข้อความไทยครบ → แตะ = เปิดแอป ไม่มี FATAL
  - **APK ที่ไม่มี google-services.json จะไม่มีสวิตช์** — build release ต้องทำบนเครื่องที่มีไฟล์นี้ (สำรองไว้กับกุญแจเซ็น)
- **health.js `fcm`** (3 ธ.ค. 69): ส่ง/ตรวจรายชั่วโมง (validate_only) ไม่ผ่านต่อเนื่อง 1 ชม. = แจ้งผู้ดูแล → [notify.md](notify.md) หัวข้อ Push · เทสต์ใน test/fcm.test.js (FCM จำลอง: ตรวจไม่ส่งถึงเครื่อง, ภายใน 1 ชม. ไม่ตรวจซ้ำ, token/404 ล้ม since คงเดิม, หาย, secret เสีย, ไม่ตั้ง)
- **ยังไม่ได้ตรวจ:** การรับขณะแอปปิด/Doze บนโทรศัพท์จริง · ข้อความ data ที่ Google Play services ส่งมาเครื่องที่ไม่มี Play services (ไม่ได้)

### แจ้งเตือนแชทกับศูนย์ (25 ธ.ค. 69)

ต่อยอด FCM เดิม แต่ส่งรายเครื่องจาก Worker fire-layers (Secret `FCM_SA` ของ Worker แยกจากของ GitHub) → [ui/42-qch.md](ui/42-qch.md) หัวข้อ PU · ต้องลง APK ใหม่ (มีโค้ด Java) · APK เก่าที่ได้หน้าเว็บใหม่ผ่าน OTA = ไม่แสดงสวิตช์นี้

- **แจก APK หลังเว็บ deploy รุ่นเดียวกันแล้วเท่านั้น**: APK ใหม่กว่าเว็บจะถูก OTA ดึงหน้าเว็บเก่ามาทับใน ~1 นาทีแรกบน Wi-Fi (เจอตอนทดสอบ — `AP.qcGo` หายไปทั้งที่ APK มี)
- **ตรวจแล้วใน emulator (25 ธ.ค. 69, debug, เปิดด้วย `-read-only` ไม่แตะแอปเดิมใน AVD):** ขอ token จาก Firebase จริงได้ · พับแอป/ปิดโปรเซส = แจ้งเตือนขึ้น เรื่องเดียวกันแทนที่กัน · เปิดแอปอยู่ = ไม่ขึ้น (ตัวอย่าง `k=test` ขึ้น) · กลับเข้าแอป = ล้าง · แตะตอนพับ = เปิดแชทไม่โหลดหน้าใหม่ · แตะตอนปิดสนิท = เปิดแชท / ไม่ได้ล็อกอิน = หน้าเข้าสู่ระบบ · ปิดสวิตช์ = ไม่ขึ้น
- วิธียิงข้อความเข้าตัวรับโดยไม่ผ่าน Google: `adb root` แล้ว `am broadcast -n io.github.takiang71.firemap/com.google.firebase.iid.FirebaseInstanceIdReceiver -a com.google.android.c2dm.intent.RECEIVE --es from 1 --es google.message_id m1 --es c chat --es t … --es g qc-me --es u 'https://takiang71.github.io/fire-map-dpky/?qc=me'`
- **ส่งจริงแล้ว (25 ธ.ค. 69 23:19 น.):** Worker → Google → โทรศัพท์จริงของผู้ใช้ แจ้งเตือนขึ้น · **ยังไม่ได้ตรวจ:** โหมดประหยัดแบตของแต่ละยี่ห้อ

### ตรวจซ้ำหลังย้ายโฟลเดอร์โปรเจกต์ (6 ธ.ค. 69)

ย้ายจาก `D:\งานไฟป่า-เกรียงไกร\Ai\Claude\fire-map-project` → `D:\Ai\Claude\fire-map-project` (robocopy · กับดัก ReadOnly ของโฟลเดอร์ → [gotchas.md](gotchas.md))
- **debug** `app_apk.js --www`: รอบแรกล้ม `packageDebugResources` "Failed to delete some children" (โฟลเดอร์ติด ReadOnly จากการคัดลอก) → ล้าง ReadOnly แล้วผ่าน 13 นาที 120.4 MB · ติดตั้งใน `firemap37` (ต้องถอนรุ่น release ก่อน — คนละกุญแจ) · `app_cdp.js`: `AP.native` true, map.loaded, ข้อมูลสดขึ้น · logcat ไม่มี FATAL/ANR · `subst` ถูกปลดคืนหลัง build
- **release** `app_apk.js --www --release` (ใช้ `_site` ในเครื่อง ไม่ได้ build_site ใหม่): 21 นาที → `app/dist/FireMapDPKY-0.9.901.apk` 113.1 MB (versionCode 901) · `apksigner verify --print-certs` v2 SHA-256 `cc0005…5004` ตรงกุญแจจริง (key.properties + jks + google-services.json ย้ายมาครบ) · ถอน debug แล้วติดตั้ง · logcat `FirebaseApp initialization successful` ไม่มี FATAL · แผนที่/ข้อมูลสด/นับถอยหลังดาวเทียมขึ้น
- **FCM ทดสอบจริง**: แผงชั้นข้อมูล ติ๊ก "จุดความร้อนใหม่" (`#ap-fcm-hs`) → หน้าต่างสิทธิ์ → Allow (`POST_NOTIFICATIONS: granted`) → ติ๊กค้าง · กด Home ให้แอปอยู่เบื้องหลัง · ผู้ดูแลกด Actions → fcm-test (kind=push) — เครื่องนี้ไม่มี `gh` · แจ้งเตือนมาถึงภายในไม่กี่วินาทีหลัง workflow รัน: ช่อง `hs` importance 4 ไอคอน `ic_stat_fire` สี #d93a1f "🧪 ทดสอบ · จุดความร้อนใหม่ 6 จุด" / "อช.ทับลาน 5 · ขสป.ดงใหญ่ (ไม่นับสถิติ) 1 · ล่าสุด 13:41 น. NOAA-21" · แตะ → MainActivity ขึ้นหน้า แจ้งเตือนหาย (AUTO_CANCEL) → แผนที่ซูมไปที่ 6 จุดพร้อมวงแดง + แถบ "จุดความร้อน 6 จุด … ดูรายการ ›" (deep link ทำงาน) · ไม่มี FATAL
  - ตรวจด้วย adb: `dumpsys notification --noredact` (หัวข้อ/ข้อความ/ช่อง) · `uiautomator dump` หา `resource-id="ap-fcm-hs"` (รุ่น release ใช้ CDP ไม่ได้) · `cmd statusbar expand-notifications` + screencap
- emulator ยังติ๊ก "จุดความร้อนใหม่" ไว้ (จะได้แจ้งเตือนจริงเมื่อมีจุดใหม่)
- **ยังไม่ได้ตรวจ:** ช่อง `burn` (fcm-test ส่งแค่ hs) · โทรศัพท์จริง · release ที่ build จาก `build_site.js` ใหม่ (รุ่น 0.9.901 ยังไม่ควรแจก)

### release 0.9.1021 (11 ธ.ค. 69 · build_site ใหม่ → แจกได้)

- `build_site.js` + `app_apk.js --www --release` → `app/dist/FireMapDPKY-0.9.1021.apk` **121.2 MB** · v2 CN=FireMap DPKY SHA-256 `cc0005…5004` · มี google_app_id
- emulator: **ติดตั้งทับ 0.9.901 (release) ได้ ข้อมูลในเครื่องอยู่ครบ** (ติ๊ก `#ap-fcm-hs` ยังค้าง) · Firebase เริ่มสำเร็จ · ข้อมูลสดขึ้น · ปุ่มทดสอบ = แจ้งเตือนช่อง hs · ไม่มี FATAL/ANR
- สวิตช์แจ้งเตือนอยู่ใน**เมนูบัญชีและระบบ** (`#ac-m` ต่อจาก `#pwa-ver`) ตั้งแต่ AC ย้ายกล่องระบบออกจากแผงชั้นข้อมูล — คู่มือแก้ตามแล้ว
- กับดัก: Git Bash แปลง `/sdcard/...` ของ adb เป็น path Windows → `export MSYS_NO_PATHCONV=1` · uiautomator รายงาน `checked` ของ checkbox ใน WebView เป็น false เสมอ ดูจากภาพหน้าจอแทน
- **ยังไม่ได้ตรวจ:** โทรศัพท์จริง · push จริงจากเซิร์ฟเวอร์รอบนี้ · ออฟไลน์

### แผนที่ภูมิประเทศ L7018 ออฟไลน์ (12 ธ.ค. 69)

- ไม่ฝังใน APK (ลิขสิทธิ์ — ไฟล์ APK ส่งต่อได้) → ปุ่ม "ดาวน์โหลดเก็บในเครื่อง" ใน lz-tp เฉพาะคลาส `ap-native` · Cache API `ap-tp` · ไม่ต้องแก้ ap.js/Java/build_app · ส่งถึงแอปผ่าน OTA ได้ (แก้แค่ index.html) แต่ต้องวาง Worker ใหม่ (`/topo-pack` — วางแล้ว 12 ธ.ค. 69) · รายละเอียด data-sources.md หัวข้อ TP
- ภาพคู่มือ `manual/img/topo_dl.jpg` (ก่อนดาวน์โหลด — ตั้ง `TPD=null` ชั่วคราวแล้ว `tpDs()`) และ `topo_dl_ok.jpg` (เก็บครบแล้ว) ถ่ายจากแอปใน emulator ด้วย `node scripts/app_cdp.js --shot <ไฟล์.jpg> "<JS คืน {x,y,width,height,dpr}>"` (ภาพ 2 เท่า px CSS) — **`manual_shots.mjs` สร้างใหม่ไม่ได้** (เป็นหน้าในแอป) ถ่ายซ้ำด้วยวิธีนี้
- ตรวจแล้วใน emulator ด้วย APK release `app/dist/FireMapDPKY-0.9.1059.apk` (122.9 MB): ดาวน์โหลดครบ 66.6 MB ~2.5 นาที · หยุด/ต่อ · โหมดเครื่องบิน + เปิดแอปใหม่เห็น L7018 ทุกซูม ไม่มีคำขอเน็ต · ข้อมูลที่เก็บยังค้างใน emulator

## เฟส 8 — เอกสาร (3 ธ.ค. 69)

- คู่มือ `manual/index.html` หัวข้อ `#m-inst-apk` (ใน #install): ขอ APK จากผู้ดูแล · ติดตั้งจากแหล่งที่ไม่รู้จัก/Play Protect · ตารางเทียบกับติดตั้งจาก Chrome (PWA) · ติดตั้งรุ่นใหม่ทับ · "แพ็กเกจขัดแย้ง" = รุ่นทดสอบเดิม · ข้อมูลแยกจาก PWA · ลายนิ้วมือใบรับรอง · FAQ "ติดตั้งไฟล์ APK ไม่ได้" · ข้อความ "(อยู่ระหว่างทดสอบ ยังไม่แจกจ่าย)" เดิมชี้มาหัวข้อนี้
- gotchas.md มี `AP` `APF` `ap-native` แล้ว · เทสต์ใน `test/app.test.js`
- **ปล่อยรุ่นใหม่ (ผู้ดูแล):** `git pull` → `node scripts/build_site.js` → `node scripts/app_apk.js --www --release` (www ใหม่จาก _site + cap sync + เซ็น · ~10–15 นาที) → ลองติดตั้งทับรุ่นเดิมในเครื่องทดสอบ → แจกไฟล์ `app/dist/FireMapDPKY-<รุ่น>.apk` (ตอนนี้ส่งตรง · ถ้าจะใช้ GitHub Releases ต้องตกลงกันก่อน แล้วใส่ลิงก์/QR ในคู่มือ) · ถ้าแก้แค่เว็บ/ข้อมูล ไม่ต้องปล่อย APK ใหม่ — OTA (เฟส 5) ส่งให้เองวันละครั้ง ยกเว้นแก้ Java/ปลั๊กอิน/ไฟล์ใหญ่ที่อยู่นอกบันเดิล (basemap, dem15, chm15, burn …)

### แผนที่ออฟไลน์ในเมนูบัญชีและระบบ (23 ธ.ค. 69)

- ผู้ใช้แจ้ง: เมนู `#ac-m` ในแอปไม่มีปุ่มดาวน์โหลดแผนที่ออฟไลน์แบบเดสก์ท็อป — เดิมซ่อนโดยตั้งใจ (แผนที่ฐาน/dem15 อยู่ใน APK และ `pwaSave`/`pwaDem` ต้องใช้ service worker) แต่ไม่มีข้อความบอก
- `AP.offUi` ใส่ `#ap-off` บนสุดของ `#pwa-box`: ข้อความว่ามีในแอปแล้ว · `#ap-off-use` → `AP.offUse` (กด `#seg [data-b="off"]`) · `#ap-off-tp` → `AP.offTopo` (เปิดแผงชั้นข้อมูล + ชั้น topo → เลื่อนไป `#tp-dl`; ซ่อนเมื่อผู้ดูแลซ่อนชั้น topo) · วาดใหม่ทุกครั้งที่เปิดเมนู (MutationObserver `hidden`)
- แก้แค่ ap.js → ส่งถึงเครื่องเดิมทาง OTA ไม่ต้องออก APK ใหม่

### นัดเวลากลับ เตือนในเครื่อง (30 ธ.ค. 69)
- `BackAlarm.java`: มีสิทธิ์ `SCHEDULE_EXACT_ALARM` (Android 14+ ผู้ใช้เปิดเอง ปุ่มในแผง `data-qb=ex` → `Fcm.exact`) = ตรงเวลา · ไม่มี = `setWindow` 10 นาที + `setAndAllowWhileIdle` คู่กัน · **`setAndAllowWhileIdle` อย่างเดียวช้าได้ถึง 1 ชม.** (วัดใน emulator: นัด 4 ชม. window=+1h) เป็นเหตุที่ไม่แจก 0.9.1896 · `Fcm.back({t,n})` ← `AP.alSet` ← `qbAl` ในหน้าเว็บ · ตั้งใหม่หลังเปิดเครื่อง/อัปเดตแอป (`RECEIVE_BOOT_COMPLETED`) · ต้องลง APK ใหม่ · APK เก่าไม่มี `Fcm.back` = ไม่มีเตือนในเครื่อง อย่างอื่นใช้ได้

### release 0.9.1922 (31 ธ.ค. 69) — แทน 0.9.1907
- ข้อมูลในเครื่องรอบใหม่ + สรุปวันนี้ (DW) + ข้อความโหมดภาคสนาม · `app/dist/FireMapDPKY-0.9.1922.apk` 205.3 MB จาก commit 4c5b5393 · ใบรับรองตรง `cc000516…` SHA-1 `5b6a1fb5…` · ไม่มีโค้ด Java เปลี่ยนจาก 0.9.1907
- ตรวจใน emulator (`-read-only`): ติดตั้งทับ 0.9.1907 ได้ เปิดไม่ล้ม ป้ายสรุปวันนี้อยู่ใต้แถบเวลา · โหมดเครื่องบินเปิดใหม่ได้ · **ยังไม่ได้ตรวจบนโทรศัพท์จริง**
- 0.9.1917 สร้างแล้วไม่แจก (ลบแล้ว): ป้ายสรุปวันนี้ซ้อนแถบเวลาของโทรศัพท์ · build พร้อมเรนเดอร์วิดีโอ 13 นาที เครื่องว่าง ~3 นาที

### release 0.9.1907 (30 ธ.ค. 69) — แทน 0.9.1897
- สำรองขึ้น Google Drive ตรงจากแอป (`GDrivePlugin.java` + `AP.gd` → [ui/45-bup.md](ui/45-bup.md)) · `app/dist/FireMapDPKY-0.9.1907.apk` 204.9 MB จาก commit 4e475f46 · build 3 นาที 41 วิ · ใบรับรองตรง `cc000516…` SHA-1 `5b6a1fb5…` (ลงทะเบียนเป็น OAuth client ชนิด Android แล้ว)
- ตรวจใน emulator (`-read-only`): ติดตั้งทับ 0.9.1391 → 0.9.1897 → 0.9.1907 ได้ เปิดไม่ล้ม · กดปุ่ม Drive = หน้าล็อกอินของ Google ขึ้น · ยกเลิก = แอปแจ้ง "ยังไม่ได้อนุญาต" ไม่ค้าง · ไม่มีโทเคนใน logcat
- **ผู้ใช้ลองบนโทรศัพท์จริงกับบัญชี Google จริงแล้วบอกผ่านครบ (30 ธ.ค. 69):** ติดตั้งทับข้อมูลเดิมอยู่ครบ · อนุญาต/อัปโหลด/กู้คืน · เห็นไฟล์จากเว็บ · สำรองเองหลังเปิดแอปใหม่โดยไม่ถามสิทธิ์ซ้ำ · ยังไม่ได้ตรวจ: สำรองทันทีเมื่อสลับแอป, เลิกเชื่อมในแอป, เครื่องยี่ห้ออื่น

### release 0.9.1897 (30 ธ.ค. 69) — แทน 0.9.1847 และ 0.9.1896 (อย่าแจกสองรุ่นนั้น)
- นัดเวลากลับเตือนในเครื่อง · `app/dist/FireMapDPKY-0.9.1897.apk` 204.8 MB จาก commit 673359f0 · ใบรับรองตรง `cc000516…`
- ตรวจใน emulator (`-read-only`, โหมดเครื่องบิน): 0.9.1896 ติดตั้งทับ 0.9.1391 ได้ · 0.9.1897 ติดตั้งใหม่แล้วเปิดได้ไม่ล้ม · รุ่น debug โค้ดชุดเดียวกัน: ฆ่าโปรเซสแล้วเตือนล่วงหน้า 15 นาทีขึ้น · มีสิทธิ์แล้วถึงเวลาช้า 1 วินาที · ไม่มีสิทธิ์ = window 10 นาที + 1 ชม. ตั้งคู่กัน · ลิงก์ `?qc=back1` จากแอปที่ปิดอยู่เลื่อนเวลาและเข้าคิวได้ · ปุ่มเปิดสิทธิ์พาไปหน้าตั้งค่า
- **ยังไม่ได้ตรวจ:** โทรศัพท์จริง · แตะปุ่มบนแจ้งเตือนด้วยนิ้ว (ลองด้วย intent เดียวกัน) · หลับลึก (Doze) และโหมดประหยัดแบตของแต่ละยี่ห้อ · เตือนหลังเปิดเครื่องใหม่จริง

### release 0.9.1847 (29 ธ.ค. 69)
- เงาภูเขาชุดละเอียด (dem14 1,590 แผ่น) + เงาเหนือ L7018 + ธรรมชาติ/โทนมืดแบบเดียวกัน · `app/dist/FireMapDPKY-0.9.1847.apk` **202.3 MB** (เดิม 143.5) · build 13 นาที 50 วิ จาก commit cc02c615 · ใบรับรองตรง `cc000516…`
- ตรวจใน emulator (`-read-only`): ติดตั้งทับ 1391 → 1663 → 1847 ได้ ไม่มี FATAL/ANR · โหมดเครื่องบิน + เปิดแอปใหม่ = ฐาน "ในเครื่อง" มีเงาชุดละเอียดเมื่อค้นพิกัดแล้วซูมเข้า · **ยังไม่ได้ตรวจ:** โทรศัพท์จริง, L7018 ใต้เงาในแอป (emulator ไม่มีชุด L7018 เก็บไว้ — ลำดับชั้นตรวจใน Chrome แล้ว)
- กลับไปเปิด emulator จาก snapshot แล้วแอปที่ค้างอยู่พื้นแดงไม่มีแผนที่ (น่าจะ WebGL หายตอนปลุก) → `am force-stop` แล้วเปิดใหม่ก่อนตรวจ

### release 0.9.1663 (25 ธ.ค. 69)
- แจ้งเตือนแชท (PU) · `app/dist/FireMapDPKY-0.9.1663.apk` 143.5 MB · build 6 นาที 37 วิ · ใบรับรองตรง `cc000516…`
- ตรวจใน emulator: ติดตั้งทับ 0.9.1391 ได้ เปิดแล้วไม่ล้ม · แจ้งเตือนแชทตรวจกับ APK debug จากโค้ดชุดเดียวกัน (ต่างแค่ `qcBye` ที่แก้ทีหลัง มีเทสต์) · **ยังไม่ได้ตรวจ:** ข้อมูลเดิมในเครื่องอยู่ครบหลังติดตั้งทับ

### release 0.9.1391 (20 ธ.ค. 69)

- เงาภูเขาบนฐาน 'off' + ไทล์ ext ซูม 6–10 (`build_dem15.js --ext`) · `app/dist/FireMapDPKY-0.9.1391.apk` **137.9 MB** · v2 CN=FireMap DPKY SHA-256 `cc0005…5004`
- ตรวจใน emulator: ติดตั้งทับ 0.9.1338 ได้ · โหมดเครื่องบิน + เปิดแอปใหม่ = ฐานในเครื่องมีเงาทั้งในและนอกแนวเขต · **ยังไม่ได้ตรวจ:** โทรศัพท์จริง

## เตรียมขึ้น Google Play (19 ธ.ค. 69)

- ผู้ใช้สั่งเริ่มเตรียม → ขั้นตอน ข้อความหน้าร้าน ร่างแบบฟอร์ม อยู่ที่ [../play-store.md](../play-store.md) · ภาพ `app/store/` (`scripts/store_assets.js`, ภาพหน้าจอ `scripts/store_shots.json`)
- นโยบาย + ลบบัญชี: docs/layers-backend.md หัวข้อ DA · ต้องเลือกใช้กุญแจเดิมใน Play App Signing (คนที่ลง APK ตรงอัปเดตทับได้)
- **.aab แรก (19 ธ.ค. 69):** `app_apk.js --www --aab` ~5 นาที → `app/dist/FireMapDPKY-0.9.1339.aab` 135.4 MB · ใบรับรอง SHA-256 `cc0005…5004` ตรงกุญแจจริง · มี `privacy/` และ `ulDel` · ยังไม่ได้อัปโหลด Play Console · ตรวจใน emulator ด้วย APK 0.9.1338 (ก่อนเพิ่มลิงก์กลับในหน้านโยบาย): ติดตั้งทับรุ่นเดิมข้อมูลอยู่ครบ เมนูบัญชี/นโยบาย/ปุ่ม Back ใช้ได้ · ยังไม่ได้ตรวจ: โทรศัพท์จริง, ลบบัญชีกับ Worker จริง, ติดตั้งจาก .aab

## เฟสถัดไป

เฟส 6 ที่เหลือ: ลอง app/dist/FireMapDPKY-*.apk บนโทรศัพท์จริง + ติดตั้งทับรุ่นถัดไป (เช็กลิสต์ข้อ 8 ของแผน) · ช่องทางแจก (ส่งตรง/GitHub Releases/Play Store) รอผู้ใช้ตัดสิน · เฟส 7 Push: รอผู้ดูแลตั้ง Firebase (ขั้นตอนในหัวข้อเฟส 7) แล้วลองบนโทรศัพท์จริง
