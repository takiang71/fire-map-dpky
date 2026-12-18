// ใบรับรองตัวกลางสำหรับ www2.dnp.go.th (18 ธ.ค. 69)
// เว็บกรมอุทยานฯ เปลี่ยนเป็น HTTPS (HTTP ตอบ 301) แต่ส่งมาเฉพาะใบรับรองของตัวเอง ขาดใบตัวกลาง "RapidSSL TLS RSA CA G1" (DigiCert)
//   เบราว์เซอร์/curl ของ Windows หาใบตัวกลางเองได้ แต่ Node ไม่หา → UNABLE_TO_VERIFY_LEAF_SIGNATURE
// จึงเพิ่มใบตัวกลาง (ข้อมูลสาธารณะ ออกโดย DigiCert Global Root G2 ที่ Node เชื่อถืออยู่แล้ว) — ยังตรวจใบรับรองเต็มรูปแบบ ไม่ได้ปิดการตรวจ
// ใบตัวกลางหมดอายุ 2 พ.ย. 2570 · ถ้าต้นทางเปลี่ยนผู้ออกใบรับรอง ข้อความผิดพลาดจะบอก (errTh)
const fs = require('fs'), path = require('path'), tls = require('tls');
const PEM = path.join(__dirname, 'rapidssl-g1.pem');
function addCA() {
  if (typeof tls.setDefaultCACertificates !== 'function') return false; /* Node < 22.19 / 24.5 */
  const S = new Set(tls.getCACertificates('default')); S.add(fs.readFileSync(PEM, 'utf8').trim());
  tls.setDefaultCACertificates([...S]); return true;
}
// ข้อความผิดพลาดที่คนอ่านเข้าใจ (ขึ้นกล่องบนเว็บผ่าน data/dfr/local_status.json)
function errTh(e) {
  const c = (e && e.cause && e.cause.code) || (e && e.code) || '', m = (e && e.message) || String(e);
  if (/CERT|VERIFY|SIGNATURE|SELF_SIGNED/.test(c)) return 'ใบรับรอง HTTPS ของเว็บกรมอุทยานฯ ตรวจไม่ผ่าน (' + c + ')';
  if (e && e.name === 'TimeoutError' || /TIMEOUT|TIMEDOUT/.test(c)) return 'เว็บกรมอุทยานฯ ไม่ตอบภายในเวลา';
  if (/ENOTFOUND|EAI_AGAIN/.test(c)) return 'หาเว็บกรมอุทยานฯ ไม่พบ (อินเทอร์เน็ต/DNS)';
  if (/ECONN|EHOSTUNREACH|ENETUNREACH|SOCKET/.test(c)) return 'เชื่อมต่อเว็บกรมอุทยานฯ ไม่ได้ (' + c + ')';
  return m.replace(/\s+/g, ' ').slice(0, 140) + (c ? ' (' + c + ')' : '');
}
// เลือกบรรทัดที่บอกสาเหตุจากผลลัพธ์ของ sync_dnpfwi: "สาเหตุ: …" > บรรทัดสุดท้ายที่ไม่ใช่ stack/Assertion
function pickErr(lines) {
  const L = (lines || []).map(s => String(s).trim()).filter(Boolean), a = L.filter(s => s.startsWith('สาเหตุ: ')).at(-1);
  if (a) return a.slice(8);
  return L.filter(s => !/^at |^Assertion failed|^[{}\]]|^code:|^Node\.js v/.test(s)).at(-1) || '';
}
module.exports = { addCA, errTh, pickErr, PEM };
