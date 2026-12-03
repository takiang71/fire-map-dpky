# แผนทำแอป Android จากแผนที่สถานการณ์ไฟป่า

> ร่างแรก 15 พ.ย. 2569 · **ปรับใหม่ทั้งฉบับ 3 ธ.ค. 2569** ตามโค้ดปัจจุบัน (PWA, `_site` แยกข้อมูลฝัง, `fetchT`, โหมดภาคสนาม, DEM 15 ม.)
> เอกสารนี้เขียนให้ **ใช้สั่งงาน AI โมเดลอื่นต่อได้ทันที** — แต่ละเฟสมีเป้าหมาย ไฟล์ที่ต้องแตะ คำสั่ง และเกณฑ์ "เสร็จ"
> โจทย์จากผู้ใช้: ทำเว็บนี้เป็นแอป Android โดย**ข้อมูลหลักอยู่ในแอปให้มากที่สุด** และ**ใช้ออนไลน์เฉพาะส่วนที่สำคัญ**
> สถานะ: **เฟส 0, 1, 2, 3, 4, 4b เสร็จ 3 ธ.ค. 69** (APK debug เปิดได้ใน emulator Android 17 ทั้งมีเน็ตและโหมดเครื่องบิน) (รายละเอียดที่ทำจริง: [arch/android-app.md](arch/android-app.md)) · **แก้เว็บต่อไปพร้อมกันได้** เพราะแอปสร้างจากผลของ `build_site.js` ทุกครั้ง (ดูข้อ 4 "การพัฒนาเว็บคู่ขนาน")

---

## 0. ข้อสรุปและแนวทางที่แนะนำ

**แนะนำ: Capacitor (WebView) ห่อ `_site/` ทั้งก้อนไว้ใน APK + แผนที่ฐานออฟไลน์ PMTiles + ดึงข้อมูลสดจาก GitHub Pages ผ่าน `fetchT` + OTA วันละครั้ง**

| ทางเลือก | ข้อมูลอยู่ในแอป | ออฟไลน์ | แรงงาน | สถานะ |
|---|---|---|---|---|
| B. PWA (ติดตั้งจากเบราว์เซอร์) | ❌ ได้มาเมื่อเคยเปิดออนไลน์ (แคช sw.js) | บางส่วน | — | **มีแล้ว** (D1, 16 พ.ย. 69) ใช้ได้ทันที |
| **A. Capacitor (แนะนำ)** | ✅ ทั้ง `_site/` | ✅ เปิดครั้งแรกไม่มีเน็ตก็ได้ | ปานกลาง | ยังไม่เริ่ม |
| C. เขียนใหม่ Kotlin | ✅ | ✅ | มากมาก (~9,000+ บรรทัด) | ไม่คุ้ม |

**ทำไมยังควรทำแอป ทั้งที่มี PWA แล้ว** (สิ่งที่ PWA ทำไม่ได้ และเป็นงานภาคสนามจริง):
1. ข้อมูลทั้งหมดอยู่ในเครื่องตั้งแต่ติดตั้ง ไม่ต้องเคยเปิดออนไลน์ก่อน และ Android ไม่ล้างแคชทิ้งเอง
2. **บันทึกเส้นทาง (`TK`) ต่อได้ขณะจอดับ/สลับแอป** ด้วย background location — เว็บทำไม่ได้ (คู่มือ `#track-screen` เขียนข้อจำกัดไว้)
3. แผนที่ฐานออฟไลน์ทั้งกลุ่มป่า (PMTiles ของเราเอง) แทนเพดาน 300 แผ่นของ OpenFreeMap
4. ความสูง/ความลาดชัน (DEM 15 ม. `data/dem15` 39 MB) และความสูงเรือนยอด (`data/chm15` 12 MB) ใช้ออฟไลน์ได้ — เว็บตอนนี้บอกว่าความสูงใช้ออฟไลน์ไม่ได้
5. แจ้งเตือน push ของแอปเอง (ทางเลือก เฟส 7)

---

## 1. ผลสำรวจโค้ดปัจจุบัน (ตรวจ 3 ธ.ค. 69)

### 1.1 โครงสร้างที่มีอยู่แล้วและแอปใช้ได้เลย

| สิ่งที่มี | ที่อยู่ | ผลต่อแอป |
|---|---|---|
| `_site/index.html` เบา (1.6 MB) + ข้อมูลฝังแยกเป็น `data/emb/<id>.<sha8>.json` โหลดด้วย `embGet` | `scripts/build_site.js` บรรทัด ~234–318 | ใช้ `_site/` เป็น `www/` ได้ตรงๆ |
| โค้ดโหลดเมื่อใช้ `js/<n>.<sha8>.js` (10 ไฟล์: adm fd fz hx mt pm sk ul vf wk) ผ่าน `lzJs` | build_site บรรทัด ~275 | อยู่ใน www อยู่แล้ว |
| **ทุกคำขอเครือข่ายผ่าน `fetchT(url,opt,FTO.*)`** (65 จุด, `fetch(` ตรงเหลือ 1 จุดคือในตัว `fetchT` เอง บรรทัด ~1127) | `index.html` + กติกา 4a | **จุดเกาะเดียว** สำหรับ "ออนไลน์ก่อน ถอยมาใช้สำเนา" ไม่ต้องครอบ `window.fetch` |
| path relative เมื่อ `location.protocol` เป็น http(s): `BN_BASE` (บรรทัด ~2575) และค่าที่ต่อจากมัน, `OB_URL` (~7026), `LIVE_FILE` | index.html | Capacitor เสิร์ฟที่ `https://localhost` → ใช้ไฟล์ในแอปอัตโนมัติ |
| `EMB_SITE='https://takiang71.github.io/fire-map-dpky/'` (~1132) | index.html | ฐาน URL ออนไลน์ที่ใช้ซ้ำได้ |
| ฟอนต์ Noto Sans Thai เก็บในเครื่องแล้ว (`fonts/` 6 ไฟล์ woff2) + ไอคอน `img/icon-*.png` + `manifest.webmanifest` | ราก repo | ใช้ทำไอคอนแอปได้เลย |
| PWA: `sw.js` + โมดูล `pwa*` (แถบออฟไลน์ `pwaBar`, `liveFile.old`, `getHotspots.at`) | ui-modules.md "PWA / ออฟไลน์" | ตรรกะแสดง "ข้อมูลเมื่อ…" ใช้ต่อได้ · **sw.js ต้องปิดในแอป** |
| คิวออฟไลน์ของรายงานผลตรวจ (VF / FD `fdFlush`) | ui-modules.md | ใช้ได้ใน WebView ตามเดิม |
| `DEM 15 ม.` โปรโตคอล `dem15://` + `index.json` ถอยไป AWS เมื่อไม่มีแผ่น | data-sources.md | ฝังใน APK = ความสูงออฟไลน์ทันที |

### 1.2 ยังพึ่ง CDN (ต้องเก็บไว้ในแอป — เฟส 1)

ค้นด้วยข้อความ URL ไม่ใช่เลขบรรทัด (เลขบรรทัดเปลี่ยนตลอด):

- `https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.min.css` และ `.min.js`
- `https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js`
- `https://cdnjs.cloudflare.com/ajax/libs/proj4js/2.11.0/proj4.js`
- ฟอนต์: ย้ายมาเก็บในเครื่องแล้ว ✅

### 1.3 ขนาดข้อมูล (`_site/` ที่ build ในเครื่อง 2 ธ.ค. 69 = **105 MB**)

| ส่วน | MB | ใส่ใน APK? |
|---|---|---|
| `data/dem15` | 39 | ✅ (ความสูงออฟไลน์ — ประโยชน์หลักของแอป) |
| `data/fwi` (ส่วนใหญ่ `g/` 99 ไฟล์ .gz 21 MB) | 24 | ⚠️ ใส่เฉพาะ `index.json` + ชุดล่าสุด · ที่เหลือดึงออนไลน์เมื่อต้องการ |
| `data/chm15` | 12 | ✅ |
| `manual/` | 12 | ✅ (หรือย่อภาพ) |
| `data/burn` `fuel` `tour` `ftype` `admin.json` ฯลฯ | ~12 | ✅ |
| `open/` (CSV ข้อมูลเปิด) `reports/` `present/` | ~5 | ✅ |
| `index.html` + `data/emb` + `js/` + fonts + img | ~4 | ✅ |
| แผนที่ฐาน PMTiles (ยังไม่มี) | 20–60 | ✅ |

เป้าหมาย APK **< 150 MB** (Play Store รับ AAB ≤ 200 MB) · ถ้าเกิน ลด PMTiles maxzoom หรือย้าย fwi/manual ภาพออก

### 1.4 ข้อมูล 3 ชั้น

**ชั้นที่ 1 — ฝังในแอป:** ทุกอย่างในตาราง 1.3

**ชั้นที่ 2 — ออนไลน์ก่อน แล้วเก็บสำเนาไว้ใช้ออฟไลน์** (ทั้งหมดอยู่บน Pages ที่ `EMB_SITE`):
`live.json` (ทุก 5 นาที — สำคัญสุด) · `watch.json` · `summary.json` · `air4thai.json` · `wxsrc.json` · `wx_today.json` · `risk.json` · `burn_summary.json` · `flags.json` · `sysinfo.json` · `reports.json` · `dnpform.json` · `data/fwi/*` (FDRS กรมอุทยานฯ) · `data/gfs_vr.json` · `data/cams_grid.json` · `data/tle.json` · `data/burn/index.json` · `reports/index.json`
→ ใช้รายการเดียวกับ `DATA_RE` ใน `sw.js` (`^(live|summary|watch|air4thai|wxsrc|burn_summary|risk)\.json$|^data\/.+\.json$`) แล้วเพิ่มไฟล์รากที่เหลือ

**ชั้นที่ 3 — ออนไลน์อย่างเดียว:** แผนที่ฐาน Esri/Google/OpenFreeMap/GIBS/EOX (ห้ามแคช Esri/Google) · ThaiREN API (fallback เมื่อ live.json เก่ากว่า 40 นาที) · Open-Meteo · RainViewer · Himawari · กรมอุตุฯ · Windy iframe · Worker `fire-layers` (หลังบ้าน, ส่งรายงานผลตรวจ `/reports`) · ลิงก์ Google Maps/LINE/Telegram/Facebook

### 1.5 Web API ที่ต้องตรวจ/แปลงใน WebView (จำนวนบรรทัดที่พบ 3 ธ.ค. 69)

| API | บรรทัด | ใน Android WebView | ทางแก้ในแอป |
|---|---|---|---|
| ดาวน์โหลด `download=` (CSV/GeoJSON/KML/GPX/PNG/PDF) | 10 | ❌ ไม่ดาวน์โหลด blob | ดักคลิก → `@capacitor/filesystem` + `@capacitor/share` |
| `window.print()` | 6 | ❌ | ปลั๊กอิน Kotlin `Print` (PrintManager) |
| `navigator.geolocation` (ตำแหน่ง, TK, เข็มทิศ WK, FZ) | 11 | ⚠️ ได้ แต่หยุดเมื่อจอดับ | `@capacitor/geolocation` + **background location** สำหรับ TK (เฟส 4b) |
| `navigator.share` (มีไฟล์ภาพของ FZ) | 8 | ⚠️ ไม่แน่นอน | `@capacitor/share` |
| `navigator.clipboard` | 9 | ⚠️ ต้องทดสอบ | `@capacitor/clipboard` ถ้าล้ม |
| `wakeLock` (กันจอดับ) | 7 | ⚠️ ต้องทดสอบ | `@capacitor-community/keep-awake` |
| `deviceorientation` (เข็มทิศ WK) | 8 | ✅ ส่วนใหญ่ได้ | ทดสอบบนเครื่องจริง |
| `navigator.vibrate` | 6 | ✅ | — |
| `<input type=file accept=image/* capture=environment>` (ภาพ FZ/VF) | 2–4 | ⚠️ ต้องมี file chooser | Capacitor รองรับ file chooser อยู่แล้ว — ทดสอบกล้อง |
| `target="_blank"` | 33 | ⚠️ | ดักคลิก → `@capacitor/browser` / ให้ระบบเลือกแอป |
| Web Worker inline (`WJ`, Blob URL) | 19 | ✅ | ทดสอบภายใต้ origin `https://localhost` |
| `localStorage` / `indexedDB` | 32 / 2 | ✅ คงอยู่ | — |
| `navigator.serviceWorker` (โมดูล pwa) | 8 | ⚠️ ไม่ต้องการ | **ไม่ลงทะเบียนในแอป** + ซ่อนกล่อง `#pwa-box` ปุ่มเก็บไทล์ |
| CSP Report-Only (ส่งผ่าน sw.js) | — | ไม่มีผล (ไม่มี sw) | ไม่ต้องทำ |

### 1.6 prefix ที่ใช้ได้

`AP` ยังว่าง (โมดูลแอป) · `pwa` เป็นของ PWA · ห้ามชน `FT` `fetchT` `FTO` `dbg` และรายการในกติกาข้อ 6 ของ CLAUDE.md · กรอบกลุ่มป่าจาก `data/geo.json`: **W 101.127 · S 13.649 · E 103.227 · N 14.612**

---

## 2. สถาปัตยกรรม

```
APK (app/android)
└─ assets/public = app/www  ← scripts/build_app.js สร้างจาก _site/
   ├─ index.html              + <script> โมดูล AP (แทรกก่อน </body> ตัวสุดท้าย)
   ├─ vendor/                 maplibre-gl, xlsx, proj4, pmtiles (แทน cdnjs)
   ├─ basemap/                dpky.pmtiles + style.json + glyphs ไทย
   └─ (ทุกอย่างใน _site/ ยกเว้น sw.js)
ปลั๊กอิน: filesystem share geolocation app network browser status-bar splash-screen clipboard keep-awake
          + background geolocation (TK) + updater (OTA) + Print (Kotlin เขียนเอง)

เปิดแอป → www ในเครื่อง (ใช้ได้ทันทีไม่มีเน็ต)
fetchT(url) → AP.wrap: ถ้าเป็นไฟล์ชั้นที่ 2 → ลอง EMB_SITE+path (timeout ตาม FTO) → สำเร็จ: เก็บสำเนา Directory.Data
                                         → ล้ม: สำเนาใน Data → ไม่มี: ไฟล์ใน www
            ถ้าเป็นอย่างอื่น → fetchT เดิม
OTA: Wi-Fi + ห่าง ≥24 ชม. → _site/app/bundle.json → bundle.zip → ใช้รอบเปิดถัดไป
```

---

## 3. ขั้นตอน (ทำทีละเฟส ทดสอบก่อนไปเฟสถัดไป)

**กติการวมทุกเฟส** (จาก CLAUDE.md): `git pull` ก่อนแก้ · แก้ index.html ด้วย Node `split().join()` · แทรกก่อน `</body>` ใช้ `lastIndexOf` · เครือข่ายใช้ `fetchT` + `dbg` · ห้าม `//` ท้ายบรรทัดที่มีโค้ด · prefix `AP` · ห้ามแตะบล็อกข้อมูล · `node --test test/` ทุกครั้ง และ `node scripts/check_site.js` เมื่อแตะ index.html · ข้อความไทย
**หลักสำคัญ:** โค้ดของแอปอยู่ใน `app/src/ap.js` และถูกแทรกโดย `build_app.js` ลง `app/www/` เท่านั้น · ทำงานเฉพาะเมื่อ `window.Capacitor?.isNativePlatform?.()` เป็นจริง · `index.html` ที่รากแก้ได้เฉพาะ "จุดเกาะ" เล็กๆ ที่ไม่มีผลกับเว็บ (ดูเฟส 1 ข้อ 3)

### เฟส 0 — เตรียมเครื่อง (ครั้งเดียว)
1. ติดตั้ง Android Studio (SDK, Platform-Tools, emulator) + **JDK 21** (หรือรุ่นที่ Capacitor รุ่นที่ใช้ระบุ) — เครื่องผู้ใช้ยังไม่มี Java (ตรวจ 15 พ.ย. 69)
2. ตั้ง `JAVA_HOME`, `ANDROID_HOME` (`%LOCALAPPDATA%\Android\Sdk`), เพิ่ม platform-tools ใน PATH · ตรวจ `java -version`, `adb version`
3. โทรศัพท์ทดสอบ: เปิด USB debugging · อัปเดต Android System WebView
4. เสร็จเมื่อ: `adb devices` เห็นเครื่อง

### เฟส 1 — `scripts/build_app.js` + จุดเกาะใน index.html
1. `.gitignore`: `app/www/`, `app/node_modules/`, `app/android/app/build/`, `app/android/.gradle/`, `app/android/key.properties`, `*.jks`
2. เก็บไลบรารีใน `app/vendor/` (ดาวน์โหลดครั้งเดียวแล้ว commit): maplibre-gl 4.7.1 (js+css), xlsx 0.18.5, proj4 2.11.0, qrcode-generator 1.4.4 (หน้า present/) — ตรง SRI ทุกไฟล์ · pmtiles เพิ่มในเฟส 2
3. **จุดเกาะใน `index.html` ที่ราก** (เพิ่มครั้งเดียว ไม่เปลี่ยนพฤติกรรมเว็บ):
   - ใน `fetchT`: ถ้ามี `window.APF` (ฟังก์ชันที่แอปตั้ง) ให้ `return APF(u,o,ms)` ก่อน · เว็บไม่มี `APF` → เหมือนเดิม 100%
   - ใน `pwaReg`: ไม่ลงทะเบียนเมื่อ `window.Capacitor` มีอยู่ และซ่อน `#pwa-box` ส่วนเก็บไทล์
   - เพิ่มเทสต์ใน `test/` ว่า fetchT เรียก APF เมื่อมี และไม่เรียกเมื่อไม่มี
4. `build_app.js` (Node ไม่มี dependency):
   - รัน/เรียก `build_site.js` → คัดลอก `_site/` → `app/www/` **ยกเว้น** `sw.js`, `.nojekyll`, `health.json`, `notify.json`, `tg_notify.json`, `numcheck.json` และ `data/fwi/g/` เก่ากว่า N วัน
   - คัดลอก `app/vendor/*` → `app/www/vendor/` แล้วแทน URL cdnjs 4 ตัวด้วย `vendor/...` (`split().join()` + นับให้ครบ ไม่ครบ = throw)
   - ลบ `<link rel="manifest">` ใน www (ไม่ต้องใช้ในแอป)
   - แทรก `<script>` จาก `app/src/ap.js` ก่อน `</body>` ตัวสุดท้าย
   - พิมพ์สรุปขนาด www รายโฟลเดอร์
5. ทดสอบ: `node scripts/serve.js 8003 app/www` + Chrome DevTools offline → หน้าแรก การ์ด สถิติ เล่นย้อน ความสูง (dem15) ใช้ได้ · Console ไม่มี error นอกจากไทล์แผนที่ฐาน · check_site ผ่าน (เว็บเดิมไม่เปลี่ยน)
6. เสร็จเมื่อ: ข้อ 5 ผ่าน

### เฟส 2 — แผนที่ฐานออฟไลน์ (PMTiles)
1. `pmtiles extract https://build.protomaps.com/<วันที่>.pmtiles app/basemap/dpky.pmtiles --bbox=100.9,13.45,103.45,14.85 --maxzoom=14` · เกิน ~60 MB → `--maxzoom=13`
2. style จาก `@protomaps/basemaps` (flavor light, `lang:"th"`) → `app/www/basemap/style.json` ชี้ `pmtiles://basemap/dpky.pmtiles` · glyphs ไทย (ช่วง U+0E00–0E7F) → `basemap/fonts/`
3. ใน `ap.js`: `maplibregl.addProtocol('pmtiles', ...)` · เพิ่มตัวเลือกแผนที่ฐาน "ออฟไลน์ (ในเครื่อง)" ในตัวสลับเดิม (คง `setStyle(...,{diff:false})` กติกาข้อ 7) · ออฟไลน์หรือ style ออนไลน์ล้ม → สลับมาชุดนี้เอง · ปุ่ม "ใช้แผนที่ที่เก็บไว้" ของ `pwaBar` ชี้มาชุดนี้แทน
4. **ต้องทดสอบก่อน**: local server ของ Capacitor ตอบ HTTP Range สำหรับไฟล์ใน assets หรือไม่ · ไม่ได้ → (ก) คัดลอกไป `Directory.Data` แล้วอ่านช่วงผ่านปลั๊กอิน (ข) ปลั๊กอิน Kotlin ตอบ `tile(z,x,y)` (ค) แตกเป็น `z/x/y.pbf`
5. เครดิต: © OpenStreetMap contributors, © Protomaps
6. เสร็จเมื่อ: ไม่มีเน็ตก็เห็นแผนที่ฐานพร้อมชื่อไทย z 7–14 ทั่วกลุ่มป่า · มีเน็ตสลับกลับ Esri/OpenFreeMap ได้

### เฟส 3 — โปรเจกต์ Capacitor
1. ใน `app/`: `npm init -y` · `npm i @capacitor/core @capacitor/android` · `npm i -D @capacitor/cli` · `npx cap init "FireMapDPKY" <applicationId> --web-dir www` — **applicationId ตั้งครั้งเดียวห้ามเปลี่ยน** (ให้ผู้ใช้เลือก เช่น `io.github.takiang71.firemap`)
2. `capacitor.config.ts`: `server.androidScheme:'https'`, `android.allowMixedContent:false`, `CapacitorHttp.enabled:false` (เปิดถ้าพบ CORS ติด)
3. ปลั๊กอิน: `@capacitor/filesystem share geolocation app network browser status-bar splash-screen clipboard` + `@capacitor-community/keep-awake`
4. `npx cap add android` · Manifest: INTERNET, ACCESS_COARSE/FINE_LOCATION, CAMERA (ถ้า file chooser ต้องใช้), `usesCleartextTraffic=false`
5. ไอคอน/สแปลชจาก `img/icon-512.png`, `img/icon-maskable-512.png` (`npx @capacitor/assets generate --android`) · ชื่อแอปใช้ `short_name` ของ manifest
6. ทดสอบ `npx cap run android` + `chrome://inspect`
7. เสร็จเมื่อ: แอปเปิดบนเครื่องจริง ไม่มีเน็ตก็ใช้ได้ (เฟส 1–2)

### เฟส 4 — `ap.js` ส่วนแปลง Web API (ตาราง 1.5)
1. ดาวน์โหลด: ดักคลิก `a[download]` (capture phase) → blob/data → base64 → `Filesystem.writeFile(Cache)` → `Share.share({files})` · คงชื่อไฟล์ไทย
2. พิมพ์: ปลั๊กอิน Kotlin `Print` → shim `window.print` · ตรวจโมดูลพิมพ์แผนที่ (`PP`) และรายงาน
3. ตำแหน่ง: shim `navigator.geolocation` → `@capacitor/geolocation` (คืนรูป `GeolocationPosition` เดิม)
4. แชร์/คลิปบอร์ด/กันจอดับ: shim เมื่อ API เว็บล้มเท่านั้น
5. ลิงก์ภายนอก: `target=_blank` และโดเมนนอก `localhost` → `Browser.open` หรือ intent ของระบบ
6. ปุ่ม Back: ปิดแผง/ป๊อปอัป/โหมดภาคสนามก่อน → กด 2 ครั้งใน 2 วิ ออก
7. safe area / status bar สี `#c0392b`
8. เสร็จเมื่อ: ไล่ขั้น `DESK`/`MOB` ของ check_site บนเครื่องจริงครบ + เช็กลิสต์ข้อ 6

### เฟส 4b — บันทึกเส้นทางขณะจอดับ (ประโยชน์หลักของแอป)
1. ปลั๊กอิน background geolocation (เช่น `@capacitor-community/background-geolocation`) + foreground service notification "กำลังบันทึกเส้นทาง"
2. เมื่อ `TK.on` ในแอป: ป้อนจุดจากปลั๊กอินเข้าเส้นทางเดิมของ `TK` (ไม่เขียนตรรกะเส้นทางใหม่) · หยุดเมื่อ TK หยุด
3. แก้ข้อความ `tkHelp` และคู่มือ `#track-screen`: ในแอปบันทึกต่อได้ขณะจอดับ
4. เสร็จเมื่อ: เดินจริง 15 นาทีโดยปิดจอ เส้นทางครบ

### เฟส 5 — ข้อมูลออนไลน์ (ชั้นที่ 2) + OTA
1. `window.APF(u,o,ms)` ใน `ap.js`: แปลง URL เป็น path สัมพัทธ์ (ตัด `EMB_SITE` และ query `?t= ?h= ?v= ?r=`) → ถ้าอยู่ในรายการชั้นที่ 2 → ลอง `EMB_SITE+path` (+query เดิม) → สำเร็จ: เก็บสำเนา + เวลา → ล้ม: สำเนา → ไม่มี: ไฟล์ใน www · อื่นๆ → fetch ปกติ (ตรรกะ timeout เดิมของ fetchT)
   · ส่ง `Response` กลับรูปเดียวกับ fetch (โค้ดเดิมเรียก `.json()`/`.text()`/`.ok`) · ตรวจกับ `liveFile`/`liveFile.old`/`pwaBar` ให้ป้าย "ข้อมูลเมื่อ…" ยังถูก
2. OTA (`@capgo/capacitor-updater` self-hosted, `autoUpdate:false`):
   - `build_site.js` สร้าง `_site/app/bundle.zip` + `bundle.json` {version, sha256, size} **วันละครั้ง** (มีของวันนี้แล้ว = ข้าม) ไม่รวม `basemap/` `vendor/` `data/dem15` `data/chm15` (ไม่เปลี่ยน) — ต้องทดสอบว่าบันเดิลใหม่ยังหาไฟล์เหล่านี้เจอ ถ้าไม่เจอให้ย้ายไป `Directory.Data` ตอนเปิดครั้งแรก
   - แอป: Wi-Fi + ≥24 ชม. → ตรวจ version → download → ตรวจ sha256 → `set()` → `notifyAppReady()` (ไม่เรียก = rollback) · ปุ่ม "ตรวจอัปเดตข้อมูล" + "ฐานข้อมูล ณ …" (แทนบรรทัด `#pwa-ver` ในแอป)
   - **ห้ามแตะ input `by` ของ site.yml** (กติกาข้อ 12) · ระวังเวลา workflow site (~35–45 วิ/รอบ) อย่าให้ zip ทำให้ช้าทุกรอบ
3. เสร็จเมื่อ: มีเน็ต = จุดสดตรงเว็บ · ปิดเน็ตเปิดแอปใหม่ = จุดชุดล่าสุด + ป้ายเวลา · ปล่อย bundle ใหม่ = สถิติเปลี่ยนหลังเปิดใหม่ · bundle เสีย = rollback

### เฟส 6 — APK/AAB
1. keystore ครั้งเดียว (`keytool -genkeypair ... -validity 10000`) **ผู้ใช้เก็บไฟล์และรหัสเอง ห้าม commit** · `key.properties` ignore ไว้
2. `./gradlew assembleRelease` → แจกผ่าน GitHub Releases + ลิงก์/QR ในคู่มือ · Play Store ใช้ `bundleRelease` + Internal testing
3. (ทางเลือก) `.github/workflows/app.yml` เมื่อ push tag `app-v*` → build + เซ็นด้วย secret → แนบ Release
4. เสร็จเมื่อ: ติดตั้งบน Android 8–10 และ 13+ ได้ · อัปเดตทับแล้ว localStorage/คิวรายงานไม่หาย

### เฟส 7 — Push (ทางเลือก)
FCM topic + ให้ `telegram_notify.js`/`line_notify.js` ส่งเพิ่มอีกช่องทาง · กดแล้วเปิดลิงก์ตรง `?hs=`/`?pts=` (notify.md)

### เฟส 8 — เอกสาร
`docs/arch/android-app.md` (โครงสร้างจริง) · บรรทัดชี้ใน CLAUDE.md · `AP` `APF` ใน gotchas.md · คู่มือ `manual/index.html` หัวข้อติดตั้งแอป + ความต่างจาก PWA (กติกาข้อ 9) · เทสต์ `test/app.test.js` (เลือกแหล่งของ APF, ตัด query, เทียบ version)

---

## 4. การพัฒนาเว็บคู่ขนาน (ตอบคำถามผู้ใช้ 3 ธ.ค. 69)

ไม่ต้องรอเว็บเสร็จ · แอปสร้างจาก `_site/` ทุกครั้ง ฟีเจอร์/ข้อมูลใหม่ตามเข้าแอปเอง · สิ่งที่ต้องระวังเมื่อแก้เว็บ:
- เรียกเครือข่ายผ่าน `fetchT` เสมอ (กติกา 4a) — ถ้าหลุดไปใช้ `fetch` ตรง แอปจะไม่ได้สำเนาออฟไลน์
- ไฟล์ JSON ใหม่บน Pages ที่ควรใช้ออฟไลน์ → เพิ่มในรายการชั้นที่ 2 ของ `ap.js` (และ `DATA_RE` ของ sw.js)
- ย้าย/เปลี่ยนชื่อโฟลเดอร์ใน `_site/` หรือเปลี่ยน URL cdnjs → แก้ `build_app.js` (สคริปต์ต้อง throw เมื่อหาไม่เจอ)
- ฟีเจอร์ใหม่ที่ดาวน์โหลด/พิมพ์/ขอตำแหน่ง/แชร์/กล้อง → ใช้รูปแบบเดิม (`a[download]`, `window.print`, `navigator.geolocation`) เพื่อให้ shim ของแอปครอบได้
- ออก APK เมื่อเว็บนิ่งและ check_site ผ่าน

---

## 5. ความเสี่ยง/สิ่งที่ยังไม่ได้ทดสอบ

- Range request ของ PMTiles ใน Capacitor (เฟส 2 ข้อ 4)
- OTA กับไฟล์ที่ไม่อยู่ใน zip (เฟส 5 ข้อ 2)
- CORS ของ ThaiREN/Open-Meteo/TMD จาก origin `https://localhost` (ถ้าติด เปิด `CapacitorHttp`)
- `wakeLock` `clipboard` กล้อง `deviceorientation` ใน WebView บนเครื่องจริง
- background location: นโยบาย Play Store สำหรับสิทธิ์ตำแหน่งเบื้องหลังเข้มงวด (ต้องอธิบายเหตุผลการใช้) — ถ้าแจกผ่าน APK ตรงไม่มีปัญหานี้
- ขนาด APK จริงหลังใส่ PMTiles
- เงื่อนไข Esri/Google ห้ามแคช · OpenFreeMap ไม่ใช้ในแอปตอนออฟไลน์ (ใช้ PMTiles แทน)
- รุ่นของเครื่องมือในแผนมาจากความรู้ทั่วไปกลางปี 2569 → ยึดเอกสารทางการของรุ่นที่ติดตั้งจริง

---

## 6. Prompt ต้นแบบสำหรับสั่ง AI โมเดลอื่น

```
คุณทำงานใน repo https://github.com/takiang71/fire-map-dpky (main) เว็บแอปแผนที่ไฟป่าภาษาไทย (MapLibre GL JS 4.7.1)
อ่านก่อนเริ่ม: CLAUDE.md (กติกาทุกข้อ: git pull ก่อนแก้, แก้ index.html ด้วย Node split/join, แทรกก่อน </body> ใช้ lastIndexOf,
เครือข่ายใช้ fetchT, ห้าม // ท้ายบรรทัดที่มีโค้ด, prefix AP, ห้ามแก้บล็อกข้อมูล hdata/adata/wdata/wadata/fxdata,
รัน node --test test/ และ node scripts/check_site.js ก่อน commit, ข้อความบนหน้าจอและคำตอบเป็นภาษาไทย)
แผน: docs/android-app-plan.md — ทำ "เฟส <N>" ตามขั้นตอนทีละข้อ
ข้อกำหนด:
1. เว็บเดิม (index.html ที่ราก, Pages, workflows, LINE/Telegram) ต้องทำงานเหมือนเดิม — โค้ดแอปอยู่ใน app/src/ap.js แทรกผ่าน scripts/build_app.js
   ทำงานเฉพาะเมื่อ window.Capacitor?.isNativePlatform?.() เป็นจริง · index.html ที่รากแก้ได้เฉพาะจุดเกาะในเฟส 1 ข้อ 3
2. ขั้นที่ "ต้องทดสอบ" ให้ทดสอบจริงและรายงานตรงๆ พร้อมหลักฐาน ห้ามสรุปว่าผ่านโดยไม่ได้ทดสอบ
3. จบเฟส: อัปเดตตารางสถานะในแผน + docs/arch/android-app.md แล้ว commit + push (identity takiang71) ข้อความภาษาไทย
4. ถ้าแผนขัดกับโค้ดจริงหรือเอกสารทางการของเครื่องมือ ให้ยึดของจริงและบันทึกความต่างในแผน
```

---

## 7. สถานะ

| เฟส | สถานะ | วันที่ | หมายเหตุ |
|---|---|---|---|
| 0 เตรียมเครื่อง | ✅ เสร็จ | 3 ธ.ค. 69 | JDK 21 (winget Microsoft.OpenJDK.21) + cmdline-tools 24 + platform 37.0 + build-tools 37.0.0 + emulator + AVD firemap37 (ไม่ได้ติดตั้ง Android Studio) |
| 1 build_app + จุดเกาะ | ✅ เสร็จ | 3 ธ.ค. 69 | www 102 MB · เพิ่ม qrcode (present/) ใน vendor · pmtiles js เลื่อนไปเฟส 2 · ยังไม่ตัด fwi/g เก่า · ทดสอบในเบราว์เซอร์แล้ว ยังไม่ได้ทดสอบแบบไม่มีเน็ตจริง |
| 2 แผนที่ฐานออฟไลน์ | ✅ เสร็จ (emulator) | 3 ธ.ค. 69 | Range ของ Capacitor ใช้ไม่ได้ → แตกเป็น z/x/y.pbf (ทางเลือก ค) 10,564 แผ่น 28.8 MB ไม่อยู่ใน git (`scripts/app_basemap.js`) · ปุ่ม "ในเครื่อง" + สลับเองเมื่อเน็ตหาย (`@capacitor/network` เพราะ navigator.onLine ของ WebView ผิด) · APK 118.8 MB |
| 3 โปรเจกต์ Capacitor | ✅ เสร็จ | 3 ธ.ค. 69 | Capacitor 9.0 · appId io.github.takiang71.firemap · minSdk 26 · APK debug 92 MB · ยังไม่ได้ติดตั้งปลั๊กอินเสริม (ย้ายไปเฟส 4 ตามที่ใช้จริง) · ยังไม่ได้ลองบนโทรศัพท์จริง |
| 4 แปลง Web API | ✅ เสร็จ | 3 ธ.ค. 69 | ครอบดาวน์โหลด/แชร์/พิมพ์ (ปลั๊กอิน Java Print, A4)/ปุ่ม Back · ตำแหน่ง/wakeLock/clipboard/ลิงก์ภายนอก/แถบสถานะใช้ได้เองใน WebView 145 ไม่ต้องครอบ · ตรวจใน emulator ด้วย `scripts/app_cdp.js` · ยังไม่ได้ไล่ DESK/MOB บนเครื่องจริง (ข้อ 8) |
| 4b เส้นทางขณะจอดับ | ✅ เสร็จ (emulator) | 3 ธ.ค. 69 | `@capacitor-community/background-geolocation` 1.3.2 + `useLegacyBridge` · ป้อน `locFix` เดิม · จอดับ 7 นาที (GPS จำลอง) ได้ 40/40 จุดไม่ขาดช่วง · **ยังไม่ได้เดินจริง 15 นาทีบนโทรศัพท์** (ข้อ 4) |
| 5 ข้อมูลออนไลน์ + OTA | ✅ เสร็จ (emulator) | 3 ธ.ค. 69 | APF ชั้นที่ 2 = Cache API (ไม่ใช้ Filesystem) · **OTA ไม่ใช้ capgo** (peer Capacitor 8) → Java `Ota` RouteProcessor + `OtaPlugin` · บันเดิลเฉพาะ index/js/emb 0.84 MB สร้างทุกรอบ build_site (รุ่นคงที่ถ้าเนื้อหาเดิม) ไฟล์อื่นอ่านจาก APK · ย้อนกลับเมื่อไม่ ready ตรวจแล้ว |
| 6 APK/AAB | ✅ (รอลองเครื่องจริง) | 3 ธ.ค. 69 | signingConfig จาก key.properties/env AP_KS_* · versionCode = จำนวน commit · `app_apk.js --release|--aab` → app/dist · ทดสอบด้วยกุญแจชั่วคราว: เซ็น v2 ผ่าน เปิดใน emulator ได้ 112.5 MB · กุญแจจริง (3 ธ.ค.): 0.9.824 เซ็น v2 ผ่าน เปิดใน emulator ได้ · ยังไม่ได้: ติดตั้งทับ, Android 8–10/เครื่องจริง, workflow app.yml |
| 7 Push (ทางเลือก) | ✅ ส่งจริงผ่าน (emulator) | 3 ธ.ค. 69 | topic hs/burn · `fcm_notify.js` + `lib/fcm.js` (JWT เอง, HTTP v1) ใน site.yml · Java FcmPlugin/FcmService · สวิตช์ในแผงชั้นข้อมูล · ปุ่ม Actions fcm-test · Firebase firemap-dpky: fcm-test → แจ้งเตือนขึ้นใน emulator แตะเปิดแอปได้ · ยังไม่ได้: โทรศัพท์จริง/Doze |
| 8 เอกสาร | ✅ เสร็จ | 3 ธ.ค. 69 | คู่มือ #m-inst-apk (ติดตั้ง APK + เทียบกับ PWA + รุ่นใหม่/แพ็กเกจขัดแย้ง + ลายนิ้วมือ) + FAQ · android-app.md เฟส 8 + ขั้นปล่อยรุ่นใหม่ · ยังไม่มีลิงก์/QR ดาวน์โหลด (รอเลือกช่องทางแจก) |

## 8. เช็กลิสต์ทดสอบบนเครื่องจริง

- [ ] ติดตั้งแล้วเปิดครั้งแรกแบบไม่มีเน็ต: หน้าแรก การ์ด สถิติ เล่นย้อน กองจุด ดับไฟ ไฟป่าที่ตรวจพบ แผนที่ฐานออฟไลน์ ชื่อไทย ความสูง/ภาคตัด (dem15)
- [ ] มีเน็ต: จุดสดตรงเว็บ FDRS VR PM2.5 เรดาร์ Himawari Windy สลับแผนที่ฐานได้
- [ ] ปิดเน็ตอีกครั้ง: จุดชุดล่าสุด + แถบ "📴 ออฟไลน์ · จุดความร้อนเมื่อ …"
- [ ] ส่งออก CSV/GeoJSON/KML/GPX/PNG → แผ่นแชร์ ชื่อไฟล์ไทยถูก
- [ ] พิมพ์แผนที่/รายงาน → Print/PDF ของ Android
- [ ] ตำแหน่ง เข็มทิศ (WK) โหมดภาคสนาม `?field` กันจอดับ
- [ ] บันทึกเส้นทางขณะจอดับ 15 นาที
- [ ] ถ่ายภาพจากกล้อง (FZ/VF) → แชร์เข้า LINE
- [ ] รายงานผลตรวจขณะออฟไลน์ → เข้าคิว → มีเน็ตแล้วส่ง
- [ ] ลิงก์ Google Maps / LINE / Telegram / Facebook เปิดแอปภายนอก
- [ ] ปุ่ม Back ปิดแผงก่อน กด 2 ครั้งออก · หมุนจอ · gesture bar ไม่บังแผงล่าง
- [ ] OTA: bundle ใหม่ → Wi-Fi → เปิดใหม่ → ข้อมูลเปลี่ยน · bundle เสีย → rollback
- [ ] อัปเดต APK ทับ: ค่าตั้ง/คิว/เส้นทางที่บันทึกไม่หาย
- [ ] Android 8–10 หนึ่งเครื่อง และ 13+ หนึ่งเครื่อง
