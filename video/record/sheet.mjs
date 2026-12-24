/* รวมภาพหลายไฟล์เป็นแผ่นเดียวไว้ดู: node record/sheet.mjs out.jpg คอลัมน์ ภาพ... */
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import { CHROME } from './lib.mjs';
const [out, col, ...f] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new' }), p = await b.newPage();
await p.setViewport({ width: 1800, height: 900 });
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${col},1fr);gap:4px;font:16px sans-serif">${f.map(x => `<div>${x.split(/[\\/]/).pop()}<img style="width:100%;display:block" src="data:image/jpeg;base64,${fs.readFileSync(x).toString('base64')}"></div>`).join('')}`);
await p.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 80 }); await b.close();
