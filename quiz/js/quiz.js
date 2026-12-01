// 映照 · 页面交互
(function () {
  'use strict';
  const E = window.UtsushiEngine;
  const DIMS = UTSUSHI_DIMS;
  const ALL = UTSUSHI_QUESTIONS;
  const ROSTER = UTSUSHI_ROSTER;
  const BY_ID = new Map(ALL.map(q => [q.id, q]));
  // 每次作答从题库按维度分层随机抽题（见 engine.js 的 sample），题目顺序和选项顺序都会打乱。
  const MODES = {
    full: {label: '完整版', n: 40},
    quick: {label: '快速版', n: 20},
  };
  // v2：进度与结果按题目 id 保存（v1 是固定题序，已不再适用）。
  const KEY_PROGRESS = 'utsushi.progress.v2';
  const KEY_RESULT = 'utsushi.result.v2';
  const pickQuestions = ids => ids.map(id => BY_ID.get(id));
  const validIds = ids => Array.isArray(ids) && ids.length > 0 && ids.every(id => BY_ID.has(id));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  const portrait = c => `assets/portraits/${c.id}.webp`;
  const thumb = c => `assets/thumbs/${c.id}.webp`;
  const pad = n => String(n).padStart(2, '0');
  const fmt = x => x.toFixed(1);

  const store = {
    get(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 隐私模式等情况下静默降级 */ } },
    drop(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } },
  };

  let state = null;      // {mode, qids, perms, answers, i}；answers 存的是题库里选项的原始下标
  let result = null;     // {mode, qids, answers, user, ranked, focus}
  let busy = false;

  /* ---------------- 屏幕切换 ---------------- */
  function show(name) {
    for (const id of ['intro', 'quiz', 'reveal', 'result']) $(id).hidden = id !== name;
    document.body.dataset.screen = name;
    window.scrollTo({top: 0, behavior: reduced ? 'auto' : 'smooth'});
  }

  /* ---------------- 氛围：背景色随答案变化 ---------------- */
  function ambient(vec) {
    const [ex, ra, , , wa, li] = vec || [0, 0, 0, 0, 0, 0];
    const root = document.documentElement.style;
    root.setProperty('--h1', String(300 + li * 32 + wa * 6));
    root.setProperty('--h2', String(265 - ra * 30));
    root.setProperty('--glow', String(0.11 + (ex + 2) * 0.012));
  }

  /* ---------------- 漂浮剪影 ---------------- */
  function drift() {
    const box = $('drift');
    const pool = [...ROSTER].sort(() => Math.random() - 0.5).slice(0, innerWidth < 600 ? 8 : 14);
    box.replaceChildren(...pool.map((c, i) => {
      const img = new Image();
      img.src = thumb(c); img.alt = ''; img.decoding = 'async'; img.loading = 'lazy';
      const t = 38 + Math.random() * 30;
      img.style.cssText = [
        `left:${(i / pool.length) * 100 + Math.random() * 6 - 3}%`, `top:${60 + Math.random() * 45}%`,
        `--w:${90 + Math.random() * 80}px`, `--t:${t}s`, `--d:${-Math.random() * t}s`,
        `--b:${1.5 + Math.random() * 3}px`, `--o:${0.12 + Math.random() * 0.16}`,
        `--r:${Math.random() * 10 - 5}deg`, `--dx:${Math.random() * 10 - 5}vw`,
      ].join(';');
      return img;
    }));
  }

  /* ---------------- 开场 ---------------- */
  function intro() {
    const works = new Set(ROSTER.map(c => c.work)).size;
    $('intro-stats').innerHTML = `<li><b>${works}</b>部作品</li><li><b>${ROSTER.length}</b>位角色</li><li><b>${DIMS.length}</b>个维度</li>`;
    $('intro-lede').textContent = `八个性格维度，${ALL.length} 道情境题的题库，每次随机抽题。在 ${works} 部作品的 ${ROSTER.length} 位角色之中，找到与你最相像的那一位，再看看前十名都是谁。`;
    const saved = store.get(KEY_PROGRESS);
    const valid = saved && MODES[saved.mode] && validIds(saved.qids) && Array.isArray(saved.answers) && saved.answers.length === saved.qids.length && saved.answers.some(a => a != null);
    $('resume').hidden = !valid;
    if (valid) $('resume-at').textContent = `${MODES[saved.mode].label}第 ${saved.i + 1} 题`;
    const last = store.get(KEY_RESULT);
    const lastBtn = $('last');
    lastBtn.hidden = true;
    if (last && MODES[last.mode] && validIds(last.qids)) {
      const ranked = E.rank(E.profile(pickQuestions(last.qids), last.answers), ROSTER);
      const top = ranked[0];
      lastBtn.innerHTML = `<img src="${thumb(top.c)}" alt=""><span>上次的倒影：<b>${top.c.name}</b> · ${fmt(top.sim)}%</span>`;
      lastBtn.hidden = false;
      lastBtn.onclick = () => openResult(last.mode, last.qids, last.answers, false);
    }
    ambient(null);
    show('intro');
  }

  /* ---------------- 答题 ---------------- */
  function start(mode, resume) {
    const saved = resume && store.get(KEY_PROGRESS);
    if (saved && saved.mode === mode && validIds(saved.qids)) {
      state = saved;
    } else {
      const qids = E.sample(ALL, MODES[mode].n).map(q => q.id);
      state = {mode, qids, perms: qids.map(id => E.shuffle(BY_ID.get(id).options.map((_, k) => k), Math.random)), answers: qids.map(() => null), i: 0};
      store.set(KEY_PROGRESS, state);
    }
    show('quiz');
    $('q-total').textContent = pad(state.qids.length);
    renderQuestion('enter');
  }

  function questions() { return pickQuestions(state.qids); }

  function renderQuestion(anim) {
    const qs = questions();
    const q = qs[state.i];
    const card = $('q-card');
    $('q-now').textContent = pad(state.i + 1);
    $('q-index').textContent = `Q.${pad(state.i + 1)}`;
    $('q-text').textContent = q.text;
    $('back').disabled = state.i === 0;
    const perm = (state.perms && state.perms[state.i]) || q.options.map((_, k) => k);
    $('options').replaceChildren(...perm.map((orig, k) => {
      const o = q.options[orig];
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt' + (state.answers[state.i] === orig ? ' picked' : '');
      b.innerHTML = `<span class="opt-key">${'ABCD'[k]}</span><span></span>`;
      b.lastChild.textContent = o.text;
      b.setAttribute('aria-pressed', String(state.answers[state.i] === orig));
      b.addEventListener('click', ev => choose(k, ev));
      li.append(b);
      return li;
    }));
    card.classList.remove('leave', 'leave-back', 'enter', 'enter-back');
    void card.offsetWidth;
    if (!reduced) card.classList.add(anim);
    constellation();
    ambient(E.profile(qs, state.answers));
  }

  function choose(k, ev) {
    if (busy) return;
    busy = true;
    const btn = $('options').children[k].firstChild;
    if (ev && ev.clientX) {
      const r = btn.getBoundingClientRect();
      btn.style.setProperty('--x', `${ev.clientX - r.left}px`);
      btn.style.setProperty('--y', `${ev.clientY - r.top}px`);
    }
    for (const b of $('options').querySelectorAll('.opt')) b.classList.remove('picked');
    btn.classList.add('picked', 'chosen');
    const perm = (state.perms && state.perms[state.i]) || [0, 1, 2, 3];
    state.answers[state.i] = perm[k];
    const qs = questions();
    const done = state.i === qs.length - 1;
    if (!done) store.set(KEY_PROGRESS, {...state, i: state.i + 1});
    setTimeout(() => {
      if (done) { busy = false; finish(); return; }
      $('q-card').classList.add('leave');
      setTimeout(() => { state.i++; busy = false; renderQuestion('enter'); }, reduced ? 0 : 300);
    }, reduced ? 60 : 260);
  }

  function back() {
    if (busy || !state || state.i === 0) return;
    busy = true;
    $('q-card').classList.add('leave-back');
    setTimeout(() => {
      state.i--;
      store.set(KEY_PROGRESS, state);
      busy = false;
      renderQuestion('enter-back');
    }, reduced ? 0 : 300);
  }

  /* 星座进度条 */
  function constellation() {
    const svg = $('constellation');
    const n = questions().length;
    const w = svg.clientWidth || 600, h = 56, m = 8;
    const pts = Array.from({length: n}, (_, i) => {
      const x = m + (i * (w - 2 * m)) / (n - 1);
      const y = h / 2 + Math.sin(i * 0.85) * 11 + Math.cos(i * 2.3) * 5;
      return [x, y];
    });
    const answered = state.answers.filter(a => a != null).length;
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
    const doneLine = pts.slice(0, Math.max(1, state.i + 1)).map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `<path class="path" d="${line}"/><path class="path-done" d="${doneLine}"/>` +
      pts.map((p, i) => {
        const cls = i === state.i ? 'now' : state.answers[i] != null ? 'done' : '';
        const r = i === state.i ? 4.5 : state.answers[i] != null ? 3 : 2.2;
        return `<circle class="${cls}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}"/>`;
      }).join('');
    svg.setAttribute('data-answered', answered);
  }

  /* ---------------- 揭晓 ---------------- */
  function finish() {
    store.drop(KEY_PROGRESS);
    store.set(KEY_RESULT, {mode: state.mode, qids: state.qids, answers: state.answers, at: Date.now()});
    openResult(state.mode, state.qids, state.answers, true);
  }

  function openResult(mode, qids, answers, animate) {
    const user = E.profile(pickQuestions(qids), answers);
    const ranked = E.rank(user, ROSTER);
    result = {mode, qids, answers, user, ranked, focus: 0};
    ambient(user);
    if (!animate || reduced) { renderResult(false); return; }
    show('reveal');
    const face = $('mirror-img');
    const lines = ['水面正在平静下来……', '有谁的影子浮了上来……', '就是 TA 了。'];
    const pool = [...ranked.slice(1, 40)].sort(() => Math.random() - 0.5).slice(0, 16).map(r => r.c);
    pool.push(ranked[0].c);
    const winner = new Image(); winner.src = portrait(ranked[0].c);
    let k = 0, delay = 70;
    $('reveal-text').textContent = lines[0];
    face.style.filter = '';
    const tick = () => {
      face.src = thumb(pool[k]);
      if (k === Math.floor(pool.length / 2)) $('reveal-text').textContent = lines[1];
      if (k === pool.length - 1) {
        $('reveal-text').textContent = lines[2];
        face.style.filter = 'blur(0) brightness(1)';
        setTimeout(() => renderResult(true), 900);
        return;
      }
      k++; delay *= 1.17;
      setTimeout(tick, delay);
    };
    tick();
  }

  /* ---------------- 结果 ---------------- */
  function renderResult(animate) {
    show('result');
    renderFocus(animate);
    renderRanking();
    renderSoul();
    $('toast').textContent = '';
  }

  function renderFocus(animate) {
    const r = result.ranked[result.focus];
    const c = r.c;
    const fig = $('portrait');
    const img = $('r-img');
    img.src = portrait(c);
    img.alt = `${c.name}（${c.work}）`;
    img.className = c.cut ? '' : 'boxed';
    $('r-img-reflect').src = portrait(c);
    fig.classList.remove('revealing'); void fig.offsetWidth;
    if (!reduced) fig.classList.add('revealing');
    $('r-kicker').textContent = result.focus === 0 ? '你的倒影是' : `第 ${result.focus + 1} 像你的角色`;
    $('r-name').textContent = c.name;
    $('r-ja').textContent = c.ja && c.ja !== c.name ? c.ja : '';
    $('r-work').textContent = c.work;
    const role = $('r-role');
    role.textContent = c.role || '角色';
    role.className = 'chip' + (c.role === '主角' ? ' lead' : '');
    $('r-title').textContent = c.title;
    $('r-why').textContent = c.why;
    $('legend-them').textContent = c.name.replace(/（.*?）/g, '');
    countUp($('r-sim'), r.sim, animate || result.focus > 0);
    renderSpectrum(c);
    renderRadar(c);
    for (const b of $('ranking').querySelectorAll('.rank-btn')) b.setAttribute('aria-current', String(Number(b.dataset.i) === result.focus));
  }

  function countUp(el, target, animate) {
    if (!animate || reduced) { el.textContent = fmt(target); return; }
    const t0 = performance.now(), dur = 1400;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = fmt(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const pos = v => `${((v + 2) / 4) * 100}%`;
  function renderSpectrum(c) {
    const u = result.user;
    $('spectrum').innerHTML = DIMS.map((d, j) => {
      const neg = u[j] <= -0.35 ? ' win' : '', posc = u[j] >= 0.35 ? ' win' : '';
      return `<li><span class="neg${neg}">${d.neg}</span>` +
        `<span class="track" role="img" aria-label="${d.name}：你 ${describe(u[j], d)}，${c.name} ${describe(c.v[j], d)}">` +
        `<i class="them" style="left:${pos(c.v[j])}"></i><i class="you" style="left:${pos(u[j])}"></i></span>` +
        `<span class="pos${posc}">${d.pos}</span></li>`;
    }).join('');
    $('you-are').innerHTML = portraitText(u);
  }

  function describe(v, d) {
    const a = Math.abs(v);
    if (a < 0.35) return '居中';
    return (a >= 1.4 ? '非常' : a >= 0.8 ? '较为' : '略偏') + (v > 0 ? d.pos : d.neg);
  }

  function portraitText(u) {
    const order = DIMS.map((d, j) => ({d, v: u[j]})).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    const strong = order.filter(x => Math.abs(x.v) >= 0.35).slice(0, 3);
    if (!strong.length) return '你的八个维度都很接近中点：不太走极端，能在不同的人和场合之间切换自如。';
    const words = strong.map(x => `<b>${describe(x.v, x.d)}</b>`).join('、');
    const lines = strong.slice(0, 2).map(x => (x.v > 0 ? x.d.posText : x.d.negText)).join('；');
    const calm = order.filter(x => Math.abs(x.v) < 0.35).map(x => x.d.name);
    return `你是一个${words}的人——${lines}。` + (calm.length ? `在「${calm.join('」「')}」上，你则相当平衡。` : '');
  }

  function renderRadar(c) {
    const svg = $('radar');
    const cx = 160, cy = 160, R = 112, n = DIMS.length;
    const ang = j => -Math.PI / 2 + (j * 2 * Math.PI) / n;
    const pt = (j, v) => { const r = (R * (v + 2.4)) / 4.4; return [cx + r * Math.cos(ang(j)), cy + r * Math.sin(ang(j))]; };
    const poly = v => v.map((x, j) => pt(j, x).map(n => n.toFixed(1)).join(',')).join(' ');
    let html = '';
    for (const lv of [-2, -1, 1, 2]) html += `<polygon class="ring" points="${poly(Array(n).fill(lv))}"/>`;
    html += `<polygon class="zero" points="${poly(Array(n).fill(0))}"/>`;
    for (let j = 0; j < n; j++) { const [x, y] = pt(j, 2); html += `<line class="axis" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }
    html += `<polygon class="poly-them" points="${poly(c.v)}"/><polygon class="poly-you" points="${poly(result.user)}"/>`;
    DIMS.forEach((d, j) => {
      const [x, y] = pt(j, 2.95);
      const anchor = Math.abs(x - cx) < 8 ? 'middle' : x > cx ? 'start' : 'end';
      html += `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${anchor}">${d.pos}</text>`;
    });
    svg.innerHTML = html;
  }

  function renderRanking() {
    const top = result.ranked.slice(0, 10);
    const max = top[0].sim, min = Math.min(...top.map(r => r.sim)) - 6;
    $('ranking').innerHTML = top.map((r, i) => {
      const p = 22 + (78 * (r.sim - min)) / Math.max(1, max - min);
      return `<li><button class="rank-btn" type="button" data-i="${i}" aria-current="${i === result.focus}">` +
        `<span class="rank-no">${i + 1}</span>` +
        `<img class="rank-img" src="${thumb(r.c)}" alt="" loading="lazy">` +
        `<span class="rank-main"><span class="rank-name">${r.c.name}</span><span class="rank-work">${r.c.work} · ${r.c.title}</span>` +
        `<span class="rank-bar"><i style="--p:${p.toFixed(1)}%;--delay:${(i * 0.06).toFixed(2)}s"></i></span></span>` +
        `<span class="rank-sim">${fmt(r.sim)}<small>%</small></span></button></li>`;
    }).join('');
  }

  function renderSoul() {
    const s = E.soulWork(result.ranked);
    const count = ROSTER.filter(c => c.work === s.work).length;
    $('soul').innerHTML = `<div class="soul-text"><div class="soul-work">${s.work}</div>` +
      `<p>这部作品里最像你的两位角色平均相似度 ${fmt(s.score)}%。在它的 ${count} 位角色之中，你最容易找到同类。</p></div>` +
      `<div class="soul-faces">${s.members.map(c => `<img src="${thumb(c)}" alt="${c.name}" title="${c.name}">`).join('')}</div>`;
  }

  /* ---------------- 分享 ---------------- */
  function toast(msg) { $('toast').textContent = msg; }

  function shareText() {
    const top = result.ranked.slice(0, 10);
    const c = top[0].c;
    return `我在「映照 · 你是谁的倒影」里的倒影是：${c.name}（${c.work}）「${c.title}」，相似度 ${fmt(top[0].sim)}%。\n` +
      `前十名：${top.map((r, i) => `${i + 1}. ${r.c.name} ${fmt(r.sim)}%`).join('　')}\n${location.href.split('#')[0]}`;
  }

  async function copyText() {
    try { await navigator.clipboard.writeText(shareText()); toast('已复制，去分享吧 ✦'); }
    catch { toast('复制失败了，请手动选择文字复制'); }
  }

  function loadImage(src) {
    return new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
  }

  function wrap(ctx, text, maxW) {
    const lines = []; let line = '';
    for (const ch of text) {
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
    }
    if (line) lines.push(line);
    return lines;
  }

  async function saveCard() {
    toast('正在冲洗照片……');
    const W = 1080, H = 1740;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const r = result.ranked[0], c = r.c;
    const serif = '"Shippori Mincho","Noto Serif SC","Source Han Serif SC","Songti SC","STSong",serif';
    const latin = '"Instrument Serif",Georgia,serif';
    try { await Promise.all([document.fonts.load(`italic 120px ${latin}`), document.fonts.load(`120px ${latin}`)]); } catch { /* 字体缺失时用回退字体 */ }

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#07081a'); bg.addColorStop(.5, '#0f0f26'); bg.addColorStop(1, '#1d1429');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const glow = (x, y, rad, col) => { const g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
    glow(200, 160, 700, 'rgba(146,110,230,.38)');
    glow(940, 620, 620, 'rgba(242,170,150,.22)');
    glow(540, 520, 420, 'rgba(242,207,150,.22)');
    for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(255,255,255,${(Math.random() * .6 + .2).toFixed(2)})`; ctx.beginPath(); ctx.arc(Math.random() * W, Math.random() * 760, Math.random() * 1.6 + .3, 0, Math.PI * 2); ctx.fill(); }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2cf96';
    ctx.font = `italic 40px ${latin}`;
    ctx.fillText('Utsushi · 映照', W / 2, 92);

    try {
      const img = await loadImage(portrait(c));
      const boxW = 620, boxH = 700, top = 130;
      const s = Math.min(boxW / img.width, boxH / img.height);
      const w = img.width * s, h = img.height * s, x = (W - w) / 2, y = top + boxH - h;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
      if (!c.cut) { ctx.beginPath(); ctx.roundRect(x, y, w, h, 28); ctx.clip(); }
      ctx.drawImage(img, x, y, w, h);
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.rect(0, y + h, W, 150); ctx.clip();
      ctx.globalAlpha = .16; ctx.translate(0, (y + h) * 2); ctx.scale(1, -1);
      ctx.drawImage(img, x, y, w, h);
      ctx.restore();
      const fade = ctx.createLinearGradient(0, top + boxH, 0, top + boxH + 150);
      fade.addColorStop(0, 'rgba(15,15,38,0)'); fade.addColorStop(1, 'rgba(18,17,40,1)');
      ctx.fillStyle = fade; ctx.fillRect(0, top + boxH, W, 152);
    } catch { /* 图片失败时只画文字 */ }

    let y = 930;
    ctx.fillStyle = '#b3adc8'; ctx.font = `30px ${serif}`;
    ctx.fillText('你的倒影是', W / 2, y);
    y += 96;
    ctx.fillStyle = '#ffffff'; ctx.font = `600 84px ${serif}`;
    ctx.fillText(c.name, W / 2, y);
    y += 58;
    ctx.fillStyle = '#b3adc8'; ctx.font = `30px ${serif}`;
    ctx.fillText(`${c.work} · ${c.role}`, W / 2, y);
    y += 64;
    ctx.fillStyle = '#f4a7b9'; ctx.font = `36px ${serif}`;
    ctx.fillText(`「${c.title}」`, W / 2, y);
    y += 146;
    ctx.fillStyle = '#f2cf96'; ctx.font = `italic 150px ${latin}`;
    ctx.fillText(`${fmt(r.sim)}%`, W / 2, y);
    y += 46;
    ctx.fillStyle = '#8a85a3'; ctx.font = `26px ${serif}`;
    ctx.fillText('相 似 度', W / 2, y);
    y += 70;
    ctx.fillStyle = '#e6e0ef'; ctx.font = `30px ${serif}`;
    for (const line of wrap(ctx, c.why, 860).slice(0, 3)) { ctx.fillText(line, W / 2, y); y += 48; }

    y = H - 148;
    ctx.strokeStyle = 'rgba(236,228,255,.18)'; ctx.beginPath(); ctx.moveTo(110, y - 56); ctx.lineTo(W - 110, y - 56); ctx.stroke();
    ctx.font = `28px ${serif}`;
    const others = result.ranked.slice(1, 4);
    const colW = (W - 220) / others.length;
    others.forEach((o, i) => {
      const x = 110 + colW * i + colW / 2;
      ctx.fillStyle = '#efeaf6'; ctx.fillText(o.c.name.replace(/（.*?）/g, ''), x, y);
      ctx.fillStyle = '#8a85a3'; ctx.font = `italic 30px ${latin}`; ctx.fillText(`No.${i + 2} · ${fmt(o.sim)}%`, x, y + 42); ctx.font = `28px ${serif}`;
    });
    ctx.fillStyle = '#8a85a3'; ctx.font = `24px ${serif}`;
    ctx.fillText('映照 · 你是谁的倒影 —— 动漫角色人格测试', W / 2, H - 40);

    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    if (!blob) { toast('生成失败了，换个浏览器试试'); return; }
    const file = new File([blob], `映照-${c.name}.png`, {type: 'image/png'});
    if (navigator.canShare && matchMedia('(pointer: coarse)').matches && navigator.canShare({files: [file]})) {
      try { await navigator.share({files: [file], title: '映照 · 你是谁的倒影'}); toast(''); return; } catch { /* 取消分享则改为下载 */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('结果卡已保存 ✦');
  }

  /* ---------------- 事件 ---------------- */
  for (const b of document.querySelectorAll('.mode')) b.addEventListener('click', () => { store.drop(KEY_PROGRESS); start(b.dataset.mode, false); });
  $('resume-go').addEventListener('click', () => { const s = store.get(KEY_PROGRESS); if (s) start(s.mode, true); });
  $('resume-drop').addEventListener('click', () => { store.drop(KEY_PROGRESS); $('resume').hidden = true; });
  $('back').addEventListener('click', back);
  $('quit').addEventListener('click', intro);
  $('again').addEventListener('click', intro);
  $('copy-text').addEventListener('click', copyText);
  $('save-card').addEventListener('click', () => saveCard().catch(() => toast('生成失败了，换个浏览器试试')));
  $('ranking').addEventListener('click', ev => {
    const b = ev.target.closest('.rank-btn');
    if (!b) return;
    result.focus = Number(b.dataset.i);
    renderFocus(false);
    $('hero').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block: 'start'});
  });
  document.addEventListener('keydown', ev => {
    if ($('quiz').hidden || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const k = '1234'.indexOf(ev.key) >= 0 ? '1234'.indexOf(ev.key) : 'abcd'.indexOf(ev.key.toLowerCase());
    if (k >= 0 && ev.key.length === 1) { ev.preventDefault(); choose(k); }
    else if (ev.key === 'ArrowLeft' || ev.key === 'Backspace') { ev.preventDefault(); back(); }
  });
  let resizeTimer;
  addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (!$('quiz').hidden) constellation(); }, 150); });

  drift();
  intro();
})();
