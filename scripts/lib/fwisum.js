// สรุประดับอันตรายไฟป่า FWI/FFMC ของกลุ่มป่า — FDRS กรมอุทยานฯ (ผู้ใช้สั่ง 2 ธ.ค. 69 ใช้แทน TFDRS) ใช้ในสรุปประจำวัน LINE/Telegram + แดชบอร์ด ?dash
// อ่าน data/dfr/index.json ของ scripts/sync_dnpfwi.js (สัดส่วนพื้นที่แต่ละชั้นต่อพื้นที่อนุรักษ์ จากจุดตัวอย่างทุก 0.02° ในแนวเขต — ชุดเดียวกับตารางบนหน้าเว็บ)
//   ต้นทางให้แค่ "ชั้น" 4 ระดับ ไม่มีตัวเลข: FWI ต่ำ/ปานกลาง/สูง/รุนแรง · FFMC ยาก/ปานกลาง/ง่าย/ง่ายมาก
//   + ชั้นรายหน่วยงานจากตาราง Excel "ค่าดัชนีไฟป่าประจำวันเพื่อปรับป้าย" (ของวันของรอบเท่านั้น · ค่าอาจต่างจากแผนที่ — กรมฯ เผยแพร่สองชุด)
// วันที่ใช้ = วันนี้ (เวลาไทย) เป็นต้นไป ≤n วัน · ต้นทางออก ~07:20 น. → สรุป 07:00 น. ใช้พยากรณ์วันนี้ของรอบเมื่อวาน (ตาราง Excel = ของเมื่อวาน ไม่แสดง)
// ไม่มีวันนี้หรือรอบเก่ากว่า 3 วัน = null (ไม่แสดง)
// คืน { run, cls, src, days:[{ d, k, km, c (ชั้นที่ครอบคลุมพื้นที่มากสุด 0..3), sh:[สัดส่วน 4 ชั้น], hi (% พื้นที่ระดับสูง+รุนแรง), top:{k,n,hi,c}, ffmc:{c,sh,hi}, st:[[ชื่อสั้น,FWI 0..3,FFMC 0..3]] }] }
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', '..', 'data', 'dfr', 'index.json');
const NAME = ['ต่ำ', 'ปานกลาง', 'สูง', 'รุนแรง'], NAMEF = ['ยาก', 'ปานกลาง', 'ง่าย', 'ง่ายมาก'];
const AREA = { ky: 'อช.เขาใหญ่', tl: 'อช.ทับลาน', ps: 'อช.ปางสีดา', tp: 'อช.ตาพระยา', dy: 'ขสป.ดงใหญ่', ks: 'ขหล.โคกสูง', kc: 'ขหล.เขาฉกรรจ์' };
const pct = v => Math.round(v * 1000) / 10;
const dom = sh => sh.reduce((b, v, i) => v > sh[b] ? i : b, 0);
const short = n => String(n || '').replace(/^สถานีควบคุมไฟป่า/, 'สถานีฯ ').replace(/^หน่วยดับไฟป่าเคลื่อนที่/, 'หน่วยฯ ').replace(/^ศูนย์ปฏิบัติการไฟป่า/, 'ศูนย์ฯ ').replace(/^ศูนย์ส่งเสริมการควบคุมไฟป่า/, 'ศูนย์ ').replace(/^หน่วยส่งเสริมการควบคุมไฟป่า/, 'หน่วยส่งเสริมฯ ').trim();
function fwiSummary(now = Date.now(), n = 2, file = FILE) {
  let j; try { j = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { return null }
  const today = new Date(now + 7 * 36e5).toISOString().slice(0, 10);
  if (!j || !j.run || Date.parse(today) - Date.parse(j.run) > 3 * 864e5) return null;
  const days = (j.days || []).filter(d => d.d >= today && d.a && d.a.all && d.a.all.FWI).slice(0, n).map(d => {
    const A = d.a.all, sh = A.FWI, hiOf = s => pct(s[2] + s[3]);
    const top = Object.keys(AREA).filter(k => d.a[k] && d.a[k].FWI).sort((x, y) => (d.a[y].FWI[2] + d.a[y].FWI[3]) - (d.a[x].FWI[2] + d.a[x].FWI[3]) || dom(d.a[y].FWI) - dom(d.a[x].FWI))[0];
    const st = d.k === 0 && j.stD === j.run ? (j.st || []).filter(s => s.k && s.FWI).map(s => [short(s.n), s.FWI - 1, s.FFMC ? s.FFMC - 1 : null]) : [];
    return { d: d.d, k: d.k, km: d.km, c: dom(sh), sh, hi: hiOf(sh),
      top: top ? { k: top, n: AREA[top], hi: hiOf(d.a[top].FWI), c: dom(d.a[top].FWI) } : null,
      ffmc: A.FFMC ? { c: dom(A.FFMC), sh: A.FFMC, hi: hiOf(A.FFMC) } : null, st };
  });
  if (!days.length || days[0].d !== today) return null;
  return { run: j.run, cls: { FWI: NAME, FFMC: NAMEF }, days, src: { n: 'FDRS กรมอุทยานฯ', k: 'ปรับปรุง', t: Date.parse(j.lm) || Date.parse(j.upd) || null } };
}
module.exports = { fwiSummary, FWN: NAME, FFN: NAMEF };
if (require.main === module) console.log(JSON.stringify(fwiSummary(process.env.FWI_NOW ? Date.parse(process.env.FWI_NOW) : Date.now()), null, 1));
