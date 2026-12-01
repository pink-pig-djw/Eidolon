// 映照 · 发布前检查：node scripts/check.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const read = f => fs.readFileSync(new URL(f, root), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(read('data/questions.js') + '\n;globalThis.D = UTSUSHI_DIMS; globalThis.Q = UTSUSHI_QUESTIONS;', ctx);
vm.runInContext(read('data/roster.js') + '\n;globalThis.R = UTSUSHI_ROSTER;', ctx);
vm.runInContext(read('js/engine.js'), ctx);
const {D, Q, R, UtsushiEngine: E} = ctx;
const keys = D.map(d => d.key);

assert.equal(JSON.stringify(keys), JSON.stringify(E.KEYS), 'Dimension keys differ between questions.js and engine.js');
assert.equal(Q.length, 100, 'The bank must hold 100 questions');
assert.equal(new Set(Q.map(q => q.id)).size, Q.length, 'Duplicate question ids');
for (const q of Q) {
  assert(/^q\d{3}$/.test(q.id), `Bad question id ${q.id}`);
  assert(keys.includes(q.axis), `${q.id} has no valid axis`);
  assert.equal(q.options.length, 4, `${q.id} needs 4 options`);
  const onAxis = q.options.map(o => o.e[q.axis] || 0);
  assert(Math.max(...onAxis) > 0 && Math.min(...onAxis) < 0, `${q.id} must reach both poles of its axis ${q.axis}`);
  for (const o of q.options) {
    const e = Object.entries(o.e);
    assert(e.length >= 1 && e.length <= 3, `${q.id} option "${o.text}" must move 1-3 dimensions`);
    for (const [k, v] of e) assert(keys.includes(k) && Number.isInteger(v) && v && Math.abs(v) <= 2, `${q.id} bad effect ${k}:${v}`);
  }
}
for (const k of keys) assert(Q.filter(q => q.axis === k).length >= 12, `Axis ${k} needs at least 12 questions`);
// Every random draw must have the right size, no repeats, and reach both poles of all eight dimensions.
let seed = 7;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
for (const n of [40, 20]) {
  const minSide = Math.max(2, Math.round(n * 0.15));
  for (let t = 0; t < 5000; t++) {
    const pick = E.sample(Q, n, rand);
    assert.equal(pick.length, n, `Draw of ${n} returned ${pick.length}`);
    assert.equal(new Set(pick.map(q => q.id)).size, n, `Draw of ${n} repeated a question`);
    for (const c of E.coverage(pick)) assert(c.pos >= minSide && c.neg >= minSide, `Draw of ${n} under-covers ${c.key}: +${c.pos} / -${c.neg}`);
    for (const k of keys) assert(pick.filter(q => q.axis === k).length >= Math.floor(n / 8), `Draw of ${n} has too few ${k} questions`);
  }
}

assert(R.length >= 200, 'Roster unexpectedly small');
assert.equal(new Set(R.map(c => c.id)).size, R.length, 'Duplicate roster ids');
for (const c of R) {
  assert(c.name && c.work && c.title && c.why, `Incomplete entry ${c.id}`);
  assert(c.v.length === keys.length && c.v.every(v => Math.abs(v) <= 2), `Bad vector ${c.id}`);
  for (const dir of ['portraits', 'thumbs']) assert(fs.statSync(new URL(`assets/${dir}/${c.id}.webp`, root)).isFile(), `Missing ${dir} image for ${c.id}`);
}
const leads = R.filter(c => c.role === '主角').length;
assert(leads / R.length > 0.5, 'Main characters should be the majority of the roster');

const html = read('index.html');
for (const [, ref] of html.matchAll(/(?:src|href)="((?:css|js|data|assets)\/[^"?#]+)"/g)) assert(fs.statSync(new URL(ref, root)).isFile(), `index.html references missing ${ref}`);
for (const [, ref] of read('css/quiz.css').matchAll(/url\("\.\.\/([^"]+)"\)/g)) assert(fs.statSync(new URL(ref, root)).isFile(), `quiz.css references missing ${ref}`);

let total = 0;
const walk = dir => { for (const e of fs.readdirSync(dir, {withFileTypes: true})) { const p = new URL(e.name + (e.isDirectory() ? '/' : ''), dir); if (e.isDirectory()) walk(p); else { const n = fs.statSync(p).size; assert(n < 25 * 1024 * 1024, `Too large: ${p.pathname}`); total += n; } } };
walk(new URL('assets/', root));
console.log(`OK · ${Q.length} questions (draws of 40 and 20 checked 5000× each) · ${R.length} characters (${leads} leads) · ${new Set(R.map(c => c.work)).size} works · assets ${(total / 1048576).toFixed(1)} MiB`);
