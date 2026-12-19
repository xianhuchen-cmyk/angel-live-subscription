# Angel Live 订阅源（自建）

目标：为 Angel Live（Apple TV / iOS / macOS）提供一个可维护的 HTTPS 插件订阅源。

## 先分清三层

1. **订阅索引 JSON**：Angel Live 里填写的 HTTPS 地址指向它；它只列出有哪些插件、版本、下载地址和校验值。
2. **插件 ZIP**：每个插件一个包，内含 manifest 与 JS 入口；分类、频道/房间列表、播放地址解析都由插件返回。
3. **直播流地址（HLS/FLV 等）**：插件运行时返回给播放器。M3U 播放列表是另一类输入，不能直接当插件订阅索引填入；若要收录电视台频道，需要写一个插件把频道表转换成 Angel Live 的分类/房间/播放协议。

## 目录

- `public/`：发布目录（GitHub Pages / Cloudflare Pages 的根目录），最终放订阅索引 JSON 与插件 ZIP。
- `plugins/`：插件源码，一插件一目录。
- `channels/`：频道表（仅收录合法公开或已获授权的直播地址），见 `channels.csv`。
- `scripts/`：打包、生成 SHA256、校验订阅索引的脚本（待插件协议字段核对后补齐）。

## 发布方式（推荐 GitHub Pages）

1. 新建公开仓库（例如 `angel-live-subscription`），把本目录推上去。
2. 仓库 Settings → Pages → Source 选 `main` 分支的 `/public`（或用 Actions 发布 `public/`）。
3. 订阅地址即 `https://<用户名>.github.io/angel-live-subscription/index.json`（文件名以核对后的协议为准）。
4. 在 Angel Live 的插件管理里添加该地址，安装插件后使用。

注意：GitHub Pages 仓库是公开的，频道表和插件代码都会公开；不要把带 token/签名的私有直播地址、Cookie、账号信息放进来。私有授权源应改用带访问控制的托管，或只在本机/内网使用。

## 内容合规边界

- 只收录：官方公开提供的免费直播流、明确允许再分发的公开频道、或你自己已获授权的地址。
- 不收录：抓取/盗链的央视、卫视、港澳台付费频道信号，未经授权的转播源，带破解签名的地址。
- 每个频道在 `channels.csv` 里记录来源页面与授权依据，方便日后复核与下线。

## 已确认与待确认

- [x] 托管：GitHub（GitHub Pages 发布 `public/`，工作流见 `.github/workflows/pages.yml`）
- [x] 内容：直播平台插件（一个平台一个插件，先做一个跑通全链路）
- [x] 首个平台：B站直播（见 `plugins/bilibili/README.md`）
- [x] GitHub 用户名：`xianhuchen-cmyk`；仓库名拟用 `angel-live-subscription`，订阅地址将为 `https://xianhuchen-cmyk.github.io/angel-live-subscription/index.json`（仓库创建并启用 Pages 后生效）
- [x] 在 GitHub 创建公开仓库 `xianhuchen-cmyk/angel-live-subscription`（2026-12-18，仓库仍为空）
- [ ] 推送本项目并启用 Pages（GitHub Actions）：推送账号须为仓库所有者 `xianhuchen-cmyk`；2026-12-18 核对发现当前连接的 GitHub 账号是 `chenxianhu`，与仓库所有者不一致，需先用所有者账号授权或改用连接账号建仓
- [x] 插件协议字段（已核对官方源码 main 与 LiveParse 内联提交）：索引根 `apiVersion/generatedAt/plugins`，插件项 `pluginId/version/zipURL/sha256/changelog`；ZIP 根目录直接放 `manifest.json` + 入口 JS，JS 设置 `globalThis.LiveParsePlugin = { apiVersion: 1, getCategories, getRooms, getPlayArgs }`。2.0.0 标签树未含插件实现源码（依赖外部 LiveParse 包），核心字段按内联提交推断兼容；新版 main 已原生支持 M3U 播放列表订阅，2.0.0 未见。
- [x] 插件 JS 宿主 HTTP API 确认：用 `Host.http.request`（无 `fetch`），房间参数键 `id/parentId/page`，播放请求头放每档 `hints`；插件已按此适配并通过离线测试
- [x] B站插件 v1.0.0 已打包：`public/index.json` + `public/plugins/bilibili-live-1.0.0.zip`（离线 mock 测试通过，真机待验）
