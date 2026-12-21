// unit_ci.js --cache (site.yml): git tree + Node รุ่นเดิม และผ่านรอบก่อน ≤6 ชม. = ข้าม · ล้ม/เก่า/คีย์ต่าง/ไฟล์เสีย = รัน
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
test('unit_ci skip: ข้ามเฉพาะคีย์เดียวกัน + ผ่าน + ไม่เกิน 6 ชม.', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'uci-')), 'unit.json');
  process.argv.push('--cache', f);
  try {
    delete require.cache[require.resolve('../scripts/unit_ci.js')];
    const { skip, MAX_AGE } = require('../scripts/unit_ci.js'), now = Date.parse('2026-12-21T12:00:00Z');
    const w = o => fs.writeFileSync(f, JSON.stringify(o));
    assert.equal(skip('k', now), false, 'ไม่มีไฟล์');
    w({ key: 'k', ok: true, at: '2026-12-21T11:00:00Z' }); assert.equal(skip('k', now), true);
    assert.equal(skip('x', now), false, 'tree ต่าง'); assert.equal(skip(null, now), false, 'ไม่มีคีย์ (มีไฟล์ค้าง commit)');
    w({ key: 'k', ok: false, at: '2026-12-21T11:00:00Z' }); assert.equal(skip('k', now), false, 'ล้ม = รันใหม่');
    w({ key: 'k', ok: true, at: new Date(now - MAX_AGE - 1).toISOString() }); assert.equal(skip('k', now), false, 'เกิน 6 ชม.');
    w({ key: 'k', ok: true, at: '2026-12-21T13:00:00Z' }); assert.equal(skip('k', now), false, 'เวลาอนาคต');
    fs.writeFileSync(f, '{bad'); assert.equal(skip('k', now), false, 'ไฟล์เสีย');
  } finally { process.argv.splice(process.argv.indexOf('--cache'), 2) }
});
