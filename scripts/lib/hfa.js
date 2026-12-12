// อ่านไฟล์ ERDAS Imagine (.img / HFA) แบบไม่บีบอัด (ชุดแผนที่ภูมิประเทศ L7018 กรมแผนที่ทหาร ใน D:\TOPO_L7018)
// ไม่ใช้ GDAL: อ่านต้นไม้ node ของ HFA เฉพาะชนิดที่ต้องใช้ — Eimg_Layer (ขนาด/บล็อก) · Edms_State (ตำแหน่งบล็อก) · Eprj_MapInfo (พิกัด) · Eprj_Datum
// ข้อจำกัด: รับเฉพาะ u8 (pixelType 3) บล็อกไม่บีบอัด (ชุดนี้ทุกไฟล์) — เจอบล็อกบีบอัดจะ throw
'use strict';
const fs = require('fs');

function str(b, o) { const n = b.readUInt32LE(o), p = o + 8; return [b.toString('latin1', p, p + n).replace(/\0[\s\S]*$/, ''), p + n] }

/* หัวไฟล์: { layers:[{w,h,bw,bh,pt,blk:[{off,size,valid,comp}]}], mapInfo:{pro,ulx,uly,lrx,lry,px,py,units}, datum } */
function hfaInfo(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const rd = (p, n) => { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, p); return b };
    if (rd(0, 15).toString('latin1') !== 'EHFA_HEADER_TAG') throw new Error('ไม่ใช่ไฟล์ HFA: ' + file);
    const F = rd(rd(16, 4).readUInt32LE(0), 18), out = { layers: [] };
    (function walk(pos) {
      while (pos) {
        const b = rd(pos, 136), next = b.readUInt32LE(0), child = b.readUInt32LE(12), dp = b.readUInt32LE(16), ds = b.readUInt32LE(20);
        const type = b.toString('latin1', 88, 120).replace(/\0[\s\S]*$/, '');
        if (ds && ds < 4e6) {
          if (type === 'Eimg_Layer') { const d = rd(dp, ds); out.layers.push({ w: d.readUInt32LE(0), h: d.readUInt32LE(4), pt: d.readUInt16LE(10), bw: d.readUInt32LE(12), bh: d.readUInt32LE(16) }) }
          else if (type === 'Edms_State' && out.layers.length) {
            const d = rd(dp, ds), n = d.readUInt32LE(0), L = out.layers[out.layers.length - 1]; L.blk = [];
            for (let i = 0; i < n; i++) { const o = 22 + i * 14; L.blk.push({ off: d.readUInt32LE(o + 2), size: d.readUInt32LE(o + 6), valid: d.readUInt16LE(o + 10), comp: d.readUInt16LE(o + 12) }) }
          } else if (type === 'Eprj_MapInfo' && !out.mapInfo) {
            const d = rd(dp, ds); let [pro, o] = str(d, 0); const v = k => d.readDoubleLE(o + k);
            const ulx = v(8), uly = v(16); o += 24; const lrx = v(8), lry = v(16); o += 24; const px = v(8), py = v(16); o += 24;
            out.mapInfo = { pro, ulx, uly, lrx, lry, px, py, units: str(d, o)[0] };
          } else if (type === 'Eprj_Datum' && !out.datum) out.datum = str(rd(dp, ds), 0)[0];
        }
        if (child) walk(child);
        pos = next;
      }
    })(F.readUInt32LE(8));
    return out;
  } finally { fs.closeSync(fd) }
}

/* ขอบเขตจริงของภาพ (ขอบพิกเซล ไม่ใช่กึ่งกลาง): W E S N */
function hfaBounds(I) { const m = I.mapInfo; return { W: m.ulx - m.px / 2, E: m.lrx + m.px / 2, N: m.uly + m.py / 2, S: m.lry - m.py / 2 } }

/* อ่านทั้งภาพ → [Uint8Array w*h ต่อแบนด์] */
function hfaRead(file, I) {
  I = I || hfaInfo(file);
  const buf = fs.readFileSync(file);
  return I.layers.map(L => {
    if (L.pt !== 3) throw new Error('รองรับเฉพาะ u8: ' + file);
    const out = new Uint8Array(L.w * L.h), bpr = Math.ceil(L.w / L.bw);
    L.blk.forEach((B, i) => {
      if (!B.valid) return;
      if (B.comp) throw new Error('บล็อกบีบอัด (ยังไม่รองรับ): ' + file);
      const x0 = (i % bpr) * L.bw, y0 = Math.floor(i / bpr) * L.bh, cw = Math.min(L.bw, L.w - x0);
      for (let r = 0; r < L.bh && y0 + r < L.h; r++) { const s = B.off + r * L.bw; out.set(buf.subarray(s, s + cw), (y0 + r) * L.w + x0) }
    });
    return out;
  });
}

module.exports = { hfaInfo, hfaBounds, hfaRead };
