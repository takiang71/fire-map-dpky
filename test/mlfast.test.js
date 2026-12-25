// mlFast (index.html, 25 ธ.ค. 69): ตรวจไวยากรณ์สไตล์โดยไม่คัดลอกทุกชั้นของแผนที่ — ผลตรวจต้องเหมือนเดิม และรุ่นของ MapLibre ยังมีโครงที่พึ่งพา
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { grab, load } = require('./helpers.cjs');
const { mlFast } = load(grab(/function mlFast\(P\)\{.*\}(?=\n)/), ['mlFast'], {});
const LIB = fs.readFileSync(path.join(__dirname, '..', 'app', 'vendor', 'maplibre-gl.min.js'), 'utf8');

/* ย่อจาก Style ของ MapLibre 4.7.1: serialize() คัดลอกทุกชั้น · _validate() ส่งสไตล์ให้ตัวตรวจ */
const mk = () => class {
  constructor(n) { this.copied = 0; this.L = Array.from({ length: n }, (_, i) => ({ id: 'l' + i })); this.err = [] }
  _serializeByIds() { this.copied += this.L.length; return this.L.map(l => ({ ...l })) }
  serialize() { return { sources: { a: 1 }, glyphs: 'g', layers: this._serializeByIds() } }
  _validate(f, key, v, x, o = {}) { if (o.validate === false) return false; const e = f({ key, value: v, style: this.serialize() }); this.err.push(...e); return e.length > 0 }
};
test('ตรวจได้ผลเดิม แต่ไม่คัดลอกชั้นอื่น · serialize() นอกการตรวจยังได้ครบทุกชั้น', () => {
  const S = mk(), a = new S(50), seen = [], chk = o => { seen.push(o.style); return o.value === 'ผิด' ? [o.key] : [] };
  assert.equal(mlFast(S.prototype), 1);
  assert.equal(a._validate(chk, 'k1', 'ถูก'), false); assert.equal(a._validate(chk, 'k2', 'ผิด'), true); assert.deepEqual(a.err, ['k2']);
  assert.equal(a._validate(chk, 'k3', 'ผิด', null, { validate: false }), false);
  assert.equal(a.copied, 0, 'ไม่คัดลอกเลยระหว่างตรวจ'); assert.deepEqual(seen[0], { sources: { a: 1 }, glyphs: 'g', layers: [] });
  assert.equal(a.serialize().layers.length, 50); assert.equal(a.copied, 50);
});
test('ตัวตรวจ throw = กลับมาคัดลอกตามปกติ · เรียกซ้ำไม่ห่อสองชั้น · ไลบรารีไม่มีเมธอด = ไม่แตะ', () => {
  const S = mk(), a = new S(3); mlFast(S.prototype); const v = S.prototype._validate;
  assert.throws(() => a._validate(() => { throw new Error('x') }, 'k', 1), /x/); assert.equal(a.serialize().layers.length, 3);
  assert.equal(mlFast(S.prototype), 0); assert.equal(S.prototype._validate, v);
  class N { _validate() { return 'เดิม' } } assert.equal(mlFast(N.prototype), 0); assert.equal(new N()._validate(), 'เดิม');
});
test('MapLibre ที่ใช้: ตัวตรวจอ่านรายการชั้นแค่ 2 ที่ (ชื่อซ้ำเมื่อมี arrayIndex, ชั้นแบบ ref) — เปลี่ยนรุ่นแล้วไม่ตรง = ตรวจใหม่ก่อนใช้ mlFast', () => {
  assert.match(LIB, /_validate\([\w,]+=\{\}\)\{return\(![\w]+\|\|!1!==\w+\.validate\)&&\w+\(this,\w+\.call\([\w.]+,[\w.]+\(\{key:\w+,style:this\.serialize\(\),value:/);
  assert.match(LIB, /_serializeByIds\(/); assert.match(LIB, /this\._validate\([\w.]+\.layer,"layers\."\+\w+,\w+,\{arrayIndex:-1\},\w+\)/);
  const i = LIB.indexOf('duplicate layer id'), z = LIB.slice(i - 400, i + 600); assert.ok(i > 0);
  assert.equal((z.match(/\b\w+\.layers\b/g) || []).length, 2, 'จำนวนที่อ่าน style.layers'); assert.match(z, /for\(let \w+=0;\w+<\w+\.arrayIndex;\w+\+\+\)/);
  const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'); assert.doesNotMatch(h, /addLayer\(\{[^\n]{0,120}\bref:/, 'แอปไม่ใช้ชั้นแบบ ref');
  assert.match(h, /const map=new maplibregl\.Map\([^\n]+\n\/\*[\s\S]{0,700}?\*\/\nfunction mlFast[^\n]+\ntry\{mlFast\(Object\.getPrototypeOf\(map\.style\)\)\}catch\(e\)\{dbg\('mlFast',e\)\}/, 'เรียกทันทีหลังสร้างแผนที่');
});
