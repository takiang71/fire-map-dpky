// อ่าน GIF (เฟรมแรก) ไม่ต้องติดตั้งแพ็กเกจ — ใช้อ่านแผนที่วันแล้งต่อเนื่อง (CDD) ของกรมอุตุฯ (sync_cdd.js)
// คืน {w, h, idx: Uint8Array w*h (ลำดับสีในพาเลต), pal: [[r,g,b], …], tr: ลำดับสีโปร่งใสหรือ -1}
function readGIF(buf) {
  const sig = buf.toString('latin1', 0, 6);
  if (sig !== 'GIF87a' && sig !== 'GIF89a') throw new Error('ไม่ใช่ไฟล์ GIF');
  const w = buf.readUInt16LE(6), h = buf.readUInt16LE(8), f = buf[10];
  let o = 13, pal = null, tr = -1;
  const rdPal = n => { const p = []; for (let i = 0; i < n; i++) p.push([buf[o + i * 3], buf[o + i * 3 + 1], buf[o + i * 3 + 2]]); o += n * 3; return p };
  if (f & 0x80) pal = rdPal(1 << ((f & 7) + 1));
  while (o < buf.length) {
    const b = buf[o++];
    if (b === 0x21) {
      const lab = buf[o++];
      if (lab === 0xf9 && buf[o] === 4 && (buf[o + 1] & 1)) tr = buf[o + 4];
      while (buf[o]) o += buf[o] + 1;
      o++;
    } else if (b === 0x2c) {
      const ix = buf.readUInt16LE(o), iy = buf.readUInt16LE(o + 2), iw = buf.readUInt16LE(o + 4), ih = buf.readUInt16LE(o + 6), lf = buf[o + 8];
      o += 9;
      if (lf & 0x80) pal = rdPal(1 << ((lf & 7) + 1));
      if (!pal) throw new Error('GIF ไม่มีพาเลต');
      const ms = buf[o++], parts = [];
      while (buf[o]) { parts.push(buf.subarray(o + 1, o + 1 + buf[o])); o += buf[o] + 1 }
      const px = lzw(Buffer.concat(parts), ms, iw * ih);
      const idx = new Uint8Array(w * h);
      const rows = [];
      if (lf & 0x40) { for (let p = 0; p < 4; p++) for (let y = [0, 4, 2, 1][p]; y < ih; y += [8, 8, 4, 2][p]) rows.push(y) }
      else for (let y = 0; y < ih; y++) rows.push(y);
      rows.forEach((y, r) => { for (let x = 0; x < iw; x++) if (iy + y < h && ix + x < w) idx[(iy + y) * w + ix + x] = px[r * iw + x] });
      return { w, h, idx, pal, tr };
    } else if (b === 0x3b) break;
    else throw new Error('GIF เสีย: บล็อก 0x' + b.toString(16));
  }
  throw new Error('GIF ไม่มีภาพ');
}
function lzw(d, ms, n) {
  const out = new Uint8Array(n), clr = 1 << ms, eoi = clr + 1;
  let size = ms + 1, next = eoi + 1, bits = 0, acc = 0, p = 0, prev = -1;
  const pre = new Int32Array(4096), suf = new Uint8Array(4096), len = new Uint16Array(4096);
  for (let i = 0; i < clr; i++) { pre[i] = -1; suf[i] = i; len[i] = 1 }
  const first = c => { while (pre[c] >= 0) c = pre[c]; return suf[c] };
  const emit = c => { const L = len[c]; let q = p + L - 1; for (let k = c; k >= 0 && q >= p; k = pre[k]) { if (q < n) out[q] = suf[k]; q-- } p += L };
  for (let i = 0; i < d.length && p < n; i++) {
    acc |= d[i] << bits; bits += 8;
    while (bits >= size && p < n) {
      const c = acc & ((1 << size) - 1); acc >>>= size; bits -= size;
      if (c === clr) { size = ms + 1; next = eoi + 1; prev = -1; continue }
      if (c === eoi) return out;
      if (prev < 0) { emit(c); prev = c; continue }
      const k = c < next ? first(c) : first(prev);
      if (next < 4096) { pre[next] = prev; suf[next] = k; len[next] = len[prev] + 1; next++ }
      emit(c < next - 1 || c !== next - 1 ? c : next - 1);
      prev = c;
      if (next === 1 << size && size < 12) size++;
    }
  }
  return out;
}
module.exports = { readGIF };
