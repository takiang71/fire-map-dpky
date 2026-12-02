// ตัวอ่าน Excel รุ่นเก่า (.xls = BIFF8 ใน OLE Compound File) แบบไม่ต้องติดตั้งแพ็กเกจ — ใช้กับ "ค่าดัชนีไฟป่าประจำวันเพื่อปรับป้าย" ของ FDRS กรมอุทยานฯ
// (scripts/sync_dnpfwi.js) · รองรับ: SST (+CONTINUE), LABELSST, LABEL, NUMBER, RK, MULRK, FORMULA ผลเป็นตัวเลข · ชีตแรกเท่านั้น (หรือ sheet = ลำดับ)
// readXls(buf, sheet=0) → [[ค่าช่อง…], …] (แถวว่าง = [])
'use strict';
function cfbStream(b, want = /^(Workbook|Book)$/) {
  if (b.readUInt32LE(0) !== 0xE011CFD0 || b.readUInt32LE(4) !== 0xE11AB1A1) throw new Error('ไม่ใช่ไฟล์ OLE (.xls)');
  const ss = 1 << b.readUInt16LE(30), mss = 1 << b.readUInt16LE(32), nFat = b.readUInt32LE(44), dir0 = b.readUInt32LE(48), cut = b.readUInt32LE(56);
  const mfat0 = b.readUInt32LE(60), nMfat = b.readUInt32LE(64), difat0 = b.readUInt32LE(68), nDifat = b.readUInt32LE(72);
  const sec = i => b.subarray(512 + i * ss, 512 + (i + 1) * ss);
  const difat = []; for (let i = 0; i < 109; i++) difat.push(b.readInt32LE(76 + i * 4));
  for (let d = difat0, k = 0; k < nDifat && d >= 0; k++) { const s = sec(d); for (let i = 0; i < ss / 4 - 1; i++) difat.push(s.readInt32LE(i * 4)); d = s.readInt32LE(ss - 4) }
  const fat = []; for (let i = 0; i < nFat; i++) { const s = sec(difat[i]); for (let j = 0; j < ss / 4; j++) fat.push(s.readInt32LE(j * 4)) }
  const chain = (s0, F, max = 1e6) => { const o = []; for (let s = s0; s >= 0 && o.length < max; s = F[s]) o.push(s); return o };
  const read = s0 => Buffer.concat(chain(s0, fat).map(sec));
  const dir = read(dir0), ents = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) { const nl = dir.readUInt16LE(o + 64); ents.push({ name: dir.toString('utf16le', o, o + Math.max(0, nl - 2)), type: dir[o + 66], start: dir.readInt32LE(o + 116), size: dir.readUInt32LE(o + 120) }) }
  const e = ents.find(x => x.type === 2 && want.test(x.name)); if (!e) throw new Error('ไม่พบสตรีม Workbook');
  if (e.size >= cut) return read(e.start).subarray(0, e.size);
  // สตรีมเล็กอยู่ใน mini stream ของ root
  const root = read(ents[0].start), mfat = []; for (const s of chain(mfat0, fat, nMfat || 1e6)) { const S = sec(s); for (let j = 0; j < ss / 4; j++) mfat.push(S.readInt32LE(j * 4)) }
  return Buffer.concat(chain(e.start, mfat).map(i => root.subarray(i * mss, (i + 1) * mss))).subarray(0, e.size);
}
const rk = v => { let x; if (v & 2) x = v >> 2; else { const t = Buffer.alloc(8); t.writeInt32LE(v & 0xfffffffc, 4); x = t.readDoubleLE(0) } return v & 1 ? x / 100 : x };
function readXls(buf, sheet = 0) {
  const w = cfbStream(buf);
  // ระเบียน (ต่อ CONTINUE เข้ากับระเบียนก่อนหน้า แต่จำจุดต่อไว้สำหรับ SST)
  const R = []; for (let p = 0; p + 4 <= w.length;) { const t = w.readUInt16LE(p), l = w.readUInt16LE(p + 2); R.push({ t, d: w.subarray(p + 4, p + 4 + l), p }); p += 4 + l }
  const sst = []; let bofs = 0, rows = [], cur = -1;
  for (let i = 0; i < R.length; i++) {
    const { t, d } = R[i];
    if (t === 0x0809) { bofs++; cur = bofs - 2; continue }   /* BOF: 1 = workbook globals, 2.. = ชีต */
    if (t === 0x00FC) { // SST + CONTINUE
      const segs = [d]; while (R[i + 1] && R[i + 1].t === 0x003C) segs.push(R[++i].d);
      let si = 0, b = segs[0], o = 8; const n = b.readUInt32LE(4);
      const next = () => { si++; b = segs[si]; o = 0 };
      for (let k = 0; k < n && b; k++) {
        if (o >= b.length) next();
        const cch = b.readUInt16LE(o), fl = b[o + 2]; o += 3; let rt = 0, sz = 0;
        if (fl & 8) { rt = b.readUInt16LE(o); o += 2 } if (fl & 4) { sz = b.readUInt32LE(o); o += 4 }
        let s = '', left = cch, hi = fl & 1;
        while (left > 0) { if (o >= b.length) { next(); hi = b[0] & 1; o = 1 } const av = hi ? (b.length - o) >> 1 : b.length - o, tk = Math.min(left, av); s += hi ? b.toString('utf16le', o, o + tk * 2) : b.toString('latin1', o, o + tk); o += hi ? tk * 2 : tk; left -= tk }
        let skip = rt * 4 + sz; while (skip > 0) { const a = Math.min(skip, b.length - o); o += a; skip -= a; if (skip > 0) next() }
        sst.push(s);
      }
      continue;
    }
    if (cur !== sheet) continue;
    const put = (r, c, v) => { (rows[r] = rows[r] || [])[c] = v };
    if (t === 0x00FD) put(d.readUInt16LE(0), d.readUInt16LE(2), sst[d.readUInt32LE(6)]);
    else if (t === 0x0204) { const n = d.readUInt16LE(6), hi = d[8] & 1; put(d.readUInt16LE(0), d.readUInt16LE(2), hi ? d.toString('utf16le', 9, 9 + n * 2) : d.toString('latin1', 9, 9 + n)) }
    else if (t === 0x0203) put(d.readUInt16LE(0), d.readUInt16LE(2), d.readDoubleLE(6));
    else if (t === 0x027E) put(d.readUInt16LE(0), d.readUInt16LE(2), rk(d.readInt32LE(6)));
    else if (t === 0x00BD) { const r = d.readUInt16LE(0); let c = d.readUInt16LE(2); const last = d.readUInt16LE(d.length - 2); for (let q = 4; c <= last; q += 6, c++) put(r, c, rk(d.readInt32LE(q + 2))) }
    else if (t === 0x0006 && d.readUInt16LE(12) !== 0xFFFF) put(d.readUInt16LE(0), d.readUInt16LE(2), d.readDoubleLE(6));
    else if (t === 0x000A && bofs >= 2 && cur === sheet) break;
  }
  return Array.from(rows, r => r ? Array.from(r, v => v === undefined ? null : v) : []);
}
module.exports = { readXls, cfbStream };
