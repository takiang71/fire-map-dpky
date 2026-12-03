// scripts/lib/wfcheck.js: ตรวจไฟล์ workflow ของ GitHub Actions (ที่มา: wx.yml มี env: ว่าง → ล้มทุก run 2–3 ธ.ค. 69)
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
const { ROOT } = require('./helpers.cjs');
const W = require('../scripts/lib/wfcheck');

const OK = `# คอมเมนต์
name: wx
run-name: "wx [\${{ inputs.need || 'all' }}]"
on:
  workflow_dispatch:
    inputs:
      need:
        description: "ชุด # ไม่ใช่คอมเมนต์"
        default: ""
  push:
    branches: [main]
    paths: [a.yml, b.js]
  schedule:
    - cron: '15 18 * * *'
permissions:
  contents: write
jobs:
  wx:
    runs-on: ubuntu-24.04
    env:
      NEED: \${{ inputs.need }}
    steps:
      - uses: actions/checkout@v7
      - id: gfs
        if: env.NEED == ''   # ท้ายบรรทัด
        run: node a.js
        continue-on-error: true
      - name: publish
        if: steps.gfs.outcome == 'success'
        run: |
          echo "a: b"
          # บรรทัดนี้อยู่ในสคริปต์

          echo done
        env:
          GH_TOKEN: \${{ github.token }}
  b:
    needs: wx
    runs-on: ubuntu-24.04
    steps:
    - run: echo ok
`;

test('ไฟล์ workflow ถูกต้อง: ผ่าน · อ่านโครงสร้างได้ครบ', () => {
  assert.deepEqual(W.check(OK), []);
  const d = W.parse(OK).doc;
  assert.deepEqual(d.on.push.branches, ['main']);
  assert.equal(d.on.schedule[0].cron, '15 18 * * *');
  assert.equal(d.on.workflow_dispatch.inputs.need.description, 'ชุด # ไม่ใช่คอมเมนต์');
  assert.equal(d.jobs.wx.steps.length, 3);
  assert.match(d.jobs.wx.steps[2].run, /# บรรทัดนี้อยู่ในสคริปต์[\s\S]*echo done/);
  assert.equal(d.jobs.wx.steps[2].env.GH_TOKEN, '${{ github.token }}');
  assert.equal(d.jobs.b.steps[0].run, 'echo ok');
});

const bad = (a, b) => OK.split(a).join(b);
test('จับข้อผิดพลาดที่ GitHub ไม่รับ', () => {
  const cases = [
    [bad('        run: node a.js\n', '        run: node a.js\n        env:\n'), /steps\[1\]\.env ว่าง/],        /* บั๊กจริง ea0de04 */
    [bad('    env:\n      NEED: ${{ inputs.need }}\n', '    env:\n'), /jobs\.wx\.env ว่าง/],
    [bad('        continue-on-error: true\n', '        continue-on-error: true\n        if: x\n'), /key "if" ซ้ำ/],
    [bad('        continue-on-error: true\n', '        contine-on-error: true\n'), /key "contine-on-error" ไม่รู้จัก/],
    [bad('      - uses: actions/checkout@v7\n', '      - name: x\n'), /ต้องมี run หรือ uses/],
    [bad("steps.gfs.outcome", 'steps.gfx.outcome'), /steps\.gfx ที่ไม่มี id นี้/],
    [bad('    needs: wx\n', '    needs: wy\n'), /needs อ้าง job "wy"/],
    [bad('NEED: ${{ inputs.need }}', 'NEED: ${{ inputs.need }'), /ไม่ครบคู่/],
    [bad('    branches: [main]', '    branches: [main'), /วงเล็บ/],
    [bad('    runs-on: ubuntu-24.04\n    env:', '    runs-on: ubuntu-24.04\n     env:'), /ย่อหน้า/],
    [bad('      - id: gfs\n', '      - id: gfs\n\tx: 1\n'), /tab/],
    [bad('  b:\n    needs: wx\n    runs-on: ubuntu-24.04\n', '  b:\n    needs: wx\n'), /ไม่มี runs-on/],
  ];
  for (const [y, re] of cases) { const e = W.check(y); assert.ok(e.some(x => re.test(x)), re + ' → ' + JSON.stringify(e)) }
});

test('ไฟล์ workflow จริงใน .github/workflows ผ่านทุกไฟล์', () => {
  assert.deepEqual(W.checkDir(path.join(ROOT, '.github', 'workflows')), []);
});
