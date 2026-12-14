# v1.3.1 — 修复客户端半边不加载（兼容 DSH 0.3.0）

> 2026-12-14。维护 `dsh-hongguo` 到 DSH 0.3.0；同时修复 1.3.0 改名成 npm scope 包后
> 一直存在的客户端模块 id 不匹配缺陷。

## 根因

DSH 的浏览器模块系统（`@deepseek-ai/dsh-client-modules`）按 **package.json 的 `name`**
认领 `window.__ModuleLoader__.load({ id, … })` 注册的懒工厂（README 原文：
“The browser artifact registers a lazy factory whose id equals the package name”；
`system.ts` 里加载后若没注册该 id 就记 `loaded without registering "<id>"` 并跳过）。

- v1.2.6 及以前：包名 `dsh-hongguo`，`client.js` 注册 `id: 'dsh-hongguo'` → 一致，正常。
- v1.3.0 起改为 npm scope 包 `@jiyicell/dsh-hongguo`，但 `client.js` 的
  `id` **仍是 `dsh-hongguo`** → 不再匹配 → 浏览器端整个客户端半边**从未加载**。

宿主半边（`index.js` 的 `/api/hongguo` 路由）不受影响，所以表面上「插件是启用的」，
但右侧栏的短剧标签页、侧栏脚「短剧」按钮、输入框上方收工自动暂停的 dock **都不出现**。

## 变更

- `client.js`：模块注册 id 改为 `@jiyicell/dsh-hongguo`（= package.json `name`）。
- `package.json`：版本 `1.3.0` → `1.3.1`；新增 `engines.dsh: ">=0.2.3"`（声明 DSH 兼容范围；
  运行中的 `0.3.0-rc.1` 满足该范围）。

## 验证

- 静态：客户端注册 id 与 package.json `name` 逐字符相等。
- 行为：用模拟的 `window.__ModuleLoader__` + React 模块表执行 `client.js`，确认
  - 注册 id = `@jiyicell/dsh-hongguo`；
  - `inject = ["slots","locale","sidebarRight","sidebarRightTabs"]`；
  - `apply()` 成功注册 4 项：tab 类型 `dsh-hongguo`、`sidebar.right.pane.tab`(key `dsh-hongguo`)、
    `sidebar.footer.action`(id `hongguo`)、`conversation.input.dock`(id `hongguo-autopause`)；
  - zh/en 语言包各注册一次。
- DSH 0.3.0 契约（`cordis_inspect`）：`webServer.register({kind:'prefix',path,handler})`、
  `sidebarRight/sidebarRightTabs` 服务、`sidebar.right.pane.tab`/`sidebar.footer.action`/
  `conversation.input.dock` 三个插槽均存在且登记形状一致。
- 屏幕最终验收：需在 DSH 重启后刷新页面（客户端 bundle 只在页面加载时注册）；本版本不涉及 wasm/片源，
  仅 JS。
