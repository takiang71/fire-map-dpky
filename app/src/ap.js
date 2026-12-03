/* โมดูลแอป Android (prefix AP) — scripts/build_app.js แทรกไฟล์นี้ก่อน </head> ของ app/www/index.html เท่านั้น (เว็บบน Pages ไม่มีไฟล์นี้)
   แผน: docs/android-app-plan.md · ทำงานเฉพาะเมื่อรันใน Capacitor (window.Capacitor.isNativePlatform()) — เปิด app/www ในเบราว์เซอร์ = ไม่ทำอะไร
   เฟส 1 (3 ธ.ค. 69): ประกาศ window.AP {native, build} เท่านั้น
   ยังไม่ทำ: window.APF (ออนไลน์ก่อน ถอยมาใช้สำเนา — เฟส 5; fetchT ใน index.html เรียก APF ถ้ามี) · shim ดาวน์โหลด/พิมพ์/ตำแหน่ง/แชร์/ปุ่ม Back (เฟส 4)
   กติกา: ห้ามใส่หมายเหตุ // ท้ายบรรทัดที่มีโค้ด · ข้อความบนจอเป็นภาษาไทย */
(function () {
  var C = window.Capacitor, native = !!(C && C.isNativePlatform && C.isNativePlatform());
  window.AP = { native: native, build: '__AP_BUILD__' };
  if (!native) return;
  document.documentElement.classList.add('ap-native');
})();
