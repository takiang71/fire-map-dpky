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
   เฟส 5 OTA: ปลั๊กอิน Ota (Java) + _site/app/bundle.* — ข้อมูล/โค้ดหน้าแผนที่ใหม่โดยไม่ติดตั้ง APK ใหม่ (หัวข้อ "อัปเดตข้อมูล OTA")
   เฟส 5 (3 ธ.ค. 69) window.APF: ไฟล์ชั้นที่ 2 (L2) ลองเว็บก่อน → สำเนา Cache API → ไฟล์ในแอป · ไฟล์อื่นของแอปที่ไม่มีใน APK (404) ค่อยลองเว็บ — ดูหัวข้อในไฟล์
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

  /* ---------- ข้อมูลออนไลน์ก่อน ถอยมาใช้สำเนา (เฟส 5) — fetchT ของเว็บเรียก window.APF(u, opt, ms) ---------- */
  /* ชั้นที่ 2 = ไฟล์ที่เปลี่ยนบ่อยบน Pages: ลองเว็บก่อน → สำเร็จเก็บสำเนา (Cache API 'ap-l2' + เวลาใน localStorage 'ap-l2t') → ล้ม/ไม่มีเน็ต: สำเนา → ไฟล์ในแอป
     ไฟล์อื่นของแอป: ไฟล์ในแอปก่อน → ไม่มี (ไฟล์ใหม่หลังออก APK เช่นรอบเผาไหม้/ไทล์เชื้อเพลิงใหม่) ค่อยลองเว็บ · โดเมนอื่น = fetch ตามเดิม
     ไฟล์ใหญ่ที่ไม่ค่อยเปลี่ยน (แนวเขต ชนิดป่า ท่องเที่ยว ฯลฯ) ไม่อยู่ในชั้นที่ 2 — สัญญาณอ่อนในป่าต้องไม่รอเว็บ 60 วิ ทุกครั้งที่เปิด */
  var SITE = 'https://takiang71.github.io/fire-map-dpky/', SITE_P = '/fire-map-dpky/';
  var L2 = /^(live|watch|summary|air4thai|wxsrc|wx_today|day|risk|burn_summary|flags|sysinfo|reports|dnpform|health|numcheck|firms_audit|local_status)\.json$|^data\/(dfr\/.+|fwi\/.+|burn\/.+|(ba|cdd|rsv|rvr|rain|ndmi|wpond)\/[^/]+|fuel\/index|gfs_vr|cams_grid|tle|wxsrc)\.json$|^reports\/index\.json$/;
  var NOWEB = /^(basemap|vendor)[/]/;
  /* คืน {k:'l2'|'app'|'ext', p:path ไม่มี query, q:query} */
  AP.route = function (u) {
    var x;
    try { x = new URL(String(u), location.href) } catch (e) { return { k: 'ext' } }
    var p = null;
    if (x.origin === location.origin) p = x.pathname.slice(1);
    else if (x.origin + '/' === SITE.slice(0, SITE.length - SITE_P.length + 1) && x.pathname.indexOf(SITE_P) === 0) p = x.pathname.slice(SITE_P.length);
    if (p === null) return { k: 'ext' };
    try { p = decodeURIComponent(p) } catch (e) { }
    return { k: L2.test(p) ? 'l2' : 'app', p: p, q: x.search };
  };
  AP.src = {};
  var CK = 'ap-l2', ckey = function (p) { return location.origin + '/__l2/' + p };
  var l2t = function (p, t) {
    try { var m = JSON.parse(localStorage.getItem('ap-l2t') || '{}'); if (t) { m[p] = t; localStorage.setItem('ap-l2t', JSON.stringify(m)) } return m[p] || 0 } catch (e) { return 0 }
  };
  var cGet = function (p) { return typeof caches !== 'undefined' ? caches.open(CK).then(function (c) { return c.match(ckey(p)) }).catch(function (e) { note('cget', e) }) : Promise.resolve() };
  var cPut = function (p, r) { if (typeof caches !== 'undefined') caches.open(CK).then(function (c) { return c.put(ckey(p), r) }).then(function () { l2t(p, Date.now()) }).catch(function (e) { note('cput', e) }) };
  /* ตัดสัญญาณเวลาของ fetchT ออกเมื่ออ่านไฟล์ในเครื่อง (สัญญาณเดิมอาจหมดเวลาไปแล้วจากรอบเว็บ) */
  var noSig = function (o) { var r = {}; for (var k in o) if (k !== 'signal') r[k] = o[k]; return r };
  var userAbort = function (e) { return e && e.name === 'AbortError' };
  var web = function (m, o) { return fetch(SITE + m.p.split('/').map(encodeURIComponent).join('/') + (m.q || ''), o) };
  var local = function (m, o) { return fetch(location.origin + '/' + m.p.split('/').map(encodeURIComponent).join('/'), noSig(o)) };
  window.APF = function (u, o, ms) {
    o = o || {};
    var m = (!o.method || /^get$/i.test(o.method)) ? AP.route(u) : { k: 'ext' };
    if (m.k === 'ext') return fetch(u, o);
    if (m.k === 'app') {
      return local(m, o).then(function (r) {
        if (r.ok || r.status !== 404 || NOWEB.test(m.p) || AP.net === false) return r;
        return web(m, o).then(function (w) { AP.src[m.p] = 'web'; return w.ok ? w : r }, function () { return r });
      });
    }
    var off = function (e) {
      return cGet(m.p).then(function (c) {
        if (c) { AP.src[m.p] = 'copy'; return c }
        return local(m, o).then(function (r) { AP.src[m.p] = 'app'; if (!r.ok && e) throw e; return r });
      });
    };
    if (AP.net === false) return off(null);
    return web(m, o).then(function (r) {
      if (!r.ok) return off(null).then(function (x) { return x.ok ? x : r }, function () { return r });
      AP.src[m.p] = 'web'; cPut(m.p, r.clone()); return r;
    }, function (e) { if (userAbort(e)) throw e; note('apf ' + m.p, e); return off(e) });
  };
  /* เวลาที่เก็บสำเนาล่าสุดของไฟล์ชั้นที่ 2 (0 = ไม่มี) — ใช้แสดง "ข้อมูลเมื่อ…" */
  AP.copyAt = function (p) { return l2t(p) };

  /* ---------- อัปเดตข้อมูล OTA (เฟส 5) — ปลั๊กอิน Java Ota + _site/app/bundle.json/zip (scripts/lib/appota.js) ---------- */
  /* ตรวจเองเมื่อใช้ Wi-Fi และห่างรอบก่อน ≥24 ชม. · ปุ่ม "ตรวจอัปเดตข้อมูล" ในแผงชั้นข้อมูล (กล่อง #pwa-box ที่เว็บซ่อนไว้ในแอป)
     ดาวน์โหลดแล้วใช้เมื่อเปิดแอปครั้งถัดไป · หน้าเว็บโหลดได้ = OTA.ready() · ไม่เรียก = Java ย้อนกลับรอบเปิดถัดไป
     AP.v0 = รุ่นของเนื้อหาที่ติดมากับ APK (แฮชเดียวกับ bundle.json) — ไม่โหลดชุดที่เหมือนของในแอป */
  var OTA = P.Ota;
  AP.v0 = '__AP_V__';
  AP.ota = { cur: '', api: 0, next: '', st: '' };
  var lsNum = function (k) { try { return +localStorage.getItem(k) || 0 } catch (e) { return 0 } };
  var lsSet = function (k, v) { try { localStorage.setItem(k, String(v)) } catch (e) { } };
  var otaInfo = OTA ? OTA.info().then(function (i) {
    AP.ota.cur = i.cur || ''; AP.ota.api = i.api || 0;
    if (i.rolledBack) setTimeout(function () { say('ข้อมูลรุ่นล่าสุดเปิดไม่สำเร็จ — กลับไปใช้ชุดก่อนหน้าแล้ว') }, 4000);
  }).catch(function (e) { note('ota-info', e) }) : Promise.resolve();
  var OST = { check: ' · กำลังตรวจ…', dl: ' · กำลังดาวน์โหลด…', next: ' · รุ่นใหม่พร้อม — ปิดแล้วเปิดแอปใหม่', same: ' · ล่าสุดแล้ว', apk: ' · ต้องติดตั้งแอปรุ่นใหม่', err: ' · ตรวจไม่สำเร็จ' };
  AP.otaUi = function () {
    var box = document.getElementById('pwa-box'), v = document.getElementById('pwa-ver');
    if (!box || !v || !OTA) return;
    box.hidden = false;
    ['pwa-save', 'pwa-st', 'pwa-clr', 'pwa-all'].forEach(function (id) { var e = document.getElementById(id); if (e) e.hidden = true });
    var t = lsNum('ap-ota-t'), d = t ? new Date(t) : null;
    v.textContent = '';
    v.appendChild(document.createTextNode('ข้อมูลแอป '));
    var b = document.createElement('b'); b.textContent = (AP.ota.cur || AP.v0 || '').slice(0, 8) || 'ติดมากับแอป'; v.appendChild(b);
    v.appendChild(document.createTextNode((OST[AP.ota.st] || '') + (d && !AP.ota.st ? ' · ตรวจล่าสุด ' + d.getDate() + '/' + (d.getMonth() + 1) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) : '')));
    var a = document.createElement('a'); a.id = 'ap-ota'; a.setAttribute('role', 'button'); a.tabIndex = 0; a.textContent = 'ตรวจอัปเดตข้อมูล';
    a.onclick = function () { AP.otaCheck(true) }; v.appendChild(a);
    v.title = 'สถิติย้อนหลังและโค้ดของหน้าแผนที่ — อัปเดตจากเว็บโดยไม่ต้องติดตั้งแอปใหม่ (ตรวจเองวันละครั้งเมื่อใช้ Wi-Fi) · จุดความร้อนสดดึงจากเว็บทุกครั้งที่มีเน็ตอยู่แล้ว';
  };
  AP.otaCheck = function (manual) {
    if (!OTA) return Promise.resolve('none');
    if (AP.net === false) { if (manual) say('ไม่มีอินเทอร์เน็ต — ตรวจอัปเดตข้อมูลไม่ได้'); return Promise.resolve('off') }
    if (AP.ota.st === 'check' || AP.ota.st === 'dl') return Promise.resolve('busy');
    AP.ota.st = 'check'; AP.otaUi();
    return otaInfo.then(function () { return fetch(SITE + 'app/bundle.json?t=' + Date.now(), { cache: 'no-store' }) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() })
      .then(function (b) {
        lsSet('ap-ota-t', Date.now());
        if (!b || !/^[0-9a-f]{4,64}$/.test(b.v || '') || !/^[0-9a-f]{64}$/.test(b.sha256 || '')) throw new Error('bundle.json ไม่ถูกต้อง');
        if (b.v === (AP.ota.cur || AP.v0) || b.v === AP.ota.next) { AP.ota.st = AP.ota.next ? 'next' : 'same'; if (manual && !AP.ota.next) say('ข้อมูลในแอปเป็นรุ่นล่าสุดแล้ว'); return AP.ota.st }
        if ((b.api || 1) > AP.ota.api) { AP.ota.st = 'apk'; if (manual) say('ข้อมูลรุ่นใหม่ต้องใช้แอปรุ่นใหม่ — ติดตั้ง APK ล่าสุด'); return 'apk' }
        AP.ota.st = 'dl'; AP.otaUi();
        return OTA.install({ url: SITE + 'app/bundle.zip?v=' + b.v, sha256: b.sha256, v: b.v }).then(function () {
          AP.ota.next = b.v; AP.ota.st = 'next'; say('ดาวน์โหลดข้อมูลรุ่นใหม่แล้ว — มีผลเมื่อปิดแล้วเปิดแอปใหม่'); return 'next';
        });
      })
      .catch(function (e) { note('ota', e); AP.ota.st = 'err'; if (manual) say('อัปเดตข้อมูลไม่สำเร็จ: ' + ((e && e.message) || e)); return 'err' })
      .then(function (x) { AP.otaUi(); return x });
  };
  /* อัตโนมัติ: Wi-Fi + ห่างรอบก่อน ≥24 ชม. (ไม่กินเน็ตมือถือในป่า) */
  AP.otaAuto = function () {
    if (!OTA || !NET || AP.net === false || Date.now() - lsNum('ap-ota-t') < 864e5) return Promise.resolve('skip');
    return NET.getStatus().then(function (s) { return s.connected && s.connectionType === 'wifi' ? AP.otaCheck(false) : 'skip' }, function () { return 'skip' });
  };
  if (OTA) window.addEventListener('load', function () {
    setTimeout(function () {
      /* หน้าเว็บทำงาน (สคริปต์หลักรันจบและสร้างแผนที่แล้ว) = ยืนยันบันเดิลที่ใช้อยู่ */
      var ok = false;
      try { ok = typeof fetchT === 'function' && typeof map !== 'undefined' && !!map } catch (e) { }
      if (ok) OTA.ready().catch(function (e) { note('ota-ready', e) });
      otaInfo.then(function () { AP.otaUi(); AP.otaAuto() });
    }, 8000);
  });

  /* ---------- แผนที่ออฟไลน์ในเมนูบัญชีและระบบ (23 ธ.ค. 69 ผู้ใช้แจ้ง: ในแอปไม่เห็นปุ่มดาวน์โหลดแผนที่ออฟไลน์แบบเว็บ) ---------- */
  /* แผนที่ฐาน/ความสูงติดมากับ APK จึงไม่มีปุ่มเก็บของเว็บ (#pwa-save/#pwa-dem ใช้ service worker) → บอกว่ามีแล้ว + ปุ่มสลับมาใช้ + ทางลัดไปดาวน์โหลด L7018 (lz-tp)
     วาดใหม่ทุกครั้งที่เปิดเมนู (สถานะแผนที่ฐาน/L7018 เปลี่ยนได้) */
  AP.offUi = function () {
    var box = document.getElementById('pwa-box');
    if (!box || !AP.offStyle) return;
    box.hidden = false;
    ['pwa-save', 'pwa-st', 'pwa-dem', 'pwa-ds', 'pwa-dcl', 'pwa-clr', 'pwa-all'].forEach(function (id) { var e = document.getElementById(id); if (e) e.hidden = true });
    var d = document.getElementById('ap-off');
    if (!d) { d = document.createElement('div'); d.id = 'ap-off'; box.insertBefore(d, box.firstChild) }
    d.textContent = '';
    var add = function (tag, cls, id, t, f) { var e = document.createElement(tag); e.className = cls; if (id) e.id = id; e.textContent = t; if (f) { e.type = 'button'; e.style.cssText = 'display:block;padding:6px 0;text-align:left'; e.onclick = f } d.appendChild(e); return e };
    var on = typeof S !== 'undefined' && S.base === 'off';
    add('div', 'sm', '', '✓ แผนที่ฐานและความสูง/เงาภูเขาทั้งกลุ่มป่าอยู่ในแอปแล้ว ใช้ได้ตอนไม่มีสัญญาณ ไม่ต้องดาวน์โหลด');
    add('button', 'lk', 'ap-off-use', on ? '✓ กำลังใช้แผนที่ในเครื่อง' : 'ใช้แผนที่ในเครื่อง', AP.offUse).disabled = on;
    /* ผู้ดูแลซ่อนชั้น topo จากผู้ใช้ทั่วไป (data-syh) = ไม่แสดงปุ่ม */
    if (!document.querySelector('.sw[data-k="topo"]') || document.querySelector('.row[data-syh] .sw[data-k="topo"]')) return;
    var tp = null; try { tp = JSON.parse(localStorage.getItem('tp-off') || 'null') } catch (e) { note('offui', e) }
    add('button', 'lk', 'ap-off-tp', tp && tp.done ? '✓ แผนที่ภูมิประเทศ L7018 เก็บในเครื่องแล้ว' : tp ? '⬇ ดาวน์โหลดแผนที่ภูมิประเทศ L7018 ต่อ' : '⬇ ดาวน์โหลดแผนที่ภูมิประเทศ L7018', AP.offTopo);
    add('div', 'sm', '', '1:50,000 กรมแผนที่ทหาร · ทั้งชุดราว 67 MB · เฉพาะสมาชิก');
  };
  var acHide = function () { try { if (typeof acOpen === 'function') acOpen(false) } catch (e) { note('acHide', e) } };
  AP.offUse = function () {
    var b = document.querySelector('#seg [data-b="off"]');
    if (!b) return;
    acHide(); b.click(); say('ใช้แผนที่ฐานในเครื่องแล้ว — เปลี่ยนกลับได้ที่ชั้นข้อมูล');
  };
  /* เปิดแผงชั้นข้อมูล → เปิดชั้น L7018 (ยังไม่เข้าสู่ระบบ = เว็บเปิดหน้าเข้าสู่ระบบเอง) → เลื่อนไปปุ่มดาวน์โหลด #tp-dl */
  AP.offTopo = function () {
    var sw = document.querySelector('.sw[data-k="topo"]'), r = document.getElementById('right'), l = document.getElementById('bLay');
    if (!sw) return;
    acHide();
    if (r && l && !r.classList.contains('open')) l.click();
    if (typeof S !== 'undefined' && !S.topo) sw.click();
    setTimeout(function () { var e = document.getElementById('tp-dl') || sw; e.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, 700);
  };
  window.addEventListener('load', function () {
    AP.offUi();
    var m = document.getElementById('ac-m');
    if (m && typeof MutationObserver === 'function') new MutationObserver(function () { if (!m.hidden) AP.offUi() }).observe(m, { attributes: true, attributeFilter: ['hidden'] });
  });

  /* ---------- แจ้งเตือน Push (เฟส 7) — ปลั๊กอิน Java Fcm + scripts/fcm_notify.js ส่งเข้า topic ---------- */
  /* สวิตช์อยู่ใต้บรรทัด "ข้อมูลแอป" ในแผงชั้นข้อมูล · ค่าเริ่มต้นปิด (ผู้ใช้เลือกเอง) · แอปที่ build ไม่มี google-services.json = cfg false ไม่แสดง
     เปิด = ขอสิทธิ์การแจ้งเตือน (Android 13+) → สมัคร topic · แตะการแจ้งเตือน = Java เปิดหน้าในเครื่องพร้อมลิงก์ตรง (MainActivity.openLink) */
  var FCM = P.Fcm;
  AP.fcm = { cfg: false, perm: false, topics: '', busy: '' };
  AP.FCMT = [['hs', 'จุดความร้อนใหม่'], ['burn', 'พื้นที่เผาไหม้รอบใหม่']];
  AP.fcmUi = function () {
    var v = document.getElementById('pwa-ver'), box = v && v.parentNode, d = document.getElementById('ap-fcm');
    if (!box || !FCM || !AP.fcm.cfg) { if (d) d.hidden = true; return }
    if (!d) { d = document.createElement('div'); d.id = 'ap-fcm'; d.style.cssText = 'margin-top:4px;font-size:12px;line-height:1.9'; box.insertBefore(d, v.nextSibling) }
    d.hidden = false; d.textContent = '🔔 แจ้งเตือน: ';
    var on = ',' + AP.fcm.topics + ',';
    AP.FCMT.forEach(function (x) {
      var l = document.createElement('label'); l.style.cssText = 'margin-right:10px;white-space:nowrap;cursor:pointer';
      var c = document.createElement('input'); c.type = 'checkbox'; c.id = 'ap-fcm-' + x[0]; c.checked = on.indexOf(',' + x[0] + ',') >= 0; c.disabled = !!AP.fcm.busy;
      c.onchange = function () { AP.fcmSet(x[0], c.checked) };
      l.appendChild(c); l.appendChild(document.createTextNode(' ' + x[1])); d.appendChild(l);
    });
    if (AP.qc) {
      var cl = document.createElement('label'), cc = document.createElement('input'); cl.style.cssText = 'margin-right:10px;white-space:nowrap;cursor:pointer';
      cc.type = 'checkbox'; cc.id = 'ap-fcm-chat'; cc.checked = AP.qc.on; cc.onchange = function () { cc.disabled = true; AP.qcUi(cc.checked) };
      cl.appendChild(cc); cl.appendChild(document.createTextNode(' แชทกับศูนย์')); d.appendChild(cl);
    }
    var a = document.createElement('a'); a.id = 'ap-fcm-test'; a.setAttribute('role', 'button'); a.tabIndex = 0; a.textContent = 'ทดสอบ';
    a.onclick = function () { AP.fcmTest() }; d.appendChild(a);
    d.title = 'ส่งจากระบบทุกครั้งที่พบจุดความร้อนใหม่ในกลุ่มป่าฯ (ชุดเดียวกับกลุ่ม Telegram ไม่รวม ขสป.ดงใหญ่) และเมื่อมีพื้นที่เผาไหม้รอบใหม่ · แตะการแจ้งเตือนเพื่อเปิดจุดบนแผนที่';
  };
  AP.fcmLoad = function () {
    if (!FCM) return Promise.resolve(AP.fcm);
    return FCM.status().then(function (s) { AP.fcm.cfg = !!s.cfg; AP.fcm.perm = !!s.perm; AP.fcm.topics = s.topics || ''; if (s.cfg && 'chat' in s) { if (AP.qc) AP.qc.on = !!s.chat; else AP.qc = { on: !!s.chat } } AP.fcmUi(); return AP.fcm })
      .catch(function (e) { note('fcm-status', e); return AP.fcm });
  };
  var fcmPerm = function () {
    return FCM.requestPermissions({ permissions: ['notify'] }).then(function (r) { return !r || r.notify !== 'denied' }, function (e) { note('fcm-perm', e); return true });
  };
  AP.fcmSet = function (t, on) {
    if (!FCM || AP.fcm.busy) return Promise.resolve('busy');
    if (AP.net === false) { say('ไม่มีอินเทอร์เน็ต — ตั้งค่าแจ้งเตือนเมื่อมีสัญญาณ'); AP.fcmUi(); return Promise.resolve('off') }
    AP.fcm.busy = t; AP.fcmUi();
    return (on ? fcmPerm() : Promise.resolve(true)).then(function (ok) {
      if (!ok) { say('ไม่ได้อนุญาตการแจ้งเตือน — เปิดได้ที่ ตั้งค่าเครื่อง → แอป → FireMapDPKY → การแจ้งเตือน'); return 'denied' }
      return FCM.sub({ topic: t, on: on }).then(function (r) {
        AP.fcm.topics = (r && r.topics) || ''; say((on ? 'เปิด' : 'ปิด') + 'แจ้งเตือน' + ((AP.FCMT.filter(function (x) { return x[0] === t })[0] || [])[1] || t) + 'แล้ว'); return on ? 'on' : 'off';
      });
    }).catch(function (e) { note('fcm-sub', e); say('ตั้งค่าแจ้งเตือนไม่สำเร็จ: ' + ((e && e.message) || e)); return 'err' })
      .then(function (x) { AP.fcm.busy = ''; AP.fcmUi(); return x });
  };
  AP.fcmTest = function () {
    if (!FCM) return Promise.resolve('none');
    return fcmPerm().then(function (ok) {
      if (!ok) { say('ไม่ได้อนุญาตการแจ้งเตือน'); return 'denied' }
      return FCM.test({ t: '🧪 ทดสอบแจ้งเตือน FireMapDPKY', b: 'แตะเพื่อเปิดแผนที่ — การแจ้งเตือนจริงบอกจำนวนจุด พื้นที่ และเวลาที่ดาวเทียมผ่าน', u: SITE, c: 'hs' }).then(function () { return 'ok' });
    }).catch(function (e) { note('fcm-test', e); return 'err' });
  };
  if (FCM) window.addEventListener('load', function () { setTimeout(function () { AP.fcmLoad() }, 8500) });

  /* ---------- แจ้งเตือนแชทกับศูนย์แม้ปิดแอป (25 ธ.ค. 69) — ส่งรายเครื่องจาก Worker (/desk/push) ไม่ใช่ topic · ตรรกะเปิด/ปิดอยู่ที่ qchPu ใน lz-qc ---------- */
  /* AP.qc = null จนกว่า fcmLoad จะรู้ว่าแอปรุ่นนี้รองรับ · on = เครื่องนี้เปิดไว้ */
  AP.qc = null;
  /* เปิด = ขอสิทธิ์ก่อน → รหัสเครื่อง · คืน null = ไม่อนุญาต */
  AP.qcSet = function (on) { return (on ? fcmPerm() : Promise.resolve(true)).then(function (ok) { return ok ? FCM.chat({ on: !!on }) : null }) };
  AP.qcUi = function (on) {
    return Promise.resolve().then(function () { return lzJs('qc') }).then(function () { return qchPu(on ? 1 : 0) }).catch(function (e) { note('qc-ui', e); say('ตั้งค่าแจ้งเตือนไม่สำเร็จ: ' + ((e && e.message) || e)) }).then(function () { AP.fcmUi() });
  };
  /* ออกจากระบบ: ปิดในเครื่องทันที (ไม่มีเน็ตก็มีผล) แล้วลบรหัสเครื่องที่เซิร์ฟเวอร์ถ้าทำได้ */
  AP.qcBye = function (tok) {
    if (!FCM || !FCM.chat || (AP.qc && !AP.qc.on)) return Promise.resolve(0);
    /* AP.qc ยังว่าง = เพิ่งเปิดแอป ยังไม่รู้สถานะ (เซสชันหมดอายุตอนเปิด) → สั่งปิดไว้ก่อน */
    if (AP.qc) { AP.qc.on = false; AP.fcmUi() }
    return FCM.chat({ on: false }).then(function (r) {
      if (tok && r && r.token) return fetchT(UL_API.replace(/\/$/, '') + '/desk/push', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: JSON.stringify({ t: r.token, on: 0 }) }, FTO.main);
    }).catch(function (e) { note('qc-bye', e) });
  };
  /* แตะแจ้งเตือน: รอจนรู้ว่าล็อกอินอยู่หรือไม่ (เปิดแอปจากที่ปิดอยู่) ≤60 วิ · ไม่ได้ล็อกอิน = qchOpen พาไปหน้าเข้าสู่ระบบแล้วเปิดแชทต่อเอง */
  AP.qcGo = function (id, n) {
    var ul = null; n = n || 0;
    try { ul = UL } catch (e) { }
    if (!ul || typeof lzJs !== 'function' || !ul.st) { if (n < 120) setTimeout(function () { AP.qcGo(id, n + 1) }, 500); return Promise.resolve('wait') }
    return lzJs('qc').then(function () { if (ul.me) qchGoto(id); else qchOpen(); return 'open' }).catch(function (e) { note('qc-go', e); return 'err' });
  };
  /* นัดเวลากลับ (30 ธ.ค. 69): เตือนจากในเครื่องแม้ปิดแอป/ไม่มีสัญญาณ — มีเฉพาะแอปรุ่นที่มี BackAlarm · r = {t: เวลานัด ms, n: ไปไหน} หรือ null = ยกเลิก */
  if (FCM && FCM.back) AP.alSet = function (r) {
    return (r ? fcmPerm() : Promise.resolve(true)).then(function () { return FCM.back({ t: String(r ? r.t : 0), n: r ? r.n : '' }) });
  };
  /* เปิดหน้าตั้งค่าสิทธิ์ปลุกตรงเวลา (alSet ตอบ {exact:false} = ยังไม่ได้เปิด) */
  if (FCM && FCM.exact) AP.alEx = function () { return FCM.exact() };
  /* ---------- สำรองขึ้น Google Drive (30 ธ.ค. 69) — ขอสิทธิ์แบบ Android แทนหน้าต่างของ Google บนเว็บ · มีเฉพาะแอปรุ่นที่มี GDrivePlugin (หน้าเว็บใหม่มาถึงแอปเก่าทาง OTA ได้) ---------- */
  /* tok(ask) → โทเคน · '' = ต้องให้ผู้ใช้กดอนุญาตก่อน (ask=false ไม่เปิดหน้าต่าง) */
  var GD = P.GDrive;
  if (GD && GD.token) AP.gd = {
    tok: function (ask) { return GD.token({ ask: !!ask }).then(function (r) { return (r && r.token) || '' }) },
    clr: function (t) { return GD.clear({ token: t }) },
    out: function (t) { return GD.revoke({ token: t }) }
  };
  if (FCM && FCM.addListener) FCM.addListener('chat', function (e) {
    if (e && e.msg) { try { qchSync() } catch (x) { note('qc-msg', x) } return }
    if (e && e.id) AP.qcGo(String(e.id));
  });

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

  /* แผนที่ภูมิประเทศ L7018 ที่เก็บในเครื่อง (lz-tp: Cache API 'ap-tp' + localStorage 'tp-off') — 12 ธ.ค. 69 ผู้ใช้สั่ง
     ลบทิ้งเมื่อ (ก) ออกจากระบบ/โทเค็นหมดอายุ (localStorage 'fm-ultk' ว่าง) หรือ (ข) ผู้ดูแลซ่อนชั้น topo จากผู้ใช้ทั่วไป (syHide ใส่ data-syh ที่แถวสวิตช์ — ผู้ดูแลไม่โดน)
     อยู่ใน ap.js เพราะเก็บได้เฉพาะในแอป และไม่กินงบขนาดหน้าแรกของเว็บ · ไม่มีเน็ต = ไม่รู้ค่าซ่อน (ไม่มี data-syh) → ไม่ลบ · ตรวจทุก 15 วิ (อ่าน localStorage อย่างเดียว) */
  AP.tpGc = function () {
    try {
      if (!localStorage.getItem('tp-off')) return '';
      var tk = null; try { tk = JSON.parse(localStorage.getItem('fm-ultk') || 'null') } catch (e) { tk = null }
      var why = !tk ? 'ออกจากระบบ' : document.querySelector('.row[data-syh] .sw[data-k="topo"]') ? 'ผู้ดูแลระบบปิดแผนที่ชุดนี้' : '';
      if (!why) return '';
      if (typeof tpDel === 'function') tpDel(); else { localStorage.removeItem('tp-off'); if ('caches' in window) caches.delete('ap-tp') }
      say('ลบแผนที่ภูมิประเทศ L7018 ที่เก็บในเครื่องแล้ว (' + why + ')');
      return why;
    } catch (e) { note('tpGc', e); return '' }
  };
  setInterval(AP.tpGc, 15000);

  /* ---------- แถบสถานะตามโหมดมืด: html.dmo = ไอคอนขาว (DARK) · สว่าง = ไอคอนเข้ม (LIGHT) ไม่ขึ้นกับธีมของเครื่อง ---------- */
  var barS = '';
  AP.bars = function () {
    if (!P.SystemBars) return;
    var k = document.documentElement.classList.contains('dmo') ? 'DARK' : 'LIGHT';
    if (k === barS) return;
    barS = k;
    P.SystemBars.setStyle({ style: k }).catch(function (e) { note('bars', e) });
  };
  AP.bars();
  if (typeof MutationObserver === 'function') new MutationObserver(AP.bars).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
})();
