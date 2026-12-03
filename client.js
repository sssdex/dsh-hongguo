/**
 * dsh-hongguo — Client half.
 *
 * Registers one right-Sidebar tab type (`kind: 'hongguo'`) that plays a
 * short drama, a small button in the sidebar foot that opens it, and an
 * ambient prompt under the composer that invites the user to open the player
 * while the agent is running. All network work — search, episodes, play models
 * — stays in the Host half; this module only calls the same-origin routes it
 * serves.
 */
window.__ModuleLoader__.load({
  id: 'dsh-hongguo',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const API = '/api/hongguo'
    const TAB_ID = 'dsh-hongguo'
    const KIND = 'hongguo'
    const NS = 'hongguo'
    /** Playback rates offered in the player's speed picker. */
    const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2]
    /** The three short-drama genres the category listing exposes. */
    const GENRE_TABS = new Set(['short_play', 'comic_series', 'ai_series'])

    const zh = {
      'tab.title': '摸鱼短剧',
      'button.label': '短剧',
      'button.tooltip': '打开摸鱼短剧',
      'window.browser': '默认浏览器打开',
      'window.browserTip': '交给系统默认浏览器打开；通常是在已有窗口里开成标签页',
      'player.pip': '画中画',
      'guide.title': '摸鱼短剧',
      'guide.description': '在边栏里看一部短剧，陪 Agent 一起干活',
      'prompt.title': 'Agent 干活中，刷一集？',
      'prompt.body': '等待的时间里，挑一部短剧放进右侧边栏，边看边等。',
      'prompt.chip': '边等边看 · 任务结束自动暂停',
      'prompt.hint': 'Agent 正在干活，挑一部短剧放到右侧边栏，边看边等。',
      'prompt.collapse': '收起',
      'prompt.expand': '展开',
      'prompt.action': '调出短剧',
      'prompt.dismiss': '不用了',
      'player.refresh': '换一批',
      'player.more': '更多…',
      'player.back': '返回列表',
      'player.loading': '加载中…',
      'player.episodes': '共 {count} 集',
      'player.next': '下一集',
      'player.prev': '上一集',
      'player.mute': '静音',
      'player.unmute': '取消静音',
      'player.retry': '重试',
      'player.device': '匿名设备已更换',
      'player.noSource': '这集暂时没有可播放的地址',
      'player.noMse': '当前浏览器不支持 MediaSource 播放',
      'player.codecHint': '这一集暂时无法解密或解码，可以点重试或换一集。',
      'player.remuxing': '正在把这一集转换成可直接播放的格式…',
      'player.finished': '任务完成了，先停一下。看完结果再看剧。',
      'player.resume': '继续播放',
      'player.history': '继续观看',
      'player.historyLine': '第 {n} 集 · {t}',
      'player.historyNew': '还没开始看',
      'player.forget': '从历史中移除',
      'player.resumed': '已从上次的 {time} 继续',
      'player.restart': '从头播放',
      'player.close': '关闭',
      'player.notPlaying': '现在没有正在播放的短剧',
      'player.pickRandom': '随便挑一集',
      'player.startFirst': '从第 1 集开始',
      'player.recommend': '为你推荐',
      'player.historyOpen': '观看历史',
      'player.search': '搜索短剧',
      'player.searching': '搜索中…',
      'player.noResults': '没有找到“{q}”相关的短剧',
      'player.historyEmpty': '还没有观看记录',
      'account.title': '我的红果',
      'account.button': '账号',
      'account.loginTip': '登录只用于同步收藏与账号资料，不影响播放。',
      'account.phone': '手机号',
      'account.phonePlaceholder': '手机号，国际号码用 +区号',
      'account.send': '获取验证码',
      'account.resend': '{seconds}s 后重发',
      'account.code': '验证码',
      'account.codePlaceholder': '输入短信验证码',
      'account.verify': '登录',
      'account.loading': '读取账号中…',
      'account.loggedIn': '已登录：{name}',
      'account.loggedOut': '已退出红果账号',
      'account.favorites': '我的收藏',
      'account.favoritesEmpty': '收藏夹是空的',
      'account.favoritesTip': '收藏与红果 App 同步',
      'account.history': '观看历史',
      'account.historyEmpty': '还没有观看记录',
      'account.historyTip': '观看记录与红果 App 同步',
      'account.loginNeeded': '登录后才能收藏；请返回列表点「账号」登录',
      'account.refresh': '刷新',
      'account.logout': '退出登录',
      'account.sent': '验证码已发送至 {phone}',
      'favorite.add': '收藏',
      'favorite.remove': '取消收藏',
      'favorite.added': '已收藏',
      'favorite.removed': '已取消收藏',
      'favorite.uncertain': '红果没有确认这次收藏变化，请稍后刷新核对',
      'favorite.notThere': '本来就不在收藏里',
      'player.episodeOf': '第 {n} 集 · 共 {total} 集',
      'player.chooseEpisode': '选集',
      'player.speed': '倍速',
      'player.fullscreen': '全屏',
      'player.play': '播放',
      'player.pause': '暂停',
      'player.watchNow': '现在就看',
      'player.drm': '这一集是加密流，且未能在本机解密（需要安装 ffmpeg）',
      'player.error': '出错了：{message}',
      'source.switch': '切换片源',
      'source.hongguo': '红果',
      'source.hghub': '备用片源',
      'source.payRequired': '这一集需要购买或会员才能播放',
      'player.noFree': '这部剧没有可免费播放的集',
      'danmaku.label': '弹幕',
      'danmaku.settings': '弹幕设置',
      'danmaku.coverage': '显示区域',
      'danmaku.full': '全屏',
      'danmaku.font': '字号',
      'danmaku.fontSizes': '极小,小,标准,大,特大',
      'danmaku.typeface': '字体',
      'danmaku.typefaces': '黑体,宋体,楷体,鸿蒙',
      'danmaku.opacity': '透明度',
      'danmaku.speed': '速度',
      'danmaku.speeds': '很慢,慢,标准,快,很快',
      'danmaku.effect': '特效',
      'danmaku.effects': '白字,黑边,阴影',
      'danmaku.density': '密度',
      'danmaku.densities': '稀疏,标准',
      'browse.recommend': '推荐',
      'browse.rank': '热播',
      'browse.live': '真人剧',
      'browse.comic': '漫剧',
      'browse.ai': 'AI 剧',
      'browse.all': '全部',
      'browse.theme': '题材',
      'browse.filters': '筛选',
      'browse.filtersDone': '收起筛选',
      'browse.more': '加载更多',
      'browse.noMore': '没有更多了',
      'browse.empty': '这个分类下暂时没有剧集',
      'browse.partial': '部分榜单没加载完，重新加载试试',
      'browse.content': '类型',
      'browse.board': '榜单',
      'browse.rankMark': 'No.{n}',
      'browse.row.category_dim_theme': '题材',
      'browse.row.category_dim_role': '设定',
      'browse.row.category_dim_epoch': '背景',
      'browse.row.sort': '排序',
      'browse.row.gender': '受众',
      'browse.row.online_time': '上线时间',
      'browse.row.creation_status': '状态',
    }
    const en = {
      'tab.title': 'Drama Break',
      'button.label': 'Drama',
      'button.tooltip': 'Open Drama Break',
      'window.browser': 'Open in browser',
      'window.browserTip': 'Hand it to the default browser, which usually opens a tab',
      'player.pip': 'Picture in picture',
      'guide.title': 'Drama Break',
      'guide.description': 'Watch a short drama beside the Agent while it works',
      'prompt.title': 'Agent working — squeeze in an episode?',
      'prompt.body': 'Pick a short drama for the right Sidebar and watch while you wait.',
      'prompt.chip': 'Watch while you wait · pauses on finish',
      'prompt.hint': 'The agent is working — park a short drama in the right Sidebar and watch while you wait.',
      'prompt.collapse': 'Hide',
      'prompt.expand': 'Show',
      'prompt.action': 'Open the player',
      'prompt.dismiss': 'Not now',
      'player.refresh': 'Refresh',
      'player.more': 'More…',
      'player.back': 'Back to list',
      'player.loading': 'Loading…',
      'player.episodes': '{count} episodes',
      'player.next': 'Next episode',
      'player.prev': 'Previous episode',
      'player.mute': 'Mute',
      'player.unmute': 'Unmute',
      'player.retry': 'Retry',
      'player.device': 'Anonymous device rotated',
      'player.noSource': 'No playable source for this episode',
      'player.noMse': 'This browser cannot play through MediaSource',
      'player.codecHint': 'This browser may not decode this episode\'s HEVC video; try another episode.',
      'player.remuxing': 'Preparing this episode for playback…',
      'player.finished': 'Task finished — paused for you. Resume when ready.',
      'player.resume': 'Resume',
      'player.history': 'Continue watching',
      'player.historyLine': 'Episode {n} · {t}',
      'player.historyNew': 'Not started',
      'player.forget': 'Remove from history',
      'player.resumed': 'Resumed from {time}',
      'player.restart': 'Restart',
      'player.close': 'Close',
      'player.notPlaying': 'Nothing is playing right now',
      'player.pickRandom': 'Surprise me with an episode',
      'player.startFirst': 'Start from episode 1',
      'player.recommend': 'Recommended for you',
      'player.historyOpen': 'History',
      'player.search': 'Search dramas',
      'player.searching': 'Searching…',
      'player.noResults': 'No dramas found for “{q}”',
      'player.historyEmpty': 'Nothing watched yet',
      'account.title': 'My Hongguo',
      'account.button': 'Account',
      'account.loginTip': 'Signing in only syncs favorites and profile; playback stays anonymous.',
      'account.phone': 'Phone',
      'account.phonePlaceholder': 'Phone number; use +country for international',
      'account.send': 'Send code',
      'account.resend': 'Resend in {seconds}s',
      'account.code': 'Code',
      'account.codePlaceholder': 'Enter the SMS code',
      'account.verify': 'Sign in',
      'account.loading': 'Reading account…',
      'account.loggedIn': 'Signed in: {name}',
      'account.loggedOut': 'Signed out of Hongguo',
      'account.favorites': 'My favorites',
      'account.favoritesEmpty': 'No favorites yet',
      'account.favoritesTip': 'Favorites sync with the Hongguo app',
      'account.history': 'History',
      'account.historyEmpty': 'Nothing watched yet',
      'account.historyTip': 'Watch history syncs with the Hongguo app',
      'account.loginNeeded': 'Sign in to save favorites; go back to the list and open Account',
      'account.refresh': 'Refresh',
      'account.logout': 'Sign out',
      'account.sent': 'Code sent to {phone}',
      'favorite.add': 'Favorite',
      'favorite.remove': 'Remove favorite',
      'favorite.added': 'Added to favorites',
      'favorite.removed': 'Removed from favorites',
      'favorite.uncertain': 'Hongguo did not confirm the change; refresh to check later',
      'favorite.notThere': 'Not in favorites',
      'player.episodeOf': 'Episode {n} of {total}',
      'player.chooseEpisode': 'Episodes',
      'player.speed': 'Speed',
      'player.fullscreen': 'Fullscreen',
      'player.play': 'Play',
      'player.pause': 'Pause',
      'source.switch': 'Switch source',
      'source.hongguo': 'Hongguo',
      'source.hghub': 'Alternate source',
      'source.payRequired': 'This episode needs a purchase or membership',
      'player.noFree': 'No free episodes in this drama',
      'player.watchNow': 'Watch now',
      'player.drm': 'This episode is encrypted and could not be decrypted locally (ffmpeg is required)',
      'player.error': 'Something went wrong: {message}',
      'danmaku.label': 'Danmaku',
      'danmaku.settings': 'Danmaku settings',
      'danmaku.coverage': 'Area',
      'danmaku.full': 'Full',
      'danmaku.font': 'Size',
      'danmaku.fontSizes': 'Tiny,Small,Normal,Large,Huge',
      'danmaku.typeface': 'Typeface',
      'danmaku.typefaces': 'Sans,Serif,Kai,Harmony',
      'danmaku.opacity': 'Opacity',
      'danmaku.speed': 'Speed',
      'danmaku.speeds': 'Slowest,Slow,Normal,Fast,Fastest',
      'danmaku.effect': 'Style',
      'danmaku.effects': 'Plain,Outline,Shadow',
      'danmaku.density': 'Density',
      'danmaku.densities': 'Sparse,Normal',
      'browse.recommend': 'For you',
      'browse.rank': 'Charts',
      'browse.live': 'Live action',
      'browse.comic': 'Comic drama',
      'browse.ai': 'AI drama',
      'browse.all': 'All',
      'browse.theme': 'Genre',
      'browse.filters': 'Filters',
      'browse.filtersDone': 'Hide filters',
      'browse.more': 'Load more',
      'browse.noMore': 'No more',
      'browse.empty': 'Nothing in this category yet',
      'browse.partial': 'Part of the chart failed to load. Reload to try again.',
      'browse.content': 'Type',
      'browse.board': 'Board',
      'browse.rankMark': 'No.{n}',
      'browse.row.category_dim_theme': 'Genre',
      'browse.row.category_dim_role': 'Setting',
      'browse.row.category_dim_epoch': 'Era',
      'browse.row.sort': 'Sort',
      'browse.row.gender': 'Audience',
      'browse.row.online_time': 'Online',
      'browse.row.creation_status': 'Status',
    }

    const CSS = `
.hg-root{display:flex;flex-direction:column;height:100%;min-height:0;color:var(--dsw-alias-label-primary);font-size:13px;}
.hg-head{display:flex;align-items:center;gap:8px;padding:10px 12px 8px;flex:none;}
.hg-source{appearance:none;border:0;background:none;padding:0;cursor:default;display:flex;align-items:center;border-radius:8px;}
.hg-source:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}
.hg-title{font-weight:600;font-size:14px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.hg-btn{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:8px;font:inherit;font-size:12px;line-height:1;padding:7px 10px;cursor:pointer;white-space:nowrap;}
.hg-btn:hover{background:var(--dsw-alias-bg-layer-2);}
.hg-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}
.hg-btn[disabled]{opacity:.5;cursor:default;}
.hg-btn.primary{background:var(--dsw-alias-label-primary);border-color:transparent;color:var(--dsw-alias-bg-base);font-weight:600;}
.hg-btn.primary:hover{background:var(--dsw-alias-label-primary);opacity:.9;}
.hg-body{flex:1;min-height:0;overflow:auto;padding:0 12px 16px;}
.hg-search{display:flex;gap:6px;margin-bottom:10px;position:sticky;top:0;background:var(--dsw-alias-bg-base);padding:2px 0 8px;z-index:1;}
.hg-input{flex:1;min-width:0;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:8px;padding:7px 10px;font:inherit;font-size:12px;}
.hg-body{container-type:inline-size;}
.hg-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px 8px;}
@container (max-width:640px){.hg-grid{grid-template-columns:repeat(4,minmax(0,1fr));}}
@container (max-width:460px){.hg-grid{grid-template-columns:repeat(3,minmax(0,1fr));}}
@container (max-width:300px){.hg-grid{grid-template-columns:repeat(2,minmax(0,1fr));}}
.hg-card{appearance:none;border:0;background:none;padding:0;text-align:left;cursor:pointer;color:inherit;font:inherit;display:flex;flex-direction:column;gap:5px;min-width:0;}
.hg-card:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;border-radius:8px;}
.hg-cover{aspect-ratio:3/4;width:100%;border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);position:relative;}
.hg-cover img,.hg-feature-cover img{width:100%;height:100%;object-fit:cover;display:block;}
.hg-cover-fallback{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;opacity:.45;}
.hg-card:hover .hg-cover{box-shadow:0 0 0 2px var(--dsw-alias-brand-primary);}
.hg-name{font-size:12px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.hg-sub{font-size:11px;color:var(--dsw-alias-label-secondary);}
.hg-muted{color:var(--dsw-alias-label-secondary);font-size:12px;padding:14px 2px;}
.hg-empty{padding:28px 8px;text-align:center;color:var(--dsw-alias-label-secondary);}
.hg-player{display:flex;flex-direction:column;gap:10px;}
.hg-stage{position:relative;border-radius:10px;overflow:hidden;background:#0b0b0d;aspect-ratio:9/16;max-height:62vh;max-width:100%;margin:0 auto;display:flex;align-items:center;justify-content:center;}
.hg-stage video{height:100%;width:auto;max-width:100%;display:block;background:#000;}
.hg-veil{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#fff;text-align:center;padding:16px;font-size:12px;background:rgba(0,0,0,.45);}
.hg-veil .hg-btn{color:#fff;background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.3);}
.hg-resume{position:absolute;left:8px;right:8px;bottom:8px;display:flex;align-items:center;gap:6px;padding:5px 8px;border-radius:8px;background:rgba(0,0,0,.62);color:#fff;font-size:11px;}
.hg-resume span{flex:1;min-width:0;}
.hg-resume .hg-pick{color:#fff;background:rgba(255,255,255,.16);border-color:rgba(255,255,255,.3);}
.hg-resume .hg-dismiss{color:#fff;}
.hg-idle{display:flex;flex-direction:column;align-items:center;gap:10px;padding:22px 12px;border:1px dashed var(--dsw-alias-border-l1);border-radius:12px;text-align:center;margin-bottom:10px;}
.hg-idle-text{color:var(--dsw-alias-label-secondary);font-size:12px;}
.hg-idle-pick{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:999px;padding:7px 14px;font:inherit;font-size:12px;cursor:pointer;}
.hg-idle-pick:hover{border-color:var(--dsw-alias-brand-primary);}
.hg-feature{margin-bottom:14px;}
.hg-feature-head{font-size:11px;color:var(--dsw-alias-label-secondary);margin:0 0 6px;}
.hg-feature-card{display:flex;gap:12px;width:100%;text-align:left;appearance:none;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);padding:10px;color:inherit;font:inherit;cursor:pointer;}
.hg-feature-card:hover{border-color:var(--dsw-alias-brand-primary);}
.hg-feature-cover{position:relative;flex:none;width:84px;aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center;}
.hg-feature-cover img{width:100%;height:100%;object-fit:cover;}
.hg-feature-copy{display:flex;flex-direction:column;gap:6px;min-width:0;}
.hg-feature-copy b{font-size:14px;line-height:1.35;}
.hg-feature-desc{font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;}
.hg-feature-play{align-self:flex-start;font-size:11px;padding:5px 10px;border-radius:999px;line-height:1.2;}
.hg-history{margin-bottom:12px;}
.hg-history-head{font-size:11px;color:var(--dsw-alias-label-secondary);margin:0 0 6px;}
.hg-history-row{display:flex;align-items:center;gap:4px;}
.hg-history-main{flex:1;min-width:0;display:flex;align-items:baseline;gap:8px;appearance:none;border:0;background:none;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;padding:4px 6px;border-radius:6px;cursor:pointer;}
.hg-history-main:hover{background:var(--dsw-alias-bg-layer-2);}
.hg-history-title{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.hg-history-sub{color:var(--dsw-alias-label-secondary);font-size:11px;flex:none;font-variant-numeric:tabular-nums;}
.hg-history-row .hg-dismiss{color:var(--dsw-alias-label-secondary);}
.hg-veil .hg-note{color:rgba(255,255,255,.75);max-width:240px;}
.hg-veil.notice{background:rgba(0,0,0,.6);font-size:13px;line-height:1.5;}
.hg-big{font-size:30px;font-weight:600;color:#fff;}
.hg-controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.hg-progress{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;}
.hg-bar{flex:1;height:4px;border-radius:2px;background:var(--dsw-alias-bg-layer-2);overflow:hidden;}
.hg-bar i{display:block;height:100%;background:var(--dsw-alias-brand-primary);}
.hg-pills{display:flex;gap:6px;flex-wrap:wrap;}
.hg-pill{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);border-radius:999px;padding:4px 9px;font:inherit;font-size:11px;cursor:pointer;}
.hg-pill[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);}
.hg-browse{display:flex;flex-direction:column;gap:6px;margin-bottom:10px;}
.hg-btabs{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none;}
.hg-btabs::-webkit-scrollbar{display:none;}
.hg-btab{appearance:none;flex:none;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);border-radius:999px;padding:5px 11px;font:inherit;font-size:12px;line-height:1.2;cursor:pointer;white-space:nowrap;}
.hg-btab:hover{background:var(--dsw-alias-bg-layer-2);}
.hg-btab[data-active="1"]{background:var(--dsw-alias-label-primary);border-color:transparent;color:var(--dsw-alias-bg-base);font-weight:600;}
.hg-bchips{display:flex;align-items:center;align-content:flex-start;gap:6px;flex-wrap:wrap;padding-bottom:2px;}
.hg-bchips.tall{align-items:flex-start;max-height:86px;overflow-y:auto;padding-right:2px;}
.hg-blabel{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);}
.hg-bchip{appearance:none;flex:none;border:1px solid transparent;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);border-radius:999px;padding:4px 9px;font:inherit;font-size:11px;line-height:1.2;cursor:pointer;white-space:nowrap;margin:0;}
.hg-bchip:hover{background:var(--dsw-alias-bg-layer-2);}
.hg-bchip[data-active="1"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:transparent;}
.hg-bfilter{flex:none;margin-left:0;appearance:none;border:1px solid var(--dsw-alias-border-l1);background:none;color:var(--dsw-alias-label-secondary);border-radius:999px;padding:4px 9px;font:inherit;font-size:11px;cursor:pointer;}
.hg-bfilter[data-active="1"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);}
.hg-brank{position:absolute;left:4px;top:4px;background:rgba(0,0,0,.62);color:#fff;font-size:10px;line-height:1;padding:3px 5px;border-radius:5px;font-variant-numeric:tabular-nums;}
.hg-bmore{display:flex;justify-content:center;margin-top:14px;}
.hg-bmorecol{display:flex;flex-direction:column;align-items:center;gap:6px;}
.hg-episodes{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:6px;max-height:200px;overflow:auto;padding-right:2px;}
.hg-ep{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:7px;padding:7px 0;font:inherit;font-size:12px;cursor:pointer;font-variant-numeric:tabular-nums;}
.hg-ep[aria-current="true"]{background:var(--dsw-alias-brand-primary);border-color:transparent;color:#fff;}
.hg-note{font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);}
.hg-error{color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.5;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;}

.hg-head .hg-btn{display:inline-flex;align-items:center;gap:5px;}
.hg-btn.active{border-color:var(--dsw-alias-label-secondary);}
.hg-count{min-width:16px;padding:0 4px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);font-size:10px;line-height:16px;text-align:center;color:var(--dsw-alias-label-secondary);}
.hg-icon-btn{appearance:none;border:0;background:none;color:var(--dsw-alias-label-primary);width:28px;height:28px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;}
.hg-icon-btn:hover{background:var(--dsw-alias-bg-layer-2);}
.hg-title-wrap{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;}
.hg-title-sub{font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;}
.hg-history{margin-bottom:12px;padding:8px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);max-height:260px;overflow:auto;}
.hg-history-head{display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--dsw-alias-label-secondary);margin:0 2px 4px 6px;}
.hg-dismiss{appearance:none;border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font:inherit;font-size:14px;line-height:1;padding:3px 6px;border-radius:6px;}
.hg-dismiss:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);}
.hg-feature-play{display:inline-flex;align-items:center;gap:4px;}
.hg-player{display:flex;flex-direction:column;gap:10px;margin-bottom:14px;outline:none;}
.hg-player:focus,.hg-player:focus-visible{outline:none;}
.hg-stage{position:relative;border-radius:12px;overflow:hidden;background:#000;width:100%;max-width:min(100%,calc(66vh * var(--hg-aspect,0.5625)));margin:0 auto;display:flex;align-items:center;justify-content:center;}
.hg-stage:fullscreen{max-width:none;border-radius:0;aspect-ratio:auto;}
.hg-parking{position:fixed;left:-10000px;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none;}
.hg-video-slot{width:100%;height:100%;display:flex;align-items:center;justify-content:center;}
.hg-stage video{width:100%;height:100%;object-fit:contain;display:block;background:#000;cursor:pointer;}
.hg-overlay{position:absolute;inset:0;pointer-events:none;}
.hg-overlay>*{pointer-events:auto;}
.hg-center-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:60px;height:60px;border-radius:50%;border:0;background:rgba(0,0,0,.45);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;backdrop-filter:blur(4px);transition:opacity .2s;}
.hg-overlay.playing .hg-center-play{opacity:0;pointer-events:none;}
.hg-bottom{position:absolute;left:0;right:0;bottom:0;padding:22px 10px 8px;background:linear-gradient(transparent,rgba(0,0,0,.7));transition:opacity .2s;display:flex;flex-direction:column;gap:4px;}
.hg-overlay.playing .hg-bottom{opacity:0;}
.hg-stage:hover .hg-overlay.playing .hg-bottom,.hg-overlay.playing .hg-bottom:focus-within{opacity:1;}
.hg-bottom-row{display:flex;align-items:center;gap:2px;color:#fff;}
.hg-ctl{appearance:none;border:0;background:none;color:#fff;height:28px;min-width:28px;padding:0 6px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;font:inherit;font-size:11px;}
.hg-ctl:hover{background:rgba(255,255,255,.16);}
.hg-ctl[disabled]{opacity:.4;cursor:default;}
.hg-ctl.hg-rate{min-width:auto;padding:0 4px;font-variant-numeric:tabular-nums;background:rgba(0,0,0,.3);}
.hg-ctl.hg-rate option{color:#111;background:#fff;}
/* The volume level, shown on the picture for a moment after a wheel turn. */
.hg-vol{position:absolute;left:50%;top:14%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;padding:7px 12px;border-radius:999px;background:rgba(0,0,0,.66);color:#fff;font-size:12px;pointer-events:none;z-index:3;}
.hg-vol-bar{width:76px;height:4px;border-radius:999px;background:rgba(255,255,255,.3);overflow:hidden;}
.hg-vol-bar span{display:block;height:100%;background:#fff;}
.hg-vol-num{font-variant-numeric:tabular-nums;min-width:34px;text-align:right;}
.hg-time{font-size:11px;font-variant-numeric:tabular-nums;opacity:.9;margin-left:4px;white-space:nowrap;}
.hg-spacer{flex:1;}
.hg-seek{-webkit-appearance:none;appearance:none;width:100%;height:14px;background:transparent;cursor:pointer;margin:0;}
.hg-seek::-webkit-slider-runnable-track{height:3px;border-radius:2px;background:linear-gradient(to right,#fff var(--hg-fill,0%),rgba(255,255,255,.3) var(--hg-fill,0%));}
.hg-seek::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border-radius:50%;background:#fff;margin-top:-4.5px;opacity:0;transition:opacity .15s;}
.hg-seek:hover::-webkit-slider-thumb,.hg-seek:focus::-webkit-slider-thumb{opacity:1;}
.hg-spinner{width:22px;height:22px;border-radius:50%;border:2px solid rgba(255,255,255,.3);border-top-color:#fff;animation:hg-spin .8s linear infinite;}
@keyframes hg-spin{to{transform:rotate(360deg)}}
.hg-section{display:flex;flex-direction:column;gap:8px;}
.hg-section-head{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;}
.hg-section-head .hg-sub{font-weight:400;}
.hg-mini{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:none;color:var(--dsw-alias-label-primary);border-radius:999px;padding:3px 9px;font:inherit;font-size:11px;font-weight:400;cursor:pointer;}
.hg-mini:hover{background:var(--dsw-alias-bg-layer-2);}
.hg-mini[disabled]{opacity:.4;cursor:default;}
.hg-chunks{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px;}
.hg-chunks::-webkit-scrollbar{display:none;}
.hg-chunk{appearance:none;border:0;background:none;color:var(--dsw-alias-label-secondary);border-radius:6px;padding:4px 8px;font:inherit;font-size:11px;cursor:pointer;white-space:nowrap;font-variant-numeric:tabular-nums;}
.hg-chunk[aria-selected="true"]{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:600;}
.hg-episodes{display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:6px;max-height:none;overflow:visible;}
.hg-ep{height:34px;padding:0;border-color:transparent;background:var(--dsw-alias-bg-layer-1);}
.hg-ep:hover{border-color:var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);}
.hg-ep[aria-current="true"]{background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-weight:600;}
.hg-desc{font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary);margin-bottom:12px;}

.hg-foot-action{appearance:none;border:0;background:none;color:var(--dsw-alias-label-secondary);display:flex;align-items:center;gap:8px;padding:8px;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;width:100%;}
.hg-foot-action:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);}
.hg-foot-action:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}
.hg-foot-action .hg-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}

.hg-chip{appearance:none;display:flex;align-items:center;gap:6px;margin:0 auto 6px;padding:4px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer;}
.hg-chip:hover{color:var(--dsw-alias-label-primary);}
.hg-chip:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}
.hg-prompt{display:flex;align-items:center;gap:6px;margin:0 auto 6px;padding:4px 6px 4px 10px;width:fit-content;max-width:100%;justify-content:center;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);font-size:12px;color:var(--dsw-alias-label-primary);line-height:1.35;}
.hg-prompt-body{min-width:0;display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;}
.hg-prompt-title{font-weight:500;white-space:nowrap;font-size:12px;}
.hg-prompt-hint{color:var(--dsw-alias-label-secondary);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1;}
.hg-prompt .hg-picks{margin:0;}
.hg-prompt .hg-pick{padding:2px 8px;font-size:11px;max-width:104px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:inline-block;}
.hg-prompt .hg-btn.primary{padding:4px 10px;font-size:11px;border-radius:6px;}
.hg-prompt-actions{display:flex;align-items:center;gap:2px;flex:none;}
.hg-prompt .hg-dismiss{appearance:none;border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font:inherit;font-size:14px;line-height:1;padding:2px 4px;border-radius:4px;flex:none;}
.hg-prompt .hg-dismiss:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);}

.hg-picks{display:flex;gap:4px;flex-wrap:wrap;align-items:center;}
.hg-prompt .hg-pick{appearance:none;display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:4px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px;cursor:pointer;}
.hg-prompt .hg-pick:hover{border-color:var(--dsw-alias-brand-primary);}
.hg-prompt .hg-pick.more{color:var(--dsw-alias-label-secondary);}
@keyframes hg-pulse{0%,100%{opacity:1}50%{opacity:.25}}
.hg-account{margin-bottom:12px;padding:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);}
.hg-account-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 2px 8px 4px;font-size:12px;font-weight:600;}
.hg-account-row{display:flex;gap:6px;align-items:center;}
.hg-account-row .hg-input{flex:1;min-width:0;}
.hg-account-tabs{display:flex;gap:4px;margin:8px 0 0;}
.hg-account-tab{appearance:none;border:0;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;padding:5px 8px;border-radius:6px;cursor:pointer;}
.hg-account-tab:hover{color:var(--dsw-alias-label-primary);}
.hg-account-tab.active{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:600;}
.hg-account-hint{font-size:11px;color:var(--dsw-alias-label-secondary);line-height:1.55;margin-top:6px;}
.hg-account-error{color:var(--dsw-alias-state-error-primary);font-size:11px;line-height:1.5;margin-top:6px;}
.hg-account-profile{display:flex;align-items:center;gap:8px;}
.hg-avatar{width:30px;height:30px;border-radius:50%;background:var(--dsw-alias-brand-primary);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px;flex:none;}
.hg-account-name{flex:1;min-width:0;font-weight:600;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.hg-account-actions{display:flex;gap:6px;flex:none;}
.hg-fav-list{display:flex;flex-direction:column;gap:2px;margin-top:8px;max-height:300px;overflow:auto;}
.hg-fav-row{display:flex;align-items:center;gap:8px;padding:4px;border-radius:8px;}
.hg-fav-row:hover{background:var(--dsw-alias-bg-layer-2);}
.hg-fav-cover{width:32px;height:44px;border-radius:5px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);flex:none;position:relative;}
.hg-fav-cover img{width:100%;height:100%;object-fit:cover;display:block;}
.hg-fav-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;appearance:none;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;padding:0;}
.hg-fav-title{font-size:12px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.hg-fav-sub{font-size:11px;color:var(--dsw-alias-label-secondary);}
.hg-icon-btn.on{color:var(--dsw-alias-brand-primary);}
.hg-icon-btn.fav{color:var(--dsw-alias-brand-primary);}
.hg-toast{position:sticky;top:0;z-index:2;margin:0 0 8px;padding:7px 10px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);font-size:11px;color:var(--dsw-alias-label-primary);}
/* ---- bullet comments ---- */
@font-face{font-family:"HG Danmaku Sans";src:url("/api/hongguo/vendor/SourceHanSansSC-Regular.otf") format("opentype");font-weight:400;font-display:swap;}
@font-face{font-family:"HG Danmaku Serif";src:url("/api/hongguo/vendor/SourceHanSerifSC-Regular.otf") format("opentype");font-weight:400;font-display:swap;}
@font-face{font-family:"HG Danmaku Kai";src:url("/api/hongguo/vendor/LXGWWenKai-Regular.ttf") format("truetype");font-weight:400;font-display:swap;}
@font-face{font-family:"HG Danmaku Harmony";src:url("/api/hongguo/vendor/HarmonyOS_Sans_SC_Regular.ttf") format("truetype");font-weight:400;font-display:swap;}
.hg-dm-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;}
/* Fullscreen is owned by the stage, so the picture and the comments share one
   layer; the native control bar's own fullscreen button is disabled. */
.hg-stage video::-webkit-media-controls-fullscreen-button{display:none;}
.hg-fs{position:absolute;bottom:48px;right:10px;z-index:2;appearance:none;border:0;width:30px;height:30px;border-radius:7px;background:rgba(0,0,0,.32);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:.72;filter:drop-shadow(0 1px 2px rgba(0,0,0,.55));transition:opacity .15s,background .15s;}
.hg-fs:hover,.hg-fs:focus-visible{opacity:1;background:rgba(0,0,0,.62);outline:none;}
.hg-stage:fullscreen .hg-fs{bottom:64px;right:14px;opacity:.55;}
.hg-stage:fullscreen .hg-fs:hover{opacity:1;}
.hg-stage.chrome-idle .hg-fs{opacity:0;pointer-events:none;}
.hg-dm-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.hg-dm-toggle{appearance:none;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);border-radius:999px;padding:5px 10px;font:inherit;font-size:11px;line-height:1;cursor:pointer;}
.hg-dm-toggle.on{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-brand-primary);}
.hg-dm-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-secondary);opacity:.5;}
.hg-dm-toggle.on .hg-dm-dot{background:var(--dsw-alias-brand-primary);opacity:1;box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 25%,transparent);}
.hg-dm-more{appearance:none;border:0;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;padding:5px 4px;border-radius:6px;cursor:pointer;}
.hg-dm-more:hover,.hg-dm-more.active{color:var(--dsw-alias-label-primary);}
.hg-dm-panel{flex-basis:100%;display:flex;flex-direction:column;gap:6px;padding:9px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);}
.hg-dm-row{display:flex;align-items:center;gap:8px;min-width:0;}
.hg-dm-row-label{flex:none;width:52px;font-size:11px;color:var(--dsw-alias-label-secondary);}
.hg-dm-chips{display:flex;gap:4px;flex-wrap:wrap;min-width:0;}
.hg-dm-chip{appearance:none;border:1px solid transparent;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);border-radius:6px;padding:3px 7px;font:inherit;font-size:11px;line-height:1.3;cursor:pointer;white-space:nowrap;}
.hg-dm-chip:hover{color:var(--dsw-alias-label-primary);}
.hg-dm-chip.active{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-base);}
`

    /** Decorative mark shared by the tab, the button and the guide. */
    /** Small line icons for the player chrome. */
    function Icon({ name, size = 16 }) {
      const paths = {
        play: 'M8 5.5v13l11-6.5z',
        pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z',
        next: 'M6 5.5v13l9-6.5zM16 5h2.5v14H16z',
        back: 'M15 5l-7 7 7 7',
        volume: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 010 6M17.8 6.5a7.5 7.5 0 010 11',
        muted: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5',
        fullscreen: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
        history: 'M4 12a8 8 0 102.3-5.6M4 4v4h4M12 8v4.5l3 2',
        // Two frames: the one inside is the floating picture.
        pip: 'M3 5h18v14H3zM12 11h6v5h-6z',
        external: 'M14 4h6v6M20 4l-8 8M18 14v5H5V6h5',
        user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20a7.5 7.5 0 0115 0',
        heart: 'M12 20s-7-4.35-7-9.5A4.5 4.5 0 0112 7a4.5 4.5 0 017 3.5C19 15.65 12 20 12 20z',
        heartFilled: 'M12 20s-7-4.35-7-9.5A4.5 4.5 0 0112 7a4.5 4.5 0 017 3.5C19 15.65 12 20 12 20z',
      }
      const filled = name === 'play' || name === 'pause' || name === 'next' || name === 'heartFilled'
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, fill: filled ? 'currentColor' : 'none', stroke: filled ? 'none' : 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', style: { flex: 'none' } },
        h('path', { d: paths[name] ?? '' }),
      )
    }

    function Mark({ size = 16, tone = 'red' }) {
      const yellow = tone === 'yellow'
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 64 64', 'aria-hidden': true, style: { flex: 'none', display: 'block' } },
        h('rect', { x: 4, y: 6, width: 36, height: 52, rx: 10, fill: yellow ? '#f0b90b' : '#e0323f' }),
        h('circle', { cx: 44, cy: 42, r: 16, fill: '#fff' }),
        h('path', { d: 'M40 34.5v15a1.6 1.6 0 0 0 2.45 1.36l11.6-7.5a1.6 1.6 0 0 0 0-2.72l-11.6-7.5A1.6 1.6 0 0 0 40 34.5Z', fill: yellow ? '#d99a06' : '#c61d4b' }),
        h('path', { d: 'M12 33h12', stroke: '#fff', strokeOpacity: 0.5, strokeWidth: 3, strokeLinecap: 'round' }),
      )
    }

    /**
     * Load one vendored player library. HLS is MPEG-TS demuxed in JavaScript
     * and fed to a MediaSource (the WebCodecs path survives HEVC); DASH uses
     * dash.js, which is a module bundle. The `<script>` form has no MIME-type
     * gate, so the DSH shell's CSP does not need a blob: source.
     */
    const vendorLoads = new Map()
    function loadVendor(file, globalName = 'mpegts') {
      if (vendorLoads.has(file)) return vendorLoads.get(file)
      const loading = new Promise((resolve, reject) => {
        if (file.endsWith('.mjs')) {
          const url = new URL(`${API}/vendor/${file}`, document.baseURI ?? window.location.href).href
          import(/* @vite-ignore */ url).then((module) => resolve(module.modern ?? module), reject)
          return
        }
        const script = document.createElement('script')
        script.src = `${API}/vendor/${file}`
        // UMD bundles register with an AMD loader instead of a global when the
        // page has one; hide it for this script so the global is always set.
        const amd = typeof window.define === 'function' && window.define.amd ? window.define : undefined
        if (amd) window.define = undefined
        const restore = () => {
          if (amd) window.define = amd
        }
        // Classic scripts are executed whatever MIME type the shell serves.
        script.onload = () => {
          restore()
          const value = window[globalName]
          if (value) resolve(value)
          else reject(new Error(`${file} did not define ${globalName}`))
        }
        script.onerror = () => {
          restore()
          vendorLoads.delete(file)
          reject(new Error(`failed to load ${file}`))
        }
        document.head.append(script)
      })
      vendorLoads.set(file, loading)
      return loading
    }

    /** Decode one JSON route response, turning a Host failure into an Error. */
    async function callApi(path, init) {
      const response = await fetch(`${API}${path}`, { ...init, headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) } })
      let body
      try {
        body = await response.json()
      } catch {
        throw new Error(`HTTP ${response.status}`)
      }
      if (!response.ok || body?.ok === false) {
        const error = new Error(body?.error?.message ?? `HTTP ${response.status}`)
        error.code = body?.error?.code
        throw error
      }
      return body
    }

    /**
     * 片源：hongguo = 主用（openhongguo SDK），hghub = 备用（HGhub 信封接口）。
     * 选择记在 localStorage，刷新后保持；两个片源的列表和观看历史互不影响。
     */
    let preferredSource = 'hongguo'
    try {
      if (localStorage.getItem('hg.source') === 'hghub') preferredSource = 'hghub'
    } catch {
      // 隐私模式下读不到 localStorage，用默认片源即可。
    }
    function setPreferredSource(source) {
      preferredSource = source === 'hghub' ? 'hghub' : 'hongguo'
      try {
        localStorage.setItem('hg.source', preferredSource)
      } catch {
        // 存不下来只影响下次启动的默认值。
      }
    }
    function sourceQuery(source = preferredSource) {
      return `source=${encodeURIComponent(source)}`
    }

    /** Last drama list, so the door prompt can name one without a round trip. */
    let feedCache = { at: 0, items: [], source: '' }

    /** The Host's drama list, cached for a minute per source. */
    async function fetchFeed(force, more) {
      const source = preferredSource
      if (!force && feedCache.items.length > 0 && feedCache.source === source && Date.now() - feedCache.at < 60_000) return feedCache.items
      const body = await callApi(`/feed?${sourceQuery(source)}${more ? '&more=1' : ''}`)
      feedCache = { at: Date.now(), items: body.items ?? [], source }
      return feedCache.items
    }

    /** Episode list for one drama; failures on a rotated device are retried once. */
    async function fetchSeries(seriesId, source = preferredSource) {
      const query = `/series?${sourceQuery(source)}&id=${encodeURIComponent(seriesId)}`
      try {
        const body = await callApi(query)
        return (body.episodes ?? []).filter((episode) => episode.playable !== false)
      } catch (error) {
        if (error.code !== 'ANONYMOUS_LIMITED') throw error
        const body = await callApi(query)
        return (body.episodes ?? []).filter((episode) => episode.playable !== false)
      }
    }

    /** A play model; a limited anonymous device is rotated by the Host and retried here. */
    async function fetchPlayback(episodeId, seriesId, source = preferredSource) {
      // Pass the pinned rendition as well: the Host picks it first (and starts
      // decrypting it) instead of pre-decrypting the highest one.
      const wanted = shared.state.quality
      const choice = wanted ? `&quality=${encodeURIComponent(wanted)}&q=${encodeURIComponent(wanted)}` : ''
      const query = `/play?${sourceQuery(source)}&episode=${encodeURIComponent(episodeId)}${seriesId ? '&series=' + encodeURIComponent(seriesId) : ''}${choice}`
      try {
        return await callApi(query)
      } catch (error) {
        if (error.code !== 'ANONYMOUS_LIMITED') throw error
        return await callApi(query)
      }
    }

    function formatTime(seconds) {
      if (!Number.isFinite(seconds) || seconds < 0) return '00:00'
      const total = Math.floor(seconds)
      const mm = String(Math.floor(total / 60)).padStart(2, '0')
      const ss = String(total % 60).padStart(2, '0')
      return `${mm}:${ss}`
    }

    // ---- playback history -------------------------------------------------
    // Two records live in this browser's localStorage: one "continue watching"
    // slot, and a short list of recently watched dramas. They are the only
    // persisted player state; everything else is derived from the Host.
    const HISTORY_KEY = 'dsh-hongguo.watch-history.v1'
    /** 每个片源一份历史：两个片源的“看到第几集”完全隔离。 */
    function historyKey(source = preferredSource) {
      return `${HISTORY_KEY}.${source === 'hghub' ? 'hghub' : 'hongguo'}`
    }
    // 老版本只有一把不带片源后缀的 key；第一次运行时搬到默认片源名下。
    try {
      const legacy = localStorage.getItem(HISTORY_KEY)
      if (legacy && !localStorage.getItem(historyKey('hongguo'))) localStorage.setItem(historyKey('hongguo'), legacy)
    } catch {
      // 读不到存储就不迁移。
    }
    /** A finished episode restarts from zero instead of resuming near its end. */
    const END_MARGIN = 5

    function readJson(key, fallback) {
      try {
        const raw = localStorage.getItem(key)
        return raw ? JSON.parse(raw) : fallback
      } catch {
        return fallback
      }
    }

    function writeJson(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value))
      } catch (e2) {
        // A full or disabled storage loses only history.
      }
    }

    /** Read one session's progress for one drama, or undefined. */
    function progressOf(seriesId, episodeId, source = preferredSource) {
      const history = readJson(historyKey(source), { series: {} })
      const record = history.series?.[seriesId]
      if (!record || record.episodeId !== episodeId) return undefined
      return record.position
    }

    /**
     * Persist the position in one episode and move the drama to the top. A
     * drama just opened may have no episode yet; it still belongs in the list,
     * with no episode so the player starts it from the first one.
     */
    function saveProgress(series, episode, position, source = preferredSource) {
      if (!series?.id) return
      const at = Number.isFinite(position) && position > 0 ? position : 0
      if (at > 0 && !episode?.id) return
      const history = readJson(historyKey(source), { series: {} })
      const records = history.series ?? {}
      records[series.id] = { seriesId: series.id, title: series.title, episodeId: episode?.id, number: episode?.number, position: at, at: Date.now() }
      // Keep the list short: the most recent twelve dramas.
      const trimmed = Object.fromEntries(
        Object.values(records)
          .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
          .slice(0, 12)
          .map((record) => [record.seriesId, record]),
      )
      writeJson(historyKey(source), { series: trimmed })
    }

    /** Recently watched dramas, newest first, straight from storage. */
    function listHistory(source = preferredSource) {
      const stored = readJson(historyKey(source), { series: {} })
      return Object.values(stored.series ?? {}).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
    }

    // ---- player settings ---------------------------------------------------
    // Volume is the one setting worth carrying between pages, and the standalone
    // window writes the same key, so both halves agree on how loud it is.
    const VOLUME_KEY = `${HISTORY_KEY}.volume`

    function readVolume() {
      try {
        const stored = Number(localStorage.getItem(VOLUME_KEY))
        return Number.isFinite(stored) && stored >= 0 && stored <= 1 ? stored : 1
      } catch {
        return 1
      }
    }

    function writeVolume(value) {
      try {
        localStorage.setItem(VOLUME_KEY, String(Math.round(value * 100) / 100))
      } catch {
        // A disabled storage loses only the setting.
      }
    }

    // Muting is remembered too: the native control bar is the only mute
    // button, and without a stored value the next episode would fall back to
    // the default (muted, which autoplay likes and people do not).
    const MUTED_KEY = `${HISTORY_KEY}.muted`

    function readMuted() {
      try {
        const stored = localStorage.getItem(MUTED_KEY)
        return stored === null ? true : stored === '1'
      } catch {
        return true
      }
    }

    function writeMuted(value) {
      try {
        localStorage.setItem(MUTED_KEY, value ? '1' : '0')
      } catch {
        // A disabled storage loses only the setting.
      }
    }

    // The rendition the viewer picked. Kept across episodes and restarts so a
    // deliberate 720p does not snap back to the highest rendition every time.
    const QUALITY_KEY = `${HISTORY_KEY}.quality`

    function readQuality() {
      try {
        const stored = localStorage.getItem(QUALITY_KEY)
        return stored && /^[0-9A-Za-z_-]{1,32}$/.test(stored) ? stored : undefined
      } catch {
        return undefined
      }
    }

    function writeQuality(value) {
      try {
        if (value) localStorage.setItem(QUALITY_KEY, value)
        else localStorage.removeItem(QUALITY_KEY)
      } catch {
        // A disabled storage loses only the setting.
      }
    }

    // ---- one player for every session -------------------------------------
    // The right Sidebar keeps a separate tab per session, so a player owned by
    // the tab would stop on every session switch. The playback state, the
    // <video> element and its HLS/DASH engine live here instead; each tab draws
    // the shared state and lends the element a place on screen.
    const shared = {
      state: {
        source: preferredSource,
        feed: { status: 'loading', items: [], error: undefined },
        series: undefined,
        seriesInfo: { status: 'idle', episodes: [], error: undefined },
        current: undefined,
        playback: { status: 'idle', data: undefined, error: undefined },
        quality: readQuality(),
        muted: readMuted(),
        volume: readVolume(),
        progress: { time: 0, duration: 0 },
        playing: false,
        rate: 1,
        chunk: 0,
        aspect: 9 / 16,
        retryKey: 0,
        pausedByFinish: false,
        watched: listHistory(preferredSource),
        resumeNotice: undefined,
      },
      listeners: new Set(),
    }
    function setShared(key, value) {
      const previous = shared.state[key]
      const next = typeof value === 'function' ? value(previous) : value
      if (Object.is(next, previous)) return
      shared.state = { ...shared.state, [key]: next }
      for (const listener of [...shared.listeners]) listener()
    }
    function subscribeShared(listener) {
      shared.listeners.add(listener)
      return () => shared.listeners.delete(listener)
    }
    const sharedSetters = {}
    /** `useState` over one shared field: every mounted tab sees the same value. */
    function useShared(key) {
      let value
      if (typeof React.useSyncExternalStore === 'function') {
        value = React.useSyncExternalStore(subscribeShared, () => shared.state[key])
      } else {
        const [, bump] = React.useState(0)
        React.useEffect(() => subscribeShared(() => bump((n) => n + 1)), [])
        value = shared.state[key]
      }
      sharedSetters[key] ??= (next) => setShared(key, next)
      return [value, sharedSetters[key]]
    }

    const videoRef = { current: undefined }
    /** The last navigation request applied, so a remounted tab does not replay it. */
    const handledRequest = { id: undefined }
    const rateRef = { current: 1 }
    const volumeRef = { current: shared.state.volume }
    // The position the next episode starts from, and whether it continues an
    // earlier viewing (shown as a notice once the seek settles).
    const resumeRef = { current: { position: 0, resumed: false } }
    const lastSavedRef = { current: 0 }

    /** Off-screen home for the element while no tab shows it; it stays in the document so it keeps playing. */
    let parking
    function parkingLot() {
      if (!parking || !parking.isConnected) {
        parking = document.createElement('div')
        parking.className = 'hg-parking'
        parking.setAttribute('aria-hidden', 'true')
        document.body.append(parking)
      }
      return parking
    }

    function sharedActiveSource() {
      const { playback, quality } = shared.state
      if (!playback.data?.sources?.length) return undefined
      return playback.data.sources.find((source) => source.definition === quality) ?? playback.data.sources[0]
    }

    function sharedNextEpisode() {
      const { current, seriesInfo } = shared.state
      const at = current ? seriesInfo.episodes.findIndex((episode) => episode.id === current.id) : -1
      return at >= 0 ? seriesInfo.episodes[at + 1] : undefined
    }

    /** Media failures are reported by whichever engine is attached. */
    function failOnMedia() {
      setShared('playback', (previous) =>
        previous.status === 'ready' ? { status: 'error', data: previous.data, error: { message: '播放失败' } } : previous,
      )
    }

    /**
     * Load one episode's play model and start it, optionally at a position
     * remembered from an earlier viewing.
     */
    // ---- next-episode prefetch -------------------------------------------
    // Asking the Host for an episode's play model is what starts its download
    // (and, for the main source, its decryption), so requesting the next one
    // while this one plays makes "next" start almost at once.
    const prefetched = new Map()
    const prefetchKey = (source, episodeId) => `${source}:${episodeId}`
    /** A play model fetched ahead of time, while it is still good to use. */
    function takePrefetched(source, episodeId) {
      const key = prefetchKey(source, episodeId)
      const entry = prefetched.get(key)
      if (!entry) return undefined
      prefetched.delete(key)
      const expires = Number(entry.data?.expiresAt) * 1000
      const fresh = Number.isFinite(expires) && expires > 0 ? expires - Date.now() > 60_000 : Date.now() - entry.at < 5 * 60_000
      return fresh ? entry.data : undefined
    }
    function maybePrefetchNext() {
      const { playback, playing, series, source, current } = shared.state
      if (playback.status !== 'ready' || !playing || !current) return
      // Right after a switch the old episode's state and its last time update
      // linger for a moment; only the element already on this episode counts.
      if (playback.data?.episodeId && playback.data.episodeId !== current.id) return
      const active = sharedActiveSource()
      const video = videoRef.current
      const attached = `${active?.url}:${shared.state.retryKey}`
      if (!active || !video || engine.key !== attached || engine.loadedKey !== attached) return
      // Not on the first seconds: a user skimming episodes should not fan out.
      if (!(video.currentTime >= Math.min(10, (video.duration || 0) * 0.3))) return
      const next = sharedNextEpisode()
      if (!next) return
      const key = prefetchKey(source, next.id)
      if (prefetched.has(key) || prefetching.has(key)) return
      prefetching.add(key)
      fetchPlayback(next.id, series?.id, source)
        .then((data) => {
          prefetched.set(key, { data, at: Date.now() })
          // Only the episode after the current one is worth keeping.
          while (prefetched.size > 2) prefetched.delete(prefetched.keys().next().value)
        })
        .catch(() => {})
        .finally(() => prefetching.delete(key))
    }
    const prefetching = new Set()

    function playEpisodeShared(episode, resumeAt = 0) {
      const { series, source } = shared.state
      const record = listHistory(source).find((row) => row.seriesId === series?.id)
      const position = episode.id === record?.episodeId ? Math.max(resumeAt, Number(record.position) || 0) : resumeAt
      resumeRef.current = { position: Math.max(0, Number(position) || 0), resumed: position > 0 }
      lastSavedRef.current = 0
      setShared('current', { id: episode.id, number: episode.number })
      setShared('playback', { status: 'loading', data: undefined, error: undefined })
      setShared('progress', { time: 0, duration: 0 })
      const ready = takePrefetched(source, episode.id)
      ;(ready ? Promise.resolve(ready) : fetchPlayback(episode.id, series?.id, source))
        .then((data) => {
          // A later pick has already replaced this one.
          if (shared.state.current?.id !== episode.id) return
          setShared('playback', { status: 'ready', data, error: undefined })
          // The viewer's rendition choice survives episode changes; it lands on
          // sources[0] automatically when this episode does not offer it.
        })
        .catch((error) => {
          if (shared.state.current?.id === episode.id) setShared('playback', { status: 'error', data: undefined, error })
        })
    }

    function togglePlayShared() {
      const video = videoRef.current
      if (!video) return
      if (video.paused) {
        setShared('pausedByFinish', false)
        video.play().catch(() => {})
      } else video.pause()
    }

    function ensureVideo() {
      if (videoRef.current) return videoRef.current
      const video = document.createElement('video')
      video.playsInline = true
      video.preload = 'metadata'
      video.controls = true
      // The built-in fullscreen button would make the <video> itself the
      // fullscreen element, leaving the comment canvas (and our own controls)
      // behind. Fullscreen is owned by the stage: see `goFullscreen` and the
      // button drawn over the picture.
      video.setAttribute('controlslist', 'nofullscreen')
      video.tabIndex = 0
      video.addEventListener('play', () => setShared('playing', true))
      video.addEventListener('pause', () => setShared('playing', false))
      video.addEventListener('timeupdate', () => {
        const { series, current, source } = shared.state
        // Never publish a NaN duration: it reaches the range input's `max`,
        // and a range input clamps every value against it, so the thumb (and
        // the seek it reports) collapses to 0.
        const live = Number.isFinite(video.duration) && video.duration > 0
          ? video.duration
          : (Number.isFinite(shared.state.progress?.duration) && shared.state.progress.duration > 0
            ? shared.state.progress.duration
            : 0)
        setShared('progress', { time: Number.isFinite(video.currentTime) ? video.currentTime : 0, duration: live })
        // Persist about once per second, not on every tick.
        if (current && Math.abs(video.currentTime - lastSavedRef.current) >= 1) {
          lastSavedRef.current = video.currentTime
          saveProgress(series, current, video.currentTime, source)
        }
      })
      video.addEventListener('loadedmetadata', () => {
        // From here on, currentTime belongs to the attached source.
        engine.loadedKey = engine.key
        video.playbackRate = rateRef.current
        if (video.videoWidth && video.videoHeight) setShared('aspect', video.videoWidth / video.videoHeight)
        // A Blob-backed source is wholly buffered: the element knows its full
        // seekable range right away. Only trust the resume position once the
        // metadata (and thus duration) is real; never against a NaN duration.
        const live = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0
        setShared('progress', { time: 0, duration: live })
        const { position } = resumeRef.current
        // Resume only within the episode; near the end, start over.
        if (live > 0 && position > 0 && position < live - END_MARGIN) {
          try {
            video.currentTime = position
            setShared('progress', { time: position, duration: live })
          } catch {
            // Not seekable yet; the element starts from the beginning.
          }
        }
        resumeRef.current = { position: 0, resumed: false }
      })
      video.addEventListener('ended', () => {
        // Only a real end of playback advances.
        if (video.duration && video.currentTime < video.duration - 1) return
        const { series, current, source } = shared.state
        if (current) saveProgress(series, current, video.duration ?? 0, source)
        const next = sharedNextEpisode()
        if (next) playEpisodeShared(next)
      })
      video.addEventListener('error', () => {
        if (engine.key) failOnMedia()
      })
      // The native control bar is the only mute/volume UI. Mirror its changes
      // into the shared state: otherwise the element is unmuted for this
      // episode only, and the next source re-applies the default `muted`.
      video.addEventListener('volumechange', () => {
        const nowMuted = video.muted === true
        if (nowMuted !== shared.state.muted) {
          setShared('muted', nowMuted)
          writeMuted(nowMuted)
        }
        const volume = Number.isFinite(video.volume) ? Math.min(1, Math.max(0, video.volume)) : 0
        if (Math.abs(volume - shared.state.volume) > 0.0005) {
          setShared('volume', volume)
          volumeRef.current = volume
          writeVolume(volume)
        }
      })
      videoRef.current = video
      parkingLot().append(video)
      return video
    }

    /** The source currently attached to the element, and its MSE engine. */
    const engine = { key: undefined, kind: undefined, player: undefined }
    function stopEngine() {
      engine.transfer?.abort()
      engine.transfer = undefined
      if (engine.objectURL) URL.revokeObjectURL(engine.objectURL)
      engine.objectURL = undefined
      const { player, kind } = engine
      engine.key = undefined
      engine.loadedKey = undefined
      engine.kind = undefined
      engine.episodeId = undefined
      engine.player = undefined
      try {
        if (kind === 'hls' || kind === 'hlsjs') player?.destroy()
        else player?.reset?.()
      } catch {
        // A half-built player has nothing to release.
      }
    }

    /**
     * Point the element at the state's active source. Runs on every shared
     * change and does nothing unless the source (or a retry) actually moved, so
     * a tab mounting or unmounting never touches playback.
     */
    function syncEngine() {
      const source = sharedActiveSource()
      const key = source ? `${source.url}:${shared.state.retryKey}` : undefined
      if (key === engine.key) return
      // Resolving a play model momentarily clears `playback.data` (`status:
      // 'loading'`), which makes `sharedActiveSource()` undefined. Tearing the
      // element down for that would throw away the position the user is at and
      // reload from byte 0 when the answer arrives. Hold the current media
      // while the next one is being resolved; only a genuinely idle player
      // ($status idle) releases it.
      const busy = shared.state.playback?.status === 'loading'
      if (!source && busy && engine.key) return
      // A rendition switch is the same episode behind another URL. The element
      // has to be re-pointed, but the second the viewer is at carries over
      // instead of restarting at zero.
      const episodeId = shared.state.playback?.data?.episodeId
      const before = videoRef.current
      if (source && engine.episodeId && engine.episodeId === episodeId
        && before && Number.isFinite(before.currentTime) && before.currentTime > 1) {
        resumeRef.current = { position: before.currentTime, resumed: false }
      }
      stopEngine()
      const video = ensureVideo()
      if (!source) {
        try {
          video.pause()
          video.removeAttribute('src')
          video.load()
        } catch {
          // An element without a source has nothing to stop.
        }
        return
      }
      engine.key = key
      engine.kind = source.kind
      engine.episodeId = episodeId
      video.muted = shared.state.muted
      video.volume = shared.state.volume
      video.playbackRate = rateRef.current
      if (source.kind === 'file') {
        // File episodes are finite. Give Chromium a local seekable resource rather
        // than depending on byte-range forwarding by the Desktop app scheme.
        const transfer = new AbortController()
        engine.transfer = transfer
        video.pause()
        video.removeAttribute('src')
        video.load()
        fetch(source.url, { signal: transfer.signal }).then(async response => {
          if (!response.ok) throw new Error(`Media HTTP ${response.status}`)
          const blob = await response.blob()
          if (transfer.signal.aborted || engine.key !== key) return
          if (!blob.size) throw new Error('Empty episode')
          engine.objectURL = URL.createObjectURL(blob)
          video.src = engine.objectURL
          video.play().catch(() => {})
        }).catch(() => { if (!transfer.signal.aborted && engine.key === key) failOnMedia() })
        return
      } else {
        video.removeAttribute('src')
        video.load()
        const owns = () => engine.key === key
        const attach = source.kind === 'hlsjs'
          ? loadVendor('hls.light.min.js', 'Hls').then((hlsModule) => {
              if (!owns()) return
              const Hls = hlsModule?.default ?? hlsModule
              if (!Hls?.isSupported?.()) throw new Error(translate('player.noMse'))
              const player = new Hls({ enableWorker: false, lowLatencyMode: false })
              engine.player = player
              player.on(Hls.Events?.ERROR ?? 'hlsError', (event, data) => {
                if (data?.fatal && owns()) failOnMedia()
              })
              player.loadSource(source.url)
              player.attachMedia(video)
            })
          : source.kind === 'hls'
            ? loadVendor('mpegts.js').then((mpegts) => {
                if (!owns()) return
                const mse = mpegts.default ?? mpegts
                if (!mse?.isSupported?.()) throw new Error(translate('player.noMse'))
                const player = mse.createPlayer({ type: 'mse', isLive: false, url: source.url, hasAudioTrack: true }, { autoCleanupSourceBuffer: true, lazyLoad: true })
                engine.player = player
                player.attachMediaElement(video)
                player.on(mse.Events?.ERROR ?? 'error', () => owns() && failOnMedia())
                player.load()
              })
            : loadVendor('dash.all.min.mjs').then((dash) => {
                if (!owns()) return
                const MediaPlayer = dash.MediaPlayer ?? dash.default
                if (!MediaPlayer?.isSupported?.()) throw new Error(translate('player.noMse'))
                const player = MediaPlayer().create()
                engine.player = player
                player.initialize(video, source.url, false)
                player.on(player.constructor.events?.ERROR ?? 'error', () => owns() && failOnMedia())
              })
        attach.catch((error) => {
          if (!owns()) return
          console.error('[hongguo] player failed', error)
          failOnMedia()
        })
      }
      setShared('resumeNotice', undefined)
      video.play().catch(() => {})
    }

    // ---- the element follows the visible tab ------------------------------
    /** Mounted stage slots, most recent last; the element sits in the last one. */
    const slotStack = []
    function visibleSlot() {
      return slotStack.some((host) => host.isConnected && host.getClientRects().length > 0)
    }
    /** The session in the foreground, as the shell records it. */
    function foregroundSession() {
      try {
        return JSON.parse(localStorage.getItem('dsh.sessions.current') ?? 'null')?.sessionId
      } catch {
        return undefined
      }
    }
    let lostTimer
    /**
     * The last tab showing the element went away. A session switch is handled
     * by the follower below; anything else (the tab closed, the column
     * collapsed) means the user put the drama away, so it stops talking.
     */
    function noteSlotLost(session) {
      // Judged against the session that showed the slot: if the shell has
      // already moved on, this unmount is a session switch, not a close.
      clearTimeout(lostTimer)
      lostTimer = setTimeout(() => {
        if (slotStack.length > 0 || foregroundSession() !== session) return
        const video = videoRef.current
        if (video && !video.paused) video.pause()
      }, 800)
    }

    /** Lends the shared element a place inside one tab's stage. */
    function VideoSlot() {
      const ref = React.useRef(null)
      React.useLayoutEffect(() => {
        const host = ref.current
        const video = ensureVideo()
        const session = foregroundSession()
        slotStack.push(host)
        clearTimeout(lostTimer)
        host.append(video)
        return () => {
          const at = slotStack.lastIndexOf(host)
          if (at >= 0) slotStack.splice(at, 1)
          if (video.parentNode !== host) return
          const next = slotStack[slotStack.length - 1]
          if (next && next.isConnected) next.append(video)
          else {
            parkingLot().append(video)
            noteSlotLost(session)
          }
        }
      }, [])
      return h('div', { ref, className: 'hg-video-slot' })
    }

    // ---- bullet comments --------------------------------------------------
    /**
     * The platform's own comments, pulled one playback-time window at a time
     * and drawn on a canvas over the shared <video>. Ported from the Android
     * player's DanmakuView: the playback position is the clock, so pausing,
     * seeking and rate changes need no special handling; a comment is seated on
     * the first track whose previous one has cleared, and dropped when every
     * track is busy.
     */
    const DM_WINDOW_MS = 64_000
    const DM_LEAD_MS = 90_000
    const DM_MAX_FAILURES = 10
    const DM_MAX_WINDOWS = 400
    const DM_PREFS_KEY = 'hg.danmaku.v1'
    const DM_COVERAGE = [0.133, 0.2, 0.25, 0.4, 1]
    const DM_FONT = [0.5, 0.72, 0.95, 1.22, 1.55]
    const DM_SPEED = [1.9, 1.45, 1, 0.62, 0.42]
    const DM_OPACITY = [25, 50, 75, 100]
    const DM_DENSITY_PITCH = [1.6, 1.12]
    const DM_DENSITY_GAP = [36, 24]
    const DM_EFFECT = ['plain', 'stroke', 'shadow']
    const DM_DEFAULTS = { on: true, coverage: 1, font: 2, typeface: 0, opacity: 75, speed: 2, effect: 1, density: 1 }
    /** 与安卓版相同的四档字体：思源黑体、思源宋体、霞鹜文楷、鸿蒙黑体。 */
    const DM_TYPEFACE = [
      '"HG Danmaku Sans","Microsoft YaHei","PingFang SC",system-ui,sans-serif',
      '"HG Danmaku Serif","SimSun","Source Han Serif SC",serif',
      '"HG Danmaku Kai","KaiTi","STKaiti",serif',
      '"HG Danmaku Harmony","Microsoft YaHei","PingFang SC",system-ui,sans-serif',
    ]
    /** Platform emoji codes; keys are lower-cased so lookups stay case-insensitive. */
    const DM_EMOJI = new Map(Object.entries({
      '大笑': '😄', '捂脸': '🤦', '爱慕': '😍', '赞': '👍', '笑哭': '😂',
      '狗头': '🐶', 'doge': '🐶', '666': '🙌', '灵光一闪': '💡', '滑稽': '🤪',
      '看': '👀', 'what': '😲', '星星眼': '🤩', '打脸': '🤚', '思考': '🤔',
      '疑问': '❓', '憨笑': '😁', '奸笑': '😏', '酷拽': '😎', '黑脸': '🌚',
      '呲牙': '😁', '偷笑': '🤭', '得意': '😌', '小鼓掌': '👏', '鼓掌': '👏',
      '比心': '🫰', '爱心': '❤️', '生气': '😠', '发怒': '😡', '咒骂': '🤬',
      '流泪': '😢', '泣不成声': '😭', '泪奔': '😭', '大哭': '😭', '晕': '😵',
      '困': '😪', '衰': '😩', '擦汗': '😓', '抠鼻': '😤', '抓狂': '😫',
      '震惊': '😱', '惊讶': '😮', 'ok': '👌', '耶': '✌️', '酷': '😎',
      '微笑': '🙂', '害羞': '😊', '抱抱': '🤗', '白眼': '🙄', '笑': '😄',
      '鲜花': '🌹', '玫瑰': '🌹', '加油': '💪', '胜利': '✌️', '厉害': '👍',
      '无语': '😑', '叹气': '😮‍💨', '吃瓜': '🍉', '柠檬': '🍋', '尴尬': '😅',
      '绝望': '😩', '暗中观察': '🕵️', '心碎': '💔', '礼物': '🎁', '可爱': '🥰',
      '拜托': '🙏', '厉害了我的哥': '😲',
      '哭': '😭', '爽': '😆', '怒': '😠', '送花': '🌹', '盯': '👀',
      '飞吻': '😘', '没看够': '🥺',
      '舔屏': '😋', '尬笑': '😅', '送心': '💕', '什么': '❓', '撇嘴': '😒',
      '你细品': '🧐', '快哭了': '🥲', '伤心': '😢', '探究': '🔍',
      '石化': '🗿', '恐惧': '😨',
      '做鬼脸': '😝', '懂了': '💡', '注意': '⚠️',
      '学会了': '🎓', '重拳出击': '👊', '饱了': '😋',
      '敬礼': '🫡', '求爆更': '🙏', '顶帖': '🔝', '惊呆': '😲', '悲伤': '😔',
      '心疼': '💔', '点赞': '👍', '心': '❤️', '泪': '😭',
      '泪目': '🥲', '暖心': '🥰', '奋斗': '💪', '跪了': '🧎', '惊喜': '🤩',
      '感动': '🥹', 'kiss': '😘',
      '再见': '👋', '拜拜': '👋', '握手': '🤝', '拥抱': '🤗', '亲亲': '😘',
      '色': '😍', '可怜': '🥺', '难过': '😞', '开心': '😄', '坏笑': '😏',
      '调皮': '😜', '吐舌': '😛', '皱眉': '😣', '翻白眼': '🙄', '鄙视': '😒',
      '机智': '🤓', '灵机一动': '💡', '捂嘴笑': '🤭', '汗': '😓', '睡': '😴',
      '花': '🌸', '强': '💪', '吐血': '🤮', '破涕为笑': '😂',
      '抱拳': '🙏', '膜拜': '🙇', '红包': '🧧', '蛋糕': '🎂', '啤酒': '🍺',
      '咖啡': '☕', '牛': '🐮', '猪': '🐷', '猫': '🐱', '摸鱼': '🐟',
      '干饭': '🍚', '委屈': '🥺', '裂开': '💔', '打call': '🙌',
    }))

    /** Expand "[code]" to its emoji and drop the platform's sticker placeholder. */
    function danmakuDisplay(text) {
      const hasCode = text.indexOf('[') >= 0
      const hasSticker = text.indexOf('\uFFFC') >= 0
      if (!hasCode && !hasSticker) return text
      const clean = hasSticker ? text.split('\uFFFC').join('') : text
      if (!hasCode) return clean
      let out = ''
      let from = 0
      while (from < clean.length) {
        const open = clean.indexOf('[', from)
        if (open < 0) { out += clean.slice(from); break }
        const close = clean.indexOf(']', open + 1)
        if (close < 0) { out += clean.slice(from); break }
        out += clean.slice(from, open)
        const code = clean.slice(open + 1, close).toLowerCase()
        out += DM_EMOJI.get(code) ?? clean.slice(open, close + 1)
        from = close + 1
      }
      return out
    }

    /** 20 起显示点赞数，分档压缩（27 → 20+、3485 → 3.5K）。 */
    function danmakuBadge(likes) {
      const count = Number(likes) || 0
      if (count < 20) return undefined
      if (count < 100) return `${Math.floor(count / 10) * 10}+`
      if (count < 1000) return `${Math.floor(count / 100) * 100}+`
      if (count < 10000) return `${(count / 1000).toFixed(1)}K`
      return `${(count / 10000).toFixed(1)}W`
    }

    function readDanmakuPrefs() {
      try {
        const raw = JSON.parse(localStorage.getItem(DM_PREFS_KEY) ?? 'null')
        if (!raw || typeof raw !== 'object') return { ...DM_DEFAULTS }
        const index = (value, max) => {
          const n = Math.round(Number(value))
          return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0
        }
        const target = Number.isFinite(Number(raw.opacity)) ? Number(raw.opacity) : DM_DEFAULTS.opacity
        const opacity = DM_OPACITY.reduce((best, value) =>
          Math.abs(value - target) < Math.abs(best - target) ? value : best, DM_OPACITY[0])
        return {
          on: raw.on !== false,
          coverage: index(raw.coverage, DM_COVERAGE.length - 1),
          font: index(raw.font, DM_FONT.length - 1),
          typeface: index(raw.typeface, DM_TYPEFACE.length - 1),
          opacity,
          speed: index(raw.speed, DM_SPEED.length - 1),
          effect: index(raw.effect, DM_EFFECT.length - 1),
          density: index(raw.density, 1),
        }
      } catch {
        return { ...DM_DEFAULTS }
      }
    }

    function writeDanmakuPrefs(prefs) {
      try {
        localStorage.setItem(DM_PREFS_KEY, JSON.stringify(prefs))
      } catch {
        // 隐私模式下存不下来，只影响下次启动。
      }
    }

    /**
     * Canvas engine. `start()` begins the frame loop, `bind()` points it at an
     * episode, `setPrefs()` re-applies the user's settings without clearing the
     * comments already on screen.
     */
    function createDanmakuEngine(canvas, prefs) {
      const ctx = canvas.getContext('2d')
      const state = {
        prefs: { ...prefs },
        seriesId: undefined,
        episodeId: undefined,
        generation: 0,
        items: [],
        seen: new Set(),
        frontier: 0,
        windows: 0,
        exhausted: false,
        fetching: 0,
        failures: 0,
        retryAt: 0,
        active: [],
        nextTrack: 0,
        lastEmit: -1,
        width: 0,
        height: 0,
        dpr: 1,
        fontPx: 16,
        lineHeight: 18,
        tracks: 1,
        pxPerMs: 0,
        gapPx: 12,
        bandHeight: 0,
        topInset: 0,
        raf: 0,
        destroyed: false,
        lastPumpAt: 0,
        lastMeasureAt: 0,
        lastDrawPosition: -1,
        dirty: true,
      }

      const positionMs = () => {
        const video = videoRef.current
        return video && Number.isFinite(video.currentTime) ? Math.max(0, video.currentTime * 1000) : 0
      }
      const durationMs = () => {
        const video = videoRef.current
        return video && Number.isFinite(video.duration) && video.duration > 0 ? video.duration * 1000 : 0
      }
      const fontString = () => `400 ${state.fontPx}px ${DM_TYPEFACE[state.prefs.typeface]}`
      const fontLoads = new Set()
      /**
       * Canvas measures with the fallback face until the bundled file arrives.
       * Load it once per face, then re-measure what is already flying so glyph
       * widths and track seating match the real font.
       */
      function ensureFont() {
        const family = DM_TYPEFACE[state.prefs.typeface].split(',')[0].trim()
        if (fontLoads.has(family) || typeof document.fonts?.load !== 'function') return
        fontLoads.add(family)
        document.fonts.load(`400 20px ${family}`).then(() => {
          if (state.destroyed) return
          if (DM_TYPEFACE[state.prefs.typeface].split(',')[0].trim() !== family) return
          state.dirty = true
          reseat(true)
        }).catch(() => {})
      }
      const xOf = (item, position) => state.width - (position - item.anchorMs) * state.pxPerMs

      function measure() {
        const rect = canvas.getBoundingClientRect()
        const width = Math.max(0, rect.width)
        const height = Math.max(0, rect.height)
        if (!width || !height) return false
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        state.width = width
        state.height = height
        state.dpr = dpr
        const pixelWidth = Math.round(width * dpr)
        const pixelHeight = Math.round(height * dpr)
        if (canvas.width !== pixelWidth) canvas.width = pixelWidth
        if (canvas.height !== pixelHeight) canvas.height = pixelHeight
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        // The Android player uses 18dp on a ~1080px-wide stage; the same share
        // of the stage keeps the density familiar on a 480px sidebar.
        state.fontPx = Math.max(12, Math.min(46, width * 0.042)) * DM_FONT[state.prefs.font]
        state.lineHeight = state.fontPx * DM_DENSITY_PITCH[state.prefs.density]
        state.gapPx = Math.max(10, state.fontPx * (DM_DENSITY_GAP[state.prefs.density] / 18))
        const band = state.prefs.coverage === DM_COVERAGE.length - 1 ? height : height * DM_COVERAGE[state.prefs.coverage]
        // Leave a little air above the first row: comments used to sit flush
        // against the picture's top edge. Full-height coverage gives that space
        // back by dropping a row when it no longer fits.
        state.topInset = Math.round(Math.max(10, Math.min(28, height * 0.045)))
        state.bandHeight = band
        const full = state.prefs.coverage === DM_COVERAGE.length - 1
        const usable = full ? Math.max(0, band - state.topInset) : band
        state.tracks = Math.max(1, Math.round(usable / state.lineHeight + 0.05))
        const crossMs = Math.max(1500, 9000 * DM_SPEED[state.prefs.speed])
        state.pxPerMs = width / crossMs
        ensureFont()
        return true
      }

      function textWidthOf(text) {
        ctx.font = fontString()
        return ctx.measureText(text).width
      }

      function badgeWidth(label) {
        if (!label) return 0
        const size = state.fontPx * 0.82
        ctx.font = `400 ${size}px ${DM_TYPEFACE[state.prefs.typeface]}`
        return 8 + size * 0.95 + 3 + ctx.measureText(label).width + 8 + state.fontPx * 0.3
      }

      function overlaps(first, second, position) {
        const firstLeft = xOf(first, position)
        const secondLeft = xOf(second, position)
        return firstLeft < secondLeft + second.width + state.gapPx && secondLeft < firstLeft + first.width + state.gapPx
      }

      /** Re-seat what is on screen after a resize or a font change. */
      function reseat(remeasure) {
        if (!state.active.length || !state.width || !state.pxPerMs) return
        const position = positionMs()
        const carried = state.active
        state.active = []
        const resumed = carried.map((item) => {
          const progress = (position - item.anchorMs) * state.pxPerMs / state.width
          if (!(progress >= 0 && progress < 1)) return undefined
          const textWidth = remeasure ? textWidthOf(item.text) : item.textWidth
          return {
            ...item,
            textWidth,
            width: textWidth + badgeWidth(item.badge),
            anchorMs: position - Math.round(progress * state.width / state.pxPerMs),
          }
        }).filter(Boolean).sort((a, b) => xOf(b, position) - xOf(a, position))
        for (const item of resumed) {
          for (let track = 0; track < state.tracks; track++) {
            if (!state.active.some((other) => other.track === track && overlaps(other, item, position))) {
              state.active.push({ ...item, track })
              break
            }
          }
        }
        state.lastEmit = position
        state.dirty = true
      }

      function emit(comment, position) {
        if (!state.pxPerMs) return
        const text = danmakuDisplay(comment.text)
        if (!text) return
        const textWidth = textWidthOf(text)
        const badge = danmakuBadge(comment.likes)
        const width = textWidth + badgeWidth(badge)
        // Round-robin so a sparse feed spreads over the whole band.
        for (let offset = 0; offset < state.tracks; offset++) {
          const track = (state.nextTrack + offset) % state.tracks
          let newest
          for (const item of state.active) {
            if (item.track === track && (!newest || xOf(item, position) > xOf(newest, position))) newest = item
          }
          if (!newest || xOf(newest, position) + newest.width < state.width - state.gapPx) {
            state.active.push({ id: comment.id, text, textWidth, width, badge, track, anchorMs: comment.offsetMs })
            state.nextTrack = (track + 1) % state.tracks
            state.dirty = true
            return
          }
        }
        // Every track is busy: drop it rather than overlap.
      }

      function merge(page) {
        let added = 0
        for (const item of page.items ?? []) {
          const key = item.id ? `id:${item.id}` : `anon:${item.offsetMs}:${item.text}`
          if (state.seen.has(key)) continue
          state.seen.add(key)
          state.items.push(item)
          added++
        }
        if (added) {
          state.items.sort((a, b) => a.offsetMs - b.offsetMs)
          state.dirty = true
        }
      }

      async function pump(position) {
        if (!state.episodeId || state.exhausted || state.fetching === state.generation) return
        if (Date.now() < state.retryAt) return
        const bucket = Math.floor(position / DM_WINDOW_MS) * DM_WINDOW_MS
        // A resume or a forward seek lands mid-episode: start at its window
        // instead of replaying every earlier one.
        if (state.frontier < bucket && !state.items.some((item) => item.offsetMs >= bucket)) state.frontier = bucket
        const generation = state.generation
        while (!state.destroyed && generation === state.generation && !state.exhausted
          && state.fetching !== generation && state.frontier <= position + DM_LEAD_MS) {
          const length = durationMs()
          if (length > 0 && state.frontier >= length + DM_WINDOW_MS) { state.exhausted = true; return }
          if (state.windows >= DM_MAX_WINDOWS) { state.exhausted = true; return }
          state.fetching = generation
          let page
          try {
            page = await callApi(`/danmaku?series=${encodeURIComponent(state.seriesId)}&episode=${encodeURIComponent(state.episodeId)}&start=${state.frontier}`)
          } catch (error) {
            if (state.fetching === generation) state.fetching = 0
            if (generation !== state.generation) return
            state.failures += 1
            state.retryAt = Date.now() + (state.failures <= 1 ? 1000 : state.failures === 2 ? 4000 : 15000)
            if (state.failures >= DM_MAX_FAILURES) state.exhausted = true
            return
          }
          if (state.fetching === generation) state.fetching = 0
          if (state.destroyed || generation !== state.generation) return
          state.failures = 0
          state.windows += 1
          merge(page)
          const end = Number(page.endMs) > state.frontier ? Number(page.endMs) : state.frontier + DM_WINDOW_MS
          state.frontier = end
          // An empty answer with no end is how the server says the episode is
          // over (it also does that for a position past the last window).
          if (!(page.items ?? []).length && !page.endMs && state.frontier > position + DM_LEAD_MS) state.exhausted = true
        }
      }

      function roundRect(x, y, width, height, radius) {
        ctx.beginPath()
        if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, width, height, radius)
        else {
          ctx.moveTo(x + radius, y)
          ctx.arcTo(x + width, y, x + width, y + height, radius)
          ctx.arcTo(x + width, y + height, x, y + height, radius)
          ctx.arcTo(x, y + height, x, y, radius)
          ctx.arcTo(x, y, x + width, y, radius)
          ctx.closePath()
        }
      }

      function drawBadge(item, x, y) {
        const size = state.fontPx * 0.82
        const height = state.fontPx * 0.9
        const label = item.badge
        ctx.font = `400 ${size}px ${DM_TYPEFACE[state.prefs.typeface]}`
        const labelWidth = ctx.measureText(label).width
        const iconWidth = size * 0.95
        const width = 8 + iconWidth + 3 + labelWidth + 8
        const top = y + (state.fontPx - height) / 2 + 1
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'
        ctx.lineWidth = 1
        roundRect(x, top, width, height, height / 2)
        ctx.stroke()
        ctx.fillStyle = '#fff'
        ctx.fillText('👍', x + 8, top + (height - size) / 2 - 1)
        ctx.fillText(label, x + 8 + iconWidth + 3, top + (height - size) / 2 - 1)
        ctx.font = fontString()
      }

      function draw() {
        if (!state.width || !state.height) return
        const position = positionMs()
        // A paused player draws the same picture every frame otherwise.
        if (!state.dirty && position === state.lastDrawPosition) return
        state.lastDrawPosition = position
        state.dirty = false
        ctx.clearRect(0, 0, state.width, state.height)
        if (!state.prefs.on || !state.active.length) return
        const alpha = state.prefs.opacity / 100
        const effect = DM_EFFECT[state.prefs.effect]
        const offsetY = (state.lineHeight - state.fontPx) / 2
        ctx.textBaseline = 'top'
        ctx.font = fontString()
        ctx.globalAlpha = alpha
        for (const item of state.active) {
          const x = xOf(item, position)
          if (x > state.width || x + item.width < 0) continue
          const y = state.topInset + item.track * state.lineHeight + offsetY
          if (effect === 'stroke') {
            ctx.lineWidth = Math.max(1, state.fontPx / 14)
            ctx.strokeStyle = '#000'
            ctx.lineJoin = 'round'
            ctx.strokeText(item.text, x, y)
          } else if (effect === 'shadow') {
            ctx.shadowColor = 'rgba(0,0,0,0.9)'
            ctx.shadowBlur = state.fontPx / 6
            ctx.shadowOffsetX = 0
            ctx.shadowOffsetY = 0
          }
          ctx.fillStyle = '#fff'
          ctx.fillText(item.text, x, y)
          if (effect === 'shadow') {
            ctx.shadowColor = 'transparent'
            ctx.shadowBlur = 0
          }
          if (item.badge) drawBadge(item, x + item.textWidth + state.fontPx * 0.3, y)
        }
        ctx.globalAlpha = 1
      }

      function step() {
        if (state.destroyed) return
        state.raf = requestAnimationFrame(step)
        if (!state.episodeId) return
        const now = Date.now()
        // Geometry only changes on resize/fullscreen, and the observer already
        // catches that; re-reading it every frame would thrash layout for
        // nothing. A slow poll covers observer-less environments.
        if (!state.width || now - state.lastMeasureAt > 1000) {
          state.lastMeasureAt = now
          if (!measure()) return
        }
        const position = positionMs()
        // A jump means the comments on screen belong to the old position.
        if (position < state.lastEmit - 250 || position - state.lastEmit > 1000) {
          state.active = []
          state.lastEmit = position
          state.dirty = true
          if (position < state.frontier - DM_WINDOW_MS) {
            // Seeking back may re-enter windows the client never fetched; the
            // Host answers repeats from its cache, so refilling is cheap.
            state.frontier = Math.floor(position / DM_WINDOW_MS) * DM_WINDOW_MS
            state.exhausted = false
            state.retryAt = 0
          }
        }
        if (position > state.lastEmit) {
          const from = state.lastEmit
          for (const item of state.items) {
            if (item.offsetMs >= from && item.offsetMs < position) emit(item, position)
          }
          state.lastEmit = position
          state.dirty = true
        }
        // Drop comments that have left the stage.
        if (state.active.some((item) => xOf(item, position) + item.width < 0)) {
          state.active = state.active.filter((item) => xOf(item, position) + item.width >= 0)
          state.dirty = true
        }
        if (position > 0 && now - state.lastPumpAt > 1000) {
          state.lastPumpAt = now
          pump(position)
        }
        draw()
      }

      function bind(seriesId, episodeId) {
        if (state.seriesId === seriesId && state.episodeId === episodeId) return
        state.generation += 1
        state.seriesId = seriesId
        state.episodeId = episodeId
        state.items = []
        state.seen = new Set()
        state.frontier = 0
        state.windows = 0
        state.exhausted = false
        state.fetching = 0
        state.failures = 0
        state.retryAt = 0
        state.active = []
        state.nextTrack = 0
        state.lastEmit = -1
        state.lastPumpAt = 0
        state.lastMeasureAt = 0
        state.dirty = true
        measure()
        pump(positionMs())
      }

      function setPrefs(next) {
        const previous = state.prefs
        state.prefs = { ...next }
        const relaid = previous.font !== next.font || previous.typeface !== next.typeface
          || previous.coverage !== next.coverage || previous.speed !== next.speed
          || previous.density !== next.density
        state.dirty = true
        if (measure() && relaid) reseat(true)
      }

      const observer = typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            state.dirty = true
            if (measure()) reseat(false)
          })
        : undefined
      observer?.observe(canvas)

      return {
        start() {
          state.raf = requestAnimationFrame(step)
        },
        bind,
        setPrefs,
        destroy() {
          state.destroyed = true
          state.generation += 1
          cancelAnimationFrame(state.raf)
          observer?.disconnect()
        },
      }
    }

    /** The overlay itself: one canvas, pointer-transparent so the native controls still work. */
    function DanmakuLayer({ seriesId, episodeId, prefs }) {
      const ref = React.useRef(null)
      const engineRef = React.useRef(undefined)
      React.useEffect(() => {
        const engine = createDanmakuEngine(ref.current, prefs)
        engineRef.current = engine
        engine.start()
        engine.bind(seriesId, episodeId)
        return () => {
          engine.destroy()
          engineRef.current = undefined
        }
      }, [])
      React.useEffect(() => {
        engineRef.current?.setPrefs(prefs)
      }, [prefs])
      React.useEffect(() => {
        engineRef.current?.bind(seriesId, episodeId)
      }, [seriesId, episodeId])
      return h('canvas', { ref, className: 'hg-dm-canvas', 'aria-hidden': 'true' })
    }

    /** Toggle plus a compact settings popover; the choice outlives the tab. */
    function DanmakuBar({ prefs, onChange }) {
      const t = useTranslate()
      const [open, setOpen] = React.useState(false)
      const set = (patch) => {
        const next = { ...prefs, ...patch }
        writeDanmakuPrefs(next)
        onChange(next)
      }
      const rows = [
        { key: 'coverage', label: t('danmaku.coverage'), values: ['1/6', '1/4', '1/3', '1/2', t('danmaku.full')] },
        { key: 'font', label: t('danmaku.font'), values: t('danmaku.fontSizes').split(',') },
        { key: 'typeface', label: t('danmaku.typeface'), values: t('danmaku.typefaces').split(',') },
        { key: 'opacity', label: t('danmaku.opacity'), values: DM_OPACITY.map((value) => `${value}%`) },
        { key: 'speed', label: t('danmaku.speed'), values: t('danmaku.speeds').split(',') },
        { key: 'effect', label: t('danmaku.effect'), values: t('danmaku.effects').split(',') },
      ]
      const valueOf = (key) => {
        if (key === 'opacity') return `${prefs.opacity}%`
        if (key === 'coverage') return prefs.coverage === DM_COVERAGE.length - 1 ? t('danmaku.full') : ['1/6', '1/4', '1/3', '1/2'][prefs.coverage]
        if (key === 'font') return t('danmaku.fontSizes').split(',')[prefs.font]
        if (key === 'typeface') return t('danmaku.typefaces').split(',')[prefs.typeface]
        if (key === 'speed') return t('danmaku.speeds').split(',')[prefs.speed]
        return t('danmaku.effects').split(',')[prefs.effect]
      }
      return h(
        'div',
        { className: 'hg-dm-bar' },
        h(
          'button',
          {
            type: 'button',
            className: 'hg-dm-toggle' + (prefs.on ? ' on' : ''),
            'aria-pressed': String(prefs.on),
            onClick: () => set({ on: !prefs.on }),
          },
          h('span', { className: 'hg-dm-dot' }),
          t('danmaku.label'),
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'hg-dm-more' + (open ? ' active' : ''),
            'aria-expanded': String(open),
            onClick: () => setOpen((value) => !value),
          },
          t('danmaku.settings'),
        ),
        open
          ? h(
              'div',
              { className: 'hg-dm-panel' },
              rows.map((row) =>
                h(
                  'div',
                  { key: row.key, className: 'hg-dm-row' },
                  h('span', { className: 'hg-dm-row-label' }, row.label),
                  h(
                    'span',
                    { className: 'hg-dm-chips' },
                    row.values.map((value, index) => {
                      const raw = row.key === 'opacity' ? DM_OPACITY[index] : index
                      return h(
                        'button',
                        {
                          key: value,
                          type: 'button',
                          className: 'hg-dm-chip' + (valueOf(row.key) === value ? ' active' : ''),
                          onClick: () => set({ [row.key]: raw }),
                        },
                        value,
                      )
                    }),
                  ),
                ),
              ),
              h(
                'div',
                { className: 'hg-dm-row' },
                h('span', { className: 'hg-dm-row-label' }, t('danmaku.density')),
                h(
                  'span',
                  { className: 'hg-dm-chips' },
                  t('danmaku.densities').split(',').map((value, index) =>
                    h(
                      'button',
                      {
                        key: value,
                        type: 'button',
                        className: 'hg-dm-chip' + (prefs.density === index ? ' active' : ''),
                        onClick: () => set({ density: index }),
                      },
                      value,
                    ),
                  ),
                ),
              ),
            )
          : null,
      )
    }

    // A drama that is playing follows the user into the next session: the
    // shell writes the foreground session on every switch, and the follower
    // opens the drama tab there when that session is not showing one.
    let followedSession = foregroundSession()
    function followTick() {
      const session = foregroundSession()
      if (!session || session === followedSession) return
      followedSession = session
      const video = videoRef.current
      if (!video || video.paused || !engine.key) return
      setTimeout(() => {
        if (foregroundSession() !== session || visibleSlot()) return
        openDrama(pluginCtx)
      }, 300)
    }

    /** Started by `apply`; its disposer releases the element and its engine. */
    function startSharedPlayer() {
      const timer = setInterval(followTick, 400)
      const unsubscribe = subscribeShared(syncEngine)
      const unsubscribePrefetch = subscribeShared(maybePrefetchNext)
      syncEngine()
      return () => {
        clearInterval(timer)
        unsubscribe()
        unsubscribePrefetch()
        prefetched.clear()
        clearTimeout(lostTimer)
        stopEngine()
        try {
          videoRef.current?.pause()
        } catch {
          // Nothing to pause.
        }
        videoRef.current?.remove()
        videoRef.current = undefined
        parking?.remove()
      }
    }

    /**
     * The Sidebar tab: the player. The tab hook is read in this small wrapper
     * so a bad parameter can only reach the player it opens, and the wrapper
     * itself stays a plain, dependable cell.
     */
    function PlayerBody({ useTabInfo }) {
      let requested
      try {
        const info = typeof useTabInfo === 'function' ? useTabInfo() : undefined
        requested = info?.tab?.navigation?.params?.series
      } catch {
        requested = undefined
      }
      return h(Area, { name: 'pane', children: h(DramaPlayer, { requested }) })
    }

    /**
     * One poster. The feed's covers are HEIC, which Chromium cannot decode, so
     * a quiet mark stands in until (and unless) an image actually loads.
     */
    function Cover({ src, alt, big }) {
      // 0 = first try, 1 = one retry after a pause, 2 = give up.
      const [tries, setTries] = React.useState(0)
      const timer = React.useRef(undefined)
      React.useEffect(() => () => clearTimeout(timer.current), [])
      React.useEffect(() => setTries(0), [src])
      const glyph = h(Mark, { size: big ? 34 : 22 })
      if (!src || tries >= 2) return h('span', { className: 'hg-cover-fallback' }, glyph)
      // The CDN publishes HEIC; the Host converts each poster to JPEG once.
      const proxied = `${API}/cover?u=${encodeURIComponent(src)}${tries ? '&r=1' : ''}`
      const onError = () => {
        if (tries > 0) return setTries(2)
        timer.current = setTimeout(() => setTries(1), 1500)
      }
      return h('img', { key: tries, src: proxied, alt, loading: 'lazy', onError })
    }

    /**
     * The player: a drama list, then the player for the picked drama. Every
     * instance owns its own state; `compact` hides the header for the dock.
     */
    function DramaPlayer({ requested, compact }) {
      const t = useTranslate()
      // Playback state is shared by every session's tab (see `shared`); only
      // what belongs to this view of the list stays local.
      const [source, setSource] = useShared('source')
      /** Results of the server-side search for the current query and source. */
      const [found, setFound] = React.useState({ status: 'idle', keyword: '', items: [], cursor: '', hasMore: false, loadingMore: false, error: undefined })
      const [searchTick, setSearchTick] = React.useState(0)
      const [feed, setFeed] = useShared('feed')
      const [query, setQuery] = React.useState('')
      const [series, setSeries] = useShared('series')
      const [seriesInfo, setSeriesInfo] = useShared('seriesInfo')
      const [current, setCurrent] = useShared('current')
      const [playback, setPlayback] = useShared('playback')
      const [quality, setQuality] = useShared('quality')
      const [muted, setMuted] = useShared('muted')
      const [volume, setVolume] = useShared('volume')
      /** The level drawn on the picture for a moment after a wheel turn. */
      const [volumeNotice, setVolumeNotice] = React.useState(undefined)
      const volumeTimer = React.useRef(undefined)
      const [progress] = useShared('progress')
      const [playing] = useShared('playing')
      // The stage's own fullscreen button fades out while the picture plays,
      // like the native controls, and returns on any pointer motion.
      const [chromeOn, setChromeOn] = React.useState(true)
      const chromeTimer = React.useRef(undefined)
      const [rate, setRate] = useShared('rate')
      const [showHistory, setShowHistory] = React.useState(false)
      /** Which page of twelve the list shows; "换一批" steps through them. */
      const [page, setPage] = React.useState(0)
      // ---- 分类 / 热播榜 ----
      // `feed` 是原来的推荐流；其余 tab 走 Host 的 /rank 与 /browse。选择只属于
      // 这个面板实例，切会话不打扰另一个标签页。
      const [browseTab, setBrowseTab] = React.useState('feed')
      const [rankContent, setRankContent] = React.useState('all')
      // The strip is called 热播, so open on the hot board rather than the
      // server's default recommendation board (which is short and finite).
      const [rankBoard, setRankBoard] = React.useState('ranklist_hot_play_sc')
      const [rankContents, setRankContents] = React.useState([])
      const [themeChoice, setThemeChoice] = React.useState('')
      const [filterChoice, setFilterChoice] = React.useState({})
      const [showFilters, setShowFilters] = React.useState(false)
      const [filterPanel, setFilterPanel] = React.useState({ status: 'idle', genre: '', rows: [] })
      const [browse, setBrowse] = React.useState({ status: 'idle', items: [], cursor: '', hasMore: false, loadingMore: false, error: undefined, partial: false })
      const [browseRetry, setBrowseRetry] = React.useState(0)
      const panelCache = React.useRef({})
      /** Bumped for every first-page request; late load-more replies from an older one are dropped. */
      const browseGen = React.useRef(0)
      /** The tab/board/filters a pending "load more" belongs to. */
      const browseView = React.useRef({ tab: 'feed', content: 'all', board: '', theme: '', filters: {} })
      const resetBrowse = () =>
        setBrowse({ status: 'loading', items: [], cursor: '', hasMore: false, loadingMore: false, error: undefined, partial: false })
      const [chunk, setChunk] = useShared('chunk')
      const stageRef = React.useRef(null)
      /** The player pane, which owns the keyboard bindings below. */
      const paneRef = React.useRef(null)
      const [aspect] = useShared('aspect')
      const [, setRetryKey] = useShared('retryKey')
      const [pausedByFinish] = useShared('pausedByFinish')
      const [watched, setWatched] = useShared('watched')
      const [resumeNotice, setResumeNotice] = useShared('resumeNotice')
      /** Bullet-comment preferences live per machine, not per tab. */
      const [danmakuPrefs, setDanmakuPrefs] = React.useState(readDanmakuPrefs)

      /** Signed-in account; the cookie never leaves the Host. */
      const [account, setAccount] = React.useState({ status: 'loading', profile: undefined })
      const [favorites, setFavorites] = React.useState({ status: 'idle', items: [], error: undefined })
      const [history, setHistory] = React.useState({ status: 'idle', items: [], error: undefined })
      const [accountTab, setAccountTab] = React.useState('favorites')
      const [showAccount, setShowAccount] = React.useState(false)
      const [accountNotice, setAccountNotice] = React.useState('')
      const [loginPhone, setLoginPhone] = React.useState('')
      const [loginCode, setLoginCode] = React.useState('')
      const [loginStage, setLoginStage] = React.useState('idle')
      const [loginError, setLoginError] = React.useState('')
      const [loginInfo, setLoginInfo] = React.useState('')
      const [resendAt, setResendAt] = React.useState(0)
      const [resendLeft, setResendLeft] = React.useState(0)
      const [favoriteBusy, setFavoriteBusy] = React.useState(false)
      const bodyRef = React.useRef(null)

      React.useEffect(() => {
        let stale = false
        callApi('/account')
          .then((body) => {
            if (!stale) setAccount({ status: body.loggedIn ? 'loggedIn' : 'loggedOut', profile: body.profile })
          })
          .catch(() => {
            if (!stale) setAccount({ status: 'loggedOut', profile: undefined })
          })
        return () => { stale = true }
      }, [])

      const loadFavorites = React.useCallback(() => {
        setFavorites((previous) => ({ ...previous, status: 'loading', error: undefined }))
        callApi('/favorites')
          .then((body) => setFavorites({ status: 'ready', items: body.items ?? [], error: undefined }))
          .catch((error) => {
            if (error?.code === 'AUTHENTICATION_REQUIRED') {
              setAccount({ status: 'loggedOut', profile: undefined })
              setFavorites({ status: 'idle', items: [], error: undefined })
            } else {
              setFavorites({ status: 'error', items: [], error })
            }
          })
      }, [])

      const loadHistory = React.useCallback(() => {
        setHistory((previous) => ({ ...previous, status: 'loading', error: undefined }))
        callApi('/history')
          .then((body) => setHistory({ status: 'ready', items: body.items ?? [], error: undefined }))
          .catch((error) => {
            if (error?.code === 'AUTHENTICATION_REQUIRED') {
              setAccount({ status: 'loggedOut', profile: undefined })
              setHistory({ status: 'idle', items: [], error: undefined })
            } else {
              setHistory({ status: 'error', items: [], error })
            }
          })
      }, [])

      React.useEffect(() => {
        if (account.status !== 'loggedIn') {
          setHistory({ status: 'idle', items: [], error: undefined })
          return
        }
        if (accountTab === 'history' && history.status === 'idle') loadHistory()
      }, [account.status, accountTab, history.status, loadHistory])

      React.useEffect(() => {
        if (account.status === 'loggedIn') loadFavorites()
      }, [account.status, loadFavorites])

      // Opening the panel or switching its tab refreshes what it shows: the
      // shelf and the cloud history also change in the official app.
      React.useEffect(() => {
        if (!showAccount || account.status !== 'loggedIn') return
        if (accountTab === 'history') {
          if (history.status !== 'loading') loadHistory()
        } else if (favorites.status !== 'loading') {
          loadFavorites()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [showAccount, accountTab, account.status])

      React.useEffect(() => {
        if (!resendAt) {
          setResendLeft(0)
          return undefined
        }
        const tick = () => setResendLeft(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)))
        tick()
        const timer = setInterval(tick, 1000)
        return () => clearInterval(timer)
      }, [resendAt])

      React.useEffect(() => {
        if (!accountNotice) return undefined
        const timer = setTimeout(() => setAccountNotice(''), 5000)
        return () => clearTimeout(timer)
      }, [accountNotice])

      React.useEffect(() => {
        if (showAccount) bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
      }, [showAccount])

      const loadFeed = React.useCallback(() => {
        setFeed((previous) => ({ ...previous, status: 'loading', error: undefined }))
        callApi(`/feed?${sourceQuery(source)}`)
          .then((body) => {
            if (shared.state.source !== source) return
            shared.feedFor = source
            setFeed({ status: 'ready', items: body.items ?? [], error: undefined })
          })
          .catch((error) => setFeed({ status: 'error', items: [], error }))
      }, [source])

      React.useEffect(() => {
        if (shared.state.feed.status === 'ready' && shared.feedFor === source) return
        loadFeed()
      }, [loadFeed])

      // ---- 分类 / 热播榜 -------------------------------------------------
      // The top strip switches between the recommended feed, the short-drama
      // charts and the three category listings. Everything but `feed` is a
      // Host round trip; a genre's first page also pulls its filter panel.
      const switchBrowseTab = (next) => {
        if (next === browseTab) {
          // A second click on the active listing is the retry gesture when it
          // came back empty or failed.
          if (next !== 'feed') {
            resetBrowse()
            setBrowseRetry((value) => value + 1)
          }
          return
        }
        setBrowseTab(next)
        setThemeChoice('')
        setFilterChoice({})
        setShowFilters(false)
        setPage(0)
        resetBrowse()
      }

      const switchRankContent = (next) => {
        if (next === rankContent) return
        setRankContent(next)
        const boards = rankContents.find((content) => content.id === next)?.boards ?? []
        const hot = boards.find((board) => board.name.includes('热播'))
        setRankBoard((hot ?? boards[0])?.id ?? '')
        resetBrowse()
      }

      const pickTheme = (value) => {
        if (value === themeChoice) return
        setThemeChoice(value)
        resetBrowse()
      }

      const pickRankBoard = (value) => {
        if (value === rankBoard) return
        setRankBoard(value)
        resetBrowse()
      }

      const pickFilter = (key, value) => {
        setFilterChoice((previous) => {
          if ((previous[key] ?? '') === value) return previous
          const next = { ...previous }
          if (value) next[key] = value
          else delete next[key]
          return next
        })
        resetBrowse()
      }

      const browseFilters = JSON.stringify(filterChoice)
      /** The identity of the listing a late "load more" reply belongs to. */
      const browseStamp = { tab: browseTab, content: rankContent, board: rankBoard, theme: themeChoice, filters: browseFilters }
      browseView.current = browseStamp

      // Panel rows per genre are kept for this tab's life; the Host caches too.
      React.useEffect(() => {
        if (source !== 'hongguo' || !GENRE_TABS.has(browseTab)) return undefined
        const cached = panelCache.current[browseTab]
        if (cached) {
          setFilterPanel({ status: 'ready', genre: browseTab, rows: cached })
          return undefined
        }
        let live = true
        setFilterPanel({ status: 'loading', genre: browseTab, rows: [] })
        callApi(`/filters?${sourceQuery('hongguo')}&genre=${encodeURIComponent(browseTab)}`)
          .then((body) => {
            if (!live) return
            const rows = body.rows ?? []
            panelCache.current[browseTab] = rows
            setFilterPanel({ status: 'ready', genre: browseTab, rows })
          })
          .catch((error) => {
            if (live) setFilterPanel({ status: 'error', genre: browseTab, rows: [], error })
          })
        return () => {
          live = false
        }
      }, [source, browseTab])

      // First page of the active listing. A tab/board/chip change starts over.
      React.useEffect(() => {
        if (source !== 'hongguo' || browseTab === 'feed') return undefined
        let live = true
        const gen = ++browseGen.current
        resetBrowse()
        const query = new URLSearchParams({ source: 'hongguo' })
        if (browseTab === 'rank') {
          query.set('content', rankContent)
          if (rankBoard) query.set('board', rankBoard)
        } else {
          query.set('genre', browseTab)
          if (themeChoice) query.set('f_category_dim_theme', themeChoice)
          for (const [key, value] of Object.entries(filterChoice)) {
            if (value) query.set('f_' + key, value)
          }
        }
        callApi(`/${browseTab === 'rank' ? 'rank' : 'browse'}?${query}`)
          .then((body) => {
            if (!live || gen !== browseGen.current) return
            if (browseTab === 'rank') {
              if (Array.isArray(body.contents) && body.contents.length > 0) setRankContents(body.contents)
              // The host may have normalized a stale board/content; adopt what
              // it actually served so the active chips match the rows.
              if (body.content && body.content !== rankContent) setRankContent(body.content)
              if (body.board && body.board !== rankBoard) setRankBoard(body.board)
            }
            setBrowse({
              status: 'ready',
              items: body.items ?? [],
              cursor: body.cursor ?? '',
              hasMore: body.hasMore === true,
              loadingMore: false,
              error: undefined,
              partial: body.partial === true,
            })
          })
          .catch((error) => {
            if (live && gen === browseGen.current) {
              setBrowse({ status: 'error', items: [], cursor: '', hasMore: false, loadingMore: false, error, partial: false })
            }
          })
        return () => {
          live = false
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [source, browseTab, rankContent, rankBoard, themeChoice, browseFilters, browseRetry])

      /** Append the next batch of the active listing. */
      const loadMoreBrowse = async () => {
        if (browse.loadingMore || !browse.hasMore || !browse.cursor) return
        const at = browseStamp
        const gen = browseGen.current
        const movedOn = () => {
          const now = browseView.current
          return (
            browseGen.current !== gen ||
            now.tab !== at.tab ||
            now.content !== at.content ||
            now.board !== at.board ||
            now.theme !== at.theme ||
            now.filters !== at.filters
          )
        }
        setBrowse((previous) => ({ ...previous, loadingMore: true, error: undefined }))
        const query = new URLSearchParams({ source: 'hongguo', cursor: browse.cursor })
        if (browseTab === 'rank') {
          query.set('content', rankContent)
          if (rankBoard) query.set('board', rankBoard)
        } else {
          query.set('genre', browseTab)
          if (themeChoice) query.set('f_category_dim_theme', themeChoice)
          for (const [key, value] of Object.entries(filterChoice)) {
            if (value) query.set('f_' + key, value)
          }
        }
        try {
          const body = await callApi(`/${browseTab === 'rank' ? 'rank' : 'browse'}?${query}`)
          if (movedOn()) return
          setBrowse((previous) => {
            const seen = new Set(previous.items.map((item) => item.id))
            const added = (body.items ?? []).filter((item) => item?.id && !seen.has(item.id))
            return {
              ...previous,
              status: 'ready',
              items: [...previous.items, ...added],
              // A page with nothing new means this listing is exhausted,
              // whatever the cursor claims (the service repeats rows).
              cursor: body.cursor ?? '',
              hasMore: body.hasMore === true && added.length > 0,
              loadingMore: false,
              error: undefined,
              partial: body.partial === true,
            }
          })
        } catch (error) {
          if (movedOn()) return
          // An expired token (Host restart or eviction) cannot be retried;
          // reload the first page instead of re-sending the dead cursor.
          if (error?.code === 'BAD_CURSOR' || /cursor/i.test(String(error?.message ?? ''))) {
            setBrowseRetry((value) => value + 1)
            return
          }
          setBrowse((previous) => ({ ...previous, loadingMore: false, error }))
        }
      }

      // Enter one drama: load its episodes, then continue the episode the
      // history left unfinished (or start the first one).
      const openSeries = React.useCallback((item) => {
        setShowAccount(false)
        const known = listHistory(source).find((row) => row.seriesId === item.id)
        saveProgress(item, { id: known?.episodeId, number: known?.number }, known ? known.position : 0, source)
        setWatched(listHistory(source))
        setSeries(item)
        setCurrent(undefined)
        setPlayback({ status: 'idle', data: undefined, error: undefined })
        setSeriesInfo({ status: 'loading', episodes: [], error: undefined })
        fetchSeries(item.id, source)
          .then((episodes) => {
            setSeriesInfo({ status: 'ready', episodes, error: undefined })
            const record = listHistory(source).find((row) => row.seriesId === item.id)
            const saved = record ? episodes.find((episode) => episode.id === record.episodeId) : undefined
            const target = saved ?? episodes[0]
            if (!target) return
            const position = record ? Math.max(0, Number(record.position) || 0) : 0
            reportActivity(item, target)
            playEpisodeRef.current(target, position)
          })
          .catch((error) => setSeriesInfo({ status: 'error', episodes: [], error }))
      }, [source])

      const requestedId = typeof requested?.id === 'string' ? requested.id : undefined
      const openSeriesRef = React.useRef(openSeries)
      openSeriesRef.current = openSeries
      React.useEffect(() => {
        if (!requestedId || handledRequest.id === requestedId) return
        handledRequest.id = requestedId
        if (shared.state.series?.id === requestedId) return
        openSeriesRef.current({ id: requestedId, title: typeof requested?.title === 'string' ? requested.title : undefined })
      }, [requestedId])

      // A drama named by the navigation params (the running prompt's quick pick)
      // opens directly once its list request has settled; a later navigation
      // with the same revision is ignored.
      // Load one episode's play model and start it, optionally at a position
      // remembered from an earlier viewing.
      const playEpisode = playEpisodeShared
      // Open routes through the current callback without re-creating it.
      /** Forget one drama's history (list row's remove control). */
      const forget = React.useCallback((seriesId) => {
        const next = Object.fromEntries(listHistory(source).filter((row) => row.seriesId !== seriesId).map((row) => [row.seriesId, row]))
        writeJson(historyKey(source), { series: next })
        setWatched(listHistory(source))
      }, [source])

      /** Continue exactly where the history left off. */
      // Opening the drama is what resumes it: openSeries picks the history
      // record's episode and second, and shows the drama's page.
      const continueWatching = React.useCallback(
        (row) => openSeries(feed.items.find((item) => item?.id === row.seriesId) ?? { id: row.seriesId, title: row.title }),
        [openSeries, feed.items],
      )

      const logoutAccount = React.useCallback(async () => {
        setLoginError('')
        try {
          await callApi('/logout', { method: 'POST' })
        } catch {
          // 本地清除仍然生效。
        }
        setAccount({ status: 'loggedOut', profile: undefined })
        setFavorites({ status: 'idle', items: [], error: undefined })
        setHistory({ status: 'idle', items: [], error: undefined })
        setAccountTab('favorites')
        setShowAccount(false)
        setAccountNotice(t('account.loggedOut'))
      }, [t])

      const sendLoginCode = React.useCallback(async () => {
        const phone = loginPhone.trim()
        if (!phone) {
          setLoginError('请输入手机号')
          return
        }
        setLoginError('')
        setLoginStage('sending')
        try {
          const body = await callApi('/login/send', { method: 'POST', body: JSON.stringify({ phone }) })
          setLoginStage('sent')
          setLoginInfo(t('account.sent').replace('{phone}', body?.maskedMobile ?? ''))
          setResendAt(Date.now() + Math.max(1, Number(body?.retrySeconds) || 60) * 1000)
        } catch (error) {
          setLoginStage('idle')
          setLoginError(error?.message ?? '')
        }
      }, [loginPhone, t])

      const verifyLoginCode = React.useCallback(async () => {
        const code = loginCode.trim()
        if (!code) {
          setLoginError('请输入验证码')
          return
        }
        setLoginError('')
        setLoginStage('verifying')
        try {
          const body = await callApi('/login/verify', { method: 'POST', body: JSON.stringify({ code }) })
          setAccount({ status: 'loggedIn', profile: body.profile })
          setAccountTab('favorites')
          setLoginStage('idle')
          setLoginCode('')
          setLoginPhone('')
          setLoginInfo('')
          setResendAt(0)
          setAccountNotice(t('account.loggedIn').replace('{name}', body.profile?.nickname ?? ''))
        } catch (error) {
          setLoginStage('sent')
          setLoginError(error?.message ?? '')
        }
      }, [loginCode, t])

      const favoriteIds = React.useMemo(() => new Set(favorites.items.map((row) => String(row.id))), [favorites.items])

      const toggleFavorite = React.useCallback(async (id) => {
        const seriesId = String(id ?? '')
        if (!seriesId) return
        if (account.status !== 'loggedIn') {
          setAccountNotice(t('account.loginNeeded'))
          return
        }
        if (favoriteBusy) return
        const add = !favoriteIds.has(seriesId)
        setFavoriteBusy(true)
        try {
          const body = await callApi('/favorite', { method: 'POST', body: JSON.stringify({ id: seriesId, add }) })
          setFavorites({ status: 'ready', items: body.items ?? [], error: undefined })
          if (!body.confirmed) setAccountNotice(t('favorite.uncertain'))
          else if (!body.changed && !add) setAccountNotice(t('favorite.notThere'))
          else setAccountNotice(t(add ? 'favorite.added' : 'favorite.removed'))
        } catch (error) {
          if (error?.code === 'AUTHENTICATION_REQUIRED') setAccount({ status: 'loggedOut', profile: undefined })
          setAccountNotice(error?.message ?? '')
        } finally {
          setFavoriteBusy(false)
        }
      }, [account.status, favoriteBusy, favoriteIds, t])

      /** 从云端观看记录续看：先写一份本地历史，再走 openSeries 的续播逻辑。 */
      const resumeFromCloud = React.useCallback((row) => {
        if (!row?.id) return
        const card = { id: String(row.id), title: String(row.title ?? '') }
        const episode = { id: row.episodeId ? String(row.episodeId) : undefined, number: (Number(row.episodeIndex) || 0) + 1 }
        saveProgress(card, episode, Math.max(0, Number(row.position) || 0), 'hongguo')
        setWatched(listHistory('hongguo'))
        setShowAccount(false)
        openSeries(card)
      }, [openSeries, setWatched])

      /** 图标切换片源：主用 ↔ 备用；列表、分集、历史都跟着换。 */
      const toggleSource = React.useCallback(() => {
        const next = source === 'hghub' ? 'hongguo' : 'hghub'
        setPreferredSource(next)
        setSource(next)
        setSeries(undefined)
        setCurrent(undefined)
        setPlayback({ status: 'idle', data: undefined, error: undefined })
        setSeriesInfo({ status: 'idle', episodes: [], error: undefined })
        setShowHistory(false)
        setShowAccount(false)
        setQuery('')
        setPage(0)
        setBrowseTab('feed')
        setThemeChoice('')
        setFilterChoice({})
        setShowFilters(false)
        setBrowse({ status: 'idle', items: [], cursor: '', hasMore: false, loadingMore: false, error: undefined, partial: false })
        setChunk(0)
        setFeed({ status: 'loading', items: [], error: undefined })
        setWatched(listHistory(next))
      }, [source])

      const playEpisodeRef = React.useRef(playEpisode)
      React.useEffect(() => {
        playEpisodeRef.current = playEpisode
      }, [playEpisode])

      // Step within the loaded season by number.
      const index = current ? seriesInfo.episodes.findIndex((episode) => episode.id === current.id) : -1
      const previousEpisode = index > 0 ? seriesInfo.episodes[index - 1] : undefined
      const nextEpisode = index >= 0 ? seriesInfo.episodes[index + 1] : undefined

      React.useEffect(() => {
        if (index >= 0) setChunk(Math.floor(index / 50))
      }, [index])

      const activeSource = React.useMemo(() => {
        const data = playback.data
        if (!data?.sources?.length) return undefined
        return data.sources.find((source) => source.definition === quality) ?? data.sources[0]
      }, [playback.data, quality])

      // The comment endpoint only exists on the main source, and only knows the
      // platform's own series/episode ids (the alternate source invents its own).
      const danmakuSeriesId = source === 'hongguo'
        ? String(series?.id ?? playback.data?.seriesId ?? '')
        : ''
      const danmakuEpisodeId = source === 'hongguo' && current ? String(current.id ?? '') : ''
      const danmakuReady = /^[0-9A-Za-z_-]{1,64}$/.test(danmakuSeriesId)
        && /^[0-9]{6,64}$/.test(danmakuEpisodeId)



      React.useEffect(() => {
        const video = videoRef.current
        if (!video) return
        video.muted = muted
        video.volume = volume
        volumeRef.current = volume
      }, [muted, volume])

      React.useEffect(() => () => clearTimeout(volumeTimer.current), [])

      // The wheel over the picture sets the volume, and the value is remembered
      // across pages: how loud the drama is, is a preference, not episode state.
      // The level also shows on the picture while it settles, so a wheel turn is
      // never silent feedback.
      React.useEffect(() => {
        const node = stageRef.current
        if (!node) return undefined
        const onWheel = (event) => {
          event.preventDefault()
          adjustVolume(event.deltaY < 0 ? 0.05 : -0.05)
        }
        node.addEventListener('wheel', onWheel, { passive: false })
        return () => node.removeEventListener('wheel', onWheel)
        // The stage only exists once a source is ready, so re-run when it appears.
      }, [activeSource])

      // Hide the stage's fullscreen affordance while the episode plays and no
      // pointer moves; a paused picture keeps it (the native controls do too).
      React.useEffect(() => {
        const node = stageRef.current
        clearTimeout(chromeTimer.current)
        if (!node || !activeSource || !playing) {
          setChromeOn(true)
          return undefined
        }
        const wake = () => {
          setChromeOn(true)
          clearTimeout(chromeTimer.current)
          chromeTimer.current = setTimeout(() => setChromeOn(false), 2200)
        }
        const sleep = () => {
          clearTimeout(chromeTimer.current)
          setChromeOn(false)
        }
        wake()
        node.addEventListener('pointermove', wake)
        node.addEventListener('pointerdown', wake)
        node.addEventListener('pointerleave', sleep)
        return () => {
          clearTimeout(chromeTimer.current)
          node.removeEventListener('pointermove', wake)
          node.removeEventListener('pointerdown', wake)
          node.removeEventListener('pointerleave', sleep)
        }
      }, [activeSource, playing])





      // The list's "recent" section follows the stored history on every episode.
      React.useEffect(() => {
        if (current) setWatched(listHistory(source))
      }, [current])

      /**
       * One episode to play now, biased toward the part of the season not
       * watched: a drama never opened starts at episode one, a drama in
       * progress picks somewhere after the last episode's place.
       */
      const pickRandom = React.useCallback(
        (episodes) => {
          const list = (episodes ?? []).filter((episode) => episode && !episode.untitled)
          if (list.length === 0) return
          const record = watched.find((row) => row.seriesId === series?.id)
          const watchedAt = record ? list.findIndex((episode) => episode.id === record.episodeId) : -1
          if (watchedAt < 0) return playEpisode(list[0])
          const from = Math.min(watchedAt + 1, list.length - 1)
          const range = list.length - from
          playEpisode(list[from + (range > 1 ? Math.floor(Math.random() * range) : 0)])
        },
        [watched, series, playEpisode],
      )

      // What to watch next: hot dramas the user has not opened, most recently
      // listed first so a seen one drops out. Falls back to anything unwatched.
      const recommendation = React.useMemo(() => {
        if (feed.items.length === 0) return undefined
        const seen = new Set(watched.map((row) => row.seriesId))
        const fresh = feed.items.filter((item) => item && !seen.has(item.id))
        return fresh[0] ?? feed.items[0]
      }, [feed.items, watched])

      // Search asks the source itself; the cached list only holds a few dozen
      // dramas. Typing waits for a pause, Enter searches at once, and a
      // reply for an older query is dropped.
      const keyword = query.trim()
      /** A category/chart listing is on screen instead of the recommended feed. */
      const browseActive = source === 'hongguo' && browseTab !== 'feed'
      /** One page of server-side search; an empty cursor asks for the first. */
      const searchPage = (text, cursor) =>
        callApi(`/search?${sourceQuery(source)}&q=${encodeURIComponent(text)}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`)
      React.useEffect(() => {
        if (!keyword) {
          setFound({ status: 'idle', keyword: '', items: [], cursor: '', hasMore: false, loadingMore: false, error: undefined })
          return undefined
        }
        let stale = false
        setFound((previous) => ({ ...previous, status: 'loading', keyword }))
        const timer = setTimeout(async () => {
          // A first page carries only a handful of rows, so walk the cursor
          // until a screenful is on hand; the rest loads on "换一批".
          const items = []
          let cursor = ''
          let hasMore = true
          try {
            for (let attempt = 0; attempt < 3 && hasMore; attempt += 1) {
              const body = await searchPage(keyword, cursor)
              const seen = new Set(items.map((item) => item.id))
              for (const item of body.items ?? []) {
                if (!item?.id || seen.has(item.id)) continue
                seen.add(item.id)
                items.push(item)
              }
              cursor = body.cursor ?? ''
              hasMore = body.hasMore === true && cursor !== ''
              if (items.length >= 12) break
            }
          } catch (error) {
            if (!stale) setFound({ status: 'error', keyword, items: [], cursor: '', hasMore: false, loadingMore: false, error })
            return
          }
          if (!stale) setFound({ status: 'ready', keyword, items, cursor, hasMore, loadingMore: false, error: undefined })
        }, searchTick > 0 ? 0 : 400)
        return () => {
          stale = true
          clearTimeout(timer)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [keyword, source, searchTick])

      const PAGE = 12
      // The featured drama is already on screen; the grid shows the others.
      // A listing appends its own pages and ignores the 12-card pager.
      const pool = keyword
        ? found.items
        : browseActive
          ? browse.items
          : feed.items.filter((item) => item && item.id !== recommendation?.id)
      const paged = keyword || !browseActive
      const pageCount = Math.max(1, Math.ceil(pool.length / PAGE))
      const shownPage = page % pageCount
      const visible = paged ? pool.slice(shownPage * PAGE, shownPage * PAGE + PAGE) : browse.items
      /**
       * Append one more page of search results. A page holds only a handful of
       * rows and the service repeats rows across pages, so keep walking the
       * cursor until something new arrives.
       */
      const moreSearch = async () => {
        const base = found
        if (!base.hasMore || base.loadingMore || !base.cursor) return false
        setFound((previous) => ({ ...previous, loadingMore: true }))
        const seen = new Set(base.items.map((item) => item.id))
        const added = []
        let cursor = base.cursor
        let hasMore = true
        try {
          for (let attempt = 0; attempt < 2 && hasMore; attempt += 1) {
            const body = await searchPage(base.keyword, cursor)
            for (const item of body.items ?? []) {
              if (!item?.id || seen.has(item.id)) continue
              seen.add(item.id)
              added.push(item)
            }
            cursor = body.cursor ?? ''
            hasMore = body.hasMore === true && cursor !== ''
            if (added.length > 0) break
          }
        } catch {
          setFound((previous) => ({ ...previous, loadingMore: false }))
          return false
        }
        // The service repeats rows on later pages; a page with nothing new
        // means this query is exhausted, whatever has_more claims.
        if (added.length === 0) hasMore = false
        setFound((previous) =>
          previous.keyword !== base.keyword
            ? previous
            : { ...previous, items: [...previous.items, ...added], cursor, hasMore, loadingMore: false },
        )
        return added.length > 0
      }

      /** Next twelve; after the last page, fetch a fresh list and start over. */
      const nextBatch = () => {
        if (shownPage + 1 < pageCount) setPage(shownPage + 1)
        else if (keyword) {
          // Results for an older query are on their way out; ignore the click.
          if (found.keyword !== keyword) return
          // Ask the service for the next page first; only wrap when it is out.
          if (!found.hasMore) {
            setPage(0)
            return
          }
          if (found.loadingMore) return
          moreSearch().then((grew) => setPage(grew ? shownPage + 1 : 0))
        } else {
          // At the end of the list: continue the Host's discover cursor and
          // show the page that the grow filled. Once the source is out (no new
          // rows), wrap back to the first batch.
          const before = pool.length
          // Two source pages take a few seconds; keep the old grid visible but
          // stop the button from firing a second grow.
          setFeed((previous) => ({ ...previous, status: 'loading' }))
          fetchFeed(true, true)
            .then((items) => {
              setFeed({ status: 'ready', items, error: undefined })
              const next = items.filter((item) => item && item.id !== recommendation?.id)
              if (next.length > before) setPage(Math.max(0, Math.ceil(next.length / PAGE) - 1))
              else setPage(0)
            })
            .catch(() => setFeed((previous) => ({ ...previous, status: 'ready' })))
        }
      }
      const CHUNK = 50
      const chunkCount = Math.ceil(seriesInfo.episodes.length / CHUNK)
      const total = seriesInfo.episodes.length || series?.episodes || 0
      const setSpeed = (value) => {
        rateRef.current = value
        setRate(value)
        if (videoRef.current) videoRef.current.playbackRate = value
      }
      const togglePlay = togglePlayShared
      const seekTo = (value) => {
        const video = videoRef.current
        if (!video || !Number.isFinite(value)) return
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0
        // With no known length there is nothing to seek against, and the value
        // is most likely damage from a collapsed range (which reports 0).
        if (duration <= 0) return
        const target = Math.max(0, Math.min(duration - 0.05, value))
        if (!Number.isFinite(target)) return
        try {
          video.currentTime = target
        } catch {
          // Metadata still loading; the next attempt will land.
        }
      }
      const goFullscreen = () => {
        const stageEl = stageRef.current
        if (!stageEl) return
        if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
        else stageEl.requestFullscreen?.().catch(() => {})
      }
      /** Unmuting a silent player must give it something to play, not silence. */
      const toggleMute = () => {
        if (muted && volume === 0) {
          setVolume(0.5)
          writeVolume(0.5)
        }
        writeMuted(!muted)
        setMuted((value) => !value)
        // Muting is a volume change too, so it says so on the picture.
        setVolumeNotice(muted ? Math.round((volume || 0.5) * 100) : 0)
        clearTimeout(volumeTimer.current)
        volumeTimer.current = setTimeout(() => setVolumeNotice(undefined), 1100)
      }
      /** Step the volume and show it on the picture for a moment. */
      const adjustVolume = (delta) => {
        const next = Math.min(1, Math.max(0, Math.round((volumeRef.current + delta) * 100) / 100))
        volumeRef.current = next
        setVolume(next)
        writeVolume(next)
        if (next > 0) {
          setMuted(false)
          writeMuted(false)
        }
        // The notice is a percentage: the state is 0–1, the label is 0–100.
        setVolumeNotice(Math.round(next * 100))
        clearTimeout(volumeTimer.current)
        volumeTimer.current = setTimeout(() => setVolumeNotice(undefined), 1100)
      }
      // Clicking anywhere in the player hands it the keyboard.
      React.useEffect(() => {
        const node = paneRef.current
        if (!node) return undefined
        const focus = () => {
          try {
            node.focus({ preventScroll: true })
          } catch {
            node.focus()
          }
        }
        node.addEventListener('pointerdown', focus)
        return () => node.removeEventListener('pointerdown', focus)
      }, [activeSource])

      // ---- keyboard: space toggles, arrows seek and set the volume ----------
      // Bound to the window (not the pane): in fullscreen the stage leaves the
      // pane's subtree, so a pane-scoped listener would fall silent exactly
      // when the picture is biggest. `answers()` keeps a second open player tab
      // from reacting to the same keypress.
      React.useEffect(() => {
        if (!activeSource) return undefined
        const answers = () => {
          const pane = paneRef.current
          const stage = stageRef.current
          const video = videoRef.current
          if (!pane || !stage?.contains(video)) return false
          const fs = document.fullscreenElement
          if (fs) return fs === stage || fs === video || pane.contains(fs) || (fs.contains ? fs.contains(pane) : false)
          // The shell's panel-expand button sits in the tab strip, outside the
          // plugin: after it is clicked the focus stays on that button, which
          // the focus test below would reject. A panel that fills the window is
          // the player's, so its keys belong to the player.
          if (expanded()) return true
          const active = document.activeElement
          if (!active || active === document.body) {
            return Boolean(stage && stage.getClientRects().length > 0)
          }
          return pane.contains(active) || active === pane || active === video || Boolean(stage && stage.contains(active))
        }
        /** The shell expanded the right panel to (almost) the whole window. */
        function expanded() {
          const stage = stageRef.current
          if (!stage) return false
          const width = stage.getBoundingClientRect().width
          return width > 0 && width >= (window.innerWidth || 0) * 0.65
        }
        const onKeyDown = (event) => {
          // Leave keys alone in text fields; the seek bar still gets space.
          const target = event.target
          const tag = String(target?.tagName ?? '').toLowerCase()
          if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
            if (!(tag === 'input' && target?.className === 'hg-seek' && event.key === ' ')) return
          }
          if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
          if (tag === 'button' && event.key === ' ') {
            // Buttons in the plugin keep space; a shell button (the panel
            // expander) does not own it while the panel fills the window.
            const root = paneRef.current?.closest?.('.hg-root')
            if (!expanded() || root?.contains(target)) return
          }
          if (!answers()) return
          const video = videoRef.current
          if (!video) return
          const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0
          const here = Number.isFinite(video.currentTime) ? video.currentTime : 0
          switch (event.key) {
            case ' ':
            case 'Spacebar':
              event.preventDefault()
              togglePlay()
              return
            case 'ArrowLeft':
              event.preventDefault()
              if (duration > 0) seekTo(Math.max(0, here - 5))
              return
            case 'ArrowRight':
              event.preventDefault()
              if (duration > 0) seekTo(Math.min(duration - 0.05, here + 5))
              return
            case 'ArrowUp':
              event.preventDefault()
              adjustVolume(0.05)
              return
            case 'ArrowDown':
              event.preventDefault()
              adjustVolume(-0.05)
              return
            default:
          }
        }
        window.addEventListener('keydown', onKeyDown, true)
        return () => window.removeEventListener('keydown', onKeyDown, true)
      }, [activeSource])

      const togglePip = async () => {        const video = videoRef.current
        if (!video) return
        try {
          if (document.pictureInPictureElement) await document.exitPictureInPicture()
          else await video.requestPictureInPicture()
        } catch (error) {
          console.warn('[hongguo] picture-in-picture failed:', error?.message ?? String(error))
        }
      }
      const pipAvailable = typeof document !== 'undefined' && document.pictureInPictureEnabled === true

      const favorited = series ? favoriteIds.has(String(series.id)) : false

      const header = h(
        'div',
        { className: 'hg-head' },
        series
          ? h('button', { className: 'hg-icon-btn', type: 'button', title: t('player.back'), 'aria-label': t('player.back'), onClick: () => { setSeries(undefined); setCurrent(undefined); setPlayback({ status: 'idle' }) } }, h(Icon, { name: 'back' }))
          : h(
              'button',
              {
                className: 'hg-source',
                type: 'button',
                'aria-label': t('source.switch'),
                onClick: toggleSource,
              },
              h(Mark, { size: 18, tone: source === 'hghub' ? 'yellow' : 'red' }),
            ),
        h(
          'div',
          { className: 'hg-title-wrap' },
          h('div', { className: 'hg-title', title: series?.title ?? t('tab.title') }, series?.title ?? t('tab.title')),
          series && current && total
            ? h('div', { className: 'hg-title-sub' }, t('player.episodeOf').replace('{n}', String(current.number ?? index + 1)).replace('{total}', String(total)))
            : null,
        ),
        series
          ? null
          : h('button', {
              className: 'hg-btn',
              type: 'button',
              title: t('window.browserTip'),
              onClick: () => openStandaloneWindow(undefined, undefined, 0),
            }, t('window.browser')),
        series && source === 'hongguo'
          ? h(
              'button',
              {
                className: 'hg-icon-btn' + (favorited ? ' fav' : ''),
                type: 'button',
                title: favorited ? t('favorite.remove') : t('favorite.add'),
                'aria-pressed': String(favorited),
                onClick: () => toggleFavorite(series.id),
              },
              h(Icon, { name: favorited ? 'heartFilled' : 'heart' }),
            )
          : null,
        // The same page, handed straight to the default browser instead of a
        // window this one spawns — the two are different on a desktop shell.
        series
          ? h('button', {
              className: 'hg-icon-btn',
              type: 'button',
              title: t('window.browserTip'),
              'aria-label': t('window.browserTip'),
              onClick: () => openStandaloneWindow(series, current, progress.time),
            }, h(Icon, { name: 'external' }))
          : null,
        series || source !== 'hongguo'
          ? null
          : h(
              'button',
              {
                className: 'hg-icon-btn' + (account.status === 'loggedIn' ? ' on' : ''),
                type: 'button',
                title: t('account.button'),
                'aria-label': t('account.button'),
                'aria-pressed': String(showAccount),
                onClick: () => setShowAccount((value) => !value),
              },
              h(Icon, { name: 'user' }),
            ),
        series
          ? null
          : h(
              'button',
              {
                className: 'hg-btn' + (showHistory ? ' active' : ''),
                type: 'button',
                'aria-pressed': String(showHistory),
                onClick: () => setShowHistory((value) => !value),
              },
              h(Icon, { name: 'history' }),
              t('player.historyOpen'),
              watched.length > 0 ? h('span', { className: 'hg-count' }, String(watched.length)) : null,
            ),
        series || (browseActive && !keyword) ? null : h('button', { className: 'hg-btn', type: 'button', onClick: nextBatch, disabled: feed.status === 'loading' || Boolean(keyword && found.loadingMore) }, t('player.refresh')),
      )

      const accountBody = account.status === 'loggedIn'
        ? h(
            React.Fragment,
            null,
            h(
              'div',
              { className: 'hg-account-profile' },
              h('span', { className: 'hg-avatar' }, String(account.profile?.nickname || '红').slice(0, 1)),
              h('span', { className: 'hg-account-name', title: account.profile?.nickname ?? '' }, account.profile?.nickname ?? '红果用户'),
              h(
                'div',
                { className: 'hg-account-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'hg-mini',
                    onClick: accountTab === 'history' ? loadHistory : loadFavorites,
                    disabled: (accountTab === 'history' ? history : favorites).status === 'loading',
                  },
                  t('account.refresh'),
                ),
                h('button', { type: 'button', className: 'hg-mini', onClick: logoutAccount }, t('account.logout')),
              ),
            ),
            h(
              'div',
              { className: 'hg-account-tabs' },
              h(
                'button',
                { type: 'button', className: 'hg-account-tab' + (accountTab === 'favorites' ? ' active' : ''), onClick: () => setAccountTab('favorites') },
                t('account.favorites') + (favorites.status === 'ready' ? ` ${favorites.items.length}` : ''),
              ),
              h(
                'button',
                { type: 'button', className: 'hg-account-tab' + (accountTab === 'history' ? ' active' : ''), onClick: () => setAccountTab('history') },
                t('account.history') + (history.status === 'ready' ? ` ${history.items.length}` : ''),
              ),
            ),
            h('div', { className: 'hg-account-hint' }, accountTab === 'history' ? t('account.historyTip') : t('account.favoritesTip')),
            h(
              'div',
              { className: 'hg-fav-list' },
              accountTab === 'history'
                ? history.status === 'loading'
                  ? h('div', { className: 'hg-muted' }, t('player.loading'))
                  : history.status === 'error'
                    ? h('div', { className: 'hg-account-error' }, history.error?.message ?? '')
                    : history.items.length === 0
                      ? h('div', { className: 'hg-muted' }, t('account.historyEmpty'))
                      : history.items.map((row) =>
                          h(
                            'div',
                            { key: row.id, className: 'hg-fav-row' },
                            h('span', { className: 'hg-fav-cover' }, h(Cover, { src: row.cover, alt: row.title })),
                            h(
                              'button',
                              { type: 'button', className: 'hg-fav-main', onClick: () => resumeFromCloud(row) },
                              h('span', { className: 'hg-fav-title' }, row.title),
                              h(
                                'span',
                                { className: 'hg-fav-sub' },
                                `第 ${(Number(row.episodeIndex) || 0) + 1} 集${row.position ? ' · ' + formatTime(row.position) : ''}`,
                              ),
                            ),
                          ),
                        )
                : favorites.status === 'loading'
                  ? h('div', { className: 'hg-muted' }, t('player.loading'))
                  : favorites.status === 'error'
                    ? h('div', { className: 'hg-account-error' }, favorites.error?.message ?? '')
                    : favorites.items.length === 0
                      ? h('div', { className: 'hg-muted' }, t('account.favoritesEmpty'))
                      : favorites.items.map((row) =>
                          h(
                            'div',
                            { key: row.id, className: 'hg-fav-row' },
                            h('span', { className: 'hg-fav-cover' }, h(Cover, { src: row.cover, alt: row.title })),
                            h(
                              'button',
                              {
                                type: 'button',
                                className: 'hg-fav-main',
                                onClick: () => {
                                  setShowAccount(false)
                                  openSeries({ id: row.id, title: row.title })
                                },
                              },
                              h('span', { className: 'hg-fav-title' }, row.title),
                              h('span', { className: 'hg-fav-sub' }, row.episodes ? t('player.episodes').replace('{count}', String(row.episodes)) : ''),
                            ),
                            h(
                              'button',
                              { type: 'button', className: 'hg-dismiss', title: t('favorite.remove'), 'aria-label': t('favorite.remove'), onClick: () => toggleFavorite(row.id) },
                              '×',
                            ),
                          ),
                        ),
            ),
          )
        : h(
            React.Fragment,
            null,
            h(
              'div',
              { className: 'hg-account-row' },
              h('input', {
                className: 'hg-input',
                type: 'tel',
                placeholder: t('account.phonePlaceholder'),
                value: loginPhone,
                'aria-label': t('account.phone'),
                onChange: (event) => {
                  setLoginPhone(event.target.value)
                  setLoginError('')
                  if (loginStage !== 'idle') {
                    setLoginStage('idle')
                    setLoginCode('')
                    setLoginInfo('')
                    setResendAt(0)
                  }
                },
                onKeyDown: (event) => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing) sendLoginCode()
                },
              }),
              h(
                'button',
                { type: 'button', className: 'hg-btn', disabled: loginStage === 'sending' || resendLeft > 0 || !loginPhone.trim(), onClick: sendLoginCode },
                resendLeft > 0 ? t('account.resend').replace('{seconds}', String(resendLeft)) : t('account.send'),
              ),
            ),
            loginInfo ? h('div', { className: 'hg-account-hint' }, loginInfo) : null,
            loginStage === 'sent' || loginStage === 'verifying' || loginCode
              ? h(
                  'div',
                  { className: 'hg-account-row', style: { marginTop: '8px' } },
                  h('input', {
                    className: 'hg-input',
                    type: 'text',
                    inputMode: 'numeric',
                    placeholder: t('account.codePlaceholder'),
                    value: loginCode,
                    'aria-label': t('account.code'),
                    onChange: (event) => {
                      setLoginCode(event.target.value)
                      setLoginError('')
                    },
                    onKeyDown: (event) => {
                      if (event.key === 'Enter' && !event.nativeEvent.isComposing) verifyLoginCode()
                    },
                  }),
                  h(
                    'button',
                    { type: 'button', className: 'hg-btn primary', disabled: loginStage === 'verifying' || !loginCode.trim(), onClick: verifyLoginCode },
                    loginStage === 'verifying' ? t('player.loading') : t('account.verify'),
                  ),
                )
              : null,
            loginError ? h('div', { className: 'hg-account-error' }, loginError) : null,
            h('div', { className: 'hg-account-hint' }, t('account.loginTip')),
          )

      const accountPanel = showAccount && source === 'hongguo'
        ? h(
            'div',
            { className: 'hg-account' },
            h(
              'div',
              { className: 'hg-account-head' },
              h('span', null, t('account.title')),
              h('button', { type: 'button', className: 'hg-dismiss', 'aria-label': t('player.close'), onClick: () => setShowAccount(false) }, '\u00d7'),
            ),
            account.status === 'loading' ? h('div', { className: 'hg-muted' }, t('account.loading')) : accountBody,
          )
        : null
      const noticeBar = accountNotice ? h('div', { className: 'hg-toast', role: 'status' }, accountNotice) : null

      // ---- 分类 / 热播榜：标签、芯片与列表 --------------------------------
      const chip = (key, value, label, active, onPick) =>
        h(
          'button',
          {
            key,
            type: 'button',
            className: 'hg-bchip',
            'data-active': active === value ? '1' : '0',
            'aria-pressed': String(active === value),
            onClick: () => onPick(value),
          },
          label,
        )

      const BROWSE_TABS = [
        { id: 'feed', name: t('browse.recommend') },
        { id: 'rank', name: t('browse.rank') },
        { id: 'short_play', name: t('browse.live') },
        { id: 'comic_series', name: t('browse.comic') },
        { id: 'ai_series', name: t('browse.ai') },
      ]

      const panelRows = filterPanel.status === 'ready' && filterPanel.genre === browseTab ? filterPanel.rows : []
      const themeRow = panelRows.find((row) => row.key === 'category_dim_theme')
      const extraRows = panelRows.filter((row) => row.key !== 'genre' && row.key !== 'category_dim_theme')
      const filterCount = Object.values(filterChoice).filter(Boolean).length

      let browseBar = null
      if (!series && source === 'hongguo' && !keyword) {
        const rankBoards = rankContents.find((content) => content.id === rankContent)?.boards ?? []
        browseBar = h(
          'div',
          { className: 'hg-browse' },
          h(
            'div',
            { className: 'hg-btabs', role: 'tablist' },
            BROWSE_TABS.map((tab) =>
              h(
                'button',
                {
                  key: tab.id,
                  type: 'button',
                  role: 'tab',
                  className: 'hg-btab',
                  'data-active': browseTab === tab.id ? '1' : '0',
                  'aria-selected': String(browseTab === tab.id),
                  onClick: () => switchBrowseTab(tab.id),
                },
                tab.name,
              ),
            ),
          ),
          browseTab === 'rank'
            ? h(
                React.Fragment,
                null,
                h(
                  'div',
                  { className: 'hg-bchips' },
                  h('span', { className: 'hg-blabel' }, t('browse.content')),
                  rankContents.map((content) =>
                    chip('content:' + content.id, content.id, content.name, rankContent, switchRankContent),
                  ),
                ),
                h(
                  'div',
                  { className: 'hg-bchips' },
                  h('span', { className: 'hg-blabel' }, t('browse.board')),
                  rankBoards.map((board) => chip('board:' + board.id, board.id, board.name, rankBoard, pickRankBoard)),
                ),
              )
            : null,
          GENRE_TABS.has(browseTab)
            ? h(
                React.Fragment,
                null,
                h(
                  'div',
                  { className: 'hg-bchips' },
                  h('span', { className: 'hg-blabel' }, t('browse.theme')),
                  extraRows.length > 0
                    ? h(
                        'button',
                        {
                          type: 'button',
                          className: 'hg-bfilter',
                          'data-active': showFilters ? '1' : '0',
                          'aria-expanded': String(showFilters),
                          onClick: () => setShowFilters((value) => !value),
                        },
                        showFilters
                          ? t('browse.filtersDone')
                          : t('browse.filters') + (filterCount > 0 ? ' ' + filterCount : ''),
                      )
                    : null,
                  chip('theme:all', '', t('browse.all'), themeChoice, pickTheme),
                  (themeRow?.options ?? []).map((option) =>
                    chip('theme:' + option.value, option.value, option.name, themeChoice, pickTheme),
                  ),
                ),
                showFilters
                  ? extraRows.map((row) =>
                      h(
                        'div',
                        { key: 'row:' + row.key, className: 'hg-bchips tall' },
                        h(
                          'span',
                          { className: 'hg-blabel' },
                          t('browse.row.' + row.key) === 'browse.row.' + row.key ? row.name : t('browse.row.' + row.key),
                        ),
                        chip('row:' + row.key + ':all', '', t('browse.all'), filterChoice[row.key] ?? '', (value) =>
                          pickFilter(row.key, value),
                        ),
                        row.options.map((option) =>
                          chip(
                            'row:' + row.key + ':' + option.value,
                            option.value,
                            option.name,
                            filterChoice[row.key] ?? '',
                            (value) => pickFilter(row.key, value),
                          ),
                        ),
                      ),
                    )
                  : null,
              )
            : null,
        )
      }

      const browseMore = browseActive && !keyword && browse.items.length > 0
        ? h(
            'div',
            { className: 'hg-bmore' },
            h(
              'div',
              { className: 'hg-bmorecol' },
              browse.partial
                ? h('div', { className: 'hg-muted' }, t('browse.partial'))
                : browse.error
                  ? h('div', { className: 'hg-muted' }, t('player.error').replace('{message}', browse.error?.message ?? ''))
                  : null,
              h(
                'button',
                {
                  className: 'hg-btn',
                  type: 'button',
                  disabled: browse.partial ? false : browse.loadingMore || !browse.hasMore,
                  onClick: browse.partial ? () => setBrowseRetry((value) => value + 1) : loadMoreBrowse,
                },
                browse.partial
                  ? t('player.retry')
                  : browse.loadingMore
                    ? t('player.loading')
                    : browse.hasMore
                      ? t('browse.more')
                      : t('browse.noMore'),
              ),
            ),
          )
        : null

      let content
      if (!series) {
        let grid
        if (keyword && found.status === 'error') grid = h(ErrorBox, { error: found.error, onRetry: () => setSearchTick((value) => value + 1) })
        else if (keyword && (found.status === 'loading' || found.keyword !== keyword)) grid = h('div', { className: 'hg-muted' }, t('player.searching'))
        else if (keyword && visible.length === 0) grid = h('div', { className: 'hg-empty' }, t('player.noResults').replace('{q}', keyword))
        else if (browseActive && browse.status === 'error') grid = h(ErrorBox, { error: browse.error, onRetry: () => setBrowseRetry((value) => value + 1) })
        else if (browseActive && browse.status === 'loading' && visible.length === 0) grid = h('div', { className: 'hg-muted' }, t('player.loading'))
        else if (browseActive && visible.length === 0)
          grid = h(
            'div',
            { className: 'hg-empty' },
            h('div', null, t('browse.empty')),
            h(
              'button',
              { className: 'hg-btn', type: 'button', style: { marginTop: 8 }, onClick: () => setBrowseRetry((value) => value + 1) },
              t('player.retry'),
            ),
          )
        else if (!browseActive && feed.status === 'error') grid = h(ErrorBox, { error: feed.error, onRetry: loadFeed })
        else if (!browseActive && feed.status === 'loading' && visible.length === 0) grid = h('div', { className: 'hg-muted' }, t('player.loading'))
        else if (!browseActive && visible.length === 0) grid = h('div', { className: 'hg-empty' }, t('player.noSource'))
        else
          grid = h(
            'div',
            { className: 'hg-grid' },
            visible.map((item) =>
              h(
                'button',
                { key: item.id, type: 'button', className: 'hg-card', onClick: () => openSeries(item) },
                h(
                  'span',
                  { className: 'hg-cover' },
                  h(Cover, { src: item.cover, alt: item.title ?? '' }),
                  browseTab === 'rank' && item.rank > 0 && !item.promoted
                    ? h('span', { className: 'hg-brank' }, t('browse.rankMark').replace('{n}', String(item.rank)))
                    : null,
                ),
                h('span', { className: 'hg-name' }, item.title ?? item.id),
                browseTab === 'rank' && item.heat
                  ? h('span', { className: 'hg-sub' }, item.heat)
                  : item.episodes
                    ? h('span', { className: 'hg-sub' }, t('player.episodes').replace('{count}', String(item.episodes)))
                    : null,
              ),
            ),
          )
        const historyPanel = showHistory
          ? h(
              'div',
              { className: 'hg-history' },
              h(
                'div',
                { className: 'hg-history-head' },
                h('span', null, t('player.history')),
                h('button', { type: 'button', className: 'hg-dismiss', 'aria-label': t('player.close'), onClick: () => setShowHistory(false) }, '\u00d7'),
              ),
              watched.length === 0
                ? h('div', { className: 'hg-muted' }, t('player.historyEmpty'))
                : watched.map((row) =>
                    h(
                      'div',
                      { key: row.seriesId, className: 'hg-history-row' },
                      h(
                        'button',
                        { type: 'button', className: 'hg-history-main', onClick: () => { setShowHistory(false); continueWatching(row) } },
                        h('span', { className: 'hg-history-title' }, row.title ?? row.seriesId),
                        h(
                          'span',
                          { className: 'hg-history-sub' },
                          row.number === undefined || row.episodeId === undefined
                            ? t('player.historyNew')
                            : t('player.historyLine').replace('{n}', String(row.number)).replace('{t}', formatTime(row.position)),
                        ),
                      ),
                      h(
                        'button',
                        { type: 'button', className: 'hg-dismiss', title: t('player.forget'), 'aria-label': t('player.forget'), onClick: () => forget(row.seriesId) },
                        '\u00d7',
                      ),
                    ),
                  ),
            )
          : null
        content = h(
          React.Fragment,
          null,
          noticeBar,
          accountPanel,
          historyPanel,
          recommendation && !browseActive && !query.trim()
            ? h(
                'div',
                { className: 'hg-feature' },
                h('div', { className: 'hg-feature-head' }, t('player.recommend')),
                h(
                  'button',
                  { type: 'button', className: 'hg-feature-card', onClick: () => openSeries(recommendation) },
                  h('span', { className: 'hg-feature-cover' }, h(Cover, { src: recommendation.cover, alt: recommendation.title ?? '', big: true })),
                  h(
                    'span',
                    { className: 'hg-feature-copy' },
                    h('b', null, recommendation.title ?? recommendation.id),
                    recommendation.episodes ? h('span', { className: 'hg-sub' }, t('player.episodes').replace('{count}', String(recommendation.episodes))) : null,
                    recommendation.description ? h('span', { className: 'hg-feature-desc' }, recommendation.description) : null,
                    h('span', { className: 'hg-btn primary hg-feature-play' }, h(Icon, { name: 'play', size: 12 }), t('player.watchNow')),
                  ),
                ),
              )
            : null,
          h(
            'div',
            { className: 'hg-search' },
            h('input', {
              className: 'hg-input',
              type: 'search',
              placeholder: t('player.search'),
              value: query,
              onChange: (event) => {
                setQuery(event.target.value)
                setPage(0)
                setSearchTick(0)
              },
              onKeyDown: (event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) setSearchTick((value) => value + 1)
              },
              'aria-label': t('player.search'),
            }),
          ),
          browseBar,
          grid,
          browseMore,
        )
      } else {
        const stage = h(
          'div',
          {
            className: 'hg-stage' + (aspect > 1 ? ' landscape' : '') + (chromeOn ? '' : ' chrome-idle'),
            ref: stageRef,
            style: { aspectRatio: String(aspect), '--hg-aspect': String(aspect) },
          },
          activeSource
            ? h(VideoSlot)
            : null,
          activeSource && danmakuReady && danmakuPrefs.on
            ? h(DanmakuLayer, { seriesId: danmakuSeriesId, episodeId: danmakuEpisodeId, prefs: danmakuPrefs })
            : null,
          activeSource
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'hg-fs',
                  title: t('player.fullscreen'),
                  'aria-label': t('player.fullscreen'),
                  onClick: goFullscreen,
                },
                h(Icon, { name: 'fullscreen' }),
              )
            : null,
          // Use the native media timeline; no React overlay intercepts a seek.
          volumeNotice === undefined
            ? null
            : h(
                'div',
                { className: 'hg-vol', role: 'status' },
                h(Icon, { name: volumeNotice > 0 ? 'volume' : 'muted' }),
                h('div', { className: 'hg-vol-bar' }, h('span', { style: { width: volumeNotice + '%' } })),
                h('span', { className: 'hg-vol-num' }, volumeNotice + '%'),
              ),
          playback.status === 'loading' ? h('div', { className: 'hg-veil' }, h('span', { className: 'hg-spinner' }), t('player.loading')) : null,
          pausedByFinish
            ? h(
                'div',
                { className: 'hg-veil notice' },
                h(Mark, { size: 26 }),
                h('div', null, t('player.finished')),
                h('button', { type: 'button', className: 'hg-btn', onClick: togglePlay }, t('player.resume')),
              )
            : null,
          playback.status === 'error'
            ? h(
                'div',
                { className: 'hg-veil' },
                h('div', null, playback.error?.message ?? t('player.noSource')),
                h('div', { className: 'hg-note' }, t('player.codecHint')),
                h('button', { className: 'hg-btn', type: 'button', onClick: () => { setPlayback({ status: 'loading' }); setRetryKey((value) => value + 1); current && playEpisode(current) } }, t('player.retry')),
              )
            : null,
        )
        const visibleChunk = Math.min(chunk, Math.max(0, chunkCount - 1))
        const episodePanel = seriesInfo.episodes.length > 0
          ? h(
              'div',
              { className: 'hg-section' },
              h(
                'div',
                { className: 'hg-section-head' },
                h('span', null, t('player.chooseEpisode')),
                h('span', { className: 'hg-sub' }, t('player.episodes').replace('{count}', String(seriesInfo.episodes.length))),
                h('span', { className: 'hg-spacer' }),
                current
                  ? h('button', { className: 'hg-mini', type: 'button', disabled: !previousEpisode, onClick: () => previousEpisode && playEpisode(previousEpisode) }, '\u2039 ' + t('player.prev'))
                  : null,
                current
                  ? h('button', { className: 'hg-mini', type: 'button', disabled: !nextEpisode, onClick: () => nextEpisode && playEpisode(nextEpisode) }, t('player.next') + ' \u203a')
                  : null,
              ),
              chunkCount > 1
                ? h(
                    'div',
                    { className: 'hg-chunks', role: 'tablist' },
                    Array.from({ length: chunkCount }, (_, at) =>
                      h(
                        'button',
                        {
                          key: at,
                          type: 'button',
                          role: 'tab',
                          className: 'hg-chunk',
                          'aria-selected': String(at === visibleChunk),
                          onClick: () => setChunk(at),
                        },
                        `${at * CHUNK + 1}-${Math.min((at + 1) * CHUNK, seriesInfo.episodes.length)}`,
                      ),
                    ),
                  )
                : null,
              h(
                'div',
                { className: 'hg-episodes', role: 'list' },
                seriesInfo.episodes.slice(visibleChunk * CHUNK, (visibleChunk + 1) * CHUNK).map((episode) =>
                  h(
                    'button',
                    {
                      key: episode.id,
                      type: 'button',
                      role: 'listitem',
                      className: 'hg-ep',
                      'aria-current': String(current?.id === episode.id),
                      onClick: () => playEpisode(episode),
                    },
                    String(episode.number ?? '\u00b7'),
                  ),
                ),
              ),
            )
          : null
        content = h(
          React.Fragment,
          null,
          noticeBar,
          current
            ? h(
                'div',
                {
                  className: 'hg-player',
                  ref: paneRef,
                  // Focusable but not in the tab order: clicking the player
                  // hands it the keyboard without stealing focus from the chat.
                  tabIndex: -1,
                },
                stage,
                danmakuReady
                  ? h(DanmakuBar, { prefs: danmakuPrefs, onChange: setDanmakuPrefs })
                  : null,
                playback.data?.sources?.length > 1
                  ? h(
                      'div',
                      { className: 'hg-pills' },
                      playback.data.sources.map((source) =>
                        h(
                          'button',
                          {
                            key: source.definition,
                            type: 'button',
                            className: 'hg-pill',
                            'aria-pressed': String(source.definition === activeSource?.definition),
                            onClick: () => {
                              setQuality(source.definition)
                              writeQuality(source.definition)
                              // A prefetched model was resolved for the old
                              // rendition; let the next episode ask for this one.
                              prefetched.clear()
                            },
                          },
                          source.definition,
                        ),
                      ),
                    )
                  : null,
                playback.data?.protected && !playback.data?.decrypted ? h('div', { className: 'hg-note' }, t('player.drm')) : null,
              )
            : seriesInfo.status === 'loading'
              ? h('div', { className: 'hg-muted' }, t('player.loading'))
              : seriesInfo.status === 'ready' && seriesInfo.episodes.length > 0
                ? h(
                    'div',
                    { className: 'hg-idle' },
                    h(Mark, { size: 40 }),
                    h('div', { className: 'hg-idle-text' }, t('player.notPlaying')),
                    h('button', { type: 'button', className: 'hg-idle-pick', onClick: () => pickRandom(seriesInfo.episodes) }, t('player.pickRandom')),
                    h('button', { type: 'button', className: 'hg-btn primary', onClick: () => playEpisode(seriesInfo.episodes[0]) }, t('player.startFirst')),
                  )
                : seriesInfo.status === 'ready'
                  ? h('div', { className: 'hg-empty' }, t('player.noFree'))
                  : null,
          seriesInfo.status === 'error' ? h(ErrorBox, { error: seriesInfo.error, onRetry: () => series && openSeries(series) }) : null,
          series?.description && !current ? h('div', { className: 'hg-desc' }, series.description) : null,
          episodePanel,
        )
      }

      return h('div', { className: compact ? 'hg-root compact' : 'hg-root' }, compact ? null : header, h('div', { className: 'hg-body', ref: bodyRef }, content))
    }

    /**
     * Render an area defensively: a failure inside it keeps the surrounding
     * page usable and says what broke, instead of letting the slot's boundary
     * blank the whole tab.
     */
    class Area extends React.Component {
      constructor(props) {
        super(props)
        this.state = { failed: undefined }
      }

      static getDerivedStateFromError(error) {
        return { failed: error }
      }

      componentDidCatch(error) {
        console.error(`[hongguo] ${this.props.name} failed:`, error?.message ?? error)
      }

      render() {
        if (this.state.failed) {
          return h(
            'div',
            { className: 'hg-error' },
            h('div', null, `播放器出错：${this.state.failed?.message ?? this.state.failed}`),
            h('button', { className: 'hg-btn', type: 'button', style: { marginTop: 8 }, onClick: () => this.setState({ failed: undefined }) }, '重试'),
          )
        }
        return this.props.children
      }
    }

    function ErrorBox({ error, onRetry }) {
      const t = useTranslate()
      return h(
        'div',
        { className: 'hg-error' },
        h('div', null, t('player.error').replace('{message}', error?.message ?? '')),
        onRetry ? h('button', { className: 'hg-btn', type: 'button', style: { marginTop: 8 }, onClick: onRetry }, t('player.retry')) : null,
      )
    }

    /** The Client locale service, captured at apply time. */
    const localeRef = { current: undefined }
    /**
     * Re-read one text key from the locale service. The returned function has a
     * stable identity, so a component that also uses other hooks keeps its hook
     * order; `useLocaleRevision` supplies the re-render.
     */
    const translate = (key) => {
      const locale = localeRef.current
      if (locale && typeof locale.bind === 'function' && !translate.bound) translate.bound = locale.bind(NS)
      const text = translate.bound ? translate.bound(key) : undefined
      return text ?? zh[key] ?? key
    }

    /** Subscribe the calling component to locale changes; returns a revision counter. */
    function useLocaleRevision() {
      const [revision, bump] = React.useState(0)
      React.useEffect(() => {
        const locale = localeRef.current
        if (!locale || typeof locale.subscribe !== 'function') return undefined
        return locale.subscribe(() => bump((value) => value + 1))
      }, [])
      return revision
    }

    /** Text accessor that re-renders on locale changes. */
    function useTranslate() {
      useLocaleRevision()
      return translate
    }

    /** The plugin context, so component handlers reach the sidebar controller. */
    let pluginCtx


    /**
     * Tell the Host which drama this page is showing. Nothing waits on it: the
     * Host keeps the last state for its own surfaces.
     */
    function reportActivity(series, episode) {
      fetch(`${API}/activity`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: 'local', playing: true, title: series?.title, episode: episode?.number }),
        keepalive: true,
      }).catch(() => {})
    }

    /** Ask the right Sidebar to show the drama tab, optionally already on one drama. */
    function openDrama(ctx, params) {
      const sidebar = ctx?.get('sidebarRight')
      try {
        sidebar?.openTab(KIND, params ? { params } : {})
      } catch (error) {
        console.error('[hongguo] failed to open the drama tab', error?.message ?? String(error))
      }
    }

    /**
     * Hand the playing drama to the page the Host serves, in the user's browser.
     *
     * The shell denies `window.open`, so the Host starts the browser itself; the
     * page receives the episode and the exact second to resume from, then plays on
     * its own and advances to the next episode by itself.
     */
    async function openStandaloneWindow(series, episode, position) {
      const payload = {
        series: series?.id,
        episode: episode?.id,
        at: Number.isFinite(position) && position > 0 ? Math.floor(position) : undefined,
      }
      try {
        const response = await fetch(`${API}/open`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        })
        // The Host builds the URL and launches the browser; nothing else to do.
        if (response.ok) return
        console.warn('[hongguo] the Host could not open a browser:', response.status)
      } catch (error) {
        console.warn('[hongguo] failed to ask the Host for a window:', error?.message ?? String(error))
      }
      // A session whose Host cannot start a browser keeps the page local.
      const params = new URLSearchParams()
      if (series?.id) params.set('series', series.id)
      if (episode?.id) params.set('episode', episode.id)
      if (payload.at) params.set('at', String(payload.at))
      const search = params.toString()
      window.open(`${API}/window${search ? `?${search}` : ''}`, 'dsh-hongguo-window', 'popup=yes,width=560,height=900')
    }

    /**
     * Pause every playing drama. Called when a task finishes, so the drama
     * stops on its own instead of talking over the result the user has to
     * read; every player also shows a short notice explaining why.
     */
    function pauseAllDramas() {
      const video = videoRef.current
      if (!video || video.paused) return
      try {
        video.pause()
      } catch {
        // Nothing to pause.
      }
      setShared('pausedByFinish', true)
    }

    /** Foot button beside Settings: one click from anywhere into the player. */
    function FooterButton(props) {
      const t = useTranslate()
      const sidebar = pluginCtx?.get('sidebarRight')
      const wide = props?.wide !== false
      return h(
        'button',
        {
          type: 'button',
          className: 'hg-foot-action',
          title: t('button.tooltip'),
          'aria-label': t('button.tooltip'),
          onClick: () => openDrama(pluginCtx),
        },
        h(Mark, { size: 16 }),
        wide ? h('span', { className: 'hg-label' }, t('button.label')) : null,
      )
    }

    /**
     * Ambient prompt for the drama player, rendered in the composer's dock.
     *
     * While the agent runs it offers the wait as viewing time; when the player
     * is already docked on screen it turns into the player surface itself, so
     * the drama stays visible underneath the conversation. `shouldHide` (a
     * standard prop) is honoured because the dock also renders during read-only
     * states, where this card would repeat what is already on screen.
     */
    /** Dock entry: the prompt, isolated so a failure there never affects the tab. */
    function DockPrompt(props) {
      return h(Area, { name: 'dock', children: h(RunningPrompt, props) })
    }

    function RunningPrompt({ sessionId, useSessionStatus, shouldHide }) {
      const t = useTranslate()
      const status = useSessionStatus ? useSessionStatus((snapshot) => (sessionId ? snapshot.get(sessionId) : undefined)) : undefined
      // No panel read here: outside its own panel the hook already collapses to
      // an inert reader, and a throwing read must not take the card down.
      const sidebar = pluginCtx?.get('sidebarRight')
      const [dismissed, setDismissed] = React.useState(false)
      const [docked, setDocked] = React.useState(false)
      const [picks, setPicks] = React.useState([])
      const [busy, setBusy] = React.useState(false)
      const [error, setError] = React.useState(undefined)

      // Follow the column's own controllers: is the drama docked, and pumped.
      React.useEffect(() => {
        if (!sidebar) return undefined
        // The controller's tab list spans every session, so it cannot tell
        // whether *this* view shows the player. What is on screen can: a
        // mounted, visible player in this page.
        const read = () => {
          const root = document.querySelector('.hg-root:not(.compact)')
          const visible = Boolean(root && root.offsetParent !== null && root.getClientRects().length > 0)
          setDocked(visible)
        }
        read()
        const unsubscribe = sidebar.openTabs?.subscribe?.(read)
        const timer = setInterval(read, 800)
        return () => {
          unsubscribe?.()
          clearInterval(timer)
        }
      }, [sidebar])

      const running = status?.running === true

      // A finished task pauses whatever was playing, and says so inside the
      // player rather than as a message: the drama is the thing to resume.
      const wasRunning = React.useRef(false)
      React.useEffect(() => {
        if (running) {
          wasRunning.current = true
        } else if (wasRunning.current) {
          wasRunning.current = false
          pauseAllDramas()
        }
      }, [running])

      // A quick pick list, only while an invitation could actually be shown.
      React.useEffect(() => {
        if (!running || docked || dismissed) return undefined
        fetchFeed(false)
          .then((items) => {
            if (items.length > 0) setPicks(items.slice(0, 3))
          })
          .catch(() => {})
      }, [running, docked, dismissed])

      // The dock also renders during read-only states; the card must not.
      if (typeof shouldHide === 'function' && shouldHide()) return null
      if (dismissed) return null
      // Only while the agent works: the wait is what the drama fills.
      if (!running) return null
      // The player is already on screen: nothing to invite.
      if (docked) return null
      // The invitation: one line of copy, up to three dramas to start now, and
      // the way into the full player.
      return h(
        'div',
        { className: 'hg-prompt', role: 'status' },
        h(
          'div',
          { className: 'hg-prompt-body' },
          h('div', { className: 'hg-prompt-title' }, t('prompt.title')),
          error ? h('div', { className: 'hg-prompt-hint' }, t('player.error').replace('{message}', error)) : null,
          h(
            'div',
            { className: 'hg-picks' },
            picks.map((item) => h('button', { key: item.id, type: 'button', className: 'hg-pick', onClick: () => pick(item) }, item.title ?? item.id)),
            h('button', { type: 'button', className: 'hg-pick more', onClick: openAll }, t('player.more')),
          ),
        ),
        h(
          'div',
          { className: 'hg-prompt-actions' },
          h('button', { type: 'button', className: 'hg-dismiss', 'aria-label': t('prompt.dismiss'), onClick: () => setDismissed(true) }, '\u00d7'),
        ),
      )

      /** Open the player on its list. */
      function openAll() {
        openDrama(pluginCtx)
        setDismissed(true)
      }

      async function pick(item) {
        if (busy) return
        setBusy(true)
        setError(undefined)
        try {
          openDrama(pluginCtx, { series: { id: item.id, title: item.title } })
          setDismissed(true)
        } catch (caught) {
          setError(caught?.message ?? String(caught))
        } finally {
          setBusy(false)
        }
      }
    }

    return {
      // Only injected services are readable through this Client's `ctx.get`;
      // the Sidebar controller and its tab-type registry are declared here so
      // this plugin parks instead of guessing when they are absent.
      inject: ['slots', 'locale', 'sidebarRight', 'sidebarRightTabs'],
      apply(ctx) {
        pluginCtx = ctx
        const locale = ctx.get('locale')
        localeRef.current = locale
        if (locale) {
          ctx.effect(() => locale.register(NS, 'zh', zh), 'hongguo: zh dictionary')
          ctx.effect(() => locale.register(NS, 'en', en), 'hongguo: en dictionary')
        }
        // The plugin stylesheet is one owned <style> element: inserting it and
        // removing it from the page is the whole lifecycle.
        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.dataset.hongguo = 'player'
          tag.textContent = CSS
          document.head.append(tag)
          return () => tag.remove()
        }, 'hongguo: styles')

        ctx.effect(startSharedPlayer, 'hongguo: shared player')

        // The tab type: a page type (no address patterns), opened by kind.
        // Tabs opened under the plugin's earlier name keep that title in each
        // session's saved sidebar layout; rename them once to the current one.
        try {
          const legacy = new Set(['\u7ea2\u679c\u77ed\u5267', 'Hongguo drama', 'Hongguo dramas'])
          for (const key of Object.keys(localStorage)) {
            if (!key.startsWith('dsh.sidebar-right.')) continue
            const raw = localStorage.getItem(key)
            if (!raw || !raw.includes('"kind":"' + KIND + '"')) continue
            const layout = JSON.parse(raw)
            let changed = false
            const visit = (node) => {
              if (!node || typeof node !== 'object') return
              if (node.kind === KIND && legacy.has(node.title)) {
                node.title = translate('tab.title')
                changed = true
              }
              for (const value of Object.values(node)) visit(value)
            }
            visit(layout)
            if (changed) localStorage.setItem(key, JSON.stringify(layout))
          }
        } catch {
          // A layout this code does not understand is left as it is.
        }
        const sidebarRightTabs = ctx.get('sidebarRightTabs')
        if (sidebarRightTabs?.register) {
          ctx.effect(
            () =>
              sidebarRightTabs.register({
                id: TAB_ID,
                kind: KIND,
                multiple: false,
                title: () => translate('tab.title'),
                guide: [
                  {
                    id: 'hongguo',
                    order: 30,
                    title: () => translate('guide.title'),
                    description: () => translate('guide.description'),
                    icon: Mark,
                  },
                ],
              }),
            'hongguo: tab type',
          )
        }

        ctx.slots.inject('sidebar.right.pane.tab', () => {
            return ctx.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, PlayerBody)
        })
        ctx.slots.inject('sidebar.footer.action', () =>
          ctx.slots.register({ name: 'sidebar.footer.action', id: 'hongguo', order: 10, label: () => translate('button.label') }, FooterButton),
        )
        // Above the composer card, not below it: the invitation belongs with
        // the input, where the user is already looking while the agent works.
        ctx.slots.inject('conversation.input.dock', () =>
          ctx.slots.register({ name: 'conversation.input.dock', id: 'hongguo-prompt', order: 30 }, DockPrompt),
        )
      },
    }
  },
})
