# การตรวจงาน

> ย้ายมาจาก CLAUDE.md เดิม (15 พ.ย. 69) โดยไม่ตัดข้อเท็จจริง — ดัชนีอยู่ที่ [CLAUDE.md](../../CLAUDE.md)

## การตรวจงาน

- **`node scripts/check_site.js [โฟลเดอร์]`** (ผู้ใช้ขอ 11 พ.ย. 69, ~80 วิ): syntax ทุก `<script>` (vm.Script บอกบรรทัดจริงใน index.html, JSON.parse บล็อกข้อมูล, + manual/index.html) แล้วเปิดใน Chrome headless 1440 + 390 กดปุ่มหลัก (`DESK`/`MOB`: สถิติ+แท็บดับไฟ+ตาราง, จปร., เล่นย้อน, ตารางจุด, แผงชั้นข้อมูล, ข้อมูลพื้นฐาน, วัด, ชั้นของฉัน, ภูมิประเทศ, พิมพ์แผนที่, ปุ่มเครื่องมือมือถือ) นับ Runtime.exceptionThrown — error เครือข่าย/โดเมนภายนอก (`NET`) ไม่นับ
  · ไม่พบปุ่ม/แผนที่โหลดไม่เสร็จ = คำเตือน
  · exit 0/1/2 (2 = เปิด Chrome ไม่ได้)
  · **รันก่อน commit ทุกครั้งที่แก้ index.html** — **`--quick` (13 ธ.ค. 69 ผู้ใช้ขอ เพราะรันเต็มนานเกินกับงานแก้เล็ก)**: ทำเฉพาะ syntax ทุกบล็อก + JSON + สำเนา orbit/risk + workflow + lint_html (~1 วิ) ไม่เปิด Chrome · ใช้เมื่อแก้ข้อความ ค่าคงที่ CSS · แก้ฟังก์ชัน/ปุ่ม/แผง/การโหลดข้อมูล ต้องรันเต็ม (`--quick` จับ `let` ซ้ำข้ามบล็อก หรือ `//` กลืนโค้ดที่ยังเป็น syntax ถูกต้อง **ไม่ได้** — ต้องรันจริงในเบราว์เซอร์) · งานหลายจุดรันเต็มครั้งเดียวตอนท้าย · `--quick` ใช้คู่กับ `--ci` ไม่ได้ (CI ตรวจเต็มเสมอ)
  · **แบ่งรันพร้อมกัน (18 ธ.ค. 69)**: `CK_PART=desk` / `mob` / `rest` + `CK_TIME=1` — 3 หน้าต่าง ต้อง `✅ ผ่าน` ครบทั้ง 3 = รันเต็ม (CI ไม่ใช้ตัวแปรนี้) · เครื่องกำลังถูกใช้งาน/มีงานวัดอื่น = รันทีละ ≤2 ส่วน (25 ธ.ค. 69: CPU 93% → ขั้นบัญชี `AC`/ภาคสนาม `FZ` ล้มปลอมเพราะเกินเวลารอ และส่วน rest เปิดหน้าไม่ได้ · รันซ้ำตอนว่างผ่านครบ)
  · ทดสอบแล้วจับได้: syntax ผิด, `//` กลืนโค้ดแล้วตัวแปรหาย (error ตอนกดปุ่ม), `let` ชื่อซ้ำข้ามบล็อก
  · ถ้าเพิ่มปุ่ม/แผงใหม่ ให้เพิ่มขั้นใน DESK/MOB
  · **ขั้นท้าย (15 พ.ย. 69, A2/A3/D8)**: เปิด `?debug=1` (1440) → มี `__LOG`/`dbg`/`fetchT` + ปุ่ม `#attr #dg-cp` · `fetchT('__hang',{},800)` (เซิร์ฟเวอร์ในสคริปต์ไม่ตอบ 5 วิ) ต้องได้ TimeoutError <4 วิ และลง __LOG · `Network.emulateNetworkConditions` ออฟไลน์แล้วกด ↻ ต้องมี toast "ดึงข้อมูล…/ต้นทาง…" ภายใน 22 วิ (ไม่ใช่ "ดึงข้อมูลใหม่แล้ว") และ __LOG เพิ่ม · กดปุ่มคัดลอกได้ JSON (ua/ver/log) → `info.debug` ใน check.json · แล้ว `Page.addScriptToEvaluateOnNewDocument('delete window.DecompressionStream')` โหลดใหม่ → ต้องขึ้น `#oldb` เต็มจอ (error ของแอปในขั้นนี้ย้ายไปคำเตือน เพราะเบราว์เซอร์จริงไม่เก่า)
  - **แยกตรวจเต็มออกจากรอบข้อมูล (16 ธ.ค. 69)**: ตรวจเต็มโตเกิน 9 นาที → หมดเวลาทุกรอบ ไม่มี check.json ตรวจใหม่ทุกรอบ (ข้อมูลไฟช้า 10–19 นาที + โค้ดขึ้นโดยไม่ผ่านการตรวจ) · ตอนนี้
    · `site.yml` = `--ci` ด่านอย่างเดียว (syntax + ถามผล ไม่เปิด Chrome) · ยังไม่มีผลของ sha = สั่ง `check.yml` แล้วขึ้น**หน้าเว็บฉบับเดิม** (index.html + sw.js จากเว็บ) พร้อมข้อมูลใหม่ → push แก้หน้าเว็บจะเห็นบนเว็บหลัง ~15–20 นาที
    · `check.yml` = `--full` ตรวจเต็ม (ล้ม = ลองใหม่ 1 รอบ, CK_TIME เปิดไว้) → branch `check` → สั่ง site · ล้มเพราะเน็ต: กด Run workflow ซ้ำ ผลใหม่กว่าชนะ
    · logic `scripts/lib/ckgate.js` (`pick`/`decide`/`dispatch`, test/ckgate.test.js) · sha เดียวสั่งไม่เกิน 4 รอบ · health `cip` เมื่อรอเกิน 2 ชม.
    · sw.js ต้องถอยคู่กับ index.html เสมอ (ไม่งั้นผู้ใช้ precache หน้าเดิมในชื่อรุ่นใหม่แล้วค้าง)
  - (เดิมก่อน 16 ธ.ค. 69) ใน `site.yml` ขั้น `check site` (continue-on-error, **9 นาที** — 19 พ.ย. 69 เดิม 6 นาทีหมดเวลาติดกันหลายรอบ: ไม่มี check.json → ทุกรอบตรวจใหม่ ~6 นาทีชนรอบ cron 5 นาที · `CK_TIME=1` พิมพ์เวลาต่อขั้น DESK/MOB — ขั้นที่ช้าสุดคือไทล์เผาซ้ำซาก ~18 วิ, รวมขั้นทั้งหมด ~1.5 นาที ที่เหลือคือโหลดหน้า/F7/debug/PWA) ต่อจาก build: `--ci` เขียน `_site/check.json` {sha, ok, errs, warn, fallback}
  - **โปรไฟล์ Chrome ชั่วคราว (19 พ.ย. 69)**: เดิม check_site/manual_shots/make_og ลบ `--user-data-dir` ด้วย setTimeout หลัง `ch.kill()` — โปรแกรมจบก่อนถึงเวลาลบ และบน Windows `kill()` ปิดแค่โปรเซสหลัก → ค้างใน %TEMP% 219 โฟลเดอร์ (`ck-*` 161 = 15.9 GB, `chp-*` 58 = 2.2 GB) จน C: เหลือ 4.8 GB (ผู้ใช้สั่งลบแล้ว) · ตอนนี้ใช้ `scripts/lib/chprof.js`: `close(ch, prof)` taskkill ทั้งต้นไม้ รอ exit ≤8 วิ แล้ว rmSync ลองซ้ำ 10 ครั้ง (check_site `done` เป็น async + `finally { await done() }`) · `sweep(prefix)` ตอนเริ่มรอบ ลบของรอบก่อนที่ไม่แก้ไขเกิน 1 ชม. · monthly_report ลบก่อน resolve
    · **ไม่ผ่าน = แทน _site/index.html ด้วยฉบับบนเว็บ** (ข้อมูลอื่นขึ้นปกติ) + `::error` + health.js เช็ก `ci` แจ้งผู้ดูแล
    · sha (= index.html + โค้ด check_site.js ตั้งแต่ 1 ธ.ค. 69) ตรงกับ check.json บนเว็บ = ใช้ผลเดิม ไม่เปิด Chrome (รอบ cron ส่วนใหญ่) · เดิม sha เฉพาะ index.html → แก้แค่ตัวตรวจแล้วยังใช้ผล "ไม่ผ่าน" เก่าซ้ำ
    · `CHECK_FORCE=1` ตรวจใหม่
    · Linux ใส่ --no-sandbox
- ก่อนส่งทุกครั้ง: แยก inline script แล้ว `node --check`; ทดสอบฟังก์ชันด้วย harness Node (ดึงโค้ดจาก index.html ด้วย regex แล้ว eval)
- ถ้ามีอินเทอร์เน็ต ให้เปิดด้วย Playwright/เบราว์เซอร์จริงเพื่อตรวจหน้าจอ (ในเซสชันเดิมทำไม่ได้ จึงยังไม่เคยตรวจภาพจริง)
- บอกผู้ใช้ตรงๆ เสมอว่าอะไรตรวจแล้ว อะไรยังไม่ได้ตรวจ


## ชุดทดสอบหน่วย `test/` (เพิ่ม 15 พ.ย. 69 ตามข้อ B4 ของ docs/review-2569-11-15.md)

- **รัน: `node --test test/`** (ไม่ต้องติดตั้งแพ็กเกจ — `node:test` + `node:assert`, ~0.5 วิ) · รันก่อน commit ทุกครั้งที่แก้ `scripts/lib/*` หรือฟังก์ชันในหน้าเว็บที่มีเทสต์
  · Node 22 ขึ้นไปถือ `test/` เป็นชื่อไฟล์ (ไม่ไล่หาไฟล์ในโฟลเดอร์แบบ Node 20) → Node แปลงเป็น **`test/index.js`** ซึ่งโหลด `test/*.test.js` ทุกไฟล์ให้รันในรอบเดียว
  · รันไฟล์เดียว: `node --test test/dedup.test.js` · อย่ารัน `node --test` เปล่าๆ (จะรันซ้ำสองรอบ เพราะ index.js ถูกนับเป็นไฟล์เทสต์ด้วย)
- **ใน Actions**
  · รันผ่าน `node scripts/unit_ci.js` (= `node --test --test-reporter=spec test/` + เทสต์ที่ล้มพิมพ์เป็น `::error title=ชุดทดสอบหน่วยไม่ผ่าน::ชื่อ — ข้อความ` → ดูได้ใน annotations ของรอบผ่าน API สาธารณะ `/check-runs/{job}/annotations` โดยไม่ต้องล็อกอิน) · ใช้ในเครื่องแทน node --test ได้
  · **`--cache <ไฟล์>` (site.yml ใช้ `.state/unit.json` ใน branch state, 21 ธ.ค. 69)**: คีย์ = `git rev-parse HEAD^{tree}` + รุ่น Node · คีย์เดิม + รอบก่อนผ่าน + ไม่เกิน 6 ชม. = ข้าม (exit 0) · มีไฟล์ tracked ที่แก้ค้าง/ล้มรอบก่อน/เกิน 6 ชม. = รันเต็ม · เดิมรันทุกรอบ 5 นาที ~28 วิ ก่อนขั้นสร้างเว็บและแจ้งเตือน · sync.yml ไม่ใช้ --cache (รันเต็มทุกรอบ) · เทสต์ `unit_ci.test.js`
  · **กับดัก Node**: timer ของ `AbortSignal.timeout` เป็นแบบ unref — เทสต์ที่รอแต่ timer นี้ต้องมี timer ปกติค้ำ event loop (`alive()` ใน net.test.js) ไม่งั้น Node 22 บน Actions ล้ม ทั้งที่ Node 24 บน Windows ผ่าน (15 พ.ย. 69) · **30 ธ.ค. 69 ทุก workflow ใช้ Node 24** (รุ่นเดียวกับในเครื่อง · Node 22 หมดอายุ เม.ย. 2570)
  · `site.yml` ขั้น `unit tests` ก่อน build (continue-on-error) → ไม่ผ่าน = ส่ง `UNIT=failure` ให้ `check_site.js --ci` ซึ่งถือว่าไม่ผ่าน: ใช้ index.html ฉบับบนเว็บ, `check.json` มี `unit:false` + errs "ชุดทดสอบหน่วยไม่ผ่าน", health.js แจ้งผู้ดูแล (ปัญหา `ci`) — live.json/การแจ้งเตือนยังทำงาน · รอบที่ `unit:false` จะไม่ถูกใช้ผลเดิมตาม sha (แก้แค่ scripts/ แล้วตรวจใหม่ได้)
  · `sync.yml` ขั้นแรก (ไม่มี continue-on-error) → ไม่ผ่าน = หยุดรอบนั้น ไม่ commit ข้อมูล (รอบถัดไปดึงวันที่ขาด + 7 วันล่าสุดซ้ำอยู่แล้ว) · ขั้น `check site` (health --site) ยังรันเพราะ `if: always()`
- **ไฟล์เทสต์** (แต่ละไฟล์มีหมายเหตุหัวไฟล์ว่าทดสอบอะไร)
  | ไฟล์ | ทดสอบ |
  |---|---|
  | `dedup.test.js` | `apiDups`/`featDups`: รอบซ้ำ (แฝดเหลื่อมคงที่ ช้ากว่า 0–2 นาที) ทิ้งระเบียนเร็วกว่า, รอบปกติไม่ทิ้ง, รอบเล็ก/ทั้งชุด, แยกดวง/รอบ, จับคู่ 1:1, ค่าเกณฑ์ `O`, **สำเนา apiDups ใน index.html ให้ผลเท่ากัน** |
  | `orbit.test.js` | SGP4 เทียบชุด Vallado 00005 (13 เวลา) + 28057 (25 เวลา) คลาด <0.5 มม. (`fixtures/vallado.json`), สำเนา ORB-LIB ใน index.html ตรงไฟล์, `next()` 24 ชม. จาก `fixtures/tle.json`, scanAng/scanKm/dest/bearing · `passes()` ก้าว 2 นาทีเจอครบทุกรอบเทียบการไล่ทุก 20 วินาที (คลาด ≤1 วิ) |
  | `pix.test.js` | ความเร็ว (24 ธ.ค. 69): ตัววาดภาพชั้นข้อมูลแบบเร็วได้พิกเซลเท่าสูตรต่อจุดทุกค่า (`wxPix`=`wxAt`+`wxCol`, `surfPix`=`bil`+`ramp`, `cmPix`=`cmAt`, `kdPix`, `ftLine`=`ftUTM`), `inFeat` มีกรอบ=ไม่มี, ห้าม `toDataURL` ในชั้นข้อมูล, `nf` = `toLocaleString`, `respFill` ครั้งเดียวต่อ source → [perf.md](perf.md) |
  | `area.test.js` | `where()` จุดในทุกพื้นที่ (รวมเขาฉกรรจ์/โคกสูง/ดงใหญ่ สบอ.7), นอกแนวเขต, `SBP`, `watchAt` จปร., **`geoAt` ในหน้าเว็บให้พื้นที่/สถานีฯ เดียวกับ where() ทุก 0.05°** |
  | `near.test.js` | กันแจ้งซ้ำ: FIRMS→API รหัสใหม่, จุดข้างเคียง 1 พิกเซล, คนละดวง, >10 นาที, ชื่อดาวเทียมหลายแบบ, `prune` |
  | `state.test.js` | `loadState`: เลือกชุด updated ใหม่สุด, ไฟล์เสีย, เว็บล่ม (fetch จำลอง ไม่ต่อเน็ต — `STATE_DIR` ชั่วคราว, `STATE_RAW` ว่าง) |
  | `summary.test.js` | `fwiSummary` (+ ทางสำรอง LFA `fixtures/fwi_lfa.json`, `fwi_lfa` stale/summarize)/`vrSummary`/`camsSummary` กับ `fixtures/{fwi,gfs_vr,cams_grid}.json` (สังเคราะห์ ค่าเท่ากันทั้งพื้นที่ — ค่าที่ถูกคิดด้วยมือในหมายเหตุ) + เกณฑ์ระดับ VR/PM2.5 |
  | `xlsx.test.js` | `unzip`/`readXlsx` กับ xlsx ที่สร้างในเทสต์ (เก็บตรง+บีบอัด, shared/inline string, ตัวเลข/วันที่/ตรรกะ/สูตร/error, คอลัมน์ AA, แถวที่ข้าม) |
  | `tiff.test.js` | `llToUTM` เทียบสูตร Krüger อิสระ (<1 ซม.), แปลงกลับไปกลับมา, `readTiff` 8 บิต/16 บิตมีเครื่องหมาย+Deflate+predictor, EPSG/พิกเซล/มุม |
  | `net.test.js` | `fetchT` (ตอบทันที/เกินเวลา=TimeoutError/ไม่มี AbortSignal.timeout ใช้ AbortController/ผู้เรียกยกเลิก/เครือข่ายล่ม) · `dbg` (200 รายการ, warn เฉพาะ ?debug=1) · `slowMsg` · **ไม่มี `fetch(` ตรงนอก fetchT** · สคริปต์ D8 เป็นสคริปต์แรก ES5 และตรวจครบ · `lvTake` (live.json ล่วงหน้าใช้ครั้งเดียว/ล้มแล้วขอใหม่) · `--sh0` ก่อนวาดหน้าแรก = `sheetFit` · ResizeObserver ไม่นับเป็นข้อผิดพลาด · `vfLoad`/`dfLoad` หยุดเมื่อแท็บถูกซ่อน |
  | `hdfill.test.js` | C1 `hdFill` (ดึงจาก index.html) จำลอง 2 ต.ค. 2570: เติมเฉพาะปีงบ 2570 ด้วย indSat (SNPP ถึง 1 พ.ย. 69 / NOAA-20 จากนั้น ไม่รวม NOAA-21), ld/fu/sb/fa, `fyCum(2570)` ไม่เป็น 0, `hdfNote`/`hdfSats`, มี Excel แม้จุดเดียว = ไม่เติม |
  | `health.test.js` | health `xlsx`/`savi`/`b4` ด้วย `HEALTH_NOW` (รอยต่อ 1 ธ.ค., 90/21 วัน, ต้นทางใหม่กว่าเว็บ), ระยะทวนซ้ำใน `CHECKS` · ล้าง cache `lib/state` หลังโหลด (state.test.js ต้องได้ STATE_DIR ของตัวเอง) |
  | `pm.test.js` | พิมพ์แผนที่ `pmOpen` (โค้ดจริงจาก lz-pm): แผนที่หลักพร้อม = เปิดทันที · `getStyle` โยน = toast รอแล้วเปิดเมื่อพร้อม กดซ้ำระหว่างรอไม่เปิดซ้ำ · เกิน 20 วิ = บอกให้กดใหม่ · error ตอนเปิด = toast + dbg |
  | `lazy.test.js` | B1 เฟส 2 โค้ดโหลดเมื่อใช้: บล็อก `lz-pm` `lz-adm` `lz-vf` `lz-fd` คอมไพล์ได้ มีชื่อใน `LZN` และมี/ไม่มีฟังก์ชันที่ควร · **โค้ดหลักและบล็อกอื่นไม่อ้างชื่อในบล็อกตรง ๆ** (ยกเว้นสตับ `lzCall` ซึ่งบล็อกต้องมี function ชื่อเดิมทับ) · บล็อกไม่ประกาศ const/let ชนโค้ดหลัก/บล็อกอื่น · CSP มีทุกโดเมนในบล็อก (ลองแทรก `syDash()` / `const SYQ` / ลบสตับในหน่วยความจำแล้วเทสต์ล้มจริง) · `splitLz` ไฟล์ hash เนื้อหาตรง/ดัชนี `#lzix`/ซ้ำได้ผลเดิม · `pwaFiles` precache js/ + CSP มี api.github.com · `SHELL_RE` · `lzJs`/`lzCall` จริงจาก index.html ในหน้าจำลอง (บล็อกในหน้าไม่ต่อเน็ต, src ตามดัชนี, onerror/เกินเวลา = reject แล้วลองใหม่ได้, ล้ม = toast ภาษาไทย + dbg, ไม่วนเรียกสตับ) |
  | `emb.test.js` | B1 `splitEmb` กับ index.html จริง (อ่านอย่างเดียว เขียนโฟลเดอร์ชั่วคราว): 6 ไฟล์ชื่อมี hash เนื้อหาตรงทุกไบต์, ข้อมูลออกครบ (ไฟล์เล็กลง ≥ ข้อมูลฝังรวม − 8 KB) และ < 1.6 MB (เดิม 1.5 MB ตามเกณฑ์ตรวจรับ B1 เฟส 1 — 18 พ.ย. 69 โค้ดแอปโตถึง 1.49 MB แล้ว F7 +40 KB จึงขยับงบ; เกินอีกให้แยกโค้ดเป็นไฟล์แทนการขยับ), สคริปต์แอปถูกพักครบ/ไม่เปลี่ยน/ลำดับเดิม, สคริปต์ส่วนหัวไม่ถูกแตะ, ตัวโหลดรอ DOMContentLoaded · D2 meta/ไอคอน · B3 ไม่มี googleapis + ไฟล์ woff2 มีจริง |
  · `mlfast.test.js` (25 ธ.ค. 69) `mlFast`: ผลตรวจสไตล์เท่าเดิมโดยไม่คัดลอกชั้น · โครงของ `app/vendor/maplibre-gl.min.js` ยังตรงกับที่พึ่งพา (เปลี่ยนรุ่น MapLibre = เทสต์นี้บอกก่อน) · check_site ขั้น `MLCK` ลองเพิ่มชั้นผิดรูปแบบในหน้าจริง
  · **check_site ล้มเป็นบางครั้งที่ "ลากชั้นวางทับกัน = โฟลเดอร์" (แก้ 25 ธ.ค. 69)**: ตัวตรวจลบชั้นทดสอบโดยไม่ยกเลิก `ulSave` ที่หน่วง 0.4 วิ → ชั้นที่ลบถูกเขียนกลับ โผล่ปนในหน้าถัดไป (`A.g=undefined B.g=…`) · ลบชั้นทดสอบต้อง `clearTimeout(ulT[id])` ก่อน `ULDB.del` เหมือนปุ่มลบในแอป
  · emb.test.js (25 ธ.ค. 69) `inlCss`: ฝัง CSS ของ MapLibre ตำแหน่งเดิม ไม่เหลือ CSS จากเว็บอื่น · แฮชไม่ตรง/ไม่มีไฟล์ = คง `<link>` + คำเตือน
  · emb.test.js (25 ธ.ค. 69) `EMB_LOADER` กู้หน้าที่โหลดไม่ครบ: ล้ม 1 ไฟล์/หลายไฟล์ = ขอใหม่ + โหลดหน้าใหม่ครั้งเดียว · 404 = ลบเฉพาะ `shell-*` · 503/เน็ตหลุด = ไม่ลบแคช · ครั้งที่ 4/ออฟไลน์ = ข้อความค้าง · MapLibre ไม่มา = ไม่รันโค้ดแอป
  | `strip.test.js` | ตัดหมายเหตุ (`lib/stripjs.js`): ตัวอย่างยาก (สตริง/template ซ้อน/regex/หาร/`return` ข้ามบรรทัด), โค้ดเสีย = throw · **ทุกบล็อกของ index.html ต้นไม้ไวยากรณ์เท่าเดิม** (acorn ใน Node ผ่าน `--expose-internals` โปรเซสลูก; ไม่มี = ข้ามเฉพาะข้อนี้) จำนวนบรรทัดเท่าเดิม ตัดซ้ำได้ผลเดิม · ไฟล์ js/ และ sw.js ที่เผยแพร่ + CSP เท่าเดิม |
  | `deploy.test.js` | ด่านเผยแพร่ `deploy_gate.js`: คนละรอบข้อมูลเดิม = ลายเซ็นเท่าเดิม · 18 การเปลี่ยนแปลงที่ผู้ใช้เห็น = ลายเซ็นเปลี่ยน · จำลองรอบทุก 5 นาที (เผยแพร่รอบ 0, 1, 4, 7, 10) · อ่านไม่ได้/เวลาเพี้ยน = เผยแพร่ · รันสคริปต์จริงกับ STATE_DIR ชั่วคราว · ลำดับขั้นใน site.yml · `keep_assets.js`: ไฟล์รุ่นก่อนอยู่ข้ามหลายรอบ deploy ครบ 12 ชม. จึงหาย, แฮชไม่ตรง/404 = ไม่ใส่ |
  | `walk.test.js` | WK นำทางเดินเท้า (ดึงบล็อก `/*WK-PURE-BEGIN*/…END*/`): ทิศ 4 ทาง/ระยะ · wkRel/wkTurn/wkClock/wkDir · พิกเซล 375/1000 + กรอบ · wkHead iOS/Android absolute/ไม่ absolute=null/หมุนจอ · wkSm ข้าม 0/360 · wkDs · โครงสร้าง: watchPosition ตัวเดียว, locFix→wkFix, ไม่มีการเรียกเครือข่าย, ปุ่ม #d-wk/#d-wk2, wkLayers ใน setup(), ไม่มี // ท้ายบรรทัด |
  | `track.test.js` | F7 บันทึกเส้นทาง (ดึงบล็อก `/*TK-PURE-BEGIN*/…END*/` จาก index.html): เกณฑ์ 50 ม./15 กม./ชม./5 ม. · `tkOk` ความแม่นยำ/ยืนนิ่ง/ความเร็ว/เวลาถอยหลัง/free · เดิน 6 จุดมีจุดกระโดด 1 = เก็บ 5 · `tkUD` ข้ามค่าว่าง · `tkSm` ทุก ≤5 ม. · `tkDP` ≤500 คงปลาย/เส้นตรง 2 จุด/ยอดแหลม/เส้นไป-กลับ · `GIO.toGPX` _t/_e → `<ele>`+`<time>` ทุกจุด, MultiLineString, ความยาวไม่ตรง = ไม่ใส่, **ไม่มี _t/_e = ผลเดิมทุกไบต์** · โครงสร้าง: watchPosition ตัวเดียว, locFix→tkFix, `fm-tk` แยก/`fm-ul` คงเดิม, โมดูลไม่มี fetch/sendBeacon และ ulApi เป็น GET เท่านั้น, ulNewL + 6 ช่อง |
  | `pwa.test.js` | D1: manifest (start_url/scope/standalone/ไอคอนมีไฟล์), `pwaFiles` (รุ่น sha เปลี่ยนตาม HTML, shell มี fonts/emb/MapLibre, ไม่มีตำแหน่งแทนค้าง), sw.js ใน vm: คำขอที่ต้องแคช vs ห้ามแตะ (API, Esri, Google, คู่มือ, PNG), `pwaTiles` ≤300 แผ่น ซูม 9–13 · `cacheFirst`: คำขอ `cache:'reload'` = ข้ามสำเนา เก็บทับ, ขอไม่ได้ = สำเนาเดิม, 404 = ไม่ทับ |
  | `fcm.test.js` | แอป Android เฟส 7: `lib/fcm.js` (JWT RS256 ตรวจด้วยกุญแจสาธารณะ, parseSa, รูปคำขอ v1, validate_only, ข้อความ/ลิงก์ตรง) · `fcm_notify.js` กับ OAuth/FCM จำลอง (seed, ส่งครั้งเดียว, ดงใหญ่/เก่า, เผาไหม้, --test, ตรวจรายชั่วโมง, ล้ม/หาย) · `health.chkFcm` · site.yml ดึง/เก็บ fcm_notify.json |
  | `app.test.js` | แอป Android เฟส 1: `fetchT` ไม่มี APF = fetch เดิม / มี APF = ส่ง url+signal+เวลารอ ไม่เรียก fetch ตรง · `OK` ของ pwa มี `!window.Capacitor` · `app/vendor` ตรง SRI ใน index.html · `appHtml`/`vendorize` ของ build_app (ไม่เหลือ cdnjs, ไม่มี manifest, ap.js ก่อน </head>) · ap.js ไม่ทำอะไรนอก Capacitor + ไม่มี // ท้ายบรรทัด · เฟส 3: appId/webDir/https/allowMixedContent ใน capacitor.config.json, สิทธิ์ใน AndroidManifest, applicationId ใน build.gradle · เฟส 4 (ap.js ใน DOM จำลอง `apEnv`): ดาวน์โหลด → Documents/แคช + แผ่นแชร์, share/canShare/AbortError, print/printHtml (blob→data, แนวนอน), ปุ่ม Back ปิด/เตือน/ออก · เฟส 4b: `AP.bgTick` เปิด/ปิดตัวเฝ้าเบื้องหลังตาม TK, `AP.bgFeed` ป้อนเฉพาะจุดใหม่กว่า LOC.q, เปิดไม่ได้ = `AP.bgt` false + tkWake · จุดเกาะ `tkBg` ใน index.html + `useLegacyBridge` · เฟส 2: `tileList`/`makeStyle` ของ app_basemap (ครอบเขาใหญ่ทุกซูม, ไม่มี Noto Sans Medium, URL ในแอป), `AP.offStyle` ตาม `__AP_OFF__`, navigator.onLine/online/offline จากปลั๊กอิน Network + กดปุ่ม "ในเครื่อง" เมื่อไม่มีเน็ต, จุดเกาะ STY.off/ปุ่ม/เครดิต/pwaBar ใน index.html |
  | `fiscal.test.js` | ฟังก์ชันในหน้าเว็บ (ดึงจาก index.html): `fy0` `fyOfDay` (รอยต่อ 1 ต.ค.) `thDay` (เปลี่ยนวัน 17:00 UTC) `IND_SW`/`indSat` (2 พ.ย. 69) `fuOK` (+ dictionary จริงใน hdata) `dyAS` |
  | `search.test.js` | D4 `gzFind`/`gzCo` (ดึงจาก index.html + `udCoParse` + GIO): "บุพราหมณ์" → ต.บุพราหมณ์ อ.นาดี, "ทับลาน" → อช.ทับลาน แล้วสถานีฯ, คำนำหน้า ต./อ./จ., ชื่อย่อ จปร./ขญ.1, ค้นได้แม้ยังไม่มี admin/ranger, UTM 47/48 (มี/ไม่มีโซน), ละติจูด/ลองจิจูด (สลับลำดับ, องศา ลิปดา), ข้อความทั่วไปไม่ใช่พิกัด, คืนค่า UDCO · อ่าน data/admin.json ranger.json (ไม่เปลี่ยนตาม sync) |
  | `risk.test.js` | F2 `lib/risk.js`: FWI ชุดมาตรฐาน Van Wagner, ฝนลดดัชนี, DC เขตร้อน, dekad/ปีงบ, climBuild (หด/ไม่นับปีอื่น/เรียบ), auc/confusion/brier, fitLogit กู้สัมประสิทธิ์ (rng) |
  | `fq.test.js` | F5 ขั้น B (ดึงจาก index.html): `ffM` FFMC→ความชื้น (85 → 16.3%, สมการกลับ ±0.1) · `calc` ไม่มี p.fm = เดิม (7.3 → 4.7), p.fm ใช้แทน EMC, ชื้นเกิน 24% = 0.05, 1 ชม. = 6 ชม. ÷ 36 · `fqPick` ลำดับ ปรับเอง > สถานี > แบบจำลอง > ค่าตัวอย่าง ทีละค่า + FFMC เฉพาะเมื่อเลือกและมีค่า (mo ทับ mp) · `fqStn` ใกล้สุด ≤30 กม. ข้อมูล ≤1 ชม. RH <8% ไม่ใช้ ลมสงบไม่ใช้ทิศ · (6) `fqNt` ขอบ 09:59/10:00/18:00/18:01 + `fqPick` กลางคืนใช้ EMC (nt) กด FFMC เองได้ · (7) `fqHr`+`huy` hrly 0 = เดิม, RH เพิ่มรายชั่วโมง = พื้นที่เล็กลง, ไม่มี RH = เดิม, ค่าทดสอบ 4.7/1,999 |
  | `fmodel.test.js` | F5 `lib/fmodel.js` (ดึงโค้ดโมเดลไฟจาก index.html): ค่าทดสอบเดิม 7.3 → หัวไฟ 4.7 ม./นาที ~2,000 ไร่/6 ชม. ทิศ 270° · ชื้น/ลมแรงเปลี่ยนทิศทางถูก · `fuelAt` ตามความสูง/ชั้นชนิดป่ามาก่อน · `huy`+`hyAdj` ลมคงที่ ≈ วงรี (<5%) · `slopeAt` กับ demTile สังเคราะห์ (11.3° ลาดลงตะวันตก) · `lib/png.js readPNG` อ่าน palettePNG กลับได้ทุกพิกเซล |
  | `np.test.js` | NP-LIB (ดึงจาก index.html): ปีงบ/เดือน · ระดับ 3/4, 9/10 จุด · อันดับช่อง (หลายปีมาก่อนหลายจุด, ธ.ค.–ม.ค. ข้ามปี, ตัดนอกแนวเขต) · กองลูกโซ่ 1 กม. · วง 2 กม. พื้นที่ ≈ 4π และรูกลางกองวงแหวน |
  | `ids.test.js` | id ซ้ำใน HTML ของ index.html (29 ธ.ค. 69: แถบเงาใช้ id ชนปุ่มเดิม) |
  | `dem15.test.js` | GEM-15: `lib/cog.js` อ่าน BigTIFF ไทล์สังเคราะห์, terrariumRGB/rgbPNG/grayPNG ไป-กลับ, `ixHas`/`d15Has`, `d15Load` ล้มแล้วลองใหม่ได้, `maskFn` (lib/gem15) สี่เหลี่ยม/รูเจาะ/ซ้อน, `data/dem15` `data/dem14` `data/chm15` ไฟล์ครบตามดัชนีทุกซูม, `build_dem14` (Catmull-Rom/เติมช่องว่าง/ดัชนีแถว), `hsAdd` ลำดับชั้นเงา > L7018 ใต้แนวเขต |
  | `chprof.test.js` | `lib/chprof.js` โปรไฟล์ Chrome ชั่วคราว: `sweep` ลบเฉพาะโฟลเดอร์เก่าตาม prefix · `close` ปิดโปรเซสทั้งต้นไม้ (taskkill /T บน Windows) แล้วลบโปรไฟล์ |
  | `mrep.test.js` | F3 `lib/mrep.js`: เริ่มเก็บ/เดือนใหม่/เดือนเดิม/เกิน 7 วัน/ว่าง + ข้อความ HTML/LINE |
  | `fxcheck.test.js` | C4 `xqRows`/`xqDist` (ดึงจาก index.html) กับ fxdata + `data/admin.json` (ไฟล์คงที่): สาเหตุนับตรงกับ `q` ของ import_fx, เรียงตามลำดับต้นฉบับ, ข้ามแถว ck/vf · `import_fx.js --dry --json` กับ xlsx 3 แถวที่สร้างในเทสต์: คอลัมน์ "ตรวจแล้ว" ข้ามคำเตือน + `r[24]=1`, ไม่มีคอลัมน์ = แถว 24 ช่อง |
  | `firms_audit.test.js` | C5 `firms_audit.js --from 2026-10` กับเซิร์ฟเวอร์ FIRMS จำลอง (`FIRMS_BASE`, ตอบตามช่วงวัน UTC ที่ขอ): firms/api/match/miss/extra ต่อดาวเทียม, pct 66.7, ตัดจุด `src:'firms'`/นอกเดือน · `faLine` ในหน้าเว็บ |
  | `import_all.test.js` | C3 `import_all.js --dry`: แยกชนิดจากหัวคอลัมน์/DBF ใน zip, hdata ต้องมี `--hdata`, KBP ครั้งเดียว (ไฟล์ไม่มีนามสกุล), tour ต้องมี Excel+KML, ไฟล์ชนิดเดียวกันซ้ำ = หยุด (ไม่รันตัวนำเข้า) |
  | `kbp_tour.test.js` | C3 `import_kbp.js`/`import_tour.js --dry --json` กับ Excel/KML จำลอง: ลำดับคีย์ตามแถว, บริเวณค่าเข้า, ทางบก, CC ยุบช่องว่าง, กลุ่มเสือโคร่ง, ช้าง "–" + eleNat, lodgeN · tour: Excel มาก่อน, ALIAS/จุดชมวิว=จุดชมทิวทัศน์, รายละเอียด KML (เวลา/คน/a/ทุ่งหญ้า/สิ่งอำนวยความสะดวก+คำผิด), o:'m', ภาพเดิม/ภาพใหม่ sha1, อุทยานจากพิกัด, รายการเขียนมือคงไว้, เรียง, ตัดแหล่งที่หาย (tour อ่านรายการเขียนมือจาก index.html) |
  | `linenotify.test.js` | A7 `scripts/line_notify.js` จริง (child_process async) กับ LINE API จำลองในเทสต์ (quota/consumption/members/push/validate ตรวจ ≤50 KB + สี #RRGGBB + uri): LINE_MODE ไม่ตั้ง = ส่งแจ้งเตือนทันที แล้วรอบถัดไปสรุปประจำวัน · daily+TG_INVITE = ไม่ส่งจุดใหม่ (log mode, จำ st.sent) ส่งสรุปมีบรรทัด Telegram → รอบถัดไปการ์ดเผาไหม้ → "ไม่มีจุดใหม่" 2 รอบรวมเป็นรายการเดียว x=2 · ไม่มี/ผิดลิงก์ หรือ all + ลิงก์ = ไม่มีบรรทัด · โควตาไม่พอ = ไม่ push, log quota:1 ×3 (แจ้งเตือน/สรุป/เผาไหม้) · --validate มีแบบ daily+Telegram · ขนาดหนักสุด < 48,000 · ใช้ `LINE_OUT` `LINE_NOW` `STATE_DIR` `STATE_RAW=''` (ไม่แตะ _site ของ repo ไม่ต่อเน็ต) |
  | `tgsubs.test.js` | F6 `scripts/lib/tgsubs.js` (ชื่อพื้นที่สะกดต่าง/รหัส/อังกฤษ/พิมพ์ผิด 1 ตัว/สถานีฯ · แยกคำสั่ง · ไม่เก็บชื่อ · limiter ≤25/วินาที) + `telegram_notify.js` จริงกับ Bot API จำลอง (getUpdates ลบ update < offset เหมือนของจริง, sendMessage 403 เมื่อบล็อก): สมัคร→DM เฉพาะพื้นที่ (ดงใหญ่ได้, จุดนอกเขตตามสถานีฯ) · กลุ่มยังไม่รวมดงใหญ่ · คำสั่งในกลุ่มตอบครั้งเดียว ไม่ตอบ /start · offset ต่อเนื่องข้ามรอบ · /รายการ /เลิก /เลิกทั้งหมด · บล็อก 403 = ลบ · ไม่ซ้ำ (รหัสเดิม + FIRMS ห่าง 70 ม.) · getUpdates 409 → gu.ok 0 + since คงเดิม + DM ยังส่ง + `chkTgs` · TG_SUBS=off · seed ตอบแต่ไม่ DM · tg_subs.json เสีย = ไม่เขียนทับ · tg_subs.json ไม่อยู่ใน _site และ tg_notify.json ไม่มีรหัสแชต |
  | `layers.test.js` | Worker หลังบ้าน KV จำลอง: login/ชั้น/สิทธิ์ · F1 รายงาน 9 เทสต์ · **E3 9 เทสต์**: 413 (ไทยนับไบต์, ASCII, PUT data, content-length ก่อนอ่าน body) · ออกทุกอุปกรณ์ (ผู้ใช้ 2 token + token เก่า, บัญชีอื่นไม่กระทบ, admin ผ่าน meta.rv) · บันทึก: ครบการกระทำ, ช่องเฉพาะที่กำหนด, ไม่มีรหัสผ่าน/token/note ใน KV, lock เฉพาะชื่อที่มีจริง, ผู้ใช้ทั่วไป 403/ไม่ล็อกอิน 401/ผู้ดูแลรอง 200, 200 รายการ, เขียนบันทึกล้มเหลวไม่ล้มคำสั่ง |
  | `signup.test.js` | SG คำขอบัญชี (3 ธ.ค. 69) Worker KV จำลอง: ส่งไม่ล็อกอิน/ตรวจค่า/ไม่เก็บรหัสแบบข้อความ · ชื่อซ้ำ 409 · ผู้ดูแลเท่านั้นที่ดู/อนุมัติ/ปฏิเสธ · อนุมัติแล้วเข้าด้วยรหัสที่ผู้ขอตั้ง · 3 ครั้ง/ชม./IP · เต็ม 30 · อายุ 30 วัน · สวิตช์ sgn |
  | `gate.test.js` | LG (4 ธ.ค. 69): Worker `POST /gate` นับ D1 (บอต/ไม่รู้จัก/ไม่มี DB ไม่นับ) · `flags.lgo` · `LGS` index.html = `LGK` Worker · ปุ่มที่กันมีจริง · ข้อความหน้าต่างตามผู้ใช้ · check_site: `HELP` ตั้ง `__ckLG=1` ให้ขั้นอื่นกดปุ่มได้ ขั้น `LGUI` ปิดแล้วตรวจ: เมนูพิมพ์เปิดได้ · กด PDF = หน้าต่าง (ข้อความ + 3 ปุ่ม) · ไม่มีกุญแจ |
  | `sys.test.js` | SYS (20 พ.ย. 69) Worker กับ KV จำลอง + **D1 จำลองด้วย `node:sqlite`** (SQL จริง): POST /hit (upsert 1 แถว, ไม่อ่าน KV, บอต/เกิน 512 ไบต์/ไม่มี DB = 204 ไม่นับ) · GET /sys (401/403, visits/seen/ผู้ใช้ที่ลบหาย/ไม่มี DB) · flags (ตรวจค่า, id ประกาศคงที่เมื่อข้อความเดิม, หมดอายุ, ลงบันทึกเฉพาะเมื่อเปลี่ยน, มากับ GET /layers) · login/rep มีผลจริง (ผู้ดูแลผ่าน) · cfStats กับ GraphQL จำลอง (ชุดผิดพลาดไม่ลามชุดอื่น) · lib/flags.js (NOFF ตรงกับ Worker) |
  | `viewlink.test.js` | D3 `vwEnc`/`vwParse`/`vwApply` ไป-กลับ (ผู้รับตั้งค่าเริ่มต้นต่างกันก็ได้ชั้นเดียวกัน), ค่าที่ไม่รู้จักข้าม, v ผิด = ไม่ใช้, deepLink ใช้ v เฉพาะเมื่อไม่มีลิงก์ตรงอื่น, `history.replaceState(` มีที่เดียว, vwSched ตรวจสวิตช์ซ้ำ, VWX ลบพารามิเตอร์ลิงก์ตรงครบ |
- **ตรวจรับเมื่อสร้าง**: แก้เกณฑ์ใน dedup.js ให้ผิด 4 แบบ (TW 250→50, RATIO 0.6→0.05, PAIR 450→100, DT 3→0) → เทสต์ล้ม 4–7 ข้อทุกแบบ (ไม่ใช่แค่ข้อตรวจค่าเกณฑ์)
- **วิธีเพิ่มเทสต์**
  1. สร้าง `test/<เรื่อง>.test.js` (CommonJS): `const test = require('node:test'), assert = require('node:assert/strict')` แล้ว `test('ชื่อภาษาไทยบอกสิ่งที่คาด', () => { … })` — ไม่ต้องแก้ index.js
  1a. ตัวนำเข้า Excel: `xlsx(rows)`/`zip(files)` ใน helpers.cjs สร้างไฟล์ทดสอบในเทสต์ได้ (ไม่ต้องเก็บไฟล์จริง)
  2. ฟังก์ชันใน `index.html`: `const { grab, load } = require('./helpers.cjs')` → `grab(/regex ของโค้ด/)` (ไม่เจอ = เทสต์ล้มพร้อมบอก regex) แล้ว `load(src, ['ชื่อ'], { ตัวแปรที่โค้ดอ้างถึง })` · เวลาปัจจุบันจำลองด้วย class ที่ extends Date แล้วแทน `now()` (ดู fiscal.test.js)
  3. ไฟล์ตัวอย่างเก็บใน `test/fixtures/` ให้เล็ก (≤10 KB) และ**ห้ามอ่านไฟล์ใน data/ ที่ sync เปลี่ยนทุกวัน** (เทสต์ต้องให้ผลเดิมทุกรอบ) — อ่านบล็อกใน index.html ได้เฉพาะที่ไม่เปลี่ยนตาม sync (`geo`, dictionary ของ `hdata`) และอ่านอย่างเดียว
  4. ห้ามต่อเน็ตในเทสต์ (จำลอง `global.fetch` แบบ state.test.js) · ใช้ `rng(seed)` จาก helpers.cjs แทน Math.random
  5. แก้เกณฑ์/ตรรกะโดยตั้งใจ → แก้ค่าที่คาดในเทสต์ด้วย และบอกเหตุผลในหมายเหตุ

## check_site เมื่อ Open-Meteo ไม่ตอบ (`CK_NO_OM=1`, 6 ธ.ค. 69)

- `CK_NO_OM=1 node scripts/check_site.js` ให้ Chrome หาโดเมน `*.open-meteo.com` ไม่เจอ (`--host-resolver-rules`) = จำลองต้นทางไม่ตอบ/429 · **ต้องได้ `✅ ผ่าน`** ขั้นที่ข้ามได้มีแค่ `SKCK` (เดสก์ท็อป) และ `SKMOB` (มือถือ) ซึ่งขึ้นเป็นคำเตือน "ข้าม: …"
- ผลรอบแรก (6 ธ.ค. 69): ผ่าน 517 วิ · ขั้นอื่นที่ใช้ Open-Meteo ทนได้อยู่แล้ว: `FQCK` ตรวจรายชั่วโมงเฉพาะเมื่อมี `FQ.om` · `MTCK` ใช้ลมตัวอย่างหลังรอ 4 วิ · ชั้นสภาพอากาศแบบจำลอง/ความแห้ง/PM2.5/แผ่นอากาศภาคสนาม แค่กดปุ่ม ไม่ตรวจค่า
- เพิ่มขั้นใหม่ที่อ่านค่าจาก Open-Meteo → รันด้วย `CK_NO_OM=1` อีกรอบก่อน commit

## ตัวตรวจไฟล์ workflow (3 ธ.ค. 69)

- ที่มา: ea0de04 (2 ธ.ค.) ทิ้ง `env:` ว่างในขั้น fwi ของ `wx.yml` → GitHub ไม่รับไฟล์ ทุก run (push + dispatch จาก site) ล้มก่อนเริ่ม job ไม่มี job ให้ดู → GFS VR/CAMS ค้าง ~1 วัน จน health เตือน "ข้อมูลเก่า" (แก้ e0f6b5c)
- `scripts/lib/wfcheck.js` (ไม่ใช้ไลบรารี): อ่าน YAML ชุดย่อยที่ workflow ใช้ (mapping/ลิสต์ตามย่อหน้า, สตริงในเครื่องหมายคำพูด, `|`/`>`, `[a, b]`, คอมเมนต์) แล้วตรวจ: ค่าว่าง (ใช้ได้เฉพาะชื่อเหตุการณ์ใต้ `on:`) · key ซ้ำ · key ของ job/step ที่ไม่รู้จัก (สะกดผิด) · step ต้องมี `run` หรือ `uses` อย่างใดอย่างหนึ่ง · env/with ต้องเป็น mapping · `${{ }}`/วงเล็บ/คำพูดปิดครบ · `steps.<id>` ต้องเป็น step ก่อนหน้าใน job เดียวกัน · `needs` อ้าง job ที่มี · tab/ย่อหน้าเกิน
- ลองกับไฟล์ workflow ทุกรุ่นในประวัติ git: ไม่ผ่านแค่ ea0de04:wx.yml (ไม่มีเตือนผิด) · ใช้ YAML รูปแบบอื่น (anchor `&`/`*`, flow mapping หลายบรรทัด, สตริงหลายบรรทัดแบบไม่มีคำพูด) ตัวตรวจจะฟ้องว่าอ่านไม่ได้ → เขียนแบบที่มีอยู่ หรือขยาย parser
- ใช้ใน: `test/wfcheck.test.js` (ตัวอย่างดี + 12 แบบที่ต้องจับ + ไฟล์จริงทุกไฟล์) · `check_site.js` ช่วง syntax: ในเครื่อง = ไม่ผ่าน · `--ci` = คำเตือน `[workflow]` (ขั้นนี้เองไม่ถอยหน้าเว็บ) — แต่ขั้น unit tests ของ site.yml รัน `test/wfcheck.test.js` กับไฟล์จริงด้วย ไม่ผ่าน = `UNIT=failure` → ใช้ index.html ฉบับบนเว็บ + health แจ้ง `ci` (ตั้งใจให้ดัง: ไฟล์ workflow พังต้องรีบแก้)
- ตรวจเร็ว: `node -e "console.log(require(./scripts/lib/wfcheck).checkDir(.github/workflows))"`

## เวลาโหลดก่อน/หลังแยกข้อมูลฝัง (B1 เฟส 1, 16 พ.ย. 69)

Chrome headless 1440×900 · เสิร์ฟ `_site` จากเซิร์ฟเวอร์ในเครื่อง (ไม่บีบอัด gzip — Pages บีบอัด จึงช้ากว่าจริงทั้งสองฝั่ง) · ปิดแคช · ค่ามัธยฐานของ 3 รอบ · harness: `b1h.js time` ใน scratchpad ของเซสชัน (โค้ดสรุปในหัวข้อนี้)

| | DOMContentLoaded | การ์ดมีตัวเลข (`#p-kp`) | `map.loaded()` | ขนาด index.html |
|---|---|---|---|---|
| ก่อน (ไม่จำกัดความเร็ว) | 2,141 ms | 2,164 ms | 5,140 ms | 2,401,445 B |
| หลัง (ไม่จำกัดความเร็ว) | 203 ms | 1,755 ms | 4,343 ms | 1,378,884 B + data/emb 6 ไฟล์ ~1.03 MB |
| ก่อน (Fast 3G 1.6 Mbps/150 ms) | 24,826 ms | 19,462 ms | 23,782 ms | |
| หลัง (Fast 3G) | 13,752 ms | 14,584 ms | 24,356 ms | |

- การ์ดมีตัวเลขเร็วขึ้น ~0.4 วิ (เน็ตเร็ว) / ~4.9 วิ (3G) · `map.loaded()` ใกล้เดิม (รอไทล์ภาพแผนที่จาก CDN เป็นหลัก) · HTML โครงขึ้นเร็วขึ้นมาก (DCL)
- วัดเพิ่มที่ควรทำ: เปิดซ้ำ (แคช ETag/304) บน Pages จริง และมือถือจริง (D7)
- วิธีวัด: `Page.navigate` แล้ว poll ทุก 100 ms ว่า `#p-kp` มีตัวเลข / `map.loaded()` · `performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd` หลัง loadEventEnd · 3G = `Network.emulateNetworkConditions` (ไทล์ภายนอกก็ถูกจำกัดด้วย)
- ตัวเลขอ้างอิง (`b1h.js ref`): นาฬิกาตายตัว 2026-11-15T16:00Z + บล็อก API/live.json/watch.json + Math.random ตายตัว → อ่านการ์ดหลัก, โหมดเทียบ, การ์ดสถิติแท็บ hs/ha/xt, การ์ด จปร. — ก่อนแก้ (repo, _site) = หลังแก้ (repo, _site) ทุกค่า

## check_site ขั้น PWA (D1, 16 พ.ย. 69)

- ต่อจากขั้นเบราว์เซอร์รุ่นเก่า (ใช้ profile เดียวกัน): โหลดหน้า → `navigator.serviceWorker.ready` ≤20 วิ, active = activated, ถามรุ่นผ่าน postMessage → รีโหลดออนไลน์ 1 ครั้ง (ให้แคชระหว่างใช้งานเต็ม) → `Page.getAppManifest` (ไม่มี error ร้ายแรง) + `Page.getInstallabilityErrors` ต้องว่าง (= Lighthouse installable) → **ปิดเน็ต**: `Network.emulateNetworkConditions offline` ของหน้า + ปิดเซิร์ฟเวอร์ในเครื่อง (service worker เป็นอีก target ที่ emulate ไม่ถึง) → `Page.reload` ต้องมีแผนที่ + แหล่ง cons + การ์ดมีตัวเลข + HD > 0 + แถบ `#pwa-bar` ขึ้น · error ระหว่างออฟไลน์ (ไทล์/ฟอนต์ภายนอก) = คำเตือน · ผล → `info.debug.pwa` {sw (รุ่น), scope, installable, offline:{bar, hd, live, at}}
- ผลครั้งแรก (_site ในเครื่อง): sw รุ่น e46e3d0b4d9f activated · installable true · ออฟไลน์รีโหลด: HD 3,154 · แถบ "📴 ออฟไลน์ · จุดความร้อนเมื่อ 16 พ.ย. 06:18 น."
- ขั้นออฟไลน์เดิม (A2, ปุ่ม ↻) ล้มครั้งแรกหลังมี service worker เพราะ live.json มาจากแคช → toast "ดึงข้อมูลใหม่แล้ว" ทั้งที่ออฟไลน์ → แก้ข้อความปุ่ม ↻ เมื่อ `navigator.onLine===false`

## check_site ขั้นค้นหา / ลิงก์มุมมอง (D4/D3, 16 พ.ย. 69)

- `DESK`: ปุ่ม `#bSr` → ค้น 4 คำ (`GZ4`: "บุพราหมณ์" ผลแรก ต.บุพราหมณ์ อ.นาดี · "ทับลาน" ผลแรก อช.ทับลาน · "47 820000 1560000" = 14.09275, 101.96324 · "14.1,101.9") รอผลแรกตรงเงื่อนไข ≤10 วิ (ตัวช่วย `GZQ`) → Enter ต้องมีป๊อปอัป+หมุด → ปิด · ปุ่มคัดลอกลิงก์มุมมอง: `vwCopy.last` รูปแบบ `?v=ทศนิยม5,ทศนิยม5,ทศนิยม2` และ location มี v
- `MOB` (390×844): ค้น "บุพราหมณ์" → แผ่นผล `#gz-s` ชิดขอบล่าง และขอบบน ≥ ขอบล่างของ `#ctl` / ช่องค้นหาไม่ทับคอลัมน์ (ถ้าคอลัมน์แสดงอยู่) → ค้นพิกัด UTM → แตะผลแรก = ป๊อปอัป + แผ่นปิด
- ต่อจากรอบมือถือ (1440): เปิด `?v=14.20000,101.60000,11.50,15,0&l=base:flat,-cons,amp,fwi:DC` → กล้อง (ศูนย์กลาง ±1e-4, ซูม ±0.01, ทิศ 15) + S + ชั้น cons-f ซ่อน + **URL ไม่ถูกเขียนเอง** + `vwEnc()` เข้ารหัสกลับได้เท่าเดิม → `info.viewlink` · เปิด `?bb=…&v=…&l=-cons,amp` → ต้องไม่ใช้ v/l

## check_site ขั้นแดชบอร์ด ?dash (F4, 17 พ.ย. 69)

- ต่อจากขั้นลิงก์มุมมอง D3 ก่อน ?debug=1: เปิด `?dash` ที่ **1920×1080** และ **390×844** (มือถือ+สัมผัส) รอ `DS.lt` ≤20 วิ แล้วตรวจ: แผ่น `#ds` เปิดเต็มจอ · `data-k` = `dsKpi(summary, S.xdy)` และตัวเลขบนไทล์ · **KPI (fy/prv/pfull/pct) = ผลรวม areas ใน `<โฟลเดอร์>/summary.json` ที่คิดใน Node แยกจากโค้ดหน้าเว็บ** (ไม่มี summary.json เช่นตรวจราก repo = เทียบกับไฟล์ที่หน้าโหลดจากเว็บ + คำเตือน) · ไทล์ 24 ชม. = `HS` ของการ์ดหลัก · ไม่ล้นแนวนอน · ไม่มีการ์ดว่าง · error ในขั้นนี้นับเป็นผิด
  · การ์ดไฟป่าที่ตรวจพบ (20 พ.ย. 69): `#ds-fd` data-k n = ไทล์ `#ds-kfd` = XT ปีงบนี้ (xXT) · `#ds-yr` data-k แถวปีงบนี้ จุด = KPI fy, แถวปีก่อน ช่วงเดียวกัน = KPI prv (fyCum ของ HD), ไฟป่าปีนี้ = XT
  · คำเตือน (ไม่ผิด): เนื้อหาเกินจอ 1080 (จอ TV ต้องเลื่อน) · ยอดสะสมในการ์ดหลัก (`fyNow`) ≠ แดชบอร์ด (live.json/API คนละรอบกับ summary)
  · 27 ธ.ค. 69: ห้ามเนื้อหาในการ์ดถูกตัด (ทุกขนาด + เพิ่ม 1920×912, 1536×730, 1366×650) · แผนที่ย่อแนวเขตครบ · มีข้อความสรุปวันนี้ · กดช่องตัวเลขทั้ง 4 ต้องปิดแดชบอร์ดแล้วเปิดหน้ารายละเอียด · `test/dash.test.js` ตรวจ `dsCmp` `dsVrT`
  · 1920: กด × ต้องปิด · `#bDash` ต้องเปิด · `#ds-xd` ต้องสลับ S.xdy (แล้วสลับคืน) · ผลใน `check.json info.dash`
- verify_numbers คอลัมน์ `dash` (ดึง `dsKpi` จาก index.html) · `test/numbers.test.js` ตรวจว่ามีคอลัมน์ · `test/opendata.test.js` (F8: จับคู่ Excel, กติกา kpi, CSV BOM/หัว/อัญประกาศ, ยอด kpi = summary.json, w/pw/sn/psn รวมได้ fy/pfull/prv)

## check_site ขั้นรายงานประจำเดือน (F3, 16 พ.ย. 69)

- DESK ในการ์ดสถิติ: `#h-mrep` → รอ modal ≤10 วิ ต้องมีลิงก์ `reports/` ในตาราง `.dt` หรือข้อความ "ยังไม่มีรายงาน" → ปิด

## check_site ขั้นพื้นที่เสี่ยงไฟป่า (F2, 16 พ.ย. 69)

- syntax: สำเนา `scripts/lib/risk.js` ใน index.html ต้องตรง (`orbLib(file,'risk','RISK')`)
- DESK แผงชั้นข้อมูล (ก่อน FWI): สวิตช์ `rk` → รอ ≤10 วิ ต้องมีแถว `#rk-tb tr[data-i]` และชั้น `rk-f` (ไม่มี = คำเตือน — โฟลเดอร์ repo ไม่มี risk.json; ใน CI ตรวจ _site) → แปลงสถานีฯ → พรุ่งนี้ → แตะแถวแรก → ตำบล → ปิด

## ตัวตรวจ XSS / CSP / ตัวเลข (E1/E2/C2, 16 พ.ย. 69)

- **`node scripts/lint_html.js [โฟลเดอร์|ไฟล์] [--all] [--json] [--update-base]`** (E2, <1 วิ): ตัวแบ่ง token อย่างง่าย (สตริง/คอมเมนต์/regex/template ซ้อน) หา `x.innerHTML=`/`+=`, `outerHTML=`, `insertAdjacentHTML(ตำแหน่ง, …)`, `.setHTML(…)` แล้วตรวจทุก `${…}` ในนิพจน์ด้านขวา (รวม template ใน `.map(…)`)
  · ปลอดภัย = `esc()` · ตัวเลข (nf/Number/Math/toFixed/toLocaleString/.length/เลขคณิต) · สตริงตรง · `a?b:c` (ตรวจ b,c) · `a&&b` (ตรวจ b) · `a||b` · `.map(cb).join()` ที่ cb เป็น template · ชื่อตัวพิมพ์ใหญ่ (SATN[k]) · `/*xss-ok*/` ใน `${…}`
  · **ratchet**: `scripts/lint_html_base.json` = 322 จุดที่ตรวจด้วยตาแล้ว (ค่าจากโค้ด/ตัวเลข/HTML ที่แอปสร้างเอง) คีย์ `app|manual` + sink + นิพจน์ (ไม่มีเลขบรรทัด) · เตือนเฉพาะจุดใหม่ · ตรวจจุดใหม่แล้วว่าเป็นค่าจากโค้ด → `--update-base` · ค่าภายนอก (API/ไฟล์ผู้ใช้/เซิร์ฟเวอร์) → ใส่ esc() ห้ามเพิ่มเข้ารายการ
  · ข้อจำกัด: ไม่ตามค่าข้ามตัวแปร — `h=(template); el.innerHTML=h` ตรวจแค่ว่า `h` เป็นตัวแปร (อยู่ในรายการแล้ว) ไม่ได้ตรวจ template ตอนสร้าง h · ฟังก์ชันที่คืน HTML (ftBox, fwHtml …) นับเป็นตัวสร้างของแอป
  · ตรวจด้วยตารอบแรกพบค่าภายนอกไม่ผ่าน esc 5 แห่ง → แก้แล้ว: ป๊อปอัปสถานี Air4Thai (`st.name/area/src`), ชื่อดาวเทียมจาก API ในแถบแหล่งข้อมูล (`f.sats`), `data-tmon` สถานีกรมอุตุฯ, `data-i` ชั้นเซิร์ฟเวอร์, ข้อความ `fail()` ตอนโหลดไม่สำเร็จ
- **`node scripts/verify_numbers.js [โฟลเดอร์=_site] [--ci] [--all]`** (C2, ~1 วิ) → [pipelines.md](pipelines.md)
- **check_site เพิ่ม** (16 พ.ย. 69)
  · ขั้น syntax: `lint_html` จุดใหม่ = คำเตือน (≤10 แถว) + `res.lint {all,new}` ใน check.json — ไม่ทำให้ไม่ผ่าน
  · เซิร์ฟเวอร์ในสคริปต์ส่ง header `Content-Security-Policy-Report-Only` ให้ .html (เหมือน serve.js)
  · DESK "ชั้นข้อมูลของฉัน" → **นำเข้า KML ทดสอบ XSS** (`XSS`): ชื่อไฟล์/ชื่อชั้น/ชื่อวัตถุ/คำอธิบาย (CDATA)/ExtendedData/SimpleData = `<img src=x onerror=alert(1)>` ผ่าน `ulImport` → `GIO.load` → รายการชั้น + `ulPop` · ต้อง: alert ไม่ถูกเรียก (แทน window.alert ด้วยตัวนับ), ไม่มี `img[src="x"]`, ข้อความอยู่ใน textContent ของป๊อปอัปและรายการ → `info.xss` แล้วลบชั้นทดสอบ
  · ท้ายรอบเดสก์ท็อป/มือถือ: **CSP probe** โหลดภาพจาก `https://csp-probe.invalid` → ต้องได้ violation `disposition: report` ใน `window.__CSPV` (= header ทำงานและไม่บล็อก) ไม่ได้ = error · violation อื่น = คำเตือน "ถ้าบังคับใช้จะบล็อก …" → `info.csp`
- **ไฟล์เทสต์เพิ่ม**
  | ไฟล์ | ทดสอบ |
  |---|---|
  | `lint.test.js` | E2 `safeExpr` ปลอดภัย/ไม่ปลอดภัย · `lint` จับ 4 sink + template ซ้อน ข้ามสตริง/คอมเมนต์/regex/JSON · ratchet นับซ้ำ · index.html+คู่มือไม่มีจุดใหม่ และจุดที่แก้ใช้ esc() |
  | `csp.test.js` | E1 ทุก `<script>`/`<link>` ภายนอก (index+คู่มือ) มี sha384+crossorigin, ตัวโหลด xlsx/proj4 ตั้ง integrity, MapLibre 4.7.1 · E2 นโยบายครอบทุกโดเมนใน index.html (grep) + EXTRA, Report-Only เท่านั้น, ไม่มี meta CSP บังคับ · sw.js ใน vm ใส่ header ให้ navigate (ฉบับเผยแพร่) / ไม่ใส่ (dev) / ไม่ทับ header เดิม |
  | `numbers.test.js` | C2 เวลาจำลอง 20 เม.ย. 2569 (adata ทุกพื้นที่) และวันหลัง adata.to + live.json สังเคราะห์ 5 จุด (มีดงใหญ่) → หน้าเว็บ = summary = LINE = Telegram · แก้ summary +1 จุด → ok:false ชี้พื้นที่ (~3 วิ เพราะเรียก telegram_notify --preview) |

## check_site ขั้นไฟป่าที่ตรวจพบ (FD, 18 พ.ย. 69)

- DESK: `bFd` → `FDFY` (เลือกปีงบก่อน ต้องมี "ครั้ง" ใน #fd-kp และแถว `#fd-pl .hb`) → ไร่ → แท็บพื้นที่อนุรักษ์ → `FDFORM` (เปิดฟอร์ม เลือกแหล่งแจ้งแรก กดบันทึก ต้องได้ข้อความ "ตำแหน่งไฟ" — ไม่ส่งจริง) → ปิดฟอร์ม → ปิดการ์ด · MOB: เปิดการ์ด + FDFORM + ปิด
- 19 พ.ย. 69 เพิ่ม `FDRUL` (ไม้บรรทัด → เครื่องมือวัด → "ใช้ค่านี้ในฟอร์ม" ต้องได้ 100–140 ไร่)
- หน่วย: `test/fd.test.js` · **งบขนาด `_site/index.html` ใน `test/emb.test.js` ขยาย 1.6 → 1.65 MB** (FD ทำให้ถึง 1.60 MB) — ถัดไปควรทำ B1 เฟส 2 (แยกโค้ดโมดูลที่ไม่ใช้ตอนเปิดหน้า)

## check_site ขั้นโหมดภาคสนาม (FZ, 29 พ.ย. 69)

- `FZCK` เป็นขั้นแรกของ `MOB` (390×844): `#fz-en` อยู่แถวเดียวกับ `#bHome` และซ้ายกว่า ≥4 px · ไม่ทับ `#orb` / ขอบบนแผ่นล่าง · `#orb .obq` scrollWidth ≤ clientWidth (เวลานับถอยหลังไม่ถูกตัด) → กด = สตับ `fzSet` โหลด lz-fz (รอ `#fz-top` ≤5 วิ) → body `fzon` · `#left` ซ่อน · `#fz-top` ไม่ทับ `#ctl` · UTM `/^4[78][A-Z] [0-9]{6} [0-9]{7}$/` · แตะ = องศา (ไม่มี MGRS) → แตะอีกครั้งกลับ UTM · `#ctl` ต้องซ่อน · มี `#fz-lc` · แถบกว้าง ≥ innerWidth−30 · แผ่น hs/tl/rp/ly/wx ขึ้นและไม่ทับ `#fz-bar` (ไม่ตรวจค่าอากาศจาก Open-Meteo) → เมนู ⋯ ออก = หน้าปกติกลับ + `fm-fz`.on เป็น 0
- เฟส 2 (ในขั้นเดียวกัน ก่อนออกจากโหมด): แผ่นเครื่องมือ → วาดพื้นที่ (`data-d="pg"`) → body `fzd` + `#fz-tb` แสดง / `#fz-bar` ซ่อน / `#fz-dr` ไม่ทับแถบเครื่องมือ → เพิ่ม 3 จุด (`map.panBy` + `fzDUpd` — Browser pane ที่ซ่อนอยู่ rAF ไม่วิ่ง) ต้องขึ้น "พื้นที่" → เสร็จ · ปักหมุดชื่อ "ทดสอบหมุด" → ชั้น `src:'field'` ต้องมี Polygon,Point (แล้วลบชั้นทิ้ง `ULDB.del` + `ulDrop`) · `fzQuick(..., 'none')` → ฟอร์ม VF เลือก "ไม่พบไฟ" · `fzShare(0)` (ปิด navigator.share, ดัก clipboard) → `fzShare.last` มี UTM และ `?field&v=`
- เฟส 3 (ต่อจากเฟส 2): เมนู ⋯ กริด → `fzg` + `#fz-gl` ≥3 ป้าย + source `fzgr` มีเส้น · กลางคืน → `fzn` + canvas filter brightness · เตรียมก่อนออก → แผ่นมีหัวข้อแผนที่ถนน · กดซ้ำปิดทั้งสอง (ไม่กดเก็บแผนที่จริง — จะดึงไทล์ OpenFreeMap) · เทสต์หน่วย fzUtmF/fzUtmInv ไป-กลับ + ตรงกับ `utm()` + fzGStep
- **FZ ข้อ 1/2/6 (1 ธ.ค. 69)** ต่อท้าย FZCK ก่อนออกจากโหมด: ตำแหน่งจำลองด้วยการแทน `navigator.geolocation.watchPosition/clearWatch` ชั่วคราว (ไม่ใช้ Emulation — ขั้นนี้อยู่ใน MOB ก่อนส่วน F7) → ตั้งจุดจอดรถ (จำใน fm-fz + หมุด P) → เดิน ~630 ม. → กลับจุดจอดรถ (WK t.k car, ไม่มี #wk-c, ระยะ 6xx ม.) → ถึงรถ · นำทางไปกากบาท (ไม่มีกรอบพิกเซล) → ถึงกากบาท (ไม่มี #wk-f) · ภาพสังเคราะห์ 800×600 → `FZ.phl` (ชื่อไฟล์/UTM/GPS/บรรทัดจุดความร้อน) · `navigator.onLine`=false → รายงานด่วน VF → `FD.q` +1 (k vf) + ป้าย #fz-bq + กล่อง #fz-qb · ข้อ 4/5/10: การ์ดจุดต้องมีหัวข้อความปลอดภัย/แสงที่เหลือ/ใกล้จุดไฟที่สุด และ FZ.nr ภายใน 10 วิ (ลมโหลดไม่ได้ใน CI ก็ผ่าน) · ข้อ 8: HS +1 จุดอายุ 10 นาที → FZ.nw (คืน HS) · ข้อ 9: เดินรอบสี่เหลี่ยม 4×25e-5° ด้วย fx+fzGwTick → Polygon "เดินรอบด้วย GPS" 6.9–8 ไร่ (ลบชั้นหลังตรวจ) · ข้อ 11: GPX ผ่าน ulDl จำลอง (canShare=false) · 2 ธ.ค. 69: แตะพิกัดเป็นองศาแล้วความสูง #fz-top คงเดิม (±1 px) · กลางคืน+กริด = มี #fz-gl svg path · ภาพต้องมีบรรทัด "พื้นที่อนุรักษ์: " และไม่มีชื่อเว็บ · ลบชั้นเดินรอบด้วยปุ่ม [data-ld] (confirm จำลอง) แทนการลบตรง · finally คืนคิว/UL.me/geolocation/FZ.car ทั้งหมด (ไม่ส่งจริง)
- **ลากสลับชั้นด้วยนิ้ว (Android)** (30 พ.ย. 69 ต่อจาก D7 M4): 412×915 mobile + touch emulation · สร้างชั้น ck-A/B/C → `Input.dispatchTouchEvent` กดค้าง 600 ms ที่ชื่อชั้นล่างสุด (และรอบสองจับ ⋮⋮ 80 ms) ลากขึ้น 12 ก้าว → ลำดับ ck-* ต้องเปลี่ยนและไม่มี `pointercancel` → ลบชั้นทิ้ง · **รอบสาม "ลากชั้นวางทับกัน = โฟลเดอร์ (นิ้ว)"** (30 พ.ย. 69): จับ ⋮⋮ ของ ck-A วางกลางแถว ck-B → ทั้งสองมี g เดียวกัน + `.ulfd` 2 แถว · ย่อ/ขยาย (`.ulfc`) · ติ๊ก `fvis` ซ่อนเฉพาะในโฟลเดอร์ · select `mvf` ย้าย ck-C เข้า · `fun` ยกเลิก (ผ่านสตับ lz-ul) → ลบชั้นทิ้ง · ฟังก์ชันบริสุทธิ์ใน test/ufold.test.js · เข็มทิศในขั้น FZ: alpha 40 absolute = 320°
- **ห่อ FZCK (3 ธ.ค. 69):** ถ้าขั้นคืน error กลางทาง ตัวห่อเรียก `fzSet(false)` ก่อนคืนค่า — เดิมค้าง `body.fzon` (ซ่อน `#left` ด้วย !important) ทำให้ "ปิดแล้วแผงซ้ายกลับมา" ล้มตามทั้งที่แอปถูก · ป้ายดาวเทียม `#fz-ob` เทียบข้อความกับ `#orb .obq` (ตัดตัวเลข/โคลอน) แทน regex เดิม /อีก|กำลัง|ผ่าน/ ที่ไม่ครอบสถานะ "สแกนแล้ว · รอข้อมูล" (ล้มเฉพาะช่วงหลังดาวเทียมผ่าน)
- `DESK` ขั้นแรก: จอใหญ่ต้องไม่มีคลาส `fzen` (ปุ่มเข้าเฉพาะมือถือ)
- เทสต์หน่วย `test/field.test.js`: fzBand/fzMgrs (กรุงเทพฯ 47P PR · โซน 48 ชุด STUVWXYZ แถวเริ่ม F)/fzCoord/fzDs/fzAgo + โครงสร้าง (สตับ fzSet, ไม่มี fetch ตรง/watchPosition/ulApi, hook visArea/homePad/obPos)

## check_site ขั้นบันทึกเส้นทาง (F7, 18 พ.ย. 69)

- อยู่ต่อจากขั้นลิงก์มุมมอง D3 (หน้าใหม่ 1440): `Browser.grantPermissions` geolocation (เรียกผ่าน session ของหน้าได้) + `Emulation.setGeolocationOverride` (watchPosition เดิมได้ค่าใหม่ทุกครั้งที่เปลี่ยน) → เปิดตำแหน่งของฉัน (ต้องมี `#tk-b`) → กดบันทึก (กล่องครั้งแรกต้องพูดถึงจอดับ/ติดตั้งเป็นแอป → `#tk-go`) → เดิน 5 ก้าว ห่าง 9 ม. ทุก 3 วิ (ก้าวที่ 3 กระโดด ~1 กม.) → **ต้องได้ 5 จุด ทิ้งเพราะความเร็ว ≥1** → แตะ ■ สองครั้ง → ชั้น gps 1 ชั้น 1 เส้น LineString 5 จุด + 6 ช่อง · `tkGpx` → **5 `<trkpt>` มี `<time>` ทุกจุด** (`<ele>` <5 = เตือน: โหลด DEM จาก AWS ไม่ได้) · `GIO.readGPX` อ่านกลับได้ `_t` 5 จุด
- แนบรายงาน: `vfForm` จุดจำลอง → `#vf-trk` มีเส้นทาง → `tkVfVal()` c 10 ค่า/n 5/t1≥t0 · `tkDP` 3,000 จุด → ≤500
- รีโหลดกลางทาง: เริ่มรอบ 2 เดิน 2 ก้าว → จุดใน `fm-tk` = จุดในหน่วยความจำ → `Page.reload` → กล่อง `#tk-r1/r2/r3` หัว "ยังบันทึกไม่จบ" → บันทึกต่อ = on, ไม่หยุดชั่วคราว, จุดเท่าเดิม, LOC.w เปิด → หยุด = ชั้น gps 2 ชั้น · รอบ 3 รีโหลด → ทิ้ง (แตะแรกต้องยังไม่ปิดกล่อง) → `TKDB.all()` ว่าง
- ก่อนกดเริ่มทุกรอบ ขยับตำแหน่ง ~0.5 ม. (`geo(k+0.05)`): Chrome ใส่ timestamp ของตำแหน่งจำลอง = เวลาตอนตั้งค่า หน้าโหลดช้า = เก่ากว่า 15 วิ `LOC.q` จึงไม่ถูกใช้เป็นจุดแรก (เคยได้ 4 จุดแทน 5)
- มือถือ 390×844: เปิดตำแหน่ง และระหว่างบันทึก — `#tk` ต้องไม่ทับ `#ctl` / ขอบบนแผ่นล่าง `#left` / `#orb` (ทับกล่องดาวเทียมได้เฉพาะเมื่อไม่มีที่ว่างระหว่างกล่องกับแผ่นล่าง = เตือน — ขั้นก่อนหน้าทิ้ง `fm-orb`=full ไว้ กล่องจึงสูงถึง y 443 ส่วนแผ่นล่างเริ่ม y 451) (ค่ากรอบลง `info.track.mob`) → หยุด (1 จุด = ไม่สร้างเส้น) → `Emulation.clearGeolocationOverride`
- ขั้น "เบราว์เซอร์รุ่นเก่า (จำลอง)" แก้พร้อมกัน (18 พ.ย. 69): เดิมรอตายตัว 3 วิ แต่ `#oldb` สร้างตอน DOMContentLoaded (หลัง parse index.html 2.4 MB + สคริปต์ทั้งหมด) เครื่องไม่ว่างเกิน 3 วิได้ (ล้ม 2 ใน 3 รอบ) → รอ 3 วิแล้ววนหาอีก ≤12 วิ
- ผลลง `info.track` {n, spd, sw (หน้าอยู่ใต้ service worker), gpx{n,trkpt,time,ele,km,up,dn,…}, reload{n,db}, mob, walk}
- **WK นำทางเดินเท้า (22 พ.ย. 69)** ต่อจากขั้นมือถือของ F7 (ตำแหน่งจำลองเดิม): `openDetail` จุดทดสอบเหนือ 600 ม. → `#d-wk` ต้องได้ WK.on, จุดจอดรถ, ระยะ "59x/60x ม.", body.wkon, บันทึกเส้นทางเริ่ม (ไม่เริ่ม = เตือน) · แผง `#wk` ไม่ทับ `#ctl`/`#tk` ไม่ล้นจอ · `DeviceOrientationEvent` alpha 90 absolute → WK.h 270 + "ขวา 90°" "3 นาฬิกา" · เดินถึง 540 ม. = `#wk-a` "เขตพิกเซล" + ปุ่ม `#wk-f` · `#wk-c` กลับจุดจอดรถ · `#wk-x` ครั้งแรกไม่จบ ครั้งที่สองจบ (fm-wk ว่าง, ไม่มี wkon) · หยุดบันทึกเส้นทาง → `info.track.walk` (กรอบ #wk/#ctl/#tk) + บรรทัด "F7 บันทึกเส้นทาง:" ในผลรัน
- **WK ตามรอยเดิม (24 ธ.ค. 69)** ก่อนขั้น "กลับจุดจอดรถ → จบ": รอยจำลองรูปตัว L ใน TK.P (คืนค่าเดิมใน finally) → ระยะตามรอย ~690 ม. · ห่างรอย 85 ม. ต้องเตือน · กลับเข้ารอย · #wk-k สลับเส้นตรง · เทสต์หน่วย BK-PURE ใน walk.test.js

## check_site ขั้นแผงรายละเอียดจุด — โมเดลไฟ (F5, 18 พ.ย. 69)

- `FQCK` (DESK + MOB ก่อนปิดแผง `#d-x`): `openDetail` จุดตัวอย่าง 14.4302,101.3712 → รอ FQ.stOk/ffOk/om ≤15 วิ → `#fq-src` มีที่มา/ความชื้นเชื้อเพลิง/ความลาด · `#fq-pot` ข้อความศักยภาพ + ที่ 1 ชม. · `fqTest()` (ชุดค่าทดสอบ 7.3 — ปุ่ม #d-test เอาออกจากหน้าเว็บ 1 ธ.ค. 69 FQCK ตรวจว่าไม่มีปุ่ม) = หัวไฟ 4.7 · FFMC จำลอง 88.5 มาทีหลังไม่ทับค่าทดสอบ · ปุ่ม `#fq-mm` f ใช้ `ffM(88.5)` + #fuel-why มี "FFMC 88.5" · ปุ่ม e สลับกลับ · Open-Meteo ได้แล้วต้องมี WS.rh/WS.T · Lagrangian + ค่าทดสอบ ≈1,999 ไร่ (±5%) และ P.hrly 0 · กลางคืน (FQ.nt) ใช้ EMC + เหตุผลใน #fuel-why, P.hrly 1, กด FFMC เองได้ (hrly กลับเป็น 0) · มือถือ `#fq-src` ไม่ล้นแนวนอน → `window.__ckFq` `window.__ckFqL`
- `MTCK` อัตราส่วนพื้นที่ (1 ธ.ค. 69): โหมด Lagrangian (ค่าเริ่มต้น) เทียบ MTT กับขอบไฟ Huygens `hyAdj(r0,huy(r0))` ที่ใช้ลม/ความชื้นรายชั่วโมงชุดเดียวกัน (เกณฑ์ 0.1–10 เท่า) — เทียบกับวงรีลมคงที่ไม่ได้ เพราะเช้าชื้นลมสงบวงรีเล็กมาก (CI ล้ม 473× / ในเครื่อง 143× ทำให้ Pages คงฉบับเก่าที่ยังมีปุ่ม Gaussian)
- `SKCK` (DESK หลัง MTCK): openDetail จุดตัวอย่าง → ต้องไม่มีฟีเจอร์ k:cone (เอา Gaussian ออก 1 ธ.ค. 69 · FQCK ตรวจว่าไม่มี #sm) → รอ SKL + WS.u9 + ทางควัน trace · #eq มี "925 hPa" #tb มี "ชั้นผสม" → เปิด S.sk แล้วสลับ HS เป็นจุดสมมติ 2 จุด → skRun2 → #sk-st "จาก 2 จุด 2 กลุ่ม" + ชั้น sk-l/sk-i · ค่าเริ่มต้น P.sm ตรวจใน test/lazy.test.js
- `SKMOB` (MOB ในแผงชั้นข้อมูล ก่อนปิดแผง): แตะสวิตช์ sk → #skbox อยู่ในแผ่น #right ไม่ล้น → กด 24 ชม. (จุดสมมติ 2 จุด) → SKM.k ขึ้นต้น 24| และปุ่มติด .on → ปิดสวิตช์ = กล่องซ่อน ชั้น sk-l none
- `DPM` (MOB หลัง FQCK): #dp ชิดซ้าย/ขวา/ล่าง สูงเท่า --sh0 (±2 px) และ #left display none · #right (เปิดชั่วคราว transition none) ชิดซ้าย/ขวา สูงเท่า --sh0 · ปิด #d-x แล้ว #left ต้องกลับมา

## Web Worker สำหรับงานคำนวณหนัก (B2, 17 พ.ย. 69)

- โมดูล `WJ` + `wjLib()` (สคริปต์บล็อกแรกหลังข้อมูลฝัง ใน index.html, คั่นด้วย `/*WJ-LIB-BEGIN*/ … /*WJ-LIB-END*/`) — รายละเอียดใน [ui-modules.md](ui-modules.md) (กองจุด/ภูมิประเทศ) และ [data-sources.md](data-sources.md) (เผาไหม้)
- **ตัวเลขก่อน = หลัง ทุกค่า** (harness Chrome headless 390 px ต่อสำเนาไฟล์เดิม/ไฟล์ใหม่ชุดข้อมูลเดียวกัน: เทียบแฮชของกอง/วงแหวน/จุดเริ่มต้น, ตาราง E/M/S/A/เส้นชั้นความสูงทุกจุด, แถวพิกเซลเผาไหม้ทุกแถว) และ Node เทียบฟังก์ชันเดิมกับ `wjLib` ด้วยจุดสุ่ม 4 ชุด / ตาราง DEM สังเคราะห์ 3 รูป / ข้อมูลเผาไหม้จริง 4 คีย์ — `deepStrictEqual` ผ่านทั้งหมด
  · กองจุดความร้อน (ไม่รวมดงใหญ่, ทุกดาวเทียม) ปีงบ 2569 = 344 จุด · กองรายวัน 126 · กองรวม 111 · 30,566 ไร่ · ปีงบ 2563 = **2,322 จุด** · 563 · 331 · 324,636 ไร่ (ตัวเลข 1,155 ใน ui-modules.md เป็นค่าเก่าตอน hcPts ใช้ SNPP กรมอุทยานฯ อย่างเดียว — ตั้งแต่ adata เริ่ม 1 ต.ค. 60 ใช้ API ทุกดาวเทียม) · ตั้งค่า 2 กม./5 วัน/375 ม. = 488/234 กอง 526,979 ไร่
  · ภูมิประเทศ สี่เหลี่ยม 101.35–101.40/14.41–14.46 = 18,641 ไร่ 637–896 ม. 26 ระดับ 350.5 กม. · **อช.เขาใหญ่ทั้งอุทยาน** (รูปใหญ่สุดของแนวเขต, ~1.37 ล้านไร่) เส้น 20 ม. = 14–1,345 ม. 66 ระดับ 17,921.8 กม. (เส้น 10 ม. = "มากเกินไป" ทั้งก่อน/หลัง) · ลาดชัน 60 ม. เฉลี่ย 10.1° สูงสุด 54.1°
  · พื้นที่เผาไหม้ ปีงบ 2569 = 10,657.25 ไร่ (ไม่รวมดงใหญ่ 9,438.75) 26,260 แถว · ปีงบ 2568 = 16,977.75 ไร่ 43,613 แถว · มี.ค. 69 แยกประเภท 2,080.75 ไร่
- **long task (>50 ms) บน Chrome headless 390 px** — ค่าสูงสุดในช่วงกด (ms) ก่อน → หลัง:
  | ขั้น | ก่อน | หลัง |
  |---|---|---|
  | กองจุดความร้อน ปีงบ 2563 (2,322 จุด) | 0 (ไม่ถึง 50) | 0 |
  | กองจุด ปีงบ 2569 / ตั้งค่าเอง | 0 / 0 | 0 / 0 |
  | ภูมิประเทศ สี่เหลี่ยมเล็ก เส้นชั้นความสูง | 114 | 0 |
  | **เขาใหญ่ เส้น 10 ม. (ถึงเพดานจุดยอด)** | **2,385** | 121 |
  | **เขาใหญ่ เส้น 20 ม.** | **1,211** | 80 |
  | เขาใหญ่ ความลาดชัน 60 ม. | 221 | 86 |
  | เขาใหญ่ ทิศด้านลาด | 84 | 103 |
  | พื้นที่เผาไหม้ ปีงบ 2570 (2 รอบ) | 258 | 190 |
  | พื้นที่เผาไหม้ ปีงบ 2568 (18 รอบ, 43,613 แถว) | 631 | 837 |
  | พื้นที่เผาไหม้ ปีงบ 2569 ทุกพื้นที่ | 548 | 492 |
  · เกณฑ์ตรวจรับ (ไม่มี long task >200 ms ตอนเปิดกองจุดปีงบ 2563 และวิเคราะห์ภูมิประเทศเขาใหญ่) **ผ่าน** · เวลารวมของขั้นภูมิประเทศ/เผาไหม้เพิ่มขึ้น (เช่น เขาใหญ่ 20 ม. 1.3→3.1 วิ) เพราะต้องคัดลอกแผ่น DEM/ตารางไป-กลับและ Worker ใน headless ช้ากว่า — แต่ไม่ค้าง main thread
  · **พื้นที่เผาไหม้ยังมี long task** จาก CDP Profiler ปีงบ 2568: `convertToBlob` (เข้ารหัส PNG ของไทล์ใน addProtocol) 612 ms, `bnHot` 77 ms, `bnStats` 17 ms, `bnRingSet` 11 ms · ปีงบ 2570: `bnLL`/`bnM` 190 ms มาจาก `rpData` (เผาซ้ำซาก rep.json ใน `bnRpNote`) ไม่ใช่ fallback — **ส่วนที่ย้ายไป Worker แล้ว** = `bnMerge` (190 ms ของปีงบ 2568) · งานต่อ: ไทล์ `burn` ไป OffscreenCanvas ใน Worker, `bnHot`/`rpData` → wjLib
- **ไม่ได้วัด**: มือถือจริง (ค่าใน headless มาจาก swiftshader ไม่ใช่ GPU) · fwImg/cmImg ไม่อยู่ในรอบนี้
- **check_site เพิ่ม** (DESK + MOB): ในแผงชั้นข้อมูล เปิดกองรายวัน(+กองรวม) → เลือกปีงบ 2563 แล้ว**รอจน "กำลังคำนวณ…" หาย** (≤60 วิ) ต้องมีตัวเลข `HCC.P.length` ในกล่อง และ `WJ.w` ต้องมี (Worker ถูกใช้จริง ไม่งั้นเตือน) → DESK คำนวณซ้ำบน main thread ด้วย `WJ.main0('hcGroups')+hcFin` (= fallback) แล้วเทียบกอง/ไร่/วงแหวน/จุดเริ่มต้นทุกค่า (`HCSYNC`) · เปิดพื้นที่เผาไหม้รอ "กำลังโหลด…/กำลังคำนวณ…" หาย (≤90 วิ) ต้องมี "ไร่" (ดึงข้อมูลไม่สำเร็จ = เตือน) · วิเคราะห์ภูมิประเทศ: อช.เขาใหญ่ เส้น 20 ม. (`trUse`) รอ TR.st ว่าง (≤150 วิ) ต้องมีระดับ > 0 แล้วความลาดชัน (`TR.R.sw>0`, 7 ชั้น) — โหลด DEM จาก AWS ไม่ได้ = เตือน · ผลลง `info.wj` ใน check.json
- **ไฟล์เทสต์เพิ่ม** `wj.test.js` (10 เทสต์): lib ไม่อ้าง DOM/map/S · `hcLink` ลูกโซ่ A-B-C (500+800 ม.) / gap วัน / HCD 400 ม. ไม่เชื่อม · `hcHull` จุดเดียว = 16 เหลี่ยม 8r²sin22.5° ไร่, สองจุด = + สี่เหลี่ยม 500×400 · `hcGroups` CSR + ring/rai + `__t` · `trHorn` ระนาบ 45°/ทิศ 270 และ atan(.5)/ทิศ 0 · `trBuild` ค่าช่อง = bilinear กลางช่อง, หน้ากาก scanline 16 ช่อง, ar, el, ไม่มีแผ่น = NaN · `trSA` นอกหน้ากาก NaN · `trContours` ระนาบ 10 ม./ช่อง → ระดับ 10..100 เส้นตรงที่กึ่งกลางช่อง 5, เพดานจุดยอด, ราบ = 0 เส้น · `bnMerge` 2 รอบซ้อนกัน → 4 แถว (v สะสม, f/l, dy ดงใหญ่, pr) + พิกัด UTM 47 ≈ 101.78°E 14.47°N + โหมดแยกประเภท

### B2 รอบต่อ: ไทล์พื้นที่เผาไหม้/เผาซ้ำซาก + bnHot + rpData ใน Worker (17 พ.ย. 69)

- profile ก่อนแก้ (CDP Profiler, ปีงบ 2568 ไม่รวมดงใหญ่ เปิดชั้นแล้วรอไทล์ครบ): ลูปวาดไทล์ใน addProtocol `burn` 1,574 ms (ตั้ง fillStyle ทุกแถว × ~43k แถวต่อไทล์ซูมไกล) · `bnHot` 402 ms (ถูกเรียกจาก bnStats ทุกครั้งที่เปิด) · `convertToBlob` 319 ms · ประกอบแถวจาก Worker ด้วย `Array.from` 190 ms · ตอนเปิดปีงบ 2570: `rpData` (bnLL/bnM ของ rep.json) ~620 ms
- **พิกเซลไทล์เท่าเดิมทุกแผ่น**: 234 แผ่น (burn: fy2569 ไม่รวม/รวมดงใหญ่/เน้นสีไม่พบจุดความร้อน, fy2568, c202603, fy2570 × ซูม 8/10/12/14/16 × 6 ตำแหน่ง · brep m=2/1/3 × ซูม 8/11/14) แฮช FNV ของ RGBA หลังถอด PNG ตรงกันทั้ง 234 (229 แผ่นมีรอย) · `rpMerge` เท่ากับ `rpData` เดิมทุกแถว (67,878 แถว, Node `deepStrictEqual` กับ rep.json จริง) · ตัวเลขไร่ในกล่อง (BNCUR/RPV) เท่าเดิม
- **long task (Chrome headless 390 px, เปิดชั้นแล้วรอจน `map.areTilesLoaded()` นิ่ง 1.5 วิ)** ค่าสูงสุด ms ก่อน → หลัง:
  | ขั้น | ก่อน | หลัง |
  |---|---|---|
  | เปิดพื้นที่เผาไหม้ (ปีงบ 2570 + หมายเหตุเผาซ้ำซาก) | 668 | 209 |
  | ปีงบ 2568 | **2,491** | 116 |
  | ปีงบ 2569 รวมดงใหญ่ | 1,127 | 122 |
  | เน้นสีรอยเผาที่ไม่พบจุดความร้อน | 787 | 187 |
  | ซูม 12 บริเวณรอยเผา | 926 | 258 |
  | เผาซ้ำซาก เปิด / ทุกพื้นที่ที่เคยไหม้ | 468 / 1,126 | 334 / 232 |
  · long task ที่เหลือ >200 ms **ไม่ใช่โค้ดพื้นที่เผาไหม้แล้ว** (profile หลังแก้: ไม่มี bn*/rp* ในอันดับต้น): MapLibre วาด WebGL ด้วย swiftshader (`texImage2D`, `drawElements`, `checkFramebufferStatus`, `createImageBitmap` …) และ **`obTick`/`obPos` ของโมดูลดาวเทียมรอบถัดไป** (สูงสุด 1,081 ms ตอนซูม 12) — นอกขอบเขต B2
  · เวลารวมต่อขั้นแกว่งมาก (ซูม 12: 10–19 วิ) เพราะรอไทล์แผนที่ฐานจากเน็ตด้วย · เวลาเรียก protocol ตรงรวม 234 แผ่น 59.6 → 64.5 วิ (ต่อคิว Worker ตัวเดียว + คัดลอกชั้นครั้งแรก) แต่ไม่ค้าง main thread
- check_site เพิ่ม (DESK ต่อจาก "รอตัวเลขพื้นที่เผาไหม้"): `BNTILE` — hs ของ Worker = `bnHot` เดิมกับสำเนาแถวทุกแถว และไทล์ Worker (`bnTileW`) = `bnTile0` ทั้งปกติและเน้นสี ซูม 9/12/15 × 3 ตำแหน่ง (แฮชพิกเซล) · เปิดพื้นที่เผาซ้ำซาก `RPTILE` — รอ RPV แล้วไทล์ `rpTileW` = `rpTile0` m=1/2 ซูม 9/13 · Worker วาดไม่ได้ (คืน null) = error · ผลลง `info.wj.bnTiles/rpTiles`
- `wj.test.js` เพิ่ม 3 เทสต์: `bnHotCalc` (ระยะ ≤1 กม./นอกช่วงวัน/ช่วงวันตามรอบแรก–ล่าสุดของแถว), `rpMerge` (นับปีงบจาก mask, เรียง c แบบคงลำดับ, b4, K=7/8, พิกัดตรงกับ bnMerge), `tlPut/tlTile` (เก็บ 8 ชั้น, tl-miss, tl-noc ใน Node) — การวาดจริงตรวจในเบราว์เซอร์เท่านั้น (Node ไม่มี OffscreenCanvas)
- ตรวจใน Browser pane (_site บน serve.js 8002, service worker รุ่นใหม่): `bnHotP` (Worker) = `bnHot` เดิมทุกแถว — ปีงบ 2568 43,613 แถว (มีจุดใกล้ 26,149 แถว = 11,309 ไร่), ปีงบ 2569 รวมดงใหญ่ 26,260 แถว (8,785 แถว = 3,840.75 ไร่), มี.ค. 69 4,534 แถว (802 ไร่ = ค่าเดิมในกล่อง) · เปิด/ปิดพื้นที่เผาไหม้และเผาซ้ำซากแล้ววิเคราะห์เขาใหญ่ทันที: คิว Worker ว่าง เสร็จใน 4.4 วิ (ไทล์ไม่ขวางงานภูมิประเทศ)
- **check_site แก้ (17 พ.ย. 69)**: ขั้นใน DESK/MOB ใช้เพดานคำตอบ CDP `STEP_TO` 180 วิ (เดิม 30 วิ เท่ากับทุกคำสั่ง) — ขั้นเขาใหญ่รอในหน้าได้ถึง 150 วิ แต่ CDP ตัดที่ 30 วิ รอบ _site หนึ่งรอบจึงล้ม "CDP timeout Runtime.evaluate" ตอน DEM จาก AWS โหลดช้า

- **check_site ขั้น "แตะสองครั้งที่กอง (D7 M4)"** (18 พ.ย. 69): หลังลิงก์มุมมอง D3 ก่อน F7 · 412×915 mobile + touch emulation · เปิดกองรายวันปีงบก่อน (`S.hcp='fyp'`) เลือกกอง ≥4 จุด วางกลางพื้นที่ที่เห็น (ซ่อน #orb) แล้วแตะจริง 2 ครั้งด้วย `Input.dispatchTouchEvent` → ต้องได้ `HCS.i` = กองนั้น · ไม่มีกอง/ถูกบัง = คำเตือน "ข้าม" · การแตะผ่าน CDP ให้ลำดับเหตุการณ์เหมือนมือถือจริง (ครั้งที่สองไม่มี click) — ใช้ทดสอบท่าทางนิ้วอื่นได้แบบเดียวกัน · **1 ธ.ค. 69**: วัดเวลาแตะจริงในหน้า (timeStamp ของ touchstart/touchend) ถ้าห่าง/กดค้างเกิน `HCTT` (เครื่องช้า CDP ส่งช้า — เบราว์เซอร์จริงก็ไม่นับเป็นแตะสองครั้ง) = แตะใหม่ ≤3 ครั้ง ครบแล้วยังช้า = คำเตือน "ข้าม" · ล้มจริง = ข้อความ error แนบเวลาแตะ + ลำดับเหตุการณ์ (touch/click/hcDbl/hcBurst/hcSpider/zoom) · info.m4 มี tries/gap/hold

## SYS หลังบ้าน (20 พ.ย. 69)

- check_site ขั้น `SYUI` (เดสก์ท็อปต่อจาก E3UI + มือถือ): ulApi/fetchT/GitHub จำลองทั้งหมด → แท็บภาพรวมระบบ (health มีค่า XSS, กราฟ, ไม่ล้นแนวนอน) · ตั้งค่าระบบ (ไม่มีตัวเลือกซ่อน hot, บันทึกส่งค่าถูก) · แถบประกาศ · syGate(rep) กับผู้ใช้ทั่วไป · คืนค่าเดิมใน finally
- **งบขนาด `_site/index.html` ใน `test/emb.test.js` ขยาย 1.65 → 1.70 MB** (SYS ทำให้ถึง 1.67 MB) ชั่วคราว → B1 เฟส 2 (20 พ.ย. 69) **กลับเป็น 1.65 MB** (วัดหลัง `splitLz` = 1.62 MB)

## B1 เฟส 2 โค้ดโหลดเมื่อใช้ (20 พ.ย. 69) → [data-blocks.md](data-blocks.md)

- `check_site` syntax: บล็อก `<script type="text/x-lazy">` (repo) + ไฟล์ `js/*.js` ตามดัชนี `#lzix` (_site — ไม่มีไฟล์/คอมไพล์ไม่ได้ = ไม่ผ่าน) · `--ci` fallback ดึงไฟล์ js/ ของฉบับบนเว็บด้วย
- `lint_html`: ตรวจบล็อก x-lazy และไฟล์ js/ ตาม `#lzix` (`node scripts/lint_html.js _site` รายงานไฟล์ `_site/js/adm.<sha8>.js` แยก; คีย์ base ใช้ `app` เหมือนเดิม)
- ขั้น `PMOPEN` (DESK — แทน `C('bPm')`) จำลองแผนที่หลักยังไม่พร้อม (getSource('dem') ว่าง 1.2 วิ เฉพาะที่ `pmMainOk` ถาม — ดู stack) แล้วกดปุ่ม → ต้องขึ้น toast รอ แล้วได้ `#pm-x` + `PMAP` ≤10 วิ (สตับ `pmOpen` → lz-pm) · ฟอร์ม F1 ใน DESK และขั้น F7 "แนบกับรายงาน F1" ใช้ `await vfForm(…)` (สตับคืน Promise — เดิมตรวจ DOM ทันทีหลังเรียก)
- ขั้น `E3UI` ไม่โหลดเอง — กด `ulAdmin('log')` ผ่านสตับแล้วตรวจว่า `ulALog` มา (`window.__ckLZ` = สถานะสตับ + ทางโหลด) · `SYUI` เริ่มด้วย `await lzJs('adm')` · เพิ่มบล็อก lazy ใหม่ = ขั้นที่ใช้โมดูลนั้นต้องผ่านสตับหรือ `await lzJs` ก่อนตรวจ typeof
- ขั้น `SKCK` (โมเดลควัน Lagrangian, 2 ธ.ค. 69): เครื่อง GitHub ดึง Open-Meteo ไม่ได้เป็นพัก ๆ (ล้ม "ไม่มีลม 925 hPa" 30 พ.ย.–2 ธ.ค.) → แอปใช้ `omGet` (HTTP ผิด/ไม่ตอบ = รอ 2.5 วิ ลองใหม่ 1 ครั้ง + `dbg`) ทั้งลมจุดใน `openDetail` และกริด `skGrid` · ถ้ายังไม่ได้ (`#d-wx` "ดึงสภาพอากาศไม่ได้" / `#sk-st` "ดึงลมพยากรณ์ไม่ได้") ขั้นนี้ตรวจแค่ว่ายังวาดทางควันด้วยลมผิวพื้น แล้วคืน "ข้าม: …" (= คำเตือน ไม่บล็อกการขึ้นเว็บ) · Open-Meteo ตอบแต่ไม่มี u9 ยังเป็น error
- 24 ธ.ค. 69: คำเตือน `map error layers.…`/`sources.…` ในคอนโซล (สไตล์แผนที่ผิดรูปแบบ — MapLibre ไม่ throw แค่ไม่สร้างชั้น) นับเป็น **ไม่ผ่าน** · ขั้น `TMARR` หลังกด "ลม (กรมอุตุฯ)" ต้องมีชั้น `tmd-a` · เอาขั้น "ปิดคำนวณ GEM-15" ออก (ปุ่มถูกถอดจากเว็บตั้งแต่ 20 ธ.ค. 69)
