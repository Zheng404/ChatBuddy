/**
 * 自定义下拉选择组件样式。
 *
 * 替代原生 <select> 元素，提供完全可控的样式和交互。
 * 与 VS Code 主题 CSS 变量集成，支持 light/dark/high-contrast 主题。
 */

export const CUSTOM_SELECT_STYLE = `
  /* ─── 自定义下拉容器 ──────────────────────────────────────────────── */
  .custom-select {
    position: relative;
    width: 100%;
  }

  /* ─── 下拉触发按钮 ──────────────────────────────────────────────── */
  .custom-select-trigger {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 9px 10px;
    background: var(--input-bg, var(--vscode-input-background));
    border: 1px solid var(--input-border, var(--vscode-input-border));
    border-radius: var(--radius-md, 8px);
    color: var(--input-fg, var(--vscode-input-foreground));
    font: inherit;
    font-size: 13px;
    cursor: pointer;
    outline: none;
    transition: border-color var(--duration-fast, 120ms) ease,
                box-shadow var(--duration-fast, 120ms) ease,
                background-color var(--duration-fast, 120ms) ease;
    user-select: none;
    -webkit-user-select: none;
    gap: 8px;
  }

  .custom-select-trigger:hover {
    border-color: var(--focus-border, var(--vscode-focusBorder, #007fd4));
  }

  .custom-select-trigger:focus,
  .custom-select-trigger.active {
    border-color: var(--focus-border, var(--vscode-focusBorder, #007fd4));
    box-shadow: 0 0 0 1px var(--focus-border, var(--vscode-focusBorder, #007fd4));
  }

  .custom-select-trigger.disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  /* ─── 触发按钮内容 ──────────────────────────────────────────────── */
  .custom-select-value {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .custom-select-placeholder {
    color: var(--placeholder-fg, var(--vscode-input-placeholderForeground));
  }

  /* ─── 下拉箭头 ──────────────────────────────────────────────────── */
  .custom-select-arrow {
    flex-shrink: 0;
    width: 10px;
    height: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform var(--duration-fast, 120ms) ease;
    color: var(--muted, var(--vscode-descriptionForeground));
  }

  .custom-select.open .custom-select-arrow {
    transform: rotate(180deg);
  }

  /* ─── 下拉面板 ──────────────────────────────────────────────────── */
  .custom-select-dropdown {
    position: fixed;
    z-index: 10001;
    background: var(--vscode-dropdown-background, var(--vscode-input-background));
    border: 1px solid var(--input-border, var(--vscode-input-border));
    border-radius: var(--radius-md, 8px);
    box-shadow: 0 6px 24px color-mix(in srgb, black 30%, transparent);
    max-height: 280px;
    overflow-y: auto;
    overflow-x: hidden;
    opacity: 0;
    visibility: hidden;
    transform: translateY(-4px);
    transition: opacity var(--duration-fast, 120ms) ease,
                visibility var(--duration-fast, 120ms) ease,
                transform var(--duration-fast, 120ms) ease;
  }

  /* 向上展开时，面板从下方滑入，保持与向下展开对称的视觉过渡 */
  .custom-select-dropdown.dropup {
    transform: translateY(4px);
  }

  /* 打开态用面板自身类名标记：打开时面板会 portal 到 body，
     后代选择器（.custom-select.open .custom-select-dropdown）不再匹配；
     置于 .dropup 之后，同等特异性下覆盖其位移，保持滑入过渡 */
  .custom-select-dropdown.open {
    opacity: 1;
    visibility: visible;
    transform: translateY(0);
  }

  /* ─── 下拉选项 ──────────────────────────────────────────────────── */
  .custom-select-option {
    display: flex;
    align-items: center;
    padding: 8px 12px;
    cursor: pointer;
    color: var(--vscode-dropdown-foreground, var(--vscode-input-foreground));
    font-size: 13px;
    transition: background-color var(--duration-fast, 120ms) ease, color var(--duration-fast, 120ms) ease;
    gap: 8px;
    border-radius: 0;
    position: relative;
  }

  .custom-select-option:first-child {
    border-radius: var(--radius-md, 8px) var(--radius-md, 8px) 0 0;
  }

  .custom-select-option:last-child {
    border-radius: 0 0 var(--radius-md, 8px) var(--radius-md, 8px);
  }

  .custom-select-option:only-child {
    border-radius: var(--radius-md, 8px);
  }

  .custom-select-option:hover {
    background: var(--vscode-list-hoverBackground);
  }

  .custom-select-option.selected {
    background: var(--vscode-list-activeSelectionBackground);
    color: var(--vscode-list-activeSelectionForeground);
  }

  .custom-select-option.selected::before {
    content: '';
    position: absolute;
    left: 0;
    top: 4px;
    bottom: 4px;
    width: 3px;
    border-radius: 0 2px 2px 0;
    background: var(--accent-color);
  }

  .custom-select-option.focused {
    background: var(--vscode-list-focusBackground, var(--vscode-list-hoverBackground));
    outline: 1px solid var(--focus-border, var(--vscode-focusBorder, #007fd4));
    outline-offset: -1px;
  }

  .custom-select-option.disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  /* ─── 选项内容 ──────────────────────────────────────────────────── */
  .custom-select-option-label {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    line-height: 1.4;
  }

  .custom-select-option-description {
    font-size: 11px;
    color: var(--muted, var(--vscode-descriptionForeground));
    margin-left: auto;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 40%;
  }

  .custom-select-option-check {
    flex-shrink: 0;
    width: 16px;
    height: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--accent, var(--vscode-textLink-foreground));
    opacity: 0;
    transition: opacity var(--duration-fast, 120ms) ease;
  }

  .custom-select-option.selected .custom-select-option-check {
    opacity: 1;
  }

  .custom-select-option.selected .custom-select-option-description {
    color: inherit;
    opacity: 0.85;
  }

  /* ─── 搜索框（可选）────────────────────────────────────────────── */
  .custom-select-search {
    padding: 8px;
    border-bottom: 1px solid var(--input-border, var(--vscode-input-border));
  }

  .custom-select-search input {
    width: 100%;
    padding: 6px 10px;
    font-size: 12px;
    color: var(--input-fg, var(--vscode-input-foreground));
    background: var(--input-bg, var(--vscode-input-background));
    border: 1px solid var(--input-border, var(--vscode-input-border));
    border-radius: var(--radius-sm, 6px);
    outline: none;
    box-sizing: border-box;
  }

  .custom-select-search input:focus {
    border-color: var(--focus-border, var(--vscode-focusBorder, #007fd4));
  }

  .custom-select-search input::placeholder {
    color: var(--placeholder-fg, var(--vscode-input-placeholderForeground));
  }

  /* ─── 空状态 ──────────────────────────────────────────────────────── */
  .custom-select-empty {
    padding: 16px 12px;
    text-align: center;
    color: var(--muted, var(--vscode-descriptionForeground));
    font-size: 13px;
  }

  /* ─── 分组标题（可选）────────────────────────────────────────────── */
  .custom-select-group-title {
    padding: 6px 12px 4px;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--muted, var(--vscode-descriptionForeground));
    border-bottom: 1px solid var(--input-border, var(--vscode-input-border));
  }
`;
