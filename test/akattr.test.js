// AK ตาราง Attribute ของชั้นใน Layer Manager (11 ธ.ค. 69 ผู้ใช้ขอ: เพิ่ม/แก้ไขข้อมูลในตาราง Attribute ของชั้นที่สร้าง/นำเข้า)
//  - ฟังก์ชันล้วนในบล็อก lz-ul (akCols akParse akName akAddF akRenF akDelF akTypeF akSet akDelRows akSnap akRest) ดึงจาก index.html มารันใน Node
//  - ฟิลด์ + ชนิดเก็บใน fc._ft · ค่าว่าง = ลบคีย์ · ผิด = ไม่แก้อะไรเลย · ย้อนกลับได้ทุกการแก้
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');

const SRC = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKT=[\s\S]*?)\nfunction akShow\(/);
const W = load(SRC, ['AKT', 'akInfer', 'akCols', 'akTy', 'akParse', 'akName', 'akAddF', 'akRenF', 'akDelF', 'akTypeF', 'akSet', 'akDelRows', 'akSnap', 'akRest']);
const fc = () => ({
  type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { _id: 'a', _c: '#f00', name: 'หมุด 1', ระยะ: 3, สถานะ: 'ดับแล้ว' }, geometry: { type: 'Point', coordinates: [101.5, 14.3] } },
    { type: 'Feature', properties: { _id: 'b', name: 'แนวกันไฟ', ระยะ: 1.5, วัน: '2026-12-01' }, geometry: { type: 'LineString', coordinates: [[101.5, 14.3], [101.6, 14.4]] } },
    { type: 'Feature', properties: { _id: 'c', วัน: '2026-11-30' }, geometry: { type: 'Point', coordinates: [101.7, 14.5] } },
  ]
});

test('akCols: ฟิลด์จากค่าในวัตถุตามลำดับที่พบ (ไม่รวม name/description/_) · เดาชนิด: ตัวเลขจริงทุกค่า = n, ปปปป-ดด-วว = d · _ft มาก่อน', () => {
  assert.deepEqual(W.akCols(fc()), [['ระยะ', 'n'], ['สถานะ', 't'], ['วัน', 'd']]);
  const f = fc(); f._ft = [['วัน', 't'], ['ใหม่', 'n'], ['_x', 't'], ['name', 't'], ['ผิด', 'z']];
  assert.deepEqual(W.akCols(f), [['วัน', 't'], ['ใหม่', 'n'], ['ระยะ', 'n'], ['สถานะ', 't']]);
  assert.equal(W.akInfer(['5', 6]), 't', 'สตริงตัวเลขจาก KML/CSV ไม่เดาเป็นตัวเลข (กันรหัส 007 เพี้ยน)');
  assert.equal(W.akInfer([null, '']), 't');
  assert.equal(W.akTy(fc(), 'name'), 't');
});

test('akParse: ตัวเลข (ตัดจุลภาค) · วันที่ ค.ศ./พ.ศ. ว/ด/ปปปป → ปปปป-ดด-วว · ผิด = {e} · ว่าง = null', () => {
  assert.deepEqual(W.akParse('1,234.5', 'n'), { v: 1234.5 });
  assert.deepEqual(W.akParse(' -3 ', 'n'), { v: -3 });
  assert.ok(W.akParse('12a', 'n').e);
  assert.deepEqual(W.akParse('', 'n'), { v: null });
  assert.deepEqual(W.akParse('5/12/2569', 'd'), { v: '2026-12-05' });
  assert.deepEqual(W.akParse('2026-2-3', 'd'), { v: '2026-02-03' });
  assert.ok(W.akParse('31/2/2026', 'd').e, 'วันที่ไม่มีจริง');
  assert.ok(W.akParse('พรุ่งนี้', 'd').e);
  assert.deepEqual(W.akParse(' ข้อความ ', 't'), { v: 'ข้อความ' });
  assert.deepEqual(W.akParse(42, 't'), { v: '42' });
});

test('akAddF: เพิ่มฟิลด์ + ค่าเริ่มต้นทุกแถว · ชื่อซ้ำ/ขึ้นต้น _/name/ว่าง = ผิดและไม่แก้', () => {
  const f = fc();
  assert.equal(W.akAddF(f, 'จนท.', 'n', '5'), '');
  assert.deepEqual(f.features.map(x => x.properties['จนท.']), [5, 5, 5]);
  assert.deepEqual(f._ft.at(-1), ['จนท.', 'n']);
  assert.equal(W.akAddF(f, 'หมายเหตุ', 't', ''), '');
  assert.ok(!('หมายเหตุ' in f.features[0].properties), 'ไม่มีค่าเริ่มต้น = ไม่ใส่คีย์');
  assert.ok(W.akCols(f).some(c => c[0] === 'หมายเหตุ'), 'ฟิลด์ว่างยังอยู่ (เก็บใน _ft)');
  const s = JSON.stringify(f);
  for (const [n, t, v] of [['ระยะ', 't', ''], ['_x', 't', ''], ['name', 't', ''], [' ', 't', ''], ['ก', 'n', 'abc'], ['ข', 'q', '']]) assert.ok(W.akAddF(f, n, t, v), n);
  assert.equal(JSON.stringify(f), s, 'ผิดแล้วไม่แก้อะไรเลย');
});

test('akRenF / akDelF: เปลี่ยนชื่อย้ายค่าทุกแถว · ชื่อชนฟิลด์อื่น = ผิด · ลบฟิลด์ลบค่าทุกแถว', () => {
  const f = fc();
  assert.equal(W.akRenF(f, 'ระยะ', 'ระยะทาง'), '');
  assert.deepEqual(f.features.map(x => x.properties['ระยะทาง']), [3, 1.5, undefined]);
  assert.ok(!f.features.some(x => 'ระยะ' in x.properties));
  assert.deepEqual(W.akCols(f)[0], ['ระยะทาง', 'n'], 'คงลำดับและชนิด');
  assert.ok(W.akRenF(f, 'ระยะทาง', 'วัน'));
  assert.equal(W.akRenF(f, 'วัน', 'วัน'), '');
  assert.equal(W.akDelF(f, 'สถานะ'), '');
  assert.ok(!f.features.some(x => 'สถานะ' in x.properties) && !W.akCols(f).some(c => c[0] === 'สถานะ'));
  assert.ok(W.akDelF(f, 'ไม่มี'));
});

test('akTypeF: แปลงชนิดทั้งคอลัมน์ · มีค่าที่แปลงไม่ได้ = ผิดพร้อมจำนวน ไม่แก้อะไร', () => {
  const f = fc();
  assert.equal(W.akTypeF(f, 'ระยะ', 't'), '');
  assert.deepEqual(f.features.map(x => x.properties['ระยะ']), ['3', '1.5', undefined]);
  assert.equal(W.akTypeF(f, 'ระยะ', 'n'), '');
  assert.deepEqual(f.features.map(x => x.properties['ระยะ']), [3, 1.5, undefined]);
  const s = JSON.stringify(f), e = W.akTypeF(f, 'สถานะ', 'n');
  assert.match(e, /1 ค่า.*ดับแล้ว/);
  assert.equal(JSON.stringify(f), s);
});

test('akSet / akDelRows: ใส่ค่าหลายแถวตามชนิด · ว่าง = ลบคีย์ · ฟิลด์ใหม่เข้า _ft · ลบแถว', () => {
  const f = fc();
  assert.equal(W.akSet(f, new Set(['a', 'c']), 'ระยะ', '2,000'), '');
  assert.deepEqual(f.features.map(x => x.properties['ระยะ']), [2000, 1.5, 2000]);
  assert.ok(W.akSet(f, new Set(['b']), 'ระยะ', 'ไกล'));
  assert.equal(f.features[1].properties['ระยะ'], 1.5);
  assert.equal(W.akSet(f, new Set(['a']), 'name', ''), '');
  assert.ok(!('name' in f.features[0].properties));
  assert.equal(W.akSet(f, new Set(['b']), 'วัน', '1/1/2570'), '');
  assert.equal(f.features[1].properties['วัน'], '2027-01-01');
  assert.ok(W.akSet(f, new Set(['a']), '_c', 'x'), 'ฟิลด์ภายในแก้ไม่ได้');
  assert.equal(W.akDelRows(f, new Set(['b'])), 1);
  assert.deepEqual(f.features.map(x => x.properties._id), ['a', 'c']);
});

test('akSnap / akRest: ย้อนกลับได้ทั้งค่า ฟิลด์ (_ft) และแถวที่ลบ', () => {
  const f = fc(), s0 = JSON.stringify(f);
  let u = W.akSnap(f); W.akAddF(f, 'x', 'n', '1'); W.akRest(f, u);
  assert.equal(JSON.stringify(f), s0);
  u = W.akSnap(f); W.akDelRows(f, new Set(['a', 'b'])); W.akRest(f, u);
  assert.equal(JSON.stringify(f), s0);
  u = W.akSnap(f); W.akRenF(f, 'ระยะ', 'ร'); W.akSet(f, new Set(['c']), 'name', 'ใหม่'); W.akRest(f, u);
  assert.equal(JSON.stringify(f), s0);
});

// ฟอร์มหลังวาด (11 ธ.ค. 69 ผู้ใช้สั่ง "ให้ฟอร์มหลังวาดตรวจชนิดฟิลด์ด้วย"): udSaveF เรียก akKvFix(ชั้น, kv) ก่อนบันทึก
const KV = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(function akKvFix\([\s\S]*?)\nfunction akPh\(/);
const KF = load(SRC + '\n' + KV, ['akKvFix']).akKvFix;
test('akKvFix: ฟิลด์ที่ชั้นมี = แปลงตามชนิด (ตัวเลขตัดจุลภาค · วันที่ พ.ศ. → ISO · ข้อความคงข้อความ) · ว่าง = ไม่ใส่ · ผิด = ข้อความผิด · หัวข้อใหม่ไม่แตะ', () => {
  const l = { fc: fc() }; l.fc._ft = [['รหัส', 't']];
  const kv = { ระยะ: '1,500', วัน: '5/12/2569', สถานะ: 'ปกติ', รหัส: 12, ใหม่: 7, ว่าง: '' };
  assert.equal(KF(l, kv), '');
  assert.deepEqual(kv, { ระยะ: 1500, วัน: '2026-12-05', สถานะ: 'ปกติ', รหัส: '12', ใหม่: 7, ว่าง: '' });
  assert.match(KF(l, { ระยะ: 'ไกล' }), /"ระยะ" ต้องเป็นตัวเลข/);
  assert.match(KF(l, { วัน: '31/2/2569' }), /ต้องเป็นวันที่/);
  const k3 = { ระยะ: '' }; assert.equal(KF(l, k3), ''); assert.deepEqual(k3, {}, 'ฟิลด์ตัวเลขว่าง = ไม่ใส่คีย์');
  assert.equal(KF(null, { a: 1 }), '');
});
