# 映照 · 你是谁的倒影

独立的动漫人格测试站点。它和仓库根目录的角色档案站 Eidolon 是两个网站，各自部署：这个目录里的数据和图片都是自带的副本，运行时不依赖档案站。

- 题库共 100 道情境题，每个维度 12–13 道。每次作答随机抽题：完整版 40 题，快速版 20 题，题目顺序和选项顺序也都打乱。
- 8 个性格维度：外放/内敛、理性/感性、守序/随性、进取/安然、温柔/锋利、明亮/深沉、坦诚/深藏、羁绊/独行。
- 候选角色 276 位，覆盖 45 部作品，其中主角 170 位（档案中全部主角，去掉与牧濑红莉栖重复的 Amadeus），另有 106 位人气配角与反派。
- 结果页包含：最相像的角色和相似度、八维光谱与雷达图、相似度前十名（点击可切换对照）、「灵魂作品」，以及可保存的竖版结果卡和可复制的结果文字。
- 答题进度（抽到的题目 id、选项顺序、已选答案）和上次的结果存在浏览器本地（`utsushi.progress.v2`、`utsushi.result.v2`），刷新不会丢。

## 文件

| 路径 | 内容 |
|---|---|
| `index.html`、`css/quiz.css`、`js/quiz.js` | 页面、样式与交互（原生 JS，无依赖、无构建步骤） |
| `js/engine.js` | 计分与匹配引擎，浏览器和 Node 脚本共用 |
| `data/questions.js` | 维度说明与 100 题题库（每题有 `id` 与主测维度 `axis`） |
| `data/roster.js` | 候选角色（生成文件，不要手改） |
| `assets/portraits/`、`assets/thumbs/` | 结果大图（≤560×760）与缩略图（≤180×240），WebP |
| `assets/fonts/` | Instrument Serif 与 Shippori Mincho 的拉丁子集（SIL OFL 1.1），只用于数字和英文字标 |
| `scripts/roster.txt` | 角色性格坐标、称号与「为什么像你」的原稿 |
| `scripts/build_roster.py` | 从 `roster.txt` 和档案站的 `../data/characters.js` 生成 `data/roster.js` 与图片 |
| `scripts/overrides/` | 测试专用的单人标准立绘，优先于档案站图片；来源见其中的 `SOURCES.md` |
| `scripts/extract_figure.py`、`scripts/crops.json`、`scripts/sources/` | 从官方设定表裁出单人全身像、去掉白底（需要 numpy 与 scipy）；`sources/` 保存下载的原图 |
| `scripts/check.mjs` | 发布前检查（题库结构、各模拟抽题 5000 次检查维度覆盖、角色数据、图片与引用） |
| `scripts/simulate.mjs` | 结果分布模拟 |

## 抽题

每道题标有主测维度 `axis`，而且选项一定覆盖这个维度的正负两端。抽题时（`js/engine.js` 的 `sample`）按维度分层：每个维度先抽 ⌊n/8⌋ 题（完整版 5 题、快速版 2 题），剩下的名额分给不同维度。抽完再检查八个维度各自的正向和负向都至少有 15% 题量的题目可以测到（完整版 6 题、快速版 3 题），不满足就重抽。因此每一次作答都能测出完整的八维光谱。

## 计分

每个选项会给 1–3 个维度加减分（−2…+2）。作答结束后，每个维度的得分除以这一侧能拿到的最高分，再按答题数换算到 −2…+2 区间（20 题时拿到 60% 即满格，40 题时约 46%），得到你的 8 维坐标。

相似度由你和角色坐标之间的欧氏距离换算：距离 0 记为 100%，距离 9 记为 0%，中间按 1.25 次幂曲线过渡。主角的距离会减去 0.2，所以分数接近时优先出现主角。灵魂作品取每部作品中最像你的两位角色的平均相似度，最高的那部胜出。

## 修改角色或题目

1. 编辑 `scripts/roster.txt`（格式：`角色ID|称号|8 个分值|为什么像你`），或编辑 `data/questions.js`。
2. 运行 `python3 scripts/build_roster.py`（需要 Pillow；已有图片会复用，加 `--force` 可全部重新压缩）。
3. 运行 `node scripts/check.mjs` 和 `node scripts/simulate.mjs`，确认没有某个角色过于常见。

当前的模拟结果：

- 让每位角色按自己的坐标作答（每次重新抽题），完整版约 49% 能把自己排在第一，约 92% 排进前十。
- 两万次随机作答中，完整版共有 225 位不同的角色当过第一名，快速版有 244 位，没有任何一位超过 4%。

角色坐标与短评是编者根据剧情所作的解读，不是官方设定。

## 立绘

结果页只放一位角色的标准立绘：设定表里并排的胸像、背面图和说明文字会裁掉（`extract_figure.py` + `crops.json`），设定表、剧照或大头照则换成从 Bangumi、MyAnimeList 找到的单人图，统一放在 `scripts/overrides/`。新增或更换角色时，先看一眼 `assets/portraits/` 生成的图，不是单人立绘就按同样方式处理。

## 本地预览与部署

在本目录运行 `python3 -m http.server 8000` 即可预览。

线上地址：https://utsushi.qihaiqianqiu.top

部署方式：Cloudflare Workers Builds，Worker 名称为 `utsushi`，与档案站 `eidolon` 是两个独立的 Worker，共用同一个 GitHub 仓库连接。构建触发器监听 `main` 分支上 `quiz/` 目录的改动，在 `/quiz` 目录里执行 `npx wrangler deploy`，构建时会自动运行 `scripts/check.mjs`。自定义域名 `utsushi.qihaiqianqiu.top` 绑定在这个 Worker 上。根目录的 `.assetsignore` 已经排除 `/quiz/**`，所以档案站部署时不会带上这个目录。
