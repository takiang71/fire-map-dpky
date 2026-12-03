/* โมดูลแอป Android (prefix AP) — scripts/build_app.js แทรกไฟล์นี้ก่อน </head> ของ app/www/index.html เท่านั้น (เว็บบน Pages ไม่มีไฟล์นี้)
   แผน: docs/android-app-plan.md · รายละเอียด: docs/arch/android-app.md · ทำงานเฉพาะเมื่อรันใน Capacitor — เปิด app/www ในเบราว์เซอร์ = ไม่ทำอะไร
   เฟส 1: window.AP {native, build}
   เฟส 4 (3 ธ.ค. 69) ครอบ Web API ที่ WebView ของ Android ไม่มี (ตรวจใน emulator Android 17 / WebView 145):
     - ดาวน์โหลด <a download> (a.click() ของโค้ดเว็บ + แตะลิงก์จริง) → บันทึก Documents/FireMapDPKY/<ชื่อ> (ไม่ได้ = แคชของแอป) แล้วเปิดแผ่นแชร์
     - navigator.share / canShare (WebView ไม่มี) → ปลั๊กอิน Share (ไฟล์เขียนลงแคชก่อน)
     - window.print() → ปลั๊กอิน Print (Java ในแอป) · iframe.contentWindow.print() (พิมพ์แผนที่) → Print.printHtml (แปลงภาพ blob: เป็น data:)
     - ปุ่ม Back ของเครื่อง → ส่ง Escape (ทุกแผงของเว็บปิดด้วย Escape อยู่แล้ว) · ไม่มีอะไรปิด = กด Back อีกครั้งภายใน 2 วิ เพื่อออก
     ไม่ต้องครอบ (ใช้ได้เองใน WebView): ตำแหน่ง (Capacitor ขอสิทธิ์ให้), wakeLock, clipboard, ลิงก์ภายนอก (เปิดแอป Google Maps/เบราว์เซอร์), แถบสถานะ (viewport-fit=cover + env(safe-area-inset-*) ของเว็บ)
   ยังไม่ทำ: window.APF (ออนไลน์ก่อน ถอยมาใช้สำเนา — เฟส 5)
   กติกา: ห้ามใส่หมายเหตุ // ท้ายบรรทัดที่มีโค้ด · ข้อความบนจอเป็นภาษาไทย · ห้ามเรียกฟังก์ชันของเว็บตอนโหลด (ไฟล์นี้รันก่อนสคริปต์แอป) */
(function () {
  var C = window.Capacitor, native = !!(C && C.isNativePlatform && C.isNativePlatform());
  var AP = window.AP = { native: native, build: '__AP_BUILD__' };
  if (!native) return;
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
})();
