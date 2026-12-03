# 更新日志 / Changelog

记录 `dsh-chat-mode` 的版本变更、发布动作与后续开发计划。
格式参考 [Keep a Changelog](https://keepachangelog.com/)，版本号遵循语义化版本（major.minor.patch）。

- 预设 id 固定为 `chat`。不要改它：按钮和已有会话都按这个名字引用。
- 预设的组成（插件列表）在**新建任务时**装配，改动只影响之后创建的会话。
- 改包名或 bundle 名必须卸载重装；只改内容建议也重装一次，确保 Loader 重新读取 patch。

---

## 未发布 / Unreleased

暂无进行中的改动。

---

## 1.5.0 — 2026-12-03

Removes the embedded website chat. DeepSeek blocks non-official environments.

### 移除

- 侧栏新建行里的地球按钮，以及 `chat-web` 网页标签页、租约 webview、UA 覆盖和登录态缓存，全部删除。新建行恢复为 `[新对话] [新会话]`。

### 原因

- 官网在页面加载和登录两个环节都做环境检测，内嵌 webview 会被判定为「使用环境异常」，关闭提示后仍无法登录。换成普通 Chrome 的 User-Agent 也没有解决问题。
- 该检测是对方明确的产品策略（页面提示“建议使用官方产品”），继续对抗既不可靠也不合适。

### 替代

- 网页聊天：用系统浏览器或官方客户端。
- 省额度：DSH 内用 `deepseek-account` 的 API 路由（`ACCOUNT_QUOTA` 只在该路由出现），额度用完再手动切到付费网关，上下文不丢。

---

## 1.4.1 — 2026-12-03

Experiment: present the website guest as desktop Chrome.

### 变更

- 网页标签页的 webview 增加 `useragent` 覆盖（Windows 上的普通 Chrome UA）。官网对环境异常做检测，此改动只是尝试让页面不再被判定为内嵌环境。

### 必须说明

- 这不是绕过登录，也不能保证有效。官方明确提示“建议使用官方产品”，检测随时可能变严。
- 如果页面仍提示“使用环境异常”或无法登录，就应该撤掉这个标签页，网页聊天改用系统浏览器 / 官方客户端；DSH 内继续用「对话」（API）模式。

---

## 1.4.0 — 2026-12-03

Moves the website entry beside the New Session row and gives it a leased
webview with login persistence.

### 变更

- 「网页对话」从侧栏底部移到**新建行**：现在是 `[新对话] [新会话] [🌐]`，窄条模式下保留「新会话」图标和地球图标。
- 网页容器改为**自有 webview 标签页**（`sidebar.right.pane.tab`，kind `chat-web`）：租约取自桌面主进程的 `dshDesktop.browser`，分区由主进程发放，页面在右栏常驻；`keepMounted` 让切换标签时不重载。

### 新增

- **免登录**：页面加载完成后读取 `chat.deepseek.com` 的 `userToken`、`__appKit_userInfo`、`deepseek-device-id:chat` 三个键，存进 DSH 页面的 `localStorage`（键 `dsh-chat-mode.web-session.v1`）；下次打开时若页面未登录，就把这三个键写回并自动刷新一次。
- 会话探测与回填都做了防护：只在未登录时注入一次，避免刷新循环；读取失败或页面被改版时静默降级为正常登录。

### 已知限制

- **仅桌面端**：依赖 `globalThis.dshDesktop.browser` 这个私有桥接，Web 版没有它；缺桥接时按钮自动退化为打开官方 Browser 标签页。
- 登录态存在 DSH 页面的 `localStorage` 里，**不是**加密凭据库；同一台机器上能打开 DSH 页面的进程都读得到。个人使用可以接受，多用户机器不要用。
- 这个桥接未公开，DSH 升级可能改变租约协议；失效时表现为标签页空白，按钮仍会走回退路径。
- 读不到官方 Browser 标签页的 DOM，所以「把网页回复发给 Agent」仍未实现；目前靠复制粘贴。

---

## 1.3.0 — 2026-12-03

Adds a sidebar entry that opens the DeepSeek website chat beside the agent.

### 新增

- 侧栏底部增加「网页对话」入口（`sidebar.footer.action`）：点击在**右侧栏的 Browser 标签**里打开 `https://chat.deepseek.com`，与 Agent 会话同屏并存；窄条模式下显示为地球图标。
- 优先走 `ctx.sidebarRight.openTab('browser', …)`；没有安装右侧栏浏览器时回退到新标签页打开，不会因为缺少该服务而拖住整个插件。
- 入口把「网页对话」定位成独立通道：官网自己的登录、自己的额度、自己的会话历史，**不进入 Agent 上下文**。

### 已知限制

- 右侧栏 Browser 的分区是内存态（`dsh-sidebar-browser-<uuid>`，无 `persist:` 前缀），**重启桌面端后需要重新登录官网**。
- 该标签页的 DOM 属于别的插件，读不到内容，所以暂时没有“把网页回复发给 Agent”的按钮；目前靠复制粘贴。
- 仅桌面端可用；Web 版右侧栏是 iframe，官网会拒绝嵌入。

---

## 1.2.0 — 2026-12-03

Adds on-demand web search to the chat preset, and makes the package publishable
(unscoped name, MIT license, project metadata).

### 新增

- 预设加入 `web_search` 与 `web_fetch`（`@deepseek-ai/dsh-tool-web`，`fetch: true`，`searchTimeoutMs: 60000`）。
- 提示词限定联网时机：只有涉及最新信息、具体网址或模型不确定的事实时才搜索，通常一到两次即作答；普通问答直接回答。
- 侧栏模式菜单里的说明改为「轻对话：需要时联网搜索，不碰文件」。
- `screenshots.json` 与 `assets/screenshot-1.png`、`assets/screenshot-2.png`，供插件市场详情页展示。
- `README.md` 增加「效果 / Preview」段，GitHub 页面直接可见。
- `LICENSE`（MIT，2026 JulyFai）。

### 变更

- 包名 `@local/dsh-chat-mode` → `dsh-chat-mode`，移除 `private`，可用于 `npm publish`。
- `package.json` 增加 `repository`、`homepage`、`bugs`、`keywords`、`author`、`license`；`files` 补上 `LICENSE`。
- 同步改名的三处引用：`cordis.patch.yml` 的 Loader 行、`client.js` 的模块 id、profile 里的依赖。
- 代码仓库上线：<https://github.com/JulyFai/dsh-chat-mode>，并加上 `dsh-plugin` topic。

### 文档

- `README.md` 增加安装命令（`dsh plugin add git+…`）与仓库链接。
- `PUBLISHING.md` 记录上架流程、收录条目与 npm 注意事项。

---

## 1.1.0 — 2026-11-27

Merges the two bundles into one package and makes the metadata bilingual.

### 变更

- 合并 `chat-preset` 与 `sidebar-split` 两个独立 bundle 为一个包：一次安装、一条插件行、一个 profile 依赖。
- 双语元数据：`package.json` 描述中英并列；`locale/en.json` 与 `locale/zh.json` 各自的标题与描述按语言显示。
- `README.md` 改为中英对照。

---

## 1.0.0 — 2026-11-27

First release: a tool-free chat preset and a two-button New Session row.

### 新增

- 「对话」Agent 预设：persona + 上下文压缩（`compaction-basic`、`/compact`），不加载任何工具、不注入运行时上下文。
- 侧栏新建行拆分：通过 `sidebar.session.action` 这个 HOC 层，在原「新会话」按钮左侧渲染「新对话」，原按钮保持原样。
- 「新对话」调用 `uiWorkspace.startSession(undefined, { agentPreset: 'chat' })`。
- 侧栏收起为窄条时保持原来的单个图标按钮（窄条放不下两个）。
- 两个按钮等宽平分、高度与原生按钮一致，边框/底色/文字色沿用主题变量。

---

## 发布检查清单 / Release checklist

每次发版按这个顺序走：

1. 改代码；保持预设 id `chat` 不变。
2. 更新本文件（新增版本号段落）与 `README.md` 中受影响的行为描述。
3. 本地验证：
   - `node --check client.js index.js`
   - `locale/*.json`、`package.json` 能 `JSON.parse`
   - `cordis.patch.yml` 能被 js-yaml 解析，行 id 与 name 正确
   - 客户端契约回归：`node chat-mode-test.cjs chat-mode/client.js`
4. 插件页卸载再安装（改过包名必须；只改内容也重装一次）。
5. 升版本号，推 GitHub。
6. 市场条目已合并的话不用再提 PR：图标与截图由那个仓库的夜间构建从本仓库拉取；只有条目字段（名称、分类、描述、图标路径）变化才需要改 `data/plugins/JulyFai__dsh-chat-mode.yml`。
7. 若发布 npm：核对 `registry.npmjs.org/dsh-chat-mode` 的 `dist-tags.latest` 等于新版本，且 `dist.tarball` 能下载。

---

## 后续开发计划 / Roadmap

- [ ] **DSH 自身详情页的预览图**：加 `meta.detail` + `docs/DETAIL.md`，配一张 640×300 的图（当前回退显示 README）。
- [ ] **发布 npm**：预构建安装可跳过 `allowBuilds` 授权，市场也能按下量排序。
- [ ] **窄条入口**：侧栏收起时也提供「新对话」（例如加号的下拉或长按菜单）。
- [ ] **搜索可配置**：把「是否联网」做成设置项，或拆出「对话（纯离线）」与「对话（联网）」两个预设。
- [ ] **英文界面的预设名**：预设 `config.name` 没有本地化机制，目前两种界面都显示「对话」；需要按语言各装一份预设，或推动上游支持。
- [ ] **标题栏入口**：桌面端 macOS 标题栏里的新会话图标是否也拆成两个。
- [ ] **截图随 UI 更新**：界面改动后同步替换 `assets/screenshot-*.png`。
