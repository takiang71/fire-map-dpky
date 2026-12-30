# ข้อควรระวัง: ชื่อชนกัน และบั๊กที่เคยเจอ

> รวบรวมจาก CLAUDE.md เดิม — ข้อในหัวข้อ "สรุป" เป็นสำเนาย่อ (ต้นฉบับยังอยู่ในไฟล์หมวดนั้น) ส่วนหัวข้อ "ต้นฉบับ" ย้ายมาทั้งบรรทัด
> ย้ายมาจาก CLAUDE.md เดิม (15 พ.ย. 69) โดยไม่ตัดข้อเท็จจริง — ดัชนีอยู่ที่ [CLAUDE.md](../../CLAUDE.md)

## สรุป — ชื่อที่ชนกันแล้ว (ห้ามใช้ซ้ำ)

| ชื่อที่ถูกใช้แล้ว | ของใคร | ทางที่ใช้แทน |
|---|---|---|
| `STM` | `let` สถานีวัดฝุ่น | สถานีไฟป่า = `window.FSM` |
| คลาส `.stm` | ป้ายสถานีวัดฝุ่น PM2.5 | สถานีไฟป่า = `.fsm` |
| คลาส `.fzg` `.fzs` `.fzr` `.fzk` `.fzl` `.fzt` `.fzw` `.fzq` | ชิ้นส่วนในแผ่นโหมดภาคสนาม (FZ) | **คลาสของ body ใช้ `fzon` `fzen` `fzx` `fzd` `fzn` `fzgd`** — 29 พ.ย. 69 เคยใช้ body `fzg` (กริด UTM) ชนกับ `.fzg` กริดปุ่ม → body เป็นกริด 2 คอลัมน์ ปุ่มทุกปุ่มมีกรอบ/สูงขึ้น เส้นกริดหายเมื่อเปิดแผ่น (test/field.test.js ตรวจ) · แก้ทีละหลายจุดด้วย split/join ให้ grep ทุกรูปแบบของข้อความ — `fzPos();fzHud()}` ไม่ตรงกับ `fzPos();fzHud();return}` ทำให้ทางปิดแผ่นตกหล่น (30 พ.ย. 69) |
| `PM` / `PMD` / `PMQ` | โหมดการ์ด / ข้อมูลฝุ่น / `let` ในโมดูลพิมพ์ (ชื่อซ้ำ = สคริปต์ทั้งก้อนล้ม) | พิมพ์แผนที่ = `PP`/`PPD`; ฝุ่นในแผงชั้นข้อมูล = `pq-*`/`A4Q` |
| id `pm-*` | โมดูลพิมพ์แผนที่ (`#pm-lg`, `#pm-t` …) | ห้ามใช้ในแผงชั้นข้อมูล |
| `HM` | โหมดแผนที่สถิติ | Himawari = `HIM*` |
| `WG` | ตารางลม | จปร. = `WWG` |
| `WLT` | Windy | เวลาเฟรมเส้นลม = `WFT0` |
| ชั้น `fx` | โมเดลไฟ | ชั้นการดับไฟ = `xt*`/`xtc*` |
| `fw-c` `fw-d` `fw-t`, คลาส `fwt` | CBI เดิม / กริดในแผงรายละเอียด | ชั้น FWI ใช้ `FW*`/`fw*` อื่น, ตารางรายงาน = `table.fwrt` |
| id `w-src` | ชิปตัวกรองแหล่งข้อมูลของการ์ด จปร. | กล่องที่มาข้อมูล = `#wa-dsrc` |
| `data-k` ภายใน `#hcard` | ถูกจับเป็นตัวกรองสถิติ `HF` → error | `data-xk/data-xv`, `data-ob` ฯลฯ |
| คลาส `mb` | `.mb{padding:14px 16px}` ของ modal | กล่องดาวเทียมมือถือ = `obm` |
| `.kb-ch svg{width:100%}` | กราฟในหน้าข้อมูลพื้นฐาน | ไอคอนใช้ `.kb-ch svg.kb-fi` |
| คีย์ขึ้นต้น `i` ใน `PP.E` | กล่องรูปภาพของผู้ใช้ | ตรวจด้วย `/^id/` |
| `fetchT` `FTO` `dbg` `DBG` `slowMsg` `dgCopy` `HSERR`, `window.__LOG` `window.__OLD`, id `dg-cp` `dg-tx` `oldb` | ตัวช่วยเครือข่าย/บันทึกข้อผิดพลาด (A2/A3) และกล่องเบราว์เซอร์เก่า (D8) — 15 พ.ย. 69 | `FT` = ชนิดป่า (ใช้อยู่ก่อน จึงตั้ง `FTO`) |
| `ULMAX` `ulBig` `ulLogAll` `ulALog` `ualDraw` `ualWhat` `UALA` `UALR` `UALK` `UA.lk` `UA.LG` id `ua-lk` `ua-lt` `data-a="lall"` · worker `TGRE` · check_site `E3UI` | E3 หลังบ้าน (บันทึกการใช้งาน/ออกทุกอุปกรณ์/8 MB) · A7 ลิงก์เชิญ Telegram — 17 พ.ย. 69 | — |
| `gz*` `GZ*` (`GZL` `GZX` `gzLg*` = Longdo, บล็อก `lz-gl`) id `gz` `gz-*` `bSr` ชั้น `gz-hl` · `vw*` `VW*` (`VWD` `VWB` `VWO` `VWS` `VWX` `VWT` `VWU`) id `vw-*` localStorage `fm-vw` · `window.gzKB` | ค้นหา (D4) / ลิงก์มุมมอง (D3), 16 พ.ย. 69 | — |
| `LVE` `lvGet` `lvTake` (ขอ live.json ล่วงหน้า) · `CVU` `CVUN` `cvU` `cvBm` โปรโตคอล `cvu://` · `rampTo` `surfPix` `SFM` `WXRGB` `wxPix` `cmPix` `kdPix` `ftLine` · `inFeat.b` `nf.c` · `respFill` ช่อง `rsF` บน source `resp` | ความเร็วหน้าเว็บ (24 ธ.ค. 69) → [perf.md](perf.md) | ภาพชั้นข้อมูล **ห้าม** `toDataURL`/`toBlob` ใช้ `cvU`/`cvBm` |
| `WJ` `wjLib` `wj*` เครื่องหมาย `/*WJ-LIB-BEGIN*/…END*/` · `HCJ` `hcFin` `hcSel` · `TR.job` `trJob` `trAbort` · `TL` `TLG` `tl*` (`tlPut` `tlTile` `tlPack` `tlTry`) `bnHotP` `bnHsPts` `BNHQ` `bnTile0` `bnTileW` `rpTile0` `rpTileW` `WJ.drop` `WJ.gen` | Web Worker งานหนัก (B2, 17 พ.ย. 69) — ฟังก์ชันใน wjLib ชื่อซ้ำกับของแอป (`hcLink` `hcHull` `trSA` `trHorn` `trElev` `trContours` `bnLL` `bnM` `trX`…) | สคริปต์ที่ค้น/แก้ index.html ด้วย indexOf/split ต้องเริ่มค้น**หลัง** `/*WJ-LIB-END*/` (เคยตัดโค้ดช่วงกว้างเพราะเจอ `function trSA(` ในบล็อก lib ก่อน) |
| `TK` `TKDB` `TKC` `TKI` `TKA` `TKV` `TKN` `tk*` (`tkOk` `tkDP` `tkFix` `tkBar` `tkPos` `tkGpx` `tkPack` `tkView` `tkLenV` …) · id `tk` `tk-*` · source `tks` `tkv` ชั้น `tk-c` `tk-l` `tk-v` · IndexedDB `fm-tk` · localStorage `fm-tki` · `locOn` `LOC.q` `UL.rd` · เครื่องหมาย `/*TK-PURE-BEGIN*/…END*/` | F7 บันทึกเส้นทาง (18 พ.ย. 69) | ระวัง prefix `tr` = ภูมิประเทศ (อย่าใช้ `trk*` ในหน้าเว็บ; ช่องรายงาน `trk` อยู่ใน body/Worker เท่านั้น) |
| `BAI` `BAQ` `BAM` `BAK` `BAF` `BAV` `BA_BASE` `ba*` (`baDetail` `baOpen` `baList` `baView` `baFx` …) · id/คลาส `ba-*` | ภาพก่อน/หลังไฟ Sentinel-2 (ui-modules.md) | — |
| `WQJ` `WQC` `WQS` `WQT` `WQP` `wq*` · `S.wqd` · id/ชั้น `wq-*` | แหล่งน้ำในป่า (data-sources.md) | — |
| `KQS` `KQC0` `KQMV` `KQW` `KQWN` `KQCL` `kq*` · id/คลาส `kq-*` · localStorage `fm-kq` | ติดตามกองไฟ → [ui/43-kq.md](ui/43-kq.md) | — |
| `NPS` `NPG` `NPN` `NPKX` `NPKY` `NPC` `NPM` `NPE` `NPL` `np*` · `PB.tab` `pbTab` `npOff` · id/ชั้น `np-*` `#pb-tb` · คลาส `npl` `npt` `npt1` `npn` `npo` `npk` `nph` | แท็บบริเวณที่มักเกิดไฟ/วันถัดไป → [ui/44-np.md](ui/44-np.md) | `NPRK` = รหัสอุทยานฯ ใน geo |
| `lzJs` `lzCall` `LZN` (`lzJs.c` แคช) · id `lz-*` (บล็อก `text/x-lazy`) `lzix` (ดัชนี _site) · โฟลเดอร์ `_site/js/` | B1 เฟส 2 โค้ดโหลดเมื่อใช้ (data-blocks.md) | — |
| `SQD` `SQV` `SQCO` `sqd*` · id `sqd` `sqd-*` · คลาส `sqm` · source `sqs` ชั้น `sq-*` · localStorage `fm-sqd` · `?sq=` | ติดตามทีม → [ui/41-sqd.md](ui/41-sqd.md) | — |
| `QCH` `QCV` `QCS` `QCTEL` `qch*` `qcE` `qcI` `qcK` `qcUtm` `qcNm` `qcSee` `qcMax` `qcImg` `qcPut` · id `qc-*` · คลาส `qcp` `qcm` `qsw` `qst` `qqk` `qdt` `qpr` `qmg` · body `qcd` `qcv` `qco` · `window.qcW/qcLd/acK` · localStorage `fm-qch` | แชทศูนย์ → [ui/42-qch.md](ui/42-qch.md) | คลาสสั้น `sw st ch dt pr g` เคยชนสไตล์กลาง |
| `AP` `APF` (window) · คลาส `ap-native` บน <html> · โฟลเดอร์ `app/` (`app/src/ap.js` `app/vendor/` `app/www/`) | แอป Android (3 ธ.ค. 69) → [android-app.md](android-app.md) | `APF` = จุดเกาะใน `fetchT` — อย่าตั้งชื่อ global นี้ในเว็บ (เว็บต้องไม่มี APF) · `pwa` เป็นของ PWA ไม่ใช่แอป |

ทุกโมดูลใหม่ตั้ง prefix เฉพาะ 2–3 ตัวอักษร และค้นด้วย grep ก่อนตั้งชื่อ

- **คัดลอกสไตล์แผนที่หลัก (`map.getStyle()`) ต้องรอสไตล์โหลดเสร็จ** — เพิ่งเปิดหน้า/เพิ่งสลับแผนที่ฐาน MapLibre 4.7 โยน "Cannot convert undefined or null to object" (พบ 20 พ.ย. 69 ที่พิมพ์แผนที่ — `pmMainOk`) · ตรวจด้วย `getSource('dem')` + try
- **บล็อกโหลดเมื่อใช้ `lz-<n>` (B1 เฟส 2 — มี pm/adm/vf/fd)**: สตับ (`pmOpen` `ulAdmin` `vfForm` `vfDel` `vfXlsx` `fdForm`) คืน Promise เสมอ — ผู้เรียกที่ตรวจ DOM/ค่าทันทีหลังเรียกต้อง `await` · โค้ดหลัก**และบล็อกอื่น**ห้ามอ้างชื่อที่อยู่ในบล็อกตรง ๆ (ยังไม่ได้โหลด → ReferenceError ตอนกด) — ใช้สตับ `function X(...a){return lzCall('<n>','X',a)}` หรือ `await lzJs('<n>')` · บล็อกห้ามประกาศ const/let ชื่อที่โค้ดหลักมี · test/lazy.test.js ตรวจทั้งสองข้อ

## สรุป — บั๊ก/กับดักที่เคยเจอ

- **Web Worker (B2, 17 พ.ย. 69)**: โค้ดใน `wjLib()` ต้องเป็นฟังก์ชันบริสุทธิ์ — ห้ามอ้าง DOM/map/S/localStorage/fetchT/ตัวแปรของแอป (รันจาก `wjLib.toString()` ใน Worker; test/wj.test.js ตรวจด้วย regex) · ผลลัพธ์ที่มี typed array ใส่ `__t` = buffer ที่โอน (buffer เดียวห้ามซ้ำ) · อาร์กิวเมนต์ที่โอนไปแล้วใช้ต่อไม่ได้ จึงส่งผ่าน `WJ.job(fn, mk)` ที่ `mk()` สร้างใหม่ได้เมื่อต้องรันซ้ำบน main thread (Worker ตาย) · `trContours` ของ lib ต้องได้ `ar` ใน G (ใช้คำนวณ el) · แผ่น DEM ใน DEMC ห้ามโอนตรง (ใช้ที่อื่น) ให้ `slice()` ก่อน · กล่องผลต้องรอ "กำลังคำนวณ…" หายก่อนอ่านตัวเลข (check_site) · แถวพื้นที่เผาไหม้/เผาซ้ำซาก `o.q`/`o.bb` เป็น **view ของ typed array** (ไม่ใช่ Array) — อ่านด้วยดัชนีได้ ห้ามใช้ .map/.concat/JSON แล้วคาดว่าได้ Array · `o.hs` มีค่าหลัง `await bnHotP(D)` (โค้ดใหม่ที่ใช้ hs ใน async ให้รอก่อน) · ไทล์ที่วาดใน Worker ต้องคงลำดับแถวและสูตร bnPaint เดิม (check_site เทียบพิกเซลกับ bnTile0/rpTile0)

- **เรียกเครือข่ายใน index.html ใช้ `fetchT(url, opt, FTO.main|tile|big|aux)` เท่านั้น** (A2, 15 พ.ย. 69 — เดิม fetch 40 แห่งมี timeout แห่งเดียว เน็ตช้าในป่า = ค้างไม่มีกำหนด) · เกินเวลา = `TimeoutError` → จุดที่ผู้ใช้รอผลใช้ `toast(slowMsg(e,'ข้อความเดิม'))` ("ต้นทางตอบช้า ลองใหม่") · `test/net.test.js` ล้มถ้ามี `fetch(` ตรงนอก fetchT · ไฟล์ใหญ่ (admin 2 MB, prov 1 MB, ftype, gfs_vr, cams_grid, burn) = `FTO.big` 60 วิ เพราะ AbortSignal.timeout นับรวมเวลาอ่าน body
- **catch ในเส้นทางโหลดข้อมูลห้ามว่าง** ใช้ `catch(e){dbg('ชื่อ',e)}` / `.catch(e=>dbg('ชื่อ',e))` (A3) — guard DOM/ลำดับโหลด (`try{LX()}catch(e){}` ใน apply/setup, localStorage) ปล่อยว่างได้ เพราะ error ที่คาดไว้จะท่วม `__LOG` · fetchT บันทึกความล้มเหลวของเครือข่ายเองแล้ว (ไม่บันทึกเมื่อผู้เรียกยกเลิกด้วย signal ของตัวเอง)
- **สคริปต์แรกใน `<head>` (D8) ต้องเป็น ES5 ล้วน** — ห้าม `=>` `let/const` template `?.` `??` (เทสต์ net ตรวจ) · ถ้าเพิ่มความสามารถใหม่ที่รุ่นต่ำสุด (Chrome 98 / Safari 16.4 / Firefox 113) ไม่มี ให้เพิ่มการตรวจในสคริปต์นั้น + แก้รุ่นในคู่มือ #m-browser

- หมายเหตุ `//` ท้ายบรรทัดที่มีโค้ดต่อ กลืนโค้ด (เคยทำ `let WYK` หาย, กรอบแผนที่พิมพ์ไม่ปรับขนาด) — `node --check` ไม่จับ → ใช้ `/* */`
- แก้ index.html ด้วย `String.replace` ใน Node: `$$`/`$&` ถูกตีความ → ใช้ `split(a).join(b)`
- มีสตริง `</body>` ในโมดูลพิมพ์แผนที่ → แทรกโค้ดก่อน `</body>` ต้องใช้ `lastIndexOf`
- `let` ชื่อซ้ำข้ามบล็อก `<script>` = ทั้งบล็อกไม่ทำงาน
- **`const`/`let` ระดับบนสุดไม่อยู่บน `window`** — `window.LOC`/`window.CUR` เป็น undefined เสมอ (เคยทำให้ฟอร์ม F1 ไม่ใส่พิกัดจากตำแหน่งของฉัน และกล่องผลตรวจสอบไม่วาดใหม่หลังบันทึก — แก้ 18 พ.ย. 69) → อ้างข้ามบล็อกด้วย `typeof X!=='undefined'&&X`
- `setup()` อาจทำงานก่อนสคริปต์ท้ายไฟล์ และ `isStyleLoaded()` เป็น false ระหว่างไทล์โหลด → อย่าใช้ตัดสิน ใช้ `map.getSource('dem')` และเรียกสร้างชั้นซ้ำท้ายสคริปต์ (`msLayers`, `obTick`)
- `apply()` ถูกเรียกก่อนสไตล์โหลด → `(map.getStyle()||{})` + `try` รอบ setTerrain · สลับแผนที่ฐานต้องคง `setStyle(...,{diff:false})`
- `fitBounds` ภายในเหตุการณ์ dblclick ต้อง `setTimeout` · เมื่อผู้ใช้ตั้งลดการเคลื่อนไหว `dur()=0` moveend ยิงทันที → ผูก `once('moveend')` ก่อนเรียก fitBounds/easeTo
- SVGElement ไม่มี property `hidden` → ครอบด้วย div (`#mcross`)
- กฎ `[hidden]{display:none!important}` ทั้งหน้า → แผงที่เลื่อนเข้า-ออกต้อง `!important` (`#ulm[hidden]`, `#hlg[hidden],#hlg.px`)
- Chrome มือถือ vh > innerHeight ตอนแถบที่อยู่แสดง → วัดตำแหน่งจริง ห้ามคิดจาก innerHeight×สัดส่วน
- `scrollIntoView` หยุดการเลื่อนแบบนุ่มของหน้า (คู่มือ) → ตั้ง scrollTop เอง
- ป๊อปอัป MapLibre โฟกัสลิงก์นอกจอ → `focusAfterOpen:false`
- Browser pane ที่ถูกซ่อนไม่วาดเฟรม/ไม่เดิน rAF → ตรวจภาพด้วย Chrome headless · headless ไม่เดิน transition ถ้าไม่มีเฟรม → ใช้ prefers-reduced-motion
- LINE Flex: สีต้อง `#RRGGBB`/`#RRGGBBAA` เท่านั้น · span ไม่สืบทอด size · เพดาน 50 KB นับเป็นไบต์ UTF-8
- `notify.json` `log` เรียงใหม่สุดก่อน (อ่าน `slice(0,n)`)
- GitHub Pages อาจค้างรุ่นเก่า → สถานะอ่านจาก branch `state` (`scripts/lib/state.js`)
- GitHub API ไม่ล็อกอิน 60 ครั้ง/ชม. — อย่าวนถามสถานะ run
- API ต้นทางตอบทั้งประเทศ 0 จุด = ขัดข้อง ห้ามลบข้อมูลเดิม
- Excel ดับไฟ: หัวคอลัมน์ "ปี" ชน "ปีงบประมาณ"
- Python `round` ปัดครึ่งเข้าเลขคู่ (`pyRound`) — ตอนแปลงสคริปต์ .py เป็น JS
- สคริปต์ PowerShell 5.1 ที่มีภาษาไทยต้องบันทึก UTF-8 มี BOM
- ตัวรันคำสั่งของ Claude อยู่ใน sandbox: ไฟล์นอกโฟลเดอร์โปรเจกต์ งานตั้งเวลาของ Windows มองไม่เห็น
- VR: ค่าสูงสุดของวันต้องเป็นสูงสุดของค่ารายชั่วโมงที่จุด — ห้ามกลับไปใช้ `gvField('max')`
- ห้ามปลอม User-Agent เพื่อเลี่ยงการกันบอตของต้นทาง (TFDRS)

## ต้นฉบับ

- ระวัง: แก้ index.html ด้วย `String.replace` ใน Node — ข้อความแทนที่ที่มี `$$` / `$&` จะถูกตีความเป็นรูปแบบพิเศษ (เคยทำ `$$(` กลายเป็น `$(`) ใช้ `split(a).join(b)` แทน
- `apply()` ถูกเรียกก่อนสไตล์โหลด: ใช้ `(map.getStyle()||{})` และ try รอบ setTerrain (เคย throw จนบรรทัดตั้ง setInterval รีเฟรชไม่ทำงาน)
- แผนที่: `setup()` สร้างเลเยอร์ทั้งหมด (เรียกใน `style.load` และ `styledata` guard), `apply()`, สลับแผนที่ฐานด้วย `setStyle(...,{diff:false})` — **ห้ามเอา diff:false ออก** ไม่งั้นเลเยอร์หายเมื่อสลับฐาน
- คลาส `.stm` เป็นของป้ายสถานีวัดฝุ่น PM2.5 (คนละอันกับสถานีไฟป่า `.fsm`)

- **E1 integrity (16 พ.ย. 69)**: MapLibre js/css + ตัวโหลด xlsx/proj4 มี `integrity="sha384-…"` + `crossorigin="anonymous"` — เปลี่ยนรุ่น/URL ต้องคำนวณใหม่จากไฟล์จริง (`curl -sS URL | openssl dgst -sha384 -binary | base64` หรือ Node crypto) และเทียบกับ sha512 ที่ `https://api.cdnjs.com/libraries/<ชื่อ>/<รุ่น>?fields=sri` · ผิด = เบราว์เซอร์ไม่รันไฟล์ → `fail('โหลดไลบรารีแผนที่…')` · CSS ของ MapLibre บนเว็บจริงฝังจาก `app/vendor/` (25 ธ.ค. 69 `build_site.inlCss`) — เปลี่ยนรุ่นต้องเปลี่ยนไฟล์นั้นด้วย แฮชไม่ตรง = ไม่ฝัง (คำเตือนใน log จอแรกช้ากลับ) · `test/csp.test.js` ล็อกรุ่น 4.7.1 (ยังไม่อัปเกรด — ต้องตรวจ setTerrain/addProtocol/cooperativeGestures ก่อน) · `mlFast` (25 ธ.ค. 69) พึ่งโครงภายในของ 4.7.1 — เปลี่ยนรุ่นแล้ว `test/mlfast.test.js` ไม่ผ่าน = อ่านตัวตรวจสไตล์ของรุ่นใหม่ก่อน
- **E2 CSP แบบรายงานอย่างเดียว**: `<meta http-equiv="Content-Security-Policy-Report-Only">` ไม่มีผล (มาตรฐานห้าม — เบราว์เซอร์เพิกเฉย) และ Pages ตั้ง header ไม่ได้ → ส่งเป็น header จาก `sw.js` (หน้าแรกที่ service worker ส่ง = ตั้งแต่ครั้งที่ 2 ที่เปิดเว็บ) + serve.js + check_site · นโยบายอยู่ที่ `scripts/lib/csp.js` ที่เดียว · **เพิ่มโดเมนภายนอกใหม่ใน index.html → csp.test.js ตรวจจาก grep ว่าอยู่ในนโยบาย** (โดเมนที่ประกอบในโค้ด เช่น `mt${i}.google.com` ต้องเพิ่มใน `EXTRA`) · ห้ามเปลี่ยนเป็น Content-Security-Policy (บังคับ) จนกว่าผู้ใช้อนุมัติหลังดู violation
- **E2 innerHTML**: ค่าจากภายนอก (API, ไฟล์ผู้ใช้, เซิร์ฟเวอร์) ต้องผ่าน `esc()` เสมอ · `node scripts/lint_html.js` บอกจุดใหม่ (check_site เตือน) — อย่าใช้ `--update-base` ปิดคำเตือนของค่าภายนอก
- **ห้ามใส่ `padding` ใน flyTo/easeTo/jumpTo** (ยกเว้นตั้งเป็น 0): MapLibre เก็บค่าค้างใน transform แล้ว `fitBounds({padding})` บวกซ้ำ → ปุ่มโฮมมือถือไม่ทำงาน (ที่ไม่พอ) / เดสก์ท็อปซูมออกเกิน หลังกดตำแหน่งของฉันหรือเปิดรายละเอียดจุด (ผู้ใช้แจ้ง 18 พ.ย. 69) — ใช้ `offset:padOff(pad)` แทน · `fitHome` รีเซ็ต padding ค้างกันไว้อีกชั้น · **flyTo/easeTo ที่ใช้ `offset` ต้องใส่ `essential:true`** — ผู้ใช้ตั้งลดการเคลื่อนไหว MapLibre แปลงเป็น jumpTo แล้วทิ้ง offset (`dur()` ให้ระยะเวลา 0 อยู่แล้ว)
- **index ของชั้นข้อมูลเก่าจากแคช SW หลังข้อมูลเปลี่ยน** (ผู้ใช้แจ้ง 19 พ.ย. 69: ความสูงเรือนยอดในพื้นที่ จปร. ขึ้นเป็นบล็อก ขาดบางไทล์): `sw.js` ให้ `data/**.json` แบบ stale-while-revalidate (คีย์ไม่รวม query) → เปิดครั้งแรกหลัง deploy ได้ `index.json` รุ่นเก่า ไทล์ที่เพิ่งเพิ่มไม่อยู่ใน rows จึงไม่วาด · แก้: ftLoad / chLoad / d15Load / fuIndex / bnIndex ส่ง `{cache:'no-cache'}` (SW = เครือข่ายก่อน ถอยแคชเมื่อออฟไลน์ · เบราว์เซอร์ตรวจ ETag ได้ 304) + ไทล์ chm `?v=ix.ver` (build_chm15 เขียน `ver`) ไทล์ fuel `?v=bnHash(upd+sig)` · index/ไฟล์ข้อมูลใหม่ที่ไทล์อ้างอิง ต้องโหลดแบบ no-cache เสมอ
- **ห้ามอ่านค่าข้อมูลจากไทล์ PNG ผ่าน canvas `getImageData`** (ผู้ใช้แจ้ง 26 พ.ย. 69: iPad ชั้นความสูงเรือนยอดเป็นจุดสีเข้มทั่วไทล์นอกแนวเขต): Safari (iOS/iPadOS — Advanced Fingerprinting Protection) ใส่สัญญาณรบกวนในค่าที่อ่านจาก canvas → ค่า 255 (ไม่มีข้อมูล) เพี้ยนเป็น 254 ฯลฯ กลายเป็นชั้น ≥30 ม. · Chrome บนเครื่องไม่เป็นจึงตรวจไม่เจอ · แก้: `pngRaw(ab)` ถอด PNG 8 บิต (เทา/RGB/RGBA ไม่สลับแถว) เองด้วย `DecompressionStream('deflate')` ใช้ใน `chPx` (เรือนยอด) และ `demRaw`/`demTile` (ความลาดชัน/ภูมิประเทศ/โปรไฟล์ — Terrarium RGB ทั้ง data/dem15 และ AWS) · โค้ดใหม่ที่ต้องอ่าน "ค่า" จากไทล์ให้ใช้ pngRaw · ยังเหลือ: ตัวถอด raster-dem ภายใน MapLibre (ภูมิประเทศ 3 มิติ) ใช้ canvas ของมันเอง แก้จากแอปไม่ได้ (ไม่ได้ตรวจบน iPad)
- **check_site ล้มเพราะ Open-Meteo ตอบ 429 (6 ธ.ค. 69)**: เครื่อง GitHub Actions ใช้ IP ร่วมกัน → Open-Meteo จำกัดอัตราเป็นพัก ๆ (`skGrid` → "ดึงลมพยากรณ์ไม่ได้ (HTTP 429)") = ต้นทาง ไม่ใช่โค้ดพัง แต่ขั้นมือถือ `SKMOB` (lz-sk) เคยนับเป็น error → หน้าเว็บไม่ขึ้นฉบับใหม่ · แก้: `SKMOB` ล้าง `#sk-st` ก่อนกด 24 ชม. (กันข้อความเก่าค้าง) แล้วถ้าขึ้น "ดึงลมพยากรณ์ไม่ได้" → ปิดสวิตช์ คืน `SKM` แล้วคืน `'ข้าม: …'` (= คำเตือน) แบบเดียวกับ `SKCK` (เดสก์ท็อป, 2 ธ.ค. 69) · **ขั้นใหม่ใน check_site ที่พึ่ง API ภายนอก (Open-Meteo ฯลฯ) ต้องแยก "ต้นทางไม่ตอบ" ออกจาก "โค้ดพัง"** — ต้นทางไม่ตอบ = คืน `'ข้าม: …'` ส่วนดึงได้แต่ไม่วาด/ผิดเกณฑ์ = `'error: …'` เหมือนเดิม · ดูว่ารอบไหนข้ามได้จากหัวข้อ "คำเตือน:" ใน log ขั้น check site (อ่าน log ต้องล็อกอิน GitHub) · ตรวจทุกขั้นพร้อมกันด้วย `CK_NO_OM=1 node scripts/check_site.js` → [testing.md](testing.md) (6 ธ.ค. 69 ผ่าน: ข้ามแค่ SKCK/SKMOB ขั้นอื่นทนได้อยู่แล้ว)
- **ย้ายโฟลเดอร์โปรเจกต์ (6 ธ.ค. 69: `D:\งานไฟป่า-เกรียงไกร\Ai\Claude\fire-map-project` → `D:\Ai\Claude\fire-map-project`)**: คัดลอกด้วย robocopy `/DCOPY:DAT` แล้วโฟลเดอร์ติดแอตทริบิวต์ ReadOnly มาด้วย (9,497 โฟลเดอร์) → Gradle ล้ม `packageDebugResources` "Failed to delete some children" · แก้: ล้าง ReadOnly ของทุกโฟลเดอร์ (`$_.Attributes -band -bnot ReadOnly`) แล้ว build ผ่าน · ย้ายครั้งหน้าใช้ `/DCOPY:DT` (ไม่คัดลอกแอตทริบิวต์) · ต้องแก้ตามด้วย: Task Scheduler "fire-map FWI" (Arguments + WorkingDirectory) และโฟลเดอร์หน่วยความจำของ Claude (`~/.claude/projects/<พาธ>`) · พาธใหม่ไม่มีอักษรไทยแล้ว `subst` ใน app_apk.js ไม่จำเป็นแต่ยังใช้ได้ (debug build ผ่าน 120.4 MB)

- **13 ธ.ค. 69: `split(a).join(b)` ทั้งไฟล์ตอนเปลี่ยนชื่อในบล็อกใหม่ ไปโดนบล็อกอื่นด้วย** — เปลี่ยน `ndPL(P)` → `pfPL(P)` สำหรับ lz-pf แต่ไปแก้ lz-nd ด้วย (กล่องชั้น NDMI ว่าง "ndApply: pfPL is not defined" ขึ้นเว็บ ~1 ชม.) · test/lazy.test.js ไม่จับ (ตรวจแค่การอ้างชื่อข้ามบล็อกทางเดียว) · แก้เฉพาะในช่วง `indexOf('id="lz-<n>"')`…`</script>` แล้วนับว่าเหลือนอกบล็อกเป็น 0 · check_site คำเตือน "รอข้อมูล NDMI … ไม่ขึ้น" ข้อความว่าง = อาการนี้
- **คลาส `md` = ฉากหลังป๊อปอัป (`.md{position:fixed;inset:0}`) ห้ามใช้เป็นคลาสระดับสี** (16 ธ.ค. 69): ป้าย "เมฆ 20–49%" ในแผงดาวเทียมใช้ `vcc md` จึงขยายคลุมทั้งแผง (ทั้งโหมดสว่าง/มืด) → เปลี่ยนเป็น `vmd`

- **`process.exit()` ทันทีหลัง fetch บน Windows** (18 ธ.ค. 69): Node ล้ม "Assertion failed … async.c" ทับข้อความจริง → ใช้ `process.exitCode=1` แล้วปล่อยให้จบเอง
- **ต่อ HTTPS ได้จากเชลล์ของ Claude แต่ Task Scheduler ไม่ได้** (18 ธ.ค. 69): เชลล์มี `NODE_USE_SYSTEM_CA=1` → ทดสอบสคริปต์ดึงข้อมูลด้วย `env -u NODE_USE_SYSTEM_CA node …`
- **ชั้นใน lz-* ที่เปิดจากลิงก์ `?v=` ไม่ขึ้น** (19 ธ.ค. 69): `apply()`/`setup()` เรียกสตับก่อน HTML อ่านถึงบล็อก/`#lzix` → "ไม่มีโค้ด rw" · แก้ที่ `lzJs` ให้รอ `DOMContentLoaded` เมื่อ `readyState==='loading'` และยังหาไม่พบ

## ไอคอนบนแผนที่สร้างเมื่อใช้ (`IMGF`/`imgLazy`/`imgMiss`, 22 ธ.ค. 69)

- ไอคอนของแอป (`f-*` `f3-*` `hc-*` `ul-pin(d)` `ul-s-*` `ob-*` `vf-*`) **ห้าม `addImage` ตรงใน setup** — ลงทะเบียน `imgLazy(id,()=>[ภาพ,{pixelRatio,sdf}])` แล้ว `styleimagemissing` จะสร้างครั้งแรกที่ชั้นข้อมูลขอ (แคชใน `IMGF[id].v`) · เดิมสร้างทุกไอคอนตอนเปิดหน้า ~1.2 วิบนมือถือจำลอง (`ulSdf` หนักสุด)
- โค้ดที่ต้องการภาพทันที (ไม่ผ่านชั้นข้อมูล) เรียก `imgMiss(map,id)` · แผนที่พิมพ์ `pmImgMiss` เรียก `imgMiss` ก่อนคัดลอกจาก `map.style` · `map.hasImage(id)` จะเป็น false จนกว่าจะถูกขอ
- **`["zoom"]` ต้องอยู่ใน `interpolate`/`step` ชั้นนอกสุดเท่านั้น** (24 ธ.ค. 69): `icon-size` ของลูกศรลม `tmd-a` เขียน `['*',sz,['interpolate',…zoom…]]` → ชั้นไม่ถูกสร้างเงียบ ๆ · เขียนให้คูณในค่าของแต่ละช่วงซูมแทน `['interpolate',['linear'],['zoom'],5,['*',sz,.8],…]`

## GitHub Pages และไฟล์แยก (25 ธ.ค. 69)

- **ไฟล์โค้ดไฟล์เดียวโหลดไม่สำเร็จ = หน้าเว็บตาย** ("$ is not defined" ×3, หน้ารอโหลดหายเองใน 8 วิ เหลือหน้าที่กดอะไรไม่ได้) — เจอบนเว็บจริงครั้งเดียวหลัง deploy ใหม่ (ลองซ้ำ 87 ครั้งไม่เกิด) · สาเหตุหนึ่งที่ยืนยันได้: index.html ฉบับเก่าจาก CDN ชี้ไฟล์ที่ถูกลบแล้ว → เก็บไฟล์รุ่นก่อนไว้ 12 ชม. (`keep_assets.js`) + ตัวโหลดกู้เอง (`redo` ใน `EMB_LOADER`) · ทดสอบด้วยการตัดเน็ต/503/404/ลบแคชรายไฟล์ใน Chrome จริงแล้ว
- **ทุก deploy เปลี่ยน `ETag`/`Last-Modified` ของทุกไฟล์** แม้เนื้อหาเดิม → อย่าหวัง 304 · **CDN ไม่นับ query** (`?t=สุ่ม` ยังได้ของในแคช) · **หลัง deploy CDN ยังตอบฉบับเก่าได้ถึง ~10 นาที** (คำตอบ gzip เก่า ขณะที่ `curl` ธรรมดาได้ฉบับใหม่ → ตรวจของจริงต้องส่ง `Accept-Encoding: gzip`) → อย่าเทียบสองไฟล์ว่าเป็นรอบเดียวกัน และอย่าให้สคริปต์ใน Actions ตัดสินใจจากไฟล์บนเว็บ ใช้ branch state
- **โค้ดที่ค้นหาหมายเหตุในหน้าเว็บที่เผยแพร่** (สคริปต์ตรวจ/ดึงบล็อกจาก `_site`): หมายเหตุถูกตัดแล้ว เหลือเฉพาะเครื่องหมายคำเดียว `/*XX-BEGIN*/` → เทียบกับซอร์สต้องผ่าน `stripJs` ก่อน (ดู `orbLib` ใน check_site.js)

## เปลี่ยน URL ไทล์ raster ต้องผ่าน `srcTile(s,u)` (27 ธ.ค. 69)

- MapLibre 4.7.1 `setTiles` ใส่ค่าลง `source.tiles` ใน**เฟรมถัดไป** (`loadTileJson` → `frameAsync`) — โค้ดเดิม `if(s.tiles[0]!==u)s.setTiles([u])` ใน burn/brep/fuel/ndmi/lsmr จึงข้ามคำสั่งหลังเมื่อสลับเร็ว ก→ข→ก แผนที่ค้างที่ ข · `srcTile` เทียบกับ `s.serialize().tiles` (ค่าที่สั่งล่าสุด)
- ตัวตรวจที่อ่าน `getSource(..).tiles` ต้อง**รอ** ไม่อ่านทันที: `BZKP` เคยล้มบน Actions ทั้งสองรอบ ทั้งที่ในเครื่องผ่าน → หน้าเว็บฉบับใหม่ไม่ขึ้น (ผลอยู่ branch `check`)
- เทสต์ที่ห้ามมีชื่อผู้ใช้ทดสอบ (`fa1` ฯลฯ) ใน JSON ต้องใช้ `\b` หรือเครื่องหมายคำพูด: รหัสจาก `rid()` เป็นเลขฐานสิบหก บังเอิญมี `fa1` ได้ ~3% → 30 ธ.ค. 69 ชุดทดสอบล้มบน Actions, health แจ้ง `ci` และหน้าเว็บฉบับใหม่ช้าไปหนึ่งรอบ
