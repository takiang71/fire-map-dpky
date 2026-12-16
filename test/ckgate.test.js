// ด่านตรวจหน้าเว็บ (scripts/lib/ckgate.js): เลือกผลตรวจของ sha เดียวกัน · สั่ง workflow check ไม่ซ้ำ
const test = require('node:test'), assert = require('node:assert/strict');
const G = require('../scripts/lib/ckgate');
const A = 'a'.repeat(40), T = Date.UTC(2026, 11, 16, 2), at = m => new Date(T - m * 6e4).toISOString();
const run = (status, m, sha = A) => ({ display_title: G.title(sha), status, created_at: at(m + 15), updated_at: at(m) });

test('pick: sha ตรง + มีผลเท่านั้น · ผลใหม่กว่าชนะ', () => {
  assert.equal(G.pick(A, [null, { sha: 'b', ok: true, at: at(1) }, { sha: A, ok: null, pending: true, at: at(1) }, { sha: A, ok: false, unit: false, at: at(1) }]), null);
  assert.equal(G.pick(A, [{ sha: A, ok: true, at: at(5) }, { sha: A, ok: false, at: at(1), reused: at(60) }]).ok, true, 'ตรวจซ้ำด้วยมือแล้วผ่าน ต้องชนะผลไม่ผ่านเดิมที่ใช้ซ้ำ');
});
test('decide: กำลังรัน/เพิ่งจบ/ครบ 4 รอบ = ไม่สั่ง · sha อื่นไม่เกี่ยว', () => {
  assert.equal(G.decide(A, [], T).go, true);
  assert.equal(G.decide(A, [run('in_progress', 0, 'b'.repeat(40))], T).go, true);
  assert.equal(G.decide(A, [run('queued', 0)], T).go, false);
  assert.equal(G.decide(A, [run('completed', 5)], T).go, false);
  assert.equal(G.decide(A, [run('completed', 25)], T).go, true);
  assert.equal(G.decide(A, [30, 60, 90, 120].map(m => run('completed', m)), T).go, false);
});
