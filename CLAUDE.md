# แผนที่สถานการณ์ไฟป่า กลุ่มป่าดงพญาเย็น-เขาใหญ่ (Dong Phayayen–Khao Yai Forest Complex)

เว็บแอปไฟล์เดียว (`index.html` ~3.5 MB รวมข้อมูลฝัง · `_site/index.html` ~0.38 MB: build_site แยกข้อมูลฝัง → `data/emb/`, โค้ด → `js/` และตัดหมายเหตุ) ภาษาไทย MapLibre GL JS 4.7.1 (cdnjs)
เปิดด้วยดับเบิลคลิก หรือ `node scripts/serve.js` แล้วเข้า http://localhost:8000 (ไม่มี Python · สคริปต์ใหม่ใช้ Node 24)
สเปกตั้งต้นอยู่ที่ `docs/spec-v3.md` (เฟส 1–4)
โฮสต์: https://takiang71.github.io/fire-map-dpky/ · repo สาธารณะ https://github.com/takiang71/fire-map-dpky (main, LF) · GitHub Pages + Actions · ผู้ใช้ยืนยันว่าเปิดเผยข้อมูลทั้งหมดเป็นสาธารณะได้
แจ้งเตือน: LINE OA "Hotspots สบอ.1" (กลุ่ม**ทดสอบ**, โควตาฟรี 300/เดือน) + Telegram @Hotspot_dnp1_bot (กลุ่ม 13 คน) · Worker Cloudflare 3 ตัว: fire-line, fire-watchdog, fire-layers
ข้อมูลหลัก: จุดความร้อนสด (API ThaiREN 48 ชม.) · ย้อนหลังกรมอุทยานฯ Excel (SNPP ปีงบ 2561–2569) · API ไทย + NASA FIRMS ทุกดาวเทียมถึงปีงบ 2561 · การดับไฟ อส. 2564–2569 · พื้นที่เผาไหม้ GISTDA/HII · ระดับอันตรายไฟป่า FDRS กรมอุทยานฯ · VR GFS · PM2.5 CAMS · อ่างเก็บน้ำ กรมชลฯ · ระดับน้ำในแม่น้ำ ThaiWater ฯลฯ
ตัวชี้วัดกรมอุทยานฯ: Suomi NPP → **NOAA-20 ตั้งแต่ 2 พ.ย. 2569** (`IND_SW`) · แผนที่แสดงทุกดวง · ค่าเริ่มต้น **ไม่รวม ขสป.ดงใหญ่ (สบอ.7)**

**รายละเอียดทั้งหมดอยู่ใน `docs/arch/`** — อ่านเฉพาะไฟล์ที่เกี่ยวกับงาน (3 ไฟล์ใหญ่เป็นสารบัญ → `ui/` `src/` `wx/`) แล้วค้นชื่อฟังก์ชันใน `index.html` ด้วย grep

## กติกาที่ต้องทำตามทุกครั้ง

1. **`git pull` ก่อนแก้ทุกครั้ง** (GitHub Actions commit เข้า main วันละหลายครั้ง) · เสร็จแล้ว commit + push (identity takiang71)
2. **รัน `node --test test/` เมื่อแก้ `scripts/`/`index.html` · ก่อน commit ที่แก้ `index.html` ต้องได้ `✅ ผ่าน`:** แก้เล็ก (ข้อความ/ค่าคงที่/CSS) `node scripts/check_site.js --quick` (~1 วิ) · แก้ฟังก์ชัน/ปุ่ม/แผง รันเต็ม ~3 นาที ครั้งเดียวตอนท้าย (ไม่แน่ใจ=เต็ม) · เพิ่มปุ่ม/แผงใหม่ ต้องเพิ่มขั้นใน `DESK`/`MOB` ของสคริปต์ → [testing.md](docs/arch/testing.md)
3. **ห้ามแก้บล็อกข้อมูลด้วยมือ**: `hdata` (Excel กรมอุทยานฯ — **ห้ามแก้ก่อนผู้ใช้อนุญาต**), `adata`, `wdata`, `wadata`, `fxdata` สร้างจากสคริปต์เท่านั้น (`excel_to_hdata.js`, `sync_hotspots.js`, `import_watch.js`, `import_fx.js`) · อ่านบล็อกด้วย `getElementById(id).textContent` ได้ตามเดิม (ใน `_site` ตัวโหลด `embGet` สร้างบล็อกให้ก่อนรันสคริปต์แอป) — สคริปต์ใหม่ต้องเป็น `<script>` ไม่มี attribute (ยกเว้น `text/x-lazy`) → [data-blocks.md](docs/arch/data-blocks.md)
4. แก้ `index.html` ด้วย Node ใช้ `split(a).join(b)` **ห้ามใช้ `String.replace`** (`$$`/`$&` เพี้ยน) · แทรกก่อน `</body>` ต้องใช้ `lastIndexOf` (มี `</body>` ในสตริงของโมดูลพิมพ์แผนที่)
4a. เรียกเครือข่ายใน index.html ใช้ `fetchT(url,opt,FTO.main|tile|big|aux)` ห้าม `fetch(` ตรง · catch ในเส้นทางโหลดข้อมูลใช้ `dbg('ชื่อ',e)` ไม่ปล่อยว่าง · สคริปต์แรกใน `<head>` (ตรวจเบราว์เซอร์เก่า) ต้อง ES5 → [gotchas.md](docs/arch/gotchas.md)
5. **ห้ามใส่หมายเหตุ `//` ท้ายบรรทัดที่มีโค้ดต่อ** (เคยกลืนโค้ดจนปุ่มเสีย; `node --check` ไม่จับ) ใช้ `/* */`
6. ชื่อที่**ชนกันแล้วห้ามใช้ซ้ำ**: `FT` (ชนิดป่า), `fetchT`/`FTO`/`dbg`, `PM`/`PMD`/`PMQ`, `HM`, `WG`, `WLT`, `STM`, คลาส `mb`, id `pm-*`, ชั้น `fx`, `fw-c/fw-d/fw-t`, id `w-src`, `data-k` ใน `#hcard` · โมดูลใหม่ตั้ง prefix เฉพาะ 2–3 ตัวอักษร → [gotchas.md](docs/arch/gotchas.md)
7. `apply()`/`setup()` ถูกเรียกก่อนสไตล์โหลด: ห่อ `try`, ห้ามใช้ `isStyleLoaded()` ตัดสิน ใช้ `map.getSource('dem')` · สลับแผนที่ฐานต้องคง `setStyle(...,{diff:false})`
8. แก้ `scripts/lib/orbit.js` แล้วต้องรัน `node scripts/embed_orbit.js` (สำเนาฝังใน index.html)
9. **แก้ฟีเจอร์แล้วต้องแก้คู่มือ `manual/index.html` ตาม** (ไอคอน = SVG จริงจากแอป, ภาพ `manual/img/*.jpg` ถ่ายด้วย `manual_shots.mjs`) · แหล่งข้อมูลของเมนูเปลี่ยน → แก้ `srcUpd()` + ตาราง `#src-menu` ในคู่มือ
10. ห้ามปลอม User-Agent เพื่อเลี่ยงการกันบอตของต้นทาง (TFDRS) · GitHub API ไม่ล็อกอินจำกัด 60 ครั้ง/ชม. อย่าวนถาม
11. ข้อความบนเว็บเป็นภาษาไทย · ตอบผู้ใช้เป็นภาษาไทย · **บอกตรงๆ ว่าอะไรตรวจแล้ว อะไรยังไม่ได้ตรวจ**
12. workflow: ลบ input `by` ออกจาก site.yml/sync.yml ไม่ได้ (watchdog dispatch จะได้ 422) · **อย่าติดตั้ง Task Scheduler ของ sync กลับ** (ชนกับ Actions; งาน "fire-map FWI" เป็นคนละงาน ใช้ได้)
13. ทดสอบในเครื่องเหมือนโฮสต์: `node scripts/build_site.js` แล้ว `node scripts/serve.js 8002 _site` (launch config `site-test`)
14. การตัดสินใจของผู้ใช้ที่บันทึกไว้แล้ว อย่ารื้อโดยไม่ถาม → [decisions.md](docs/arch/decisions.md) · เพิ่มฟีเจอร์ใหม่ให้บันทึกรายละเอียดลง `docs/arch/` ไฟล์ที่ตรงหมวด (ไม่ใช่ใน CLAUDE.md) และเก็บ CLAUDE.md ให้สั้นกว่า 16 KB

## แผนที่เอกสาร (อ่านเฉพาะที่เกี่ยว)

| ไฟล์ | เนื้อหา | คำค้นตัวอย่าง |
|---|---|---|
| [data-blocks.md](docs/arch/data-blocks.md) | บล็อก `geo` `hdata` `adata` `fxdata` `wdata` `wadata`, ไฟล์ต้นฉบับ, สคริปต์นำเข้า, กติกา HD/AD/ตัวชี้วัด/ปุ่มดาวเทียม/ดงใหญ่ | `IND_SW` `fyNow` `xHD` `satFy` `dyAS` `import_fx` `lzJs` |
| [pipelines.md](docs/arch/pipelines.md) | site.yml / sync.yml / wx.yml, watchdog, branch `state`, live.json + FIRMS สำรอง, ลดภาระ API, `pass_wait`, `sync_hotspots`, ตัดจุดซ้ำ, fwi_local, API ต้นทาง | `apiLive` `dedup.js` `near.js` `wx_check` `SNPP_END` `opendata` |
| [notify.md](docs/arch/notify.md) | LINE (carousel, Worker, โควตา, สรุปประจำวัน, การ์ดเผาไหม้), Telegram, `health.js`, ลิงก์ตรง `?hs` `?pts` `?burn` | `carousel` `burnCard` `hsLink` `LINE_MAX_DAY` `loadState` |
| [ui-modules.md](docs/arch/ui-modules.md) | การ์ดหลัก, ตาราง/CSV/รายงาน, สถิติย้อนหลัง + เล่นย้อน, กองจุด, ดับไฟ, จปร., วัด, วาด/Layer Manager/หลังบ้าน, ภูมิประเทศ, ความสูง, พิมพ์แผนที่, ภาพดาวเทียม, โมเดลไฟ, คู่มือ | `renderCard` `hRender` `pbStart` `hcCalc` `wFocus` `msSet` `GIO` `PP` `dsKpi` `syDash` |
| [data-sources.md](docs/arch/data-sources.md) | พื้นที่เผาไหม้/เผาซ้ำซาก/SAVI, แนวเขตปกครอง, ชนิดป่า, ความลาดชัน, ความสูง GEM-15, ท่องเที่ยว/Power BI, หน่วยพิทักษ์, หน้าข้อมูลพื้นฐาน, อ่างเก็บน้ำ | `sync_burn` `bnData` `ftAt` `slopeAt` `demURL` `sync_tourism` `KBP` `sync_rsv` `sync_rvr` `build_wpond` `build_streams` `build_twriv` `sync_ndmi` `lsmr` |
| [layers-weather.md](docs/arch/layers-weather.md) | Windy, อากาศรายชั่วโมง/ลม, เรดาร์, Himawari, สถานีกรมอุตุฯ, VR (GFS), FWI (FDRS), PM2.5 CAMS/Air4Thai, วันแล้งต่อเนื่อง CDD, ดาวเทียมรอบถัดไป | `S.vr` `gvMaxFn` `fwNow` `cmLoad` `tmLoad` `kdLoad` `sync_cdd` `sync_radar` `ORB` |
| [decisions.md](docs/arch/decisions.md) | ความชอบ/การตัดสินใจของผู้ใช้ (เลย์เอาต์แผง, ค่าเริ่มต้นชั้นข้อมูล, เครดิต) | `homePad` `panFit` `sheetFit` `ctlFit` |
| [gotchas.md](docs/arch/gotchas.md) | ชื่อชนกัน + บั๊กที่เคยเจอ | |
| [data-update.md](docs/arch/data-update.md) | ตารางชุดข้อมูลนำเข้ามือ · Excel กรมอุทยานฯ ปีงบใหม่ / ดับไฟ | `import_all` `excel_to_hdata` `hdFill` `chkXlsx` |
| [risk.md](docs/arch/risk.md) | F2 ดัชนีเสี่ยง (ไม่ใช่ค่าทางการ) ตรวจย้อนหลัง | `RISK` `fwiDay` |
| [perf.md](docs/arch/perf.md) | ความเร็ว: ลำดับโหลดหน้าแรก ภาพชั้นข้อมูล วิธีวัด | `cvU` `cvBm` `LVE` `respFill` |
| [testing.md](docs/arch/testing.md) | ชุดทดสอบหน่วย `test/` (วิธีเพิ่มเทสต์), check_site (ในเครื่อง/CI), ตัวตรวจ XSS/CSP/ตัวเลข | `node --test` `check_site` `--ci` `UNIT` `lint_html` `verify_numbers` |

เอกสารอื่น: `docs/api.md` (ข้อมูลเปิด) · `docs/line-bot.md` (ติดตั้ง LINE/cron-job.org/watchdog/health) · `docs/telegram-bot.md` · `docs/layers-backend.md` · `manual/index.html` (คู่มือผู้ใช้) · `docs/review-2569-11-15.md` (รายงานตรวจและงานค้าง)

## โครงสร้างไฟล์ (ย่อ)

- `index.html` ทั้งแอป + บล็อกข้อมูล `<script type="application/json">` · `scripts/` `sync_*.js` (Actions), `build_site.js` (→ `_site/`), `*_notify.js` `health.js` `check_site.js`, `import_*.js` `build_*.js` (รันมือ), `serve.js`, `lib/`
- `worker/` (`line-webhook.mjs` ผู้ใช้วางใน dashboard เอง, `watchdog.mjs`, `layers.mjs`) · `data/` ข้อมูล sync/สร้าง (`data/kmz/` แนวเขตจริงจากผู้ใช้) · `reports/` รายงานประจำเดือน + รายงานพิเศษ (ขึ้นเว็บ)
- `sw.js` `manifest.webmanifest` PWA (build_site ใส่รุ่น) · `img/` `fonts/` · `manual/` คู่มือ · `app/` แอป Android (Capacitor) · `.github/workflows/` site, sync, wx, ndmi, ba, line/tg/fcm-test

## สถานะระบบ

- Actions: site (cron-job.org 5 นาที + watchdog · ข้อมูลเดิม = ข้าม deploy: `deploy_gate`), sync 4 รอบ/วัน, wx ตามต้นทาง · FWI = FDRS กรมอุทยานฯ (แทน TFDRS) + `fwi_local.js` บนเครื่องผู้ใช้ → layers-weather.md
- ฟีเจอร์ (รายละเอียดในไฟล์ที่ชี้): F1 `VF` · F7 `TK` · WK · FZ `?field` · FD → ui-modules.md · DF → dnp-form.md · F2 `rk-*`  → risk.md · F3 `monthly_report.js` → pipelines.md · F6 `/ตาม` getUpdates **ห้ามตั้ง webhook** → notify.md · B2 Worker `WJ`/`wjLib` ห้ามแตะ DOM → gotchas.md · LG ฟังก์ชันสมาชิก `lgOk` (ไม่กัน MTT/ควัน) · SG คำขอบัญชี `/signup` → layers-backend.md · AK ตาราง Attribute ของชั้น `akOpen` (lz-ul) → ui-modules.md · ND ความแห้งของพืช NDMI (`sync_ndmi`/`build_ndmi_base`, workflow ndmi, lz-nd) · AX เวลาเข้าถึงจากหน่วย (`build_access` รันมือ) · LM LST/ความชื้นดิน GIBS + SWI → data-sources.md · SQD ติดตามทีม → ui/41-sqd.md · QC แชทศูนย์ + QJ ภารกิจ (`lz-qj`) → ui/42-qch.md · NP คาดจากสถิติ → ui/44-np.md · TP แผนที่ภูมิประเทศ L7018 (D1 `fire-topo` หลัง Worker, เฉพาะสมาชิก, lz-tp — **ห้าม commit ไทล์**) → data-sources.md
- LINE ยังเป็นกลุ่มทดสอบ → `docs/line-rollout.md` · E3 → layers-backend.md · Push แอป Android (FCM) + health `fcm` → notify.md
- **ปีงบ 2571 (1 ต.ค. 70):** ยังไม่นำเข้า Excel ปีงบ 2570 = เว็บเติมจาก API (`hdFill` + ป้าย ⚠) และ health `xlsx` เตือนตั้งแต่ 1 ธ.ค. → นำเข้าตาม data-update.md

## งานค้าง

ดู **`docs/review-2569-11-15.md`** (ประเด็น A–E + ฟังก์ชันใหม่ F + roadmap) · ประวัติ/ของเลิกใช้ → [archive.md](docs/arch/archive.md) · **แอป Android** (เฟส 0–8 แล้ว): `docs/arch/android-app.md`
ยังเปิดอยู่: จุดกรมอุทยานฯ ที่ยังไม่มีคู่ในคลังหลังเติม FIRMS (28 ธ.ค. 69): ปีงบ 2568 1 จุด, 2569 1 จุด · หลายฟีเจอร์ยังไม่ได้ลองบนอุปกรณ์/โปรแกรมจริง — ดู D7 ของรายงาน
