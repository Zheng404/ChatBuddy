/**
 * 通用 Modal 组件 CSS 样式。
 *
 * 用于替代 VS Code 原生弹窗，在 WebView 中间显示自定义模态框。
 */

export const MODAL_CSS = `
  /* ─── Modal 遮罩层 ──────────────────────────────────────────────── */
  .modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10000;
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.2s ease, visibility 0.2s ease;
  }

  .modal-overlay.visible {
    opacity: 1;
    visibility: visible;
  }

  /* ─── Modal 卡片 ────────────────────────────────────────────────── */
  .modal-dialog {
    background: var(--panel-bg, var(--vscode-editor-background));
    border: 1px solid var(--border-color, var(--vscode-widget-border, var(--vscode-editorWidget-border)));
    border-radius: var(--radius-xl, 12px);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
    width: calc(100% - 32px);
    max-width: 420px;
    max-height: 80vh;
    display: flex;
    flex-direction: column;
    transform: scale(0.95);
    transition: transform 0.2s ease;
  }

  .modal-overlay.visible .modal-dialog {
    transform: scale(1);
  }

  /* ─── Modal 头部 ────────────────────────────────────────────────── */
  .modal-dialog-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid var(--border-color, var(--vscode-widget-border, var(--vscode-editorWidget-border)));
  }

  .modal-dialog-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--fg, var(--vscode-editor-foreground));
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .modal-dialog-title .codicon {
    font-size: 18px;
  }

  .modal-dialog-title .codicon-warning {
    color: var(--vscode-notificationsWarningIcon-foreground, var(--vscode-editorWarning-foreground));
  }

  .modal-dialog-title .codicon-error {
    color: var(--vscode-notificationsErrorIcon-foreground, var(--vscode-editorError-foreground));
  }

  .modal-dialog-title .codicon-info {
    color: var(--vscode-notificationsInfoIcon-foreground, var(--vscode-editorInfo-foreground));
  }

  .modal-dialog-title .codicon-question {
    color: var(--vscode-charts-blue, var(--vscode-textLink-foreground));
  }

  .modal-dialog-close {
    background: none;
    border: none;
    color: var(--icon-fg, var(--vscode-icon-foreground));
    cursor: pointer;
    padding: 4px;
    border-radius: var(--radius-sm, 4px);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .modal-dialog-close:hover {
    background: var(--hover-bg, var(--vscode-toolbar-hoverBackground));
  }

  /* ─── Modal 内容 ────────────────────────────────────────────────── */
  .modal-dialog-body {
    padding: 16px;
    overflow-y: auto;
    flex: 1;
  }

  .modal-dialog-message {
    font-size: 13px;
    color: var(--fg, var(--vscode-editor-foreground));
    line-height: 1.5;
    margin-bottom: 12px;
    white-space: pre-wrap;
    word-break: break-word;
  }

  /* ─── Modal 输入框 ──────────────────────────────────────────────── */
  .modal-dialog-input-group {
    margin-bottom: 12px;
  }

  .modal-dialog-input-label {
    display: block;
    font-size: 12px;
    font-weight: 500;
    color: var(--fg, var(--vscode-editor-foreground));
    margin-bottom: 6px;
  }

  .modal-dialog-input {
    width: 100%;
    padding: 8px 10px;
    font-size: 13px;
    color: var(--input-fg, var(--vscode-input-foreground, var(--vscode-editor-foreground)));
    background: var(--input-bg, var(--vscode-input-background, var(--vscode-editor-background)));
    border: 1px solid var(--input-border, var(--vscode-input-border, var(--vscode-editorWidget-border)));
    border-radius: var(--radius-md, 8px);
    outline: none;
    box-sizing: border-box;
  }

  .modal-dialog-input:focus {
    border-color: var(--focus-border, var(--vscode-focusBorder, var(--vscode-textLink-foreground)));
  }

  .modal-dialog-input::placeholder {
    color: var(--placeholder-fg, var(--vscode-input-placeholderForeground, var(--vscode-descriptionForeground)));
  }

  .modal-dialog-input-error {
    font-size: 12px;
    color: var(--vscode-editorError-foreground);
    margin-top: 4px;
  }

  /* ─── Modal 选择列表 ────────────────────────────────────────────── */
  .modal-dialog-select-list {
    max-height: 240px;
    overflow-y: auto;
    border: 1px solid var(--vscode-widget-border, var(--vscode-editorWidget-border));
    border-radius: 4px;
    margin-bottom: 16px;
  }

  .modal-dialog-select-item {
    padding: 8px 12px;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--vscode-editor-foreground);
    border-bottom: 1px solid var(--vscode-widget-border, var(--vscode-editorWidget-border));
  }

  .modal-dialog-select-item:last-child {
    border-bottom: none;
  }

  .modal-dialog-select-item:hover {
    background: var(--vscode-list-hoverBackground);
  }

  .modal-dialog-select-item.selected {
    background: var(--vscode-list-activeSelectionBackground);
    color: var(--vscode-list-activeSelectionForeground);
  }

  .modal-dialog-select-item-label {
    flex: 1;
  }

  .modal-dialog-select-item-description {
    font-size: 12px;
    color: var(--vscode-descriptionForeground);
  }

  .modal-dialog-select-item-check {
    color: var(--vscode-charts-green);
    display: none;
  }

  .modal-dialog-select-item.selected .modal-dialog-select-item-check {
    display: inline;
  }

  /* ─── Modal 按钮区域 ────────────────────────────────────────────── */
  .modal-dialog-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    padding: 12px 16px;
    border-top: 1px solid var(--border-color, var(--vscode-widget-border, var(--vscode-editorWidget-border)));
  }

  .modal-dialog-btn {
    padding: 8px 14px;
    font-size: 13px;
    border-radius: var(--radius-md, 8px);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 80px;
    transition: background 0.1s ease;
  }

  .modal-dialog-btn-primary {
    background: var(--button-bg, var(--vscode-button-background));
    color: var(--button-fg, var(--vscode-button-foreground));
    border: 1px solid transparent;
  }

  .modal-dialog-btn-primary:hover {
    background: var(--button-hover, var(--vscode-button-hoverBackground));
  }

  .modal-dialog-btn-secondary {
    background: transparent;
    color: var(--fg, var(--vscode-editor-foreground));
    border: 1px solid var(--input-border, var(--vscode-button-border, var(--vscode-widget-border)));
  }

  .modal-dialog-btn-secondary:hover {
    background: var(--panel-bg-strong, var(--vscode-button-secondaryHoverBackground, var(--vscode-toolbar-hoverBackground)));
  }

  .modal-dialog-btn-danger {
    background: var(--vscode-inputValidation-errorBackground, rgba(190, 17, 0, 0.1));
    color: var(--vscode-inputValidation-errorForeground, var(--fg));
    border: 1px solid var(--vscode-inputValidation-errorBorder, #be1100);
  }

  .modal-dialog-btn-danger:hover {
    background: var(--panel-bg-strong, color-mix(in srgb, var(--bg, var(--vscode-editor-background)) 88%, white 12%));
  }

  .modal-dialog-btn-ghost {
    background: transparent;
    color: var(--fg, var(--vscode-editor-foreground));
    border: 1px solid transparent;
  }

  .modal-dialog-btn-ghost:hover {
    background: var(--panel-bg-strong, var(--vscode-toolbar-hoverBackground));
  }

  .modal-dialog-btn:focus-visible {
    outline: 2px solid var(--vscode-focusBorder, var(--vscode-textLink-foreground));
    outline-offset: 2px;
  }

  /* ─── 动画 ──────────────────────────────────────────────────────── */
  @keyframes modalFadeIn {
    from {
      opacity: 0;
      transform: scale(0.95);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  @keyframes modalFadeOut {
    from {
      opacity: 1;
      transform: scale(1);
    }
    to {
      opacity: 0;
      transform: scale(0.95);
    }
  }
`;
