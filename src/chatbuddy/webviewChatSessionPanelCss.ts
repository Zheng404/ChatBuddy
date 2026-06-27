/**
 * 聊天页浮出会话面板样式。
 *
 * 采用浮出 overlay 设计，不挤占聊天内容空间。
 * 当前固定在左侧；右侧位置 CSS 已预埋（data-position="right"），
 * 待设置项实现后可通过 JS 动态切换。
 *
 * TODO: 实现 sessionPanel.position 设置项（'left' | 'right'）
 */

export function getWebviewChatSessionPanelCss(): string {
  return `/* ─── 会话面板（浮出 overlay）────────────────────────────── */

.session-panel {
  position: absolute;
  top: 0;
  left: 0;
  bottom: 0;
  width: 280px;
  z-index: 100;
  background: var(--vscode-sideBar-background, var(--bg));
  border-right: 1px solid var(--vscode-panel-border, var(--border));
  display: flex;
  flex-direction: column;
  transform: translateX(0);
  transition: transform 0.2s ease;
  box-shadow: 2px 0 12px rgba(0, 0, 0, 0.15);
}

/* 右侧位置 */
.session-panel[data-position="right"] {
  left: auto;
  right: 0;
  border-right: none;
  border-left: 1px solid var(--vscode-panel-border, var(--border));
  box-shadow: -2px 0 12px rgba(0, 0, 0, 0.15);
}

/* 折叠态 */
.session-panel.collapsed {
  transform: translateX(-100%);
  box-shadow: none;
}

.session-panel[data-position="right"].collapsed {
  transform: translateX(100%);
}

/* 面板头部 */
.session-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border-bottom: 1px solid var(--vscode-panel-border, var(--border));
  flex-shrink: 0;
}

.session-panel-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--fg);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* 搜索区域 */
.session-panel-search {
  padding: 6px 10px;
  flex-shrink: 0;
}

.session-panel-search .search-input {
  width: 100%;
  height: 26px;
  padding: 0 8px;
  font-family: var(--vscode-font-family);
  font-size: var(--vscode-font-size, 13px);
  color: var(--input-fg);
  background-color: var(--input-bg);
  border: 1px solid var(--input-border);
  border-radius: var(--radius-md);
  outline: none;
  transition: border-color var(--duration-normal) ease;
}

.session-panel-search .search-input:focus {
  border-color: var(--accent, var(--vscode-focusBorder));
}

.session-panel-search .search-input::placeholder {
  color: var(--vscode-input-placeholderForeground);
}

/* 会话列表 */
.session-panel-list {
  flex: 1 1 auto;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 2px 0;
}

.session-panel-item {
  display: flex;
  flex-direction: column;
  min-height: 40px;
  padding: 0 12px;
  cursor: default;
  color: var(--fg);
  white-space: nowrap;
  transition: background var(--duration-normal) ease;
}

.session-panel-item-content {
  display: flex;
  align-items: stretch;
  width: 100%;
}

.session-panel-item:hover {
  background-color: var(--vscode-list-hoverBackground);
}

.session-panel-item.selected {
  background-color: var(--vscode-list-inactiveSelectionBackground);
  color: var(--vscode-list-inactiveSelectionForeground, var(--fg));
}

.session-panel-list:focus-within .session-panel-item.selected {
  background-color: var(--vscode-list-activeSelectionBackground);
  color: var(--vscode-list-activeSelectionForeground, var(--fg));
}

.session-panel-item-icon {
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  font-size: 20px !important;
  color: var(--muted);
  position: relative;
  margin-right: 8px;
}

.session-panel-item-icon::before {
  font-size: 20px !important;
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  line-height: 1;
}

.session-panel-item-icon-old {
  flex: 0 0 auto;
  width: 16px;
  margin-right: 8px;
  font-size: 14px;
  text-align: center;
  color: var(--muted);
}

.session-panel-item.selected .session-panel-item-icon {
  color: var(--fg);
}

.session-panel-item-text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
}

.session-panel-item-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
}

.session-panel-item-preview {
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  width: 100%;
  margin-top: 2px;
}

.session-panel-item-time {
  flex: 0 0 auto;
  margin-left: 8px;
  font-size: 11px;
  color: var(--muted);
}

/* 空状态 */
.session-panel-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  color: var(--muted);
  text-align: center;
  gap: 8px;
}

.session-panel-empty .codicon {
  font-size: 24px;
  opacity: 0.4;
}

.session-panel-empty-text {
  font-size: 12px;
  line-height: 1.5;
}

.session-panel-empty-hint {
  font-size: 11px;
  color: var(--muted);
  opacity: 0.8;
  margin-top: 4px;
}

/* 底部操作栏 */
.session-panel-footer {
  display: flex;
  align-items: center;
  padding: 4px 10px;
  border-top: 1px solid var(--vscode-panel-border, var(--border));
  flex-shrink: 0;
}

/* 切换按钮高亮态 */
.session-panel-toggle-active {
  background-color: var(--vscode-toolbar-activeBackground, var(--vscode-list-hoverBackground));
}

/* ─── 时间分组 ─────────────────────────────────────────────── */
.session-panel-group {
  padding: 6px 12px 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  background: var(--vscode-sideBar-background, var(--bg));
  position: sticky;
  top: 0;
  z-index: 1;
}

/* ─── 悬停快捷操作 ─────────────────────────────────────────────── */
.session-panel-item-actions {
  display: none;
  gap: 2px;
  margin-left: auto;
  flex-shrink: 0;
}

.session-panel-item:hover .session-panel-item-actions {
  display: inline-flex;
}

.session-panel-item:hover .session-panel-item-time {
  display: none;
}

.session-panel-item:hover .session-panel-item-content {
  background: transparent;
}

.session-panel-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--fg);
  font-family: codicon, var(--vscode-font-family);
  font-size: 14px;
  cursor: pointer;
  border-radius: var(--radius-sm);
  transition: background var(--duration-normal) ease, color var(--duration-normal) ease;
}

.session-panel-action-btn:hover {
  background-color: var(--vscode-toolbar-hoverBackground, var(--vscode-list-hoverBackground));
  color: var(--fg);
}

.session-panel-action-btn-danger:hover {
  background-color: var(--vscode-inputValidation-errorBackground, var(--vscode-list-hoverBackground));
  color: var(--vscode-errorForeground, var(--fg));
}

/* ─── 会话数量统计 ─────────────────────────────────────────────── */
.session-panel-count {
  font-size: 11px;
  color: var(--muted);
  font-weight: normal;
  margin-left: 4px;
}

/* ─── 右键菜单 ─────────────────────────────────────────────── */
.context-menu {
  position: fixed;
  z-index: 9999;
  min-width: 180px;
  padding: 4px 0;
  background-color: var(--vscode-menu-background, var(--bg));
  color: var(--vscode-menu-foreground, var(--fg));
  border: 1px solid var(--vscode-menu-border, var(--border));
  border-radius: var(--radius-md);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
  font-family: var(--vscode-font-family);
  font-size: var(--vscode-font-size, 13px);
}

.context-menu-item {
  display: flex;
  align-items: center;
  height: 26px;
  padding: 0 14px 0 28px;
  cursor: default;
  white-space: nowrap;
  transition: background var(--duration-normal) ease;
}

.context-menu-item:hover {
  background-color: var(--vscode-menu-selectionBackground, var(--vscode-list-activeSelectionBackground));
  color: var(--vscode-menu-selectionForeground, var(--vscode-list-activeSelectionForeground, var(--fg)));
}

.context-menu-separator {
  height: 1px;
  margin: 4px 0;
  background-color: var(--vscode-menu-separatorBackground, var(--border));
}

/* ─── 拖拽调整宽度 ─────────────────────────────────────────────── */
.session-panel-resize {
  position: absolute;
  top: 0;
  right: -3px;
  width: 6px;
  height: 100%;
  cursor: col-resize;
  z-index: 10;
  transition: background-color var(--duration-normal) ease;
}

.session-panel-resize:hover {
  background-color: var(--accent, var(--vscode-focusBorder));
}

.session-panel-resize.session-panel-resize-active {
  background-color: var(--accent, var(--vscode-focusBorder));
}

/* ─── 响应式：窄屏时面板宽度自适应 ─────────────────────────── */
@media (max-width: 400px) {
  .session-panel {
    width: 100%;
  }
}

/* ─── 内联编辑输入框 ──────────────────────────────────────── */
.inline-edit-wrapper {
  display: flex;
  align-items: center;
  flex: 1 1 auto;
  min-width: 0;
}

.inline-edit-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 20px;
  padding: 0 4px;
  font-family: var(--vscode-font-family);
  font-size: inherit;
  color: var(--input-fg);
  background-color: var(--input-bg);
  border: 1px solid var(--accent, var(--vscode-focusBorder));
  border-radius: var(--radius-sm);
  outline: none;
  box-shadow: 0 0 0 1px var(--accent, var(--vscode-focusBorder));
}`;
}
