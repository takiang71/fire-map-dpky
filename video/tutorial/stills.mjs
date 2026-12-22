/* ภาพตรวจจากวิดีโอที่ตัดต่อแล้ว: node tutorial/stills.mjs <bundle> <out.jpg> Tut03:300 Tut05:900 … */
import { selectComposition, renderStill, openBrowser } from '@remotion/renderer'; import { execFileSync } from 'child_process'; import path from 'path'; import { ROOT } from '../record/lib.mjs';
const [b, out, ...L] = process.argv.slice(2), br = await openBrowser('chrome'), S = path.join(ROOT, 'tutorial/shots');
const f = await Promise.all(L.map(async x => { const [id, n] = x.split(':'), c = await selectComposition({ serveUrl: b, id, puppeteerInstance: br }), o = path.join(S, `st-${id}-${n}.jpg`); await renderStill({ serveUrl: b, composition: c, output: o, frame: +n, imageFormat: 'jpeg', scale: .5, puppeteerInstance: br }); return o; }));
await br.close({ silent: true }); execFileSync('node', [path.join(ROOT, 'tutorial/sheet.mjs'), out, '2', '900', ...f]);
