/* รวมภาพหลายไฟล์เป็นแผ่นเดียวไว้ตรวจ: node tutorial/sheet.mjs out.jpg คอลัมน์ กว้าง a.jpg b.jpg … */
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import path from 'path'; import { CHROME } from '../record/lib.mjs';
const [out, c, w, ...f] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new' }), p = await b.newPage();
await p.setViewport({ width: c * w, height: 400 });
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${c},${w}px);font:14px sans-serif">` + f.map(x => `<div><img style="width:100%;display:block" src="data:image/jpeg;base64,${fs.readFileSync(x).toString('base64')}">${path.basename(x)}</div>`).join(''));
await p.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 75 }); await b.close();
