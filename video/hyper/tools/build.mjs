/* ประกอบไฟล์ฉาก: src/*.html (มี /*F*​/ = ฟอนต์) → compositions/*.html และ index.html */
import fs from 'fs';
const U = { thai: 'U+0E01-0E5B,U+200C-200D,U+25CC', latin: 'U+0000-00FF,U+2013-2014,U+2018-201D,U+2022,U+2026' };
const F = Object.entries(U).flatMap(([s, u]) => [400, 600, 800].map(w => `@font-face{font-family:"Noto TH";font-weight:${w};src:url("assets/fonts/noto-sans-thai-${s}-${w}.woff2") format("woff2");unicode-range:${u}}`)).join('\n');
const put = s => s.split('/*F*/').join(F + '\n*{margin:0;padding:0;box-sizing:border-box}');
for (const f of fs.readdirSync('src')) fs.writeFileSync(f === 'index.html' ? 'index.html' : 'compositions/' + f, put(fs.readFileSync('src/' + f, 'utf8')));
console.log('ok', fs.readdirSync('src').join(' '));
