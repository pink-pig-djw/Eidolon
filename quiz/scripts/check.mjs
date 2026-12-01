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
assert.equal(Q.length, 40, 'Full version must have 40 questions');
assert.equal(Q.filter(q => q.quick).length, 20, 'Quick version must have 20 questions');
for (const [i, q] of Q.entries()) {
  assert.equal(q.options.length, 4, `Q${i + 1} needs 4 options`);
  for (const o of q.options) {
    const e = Object.entries(o.e);
    assert(e.length >= 1 && e.length <= 3, `Q${i + 1} option "${o.text}" must move 1-3 dimensions`);
    for (const [k, v] of e) assert(keys.includes(k) && Number.isInteger(v) && v && Math.abs(v) <= 2, `Q${i + 1} bad effect ${k}:${v}`);
  }
}
for (const set of [Q, Q.filter(q => q.quick)]) {
  for (const k of keys) {
    const reach = s => set.some(q => q.options.some(o => Math.sign(o.e[k] || 0) === s));
    assert(reach(1) && reach(-1), `Dimension ${k} cannot reach both poles in a ${set.length}-question set`);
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
console.log(`OK · ${Q.length} questions (${Q.filter(q => q.quick).length} quick) · ${R.length} characters (${leads} leads) · ${new Set(R.map(c => c.work)).size} works · assets ${(total / 1048576).toFixed(1)} MiB`);
