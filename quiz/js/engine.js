// 映照 · 计分与匹配引擎。浏览器里挂在 window.UtsushiEngine，Node 里经 vm 载入后同名可用。
(function (root) {
  'use strict';
  const KEYS = ['ex', 'ra', 'or', 'am', 'wa', 'li', 'op', 'bo'];
  // 用户在某一端拿到该端可得分数的 gain 比例即视为满格（±2），避免中庸作答把所有人压到原点。
  // 题目越多，随机作答越会互相抵消，所以 gain 随答题数下调：20 题 0.60，40 题约 0.46。
  const gainFor = n => 0.6 * Math.pow(20 / Math.max(1, n), 0.38);
  // 距离换算相似度：d=0 → 100%，d=SCALE → 0%。
  const SCALE = 9;
  const CURVE = 1.25;
  // 主角的距离略微缩短，同分附近优先出现主角。
  const LEAD_BONUS = 0.2;

  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  /** answers[i] = 选中的选项下标，未答为 null/undefined。返回 8 维向量（-2..2）。 */
  function profile(questions, answers) {
    const sum = KEYS.map(() => 0), pos = KEYS.map(() => 0), neg = KEYS.map(() => 0);
    let answered = 0;
    questions.forEach((q, i) => {
      const a = answers[i];
      if (a == null || !q.options[a]) return;
      answered++;
      KEYS.forEach((k, j) => {
        let hi = 0, lo = 0;
        for (const o of q.options) { const v = o.e[k] || 0; if (v > hi) hi = v; if (v < lo) lo = v; }
        pos[j] += hi; neg[j] -= lo;
        sum[j] += q.options[a].e[k] || 0;
      });
    });
    const gain = gainFor(answered);
    return KEYS.map((k, j) => {
      const cap = sum[j] >= 0 ? pos[j] : neg[j];
      return cap ? clamp((2 * sum[j]) / (cap * gain), -2, 2) : 0;
    });
  }

  function distance(a, b) {
    let s = 0;
    for (let j = 0; j < KEYS.length; j++) s += (a[j] - b[j]) ** 2;
    return Math.sqrt(s);
  }

  function similarity(d) {
    return clamp(100 * (1 - Math.pow(d / SCALE, CURVE)), 0, 99.4);
  }

  /** 返回按相似度降序排列的 [{c, d, sim}]。 */
  function rank(user, roster) {
    return roster
      .map(c => {
        const raw = distance(user, c.v);
        const d = Math.max(0, raw - (c.role === '主角' ? LEAD_BONUS : 0));
        return {c, d, sim: similarity(d)};
      })
      .sort((x, y) => x.d - y.d || (x.c.role === '主角' ? -1 : 0) - (y.c.role === '主角' ? -1 : 0));
  }

  /** 灵魂作品：每部作品取最像你的两位角色的平均相似度，最高者胜出。 */
  function soulWork(ranked) {
    const byWork = new Map();
    for (const r of ranked) {
      const list = byWork.get(r.c.work) || [];
      if (list.length < 2) list.push(r);
      byWork.set(r.c.work, list);
    }
    let best = null;
    for (const [work, list] of byWork) {
      const score = list.reduce((s, r) => s + r.sim, 0) / list.length;
      if (!best || score > best.score) best = {work, score, members: list.map(r => r.c)};
    }
    return best;
  }

  function shuffle(list, rand) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /** 每个维度在这组题里有多少题能把人推向正端、多少题能推向负端。 */
  function coverage(questions) {
    return KEYS.map(k => {
      let pos = 0, neg = 0;
      for (const q of questions) {
        if (q.options.some(o => (o.e[k] || 0) > 0)) pos++;
        if (q.options.some(o => (o.e[k] || 0) < 0)) neg++;
      }
      return {key: k, pos, neg};
    });
  }

  /**
   * 从题库按主测维度（axis）分层随机抽 n 题：每个维度先抽 floor(n/8) 题，余下的名额分给不同维度。
   * 抽完检查八个维度的正负两端都至少有 minSide 题可以测到（40 题时 6，20 题时 3），不满足就重抽。
   * 返回打乱顺序后的题目数组。
   */
  function sample(questions, n, rand = Math.random) {
    const per = Math.floor(n / KEYS.length);
    const minSide = Math.max(2, Math.round(n * 0.15));
    let pick = [];
    for (let attempt = 0; attempt < 500; attempt++) {
      pick = [];
      const rest = [];
      for (const k of shuffle(KEYS, rand)) {
        const pool = shuffle(questions.filter(q => q.axis === k), rand);
        pick.push(...pool.slice(0, per));
        if (pool[per]) rest.push(pool[per]);
      }
      pick.push(...shuffle(rest, rand).slice(0, n - pick.length));
      if (pick.length === n && coverage(pick).every(c => c.pos >= minSide && c.neg >= minSide)) break;
    }
    return shuffle(pick, rand);
  }

  root.UtsushiEngine = {KEYS, gainFor, profile, distance, similarity, rank, soulWork, sample, coverage, shuffle};
})(typeof window !== 'undefined' ? window : globalThis);
