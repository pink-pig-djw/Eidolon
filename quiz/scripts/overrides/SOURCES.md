# 测试用立绘替换来源

这里的图片会优先于档案站图片，用来保证每个结果都是一位角色的标准立绘。

## 从官方设定图中裁出的单人全身像（`extract_figure.py` + `crops.json`）

原图为档案站收录的官方角色图，裁掉了并排的胸像、背面图和文字说明：

- 轻音少女：平泽唯、秋山澪、田井中律、琴吹䌷、中野梓、平泽忧（TBS 官方角色页）
- 葬送的芙莉莲：尤贝尔、阿乌拉、赛丽艾（frieren-anime.jp 角色页，保留正面）
- 进击的巨人：艾伦、三笠、利威尔、埃尔文、让、莎夏、希斯特莉亚、莱纳（shingeki.tv 角色页）
- 东京喰种：金木研、雾岛董香（Bangumi 角色图）
- 刀剑神域：克莱因、茅场晶彦（Bangumi 角色图，保留正面）

## 从公开网站另找的单人立绘

原档案图是设定表（多人、多角度、带文字）、剧照或大头照的角色，改用下面的单人图。来自 Bangumi 的白底图去掉了背景（`extract_figure.py` 中的 `cutout`），原图保存在 `scripts/sources/`；来自 MyAnimeList 的图保持原样。

| 角色 | 来源 | 页面 | 图片 |
|---|---|---|---|
| Angel Beats!·仲村由理 | Bangumi | https://bgm.tv/character/10612 | https://lain.bgm.tv/pic/crt/l/90/50/10612_crt_twtXP.jpg |
| Angel Beats!·岩泽雅美 | Bangumi | https://bgm.tv/character/23321 | https://lain.bgm.tv/pic/crt/l/01/93/23321_crt_cd6Xt.jpg |
| Angel Beats!·日向秀树 | Bangumi | https://bgm.tv/character/10621 | https://lain.bgm.tv/pic/crt/l/47/b5/10621_crt_leqQR.jpg |
| Angel Beats!·由依 | Bangumi | https://bgm.tv/character/10628 | https://lain.bgm.tv/pic/crt/l/53/42/10628_crt_aSsi7.jpg |
| Angel Beats!·立华奏 | Bangumi | https://bgm.tv/character/10609 | https://lain.bgm.tv/pic/crt/l/c0/9f/10609_crt_PrsS5.jpg |
| Angel Beats!·音无结弦 | Bangumi | https://bgm.tv/character/10616 | https://lain.bgm.tv/pic/crt/l/7b/46/10616_crt_osAA0.jpg |
| 寒蝉鸣泣之时·北条悟史 | Bangumi（设定表，裁出正面全身） | https://bgm.tv/character/3190 | https://lain.bgm.tv/pic/crt/l/d6/d4/3190_crt_aGZFn.jpg |
| 少女终末旅行·千户 | MyAnimeList | https://myanimelist.net/character/154098/x/pics |  |
| 少女终末旅行·尤莉 | MyAnimeList | https://myanimelist.net/character/154099/x/pics | https://cdn.myanimelist.net/images/characters/5/338838.jpg |
| 心理测量者·宜野座伸元 | Bangumi | https://bgm.tv/character/16978 | https://lain.bgm.tv/pic/crt/l/1a/45/16978_crt_k2dlL.jpg |
| 心理测量者·常守朱 | Bangumi | https://bgm.tv/character/16934 | https://lain.bgm.tv/pic/crt/l/2b/61/16934_crt_ZdKud.jpg |
| 心理测量者·槙岛圣护 | Bangumi | https://bgm.tv/character/17000 | https://lain.bgm.tv/pic/crt/l/ed/e2/17000_crt_ImbSW.jpg |
| 心理测量者·狡啮慎也 | Bangumi | https://bgm.tv/character/16891 | https://lain.bgm.tv/pic/crt/l/4a/83/16891_crt_5wglE.jpg |
| 未来日记·天野雪辉 | Bangumi | https://bgm.tv/character/670 | https://lain.bgm.tv/pic/crt/l/ce/9f/670_crt_w41fC.jpg |
| 未来日记·秋濑或 | Bangumi（设定表，裁出正面全身） | https://bgm.tv/character/687 | https://lain.bgm.tv/pic/crt/l/1c/32/687_crt_B7Ees.jpg |
| 未来日记·雨流美弥音 | Bangumi | https://bgm.tv/character/678 | https://lain.bgm.tv/pic/crt/l/f2/d6/678_crt_nWZsI.jpg |
| 来自新世界·伊东守 | Bangumi | https://bgm.tv/character/17239 | https://lain.bgm.tv/pic/crt/l/a3/1b/17239_crt_M4fUb.jpg |
| 来自新世界·朝比奈觉 | Bangumi | https://bgm.tv/character/17236 | https://lain.bgm.tv/pic/crt/l/ad/06/17236_crt_eh6Fn.jpg |
| 来自新世界·渡边早季 | Bangumi | https://bgm.tv/character/17235 | https://lain.bgm.tv/pic/crt/l/f8/6a/17235_crt_n4gg6.jpg |
| 来自新世界·秋月真理亚 | Bangumi | https://bgm.tv/character/17238 | https://lain.bgm.tv/pic/crt/l/aa/b4/17238_crt_Mz22Q.jpg |
| 来自新世界·青沼瞬 | Bangumi | https://bgm.tv/character/17237 | https://lain.bgm.tv/pic/crt/l/01/60/17237_crt_pS4Xd.jpg |
| 穿越时空的少女·绀野真琴 | MyAnimeList | https://myanimelist.net/character/2530/x/pics | https://cdn.myanimelist.net/images/characters/9/96722.jpg |
| 紫罗兰永恒花园·伊莎贝拉·约克／艾米 | MyAnimeList | https://myanimelist.net/character/181548/x/pics | https://cdn.myanimelist.net/images/characters/4/407395.jpg |
| 紫罗兰永恒花园·克劳迪亚·霍金斯 | Bangumi | https://bgm.tv/character/38322 | https://lain.bgm.tv/pic/crt/l/90/71/38322_crt_6OozU.jpg |
| 紫罗兰永恒花园·吉尔伯特·布甘比利亚 | Bangumi | https://bgm.tv/character/38323 | https://lain.bgm.tv/pic/crt/l/e8/25/38323_crt_FbUSl.jpg |
| 紫罗兰永恒花园·嘉德丽雅·波德莱尔 | Bangumi | https://bgm.tv/character/49046 | https://lain.bgm.tv/pic/crt/l/9e/75/49046_crt_66tEp.jpg |
| 紫罗兰永恒花园·薇尔莉特·伊芙加登 | Bangumi | https://bgm.tv/character/37344 | https://lain.bgm.tv/pic/crt/l/77/03/37344_crt_QeHnZ.jpg |
| 进击的巨人·阿尔敏·阿诺德 | Bangumi | https://bgm.tv/character/19616 | https://lain.bgm.tv/pic/crt/l/4a/67/19616_crt_88rMm.jpg |
| 进击的巨人·韩吉·佐耶 | Bangumi | https://bgm.tv/character/26899 | https://lain.bgm.tv/pic/crt/l/a1/db/26899_crt_kMRQa.jpg |
| 进击的巨人·阿妮·雷恩哈特 | Bangumi | https://bgm.tv/character/19618 | https://lain.bgm.tv/pic/crt/l/65/aa/19618_crt_dOIIW.jpg |
| 孤独摇滚·广井菊理 | Fandom（官方设定表，裁出正面全身） | https://bocchi-the-rock.fandom.com/wiki/Kikuri_Hiroi | https://static.wikia.nocookie.net/bocchi-the-rock/images/f/f8/Kikuri_Hiroi_Model_Sheet_1.png |
| 紫罗兰永恒花园·泰勒·巴特利特 | Fandom（外传动画设定图） | https://violet-evergarden.fandom.com/wiki/Taylor_Bartlett_(anime) | https://static.wikia.nocookie.net/violet-evergarden/images/2/25/Taylor_gaiden_anime_design.jpg |
| 恶魔人 crybaby·不动明 | Fandom | https://devilman.fandom.com/wiki/Akira_Fudo_(Crybaby) | https://static.wikia.nocookie.net/devilman/images/3/34/Akira_Fudo_%28Devilman_Crybaby%29.png |
| 未来日记·我妻由乃 | Fandom（角色卡插画，裁掉底部文字） | https://futurediary.fandom.com/wiki/Yuno_Gasai/Image_Gallery | https://static.wikia.nocookie.net/futurediary/images/f/fe/FutureDiary9.jpg |
