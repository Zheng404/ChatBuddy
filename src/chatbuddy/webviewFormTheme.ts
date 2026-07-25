/**
 * 共享表单和 UI 组件样式。
 *
 * 提供跨 WebView 面板（Settings、Assistant Editor、Chat）复用的
 * 按钮、表单控件、字段布局和区域卡片样式。
 */
export const SHARED_FORM_STYLE = `
      .btn-primary {
        border: 1px solid transparent;
        border-radius: var(--radius-md, 8px);
        padding: 8px 14px;
        background: var(--button-bg);
        color: var(--button-fg);
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .btn-primary:hover {
        background: var(--button-hover);
      }

      .btn-stop {
        border: 1px solid transparent;
        border-radius: var(--radius-md, 8px);
        padding: 8px 14px;
        background: var(--color-error);
        color: #fff;
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .btn-stop:hover {
        background: var(--color-error-hover);
      }

      .btn-secondary {
        border: 1px solid var(--input-border);
        border-radius: var(--radius-md, 8px);
        padding: 8px 14px;
        background: var(--button-secondary-bg);
        color: var(--button-secondary-fg);
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .btn-secondary:hover {
        background: var(--button-secondary-hover);
      }

      .btn-danger {
        border: 1px solid var(--vscode-inputValidation-errorBorder, var(--color-error));
        border-radius: var(--radius-md, 8px);
        padding: 8px 14px;
        background: transparent;
        color: var(--vscode-inputValidation-errorForeground, var(--fg));
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .btn-danger:hover {
        background: var(--panel-bg-strong);
      }

      .btn-danger.filled {
        background: var(--vscode-inputValidation-errorBackground, color-mix(in srgb, var(--color-error) 10%, transparent));
      }

      .btn-ghost {
        border: 1px solid transparent;
        border-radius: var(--radius-md, 8px);
        padding: 8px 14px;
        background: transparent;
        color: var(--fg);
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .btn-ghost:hover {
        background: var(--panel-bg-strong);
      }

      .field-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .field.full {
        grid-column: 1 / -1;
      }

      label {
        font-size: 12px;
        color: var(--muted);
      }

      input,
      textarea {
        width: 100%;
        border: 1px solid var(--input-border);
        border-radius: var(--radius-md, 8px);
        padding: 9px 10px;
        background: var(--input-bg);
        color: var(--input-fg);
        font: inherit;
        outline: none;
        transition: border-color var(--duration-fast, 120ms) ease, box-shadow var(--duration-fast, 120ms) ease;
      }

      input:focus,
      textarea:focus {
        border-color: var(--focus-border);
        box-shadow: 0 0 0 1px var(--focus-border);
      }

      input::placeholder,
      textarea::placeholder {
        color: var(--placeholder-fg);
      }

      textarea {
        min-height: 72px;
        resize: vertical;
      }

      input:disabled,
      textarea:disabled,
      select:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      /* ─── 下拉列表样式 ──────────────────────────────────────────────── */
      select {
        width: 100%;
        border: 1px solid var(--input-border, var(--vscode-dropdown-border, var(--vscode-input-border)));
        border-radius: var(--radius-md, 8px);
        padding: 9px 36px 9px 10px;
        background-color: var(--input-bg, var(--vscode-dropdown-background, var(--vscode-input-background)));
        color: var(--input-fg, var(--vscode-dropdown-foreground, var(--vscode-input-foreground)));
        font: inherit;
        cursor: pointer;
        appearance: none;
        -webkit-appearance: none;
        -moz-appearance: none;
        outline: none;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' fill='none'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23888' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
        background-repeat: no-repeat;
        background-position: right 10px center;
        background-size: 10px;
        transition: border-color var(--duration-fast, 120ms) ease, box-shadow var(--duration-fast, 120ms) ease;
      }

      select:hover:not(:disabled) {
        border-color: var(--focus-border);
      }

      select:focus {
        border-color: var(--focus-border);
        box-shadow: 0 0 0 1px var(--focus-border);
      }

      /* 下拉选项样式 - 强制覆盖 VS Code 主题 */
      select option {
        background: var(--vscode-dropdown-background, #434c5e);
        color: var(--vscode-dropdown-foreground, #d8dee9);
        padding: 8px 12px;
      }
`;
