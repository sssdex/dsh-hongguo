# v1.3.3 — 修复弱网下剧集详情「上游响应超时」

> 2026-12-24。修复侧边栏打开剧集时 `/series` 偶发 45 秒超时报「出错了：上游响应超时」的问题；不涉及 wasm 重建，播放/弹幕/账号协议未改。

## 根因

- 上游 `video_detail` 对 1000 集短剧返回约 1 MB 原始响应；弱网下会慢速滴流 40 秒以上。
- 旧 `/series` 路由先 `getSeries` 再 `listEpisodes`，两者内部读的是同一个上游接口，串行下载两次，耗时翻倍。
- Node socket 的 `timeout` 只统计“完全无数据”的空闲时间，慢速滴流不会触发；SDK 默认单次 30 秒又无总时限，外层 45 秒先到，直接把请求判成超时。
- 冷连接首包慢（实测 10–43 秒），热连接复用后约 1 秒返回；默认连接池空闲 5 秒即回收，下一次又要重新冷启动。

## 变更

- `sdk/openhongguo/index.js` 的 `nodeTransport`：
  - 新增每次尝试的硬总时限 `deadlineMs`（到点强制断开，交回 SDK 退避重试）；空闲超时仍由 `timeoutMs` 控制。
  - 使用 120 秒长保活 `http/https.Agent` 复用热连接。
  - 支持 `family` 指定地址族；Host 传 `4` 优先 IPv4，遇地址族不可用错误自动回退默认解析（兼容纯 IPv6 网络）。
- Host `index.js`：
  - SDK 传输参数改为 `timeoutMs: 20_000`、`deadlineMs: 60_000`、`family: 4`、`retryAttempts: 2`。
  - `/series` 只取一次分集；仅当剧集不在首页缓存时并行补取详情，不再串行重复下载。
  - 剧集页结果内存缓存 5 分钟（最多 40 部），上游失败时回退到旧缓存。
  - 仅 `/series` 外层预算放宽到 130 秒，其余数据路由保持 45 秒。
- `sdk/openhongguo/UPSTREAM` 记录本次本地传输层修补与回滚点。

## 验证

- 隔离环境复现旧行为：同一部 1000 集短剧 `/series` 在 45 秒整返回 `TIMEOUT`。
- 修复后隔离环境：首次 958ms（1000 集）、同剧缓存命中 7ms、另一部 341 集短剧 368ms。
- 传输层单测：慢速滴流响应在总时限到点时被中断并返回 `ETIMEDOUT`；连续三次请求复用同一条 TCP 连接。
- 运行中的 DSH Host 热加载后：目标剧 `/series` 返回 200、1000 集；播放取址自检解析出 5 档清晰度（360p/480p/540p/720p/1080p）。

## 回滚

- `index.js.bak-series-timeout-20261224140316`
- `sdk/openhongguo/index.js.bak-transport-20261224142123`
