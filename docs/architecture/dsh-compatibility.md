# DSH 兼容性验证

## 0.3.1：对齐 React 开发依赖（运行产物零改动）

2026-12-30 将 `react`、`react-dom` 的开发依赖从 `18.2.0` 升至宿主前端实际使用的 `19.3.1`，`@types/react` 升至 `~19.3.4`、`@types/react-dom` 升至 `^19.3.0`，并从 `peerDependencies` 移除二者，版本号升至 `0.3.1`。DSH 支持声明仍为 `^0.4.0-rc.1`。

根因：本插件此前把 `react ^18.2.0`、`react-dom ^18.2.0` 同时声明为 peer 与开发依赖，而页面运行时从不使用它们——`scripts/build.mjs` 将 `react`、`react/jsx-runtime`、`react-dom`、`react-dom/client` 全部设为 external，浏览器端由宿主 `@deepseek-ai/dsh-client-ui-react`（React `19.3.1`）经模块表统一提供。结果是类型检查与单元测试跑在 React 18 上、线上跑在 React 19 上；且 DSH 0.4 安装树内不存在独立的 `react` 包，该 peer 永远无法被满足。官方约定（`dsh-client-ui-react/README.zh.md`「插件包的依赖声明」）及 DSH 0.4.0-rc.1 自带的 `dsh-client-ui-renderer`、`-slots`、`-conversation`、`-trajectory` 四个包均为：`react`/`react-dom` 只在 `devDependencies` 声明，`peerDependencies` 仅含 `@deepseek-ai/cordis`。

| 表面 | 改动 |
| --- | --- |
| `package.json` | `peerDependencies` 删除 `react`、`react-dom`；`devDependencies` 中二者改为 `19.3.1`，`@types/react` `~19.3.4`，`@types/react-dom` `^19.3.0`；版本 `0.3.1` |
| `tests/skill-browser.client.spec.tsx` | `act` 改为从 `react` 导入（React 19 已废弃 `react-dom/test-utils` 入口） |
| 构建与注入 | `scripts/build.mjs` 的 external 列表与 `dsh.client.inject` 均未改动 |

| 检查 | 结果 |
| --- | --- |
| 依赖解析 | `npm install` 后 `npm ls --depth=0`：`react@19.3.1`、`react-dom@19.3.1`、`@types/react@19.3.4`、`@types/react-dom@19.3.0`；安装输出无 react 相关 peer 告警；`npm audit` 0 |
| 新依赖验证 | `npm run verify` 退出 0：`@types/react` 19 下类型检查通过；16 个测试文件 88 项通过（1 项跳过），首次运行在 React 19 上，无 `act` 废弃警告；Host/Client 构建通过 |
| 运行产物 | `lib/client.js` 仍仅含 `require("react")`、`require("react/jsx-runtime")` 外部引用；与 0.3.0 发布包逐文件比对，仅 `package.json`、`README.md` 不同，`lib/` 完全一致 |
| 打包 | `dsh-skill-browser-0.3.1.tgz`（35 个文件，93.8 kB），SHA256 `32c59d30a0c5f14b406949366d955967e25f0aa059d8bc151c8534a457d38f1c`；已归档到 DSH Home 本地包目录并追加 `SHA256SUMS`（21 行）、新建 `SHA256SUMS-0.3.1` |
| 安装 | 经 `plugin_manager.install_bundle` 装入稳定 `web` profile，返回 `application: applied`、`enabled: true`、版本 `0.3.1`；安装副本与 tgz 逐文件一致；安装过程顺带移除了 profile `node_modules` 中遗留的两个悬空符号链接 `react`、`react-dom`（9 月 8 日指向已不存在的 DSH React 18） |
| peer 告警归因 | 安装日志仍有 `[WARN] Issues with peer dependencies`；`pnpm peers check` 显示来源为 profile 内其他 bundle（`@deepseek-ai/cordis ~4.3.0` 由 DSH 安装树提供而不在 profile 内，以及第三方 `ds-bot`、`dsh-context` 的缺失/冲突 peer），与本插件的 React 声明无关 |
| HTTP | 运行中宿主（`0.4.0-rc.1`）：`catalog?sessionId=…` 200（42 个技能）、`detail?sessionId=…&name=agent-browser` 200、跨来源（`Origin: http://evil.example`）403、SSE `/events` 200 且首帧 `: connected`；缺少 `sessionId` 返回 400 `request/invalid-session` |
| 真实界面 | 浏览器打开 `http://127.0.0.1:3080`，点击侧边栏“技能面板”后渲染 `qx-sb-page`、标题、上下文行“共 42 个技能”、搜索框、筛选标签与技能卡片；控制台无本插件的错误（现有 404 来自 `experimental-inspector`、`dsh-pet` 等其他插件） |
| 回退 | `0.3.0`、`0.2.0`、`0.1.17` tgz 保留；`0.3.0` 与 `0.3.1` 的 `lib/` 相同，回退无运行时差异 |

`README.md` 的安装链接、版本变量与版本说明已同步到 `0.3.1`。插件功能仍为只读浏览，未引入写入面。

## 0.3.0：适配 DSH 0.4.0-rc.1（第二次跨大版本适配，源码零改动）

2026-12-29 将 DSH 支持声明从 `^0.3.0-rc.2` 改为 `^0.4.0-rc.1`，peer、开发与运行依赖精确对齐到 `0.4.0-rc.1`，Cordis 由 `4.2.0` 升至 `4.3.0`（peer `~4.3.0`），版本号升至 `0.3.0`。本机 `@deepseek-ai/dsh` 为 `0.4.0-rc.1`，Node `24.24.0`。

根因：`^0.3.0-rc.2` 等价于 `>=0.3.0-rc.2 <0.4.0`，把整个 0.4 系列排除在外；DSH 升级后 `plugin_manager` 以 `incompatible-version` 拒绝加载 0.2.0，面板随之消失。本次与 0.2.0 不同：`dsh-doc` 参考资料未提供 0.4 的逐条升级条目，因此直接对照 `0.4.0-rc.1` 安装内的类型声明逐项核对插件用到的全部契约，结果全部未变，业务源码零改动。

| 表面 | 0.4.0-rc.1 实际契约（安装内类型声明） | 处理 |
| --- | --- | --- |
| WebServer 路由准入 | `WebAuthPolicy = 'anonymous' \| 'required' \| 'deny'`，`WebRoute.auth?: WebAuthenticationRule`，`register(route)` | 未变，三条路由继续显式 `auth: 'anonymous'` |
| 路径与展示 | `dshHomePath(...segments)`、`dshHomeDisplay(resolvedHome)` | 未变 |
| Client 包形态 | 各 client 包 `exports` 含 `./client`；`locale.register(ns, dicts)` 双参形式、`Translate`、`LocaleDictOf` 均保留 | 未变，导入路径仍为 `<包名>/client` |
| Slot 声明 | `main`：`kind: 'keyed'`、`scope: 'root'`；`sidebar.panellist`：`kind: 'list'`、`scope: 'root'`；`PanelIcon` 仍向 slot 传 `size` | 未变 |
| Cordis 类型 | 4.3.0 的 `Context.logger`、`inject?: Inject`、`effect` 签名 | 未变，`ReturnType<typeof setTimeout>` 仍通过类型检查 |
| React | 宿主前端自 `0.3.0-rc.2` 起使用 React `^19.3.1`；本插件 peer 仍为 `react ^18.2.0` | 既有偏差，运行正常，本次不纳入（按用户决定）；已在 0.3.1 对齐（见上节） |

| 检查 | 结果 |
| --- | --- |
| 修改前基线 | `npm ci` 后 `npm run verify` 退出 0：类型检查、16 个测试文件 88 项通过（1 项跳过）、Host/Client 构建通过 |
| 新依赖验证 | `npm install` 后 `npm run verify` 退出 0（88 项通过 / 1 跳过 / 构建通过）；`npm ls --depth=0` 无缺失/冲突，解析为 `cordis@4.3.0` 与 5 个 `@deepseek-ai/dsh-*` 包 `0.4.0-rc.1` |
| 兼容声明 | `engines.dsh` 与 `dsh.engines.dsh` 均为 `^0.4.0-rc.1`；`peerDependencies` 6 个 DSH 包为 `0.4.0-rc.1`、`@deepseek-ai/cordis` 为 `~4.3.0`；`devDependencies` 为 `cordis 4.3.0` + 5 个 DSH 包 `0.4.0-rc.1`；运行依赖 `dsh-home-paths 0.4.0-rc.1` |
| 打包 | `dsh-skill-browser-0.3.0.tgz`（35 个文件，93.5 kB），SHA256 `4141f06b70c8c52d14d6002adcb3e44abfc4485ec7e4cce875a74fadc6fb3772`；已归档到 DSH Home 本地包目录并追加 `SHA256SUMS`、新建 `SHA256SUMS-0.3.0` |
| 安装 | 经 `plugin_manager.install_bundle` 装入稳定 `web` profile，返回 `application: applied`、`enabled: true`；`list_bundles` 显示版本 `0.3.0`、来源固定为 `file:.../dsh-skill-browser-0.3.0.tgz`，`incompatible-version` 记录消失，产出 `qx-skill-browser` 行；宿主侧路由随安装动态生效，无需重启 |
| HTTP | 运行中宿主（`0.4.0-rc.1`）：`catalog?sessionId=…` 200（42 个技能）、`detail?sessionId=…&name=agent-browser` 200、跨来源（`Origin: http://evil.example`）403、SSE `/events` 200 且首帧 `: connected`；缺少 `sessionId` 时返回插件自身的 400 `request/invalid-session`（既有校验，`src/host/routes.ts`） |
| 真实界面 | 浏览器打开 `http://127.0.0.1:3080`，左侧栏出现“技能面板”，点击后面板渲染“共 42 个技能”、筛选标签与技能卡片；点击 `agent-browser` 卡片弹出详情（概览/触发方式/输入/输出/原文页签、路径与来源） |
| 安全边界 | 跨来源请求仍被 403 拒绝；匿名路由仍经 `webserver/authorize` 栅栏，插件自身的回环/同源校验与 `sessionId` 必填校验保留 |
| 回退 | `0.2.0`、`0.1.17` tgz 保留；回退需同时确认目标 DSH 版本在其兼容范围内（`0.2.0` 仅支持 `^0.3.0-rc.2`） |

`README.md` 的兼容徽章、环境要求与安装说明已同步到 `0.4.x` 与 `v0.3.0`。插件功能仍为只读浏览，未引入写入面。

## 0.2.0：适配 DSH 0.3.0-rc.2（首次跨大版本适配）

2026-12-15 将 DSH 支持声明从 `>=0.2.1-rc.4 <0.3.0-0` 改为 `^0.3.0-rc.2`，peer、开发与运行依赖精确对齐到 `0.3.0-rc.2`，Cordis 由 `4.0.5` 升至 `4.2.0`（peer `~4.2.0`），版本号升至 `0.2.0`。本机 `@deepseek-ai/dsh` 为 `0.3.0-rc.2`。

根因：原上限 `<0.3.0-0` 把整个 0.3 系列排除在外，`plugin_manager` 以 `incompatible-version` 拒绝加载 0.1.17，面板随之消失。除声明外，本次有两处真实断裂与一处高风险点，均按官方升级指南核对源码后修改：

| 表面 | 官方指南 | 处理 |
| --- | --- | --- |
| WebServer 路由准入 | `v0.2.2-rc.2/connection-page-peer`：路由 `auth` 新增 `anonymous \| required \| deny`，省略时为 `required` | 三条路由改为显式 `auth: 'anonymous'`（`src/index.ts`）；实测源码 `authPolicy(auth) = auth ?? 'required'`，不声明即拒绝 |
| Client 包形态 | `v0.2.3-alpha.2/client-packages-dynamic-plugins`：ui-slots 等改为 `immediately` 动态包，推荐 `<包名>/client` | `Translate`、`LocaleDictOf` 导入与 `declare module` 扩展改指 `@deepseek-ai/dsh-client-ui-slots/client` |
| 构建预设 | 同上 | 用 `0.3.0-rc.2` 依赖重新构建，避免旧预设产物依赖已收缩的“未重新构建插件”兼容承诺 |
| Cordis 计时器 | `v0.2.1-alpha.2/cordis-timer-wrappers`：`setTimeout` 的 TS 返回类型改为 `void` | `ReturnType<typeof setTimeout>` 在 4.2.0 类型下仍可通过类型检查，未修改 |
| Node 运行时 | `v0.2.3-alpha.1/node-24-22-3`：DSH 要求 `^24.22.3 \|\| >=26.13.1` | 适配时本机为 `24.14.0`，低于门槛但功能正常；随后升级至 `24.24.0` 并复测通过（见下表 Node 升级行） |

已排除的候选（本插件不涉及对应表面）：`theme-standard-prop`、`responsive-standard-props`、`session-panel-indicators`、`session-panel-entries`、`session-panel-activities-api`、`chat-node-presentation-hook`、`settings-section-plugins-page`、`client-hmr-plugin-events-stream`、`cordis-emit-error-isolation`、`cordis-loader-entry-validation`。`dshHostPath`、`dshHomeDisplay`、`WebRoute`、`locale.register` / `bind`、`main` / `sidebar.panellist` 两个 root slot 的实际契约均未变。

| 检查 | 结果 |
| --- | --- |
| 修改前基线 | 类型检查、16 个测试文件 88 项通过（1 项跳过）、Host/Client 构建通过 |
| 新依赖验证 | `npm run verify` 全绿；对齐后的 `npm ls --depth=0` 无缺失/冲突 |
| 兼容声明 | `engines.dsh` 与 `dsh.engines.dsh` 均为 `^0.3.0-rc.2`；`dsh.client.inject` 三项均为裸包名且 `peerDependencies === devDependencies` |
| 打包 | `dsh-skill-browser-0.2.0.tgz`（35 个文件），SHA256 `3803d4428ceb06d1c6141d208e97c62d909d08d356e7589952a73720c73ceef7`；已归档到 DSH Home 本地包目录并写入 `SHA256SUMS` / `SHA256SUMS-0.2.0` |
| 安装 | 经 `plugin_manager.install_bundle` 装入稳定 `web` profile，返回 `application: applied`；bundle 的 `incompatible` 记录消失、`enabled: true` 且产出 `qx-skill-browser` 行，依赖固定为 `file:.../dsh-skill-browser-0.2.0.tgz` |
| HTTP | 运行中宿主（`0.3.0-rc.2`）：`catalog` 200（43 个技能）、`detail` 200、跨来源 403、SSE `/events` 200 且首帧 `: connected` |
| 真实界面 | 浏览器打开 `http://127.0.0.1:3080`，左侧栏出现“技能面板”，点击后面板渲染并显示 43 个技能 |
| 安全边界 | 匿名路由仍经 `ctx.bail('webserver/authorize')`：`dsh-client-connection` 先校验 Host/Origin 栅栏，匿名策略只跳过 Peer 认证；插件自身的回环/同源校验保留为第二道 |
| 回退 | `0.1.17` 及更早 tgz 保留；回退需同时确认目标 DSH 版本在其兼容范围内 |
| 测试加固 | `tests/host-lifecycle.spec.ts` 新增断言：三条路由的 `auth` 均为 `anonymous`，防止默认值回归 |
| Node 升级 | 2026-12-15 由 `24.14.0` 升到 `24.24.0`（`C:\Program Files\nodejs`，npm 随之由 `11.9.0` 升至 `11.21.3`），满足 DSH 的 `^24.22.3`；升级后复测 `npm run verify` 全绿（88 项通过 / 1 跳过 / 构建通过）、插件三接口与 SSE 正常、12 个全局包完好 |

`README.md` 的兼容徽章、环境要求与安装说明已随发布提交同步到 `0.3.x` 与 `v0.2.0`。插件功能仍为只读浏览，未引入写入面。

## 0.1.11：适配 DSH 0.2.1-rc.4（兼容范围化）

2026-10-28 将 DSH 支持声明从精确 `0.2.1-rc.3` 改为范围 `>=0.2.1-rc.4 <0.3.0-0`，并把 peer、开发与运行依赖精确对齐到 `0.2.1-rc.4`（Cordis 保持 `4.0.5`），业务源码零改动。

根因：DSH 启动门禁读取插件**顶层** `engines.dsh` 的 SemVer range（声明后忽略 DSH peer 范围）；`0.2.1-rc.3` 这样的精确字符串只等于自身，因此本机升级到 `0.2.1-rc.4` 后 0.1.10 被拒绝加载，升级守卫关闭了它的 bundle。官方设计支持范围声明，本次同时把 0.2.x 的后续版本纳入兼容范围；上限用 `<0.3.0-0` 而非 `<0.3.0`，因为预发布也参与匹配，`0.3.0-alpha.*` 会被 `<0.3.0` 放行。0.3 起仍须复测并更新范围；devDependencies 继续精确固定已测版本，保证构建可复现。

| 检查 | 结果 |
| --- | --- |
| 门禁预检 | 用本机 `@deepseek-ai/dsh-app-boot` 的 `evaluatePluginCompatibility` 实测：rc.4 下精确 rc.3 拒绝；`>=0.2.1-rc.4 <0.3.0-0`、精确 rc.4 通过 |
| API 对比 | `dsh-host-webserver`、`dsh-home-paths`、`dsh-client-locale`、`dsh-client-ui-renderer`、`dsh-client-ui-slots` 的 rc.4 类型声明与 rc.3 一致；`dsh-client-ui-conversation` 仅 locales 类型有差异，且本插件对该包仅为 `import type` |
| 新依赖验证 | 类型检查、84 项测试通过（1 项跳过）与 Host/Client 生产构建通过 |
| 打包 | `dsh-skill-browser-0.1.11.tgz` 共 30 个文件，SHA256 `e24af29a6b027b2c86509ea5af260ca1989c133b5ff9d1bef450080cc2cb1e0b`；`SHA256SUMS` 与 `SHA256SUMS-0.1.11` 已更新 |
| 隔离安装 | 临时 DSH Home 的 `web` profile（base + web-app + 0.1.11 tgz）安装成功，运行时为 `0.2.1-rc.4`；`--dump-config`（1234 行）含 `dsh-skill-browser` 层且无 `incompatible` |
| HTTP | 目录 200（空技能目录，revision 0）；缺失技能 404；非法技能名 400；缺少 sessionId 400；跨来源 403；非 GET 405 |
| SSE | `/api/dsh-skill-browser/events` 返回 200，首行为 `: connected` |
| 客户端注册 | 启动页 `__DSH_BOOT__` 含 `dsh-skill-browser/client.js`，`release.version` 为 `0.2.1-rc.4` |
| 稳定安装 | 0.1.11 tgz 安装到稳定 `web` profile；安装后 `dsh.profile.bundles` 仍保留“已关闭”状态，按 0.1.10 的先例备份后手工恢复 `dsh-skill-browser`；`--dump-config`（1668 行）含插件层、无 `incompatible`；运行中宿主经 HMR 重载后插件目录端点返回 200 |
| 守卫状态 | 清理 `~/.dsh/upgrade-guard/disabled.json` 中 0.1.10 的关闭记录，避免后续守卫仍按“已关闭”处理 |
| 真实界面 | 用户确认通过：刷新页面后标题栏“技能”入口与浏览器功能正常（2026-10-28） |

## 0.1.10：适配 DSH 0.2.1-rc.3

2026-10-26 将支持声明、开发依赖、运行依赖及 peer 依赖中的 DSH 包统一更新至 `0.2.1-rc.3`，Cordis 保持 `4.0.5`。本机 `@deepseek-ai/dsh` 已于同日升级至 `0.2.1-rc.3`；`0.1.9` 的 `engines.dsh: 0.2.1-rc.2` 声明导致 profile 启动时拒绝加载该插件（插件安装日志提示 `incompatible`、`compatibility.json` 无豁免、`--dump-config` 中不出现插件层），因此本次为必要性升级。官方新版仍保留本插件使用的标题栏 utilities 插槽、语言注册、Web 路由及 DSH Home 路径接口。

| 检查 | 结果 |
| --- | --- |
| API 对比 | `dsh-host-webserver`、`dsh-home-paths`、`dsh-client-ui-renderer`、`dsh-client-locale` 与 rc.2 内容一致；仅 `dsh-client-ui-conversation` 新增 View 标签「更多」菜单的插槽与类型，本插件使用的 `conversation.session.header.utilities` 未变；相关包均为 `import type`，业务源码零改动 |
| 新依赖验证 | 类型检查、83 项测试通过（1 项跳过）与 Host/Client 生产构建通过 |
| 依赖审计 | `npm audit fix` 后剩 2 项 moderate，均来自 devDependencies 的 `vitest@4.1.11`（修复需 `vitest@4.1.12`，超出本次适配范围），不进入发布包 |
| 隔离安装 | 临时 DSH Home 的 `web` profile（base + web-app + 0.1.10 tgz）安装成功，运行时为 `0.2.1-rc.3`；`--dump-config` 含 `dsh-skill-browser` 层且无 `incompatible` 记录 |
| HTTP | 目录 200（含测试技能）；详情 200、缺失技能 404、非法技能名 400；缺少 sessionId 400；非 GET 405；跨来源 403 |
| SSE | `/api/dsh-skill-browser/events` 返回 200，首行为 `: connected`；新增临时技能后收到 `event: catalog`，目录 revision 由 0 变为 1 |
| 客户端注册 | 启动页 `__DSH_BOOT__` 含 `dsh-skill-browser/client.js`，`release.version` 为 `0.2.1-rc.3` |
| 稳定安装 | 0.1.10 tgz 安装到稳定 `web` profile；安装后发现 profile `dsh.profile.bundles` 缺少该插件项（历史遗留移除），已在备份原文件后恢复，`--dump-config` 含插件层且无 `incompatible`；安装副本与 tgz 逐文件一致（30/30）；旧 0.1.9 tgz 保留可回退 |
| 真实界面 | 用户确认通过：2026-10-27 重启稳定 DSH Web 后标题栏「技能」入口与浏览器功能正常 |

## 0.1.9：适配 DSH 0.2.1-rc.2

2026-10-17 将支持声明、开发依赖、运行依赖及 peer 依赖中的 DSH 包统一更新至 `0.2.1-rc.2`，Cordis 更新至 `4.0.5`。官方新版仍保留本插件使用的标题栏 utilities 插槽、语言注册、Web 路由及 DSH Home 路径接口，业务代码无需修改。本机 `@deepseek-ai/dsh` 已升级至 `0.2.1-rc.2`。

| 检查 | 结果 |
| --- | --- |
| 修改前基线 | 83 项测试通过、1 项跳过，类型检查和构建通过 |
| 新依赖验证 | 83 项测试通过、1 项跳过，类型检查和构建通过；npm 审计 0 漏洞；业务源码零改动 |
| slots 包位置变化 | `@deepseek-ai/dsh-client-ui-slots` 已不在 DSH 0.2.1-rc.2 主包内，但 npm 仍发布 `0.2.1-rc.2`，且继续导出本插件使用的 `Translate` / `LocaleDictOf`；本插件对该包及 renderer、locale、conversation 均为 `import type`，无运行时引用，运行时只依赖 `dsh-home-paths` |
| 依赖对齐 | `@deepseek-ai/dsh-home-paths` 由 `0.2.0-rc.1` 对齐至 `0.2.1-rc.2`（本次唯一随插件依赖变更的包）。profile 内原另有 `@deepseek-ai/cordis@4.0.1`、`@deepseek-ai/schemastery@3.18.4`、`schemastery@3.18.0` 副本，`pnpm why` 显示无包依赖 cordis，属历史残留；经用户确认后删除 profile 私有的 cordis 副本，解析回落至共享层 `4.0.5`（`profiles/node_modules` 经符号链接指向 DSH 宿主），删除后 `--dump-config` 仍为 1483 行且无 `incompatible` 记录。本插件对 cordis 仅有 `import type`，无运行时引用；第三方 `@linxin666/*` 插件存在运行时 cordis 引用，现已与宿主同版本 |
| 隔离安装 | 未执行；本次按用户要求直接安装到稳定 `web` profile，运行态验证直接在该 profile 上进行 |
| 真实界面 | 用户确认通过：刷新稳定 web 后标题栏「技能」入口可见并可正常打开 |

2026-10-18 在正在运行的稳定 `web`（DSH `0.2.1-rc.2`，进程启动于 12:08）上完成运行态复核：`catalog` 返回 200 且 `revision` 为 2，38 个技能与 DSH Home `skills` 目录逐项一致；`detail` 对有效技能返回 200、缺失技能 404、非法技能名 400；`events` 返回 200 且首行为 `: connected`；跨来源请求 403、非 GET 405，均在源码契约内。profile 内安装副本与 `dsh-skill-browser-0.1.9.tgz` 逐字节一致，tgz 的 SHA256 与 `SHA256SUMS` 一致。DSH Web 自 0.2.1-rc.2 起对首页启用令牌鉴权（`GET /` 返回 401，需 `dsh web` 启动时打印的带 token 链接），不影响插件端点。

审计说明：升级依赖后 `npm audit` 曾出现 3 项 high（`undici`、`source-map-js` 来自 devDependencies 的 jsdom/vitest，`compression` 来自 DSH 官方包 `dsh-host-webserver`）；执行 `npm audit fix` 后归零，均不进入发布包（`files` 仅含 `lib`、`cordis.patch.yml`、`README.md`、`LICENSE`）。

## 0.1.8：适配 DSH 0.2.0-rc.1

2026-09-28 将支持声明、开发依赖、运行依赖及 peer 依赖中的 DSH 包统一更新至 `0.2.0-rc.1`，Cordis 保持 `4.0.4`。官方新版仍保留本插件使用的标题栏 utilities 插槽、语言注册、Web 路由及 DSH Home 路径接口，业务代码无需修改。本机 `@deepseek-ai/dsh` 已升级至 `0.2.0-rc.1`。

| 检查 | 结果 |
| --- | --- |
| 修改前基线 | 83 项测试通过、1 项跳过，类型检查和构建通过 |
| 新依赖验证 | 83 项测试通过、1 项跳过，类型检查和构建通过；npm 审计 0 漏洞；业务源码零改动 |
| 隔离安装 | 临时 DSH Home 的 web-verify（base + web-app + 本插件）使用 0.1.8 tgz 安装，不依赖源码 link；未出现 `incompatible-version` 拒绝，DSH 0.2.0-rc.1 启动成功 |
| HTTP | 目录与详情返回 200（缺失技能 404），跨来源请求返回 403 |
| 目录刷新 | 启动时已有技能目录后新增临时技能，revision 从 0 变为 1，列表从 3 项变为 4 项 |
| SSE | `/api/dsh-skill-browser/events` 返回 200 并输出 `: connected` |
| 真实界面 | 用户确认通过：稳定 web 重启后标题栏入口、搜索、筛选、详情正常 |

安装工具曾在临时 profile 写入 `minimumReleaseAgeExclude`；已移除该例外并启用 `minimumReleaseAgeStrict`，未修改日常 `web` profile 的安全配置。

已按用户要求将 0.1.8 tgz 安装到稳定 `web` profile：安装成功、未出现 `incompatible-version` 拒绝，核验安装版本为 0.1.8、声明支持 DSH 0.2.0-rc.1，`--dump-config` 含 `qx-skill-browser`。0.1.7 及更早 tgz 仍保留在 DSH Home 本地归档目录中以便回退。稳定环境重启 DSH Web 后，用户确认界面运行正常。

## 0.1.7：适配 DSH 0.1.7-rc.1

2026-09-24 将支持声明、开发依赖、运行依赖及 peer 依赖中的 DSH 包统一更新至 `0.1.7-rc.1`，Cordis 更新至 `4.0.4`。根因是 DSH 0.1.7 起在安装与 profile 启动时强制校验 `@deepseek-ai/dsh*` peer 范围与运行时版本是否匹配，不匹配且无精确豁免时以 `incompatible-version` 拒绝加载；本插件此前精确钉在 `0.1.5-rc.1`，因此无法在新版 DSH 上加载。官方新版仍保留本插件使用的标题栏 utilities 插槽、语言注册、Web 路由及 DSH Home 路径接口，业务代码无需修改。另在 `package.json` 顶层补充官方 schema 位置的 `engines.dsh` 声明。

| 检查 | 结果 |
| --- | --- |
| 修改前基线 | 83 项测试通过、1 项跳过，类型检查和构建通过 |
| 新依赖验证 | 83 项测试通过、1 项跳过，类型检查和构建通过；npm 审计 0 漏洞；业务源码零改动 |
| 隔离安装 | 临时 DSH Home 的 web-verify（base + web-app + 本插件）使用 0.1.7 tgz 安装，不依赖源码 link；未出现 `incompatible-version` 拒绝，DSH 0.1.7-rc.1 启动成功 |
| HTTP | 目录与详情返回 200，跨来源请求返回 403 |
| 目录刷新 | 新增临时技能后目录 revision 从 0 变为 1，列表从 1 项变为 2 项 |
| SSE | `/api/dsh-skill-browser/events` 返回 200 并输出 `: connected` |
| 真实界面 | 用户确认通过：稳定 web 重启后标题栏入口、搜索、筛选、详情正常 |

安装工具仍会自动在临时 profile 写入 `minimumReleaseAgeExclude`；已移除这些例外并启用 `minimumReleaseAgeStrict`，未修改日常 profile 的安全配置。

已按用户要求将 0.1.7 tgz 安装到稳定 `web` profile：安装成功、未出现 `incompatible-version` 拒绝，核验安装版本为 0.1.7、声明支持 DSH 0.1.7-rc.1，`--dump-config` 含 `qx-skill-browser`。0.1.6 及更早 tgz 仍保留在 DSH Home 本地归档目录中以便回退。稳定环境重启 DSH Web 后，用户确认界面运行正常。

## 0.1.6：适配 DSH 0.1.5-rc.1

2026-09-10 将支持声明、开发依赖及 peer 依赖中的 DSH 包统一更新至 `0.1.5-rc.1`，Cordis 保持 `4.0.2`。官方新版保留本插件使用的标题栏 utilities 插槽、语言注册、Web 路由及 DSH Home 路径接口，无需修改业务代码。README 补齐其他电脑首次安装及后续更新步骤。

| 检查 | 结果 |
| --- | --- |
| 修改前基线 | 83 项测试通过、1 项跳过，类型检查和构建通过 |
| 新依赖验证 | 83 项测试通过、1 项跳过，类型检查和构建通过；npm 审计 0 漏洞 |
| 隔离安装 | 临时 DSH Home 的 web-dev 使用 0.1.6 tgz 安装，不依赖源码 link，DSH 0.1.5-rc.1 启动成功 |
| HTTP | 目录与详情返回 200，跨来源请求返回 403 |
| 真实界面 | 标题栏入口、搜索、清空筛选、PDF 筛选及原始技能详情通过 |
| SSE | 打开的技能列表在新增临时 pdf 技能后自动从 1 项刷新至 2 项 |

已按用户要求将 DSH Home 本地归档目录中的 0.1.6 tgz 安装到稳定 web profile，核验安装版本为 0.1.6、声明支持 DSH 0.1.5-rc.1，并保留旧版本归档。安装成功，仍有 peer 依赖告警；稳定环境重启后的运行情况尚未验证。

安装工具曾自动在临时 profile 写入 minimumReleaseAgeExclude；已移除这些例外并启用 minimumReleaseAgeStrict，未修改日常 profile 的安全配置。以下为上一版历史记录。

## 0.1.5：目标与改动

插件 0.1.5 面向 DSH `0.1.2-rc.1`，Cordis `4.0.2`。

- 客户端改为注入 `@deepseek-ai/dsh-client-ui-renderer`，显式加载其 Context 类型扩展。
- 保留实际使用的 locale、conversation、slots、host-webserver 和 home-paths 依赖。
- 移除未使用的 agent、agent-presets、scope、session、session-query、skill 直接依赖，以及强制旧版传递依赖的 overrides。
- DSH 版本保持精确声明；未验证的版本不纳入兼容范围。

## 2026-09-09 至 2026-09-10 验证记录

环境为 Windows、Node.js `24.14.0`、DSH `0.1.2-rc.1`。

| 检查 | 结果 |
| --- | --- |
| 旧依赖基线 | 82 项测试通过，1 项跳过；类型检查与构建通过 |
| 新依赖验证 | 83 项测试通过，1 项跳过；类型检查与构建通过 |
| npm 依赖 | 无缺失依赖，审计 0 漏洞；依赖总数由 264 降至 135 |
| 官方接口审计 | WebRoute/register、locale.register、标题栏插槽、模块加载封装、home-paths 兼容 |
| 隔离 DSH 启动 | 临时 DSH Home 下 web-dev profile 仅加载官方 base、web-app 和本插件，启动成功 |
| 真实 HTTP | 测试技能的目录、详情均返回 200；跨来源目录请求返回 403 |
| 浏览器 | 真实会话标题栏入口、列表、PDF 输出筛选、原始技能详情均通过 |
| SSE 自动刷新 | 在临时 DSH Home 新增 pdf 测试技能后，打开的列表自动从 1 项变为 2 项 |
| 用户补测 | 搜索、清空筛选、关闭和重新打开均由用户确认正常 |
| 本地安装包 | 通过 npm pack 生成 0.1.5 tgz，使用 dsh plugin 安装到另一个临时 web-dev profile；不依赖源码 link，启动成功且目录接口返回 200 |

## 环境限制与发布门槛

原有 web-dev profile 中第三方 UI 插件引用新版已不存在的 `settingsNamespace`、`installSettingsSection`，agent-teams 调用不存在的 `registerContinuableSetup`，导致整个 profile 启动失败。这些第三方插件未在本次修改范围内。

隔离验证使用官方网页目录选择器：禁用 directory-picker 自动选择条目，插入 host-directory-picker-browse 与 client-ui-directory-picker-browse 配套条目。用户选择工作区后，执行本地 `/goal` 查询即可进入真实会话并显示标题栏，无需配置 API Key 或调用模型。此前工作区选择阻塞已解除，真实页面验收已完成。

验证完成后，已按用户要求将 DSH Home 本地归档目录中的 0.1.5 安装包安装到稳定 `web` profile，并确认安装版本及归档路径。安装成功，但 peer 依赖检查仍有告警；稳定 profile 重启后的运行情况尚未验证。

本次未修改供应链安全策略或用户技能文件。临时验证技能仅位于临时 DSH Home。
