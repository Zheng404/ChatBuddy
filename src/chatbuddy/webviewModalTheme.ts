/**
 * 共享 Modal 弹窗样式。
 *
 * 提供跨 WebView 面板（Chat、Assistant Editor、Settings、Sidebar）复用的
 * 统一 Modal 弹窗样式。本文件是 Modal 样式的唯一真相源。
 *
 * 兼容两种历史类名约定：
 * - .modal-backdrop + .modal-card（设置中心、助手编辑器内联弹窗）
 * - .modal-overlay + .modal-dialog（通用 ModalService 动态弹窗）
 *
 * 所有原子按钮均复用 webviewFormTheme.ts 的 .btn-*，不再自建 modal 专用按钮。
 */
export const SHARED_MODAL_STYLE = `
      /* ─── 遮罩层 ────────────────────────────────────────────────────── */
      .modal-backdrop,
      .modal-overlay {
        position: fixed;
        inset: 0;
        background: color-mix(in srgb, var(--bg) 48%, black 52%);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        z-index: 1000;
        opacity: 0;
        visibility: hidden;
        transition: opacity var(--duration-normal) ease, visibility var(--duration-normal) ease;
      }

      .modal-backdrop.visible,
      .modal-overlay.visible {
        opacity: 1;
        visibility: visible;
      }

      /* ─── 卡片容器 ────────────────────────────────────────────────────── */
      .modal-card,
      .modal-dialog {
        width: min(520px, 100%);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        background: var(--bg);
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        box-shadow: 0 8px 32px color-mix(in srgb, black 30%, transparent);
        transform: scale(0.98);
        transition: transform var(--duration-normal) ease;
        max-height: 80vh;
      }

      .modal-backdrop.visible .modal-card,
      .modal-overlay.visible .modal-dialog {
        transform: scale(1);
      }

      .modal-card-wide,
      .modal-dialog-wide {
        width: min(800px, 90%);
      }

      /* ─── 头部 ────────────────────────────────────────────────────────── */
      .modal-header,
      .modal-dialog-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 0;
        flex-shrink: 0;
        min-height: 24px;
      }

      .modal-title,
      .modal-dialog-title {
        margin: 0;
        font-size: 13px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .modal-title .codicon,
      .modal-dialog-title .codicon {
        font-size: 16px;
      }

      .modal-title .codicon-warning,
      .modal-dialog-title .codicon-warning {
        color: var(--vscode-notificationsWarningIcon-foreground, var(--vscode-editorWarning-foreground));
      }

      .modal-title .codicon-error,
      .modal-dialog-title .codicon-error {
        color: var(--vscode-notificationsErrorIcon-foreground, var(--vscode-editorError-foreground));
      }

      .modal-title .codicon-info,
      .modal-dialog-title .codicon-info {
        color: var(--vscode-notificationsInfoIcon-foreground, var(--vscode-editorInfo-foreground));
      }

      .modal-title .codicon-question,
      .modal-dialog-title .codicon-question {
        color: var(--vscode-charts-blue, var(--vscode-textLink-foreground));
      }

      .modal-close,
      .modal-dialog-close {
        border: 0;
        background: transparent;
        color: var(--muted);
        width: 24px;
        height: 24px;
        padding: 0;
        cursor: pointer;
        border-radius: var(--radius-sm);
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .modal-close:hover,
      .modal-dialog-close:hover {
        background: var(--panel-bg-strong);
      }

      /* ─── 内容区 ──────────────────────────────────────────────────────── */
      .modal-body,
      .modal-dialog-body {
        overflow-y: auto;
        flex: 1;
        min-height: 0;
      }

      .modal-body pre,
      .modal-dialog-body pre {
        white-space: pre-wrap;
        word-break: break-word;
        font-family: var(--vscode-editor-font-family, "Cascadia Code", "JetBrains Mono", monospace);
        font-size: 12px;
        line-height: 1.6;
        color: var(--fg);
        margin: 0;
      }

      .modal-copy,
      .modal-dialog-message {
        margin: 0;
        color: var(--muted);
        font-size: 12px;
        line-height: 1.55;
        white-space: pre-wrap;
        word-break: break-word;
      }

      /* ─── 底部操作区（参考「保存为模板」弹窗：无 footer 边框，按钮自然置于底部） ─── */
      .modal-dialog-footer,
      .modal-footer,
      .modal-card > .panel-actions,
      .modal-card > .modal-body > .panel-actions,
      .modal-card > .confirm-actions,
      .modal-card > .modal-body > .confirm-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        margin: 0;
        padding: 0;
        border: none;
        flex-shrink: 0;
      }

      .modal-card > .panel-actions,
      .modal-card > .confirm-actions,
      .modal-card > .modal-body > .panel-actions,
      .modal-card > .modal-body > .confirm-actions {
        margin-top: 8px;
      }

      .modal-dialog-footer .btn-primary,
      .modal-dialog-footer .btn-secondary,
      .modal-dialog-footer .btn-danger,
      .modal-dialog-footer .btn-ghost,
      .modal-footer .btn-primary,
      .modal-footer .btn-secondary,
      .modal-footer .btn-danger,
      .modal-footer .btn-ghost,
      .modal-card .panel-actions .btn-primary,
      .modal-card .panel-actions .btn-secondary,
      .modal-card .panel-actions .btn-danger,
      .modal-card .panel-actions .btn-ghost,
      .modal-card .confirm-actions .btn-primary,
      .modal-card .confirm-actions .btn-secondary,
      .modal-card .confirm-actions .btn-danger,
      .modal-card .confirm-actions .btn-ghost {
        min-height: 28px;
        padding: 5px 12px;
        font-size: 12px;
      }

      /* ─── 输入框 ──────────────────────────────────────────────────────── */
      .modal-dialog-input-group {
        margin-bottom: 12px;
      }

      .modal-dialog-input-label {
        display: block;
        font-size: 12px;
        font-weight: 500;
        color: var(--fg);
        margin-bottom: 6px;
      }

      .modal-dialog-input {
        width: 100%;
        padding: 7px 10px;
        font-size: 13px;
        color: var(--input-fg);
        background: var(--input-bg);
        border: 1px solid var(--input-border);
        border-radius: var(--radius-md);
        outline: none;
        box-sizing: border-box;
        transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
      }

      .modal-dialog-input:focus {
        border-color: var(--focus-border);
        box-shadow: 0 0 0 1px var(--focus-border);
      }

      .modal-dialog-input::placeholder {
        color: var(--placeholder-fg);
      }

      .modal-dialog-input-error {
        font-size: 12px;
        color: var(--vscode-editorError-foreground, var(--color-error));
        margin-top: 4px;
      }

      /* ─── 选择列表 ────────────────────────────────────────────────────── */
      .modal-dialog-select-list {
        max-height: 260px;
        overflow-y: auto;
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        margin-bottom: 12px;
        background: var(--input-bg);
      }

      .modal-dialog-select-item {
        padding: 8px 12px;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        color: var(--fg);
        border-bottom: 1px solid var(--border);
        transition: background var(--duration-fast) ease, color var(--duration-fast) ease;
        position: relative;
      }

      .modal-dialog-select-item:last-child {
        border-bottom: none;
      }

      .modal-dialog-select-item:hover {
        background: var(--hover-bg);
      }

      .modal-dialog-select-item.selected {
        background: var(--selected-bg);
        color: var(--selected-fg);
      }

      .modal-dialog-select-item.selected::before {
        content: '';
        position: absolute;
        left: 0;
        top: 4px;
        bottom: 4px;
        width: 3px;
        border-radius: 0 2px 2px 0;
        background: var(--accent-color);
      }

      .modal-dialog-select-item-label {
        flex: 1;
        line-height: 1.4;
      }

      .modal-dialog-select-item-description {
        font-size: 12px;
        color: var(--description-fg);
        margin-left: auto;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 40%;
      }

      .modal-dialog-select-item-check {
        display: none !important;
      }

      /* ─── 选择列表分组标题 ────────────────────────────────────────────── */
      .modal-dialog-select-group-title {
        padding: 8px 14px 4px;
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--description-fg);
        border-bottom: 1px solid var(--border);
      }

      /* ─── 选择列表搜索框 ──────────────────────────────────────────────── */
      .modal-dialog-select-search {
        padding: 6px;
        border-bottom: 1px solid var(--border);
      }

      .modal-dialog-select-search input {
        width: 100%;
        padding: 7px 10px;
        font-size: 13px;
        color: var(--input-fg);
        background: var(--input-bg);
        border: 1px solid var(--input-border);
        border-radius: var(--radius-md);
        outline: none;
        box-sizing: border-box;
        transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
      }

      .modal-dialog-select-search input:focus {
        border-color: var(--focus-border);
        box-shadow: 0 0 0 1px var(--focus-border);
      }

      .modal-dialog-select-search input::placeholder {
        color: var(--placeholder-fg);
      }

      /* ─── 动画 ────────────────────────────────────────────────────────── */
      @keyframes modalFadeIn {
        from { opacity: 0; transform: scale(0.98); }
        to { opacity: 1; transform: scale(1); }
      }
`;
