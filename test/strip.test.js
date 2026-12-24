// scripts/lib/stripjs.js (25 ธ.ค. 69): ตัดหมายเหตุออกจากโค้ดที่เผยแพร่ — ความหมายของโค้ดต้องเหมือนเดิมทุกบล็อกของ index.html
//  · เทียบต้นไม้ไวยากรณ์ (AST) ก่อน/หลังด้วยตัวแยกคำ acorn ที่มากับ Node (--expose-internals ในโปรเซสลูก) · ไม่มี acorn ในรุ่นนั้น = ข้ามเฉพาะข้อนั้น
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), { spawnSync } = require('child_process');
const { HTML, ROOT } = require('./helpers.cjs'), { stripJs, stripCss, stripHtml } = require('../scripts/lib/stripjs');
const { splitEmb, splitLz, splitApp, pubJs, pwaFiles } = require('../scripts/build_site');
const lines = s => s.split('\n').length;

test('stripJs: สตริง template regex ที่หน้าตาเหมือนหมายเหตุต้องไม่ถูกแตะ · หมายเหตุหายหมด', () => {
  for (const [s, o] of [
    ["a='//x';b=\"/*y*/\";// ท้าย\nc=1", "a='//x';b=\"/*y*/\";\nc=1"],
    ['`//a ${b/* ใน */+`/*c*/${d}`} */`/2/* e */', '`//a ${b+`/*c*/${d}`} */`/2'.replace('b+', 'b +')],
    ['x=/[/*]\\/\\/"/g.test(s)/* n */?1:2', 'x=/[/*]\\/\\/"/g.test(s)?1:2'],
    ['if(a)/\\/\\*/.test(b)// z', 'if(a)/\\/\\*/.test(b)'],
    ['a=b/c/d;/* q */e=(f)/g/h', 'a=b/c/d;e=(f)/g/h'],
    ['i++/2;j--/* k *//3', 'i++/2;j-- /3'],
    ['r=[1]/2;s={a:1}/2/* t */', 'r=[1]/2;s={a:1}/2'],
    ['return/* a */b', 'return b'], ['return/* a\n */b', 'return\nb'], ['a/* 1 */+/* 2 */+b', 'a + +b'],
    ['x.return/2;y.if(z)/2', 'x.return/2;y.if(z)/2'], ['f(()=>{/* ว่าง */})', 'f(()=>{})'], ['u=1.5.toFixed()/2/* n */', 'u=1.5.toFixed()/2'],
    ['/*ORB-LIB-BEGIN*/a/*dsKpi-end*/;b=/*xss-ok*/c', '/*ORB-LIB-BEGIN*/a/*dsKpi-end*/;b=/*xss-ok*/c'], ['/*! lic */a;/* @license M */', '/*! lic */a;/* @license M */'],
    ['ไทย=1;/* หมายเหตุ */ไทย2=ไทย/2//x', 'ไทย=1;ไทย2=ไทย/2'],
  ]) assert.equal(stripJs(s), o, s);
  for (const s of ["a='x", 'a=`x', 'a=/x', '/* x', 'a)}', '(a']) assert.throws(() => stripJs(s), /stripJs/, s);
});

test('stripCss / stripHtml: สตริงและ url() ไม่แตะ · บล็อกข้อมูลและแท็กที่มี src/id ไม่แตะ · จำนวนบรรทัดเท่าเดิม', () => {
  assert.equal(stripCss('a{b:url(http://x/*y*/z)}/* n\n m */c{d:"/*e*/"}'), 'a{b:url(http://x/*y*/z)}\nc{d:"/*e*/"}');
  const h = '<!-- a\nb --><style id="q">x{}/* c */</style><script>/* d */let a=1</script><script type="application/json" id="j">{"k":"/* e */ <!-- f -->"}</script><script src="g.js"></script>';
  assert.equal(stripHtml(h), '\n<style id="q">x{}</style><script>let a=1</script><script type="application/json" id="j">{"k":"/* e */ <!-- f -->"}</script><script src="g.js"></script>');
});

test('index.html จริง: ทุกบล็อก AST เท่าเดิม จำนวนบรรทัดเท่าเดิม ไม่เหลือหมายเหตุนอกรายการเก็บ · ตัดซ้ำได้ผลเดิม', t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'strip-'));
  try {
    const B = [], re = /<script(?: type="text\/x-lazy" id="lz-\w+")?>/g; let i = 0;
    for (; ;) { const a = HTML.indexOf('<script', i); if (a < 0) break; const gt = HTML.indexOf('>', a), e = HTML.indexOf('</script>', gt); i = e + 9; re.lastIndex = 0; if (re.test(HTML.slice(a, gt + 1))) B.push(HTML.slice(gt + 1, e)) }
    assert.ok(B.length > 50, 'บล็อกโค้ด ' + B.length);
    const O = B.map(s => stripJs(s)); let n0 = 0, n1 = 0;
    B.forEach((s, k) => { assert.equal(lines(O[k]), lines(s), 'บล็อก ' + k); assert.equal(stripJs(O[k]), O[k]); new vm.Script(O[k]); n0 += Buffer.byteLength(s); n1 += Buffer.byteLength(O[k]) });
    assert.ok(n1 < n0 * 0.9, `เล็กลงจริง ${n0} → ${n1}`);
    fs.writeFileSync(path.join(d, 'in.json'), JSON.stringify([B, O]));
    fs.writeFileSync(path.join(d, 'ast.cjs'), `let A;try{A=require('internal/deps/acorn/acorn/dist/acorn')}catch(e){console.log('NOACORN');process.exit(0)}
const [B,O]=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8')),ast=(s,c)=>JSON.stringify(A.parse(s,{ecmaVersion:'latest',onComment:c}),(k,v)=>k==='start'||k==='end'?undefined:typeof v==='bigint'||v instanceof RegExp?String(v):v),bad=[],left=[];
B.forEach((s,k)=>{const c=[];if(ast(s)!==ast(O[k],(b,t)=>c.push((b?'/*'+t+'*/':'//'+t))))bad.push(k);left.push(...c)});console.log(JSON.stringify({bad,left:[...new Set(left)]}))`);
    const r = spawnSync(process.execPath, ['--expose-internals', path.join(d, 'ast.cjs'), path.join(d, 'in.json')], { encoding: 'utf8', maxBuffer: 1e8 });
    if (/NOACORN|bad option/.test(r.stdout + r.stderr)) { t.diagnostic('Node รุ่นนี้ไม่มี acorn ให้เรียก — ข้ามการเทียบ AST (คอมไพล์ผ่านทุกบล็อก)'); return }
    const j = JSON.parse(r.stdout); assert.deepEqual(j.bad, [], 'AST เปลี่ยน');
    assert.deepEqual(j.left.filter(c => !/^\/\*[\w-]+\*\/$/.test(c)), [], 'หมายเหตุที่เหลือต้องเป็นเครื่องหมายคำเดียว');
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});

test('build_site: ไฟล์ js/ และ sw.js ที่เผยแพร่ = โค้ดเดิมตัดหมายเหตุ · CSP เท่าเดิม · โค้ดที่ตัดไม่ได้ใช้ของเดิม', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'strip-')), d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'strip-'));
  try {
    const mk = (o, tx) => { const r = splitEmb(HTML, o), z = splitLz(r.html, o, tx), a = splitApp(z.html, o, tx); return { r, z, a, P: pwaFiles(a.html, r.ix, z, a) } }, R = mk(d), S = mk(d2, pubJs);
    assert.deepEqual(S.a.code, R.a.code.map(s => stripJs(s))); assert.deepEqual(Object.keys(S.z.ix), Object.keys(R.z.ix));
    for (const [k, u] of S.a.files.entries()) assert.equal(fs.readFileSync(path.join(d2, u), 'utf8'), S.a.code[k]);
    assert.equal(S.P.csp, R.P.csp, 'โดเมนใน CSP มาจากโค้ด ไม่ใช่หมายเหตุ');
    const sw = pubJs(S.P.sw); assert.ok(sw.includes(`const SW_VERSION = '${S.P.ver}'`)); assert.ok(sw.length < S.P.sw.length);
    const page = stripHtml(S.a.html, pubJs); assert.ok(Buffer.byteLength(page) < Buffer.byteLength(S.a.html) - 2e4); assert.equal(lines(page), lines(S.a.html));
    for (const id of ['emb', 'embapp', 'lzix']) assert.ok(page.includes(`id="${id}">`), id);
    const L = []; const log = console.log; console.log = m => L.push(m); try { assert.equal(pubJs('a=`x'), 'a=`x') } finally { console.log = log }
    assert.match(L[0], /::warning title=ตัดหมายเหตุไม่ได้/);
  } finally { for (const x of [d, d2]) fs.rmSync(x, { recursive: true, force: true }) }
});
