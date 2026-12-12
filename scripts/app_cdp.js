// รัน JavaScript ใน WebView ของแอป Android (APK debug) บน emulator/เครื่องที่ต่อ adb — ใช้ตรวจ/ทดสอบแอป (แผน docs/android-app-plan.md เฟส 4)
// ใช้: node scripts/app_cdp.js "<นิพจน์ JS>"       (รองรับ await · พิมพ์ผลเป็น JSON)
//      node scripts/app_cdp.js --file test.js
//      node scripts/app_cdp.js --shot out.jpg "<JS ที่คืน {x,y,width,height} เป็น px CSS>"   ภาพ JPEG เฉพาะกรอบนั้น (ความละเอียด 2 เท่า px CSS — ภาพประกอบคู่มือ)
// ทำงาน: หา pid ของแอป → adb forward tcp:9333 localabstract:webview_devtools_remote_<pid> → Chrome DevTools Protocol (Runtime.evaluate) ผ่าน WebSocket ของ Node
// APK debug ของ Capacitor เปิด WebView debugging ให้อยู่แล้ว · APK release ใช้ไม่ได้ (ตั้งใจ)
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const PKG = 'io.github.takiang71.firemap', PORT = 9333;
const ADB = path.join(process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk'), 'platform-tools', 'adb.exe');
const adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8' }).trim();

async function main() {
  const i = process.argv.indexOf('--file');
  const k = process.argv.indexOf('--shot'), shot = k > 0 ? process.argv[k + 1] : null, args = process.argv.slice(2).filter((a, j) => j !== k - 2 && j !== k - 1);
  const expr = i > 0 ? fs.readFileSync(process.argv[i + 1], 'utf8') : args.join(' ');
  if (!expr) throw new Error('ใส่นิพจน์ JS หรือ --file <ไฟล์>');
  const pid = adb('shell', 'pidof', PKG);
  if (!pid) throw new Error('แอปไม่ได้เปิดอยู่ (pidof ' + PKG + ' ว่าง)');
  adb('forward', 'tcp:' + PORT, 'localabstract:webview_devtools_remote_' + pid);
  const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  const pg = pages.find(p => p.type === 'page' && /localhost/.test(p.url)) || pages[0];
  if (!pg) throw new Error('ไม่พบหน้าเว็บใน WebView');
  const ws = new WebSocket(pg.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('ต่อ WebSocket ไม่ได้')) });
  const res = await new Promise(ok => {
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id === 1) ok(d) };
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(async()=>{${/\breturn\b/.test(expr) ? expr : 'return (' + expr + ')'}})()`, awaitPromise: true, returnByValue: true, userGesture: true } }));
  });
  const r = res.result || {};
  if (r.exceptionDetails) { ws.close(); console.error('❌ ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); process.exit(1) }
  if (shot) { const c = r.result?.value; if (!c || !(c.width > 0 && c.height > 0)) { ws.close(); throw new Error('--shot ต้องคืน {x,y,width,height}') }
    const p = await new Promise(ok => { ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id === 2) ok(d) }; ws.send(JSON.stringify({ id: 2, method: 'Page.captureScreenshot', params: { format: 'jpeg', quality: 82, clip: { x: c.x, y: c.y, width: c.width, height: c.height, scale: 2 / (c.dpr || 1) } } })) });
    if (!p.result) { ws.close(); throw new Error('ถ่ายภาพไม่ได้: ' + JSON.stringify(p.error)) } fs.writeFileSync(shot, Buffer.from(p.result.data, 'base64')) }
  ws.close();
  console.log(JSON.stringify(r.result?.value, null, 1));
}
main().catch(e => { console.error('❌ ' + e.message); process.exit(1) });
