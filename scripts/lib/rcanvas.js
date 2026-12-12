// ผืนภาพเมอร์เคเตอร์ครอบแนวเขต (cons + resp + พื้นที่เฝ้าระวังพิเศษ) + เขียนไทล์ PNG พาเลตทุกซูม — ใช้กับ NDMI (sync_ndmi.js / build_ndmi_base.js)
// ตรรกะเดียวกับ month() ของ sync_fuel.js (ซูมต่ำ = ค่าที่พบบ่อยสุดของ 2×2 · กริดเจ้าของพิกเซล = ศูนย์กลางกริด MGRS ที่ใกล้สุด) แยกออกมาโดยไม่แตะ sync_fuel
const fs = require('fs'), path = require('path');
const { GEO, WATCH } = require('./area');
const { owner, gridCenter } = require('./tamroypao');
const { palettePNG } = require('./png');

const BB = [...GEO.cons.features, ...GEO.resp.features, ...WATCH.map(a => ({ geometry: { coordinates: a.c } }))].reduce((b, f) => { f.geometry.coordinates.forEach(p => p[0].forEach(([x, y]) => { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y) })); return b }, [1e9, 1e9, -1e9, -1e9]);
const lon2t = (lo, z) => (lo + 180) / 360 * 2 ** z, lat2t = (la, z) => (1 - Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / Math.PI) / 2 * 2 ** z;
const t2lon = (x, z) => x / 2 ** z * 360 - 180, t2lat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI;

// ผืนภาพซูม z: ไทล์ tx0..tx1 × ty0..ty1 (256 พิกเซล/ไทล์) + ลองจิจูด/ละติจูดกลางพิกเซล
function canvas(z) {
  const tx0 = Math.floor(lon2t(BB[0], z)), tx1 = Math.floor(lon2t(BB[2], z)), ty0 = Math.floor(lat2t(BB[3], z)), ty1 = Math.floor(lat2t(BB[1], z));
  const W = (tx1 - tx0 + 1) * 256, H = (ty1 - ty0 + 1) * 256;
  return { z, x0: tx0, y0: ty0, W, H, LON: Float64Array.from({ length: W }, (_, i) => t2lon(tx0 + (i + .5) / 256, z)), LAT: Float64Array.from({ length: H }, (_, j) => t2lat(ty0 + (j + .5) / 256, z)) };
}
// ดัชนีพิกเซลของผืนภาพ C ที่ลองจิจูด/ละติจูด (−1 = นอกผืน)
function at(C, lo, la) {
  const i = Math.floor((lon2t(lo, C.z) - C.x0) * 256), j = Math.floor((lat2t(la, C.z) - C.y0) * 256);
  return i < 0 || j < 0 || i >= C.W || j >= C.H ? -1 : j * C.W + i;
}
// กริดเจ้าของต่อพิกเซล (ลำดับใน gs) — gs = รายชื่อกริด MGRS
function owners(C, gs) {
  const gl = gs.map((g, i) => [i, gridCenter(g)]), own = new Uint8Array(C.W * C.H);
  for (let j = 0; j < C.H; j++) for (let i = 0; i < C.W; i++) own[j * C.W + i] = owner(C.LON[i], C.LAT[j], gl);
  return own;
}
// เขียนไทล์ซูม zmax (ผืน C ค่า px 0–n, 0 = โปร่งใส) ถึง zmin ลง out/<z>/<x>/<y>.png → { tiles: {z: ["x_y"]}, bytes }
function pyramid(out, C, px, zmin, PAL) {
  fs.rmSync(out, { recursive: true, force: true });
  const tiles = {}, A = PAL.map((_, i) => i ? 255 : 0);
  let L = { z: C.z, x0: C.x0, y0: C.y0, W: C.W, H: C.H, px }, bytes = 0;
  for (; ;) {
    const nx = L.W / 256, ny = L.H / 256, list = tiles[L.z] = [];
    for (let ty = 0; ty < ny; ty++) for (let tx = 0; tx < nx; tx++) {
      const p = new Uint8Array(65536); let any = false;
      for (let y = 0; y < 256; y++) { const r = L.px.subarray((ty * 256 + y) * L.W + tx * 256, (ty * 256 + y) * L.W + tx * 256 + 256); p.set(r, y * 256); if (!any && r.some(v => v)) any = true }
      if (!any) continue;
      const d = path.join(out, String(L.z), String(L.x0 + tx)); fs.mkdirSync(d, { recursive: true });
      const png = palettePNG(256, 256, p, PAL, A); fs.writeFileSync(path.join(d, (L.y0 + ty) + '.png'), png); bytes += png.length;
      list.push((L.x0 + tx) + '_' + (L.y0 + ty));
    }
    if (L.z === zmin) break;
    const x0 = L.x0 >> 1, y0 = L.y0 >> 1, ox = (L.x0 - x0 * 2) * 256, oy = (L.y0 - y0 * 2) * 256;
    const W2 = (((L.x0 + nx - 1) >> 1) - x0 + 1) * 256, H2 = (((L.y0 + ny - 1) >> 1) - y0 + 1) * 256, q = new Uint8Array(W2 * H2), c = new Uint8Array(PAL.length);
    for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) {
      c.fill(0); let best = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const sx = i * 2 + dx - ox, sy = j * 2 + dy - oy; if (sx < 0 || sy < 0 || sx >= L.W || sy >= L.H) continue;
        const v = L.px[sy * L.W + sx]; if (v && ++c[v] > c[best]) best = v;
      }
      q[j * W2 + i] = best;
    }
    L = { z: L.z - 1, x0, y0, W: W2, H: H2, px: q };
  }
  return { tiles, bytes };
}

module.exports = { BB, lon2t, lat2t, t2lon, t2lat, canvas, at, owners, pyramid };
