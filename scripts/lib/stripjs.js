// ตัดหมายเหตุออกจากโค้ดที่เผยแพร่ (25 ธ.ค. 69 ผู้ใช้สั่ง) — build_site.js เรียกกับ js/*.js และส่วนที่เหลือใน _site/index.html · index.html ใน repo ไม่เปลี่ยน
//   หมายเหตุภาษาไทยในโค้ดกินที่ ~1 ใน 5 ของไฟล์ที่ส่งให้ผู้ใช้ (อักษรละ 3 ไบต์ บีบอัดแล้วก็ยังใหญ่)
//   - จำนวนบรรทัดเท่าเดิมทุกไฟล์ (หมายเหตุหลายบรรทัด = บรรทัดว่างเท่าเดิม) → เลขบรรทัดใน error จากเครื่องผู้ใช้ยังเทียบกับบล็อกใน index.html ได้
//   - ขึ้นบรรทัดในหมายเหตุ = ขึ้นบรรทัดในโค้ด (กติกาเติม ; อัตโนมัติของ JavaScript เหมือนเดิม)
//   - เก็บไว้: เครื่องหมายคำเดียว เช่น /*ORB-LIB-BEGIN*/ /*dsKpi-end*/ /*xss-ok*/ (check_site, verify_numbers, lint_html ใช้) · ข้อความลิขสิทธิ์ · //# sourceURL
//   - ไม่ใช้ไลบรารี: ไล่โทเคนเอง (สตริง, template ซ้อน, regex) · test/strip.test.js เทียบต้นไม้ไวยากรณ์ (AST) ก่อน/หลังด้วยตัวแยกคำของ Node ทุกบล็อก
'use strict';
const KEEP = c => /^\/\*[\w-]+\*\/$/.test(c) || /^\/\*!|@license|@preserve|copyright\s*(\(c\)|©|\d{4})/i.test(c) || c.startsWith('//#');
// คำที่ตามด้วย / แล้วเป็น regex (ไม่ใช่หาร) · คำที่วงเล็บต่อท้ายเป็นเงื่อนไข ไม่ใช่ค่า: if (a) /re/.test(b)
const KW = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);
const CTL = new Set(['if', 'while', 'for', 'with']);
const isId = c => c !== undefined && (/[\w$]/.test(c) || c > '\x7f' && /[\p{ID_Continue}\u200c\u200d]/u.test(c));
const NL = s => { let n = 0; for (let i = s.indexOf('\n'); i >= 0; i = s.indexOf('\n', i + 1)) n++; return n };

function stripJs(s) {
  const n = s.length, out = [], par = [], br = []; /* par: วงเล็บนี้เป็นเงื่อนไขของ if/while/for ไหม · br: 'o' อ็อบเจ็กต์ | 'b' บล็อก | 't' ${ } ใน template */
  let i = 0, val = false, kw = '', dot = false, last = '\n'; /* val: โทเคนก่อนหน้าเป็นค่า → / = หาร */
  const put = t => { if (t) { out.push(t); last = t[t.length - 1] } };
  const err = m => { throw new Error(`stripJs: ${m} ที่บรรทัด ${NL(s.slice(0, i)) + 1}`) };
  const tpl = () => { const a = i; /* i ชี้ตัวแรกหลัง ` หรือ } */
    for (; i < n; i++) { const c = s[i]; if (c === '\\') { i++; continue } if (c === '`') { i++; put(s.slice(a, i)); val = true; return } if (c === '$' && s[i + 1] === '{') { i += 2; put(s.slice(a, i)); br.push('t'); val = false; return } }
    err('template ไม่ปิด') };
  while (i < n) {
    const c = s[i], d = s[i + 1];
    if (c === ' ' || c === '\n' || c === '\t' || c === '\r') { let j = i + 1; while (j < n && (s[j] === ' ' || s[j] === '\n' || s[j] === '\t' || s[j] === '\r')) j++; put(s.slice(i, j)); i = j; continue }
    if (c === '/' && (d === '/' || d === '*')) {
      let j; if (d === '/') { j = s.indexOf('\n', i); if (j < 0) j = n } else { j = s.indexOf('*/', i + 2) + 2; if (j < 2) err('หมายเหตุไม่ปิด') }
      const t = s.slice(i, j); i = j;
      if (KEEP(t)) { put(t); continue }
      const k = NL(t); if (k) put('\n'.repeat(k)); else if (d === '*' && !/[\s;,(){}[\]]/.test(last) && i < n && !/[\s;,(){}[\]]/.test(s[i])) put(' ');
      continue;
    }
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && s[j] !== c) { if (s[j] === '\\') j++; else if (s[j] === '\n') err('สตริงไม่ปิด'); j++ } if (j >= n) err('สตริงไม่ปิด'); put(s.slice(i, j + 1)); i = j + 1; val = true; kw = ''; dot = false; continue }
    if (c === '`') { put(c); i++; tpl(); kw = ''; dot = false; continue }
    if (c === '/' && !val) { let j = i + 1, cl = false; for (; ; j++) { const e = s[j]; if (j >= n || e === '\n') err('regex ไม่ปิด'); if (e === '\\') j++; else if (e === '[') cl = true; else if (e === ']') cl = false; else if (e === '/' && !cl) break }
      j++; while (isId(s[j])) j++; put(s.slice(i, j)); i = j; val = true; kw = ''; dot = false; continue }
    if (c >= '0' && c <= '9' || c === '.' && d >= '0' && d <= '9') { const m = /^(?:0[xXbBoO][\da-fA-F_]+n?|(?:\d[\d_]*)?(?:\.[\d_]*)?(?:[eE][+-]?\d[\d_]*)?n?)/.exec(s.slice(i, i + 80)); put(m[0]); i += m[0].length; val = true; kw = ''; dot = false; continue }
    if (isId(c) || c === '\\' || c === '#') { let j = i + 1; while (j < n && (isId(s[j]) || s[j] === '\\' || s.codePointAt(j) > 0xffff && ++j)) j++; const w = s.slice(i, j); put(w); i = j; kw = dot ? '' : w; val = dot || !KW.has(w); dot = false; continue }
    // เครื่องหมาย
    if (c === '(') { par.push(CTL.has(kw)); val = false } else if (c === ')') val = !par.pop();
    else if (c === '{') { br.push(!val && kw !== 'else' && kw !== 'do' && !/[;{}\n]/.test(pv(out)) ? 'o' : 'b'); val = false }
    else if (c === '}') { const b = br.pop(); if (b === undefined) err('} เกิน'); if (b === 't') { put(c); i++; tpl(); kw = ''; dot = false; continue } val = b === 'o' }
    else if (c === ']') val = true;
    else if ((c === '+' || c === '-') && d === c) { put(c + c); i += 2; kw = ''; dot = false; continue } /* ++ -- ไม่เปลี่ยนชนิดของโทเคนก่อนหน้า */
    else val = false;
    dot = c === '.' && d !== '.' && last !== '.'; kw = ''; put(c); i++;
  }
  if (br.length || par.length) err('วงเล็บไม่ครบ');
  return out.join('');
}
// ตัวอักษรก่อนหน้าที่ไม่ใช่ช่องว่าง (ดูว่า { เปิดบล็อกหรืออ็อบเจ็กต์)
function pv(out) { for (let k = out.length - 1; k >= 0; k--) { const t = out[k].trimEnd(); if (t) return t[t.length - 1] === '>' && t.length === 1 && out[k - 1] === '=' ? '{' : t[t.length - 1] } return ';' }

// CSS: หมายเหตุทั้งหมด (ข้ามสตริง และ url(...) ที่ไม่มีเครื่องหมายคำพูด) · จำนวนบรรทัดเท่าเดิม
function stripCss(s) { return s.split(/("(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'|url\(\s*[^"')\s][^)]*\)|\/\*[\s\S]*?\*\/)/).map((t, i) => i % 2 && t.startsWith('/*') ? KEEP(t) ? t : '\n'.repeat(NL(t)) : t).join('') }

// หน้า HTML: <style>, <script> ที่ไม่มี attribute (ผ่าน js) และหมายเหตุ HTML · บล็อกข้อมูล JSON และแท็กที่มี src ไม่แตะ · จำนวนบรรทัดเท่าเดิม
function stripHtml(h, js = stripJs) {
  return h.replace(/<!--[\s\S]*?-->|<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/g, (t, tag, at, b) => !tag ? '\n'.repeat(NL(t)) : tag === 'style' ? `<style${at}>${stripCss(b)}</style>` : at.trim() ? t : `<script>${js(b)}</script>`);
}

module.exports = { stripJs, stripCss, stripHtml, KEEP };
