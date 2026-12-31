/* ฉบับดูออนไลน์ในคู่มือ: node tutorial/web.mjs [โฟลเดอร์ out ของวิดีโอ] [--html] [--only=intro|field|tutorial]
   out/firemap-highlight-v27.mp4 (แนะนำระบบ) + firemap-tutorial.mp4 + firemap-field-mode.mp4 → manual/video/*.mp4 (720p) + ภาพปก + รายการบทใน manual/index.html (ระหว่าง <!--VID …-->)
   เรนเดอร์วิดีโอใหม่แล้วรันซ้ำ */
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process'; import { fileURLToPath } from 'url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), FFMPEG = path.join(ROOT, 'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe');
const OUT = process.argv.slice(2).find(a => !a.startsWith('--')) || path.join(ROOT, 'out'), MAN = path.join(ROOT, '../manual'), DIR = path.join(MAN, 'video'), FF = process.env.FFMPEG || FFMPEG; fs.mkdirSync(DIR, { recursive: true });
/* ช่องสุดท้าย = รหัส YouTube (1080p · ผู้ใช้อัปเอง) — วิดีโอเปลี่ยนแล้ว YouTube แทนไฟล์เดิมไม่ได้ ต้องอัปใหม่และแก้รหัสที่นี่ แล้วรัน --html */
/* ช่องหลังรหัส = ตัวเลือก: ps วินาทีของภาพปก · dur ความยาว (ไม่มี .srt) · au ข้อความเสียง · รหัสว่าง '' = เล่นไฟล์บนเว็บอย่างเดียว */
const LIST = [['intro', 'firemap-highlight-v27', 'video-intro', 'รู้จักระบบใน 5 นาที', process.env.YT_INTRO ?? 'jfX46AejHEc', { ps: 11, dur: 299, au: 'มีเสียงบรรยายไทย' }], ['tutorial', 'firemap-tutorial', 'video-web', 'สอนการใช้งานเว็บ', 'gvIKjDVzs5o'], ['field', 'firemap-field-mode', 'video-field', 'สอนโหมดภาคสนาม (มือถือ)', '_2IIC63_Ixs']].filter(x => !process.argv.some(a => a.startsWith('--only=')) || process.argv.includes('--only=' + x[0]));
const ff = a => new Promise((r, x) => { const p = spawn(FF, ['-y', '-v', 'error', ...a]); let e = ''; p.stderr.on('data', d => e += d); p.on('close', c => c ? x(new Error(e)) : r()); });
/* --html = ไม่บีบอัดใหม่ แก้เฉพาะรายการบท */
if (!process.argv.includes('--html')) await Promise.all(LIST.map(async ([n, f, , , , o = {}]) => { const s = path.join(OUT, f + '.mp4');
  await ff(['-i', s, '-vf', 'scale=1280:720:flags=lanczos:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-g', '150', '-threads', '4', '-c:a', 'aac', '-ac', '1', '-b:a', '64k', '-movflags', '+faststart', path.join(DIR, n + '.mp4')]);
  await ff(['-ss', String(o.ps || 3), '-i', s, '-frames:v', '1', '-vf', 'scale=960:-1', '-q:v', '5', path.join(DIR, n + '.jpg')]); }));
const F = path.join(MAN, 'index.html'); let h = fs.readFileSync(F, 'utf8');
for (const [n, f, id, title, yt, o = {}] of LIST) {
  const ch = fs.readFileSync(path.join(OUT, f + '-chapters.txt'), 'utf8').replace(/^\ufeff/, '').trim().split(/\r?\n/).map(l => { const m = l.match(/^(\d+):(\d+) (.*)$/); return [m[1] * 60 + +m[2], m[1] + ':' + m[2], m[3].replace(/^บทที่ (\d+) /, '$1. ')]; });
  const e = o.dur ? [0, 0, 0, o.dur] : [...fs.readFileSync(path.join(OUT, f + '.srt'), 'utf8').matchAll(/--> (\d+):(\d+):(\d+)/g)].pop(), min = Math.round(e[1] * 60 + +e[2] + e[3] / 60), mb = Math.round(fs.statSync(path.join(DIR, n + '.mp4')).size / 1e6), v = fs.statSync(path.join(DIR, n + '.mp4')).size.toString(36);
  const block = `<h3 id="${id}">${title}</h3>
<div class="vd"${yt ? ` data-yt="${yt}"` : ''} data-n="วิดีโอ${title}"><video controls preload="none" playsinline poster="video/${n}.jpg" width="1280" height="720" aria-label="วิดีโอ${title}"><source src="video/${n}.mp4?v=${v}" type="video/mp4"><source src="https://takiang71.github.io/fire-map-dpky/manual/video/${n}.mp4?v=${v}" type="video/mp4">เบราว์เซอร์นี้เล่นวิดีโอไม่ได้ — <a href="https://takiang71.github.io/fire-map-dpky/manual/video/${n}.mp4">เปิดไฟล์วิดีโอ</a></video>
<p class="vdm">ยาวราว ${min} นาที · ${o.au || 'มีเสียงบรรยายและคำบรรยายไทย'}${yt ? ` · <a href="https://youtu.be/${yt}" target="_blank" rel="noopener">เปิดใน YouTube</a> (เลือกความละเอียดได้ถึง 1080p)` : ''}<button type="button" class="vdf" hidden>เล่นไฟล์จากเว็บนี้แทน (720p)</button> · <a href="https://takiang71.github.io/fire-map-dpky/manual/video/${n}.mp4" download="FireMapDPKY-${n}.mp4">ดาวน์โหลดเก็บไว้ดูแบบออฟไลน์</a> (720p ราว ${mb} MB)</p>
<ol class="vdc" aria-label="ข้ามไปแต่ละบท">${ch.map(([t, m, s]) => `<li><button type="button" data-t="${t}"><b>${m}</b> ${s}</button></li>`).join('')}</ol></div>`;
  const a = `<!--VID ${n}-->`, b = `<!--/VID ${n}-->`, i = h.indexOf(a), j = h.indexOf(b); if (i < 0 || j < i) throw new Error('ไม่พบ ' + a + ' ในคู่มือ'); h = h.slice(0, i + a.length) + '\n' + block + '\n' + h.slice(j); console.log(n, ch.length, 'บท', min, 'นาที', mb, 'MB');
}
fs.writeFileSync(F, h);
