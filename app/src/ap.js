/* โมดูลแอป Android (prefix AP) — scripts/build_app.js แทรกไฟล์นี้ก่อน </head> ของ app/www/index.html เท่านั้น (เว็บบน Pages ไม่มีไฟล์นี้)
   แผน: docs/android-app-plan.md · รายละเอียด: docs/arch/android-app.md · ทำงานเฉพาะเมื่อรันใน Capacitor — เปิด app/www ในเบราว์เซอร์ = ไม่ทำอะไร
   เฟส 1: window.AP {native, build}
   เฟส 4 (3 ธ.ค. 69) ครอบ Web API ที่ WebView ของ Android ไม่มี (ตรวจใน emulator Android 17 / WebView 145):
     - ดาวน์โหลด <a download> (a.click() ของโค้ดเว็บ + แตะลิงก์จริง) → บันทึก Documents/FireMapDPKY/<ชื่อ> (ไม่ได้ = แคชของแอป) แล้วเปิดแผ่นแชร์
     - navigator.share / canShare (WebView ไม่มี) → ปลั๊กอิน Share (ไฟล์เขียนลงแคชก่อน)
     - window.print() → ปลั๊กอิน Print (Java ในแอป) · iframe.contentWindow.print() (พิมพ์แผนที่) → Print.printHtml (แปลงภาพ blob: เป็น data:)
     - ปุ่ม Back ของเครื่อง → ส่ง Escape (ทุกแผงของเว็บปิดด้วย Escape อยู่แล้ว) · ไม่มีอะไรปิด = กด Back อีกครั้งภายใน 2 วิ เพื่อออก
     ไม่ต้องครอบ (ใช้ได้เองใน WebView): ตำแหน่ง (Capacitor ขอสิทธิ์ให้), wakeLock, clipboard, ลิงก์ภายนอก (เปิดแอป Google Maps/เบราว์เซอร์), แถบสถานะ (viewport-fit=cover + env(safe-area-inset-*) ของเว็บ)
   เฟส 4b (3 ธ.ค. 69) บันทึกเส้นทาง (TK ของเว็บ) ต่อขณะจอดับ: ปลั๊กอิน @capacitor-community/background-geolocation (foreground service + การแจ้งเตือนค้าง)
     ป้อนตำแหน่งเข้า locFix() เดิมของเว็บ (→ tkFix กรองจุด/บันทึกลงเครื่องตามเดิม ไม่มีตรรกะเส้นทางใหม่) · AP.bgt = true → เว็บไม่ขอกันจอดับ ไม่นับ "ขาดช่วง" (tkBg ใน index.html)
   เฟส 2 (3 ธ.ค. 69) แผนที่ฐานออฟไลน์: AP.offStyle = URL ของ basemap/style.json ในแอป (build_app แทน __AP_OFF__ = '1' เมื่อมี app/basemap)
     index.html อ่านค่านี้ตอนสร้าง STY → ปุ่ม "ในเครื่อง" ในตัวสลับแผนที่ฐาน (S.base 'off') · ไม่มีเน็ต (ตอนเปิดหรือระหว่างใช้) = สลับมาชุดนี้เอง
     WebView รายงาน navigator.onLine = true แม้โหมดเครื่องบิน → ครอบ navigator.onLine + ส่งเหตุการณ์ online/offline จากปลั๊กอิน Network
   ยังไม่ทำ: window.APF (ออนไลน์ก่อน ถอยมาใช้สำเนา — เฟส 5)
   กติกา: ห้ามใส่หมายเหตุ // ท้ายบรรทัดที่มีโค้ด · ข้อความบนจอเป็นภาษาไทย · ห้ามเรียกฟังก์ชันของเว็บตอนโหลด (ไฟล์นี้รันก่อนสคริปต์แอป) */
(function () {
  var C = window.Capacitor, native = !!(C && C.isNativePlatform && C.isNativePlatform());
  var AP = window.AP = { native: native, build: '__AP_BUILD__' };
  if (!native) return;
  AP.offStyle = '__AP_OFF__' === '1' ? location.origin + '/basemap/style.json' : null;
  document.documentElement.classList.add('ap-native');
  var P = C.Plugins || {};
  var say = function (m) { try { if (typeof toast === 'function') toast(m) } catch (e) { } };
  var safe = function (n) { return String(n || 'ไฟล์').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 120) };
  var b64 = function (blob) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).replace(/^data:[^,]*,/, '')) };
      r.onerror = function () { no(r.error) };
      r.readAsDataURL(blob);
    });
  };
  var dataUrl = function (blob) {
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result) }; r.onerror = function () { no(r.error) }; r.readAsDataURL(blob) });
  };
  var cancelled = function (e) { return /cancel|abort/i.test((e && (e.message || e.code || e.name)) || '') };
  AP.log = [];
  var note = function (k, e) { AP.log.push([k, String((e && e.message) || e)]); if (AP.log.length > 50) AP.log.shift() };

  /* ---------- ไฟล์: บันทึก + แชร์ ---------- */
  /* คืน {uri, where} · Documents/FireMapDPKY ก่อน (ผู้ใช้หาไฟล์เจอในแอปไฟล์) ไม่ได้ = แคชของแอป (ยังส่งผ่านแผ่นแชร์ได้) */
  AP.writeFile = function (blob, name) {
    var FS = P.Filesystem;
    return b64(blob).then(function (data) {
      return FS.writeFile({ path: 'FireMapDPKY/' + name, data: data, directory: 'DOCUMENTS', recursive: true })
        .then(function (r) { return { uri: r.uri, where: 'Documents/FireMapDPKY' } })
        .catch(function (e) {
          note('docs', e);
          return FS.writeFile({ path: 'export/' + name, data: data, directory: 'CACHE', recursive: true }).then(function (r) { return { uri: r.uri, where: '' } });
        });
    });
  };
  AP.save = function (blob, name) {
    name = safe(name);
    return AP.writeFile(blob, name).then(function (f) {
      say(f.where ? 'บันทึก ' + name + ' ไว้ที่ ' + f.where + ' แล้ว' : 'เตรียมไฟล์ ' + name + ' แล้ว — เลือกแอปที่จะส่ง/บันทึก');
      return P.Share.share({ title: name, files: [f.uri], dialogTitle: 'ส่งหรือบันทึกไฟล์ ' + name }).catch(function (e) { if (!cancelled(e)) throw e });
    }).catch(function (e) { note('save', e); say('บันทึกไฟล์ไม่สำเร็จ: ' + ((e && e.message) || e)) });
  };
  AP.dl = function (href, name) {
    if (!name) name = decodeURIComponent(String(href).split('?')[0].split('/').pop() || 'ไฟล์');
    return fetch(href).then(function (r) { if (!r.ok && r.status) throw new Error('HTTP ' + r.status); return r.blob() })
      .then(function (b) { return AP.save(b, name) })
      .catch(function (e) { note('dl', e); say('ดาวน์โหลดไม่สำเร็จ: ' + ((e && e.message) || e)) });
  };
  var aClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.hasAttribute('download') && this.href) { AP.dl(this.href, this.getAttribute('download')); return }
    return aClick.apply(this, arguments);
  };
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[download]');
    if (!a || !a.href) return;
    e.preventDefault(); AP.dl(a.href, a.getAttribute('download'));
  }, true);

  /* ---------- แชร์ ---------- */
  var share = function (d) {
    d = d || {};
    var fl = d.files ? Array.prototype.slice.call(d.files) : [];
    return Promise.all(fl.map(function (f) {
      return b64(f).then(function (data) { return P.Filesystem.writeFile({ path: 'share/' + safe(f.name || 'ไฟล์'), data: data, directory: 'CACHE', recursive: true }) }).then(function (r) { return r.uri });
    })).then(function (uris) {
      var o = { dialogTitle: 'แชร์' };
      if (d.title) o.title = d.title;
      if (d.text) o.text = d.text;
      if (d.url) o.url = d.url;
      if (uris.length) o.files = uris;
      return P.Share.share(o);
    }).then(function () { }, function (e) {
      if (cancelled(e)) throw new DOMException('ผู้ใช้ยกเลิกการแชร์', 'AbortError');
      note('share', e); throw e;
    });
  };
  var canShare = function (d) {
    if (!d) return false;
    if (d.files && d.files.length) return Array.prototype.every.call(d.files, function (f) { return f instanceof Blob });
    return !!(d.text || d.url || d.title);
  };
  try { Object.defineProperty(navigator, 'share', { value: share, configurable: true }); Object.defineProperty(navigator, 'canShare', { value: canShare, configurable: true }) } catch (e) { note('share-def', e) }

  /* ---------- พิมพ์ ---------- */
  window.print = function () {
    if (!P.Print) return say('พิมพ์ไม่ได้ในแอปรุ่นนี้');
    P.Print.print({ name: document.title }).catch(function (e) { note('print', e); say('พิมพ์ไม่ได้: ' + e.message) });
  };
  /* แนวกระดาษ: ภาพแรกกว้างกว่าสูง = แนวนอน (Android ไม่อ่าน @page size) */
  AP.printFrame = function (w) {
    var doc = w.document, imgs = Array.prototype.slice.call(doc.images), html = '<!doctype html>' + doc.documentElement.outerHTML;
    var land = !!(imgs[0] && imgs[0].naturalWidth > imgs[0].naturalHeight);
    return Promise.all(imgs.filter(function (i) { return /^blob:/.test(i.src) }).map(function (i) {
      return fetch(i.src).then(function (r) { return r.blob() }).then(dataUrl).then(function (d) { html = html.split(i.getAttribute('src')).join(d) });
    })).then(function () { return P.Print.printHtml({ html: html, name: doc.title || document.title, landscape: land }) })
      .catch(function (e) { note('printFrame', e); say('พิมพ์ไม่ได้: ' + ((e && e.message) || e)) });
  };
  var cw = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow');
  if (cw && cw.get) Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', {
    configurable: true, enumerable: cw.enumerable,
    get: function () {
      var w = cw.get.call(this);
      try { if (w && !w.__apPrint) { w.__apPrint = 1; w.print = function () { AP.printFrame(w) } } } catch (e) { }
      return w;
    }
  });

  /* ---------- ปุ่ม Back ---------- */
  /* ลายเซ็นของสิ่งที่เปิดอยู่: id ที่มองเห็น + คลาสของ body/#right → ส่ง Escape แล้วเทียบ · ไม่เปลี่ยน = ไม่มีอะไรให้ปิด */
  var sig = function () {
    var s = [], L = document.querySelectorAll('[id]');
    for (var i = 0; i < L.length; i++) if (L[i].getClientRects().length) s.push(L[i].id);
    var r = document.getElementById('right');
    return s.join(',') + '|' + document.body.className + '|' + (r ? r.className : '');
  };
  var lastBack = 0;
  AP.back = function () {
    var a = sig(), t = document.activeElement && document.activeElement !== document.body ? document.activeElement : document;
    if (t !== document && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) { t.blur(); t = document }
    t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
    return new Promise(function (ok) {
      setTimeout(function () {
        if (sig() !== a) { lastBack = 0; return ok('closed') }
        if (Date.now() - lastBack < 2000) { P.App.exitApp(); return ok('exit') }
        lastBack = Date.now(); say('กดย้อนกลับอีกครั้งเพื่อออกจากแอป'); ok('hint');
      }, 150);
    });
  };
  if (P.App) P.App.addListener('backButton', function () { AP.back() });

  /* ---------- สถานะเครือข่าย + แผนที่ฐานในเครื่อง (เฟส 2) ---------- */
  /* ตรวจใน emulator: โหมดเครื่องบินแล้ว navigator.onLine ยัง true (แถบออฟไลน์ของเว็บไม่ขึ้น, ไม่สลับแผนที่ฐาน) */
  var NET = P.Network;
  AP.net = null;
  AP.goOff = function () {
    var n = 0, go = function () {
      var b = document.querySelector('#seg [data-b="off"]');
      if (!b || typeof S === 'undefined') { if (++n < 60) setTimeout(go, 250); return }
      try { window.dispatchEvent(new Event('offline')) } catch (e) { }
      if (AP.net === false && S.base !== 'off') { b.click(); say('ไม่มีอินเทอร์เน็ต — ใช้แผนที่ฐานในเครื่อง') }
    };
    go();
  };
  var setNet = function (c) {
    var was = AP.net; AP.net = !!c;
    if (was === AP.net) return;
    if (!c) { if (AP.offStyle) AP.goOff(); else try { window.dispatchEvent(new Event('offline')) } catch (e) { } }
    else if (was === false) try { window.dispatchEvent(new Event('online')) } catch (e) { }
  };
  if (NET) {
    try { Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return AP.net !== false } }) } catch (e) { note('online-def', e) }
    NET.getStatus().then(function (s) { setNet(s.connected) }, function (e) { note('net', e) });
    NET.addListener('networkStatusChange', function (s) { setNet(s.connected) });
  }

  /* ---------- บันทึกเส้นทางขณะจอดับ (เฟส 4b) ---------- */
  /* ตรวจสถานะ TK ของเว็บทุก 1 วิ (เริ่ม/หยุดชั่วคราว/หยุด เกิดตอนจอเปิดเสมอ) → เปิด/ปิดตัวเฝ้าตำแหน่งเบื้องหลัง
     จุดที่ได้ซ้ำกับ watchPosition ของเว็บ (ตอนจอเปิด) ตัดด้วยเวลา: ใหม่กว่า LOC.q เท่านั้น · ที่เหลือ tkOk ของเว็บกรอง (ห่าง <5 ม. = ไม่เก็บ) */
  var BG = P.BackgroundGeolocation, bg = { id: null, busy: false, n: 0 };
  AP.bgt = !!BG;
  AP.bg = bg;
  var tkWant = function () { return typeof TK !== 'undefined' && !!TK.on && !TK.ps && !TK.sv };
  AP.bgFeed = function (l) {
    if (!l || l.latitude == null || l.longitude == null) return;
    var ts = l.time || Date.now(), q = typeof LOC !== 'undefined' ? LOC.q : null;
    if (q && (q.timestamp || 0) >= ts) return;
    var p = { timestamp: ts, coords: { latitude: l.latitude, longitude: l.longitude, accuracy: l.accuracy, altitude: l.altitude == null ? null : l.altitude, altitudeAccuracy: l.altitudeAccuracy == null ? null : l.altitudeAccuracy, heading: l.bearing == null ? null : l.bearing, speed: l.speed == null ? null : l.speed } };
    bg.n++;
    try { if (typeof LOC !== 'undefined' && LOC.w != null && typeof locFix === 'function') locFix(p); else if (typeof tkFix === 'function') tkFix(p) } catch (e) { note('bgfix', e) }
  };
  var bgFail = function (e) {
    note('bg', e); AP.bgt = false;
    say('บันทึกขณะจอดับไม่ได้ (' + ((e && (e.message || e.code)) || e) + ') — เปิดจอไว้ระหว่างเดิน');
    try { if (typeof tkWake === 'function') tkWake(); if (typeof tkBar === 'function') tkBar() } catch (x) { }
  };
  var bgStop = function () {
    var id = bg.id; bg.id = null;
    if (id) BG.removeWatcher({ id: id }).catch(function (e) { note('bgstop', e) });
  };
  var bgStart = function () {
    bg.busy = true;
    var perm = P.ApPerm ? P.ApPerm.requestPermissions({ permissions: ['notify'] }).catch(function (e) { note('notify', e) }) : Promise.resolve();
    return perm.then(function () {
      return BG.addWatcher({ backgroundTitle: 'กำลังบันทึกเส้นทาง', backgroundMessage: 'FireMap DPKY บันทึกตำแหน่งต่อขณะจอดับ — แตะเพื่อเปิดแอป', requestPermissions: true, stale: false, distanceFilter: 0 }, function (l, e) {
        if (e) { if (e.code === 'NOT_AUTHORIZED') { bgStop(); bgFail(e) } else note('bgloc', e); return }
        AP.bgFeed(l);
      });
    }).then(function (id) { bg.busy = false; bg.id = id; if (!tkWant()) bgStop() }, function (e) { bg.busy = false; bgFail(e) });
  };
  AP.bgTick = function () {
    if (!BG || bg.busy) return;
    var w = tkWant() && AP.bgt;
    if (w && !bg.id) return bgStart();
    if (!w && bg.id) bgStop();
  };
  if (BG) setInterval(AP.bgTick, 1000);
})();
