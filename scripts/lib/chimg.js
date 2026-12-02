// ถอดภาพ (JPEG/PNG) ด้วย Chrome headless ผ่าน CDP — Node ไม่มีตัวถอด JPEG ในตัว และ repo ไม่ใช้แพ็กเกจภายนอก
// ใช้กับ KMZ ของ FDRS กรมอุทยานฯ (scripts/sync_dnpfwi.js) · Chrome มีบน GitHub Actions ubuntu-latest อยู่แล้ว (check_site ก็ใช้)
// withPage(async run => { const out = await run(fnSource, ...args) }) — fnSource = ข้อความฟังก์ชัน async (...args) ที่รันในหน้า about:blank คืนค่า JSON ได้
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const CHP = require('./chprof');
const sleep = ms => new Promise(r => setTimeout(r, ms));
function findChrome() {
  const L = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  return L.find(p => p && fs.existsSync(p));
}
async function withPage(work) {
  const CH = findChrome(); if (!CH) throw new Error('ไม่พบ Chrome (ตั้งตัวแปร CHROME)');
  CHP.sweep('ci-');
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-')), port = 9800 + Math.floor(Math.random() * 150);
  const flags = ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', '--mute-audio'];
  if (process.platform === 'linux') flags.push('--no-sandbox', '--disable-dev-shm-usage');
  const ch = spawn(CH, [...flags, 'about:blank'], { stdio: 'ignore' });
  let ws, id = 0; const pend = new Map();
  try {
    let wsu; for (let i = 0; i < 75 && !wsu; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = l.find(x => x.type === 'page'); if (p) wsu = p.webSocketDebuggerUrl } catch (e) { } if (!wsu) await sleep(200) }
    if (!wsu) throw new Error('เปิด Chrome ไม่ได้');
    ws = new WebSocket(wsu); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j });
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const p = pend.get(d.id); pend.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result) } };
    const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })) });
    const run = async (fn, ...args) => {
      const r = await send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, timeout: 120000 });
      if (r.exceptionDetails) throw new Error('ในหน้า Chrome: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text));
      return r.result.value;
    };
    return await work(run);
  } finally { try { ws && ws.close() } catch (e) { } await CHP.close(ch, prof) }
}
module.exports = { withPage, findChrome };
