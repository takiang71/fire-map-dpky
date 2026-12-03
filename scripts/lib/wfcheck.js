// ตัวตรวจไฟล์ workflow ของ GitHub Actions (.github/workflows/*.yml) — ไม่ต้องติดตั้งไลบรารี
// ที่มา 3 ธ.ค. 69: wx.yml มี "env:" ว่างค้าง (ea0de04) → GitHub ถือว่าไฟล์ผิดรูปแบบ ทุก run ล้มก่อนเริ่ม job ~1 วัน (GFS VR/CAMS ไม่อัปเดต)
// อ่าน YAML ชุดย่อยที่ workflow ในโปรเจกต์ใช้ (mapping/sequence ตามย่อหน้า, สตริงในเครื่องหมายคำพูด, block scalar | >, [a, b], คอมเมนต์ #)
// แล้วตรวจตามกติกา GitHub: ค่าว่างที่ไม่อนุญาต · key ซ้ำ · key ที่ไม่รู้จักใน job/step (สะกดผิด) · step ต้องมี run หรือ uses อย่างใดอย่างหนึ่ง
//   · env/with/inputs ต้องเป็น mapping · ${{ }} ปิดครบ · steps.<id> / needs ต้องอ้าง id/job ที่มีจริง · id ซ้ำ
// ใช้โดย scripts/check_site.js และ test/wfcheck.test.js
'use strict';
const fs = require('fs'), path = require('path');

const JOB_KEYS = new Set(['name', 'permissions', 'needs', 'if', 'runs-on', 'environment', 'concurrency', 'outputs', 'env', 'defaults', 'steps',
  'timeout-minutes', 'strategy', 'continue-on-error', 'container', 'services', 'uses', 'with', 'secrets']);
const STEP_KEYS = new Set(['id', 'if', 'name', 'uses', 'run', 'shell', 'with', 'env', 'continue-on-error', 'timeout-minutes', 'working-directory']);
const TOP_KEYS = new Set(['name', 'run-name', 'on', 'permissions', 'env', 'defaults', 'concurrency', 'jobs']);

/* ตัดคอมเมนต์ # ที่อยู่นอกเครื่องหมายคำพูด (ต้องขึ้นต้นบรรทัดหรือมีช่องว่างนำหน้า ตาม YAML) */
function stripComment(s) {
  let q = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = '' }
    else if ((c === '"' || c === "'") && (i === 0 || /[\s:\[,{-]/.test(s[i - 1]))) q = c;
    else if (c === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i).replace(/\s+$/, '');
  }
  return s.replace(/\s+$/, '');
}

function scalar(v) {
  if (/^"(.*)"$/.test(v)) return v.slice(1, -1).replace(/\\"/g, '"');
  if (/^'(.*)'$/.test(v)) return v.slice(1, -1).replace(/''/g, "'");
  if (/^\[.*\]$/.test(v)) { const t = v.slice(1, -1).trim(); return t ? t.split(',').map(x => scalar(x.trim())) : [] }
  if (/^\{\s*\}$/.test(v)) return {};
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v === 'true' || v === 'false') return v === 'true';
  if (v === 'null' || v === '~') return null;
  return v;
}

/* แปลงข้อความ YAML → { doc, errs } · errs = ['บรรทัด N: ...'] (รูปแบบผิดที่ GitHub จะปฏิเสธ) */
function parse(text) {
  const errs = [], L = [];
  text.replace(/\r\n?/g, '\n').split('\n').forEach((raw, i) => {
    const m = raw.match(/^([ \t]*)(.*)$/);
    if (m[1].includes('\t')) errs.push(`บรรทัด ${i + 1}: ย่อหน้าด้วย tab (YAML ใช้ได้แค่ช่องว่าง)`);
    L.push({ n: i + 1, raw, ind: m[1].length, s: m[2] });
  });
  let p = 0;
  const KEY = /^("[^"]*"|'[^']*'|[^\s#'"\[\]{},:][^:]*?):(?:\s+(.*))?$/;
  const skipBlank = () => { while (p < L.length && stripComment(L[p].s) === '') p++ };
  /* block scalar (| หรือ >): กินบรรทัดที่ย่อหน้าลึกกว่า ind */
  const block = ind => { const out = []; while (p < L.length && (L[p].s.trim() === '' || L[p].ind > ind)) out.push(L[p++].raw); return out.join('\n') };
  function value(rest, ind, key, line) {
    /* rest = ข้อความหลัง "key:" · ind = ย่อหน้าของ key */
    if (rest === '' || rest == null) {
      p++; skipBlank();
      if (p < L.length && L[p].ind > ind) return node(L[p].ind);
      if (p < L.length && L[p].ind === ind && /^-(\s|$)/.test(L[p].s)) return seq(ind);
      return null;
    }
    if (/^[|>][+-]?\d*$/.test(rest)) { p++; return block(ind) }
    const v = scalar(rest);
    if (typeof v === 'string') {
      const a = (v.match(/\$\{\{/g) || []).length, b = (v.match(/\}\}/g) || []).length;
      if (a !== b) errs.push(`บรรทัด ${line}: ${key} มี \${{ กับ }} ไม่ครบคู่`);
      if (/^[\[{]/.test(rest) && !/^(\[.*\]|\{.*\})$/.test(rest)) errs.push(`บรรทัด ${line}: ${key} วงเล็บ [ ] / { } ไม่ปิด`);
      if (/^["']/.test(rest) && !/^(".*"|'.*')$/.test(rest)) errs.push(`บรรทัด ${line}: ${key} เครื่องหมายคำพูดไม่ปิด`);
    }
    p++; return v;
  }
  /* mapping ที่ย่อหน้า ind · first = ข้อความบรรทัดแรก (ใช้กับ "- key: v" ในลิสต์) */
  function map(ind, first) {
    const o = {}, lines = {};
    let s = first;
    for (;;) {
      if (s == null) { skipBlank(); if (p >= L.length || L[p].ind < ind) break;
        if (L[p].ind > ind) { errs.push(`บรรทัด ${L[p].n}: ย่อหน้าเกิน (ไม่ตรงกับ key ระดับเดียวกัน)`); p++; continue }
        s = L[p].s }
      const t = stripComment(s), m = t.match(KEY), n = L[p].n;
      if (!m) { if (/^-(\s|$)/.test(t)) errs.push(`บรรทัด ${n}: รายการ "-" ปนอยู่ใน mapping`); else errs.push(`บรรทัด ${n}: ไม่ใช่รูปแบบ key: ค่า → "${t.slice(0, 40)}"`); p++; s = null; continue }
      const k = String(scalar(m[1]));
      if (k in o) errs.push(`บรรทัด ${n}: key "${k}" ซ้ำ (ครั้งแรกบรรทัด ${lines[k]})`);
      lines[k] = n;
      o[k] = value(m[2] || '', ind, k, n);
      if (!(('\0' + k) in o)) Object.defineProperty(o, '\0' + k, { value: n, enumerable: false });
      s = null;
    }
    return o;
  }
  function seq(ind) {
    const a = [];
    for (;;) {
      skipBlank(); if (p >= L.length || L[p].ind < ind) break;
      const l = L[p];
      if (l.ind > ind) { errs.push(`บรรทัด ${l.n}: ย่อหน้าเกินในลิสต์`); p++; continue }
      if (!/^-(\s|$)/.test(l.s)) break;
      const rest = stripComment(l.s.replace(/^-\s*/, '')), ci = ind + (l.s.length - l.s.replace(/^-\s*/, '').length);
      if (rest === '') { p++; skipBlank(); a.push(p < L.length && L[p].ind > ind ? node(L[p].ind) : null); continue }
      if (KEY.test(rest)) { const o = map(ci, rest); Object.defineProperty(o, '\0line', { value: l.n, enumerable: false }); a.push(o); continue }
      a.push(scalar(rest)); p++;
    }
    return a;
  }
  function node(ind) { skipBlank(); return /^-(\s|$)/.test(L[p].s) ? seq(ind) : map(ind) }
  skipBlank();
  const doc = p < L.length ? node(L[p].ind) : null;
  skipBlank();
  if (p < L.length) errs.push(`บรรทัด ${L[p].n}: ข้อความเกินหลังจบเอกสาร (ย่อหน้าผิด)`);
  return { doc, errs };
}

const isMap = v => v && typeof v === 'object' && !Array.isArray(v);
const ln = (o, k) => (o && o['\0' + k]) || (o && o['\0line']) || '?';

/* ตรวจ workflow หนึ่งไฟล์ → ['ข้อความผิด', ...] */
function check(text) {
  const { doc, errs } = parse(text), E = errs.slice();
  if (!isMap(doc)) return E.concat(['ไฟล์ไม่ใช่ mapping ระดับบนสุด']);
  /* ค่าว่าง (null) ใช้ได้เฉพาะชื่อเหตุการณ์ใต้ on: เช่น workflow_dispatch: */
  (function nul(o, pth) {
    if (Array.isArray(o)) return o.forEach((v, i) => v == null ? E.push(`${pth}[${i}] ว่าง`) : nul(v, pth + '[' + i + ']'));
    if (!isMap(o)) return;
    for (const k of Object.keys(o)) {
      const v = o[k], q = pth ? pth + '.' + k : k;
      if (v == null && pth !== 'on') E.push(`บรรทัด ${ln(o, k)}: ${q} ว่าง (ไม่มีค่า/ไม่มีรายการลูก) — GitHub ไม่รับไฟล์นี้`);
      else nul(v, q);
    }
  })(doc, '');
  for (const k of Object.keys(doc)) if (!TOP_KEYS.has(k)) E.push(`บรรทัด ${ln(doc, k)}: key ระดับบนสุด "${k}" ไม่รู้จัก`);
  if (!('on' in doc)) E.push('ไม่มี on:');
  if (!isMap(doc.jobs) || !Object.keys(doc.jobs).length) return E.concat(['ไม่มี jobs:']);
  if (doc.env != null && !isMap(doc.env)) E.push(`บรรทัด ${ln(doc, 'env')}: env ต้องเป็น key: ค่า`);
  const wd = isMap(doc.on) && doc.on.workflow_dispatch;
  if (isMap(wd) && wd.inputs != null && !isMap(wd.inputs)) E.push(`on.workflow_dispatch.inputs ต้องเป็น mapping`);
  const jobs = Object.keys(doc.jobs);
  for (const j of jobs) {
    const J = doc.jobs[j], P = `jobs.${j}`;
    if (!isMap(J)) { E.push(`บรรทัด ${ln(doc.jobs, j)}: ${P} ต้องเป็น mapping`); continue }
    for (const k of Object.keys(J)) if (!JOB_KEYS.has(k)) E.push(`บรรทัด ${ln(J, k)}: ${P} key "${k}" ไม่รู้จัก (สะกดผิด?)`);
    for (const n of [].concat(J.needs || [])) if (!jobs.includes(n)) E.push(`บรรทัด ${ln(J, 'needs')}: ${P}.needs อ้าง job "${n}" ที่ไม่มี`);
    for (const k of ['env', 'with', 'outputs', 'secrets']) if (J[k] != null && !isMap(J[k]) && !(k === 'secrets' && J[k] === 'inherit')) E.push(`บรรทัด ${ln(J, k)}: ${P}.${k} ต้องเป็น key: ค่า`);
    if (J.uses) continue;
    if (!J['runs-on']) E.push(`บรรทัด ${ln(doc.jobs, j)}: ${P} ไม่มี runs-on`);
    if (!Array.isArray(J.steps) || !J.steps.length) { E.push(`บรรทัด ${ln(doc.jobs, j)}: ${P} ไม่มี steps`); continue }
    const ids = new Map();
    J.steps.forEach((S, i) => {
      const q = `${P}.steps[${i}]`;
      if (!isMap(S)) return E.push(`${q} ต้องเป็น mapping`);
      const at = ln(S, 'line');
      for (const k of Object.keys(S)) if (!STEP_KEYS.has(k)) E.push(`บรรทัด ${ln(S, k)}: ${q} key "${k}" ไม่รู้จัก (สะกดผิด?)`);
      if (!!S.run === !!S.uses) E.push(`บรรทัด ${at}: ${q} ต้องมี run หรือ uses อย่างใดอย่างหนึ่ง`);
      for (const k of ['env', 'with']) if (S[k] != null && !isMap(S[k])) E.push(`บรรทัด ${ln(S, k)}: ${q}.${k} ต้องเป็น key: ค่า`);
      if (S.id != null) { if (ids.has(S.id)) E.push(`บรรทัด ${at}: ${P} step id "${S.id}" ซ้ำ`); ids.set(S.id, i) }
    });
    /* steps.<id> ต้องเป็น step ที่อยู่ก่อนหน้าใน job เดียวกัน */
    J.steps.forEach((S, i) => {
      if (!isMap(S)) return;
      const txt = JSON.stringify(S);
      for (const m of txt.matchAll(/\bsteps\.([A-Za-z_][\w-]*)\./g))
        if (!ids.has(m[1]) || ids.get(m[1]) >= i) E.push(`บรรทัด ${ln(S, 'line')}: ${P}.steps[${i}] อ้าง steps.${m[1]} ที่${ids.has(m[1]) ? 'อยู่หลังขั้นนี้' : 'ไม่มี id นี้'}`);
    });
  }
  return E;
}

/* ตรวจทุกไฟล์ในโฟลเดอร์ → ['wx.yml: ...', ...] */
function checkDir(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const f of fs.readdirSync(dir).filter(f => /\.ya?ml$/.test(f)).sort())
    for (const e of check(fs.readFileSync(path.join(dir, f), 'utf8'))) out.push(`${f}: ${e}`);
  return out;
}

module.exports = { parse, check, checkDir, stripComment };
