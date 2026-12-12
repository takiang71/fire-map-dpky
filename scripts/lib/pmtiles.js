// เขียน/อ่าน PMTiles v3 (ไฟล์ไทล์ไฟล์เดียว — https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md)
// ใช้กับชั้นแผนที่ภูมิประเทศ L7018 (scripts/build_topo.js → Cloudflare R2 → worker/layers.mjs อ่านด้วยตัวอ่านแบบเดียวกัน)
// ไดเรกทอรีไม่บีบอัด (internal compression = 1 none) · ไทล์ไม่บีบอัดซ้ำ (WebP อยู่แล้ว) · ไดเรกทอรีราก ≤16 KB ที่เหลือแตกเป็น leaf
'use strict';

/* ลำดับฮิลเบิร์ตตามสเปก (pmtiles.js zxyToTileId) */
function zxyToId(z, x, y) {
  let acc = 0; for (let i = 0; i < z; i++) acc += 4 ** i;
  const n = 2 ** z, xy = [x, y]; let d = 0;
  for (let s = n / 2; s >= 1; s /= 2) {
    const rx = (xy[0] & s) > 0 ? 1 : 0, ry = (xy[1] & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) { if (rx === 1) { xy[0] = s - 1 - xy[0]; xy[1] = s - 1 - xy[1] } const t = xy[0]; xy[0] = xy[1]; xy[1] = t }
  }
  return acc + d;
}

function varint(a, v) { while (v >= 0x80) { a.push((v % 0x80) | 0x80); v = Math.floor(v / 0x80) } a.push(v) }
function rdVar(b, p) { let v = 0, m = 1, c; do { c = b[p.i++]; v += (c & 0x7f) * m; m *= 128 } while (c & 0x80); return v }

/* entries: [{id, off, len, run}] เรียงตาม id */
function serDir(E) {
  const a = []; varint(a, E.length);
  let last = 0; for (const e of E) { varint(a, e.id - last); last = e.id }
  for (const e of E) varint(a, e.run);
  for (const e of E) varint(a, e.len);
  E.forEach((e, i) => varint(a, i > 0 && e.off === E[i - 1].off + E[i - 1].len ? 0 : e.off + 1));
  return Buffer.from(a);
}
function deserDir(b) {
  const p = { i: 0 }, n = rdVar(b, p), E = [];
  let last = 0; for (let i = 0; i < n; i++) { last += rdVar(b, p); E.push({ id: last }) }
  for (const e of E) e.run = rdVar(b, p);
  for (const e of E) e.len = rdVar(b, p);
  E.forEach((e, i) => { const v = rdVar(b, p); e.off = v === 0 && i > 0 ? E[i - 1].off + E[i - 1].len : v - 1 });
  return E;
}

/* tiles: [{z,x,y,data:Buffer}] → Buffer ทั้งไฟล์ · meta = วัตถุ JSON · opt: {type:4 webp, bounds:[W,S,E,N], center:[lon,lat,z]} */
function pmWrite(tiles, meta, opt = {}) {
  const T = tiles.map(t => ({ id: zxyToId(t.z, t.x, t.y), z: t.z, data: t.data })).sort((a, b) => a.id - b.id);
  for (let i = 1; i < T.length; i++) if (T[i].id === T[i - 1].id) throw new Error('ไทล์ซ้ำ id ' + T[i].id);
  const parts = [], E = []; let off = 0;
  for (const t of T) { E.push({ id: t.id, off, len: t.data.length, run: 1 }); parts.push(t.data); off += t.data.length }
  const data = Buffer.concat(parts);
  let root = serDir(E), leaves = Buffer.alloc(0);
  if (127 + root.length > 16384) {
    for (let per = 4096; ; per *= 2) {
      const L = [], R = []; let lo = 0;
      for (let i = 0; i < E.length; i += per) { const b = serDir(E.slice(i, i + per)); R.push({ id: E[i].id, off: lo, len: b.length, run: 0 }); L.push(b); lo += b.length }
      root = serDir(R); leaves = Buffer.concat(L);
      if (127 + root.length <= 16384) break;
    }
  }
  const mj = Buffer.from(JSON.stringify(meta || {})), H = Buffer.alloc(127);
  const rootOff = 127, metaOff = rootOff + root.length, leafOff = metaOff + mj.length, dataOff = leafOff + leaves.length;
  H.write('PMTiles', 0, 'latin1'); H[7] = 3;
  const u64 = (o, v) => H.writeBigUInt64LE(BigInt(v), o);
  u64(8, rootOff); u64(16, root.length); u64(24, metaOff); u64(32, mj.length); u64(40, leafOff); u64(48, leaves.length); u64(56, dataOff); u64(64, data.length);
  u64(72, T.length); u64(80, T.length); u64(88, T.length);
  H[96] = 1; H[97] = 1; H[98] = 1; H[99] = opt.type || 4;
  H[100] = Math.min(...T.map(t => t.z)); H[101] = Math.max(...T.map(t => t.z));
  const b = opt.bounds || [-180, -85, 180, 85], c = opt.center || [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, H[100]], e7 = v => Math.round(v * 1e7);
  H.writeInt32LE(e7(b[0]), 102); H.writeInt32LE(e7(b[1]), 106); H.writeInt32LE(e7(b[2]), 110); H.writeInt32LE(e7(b[3]), 114);
  H[118] = c[2]; H.writeInt32LE(e7(c[0]), 119); H.writeInt32LE(e7(c[1]), 123);
  return Buffer.concat([H, root, mj, leaves, data]);
}

function pmHeader(b) {
  if (b.toString('latin1', 0, 7) !== 'PMTiles' || b[7] !== 3) throw new Error('ไม่ใช่ PMTiles v3');
  const n = o => Number(b.readBigUInt64LE(o));
  return { rootOff: n(8), rootLen: n(16), metaOff: n(24), metaLen: n(32), leafOff: n(40), leafLen: n(48), dataOff: n(56), dataLen: n(64), tiles: n(72),
    ic: b[97], tc: b[98], type: b[99], minz: b[100], maxz: b[101], bounds: [102, 106, 110, 114].map(o => b.readInt32LE(o) / 1e7) };
}
/* หา entry ใน directory (binary search; run>0 = ไทล์ · run 0 = leaf) */
function findEntry(E, id) {
  let lo = 0, hi = E.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (E[m].id < id) lo = m + 1; else if (E[m].id > id) hi = m - 1; else return E[m] }
  if (hi >= 0) { const e = E[hi]; if (e.run === 0) return e; if (id - e.id < e.run) return e }
  return null;
}
/* อ่านไทล์จาก Buffer ทั้งไฟล์ (ใช้ในเทสต์/ตรวจผล) */
function pmGet(b, z, x, y) {
  const H = pmHeader(b), id = zxyToId(z, x, y);
  let E = deserDir(b.subarray(H.rootOff, H.rootOff + H.rootLen));
  for (let d = 0; d < 4; d++) {
    const e = findEntry(E, id); if (!e) return null;
    if (e.run > 0) return b.subarray(H.dataOff + e.off, H.dataOff + e.off + e.len);
    E = deserDir(b.subarray(H.leafOff + e.off, H.leafOff + e.off + e.len));
  }
  return null;
}

/* ทุกไทล์ในไฟล์ (เดิน root + leaf) → [[id, Buffer]] เรียงตาม id · run>1 = id ติดกันใช้ข้อมูลเดียวกัน (ไทล์ซ้ำ) */
function pmEach(b) {
  const H = pmHeader(b), out = [], walk = (o, l, d) => { if (d > 4) throw new Error('ไดเรกทอรีซ้อนลึกเกิน');
    for (const e of deserDir(b.subarray(o, o + l))) {
      if (e.run === 0) walk(H.leafOff + e.off, e.len, d + 1);
      else { const t = b.subarray(H.dataOff + e.off, H.dataOff + e.off + e.len); for (let r = 0; r < e.run; r++) out.push([e.id + r, t]) } } };
  walk(H.rootOff, H.rootLen, 0); return out.sort((p, q) => p[0] - q[0]);
}
module.exports = { zxyToId, serDir, deserDir, pmWrite, pmHeader, pmGet, findEntry, pmEach };
