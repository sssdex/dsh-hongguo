# dsh-hongguo · 摸鱼短剧

[![npm](https://img.shields.io/badge/npm-%40jiyicell%2Fdsh--hongguo-CB3837)](https://www.npmjs.com/package/@jiyicell/dsh-hongguo)
[![license](https://img.shields.io/badge/license-MIT-blue)](https://github.com/sssdex/dsh-hongguo/blob/main/LICENSE)

在 [DeepSeek Harness](https://github.com/deepseek-ai) 的右侧边栏里看红果短剧：Agent 干活的时候，把一部短剧调出来一起看。

本仓库是 [frostming/dsh-hongguo](https://github.com/frostming/dsh-hongguo) 的个人加强版，在上游基础上补了**平台官方弹幕**、**分类与热播榜**、**手机号登录**、**收藏与云端观看历史**，并把内置的 `openhongguo` SDK 换成修好播放签名、加入账号协议的本地构建。

数据来自 [openhongguo](https://github.com/beilunyang/openhongguo)（第三方短剧平台的非官方 SDK，匿名设备即可播放）。登录可选，登录态只保存在本机。请仅用于个人学习与研究，内容版权归权利人所有。

## 安装

```sh
dsh plugin --profile web add @jiyicell/dsh-hongguo
```

也可以直接从 GitHub 装（内容相同，适合想跟仓库最新提交的人）：

```sh
dsh plugin add github:sssdex/dsh-hongguo
```

装好后**重启 DSH** 生效。要求：

- Node.js ≥ 20；
- **ffmpeg** 在 `PATH` 里 —— 红果片源是 CENC 加密的 HEVC，Host 用它解密重封装；没有 ffmpeg 就播不了（见[播放与解密](#播放与解密)）。Windows：`winget install Gyan.FFmpeg`；macOS：`brew install ffmpeg`。

> **为什么包名带 scope**：npm 上光秃秃的 `dsh-hongguo` 是别人在 2026-10-09 占的占位包（0.0.1，与本插件和上游都无关），拿不回来，所以本插件发布为 `@jiyicell/dsh-hongguo`。安装时用完整包名，不要写 `dsh-hongguo`。

插件默认在右侧边栏出现 `摸鱼短剧` 标签页，左侧栏底部也有一个 `短剧` 按钮。配置项写在 `cordis.patch.yml` 的 `hongguo` 行里（见[配置](#配置)）。

已收录进 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 索引，在 DSH 插件市场（dsh-market）里搜 `dsh-hongguo` 即可看到条目与 npm 下载量。

## 截图

**剧集列表**：顶部推荐一部没看过的热门剧，下面每页 12 部，`换一批` 沿推荐流继续加载；`观看历史` 点开才显示。列表页顶部还有 `推荐 / 热播 / 真人剧 / 漫剧 / AI 剧` 五个入口，截图里是推荐流。

![剧集列表](https://raw.githubusercontent.com/sssdex/dsh-hongguo/main/docs/home.webp)

**分类浏览**：真人剧 / 漫剧 / AI 剧各自带题材芯片；「筛选」展开设定、背景、排序、受众、上线时间等条件，列表底部「加载更多」沿游标继续取。

![分类浏览](https://raw.githubusercontent.com/sssdex/dsh-hongguo/main/docs/browse.webp)

**热播榜**：全部 / 系列剧 / 漫剧 / 真人剧 / AI 剧，再切推荐榜、热播榜、新剧榜、热搜榜等；卡片左上角是名次，副标题是热度。

![热播榜](https://raw.githubusercontent.com/sssdex/dsh-hongguo/main/docs/rank.webp)

**播放器与弹幕**：画面按视频比例自适应，平台官方弹幕按播放时间滚动，点赞多的带 `100+` 徽章；下方是画质与选集（50 集一段）。标题栏的 ↗ 把这一集交给浏览器里的播放页，切对话也不会断。

![播放器](https://raw.githubusercontent.com/sssdex/dsh-hongguo/main/docs/player.webp)

**弹幕设置**：显示区域、字号、字体（黑体/宋体/楷体/鸿蒙）、透明度、速度、特效、密度，设置存在浏览器里。

![弹幕设置](https://raw.githubusercontent.com/sssdex/dsh-hongguo/main/docs/settings.webp)

## 功能

| 位置 | 内容 |
|---|---|
| 右侧边栏 | `摸鱼短剧` 标签页：推荐卡片 + 剧集列表（带封面、服务端搜索、可翻页）；顶部 `推荐 / 热播 / 真人剧 / 漫剧 / AI 剧` 切换浏览方式 |
| 搜索 | 走红果接口而不是过滤已加载的列表；首屏自动补到 12 部，`换一批` 沿游标继续取，结果按 id 去重 |
| 剧集列表 | 按面板宽度自适应：每行 6 / 4 / 3 / 2 部，每页 12 部；`换一批` 沿推荐流游标继续取，取到源尾才回到第一批 |
| 分类浏览 | 真人剧 / 漫剧 / AI 剧三个品类，各自带题材芯片（爱情、年代、悬疑、玄幻…）；`筛选` 还能再收窄设定、背景、受众、上线时间与排序；「加载更多」沿 SDK 游标继续取 |
| 热播榜 | 全部 / 系列剧 / 漫剧 / 真人剧 / AI 剧，每个内容再切推荐榜、热播榜、新剧榜、热搜榜、收藏榜等；卡片左上角显示名次，副标题显示热度 |
| 来源切换 | 备用片源（hghub）只提供原推荐流；切到备用片源时分类与热播标签自动收起 |
| 播放历史 | 记住每部剧看到第几集、第几秒；`观看历史` 按钮点开后一键续播，可单条移除 |
| 左侧栏底部 | `短剧` 按钮，一键打开播放器 |
| 任务完成 | Agent 从运行变为空闲时自动暂停正在播放的短剧，并在画面上提示 |
| 侧边栏引导页 | 一个 `摸鱼短剧` 入口卡片 |
| 播放器 | 画面内控制条、倍速选择（0.5–2×）、画中画、全屏、自动连播下一集、续播提示；全屏按钮在播放且鼠标不动时自动淡出，动一下就回来 |
| 音量 | 鼠标滚轮在画面上调音量，调的时候画面里显示当前音量与进度条；音量与静音状态记在浏览器里（边栏与播放页共用，原生控制条上的静音也会同步） |
| 画质 | 手动选的清晰度跨集、跨重启保留；缓存在本地的剧集也会列全整档清晰度，切换时按需解密 |
| 自动连播 | 一集播完自动接下一集，并且**下一集自己开播**，不用再点一下 |
| 播放页 | 在浏览器里打开完整播放器（同样的路由与播放记录），切换对话不会打断 |
| 画中画 | 视频级 PiP；边栏播放器和播放页里各有一个按钮 |
| 弹幕 | 平台官方弹幕，按播放时间滚动；可开关，可调显示区域、字号、字体、透明度、速度、描边/阴影、密度 |
| 登录 | 手机号 + 短信验证码登录红果账号；Cookie 只存在 Host 的 `account.json`，页面只拿到昵称 |
| 收藏 | 「我的收藏」与红果 App 同步：侧边栏查看、点开续看；播放页心形按钮加入/移出收藏，写入后重新读取云端列表确认。收藏写入走插件自己注册的匿名设备（固定登录设备会被红果风控拒绝），合集/单视频按原条目类型写回 |
| 云端历史 | 「我的红果」里的「观看历史」读取红果账号的播放进度/阅读历史，显示第几集与时间，点开按云端位置续看 |

## 与上游的差异

| | 上游 `frostming/dsh-hongguo` | 本仓库 |
|---|---|---|
| 弹幕 | 无 | 平台官方弹幕 + canvas 渲染 + 七项设置 + 四款字体 + 舞台全屏 |
| 分类与榜单 | 无 | 真人剧 / 漫剧 / AI 剧三个品类的题材芯片与多条件筛选；五个内容类型 × 推荐/热播/新剧/热搜/收藏等榜单，带名次与热度 |
| 账号 | 无 | 手机号短信登录、收藏、云端观看历史（新增 `sdk/account.go`，Apache-2.0） |
| openhongguo SDK | npm / main 构建 | 本地构建：恢复 `x-medusa` 签名头（上游 PR #25 的改动），并加入账号协议；来源见 `sdk/openhongguo/UPSTREAM` |
| 播放页 / 倍速 / 画中画 / 滚轮音量 / 备用片源 | 有 | 与上游一致 |

## 在浏览器里播放

右侧边栏的标签页属于**当前这个对话**：切到别的对话，标签页会卸载，正在播的那一集也就停了。想让它一直播，就把播放交给浏览器里的播放页（Host 用 `/api/hongguo/window` 提供这个页面），它有自己的文档，切对话、换侧栏布局、刷新 DSH 都不受影响。

打开方式：点播放器标题栏右侧的 ↗（列表页是 `默认浏览器打开`）。DSH 桌面外壳会拦掉页面里的 `window.open`，所以由 **Host 调用系统默认浏览器**（`POST /api/hongguo/open`，URL 由 Host 自己拼，只接受剧集 id 和播放秒数）；Host 和浏览器不在同一台机器时退回页面自己的 `window.open`。

播放页具备：剧集列表、搜索、`换一批`、分集（50 集一段）、原生控件、画质切换、倍速、画中画、滚轮调音量、**一集放完自动接下一集并自己接着播**、续播（与边栏共用同一份播放记录）、以及「Agent 停下时自动暂停」。

## 结构

- **Host 半（`index.js`）**：加载 openhongguo SDK、维护匿名设备档案，提供同源路由 `/api/hongguo/{feed,series,play,danmaku,search,filters,browse,rank,media,stream,hghub-manifest,config,open,running}`、登录与收藏路由 `/api/hongguo/{account,login/send,login/verify,logout,favorites,history,favorite}`、`/api/hongguo/cover`、`/api/hongguo/vendor` 与 `/api/hongguo/window`（浏览器里的播放页）。启动时预先拉取剧集列表。CDN 只提供 HEIC 封面，Host 用 `sips`（macOS）或 `ffmpeg`（其他平台）转成 JPEG 并缓存。
- **备用片源（`sdk/hghub/`）**：一份不依赖第三方包的客户端，见 [`sdk/hghub/README.md`](https://github.com/sssdex/dsh-hongguo/blob/main/sdk/hghub/README.md)。它按 [Minireel/HGhub](https://github.com/Minireel/HGhub) 的做法对接「单一信封接口」：站点把全部 `/api/**` 收敛成一个 `POST /api/edge/request`，客户端只往里填 `path`——不签名、不登录、也不建任何设备档案。默认片源仍是红果，`source: hghub` 才切过去。
- **Client 半（`client.js`）**：注册侧边栏标签页类型 `hongguo`、侧栏底部按钮、`conversation.input.dock` 里的收工自动暂停、弹幕引擎与设置面板、列表页的推荐/热播/分类切换与筛选芯片，以及把播放交给浏览器的 ↗ 按钮。
- **播放页（`standalone/`）**：一个不依赖 DSH React 运行时的页面（`index.html` + `app.js` + `app.css`），只调用上面那些同源路由；播放位置与音量写在与边栏相同的 localStorage 记录里，两边互通。

## 播放与解密

视频是 CENC（cenc-aes-ctr）加密的 HEVC，浏览器无法直接解码（这是 `hongguo` 片源）。Host 用 SDK 解析出的内容密钥调用本机 `ffmpeg` 解密并重封装为普通 MP4（`-c copy`，不重编码），缓存在插件数据目录 `media/`（保留最近 40 集）。页面只拿到同源 `/api/hongguo/media` 地址，密钥不出 Host。

封面转换复用同一个 ffmpeg，所以在 Windows / Linux 上没有 ffmpeg 时海报会显示占位图。

`hghub` 片源走的是另一条路：标准 HLS + AES-128，`#EXT-X-KEY` 指向 CDN 上的 16 字节密钥。
Host 只改写 m3u8（把分片与 key 指向同源 `/api/hongguo/stream`），**不解密**——
hls.js 自己向 CDN 取密钥并解密。所以这条路不需要 ffmpeg，也不占 `media/` 缓存；
封面是 AES-128-CBC 密文，Host 直接解密，同样不需要 ffmpeg。

## 弹幕

弹幕来自平台自己的评论接口，由 SDK 的 `listDanmaku(seriesId, episodeId, { startMs })` 拉取
（`/novel/commentapi/comment/list/{vid}/v1/`，App 形态签名）。服务端按 **64 秒**的播放时间窗返回一页，`start_ms` / `end_ms` 给出窗口边界。

- Host 的 `/api/hongguo/danmaku?series=&episode=&start=` 只做三件事：把 start 对齐到 64 秒窗口、
  串行限速（220–400 ms，避免触发评论接口风控）、按 `episode:window` 记忆 30 分钟。
  同一定位反复拖动时由缓存直接回答。
- Client 按播放进度预取当前位置之后约 90 秒的窗口，并在暂停/快进/倒退时清空屏上弹幕；
  渲染移植自 Android 版 `DanmakuView`：播放位置就是时钟，轨道用「前一条已完全进入」判定，
  轨道全忙则丢弃；`[哭]` 这类平台表情码会展开成 emoji，点赞 ≥20 的弹幕带 `20+/400+/3.5K` 徽章。
- 设置存在 `localStorage['hg.danmaku.v1']`：开关、显示区域（1/6–全屏）、字号、字体、透明度（25–100%）、
  速度、特效（白字/黑边/阴影）、密度。默认黑体、标准字号、75% 透明度。
- 字体与安卓版一致，四档随插件放在 `vendor/`（思源黑体/思源宋体/霞鹜文楷/鸿蒙），
  用 `@font-face` 按需加载；切换字体不会清空屏上弹幕，会按新字形重新量宽并重新排轨。
- 全屏由舞台独占：原生 `<video>` 控制条的全屏按钮已隐藏（`controlsList=nofullscreen` +
  `::-webkit-media-controls-fullscreen-button`），换成插件自己的全屏按钮，位置与原生按钮一致；
  只走 `.hg-stage` 全屏这一条路，避免 `<video>` 全屏与舞台全屏互相切换导致的黑屏/弹幕层丢失。`Esc` 退出。

## 分类与热播榜

列表页顶部的 `推荐 / 热播 / 真人剧 / 漫剧 / AI 剧` 里，除推荐外的四个入口都直接调用 SDK 的短剧筛选与榜单接口，不爬网页，与推荐流共用同一台匿名设备与签名。

**分类浏览（真人剧 / 漫剧 / AI 剧）**

- 第一次打开品类时拉 `shortFilterPanel(genre)`，题材（`category_dim_theme`）放在主行，设定、背景、排序、受众、上线时间、连载状态收进「筛选」；面板缓存 30 分钟。
- 选条件后走 `shortFilter({ selections, cursor })`；`/api/hongguo/browse` 只接受白名单键（`genre`、`category_dim_theme`、`category_dim_role`、`category_dim_epoch`、`sort`、`gender`、`online_time`、`creation_status`），列表缓存 5 分钟。
- 「加载更多」沿 SDK 游标继续取；服务端重复的行按 id 去掉，没有新行就视为到底。

**热播榜**

- `/api/hongguo/rank` 调 `shortRank({ content, board, cursor })`，覆盖「全部 / 系列剧 / 漫剧 / 真人剧 / AI 剧」，每种内容再切推荐榜、热播榜、臻果榜、预约榜、新剧榜、热搜榜、追更榜、必看榜、收藏榜等（目录由服务端返回）。
- 榜单接口一页只有 4–10 行，Host 会代走几页凑到十几行再返回，减少点击；后续页失败时保留已取到的行并标记 `partial`，页面显示「重新加载」。
- 卡片左上角是名次（推广位不显示），副标题是热度。

**游标与缓存**

- SDK 游标很长（带已看过的 id），不下发到 URL：Host 用 SHA-1 生成短 token 存在内存里（最多 500 个），过期返回 `BAD_CURSOR`，页面自动重载第一页。
- 分类列表与榜单缓存 5 分钟，筛选面板 30 分钟；同一请求并发时只发一次。
- 备用片源 `hghub` 没有这两组接口：切过去时标签自动收起，`/filters`、`/browse`、`/rank` 也只对 `source=hongguo` 开放。

## 登录与收藏

红果账号的登录走官方 App 的 passport 短信通道：手机号 → 获取验证码 → 输入 6 位验证码。
这套协议和签名由插件里的 `sdk/openhongguo`（本地构建的 wasm）实现，Host 只暴露三个同源路由：

- `POST /api/hongguo/login/send`：`{ phone }`，返回脱敏手机号与重发冷却秒数；
- `POST /api/hongguo/login/verify`：`{ code }`，换取登录态并读取账号资料；
- `POST /api/hongguo/logout`：删除本机登录态。

登录态写在插件数据目录的 `account.json`（权限 0600），内容是 passport Cookie 与账号接口使用的设备身份；
它和匿名设备档案 `anonymous.json` 分开，删除 `account.json` 即退出登录。Cookie 不会下发到页面，
页面只看到昵称、头像和收藏条目。登录是可选的：不登录仍可匿名看剧，只是没有云端收藏。

账号接口优先用 `anonymous.json` 里插件自己注册的设备；passport 的固定登录设备是所有走同一登录方式的客户端共用的，
用它写「视频书架」会被红果风控拒绝（`101144 HIT_SHARK_RULE`），因此只作兜底。登录前若还没有匿名设备，
Host 会先请求一次推荐页把设备注册出来。

收藏使用红果的「视频书架」：

- `GET /api/hongguo/favorites`：读取 `bookshelf/video/list/v1/`，再用 `multi-detail/v1/` 批量补书名、封面和集数；
- `GET /api/hongguo/history`：合并 `read_progress/list/v1/`（播放进度）与 `read_history/list/v1/`（阅读历史），
  按剧去重、取最近 50 条；云端时间是毫秒，Host 转成秒后给页面；
- `POST /api/hongguo/favorite`：`{ id, add }`。加入/移出走 `bookshelf/video/update/v1/`
  （`video_shelf_operate_type` 0 加入、1 移出，并带上条目原始 `book_type`：2 短剧 / 3、4 合集、单视频），
  返回前会重新读取收藏列表确认；写入不会自动重试，避免一次失败被重复提交。

侧边栏：列表页标题栏的「账号」按钮打开「我的红果」面板，面板里分「我的收藏 / 观看历史」两栏；
播放页标题栏的心形按钮收藏当前剧，播放界面不显示账号面板（避免挡住视频）。
备用片源（`hghub`）没有红果账号体系，切到它时账号入口隐藏。

## 配置

`cordis.patch.yml` 中 `hongguo` 行的 `config`：

| 字段 | 默认 | 说明 |
|---|---|---|
| `panelWidth` | `480` | 播放器标签页的默认宽度（px） |
| `source` | `hongguo` | 默认片源：`hongguo`（红果）或 `hghub`（备用）。单条请求可用 `?source=` 覆盖 |
| `profilePath` | 插件数据目录 | 匿名设备档案文件；删除即更换设备。账号登录态固定存在同目录的 `account.json` |
| `searchTerms` | `总裁/重生/逆袭` | 推荐不足时补充列表用的搜索词 |

## 许可与致谢

[MIT](https://github.com/sssdex/dsh-hongguo/blob/main/LICENSE) —— 上游版权归 Frost Ming，本仓库的改动同样以 MIT 发布。

- 上游：[frostming/dsh-hongguo](https://github.com/frostming/dsh-hongguo)
- SDK：[beilunyang/openhongguo](https://github.com/beilunyang/openhongguo)（Apache-2.0；`sdk/openhongguo/` 为本地构建，来源见 `sdk/openhongguo/UPSTREAM`）
- 备用片源协议参考：[Minireel/HGhub](https://github.com/Minireel/HGhub)
- `vendor/` 下的第三方播放库与四款弹幕字体沿用各自的许可证（见同目录的 `LICENSE-*` 文件：Source Han Sans/Serif 与 LXGW WenKai 为 SIL OFL 1.1，HarmonyOS Sans 为其字体许可）

短剧内容版权归权利人所有，本插件不存储、不分发任何内容。
