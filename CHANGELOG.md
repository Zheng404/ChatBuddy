# Changelog

All notable changes to this project will be documented in this file.

The format is based on Keep a Changelog, but kept intentionally simple for this project.

## [Unreleased]

## [0.4.0] - 2026-12-02

### English

#### Added

- `webviewPureScripts.ts`: single-source pure frontend functions (`messageDigest`, MCP clone/signature helpers) injected into webviews and directly tested via `node:vm` — first unit tests covering WebView frontend logic.
- Multi-panel generation isolation test (panel owning the generation vs. others).
- Regression tests: LRU eviction safety for session storage (8 cases), `shiftEnter` round-trip (sanitizer + legacy migration + structured persist), LRUCache unit tests incl. eviction guard, `escapeHtml`/`escapeHtmlAttr` incl. host/frontend parity via `node:vm`, settings persist failure propagation, persist retry success path.
- Missing i18n keys for settings dropdown placeholders (`selectLanguagePlaceholder` etc.) and CustomSelect internals (placeholder/search/empty), fixing English-only fallbacks.
- WebView lazy loading: Mermaid (~28KB) and KaTeX (~288KB) libraries load on-demand only when content contains diagrams or math formulas.
- CI coverage gate via Node.js native `--experimental-test-coverage` (40% lines, 40% functions, 30% branches threshold).
- LRUCache utility class for efficient memory management.
- Stream delta push: send incremental updates instead of full state for better streaming performance.
- Lazy image loading: hydrate images on demand instead of at load time.
- Inverted search index for session content: O(n·m) → O(1) lookup.
- 4 Architecture Decision Records (Compass storage, WebView templates, Test runner, Layered architecture).
- Benchmark suite for state clone, search, and utils (`npm run benchmark`).
- `getState(deep)` parameter and `getStateShallow()` for read-only access with 90-95% allocation reduction.
- BaseSidebarViewProvider abstract base class with ready handshake and state push.
- Custom in-webview context menu component.
- Inline search box component for sidebar views.
- Tree list component for sidebar views.

#### Changed

- Refactored all remaining complexity hotspots below the ESLint limit (all `complexity` exemptions removed): `handleSettingsMessage` 60→<10 and `routeChatControllerWebviewMessage` 53→<10 via type-safe dispatch tables (mapped-type exhaustiveness checked at compile time); `sanitizeAssistant` 47→<30 via 4 extracted field normalizers; `validateSnapshot` 43→<20 via sub-validators; `resolveModelBindingConfig` 41→<15 via a shared `clampGenerationParams` helper (also DRYs up `resolveProviderConfig`).
- Settings center `syncState` now skips the full `renderAll()` (20 render functions) when the pushed state signature is unchanged, preventing redundant DOM rebuilds and input-focus loss.
- Extracted `TemplateStateService` from `ChatStateRepository` (1105→1046 lines), matching the existing domain-service pattern.
- ESLint rules raised from `warn` to `error` (`no-explicit-any`, `no-unused-vars`, type-aware rules, `complexity`/`max-depth`); fixed or explicitly justified all 177 warnings to reach zero (`vscodeAdapter.ts` boundary has a documented file-level exemption).
- Raised CI coverage gate from 40/40/30 to 70/55/70 (lines/functions/branches).
- Deduplicated frontend `escapeHtml` and `showToast` implementations: sidebar now reuses `getHtmlEscaperScript()`/`getToastScript()` (single source of truth).
- Split session export helpers out of `extension/shared.ts` into `extension/sessionExport.ts` (SRP).
- Tightened `localResourceRoots` to `[]` for settings center and assistant editor panels (all resources inlined; matches the chat panel's restriction philosophy).
- `generateLocaleAwareManifest.cjs` skips writing when package.json content is unchanged (idempotent, no mtime/diff noise).
- Removed dead code: `sessionStoreLegacy.ts`, `schemas.ts` (zod was its only consumer — dependency removed), `trackDeleted*` callbacks (never wired), unused modal compat helpers (`createCompatShow*`, `FallbackModalService`).
- Localized previously hardcoded UI strings: CustomSelect placeholder/search/empty state, MCP group picker placeholder, chat search/attach button titles.
- Docs synced to code reality (sidebar has a single WebviewViewProvider with main/recycleBin modes, no `sidebarViewSessions/Settings` files, `RuntimeStrings` is a `Record<string, string>` alias, no `test/integration/` dir): `AGENTS.md`, `ARCHITECTURE.md`, `WEBVIEW_PROTOCOL.md`, `CONTRIBUTING.md`, `DEVELOPMENT.md`.
- **BREAKING**: Removed cross-IDE shared storage sync feature. Extension now uses default VS Code globalStorage exclusively. SQLite migration support retained until v0.5.0.
- **BREAKING**: Removed backup encryption feature (AES-256-GCM) to simplify backup pipeline.
- Request timeout default changed from 300s to unlimited (no timeout). Added "No Limit" option to the timeout settings dropdown.
- Migrated ESLint to v9 flat config.
- Reorganized test directory into modular structure (unit/chat/, unit/provider/, etc.).
- Upgraded dependencies: katex 0.17.0, mermaid 11.15.0, typescript 5.8.0. Removed the unused `zod` dependency (its only schema was never wired into validation).
- Converted mammoth and JSZip to dynamic imports to reduce activation memory.
- Refactored `sendMessage()` from 417 lines into 10 focused private methods.
- Replaced 29 unsafe `innerHTML` assignments with `textContent`/DOM API.
- Added `warn()` logging to 67 empty catch blocks across 22 files.
- Implemented LRU cache for session messages (MAX_SESSIONS_IN_MEMORY = 50).
- Switched read-only callers to shallow clone (90-95% allocation reduction).
- Migrated all sidebar views (settings, assistants, recycle bin, sessions) from native TreeView to WebviewViewProvider.
- Replaced native `view/item/context` context menus with custom in-webview context menus.
- Unified command handlers to an id-based signature invoked via `{type:'invokeCommand', command, args}`.
- Extracted `HttpError`/`ensureSuccess`/`toErrorMessage` into `providerClientErrors.ts`, eliminating the circular dependency and duplicate definitions between `providerClient.ts` and `providerClientModelFetchers.ts`. Unified error-response truncation length (160 → 500 via `PROVIDER_LIMITS`).
- Replaced the broken `c8` coverage tool with Node.js native `--experimental-test-coverage`; removed `c8` from devDependencies.
- Removed dead code: `parseProviderApiKeysStore`, `parsePersistedStateLiteStore` (stateHelpers.ts), `capabilityLabelSuffix` (modelCatalog.ts), and the entire `utils/guard.ts` module (`isString`/`isObject`/`isNumber`/`isBoolean`/`isNonEmptyArray` — 0 business usage).
- Extracted `truncateFileContent()` static helper in `ChatController`, eliminating duplicated size/line truncation logic between document-parsing and plain-text file paths in `selectFiles`.
- Introduced `postMessageSafely()` helper in `utils/error.ts`; replaced 10 repetitive `.then(undefined, () => {})` webview postMessage swallowers across 6 files with the explicit helper.
- Added `console.debug` logging to 2 silent catch blocks in WebView scripts (`webviewChatScriptEvents.ts` popup positioning, `webviewChatScriptUi.ts` MCP health chip render) for debuggability without breaking defensive fallbacks.
- Added 3 preventive ESLint rules (`switch-exhaustiveness-check`, `await-thenable`, `no-return-await`) with zero new warnings after fixing the 3 missing switch cases and 1 redundant `return await` they surfaced.
- Added `warn()` logging to 5 silent `.catch(() => {})` file-cleanup swallowers (image deletion, snapshot rotation, writing-marker removal, disk-index re-read) for disk-issue debuggability.
- Refactored `handleSettingsMessage` from a 571-line if-else chain (complexity 118) into a switch + 15 extracted handler functions (complexity 60). Behavior unchanged.
- Refactored `routeChatControllerWebviewMessage` by extracting 3 complex cases (deleteSession/setSessionTempModel/selectSession) into dedicated functions, reducing complexity 64 → 50.
- Added ESLint `complexity` (threshold 40) and `max-depth` (threshold 5) guardrail rules flagging 6 inherent-complexity hotspots as known tech-debt markers.

#### Fixed

- Compass storage self-heal: automatically rebuilds session index when session files are missing or orphaned, without falling back to SQLite recovery.
- Settings center pane order now matches navigation tab order.
- Added missing Templates entry to the settings sidebar view.
- Fixed 7 npm audit vulnerabilities (mermaid, fast-uri, tmp, qs, uuid, brace-expansion).
- Fixed file descriptor leak in localBackup.ts (add try/finally for fd.close()).
- Fixed timeoutMs sanitization bug: clamp(0, 5000, 300000, fallback) returned 5000 not fallback, causing unlimited timeout to reset to 30s.
- Fixed benchmark test no-async-promise-executor warning.
- Fixed `persist` silently dropping concurrent updates (persistDirty flag).
- Fixed regenerate message count off-by-one.
- **Data loss (P0)**: sessions evicted from the 50-session LRU cache were silently wiped on disk by unconditional full rewrites in `persist()`. `persist()` now skips untouched sessions; evicted clean sessions are lazily reloaded from disk; dirty sessions are protected by a new LRU eviction guard.
- Multi-panel generation visibility: only the panel owning the active generation shows `isGenerating=true`; other panels stay interactive and receive an explicit `generationBusy` notice when their actions are blocked by the single-generation constraint.
- Migration resilience preserved: settings persist failures during migration are caught and deferred to snapshot validation (SQLite recovery semantics unchanged).
- Search silently missed sessions evicted from the LRU cache — the inverted index now covers all sessions (built from the complete message set at load).
- `sendShortcut: shiftEnter` was silently reset to `enter` by settings normalization (`stateSanitizers.ts` + legacy storage migration path).
- OCR fallback race: OCR requests captured the previous generation's abort controller (stale/aborted signal could silently drop pasted images, and stop had no effect during OCR). Generation state and AbortController are now initialized before the OCR fallback.
- Persist retry was undermined: `settingsStore.persist()` swallowed write errors so `executeWithRetry` never fired. It now throws on write failure (keeping the dirty flag), and `ChatStorage.flush()` propagates failures so the retry path actually works.
- 9 stale extension command tests broke after the modal refactor (they stubbed `vscode.window.*` while commands use `vscodeServices.modal.*`); tests updated to the new modal API.
- Settings center changelog tab was blank in packaged installs: `.vscodeignore` excluded `CHANGELOG.md` from the VSIX; it is now re-included.
- Custom select dropdown could appear detached from its trigger (or off-screen) inside modals: the modal card's permanent `transform: scale(1)` hijacked the `position: fixed` containing block, so available space was measured against the card instead of the viewport. The dropdown is now portaled to `document.body` while open (viewport-relative positioning, clamped-height measurement, Escape/outside-click close, orphan-free cleanup), and the open state moved to a self class (`.custom-select-dropdown.open`) since the portaled panel no longer matches descendant selectors.

#### Performance

- Optimized deep clone with shallow access mode (90-95% allocation reduction).
- Streaming delta push for incremental updates.
- Lazy image loading for faster initial render.
- Inverted search index for O(1) session content lookup.
- WebView library lazy loading (Mermaid + KaTeX).

### 中文

#### 新增

- `webviewPureScripts.ts`：单一数据源的纯前端函数（`messageDigest`、MCP 克隆/签名助手），注入 WebView 并通过 `node:vm` 直接测试——WebView 前端逻辑的首批单元测试。
- 多面板生成态隔离测试（持有生成的面板 vs 其他面板）。
- 回归测试：会话存储 LRU 淘汰安全性（8 例）、`shiftEnter` 往返（归一化 + legacy 迁移 + 结构化持久化）、LRUCache 单元测试（含淘汰守卫）、`escapeHtml`/`escapeHtmlAttr`（含 `node:vm` 前后端一致性）、设置持久化失败传播、重试成功路径。
- 补全设置下拉占位符的 i18n key（`selectLanguagePlaceholder` 等）与 CustomSelect 组件内部文案（placeholder/搜索/空态），修复仅有英文兜底的问题。
- WebView 懒加载：Mermaid (~28KB) 和 KaTeX (~288KB) 仅在内容包含图表或数学公式时按需加载。
- CI 覆盖率门禁改用 Node.js 原生 `--experimental-test-coverage`（40% 行覆盖、40% 函数覆盖、30% 分支覆盖阈值）。
- LRUCache 工具类，用于高效内存管理。
- 流式增量推送：发送增量更新而非完整状态，提升流式性能。
- 懒加载图片：按需加载图片而非初始加载时全部加载。
- 会话内容倒排搜索索引：O(n·m) → O(1) 查找。
- 4 个架构决策记录（ADR）：Compass 存储、WebView 模板、测试运行器、分层架构。
- 状态克隆、搜索和工具函数基准测试套件（`npm run benchmark`）。
- `getState(deep)` 参数和 `getStateShallow()` 只读访问，减少 90-95% 内存分配。
- BaseSidebarViewProvider 抽象基类，带 ready 握手和状态推送。
- Webview 内自定义右键菜单组件。
- 侧边栏视图内联搜索框组件。
- 侧边栏视图树形列表组件。

#### 变更

- 全部剩余复杂度热点重构至 ESLint 阈值以下（豁免注释清零）：`handleSettingsMessage` 60→<10 与 `routeChatControllerWebviewMessage` 53→<10 改为类型安全的 dispatch 表（映射类型编译期穷尽检查）；`sanitizeAssistant` 47→<30 提取 4 个字段归一化函数；`validateSnapshot` 43→<20 拆分子校验器；`resolveModelBindingConfig` 41→<15 共享 `clampGenerationParams` 助手（同时 DRY 掉 `resolveProviderConfig` 的重复 clamp 块）。
- 设置中心 `syncState` 在推送状态签名未变化时跳过全量 `renderAll()`（20 个渲染函数），避免冗余 DOM 重建与输入焦点丢失。
- 从 `ChatStateRepository` 提取 `TemplateStateService`（1105→1046 行），与既有领域服务模式一致。
- ESLint 规则从 `warn` 升级为 `error`（`no-explicit-any`、`no-unused-vars`、类型感知规则、`complexity`/`max-depth`）；修复或显式豁免全部 177 处告警至零（`vscodeAdapter.ts` 边界文件带注释说明的文件级豁免）。
- CI 覆盖率门禁从 40/40/30 提高到 70/55/70（行/函数/分支）。
- 去重前端 `escapeHtml` 与 `showToast` 实现：侧边栏统一复用 `getHtmlEscaperScript()`/`getToastScript()`（单一数据源）。
- 会话导出辅助函数从 `extension/shared.ts` 拆分到 `extension/sessionExport.ts`（SRP）。
- 设置中心与助手编辑器面板 `localResourceRoots` 收紧为 `[]`（资源全部内联，与聊天面板的限制策略一致）。
- `generateLocaleAwareManifest.cjs` 在 package.json 内容未变化时跳过写入（幂等，无 mtime/diff 噪音）。
- 清理死代码：`sessionStoreLegacy.ts`、`schemas.ts`（zod 是其唯一消费者——依赖已移除）、`trackDeleted*` 回调（从未接线）、未使用的 modal 兼容辅助函数（`createCompatShow*`、`FallbackModalService`）。
- 修复硬编码 UI 文案的 i18n 泄漏：CustomSelect placeholder/搜索/空态、MCP 分组选择占位符、聊天搜索/附件按钮 title。
- 文档同步到代码现状（侧边栏为单一 WebviewViewProvider main/recycleBin 双模式、不存在 `sidebarViewSessions/Settings` 文件、`RuntimeStrings` 是 `Record<string, string>` 别名、无 `test/integration/` 目录）：`AGENTS.md`、`ARCHITECTURE.md`、`WEBVIEW_PROTOCOL.md`、`CONTRIBUTING.md`、`DEVELOPMENT.md`。
- **破坏性变更**：移除跨 IDE 共享存储同步功能。扩展现在仅使用默认 VS Code globalStorage。SQLite 迁移支持保留至 v0.5.0。
- **破坏性变更**：移除备份加密功能（AES-256-GCM），简化备份流程。
- 请求超时默认值从 300 秒改为无限制。超时设置下拉列表新增"无限制"选项。
- ESLint 迁移到 v9 平铺配置。
- 测试目录重组为模块化结构（unit/chat/、unit/provider/ 等）。
- 依赖升级：katex 0.17.0、mermaid 11.15.0、typescript 5.8.0。移除未使用的 `zod` 依赖（唯一的 schema 从未接入校验流程）。
- mammoth 和 JSZip 改为动态导入，减少激活内存占用。
- `sendMessage()` 从 417 行重构为 10 个聚焦的私有方法。
- 29 个不安全的 `innerHTML` 赋值改为 `textContent`/DOM API。
- 67 个空 catch 块添加 `warn()` 日志。
- 会话消息 LRU 缓存（MAX_SESSIONS_IN_MEMORY = 50）。
- 只读调用者改用浅克隆（减少 90-95% 内存分配）。
- 侧边栏全部 view（设置、助手、回收站、会话）从原生 TreeView 迁移为 WebviewViewProvider。
- 原生 `view/item/context` 右键菜单改为 Webview 内自定义右键菜单。
- 命令 handler 统一改为 id-based 签名，通过 `{type:'invokeCommand', command, args}` 消息触发。
- 将 `HttpError`/`ensureSuccess`/`toErrorMessage` 提取到 `providerClientErrors.ts`，消除 `providerClient.ts` 与 `providerClientModelFetchers.ts` 之间的循环依赖和重复定义；统一错误响应截断长度（160 → 500，使用 `PROVIDER_LIMITS`）。
- 用 Node.js 原生 `--experimental-test-coverage` 替换损坏的 `c8` 覆盖率工具；从 devDependencies 移除 `c8`。
- 清理死代码：`parseProviderApiKeysStore`、`parsePersistedStateLiteStore`（stateHelpers.ts）、`capabilityLabelSuffix`（modelCatalog.ts），以及整个 `utils/guard.ts` 模块（`isString`/`isObject`/`isNumber`/`isBoolean`/`isNonEmptyArray`，0 业务使用）。
- 提取 `truncateFileContent()` 静态方法到 `ChatController`，消除 `selectFiles` 中文档解析与纯文本两条路径的重复截断逻辑。
- 新增 `postMessageSafely()` 辅助函数（utils/error.ts）；将 6 个文件中 10 处重复的 `.then(undefined, () => {})` webview 投递吞错替换为该显式 helper。
- 为 WebView 脚本中 2 处静默 catch 块添加 `console.debug` 日志（`webviewChatScriptEvents.ts` 弹窗定位、`webviewChatScriptUi.ts` MCP 健康芯片渲染），提升可调试性且不破坏防御性兜底。
- 新增 3 条预防性 ESLint 规则（`switch-exhaustiveness-check`、`await-thenable`、`no-return-await`），修复其发现的 3 处 switch 遗漏 case 和 1 处多余 `return await` 后实现零新增告警。
- 为 5 处静默 `.catch(() => {})` 文件清理吞错添加 `warn()` 日志（图片删除、快照轮转、写入标记清理、磁盘索引重读），便于排查磁盘问题。
- 将 `handleSettingsMessage` 从 571 行 if-else 链（圈复杂度 118）重构为 switch + 15 个提取的处理函数（圈复杂度 60），行为完全不变。
- 将 `routeChatControllerWebviewMessage` 的 3 个复杂 case（deleteSession/setSessionTempModel/selectSession）提取为独立函数，圈复杂度 64 → 50。
- 新增 ESLint `complexity`（阈值 40）和 `max-depth`（阈值 5）护栏规则，标记 6 个固有复杂度热点作为已知技术债。

#### 修复

- Compass 存储自愈：会话文件缺失或孤立时自动重建索引，无需回退到 SQLite 恢复。
- 设置中心面板顺序与导航标签页顺序对齐。
- 补全设置侧边栏视图中缺失的模板入口。
- 修复 7 个 npm 审计漏洞（mermaid、fast-uri、tmp、qs、uuid、brace-expansion）。
- 修复 localBackup.ts 文件描述符泄漏（添加 try/finally 确保 fd.close()）。
- 修复 timeoutMs 钳制 bug：clamp(0, 5000, 300000, fallback) 返回 5000 而非 fallback，导致无限制超时重置为 30 秒。
- 修复 benchmark 测试 no-async-promise-executor 警告。
- 修复 `persist` 静默丢弃并发更新（persistDirty 标志）。
- 修复 regenerate 消息计数 off-by-one 错误。
- **数据丢失（P0）**：被 50 会话 LRU 缓存淘汰的会话会被 `persist()` 的无条件全量重写静默清空磁盘文件。`persist()` 现在跳过未变更的干净会话；被淘汰的干净会话从磁盘惰性重载；脏会话受新增 LRU 淘汰守卫保护。
- 多面板生成态可见性隔离：仅拥有当前生成的面板显示 `isGenerating=true`；其他面板保持可交互，其操作被单生成约束阻止时会收到明确的 `generationBusy` 提示。
- 迁移容错保持：迁移期间的设置持久化失败会被捕获并延后到快照校验统一判定（SQLite 恢复语义不变）。
- 修复搜索静默遗漏被 LRU 淘汰会话的问题——倒排索引现在覆盖全部会话（load 时基于完整消息集构建）。
- 修复 `sendShortcut: shiftEnter` 被设置归一化静默重置为 `enter`（`stateSanitizers.ts` 与 legacy 存储迁移路径两处）。
- 修复 OCR 降级竞态：OCR 请求持有上一代生成的中止控制器（过期/已中止信号可能静默丢弃粘贴的图片，且 OCR 期间无法响应停止）。生成态与 AbortController 现在在 OCR 降级之前初始化。
- 修复持久化重试被架空：`settingsStore.persist()` 内部吞掉写错误导致 `executeWithRetry` 从不触发。现在写失败时抛出错误（保留 dirty），且 `ChatStorage.flush()` 把失败传播给调用方，重试路径真正生效。
- 修复 9 个 Modal 重构后的过时扩展命令测试（测试仍在 stub `vscode.window.*`，而命令已改用 `vscodeServices.modal.*`）；测试已更新为新的 modal API。
- 修复打包安装后设置中心更新日志页空白的问题：`.vscodeignore` 把 `CHANGELOG.md` 排除在 VSIX 之外，现已重新包含。
- 修复弹窗内自定义下拉面板脱离触发器（甚至飞出屏幕）的问题：弹窗卡片持久的 `transform: scale(1)` 劫持了 `position: fixed` 包含块，可用空间按卡片而非视口计算。现在打开时把下拉面板 portal 到 `document.body`（视口坐标定位、先截断再实测高度、Escape/点外部关闭、无孤儿节点清理），打开态改用面板自身类名（`.custom-select-dropdown.open`），因为 portal 后的后代选择器不再匹配。

#### 性能

- 优化深度克隆，添加浅访问模式（减少 90-95% 内存分配）。
- 流式增量推送，提升流式性能。
- 懒加载图片，加快初始渲染。
- 倒排搜索索引，实现 O(1) 会话内容查找。
- WebView 库懒加载（Mermaid + KaTeX）。

## [0.3.5] - 2026-05-11

### English

#### Added

- Assistant templates: save any assistant as a reusable template with name, description, and full parameter preview. Create new assistants from templates via command palette or assistant tree context menu.
- Template Management tab in Settings > Data Management: rename and delete existing templates.
- Provider failover chain: configure fallback model refs on each assistant. When the primary model fails with a retryable error, the system automatically tries the next model in the chain.
- MCP server groups: organize MCP servers into named groups with enable/disable cascade. Group members inherit the group's enabled state.
- MCP probe cache: probe results are cached and persisted across sessions. A health indicator chip in the chat toolbar shows the last probe status.
- AES-256-GCM backup encryption: protect local backups with a password. PBKDF2-SHA256 key derivation (100k iterations) runs asynchronously to avoid blocking the UI.
- Session-level temporary parameter and model overrides: adjust temperature, topP, maxTokens, presencePenalty, frequencyPenalty per session without modifying the assistant's defaults.
- Selective data export: choose which categories (providers, MCP servers, assistants, settings) to include when exporting backup JSON.
- Advanced model parameters in assistant editor: response_format, tool_choice, stop sequences, seed, Gemini topK and safety settings.
- Assistant overrides UI: per-assistant API key, base URL, and model overrides exposed in the editor.
- Model capability metadata: maxContextLength, jsonMode, parallelToolCalls fields in the capability registry.
- Keyboard shortcuts: Ctrl+Alt+N/R/S for createSession, regenerateReply, stopGeneration with context-aware `when` clauses.
- MCP health chip in chat toolbar showing last probe status at a glance.

#### Changed

- Move "Save as Template" from chat toolbar to assistant editor hero section with a full modal dialog.
- Change "New Assistant" command to prompt user: "From Template" vs "Create New".
- Temp-params popup now uses fixed overlay with dynamic placement to avoid viewport clipping.
- Selective-export checkboxes now use single-line nowrap layout.
- Connection test model is resolved per provider kind for accurate connectivity checks.
- Tests: 390/390 pass, TypeScript 0 errors.

#### Fixed

- Fixed WebView script re-injection guard using `return` at `<script>` top-level scope, which silently terminated the entire script and prevented chat UI from rendering on panel re-open.
- Fixed MCP probe results filtering by array index instead of server ID, causing stale or mismatched results after server reordering.
- Fixed `cloneMessage` using spread operator that could carry unexpected prototype properties; now explicitly copies only known fields.
- Fixed dead code in `doGetConnection` (unreachable second `connections.get` check after deletion).
- Fixed `connectionLocks` not being cleared in `dispose`, potentially leaking Promise references.
- Fixed hardcoded `'en'` locale in failover chain validation; now uses `resolveLocale(settings.locale)`.
- Fixed `fallbackToolCallId` collision risk when multiple tool calls arrive in the same millisecond; added monotonically increasing sequence number.
- Fixed `sanitizeSvg` removing all `<use>` elements including valid internal SVG references (`#id`); now only removes elements with external `href` values.
- Fixed `void persist()` calls silently swallowing errors; all persist operations now have `.catch()` error logging.
- Fixed backup encryption using synchronous `pbkdf2Sync` which blocked the main thread; now uses async `pbkdf2`.
- Fixed WebView template string newline escaping (`\n` → `\\n`) to prevent JS SyntaxError in injected scripts.
- Fixed CSS comment using `//` instead of `/* */` in WebView stylesheet.
- Fixed `escapeHtmlAttr` not encoding newline and carriage return characters.

### 中文

#### 新增

- 助手模板：将任意助手保存为可复用模板，包含名称、描述和完整参数预览。可通过命令面板或助手树上下文菜单从模板创建新助手。
- 设置中心「数据管理」新增模板管理标签页：支持重命名和删除已有模板。
- 提供商故障转移链：为每个助手配置备选模型引用。当主模型遇到可重试错误时，系统自动尝试链中的下一个模型。
- MCP 服务器分组：将 MCP 服务器组织为命名分组，支持启用/禁用级联。组成员继承分组的启用状态。
- MCP 探测缓存：探测结果跨会话缓存并持久化。聊天工具栏中的健康指示芯片显示上次探测状态。
- AES-256-GCM 备份加密：使用密码保护本地备份。PBKDF2-SHA256 密钥派生（10 万次迭代）以异步方式运行，避免阻塞 UI。
- 会话级临时参数和模型覆盖：按会话调整 temperature、topP、maxTokens、presencePenalty、frequencyPenalty，无需修改助手默认值。
- 选择性数据导出：导出备份 JSON 时可选择包含的类别（提供商、MCP 服务器、助手、设置）。
- 助手编辑器新增高级模型参数：response_format、tool_choice、stop sequences、seed、Gemini topK 和安全设置。
- 助手覆盖 UI：在编辑器中暴露每个助手的 API Key、Base URL 和模型覆盖。
- 模型能力元数据：能力注册表新增 maxContextLength、jsonMode、parallelToolCalls 字段。
- 键盘快捷键：Ctrl+Alt+N/R/S 分别对应 createSession、regenerateReply、stopGeneration，带有上下文感知 `when` 子句。
- 聊天工具栏新增 MCP 健康状态芯片，一目了然查看上次探测状态。

#### 变更

- 「保存为模板」从聊天工具栏移至助手编辑器顶部区域，提供完整模态对话框。
- 「新建助手」命令改为提示用户选择「从模板创建」或「全新创建」。
- 临时参数弹窗改为固定覆盖层加动态定位，避免超出可视区域。
- 选择性导出复选框改为单行不换行布局。
- 连接测试模型按提供商类型解析，确保连接检查准确。
- 测试：390/390 通过，TypeScript 0 错误。

#### 修复

- 修复 WebView 脚本重新注入守卫在 `<script>` 顶层作用域使用 `return`，静默终止整个脚本导致聊天面板重新打开时无法渲染。
- 修复 MCP 探测结果按数组索引而非服务器 ID 过滤，导致服务器重排序后结果错位或丢失。
- 修复 `cloneMessage` 使用展开运算符可能携带意外原型属性；现显式复制仅已知字段。
- 修复 `doGetConnection` 中的死代码（删除后不可能执行的二次 `connections.get` 检查）。
- 修复 `connectionLocks` 在 `dispose` 中未清除，可能泄漏 Promise 引用。
- 修复故障转移链验证中硬编码 `'en'` 区域设置；现使用 `resolveLocale(settings.locale)`。
- 修复 `fallbackToolCallId` 在同一毫秒内多个工具调用到达时碰撞风险；添加单调递增序列号。
- 修复 `sanitizeSvg` 移除所有 `<use>` 元素（包括有效的内部 SVG 引用 `#id`）；现仅移除外部 `href` 引用。
- 修复 `void persist()` 调用静默吞掉错误；所有持久化操作现带 `.catch()` 错误日志。
- 修复备份加密使用同步 `pbkdf2Sync` 阻塞主线程；现改为异步 `pbkdf2`。
- 修复 WebView 模板字符串换行转义（`\n` → `\\n`），防止注入脚本中的 JS SyntaxError。
- 修复 WebView 样式表中 CSS 注释使用 `//` 而非 `/* */`。
- 修复 `escapeHtmlAttr` 未编码换行符和回车符。

## [0.3.4] - 2026-04-30

### English

#### Added

- Request timeout setting in Settings Center (General section) with presets: 30s, 60s, 120s, 180s, 300s.
- Code block language label no longer overlaps with code content (padding added).

#### Changed

- Default timeout increased from 60s to 300s.
- Timeout now only applies to the "first response wait" phase; timer is cleared once streaming data starts arriving.
- Session temporary model chip now stays on the same line as the model selector.

#### Fixed

- Fixed race condition where `abort()` was called before `setAbortReason('timeout')`, causing raw English "This operation was aborted" instead of localized timeout message.
- Fixed `streamFinalResponse` using `toErrorMessage` instead of `resolveGenerationErrorMessage`, causing abort/timeout errors to show raw messages during tool calling.
- Fixed global timeout not being cleared during streaming phase of tool call final responses.
- Fixed `handlePanelDisposing` calling `stopGeneration` even when not generating, polluting abort reason.

### 中文

#### 新增

- 设置中心「通用」区域新增「请求超时」设置项，提供 30s/60s/120s/180s/300s 预设选项。
- 代码块语言标签不再与代码内容重叠（增加了顶部内边距）。

#### 变更

- 默认超时从 60 秒提升至 300 秒。
- 超时仅在「首次响应等待」阶段生效，收到流式数据后不再计时。
- 本会话临时模型胶囊现在与模型选择器保持在同一行。

#### 修复

- 修复超时竞态条件：`abort()` 在 `setAbortReason` 之前执行导致显示原始英文 "This operation was aborted" 而非本地化超时提示。
- 修复 `streamFinalResponse` 使用 `toErrorMessage` 而非 `resolveGenerationErrorMessage`，导致工具调用期间的中止/超时错误显示原始消息。
- 修复工具调用最终流式响应阶段全局超时未被清除的问题。
- 修复 `handlePanelDisposing` 在未生成时调用 `stopGeneration` 污染中止原因的问题。

## [0.3.3] - 2026-04-27

### English

#### Added

- Document parsing for PDF, DOCX, and PPTX files. Files are extracted as plain text and sent to the model.
- Multi-image paste support: users can paste or select multiple images at once.
- OCR fallback: when a non-vision model receives images, text is extracted via OCR and appended as a text prompt.
- External image file storage: image base64 data is saved to the `images/` directory instead of persisted state, reducing memory usage.
- File attachment cards in chat messages: files are shown as collapsible cards rather than inline code blocks.
- SVG support in image picker dialog.

#### Changed

- `message.content` now stores only the user's raw text input; file contents are injected at provider-request time via `toProviderConversationMessages`.
- Optimistic send preview now includes images and files.
- File picker dialogs are restricted to supported file types.

#### Fixed

- Fixed `pdf-parse` API usage (destructured `PDFParse` instead of wrong property access).
- Fixed PPTX XML entity decoding and numeric slide sorting (`slide10` before `slide2`).
- Fixed `cloneMessage` and `normalizeMessageInput` losing `path` and `files` fields.
- Fixed `extractImagesToFiles` not handling imported backup images correctly.
- Fixed empty base64 images being sent to the provider or rendered as broken images.
- Fixed WebView blocking image paste for non-vision models, which prevented the OCR fallback from ever executing.
- Fixed history messages with images being sent to non-vision models after model switch.
- Fixed OCR complete failure with no text input causing an empty user message.
- Fixed `clearSessionsForAssistants` not cleaning up image files.
- Fixed file truncation hint not replacing `{name}` placeholder.
- Fixed CSS variables (`--surface`, `--hover-bg`) and inline `transform` on file toggle.

### 中文

#### 新增

- 文档解析：支持 PDF、DOCX、PPTX 文件，自动提取纯文本发送给模型。
- 多图片粘贴：支持一次性粘贴或选择多张图片。
- OCR 降级：当非视觉模型收到图片时，通过 OCR 提取文字并作为文本提示词附加。
- 图片外部文件存储：图片 base64 数据保存到 `images/` 目录，不再存放在持久化状态中，减少内存占用。
- 聊天中文件附件卡片：文件以可折叠卡片形式显示，不再直接内联代码块。
- 图片选择对话框支持 SVG 格式。

#### 变更

- `message.content` 仅存储用户原始文本输入；文件内容在构建 Provider 请求时通过 `toProviderConversationMessages` 动态注入。
- 乐观发送预览现在包含图片和文件。
- 文件选择对话框限制为支持的文件类型。

#### 修复

- 修复 `pdf-parse` API 调用方式（解构 `PDFParse` 类）。
- 修复 PPTX XML 实体未解码和幻灯片按字母排序错乱（`slide10` 排在 `slide2` 之前）。
- 修复 `cloneMessage` 和 `normalizeMessageInput` 丢失 `path` 和 `files` 字段。
- 修复 `extractImagesToFiles` 导入备份图片时处理不当。
- 修复空 base64 图片被发送给 Provider 或渲染为裂图。
- 修复 WebView 阻止非视觉模型图片粘贴，导致 OCR 降级逻辑永远无法执行。
- 修复切换模型后历史消息中的图片仍发送给不支持视觉的模型。
- 修复 OCR 完全失败且没有文本输入时发送空消息。
- 修复 `clearSessionsForAssistants` 未清理图片文件。
- 修复文件截断提示未替换 `{name}` 占位符。
- 修复 CSS 变量（`--surface`、`--hover-bg`）和文件切换按钮的内联 `transform` 不生效。

## [0.3.2] - 2026-04-25

### English

#### Added

- Added GPT-5.5 and GPT-5.5 Pro model capability entries (vision, tools, reasoning, web search).
- Added DeepSeek-V4-Flash and DeepSeek-V4-Pro model capability entries (tools, reasoning).
- Added Gemini native API adapter (generateContent/streamGenerateContent) with full tool calling, streaming, and multimodal support.
- Added `gemini` as a third ProviderApiType alongside chat_completions and responses.
- Added Custom (Gemini) template option in provider creation modal.
- Added `test:watch` script to package.json.

#### Changed

- Updated GPT-4.1 series to include web search capability.
- Updated o3-mini to include vision capability.
- Updated DeepSeek reasoner and R1 to include tools capability (R1-0528+).
- Updated DeepSeek-V4 to include reasoning capability.
- Enhanced vision/reasoning pattern fallback to cover GPT-4.1, GPT-5.4/5.5 variants.
- Split settingsCenterJs into modular files (modelConfigActions, modelConfigModals, modelConfigState, modelConfigProviderRenderer, modelConfigModelsRenderer, mcpModal).
- Split eventListeners.ts (648 lines) into 8 focused sub-modules (nav, layout, general, dataManagement, mcp, providerEditor, modelManager, modals).
- Replace inline template selector with modal popup for provider creation.
- Add SSE read timeout in providerClient.ts to prevent indefinite hangs.
- Extract `buildModelSelectOptions()` and `renderModelEmptyState()` helpers to eliminate code duplication.
- Improve test coverage: 195 → 287+ → 349 tests.

#### Fixed

- Fixed duplicate `updateSettings` and async dispose in chat controller.
- Fixed innerHTML escaping in dataManagement backup list empty state.
- Fixed CI test failures and panel icon resolution.
- Fixed flaky timer test using mock.timers in behavior test.

#### Documentation

- Optimized `.gitignore` and `.vscodeignore` configuration.

### 中文

#### 新增

- 新增 GPT-5.5 和 GPT-5.5 Pro 模型能力条目（视觉、工具、推理、网络搜索）。
- 新增 DeepSeek-V4-Flash 和 DeepSeek-V4-Pro 模型能力条目（工具、推理）。
- 新增 Gemini 原生 API 适配器（generateContent/streamGenerateContent），完整支持工具调用、流式输出和多模态。
- 新增 `gemini` 提供商 API 类型（与 chat_completions、responses 并列）。
- 新增提供商创建模态框中的 Gemini 自定义模板选项。
- 新增 `test:watch` 脚本。

#### 变更

- GPT-4.1 系列补充网络搜索能力；o3-mini 补充视觉能力。
- DeepSeek reasoner/R1 补充工具调用能力（R1-0528 起）；DeepSeek-V4 补充推理能力。
- 增强视觉/推理模式回退匹配，覆盖 GPT-4.1、GPT-5.4/5.5 变体。
- 拆分设置中心 JS 为模块化文件；拆分 eventListeners.ts（648 行）为 8 个子模块。
- 提供商创建由内联模板选择器改为模态框弹窗。
- providerClient.ts 新增 SSE 读取超时，防止无限挂起。
- 提取公共函数消除代码重复。
- 测试覆盖率提升：195 → 287+ → 349 个测试。

#### 修复

- 修复聊天控制器中重复的 updateSettings 和异步 dispose 问题。
- 修复数据管理备份列表空状态的 innerHTML 转义问题。
- 修复 CI 测试失败和面板图标解析问题。
- 修复行为测试中使用 mock.timers 的定时器测试不稳定问题。

#### 文档

- 优化 `.gitignore` 和 `.vscodeignore` 配置。

## [0.3.1] - 2026-04-23

### English

#### Changed

- Refactored large files across the codebase to improve maintainability and build performance.
- Switched Mermaid diagram engine to ESM build for full diagram type support (including mindmap, quadrantChart, etc.).
- Unified CSS design tokens for consistent theming across light and dark modes.
- Cleaned up i18n strings by removing unused translation keys.
- Enhanced CI workflow with additional quality checks.

#### Fixed

- Fixed TypeScript type compatibility issues under strict mode.
- Restored `@cfworker/json-schema` dependency required by the MCP client.

#### Documentation

- Updated README screenshots to match the current UI.

### 中文

#### 变更

- 项目级代码重构：拆分大文件以提升可维护性与构建性能。
- Mermaid 图表引擎切换至 ESM 构建，完整支持所有图表类型（包括思维导图、象限图等）。
- 统一 CSS 设计 token，提升明暗主题一致性。
- 清理国际化字符串，移除未使用的翻译键。
- 增强 CI 流程，增加额外质量检查。

#### 修复

- 修复 TypeScript 严格模式下的类型兼容问题。
- 恢复 MCP 客户端所需的 `@cfworker/json-schema` 依赖。

#### 文档

- 更新 README 截图以匹配当前 UI。

## [0.3.0] - 2026-04-21

### English

#### Added

- Added multimodal chat: paste images directly into the chat input, sent as base64 to vision-capable models.
- Added in-message search: search within the current session's messages.
- Added session search: filter the session list by keyword.
- Added code copy: one-click copy button on every code block in assistant replies.
- Added edit & regenerate: edit any past user message and optionally regenerate the assistant reply from that point.
- Added prompt variables: `{{currentFile}}`, `{{selection}}`, `{{language}}`, `{{fileName}}`, `{{fileDir}}`, `{{lineNumber}}`, `{{lineCount}}`, `{{activeEditorLanguage}}` are auto-resolved before sending.
- Added About page to the Settings Center.
- Added structured ZIP backup: export and import all data (assistants, sessions, settings, API keys) as a single compressed archive.

#### Changed

- Refactored storage layer to Compass structured format: state, settings, and sessions are now stored as independent JSON/JSONL files instead of a single SQLite database.
- Improved askAI flow stability when triggered from the editor context menu.

#### Fixed

- Hardened persistence recovery: corrupt or incomplete storage snapshots are now automatically detected and recovered from legacy SQLite when available.
- Hardened session ownership checks to prevent cross-assistant session leaks.
- Hardened Compass storage snapshot validation with atomic I/O and commit markers.
- Fixed session search keyword escaping issues.

### 中文

#### 新增

- 新增多模态聊天：直接粘贴图片到聊天输入框，以 Base64 格式发送给支持 vision 的模型。
- 新增消息内搜索：在当前会话的消息内容中搜索关键词。
- 新增会话搜索：按关键词过滤会话列表。
- 新增代码复制：助手回复中的每个代码块增加一键复制按钮。
- 新增编辑与重新生成：可编辑任意历史用户消息，并选择从该位置重新生成助手回复。
- 新增 Prompt 变量：`{{currentFile}}`、`{{selection}}`、`{{language}}`、`{{fileName}}`、`{{fileDir}}`、`{{lineNumber}}`、`{{lineCount}}`、`{{activeEditorLanguage}}` 在发送前自动解析替换。
- 设置中心新增「关于」页面。
- 新增结构化 ZIP 备份：将助手、会话、设置、API 密钥等全部数据导出为单个压缩包，支持导入恢复。

#### 变更

- 重构存储层为 Compass 结构化格式：状态、设置和会话现在以独立的 JSON/JSONL 文件存储，替代原有的单文件 SQLite 数据库。
- 改进从编辑器右键菜单触发「问 AI」流程的稳定性。

#### 修复

- 加固持久化恢复机制：可自动检测损坏或不完整的存储快照，并在存在旧版 SQLite 时自动回退恢复。
- 加固会话所有权校验，防止跨助手会话泄漏。
- 加固 Compass 存储快照验证，增加原子 I/O 和提交标记保护。
- 修复会话搜索关键词转义问题。

## [0.2.4] - 2026-04-17

### English

#### Added

- Added model kind & capability inference system: automatically resolves model type (chat, image, video, audio, embedding, rerank) and capabilities (vision, reasoning, tools, webSearch) from a built-in registry.
- Added model type selector dropdown to the model edit modal.
- Added model kind and capability display (`[kind | cap1, cap2]`) in all model selection dropdowns across the app.
- Added user-only persistence for model overrides: only manually edited kind/capabilities are saved; runtime-inferred values are never stored to DB.
- Added capability editing support for ALL models including fetched/online models (with model ID editing disabled for fetched models).
- Added ~175 SiliconCloud models to the capability registry with accurate types and capabilities sourced from the official platform.
- Added 30+ GLM models to the registry based on Zhipu official documentation.

#### Changed

- Refactored model capability editor from pill-toggle buttons to proper checkbox controls.
- Improved model type suffix matching regex patterns for better fuzzy registry lookups.
- All model types (including chat) are now shown in dropdown meta labels; previously chat was omitted.

#### Fixed

- Fixed benign unhandled promise rejections from VSCode webview lifecycle events.

### 中文

#### 新增

- 新增模型类型与能力自动推断系统：从内置注册表自动解析模型类型（chat、image、video、audio、embedding、rerank）和能力（vision、reasoning、tools、webSearch）。
- 新增模型编辑弹窗中的模型类型下拉选择器。
- 新增全应用模型下拉列表中的类型与能力展示（`[类型 | 能力1, 能力2]` 格式）。
- 新增用户手动覆盖的持久化机制：仅保存用户编辑的模型类型/能力，运行时推断值不会被写入数据库。
- 新增所有模型（包括在线模型）的能力编辑支持（在线模型禁止编辑模型 ID）。
- 新增约 175 个硅基流动平台模型的能力注册表条目，类型和能力数据来源于官方平台。
- 新增 30+ 个智谱 GLM 模型注册表条目，基于智谱官方文档。

#### 变更

- 重构模型能力编辑器，从胶囊按钮改为标准勾选框控件。
- 改进模型类型后缀匹配的正则表达式，提升模糊查找准确率。
- 所有模型类型（包括 chat）均在下拉列表中展示，此前 chat 类型被省略。

#### 修复

- 修复 VSCode webview 生命周期事件导致的良性未处理 Promise 拒绝。

## [0.2.3] - 2026-04-16

### English

#### Added

- Added horizontal top tab bar navigation for settings, replacing the left sidebar layout.
- Added config/models sub-tabs in provider editor for clearer separation.
- Added provider name as editable title in config page.
- Added API key visibility toggle button.
- Added provider empty state placeholder when no providers exist.

#### Changed

- Moved provider enable toggle from list card to config sub-page header.
- Renamed "供应商" to "提供商" across all Chinese strings.
- Redesigned model section names: Custom Models / Remote Models.
- Replaced hardcoded CSS values with design tokens (--radius-*, --color-*) for consistent theming.
- Removed all inline styles from settings HTML; added utility classes (.input-row, .header-row).
- Removed unused CSS rules and empty media queries.
- Switched provider workspace responsive layout to ResizeObserver-based detection.
- Unified heading levels and field wrapper patterns across all settings sections.
- MCP transport labels now use i18n strings instead of hardcoded text.

#### Fixed

- Fixed provider list items not responding to clicks (button did not fill container width).
- Fixed provider workspace content clipping in narrow panels.

### 中文

#### 新增

- 设置页面导航由左侧栏改为顶部水平标签栏。
- 提供商编辑器拆分为「配置」和「模型管理」子标签页。
- 提供商名称作为可编辑标题显示在配置页。
- API Key 支持显示/隐藏切换。
- 无提供商时显示空状态占位提示。

#### 变更

- 提供商启用开关从列表卡片移至配置子页面。
- 全部中文文案中"供应商"统一为"提供商"。
- 模型分区重命名为「自定义模型」/「在线模型」。
- CSS 硬编码值统一替换为 design tokens（--radius-*、--color-*），明暗主题一致。
- 移除所有内联样式，新增工具类（.input-row、.header-row）。
- 清理未使用的 CSS 规则和空媒体查询。
- 提供商工作区响应式布局改为 ResizeObserver 容器宽度检测。
- 统一各设置区域的标题层级和字段包裹模式。
- MCP 传输方式标签改用 i18n 字符串。

#### 修复

- 修复提供商列表点击无响应（按钮未填满容器宽度）。
- 修复窄面板下提供商工作区内容被裁剪的问题。

## [0.2.2] - 2026-04-13

### English

#### Added

- Added a clearer provider model management layout with separate sections for manual models and added remote models.
- Added a remote model picker modal with loading state, search, and one-click add flow.
- Added autosave status feedback for provider configuration.

#### Changed

- Updated provider configuration to save changes automatically after field edits and model changes.
- Improved responsiveness during chat initialization, message updates, and streaming output.
- Improved panel lifecycle handling and stale MCP connection cleanup for better overall stability.

### 中文

#### 新增

- 重构供应商模型管理界面，将手动模型与已添加的远端模型分区展示。
- 新增远端模型选择弹窗，支持加载状态、搜索和逐个添加。
- 新增供应商配置自动保存状态提示。

#### 变更

- 供应商配置改为自动保存，字段编辑和模型变更会自动落盘。
- 优化聊天初始化、消息更新和流式输出时的响应表现。
- 改进面板生命周期处理与过期 MCP 连接清理，提升整体稳定性。

## [0.2.1] - 2026-04-13

### English

#### Added

- Added support for Markdown tables, task lists, LaTeX, Mermaid diagrams, and chart rendering in chat messages.
- Added persistence for assistant group collapse and expand state.
- Redesigned provider model management with remote model selection and autosave status feedback.

#### Changed

- Reduced VSIX package size to improve distribution efficiency.
- Improved responsiveness during chat message updates and streamlined provider and model configuration flows.
- Refined internal architecture to improve overall stability and maintainability.

### 中文

#### 新增

- 新增聊天消息中的 Markdown 表格、任务列表、LaTeX、Mermaid 图表与常规图表渲染支持。
- 新增助手分组折叠与展开状态的持久化保存。
- 重构供应商模型管理流程，支持远端模型选择与自动保存状态提示。

#### 变更

- 缩小 VSIX 包体积，提升分发与安装效率。
- 优化聊天消息更新时的响应表现，并简化供应商与模型配置流程。
- 调整内部架构，提升整体稳定性与可维护性。
