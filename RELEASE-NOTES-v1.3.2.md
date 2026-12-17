# v1.3.2 — 恢复官方匿名播放取流，适配 DSH 0.3 路由鉴权

> 2026-12-17。修复 1.3.1 起部分剧集/时段报 `ANONYMOUS_LIMITED`、`这一集暂时无法解密或解码` 的播放故障；同时纳入已完成但未发布的 DSH 0.3 路由鉴权与独立窗口适配。

## 根因

官方上游播放取流已切换为 `GET /reading/bookapi/video_tab/multi_video_model/v1/`（V5-preload 签名）。
插件内置的 `openhongguo` 0.4.1 SDK 仍只走旧的：
- `POST /novel/player/multi_video_model/player/v1`
- `POST /novel/player/video_model/v1/`

这两个旧接口现在对匿名设备返回 **HTTP 200 + 0 字节正文**；SDK 将其映射为 `ANONYMOUS_LIMITED`，插件前端因此显示「源站暂时限制匿名播放」以及通用解码提示，实际并未进入解密/解码阶段。

## 变更

- 重新编译 `sdk/openhongguo/dist/openhongguo.wasm`（Go 1.27.4，8,952,186 字节）：
  - 优先请求 `video_tab/multi_video_model/v1/` 预加载 GET（5 个官方镜像 host，V5-preload 签名，无 body、无 Cookie）。
  - 解析 `data.video_model_data[分集].video_model`，兼容对象、JSON 字符串和 Base64。
  - 新路径同样返回 `ErrDRMProtected` 并继续交给插件推导 CENC 内容密钥；解密、媒体缓存与 Range 输出链路不变。
  - 新路径失败时保留旧 V5 POST / 旧播放接口作为回退；旧匿名设备失败时 SDK 自动更换设备。
- `UPSTREAM` 记录本地 SDK 构建来源、SHA-256 与回滚方法。
- 纳入 DSH 0.3 路由鉴权适配：`/api/hongguo` 数据路由按请求区分匿名读取与需登录接口；vendor/cover/独立窗口静态资源显式匿名；独立窗口提示「播放请回到侧栏」。
- `package.json`：版本 `1.3.1` → `1.3.2`；`engines.dsh` 声明为 `>=0.2.3 <0.4.0-0`。

## 验证

- `go test ./internal/protocol/... ./sdk/...` 全通过；V5-preload 的 F13/Medusa 输出与 HGBox Rust 参考向量一致。
- 真实剧集《剑神传人：从土地庙开始入仙途》第 68 集：新 GET 返回 HTTP 200、约 16 KB 模型，解析出 5 档片源（含 1080p），并成功返回 `contentKey`。
- 插件隔离目录实测 `/play` 返回 5 个源、`decrypted: true`；`/media` 解密出 6,950,782 字节 MP4，Range 请求返回 `206 bytes 0-63/6950782`，文件头为 `ftyp` / `isom`。
- 已安装 WASM 的 SHA-256：`CDE740B7CE682C1293C9AA858779BD86B473EE98C0024A7862C2A41DF9D46A8F`。
