> ส่วนหนึ่งของ [ui-modules.md](../ui-modules.md) (แยกเป็นไฟล์ละหัวข้อ 21 ธ.ค. 69 — เนื้อหาเดิมไม่ตัด)

## หน้าข้อมูลพื้นฐาน (#kb) ย้ายเป็นบล็อก `lz-kb` (13 ธ.ค. 69)

- หน้าแรกเหลือ 1.1 KB ก่อนชนงบ 1.60 MB → ย้ายโมดูล #kb ทั้งก้อน (IIFE ~130 KB) เป็น `<script type="text/x-lazy" id="lz-kb">` · หน้าแรกเหลือ 1.47 MB
- สตับ: `kbOpen` (lzCall) · `$('#bKnow').onclick` · `?kb=` → `lzJs('kb')` (บล็อกเปิดเองตาม KQ) · บล็อกตั้ง `window.kbOpen=kbOpen` ทับสตับ + `window.gzKB`
- ค้นหา (D4): แหล่งท่องเที่ยวแยกเป็นแหล่ง `tr` ใน `gzLoad` (`lzJs('kb')` → `gzTour`) ไม่อยู่ใน `gzGeo` แล้ว
- test/lazy.test.js: `iife()` ถือว่าชื่อในบล็อกที่ห่อ `(function(){ … })();` เป็นของท้องถิ่น (นับเฉพาะ `window.X=`)
