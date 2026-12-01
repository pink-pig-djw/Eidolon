// 映照 · 结果分布模拟
//   node scripts/simulate.mjs
// 每次自测或作答都从题库重新随机抽题。
// 1. 角色自测：让每位角色按自己的坐标作答（另有 25% 概率选第二顺位，模拟犹豫），看自己能排第几。
// 2. 随机作答：两万次随机作答，看第一名是否集中在少数角色身上。
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const ctx = {};
vm.createContext(ctx);
for (const f of ['data/questions.js', 'data/roster.js', 'js/engine.js']) {
  vm.runInContext(fs.readFileSync(new URL(f, root), 'utf8') + '\n;globalThis.__q = typeof UTSUSHI_QUESTIONS !== "undefined" ? UTSUSHI_QUESTIONS : globalThis.__q; globalThis.__r = typeof UTSUSHI_ROSTER !== "undefined" ? UTSUSHI_ROSTER : globalThis.__r;', ctx);
}
const Q = ctx.__q, R = ctx.__r, E = ctx.UtsushiEngine;

let seed = 20261201;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

function persona(c, questions, hesitate) {
  return questions.map(q => {
    const scored = q.options.map((o, i) => {
      let dot = 0, norm = 0;
      E.KEYS.forEach((k, j) => { const v = o.e[k] || 0; dot += v * c.v[j]; norm += v * v; });
      return {i, s: dot / Math.sqrt(norm || 1)};
    }).sort((a, b) => b.s - a.s);
    return hesitate && rand() < 0.25 ? scored[1].i : scored[0].i;
  });
}

function selfTest(label, n, hesitate) {
  const ranks = R.map(c => {
    const questions = E.sample(Q, n, rand);
    return E.rank(E.profile(questions, persona(c, questions, hesitate)), R).findIndex(r => r.c.id === c.id) + 1;
  });
  const pct = n => (100 * ranks.filter(r => r <= n).length / ranks.length).toFixed(1) + '%';
  const worst = R.map((c, i) => [c.id, ranks[i]]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  console.log(`${label}: top1 ${pct(1)} · top3 ${pct(3)} · top10 ${pct(10)} · 最差 ${worst.map(w => w.join('#')).join(' ')}`);
}

function randomRuns(label, size, runs) {
  const top1 = new Map(), sims = [];
  for (let n = 0; n < runs; n++) {
    const questions = E.sample(Q, size, rand);
    const ranked = E.rank(E.profile(questions, questions.map(() => Math.floor(rand() * 4))), R);
    top1.set(ranked[0].c.id, (top1.get(ranked[0].c.id) || 0) + 1);
    sims.push(ranked[0].sim, ranked[9].sim);
  }
  const sorted = [...top1].sort((a, b) => b[1] - a[1]);
  const leads = sorted.filter(([id]) => R.find(c => c.id === id).role === '主角').reduce((s, [, n]) => s + n, 0);
  const firsts = sims.filter((_, i) => i % 2 === 0), tenths = sims.filter((_, i) => i % 2 === 1);
  const avg = a => (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1);
  console.log(`${label}: ${top1.size}/${R.length} 位角色当过第一 · 最高占比 ${(100 * sorted[0][1] / runs).toFixed(2)}% (${sorted[0][0]}) · 主角占第一 ${(100 * leads / runs).toFixed(1)}% · 第一名平均 ${avg(firsts)}% · 第十名平均 ${avg(tenths)}%`);
  console.log('  常见第一：' + sorted.slice(0, 8).map(([id, n]) => `${id} ${(100 * n / runs).toFixed(1)}%`).join(' · '));
}

console.log(`${R.length} 位角色 · 题库 ${Q.length} 题，每次随机抽 40 / 20 题`);
selfTest('完整版角色自测', 40, false);
selfTest('完整版角色自测（含犹豫）', 40, true);
selfTest('快速版角色自测', 20, false);
randomRuns('完整版随机作答', 40, 20000);
randomRuns('快速版随机作答', 20, 20000);
