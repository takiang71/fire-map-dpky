// อ่าน Excel รุ่นเก่า (.xls, BIFF5/BIFF8 ใน Compound File) — ชีตแรก → แถวของค่า (ตัวเลข/ข้อความ)
// ใช้กับ DryDay.xls ของกรมอุตุฯ (BIFF5 "Book") ใน scripts/sync_cdd.js · ไม่รองรับไฟล์เข้ารหัส/สูตรที่ให้ข้อความ (คืนค่าว่าง)
// .xlsx ใช้ scripts/lib/xlsx.js แทน
function cfbStream(b, want) { /* Compound File Binary → เนื้อของ stream ชื่อใดชื่อหนึ่งใน want */
  if (b.length < 512 || b.readUInt32LE(0) !== 0xE011CFD0) throw new Error('ไม่ใช่ไฟล์ .xls (Compound File)');
  const ss = 1 << b.readUInt16LE(30), mss = 1 << b.readUInt16LE(32), nfat = b.readUInt32LE(44), dir0 = b.readInt32LE(48);
  const cut = b.readUInt32LE(56), mf0 = b.readInt32LE(60), dif0 = b.readInt32LE(68);
  const sec = n => 512 + n * ss;
  const difat = []; for (let i = 0; i < 109; i++) difat.push(b.readInt32LE(76 + i * 4));
  for (let s = dif0, k = 0; s >= 0 && k < 1000; k++) { for (let i = 0; i < ss / 4 - 1; i++) difat.push(b.readInt32LE(sec(s) + i * 4)); s = b.readInt32LE(sec(s) + ss - 4) }
  const fat = []; for (const s of difat.slice(0, nfat)) if (s >= 0) for (let i = 0; i < ss / 4; i++) fat.push(b.readInt32LE(sec(s) + i * 4));
  const chain = s => { const o = []; for (let k = 0; s >= 0 && k < fat.length + 1; k++) { o.push(b.subarray(sec(s), sec(s) + ss)); s = fat[s] } return Buffer.concat(o) };
  const dir = chain(dir0); let root = null, hit = null;
  for (let i = 0; i * 128 + 128 <= dir.length; i++) {
    const e = dir.subarray(i * 128, i * 128 + 128), nl = e.readUInt16LE(64); if (nl < 2) continue;
    const name = e.subarray(0, nl - 2).toString('utf16le'), ent = { type: e[66], start: e.readInt32LE(116), size: e.readUInt32LE(120) };
    if (ent.type === 5) root = ent; else if (want.includes(name) && !hit) hit = ent;
  }
  if (!hit) throw new Error('ไม่พบ stream ' + want.join('/'));
  if (hit.size >= cut) return chain(hit.start).subarray(0, hit.size);
  const ms = chain(root.start), mfat = []; const mfb = chain(mf0); for (let i = 0; i + 4 <= mfb.length; i += 4) mfat.push(mfb.readInt32LE(i));
  const o = []; for (let s = hit.start, k = 0; s >= 0 && k < mfat.length + 1; k++) { o.push(ms.subarray(s * mss, s * mss + mss)); s = mfat[s] }
  return Buffer.concat(o).subarray(0, hit.size);
}

const rk = v => { let x; if (v & 2) x = v >> 2; else { const t = Buffer.alloc(8); t.writeInt32LE(v & 0xfffffffc, 4); x = t.readDoubleLE(0) } return v & 1 ? x / 100 : x };

/** readXls(buf) → [[ค่า,…],…] ของชีตแรก (ช่องว่าง = '') */
function readXls(buf) {
  const wb = cfbStream(buf, ['Workbook', 'Book']);
  const recs = []; for (let p = 0; p + 4 <= wb.length;) { const t = wb.readUInt16LE(p), l = wb.readUInt16LE(p + 2); recs.push([t, wb.subarray(p + 4, p + 4 + l)]); p += 4 + l }
  let ver = 0x600, cp = 'latin1', sheets = 0; const sst = [], cells = {};
  const put = (r, c, v) => { (cells[r] = cells[r] || {})[c] = v };
  const s8 = d => { try { return new TextDecoder(cp).decode(d) } catch (e) { return d.toString('latin1') } };
  for (let k = 0; k < recs.length; k++) {
    const [t, d] = recs[k];
    if (t === 0x809) { if (d.readUInt16LE(2) === 0x10) { sheets++; if (sheets > 1) break } else ver = d.readUInt16LE(0); continue } /* BOF: 0x10 = ชีต */
    if (t === 0x42) { const c = d.readUInt16LE(0); cp = c === 874 ? 'windows-874' : c === 1200 ? 'utf-16le' : c >= 1250 && c <= 1258 ? 'windows-' + c : 'latin1'; continue }
    if (t === 0xFC) { /* SST (BIFF8) + CONTINUE */
      const bufs = [d]; for (let j = k + 1; recs[j] && recs[j][0] === 0x3C; j++) bufs.push(recs[j][1]);
      let bi = 0, q = 8, cur = bufs[0]; const n = d.readUInt32LE(4);
      for (let i = 0; i < n; i++) {
        if (q >= cur.length) { bi++; cur = bufs[bi]; q = 0 } if (!cur) break;
        const cch = cur.readUInt16LE(q); let fl = cur[q + 2]; q += 3; let rt = 0, sz = 0;
        if (fl & 8) { rt = cur.readUInt16LE(q); q += 2 } if (fl & 4) { sz = cur.readInt32LE(q); q += 4 }
        let s = '', left = cch;
        while (left > 0) {
          const w = fl & 1 ? 2 : 1, can = Math.min(left, Math.floor((cur.length - q) / w));
          s += w === 2 ? cur.subarray(q, q + can * 2).toString('utf16le') : cur.subarray(q, q + can).toString('latin1'); q += can * w; left -= can;
          if (left > 0) { bi++; cur = bufs[bi]; if (!cur) break; fl = cur[0]; q = 1 }
        }
        q += rt * 4 + sz; while (cur && q > cur.length) { q -= cur.length; bi++; cur = bufs[bi] }
        sst.push(s);
      }
      continue;
    }
    if (!sheets) continue;
    const r = d.length >= 4 ? d.readUInt16LE(0) : 0, c = d.length >= 4 ? d.readUInt16LE(2) : 0;
    if (t === 0xFD) put(r, c, sst[d.readUInt32LE(6)] ?? '');
    else if (t === 0x203) put(r, c, d.readDoubleLE(6));
    else if (t === 0x27E || t === 0x7E) put(r, c, rk(d.readInt32LE(6)));
    else if (t === 0xBD) { let cc = c; for (let q = 4; q + 6 <= d.length - 2; q += 6) put(r, cc++, rk(d.readInt32LE(q + 2))) }
    else if (t === 0x204) { const n = d.readUInt16LE(6); if (ver >= 0x600) { const f = d[8]; put(r, c, f & 1 ? d.subarray(9, 9 + n * 2).toString('utf16le') : d.subarray(9, 9 + n).toString('latin1')) } else put(r, c, s8(d.subarray(8, 8 + n))) }
    else if (t === 0x06) { if (d.readUInt16LE(12) !== 0xFFFF) put(r, c, d.readDoubleLE(6)) }
  }
  const rows = []; for (const r of Object.keys(cells).map(Number).sort((a, b) => a - b)) {
    const o = cells[r], m = Math.max(...Object.keys(o).map(Number)), a = []; for (let i = 0; i <= m; i++) a.push(o[i] === undefined ? '' : o[i]); rows[r] = a;
  }
  for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
  return rows;
}

module.exports = { readXls };
