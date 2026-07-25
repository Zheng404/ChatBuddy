/**
 * 自定义 Radio 和 Checkbox 组件样式。
 *
 * 替代原生 <input type="radio"> 和 <input type="checkbox"> 元素，
 * 提供完全可控的样式和交互，与 VS Code 主题 CSS 变量集成。
 */

export const CUSTOM_TOGGLE_STYLE = `
  /* ─── 自定义 Checkbox ──────────────────────────────────────────────── */
  .custom-checkbox {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
  }

  .custom-checkbox.disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .custom-checkbox-input {
    position: absolute;
    opacity: 0;
    width: 0;
    height: 0;
  }

  .custom-checkbox-mark {
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border: 1px solid var(--input-border, var(--vscode-checkbox-border, var(--vscode-input-border)));
    border-radius: var(--radius-sm, 4px);
    background: var(--input-bg, var(--vscode-checkbox-background, var(--vscode-input-background)));
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    transition: background-color var(--duration-fast, 120ms) ease,
                border-color var(--duration-fast, 120ms) ease;
  }

  .custom-checkbox-mark::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 6px;
    width: 4px;
    height: 8px;
    border: 2px solid white;
    border-top: none;
    border-left: none;
    transform: rotate(45deg) scale(0);
    transform-origin: center;
    transition: transform var(--duration-fast, 120ms) ease;
  }

  .custom-checkbox-input:checked + .custom-checkbox-mark {
    background: var(--vscode-checkbox-selectBackground, var(--focus-border, var(--vscode-focusBorder, #007fd4)));
    border-color: var(--vscode-checkbox-selectBackground, var(--focus-border, var(--vscode-focusBorder, #007fd4)));
  }

  .custom-checkbox-input:checked + .custom-checkbox-mark::after {
    transform: rotate(45deg) scale(1);
  }

  .custom-checkbox-input:focus + .custom-checkbox-mark {
    box-shadow: 0 0 0 1px var(--focus-border, var(--vscode-focusBorder, #007fd4));
  }

  .custom-checkbox-label {
    font-size: 13px;
    color: var(--fg, var(--vscode-editor-foreground));
    line-height: 1.4;
  }

  /* ─── 自定义 Radio ──────────────────────────────────────────────────── */
  .custom-radio {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
  }

  .custom-radio.disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .custom-radio-input {
    position: absolute;
    opacity: 0;
    width: 0;
    height: 0;
  }

  .custom-radio-mark {
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border: 1px solid var(--input-border, var(--vscode-radio-inactiveBorder, var(--vscode-input-border)));
    border-radius: 50%;
    background: var(--input-bg, var(--vscode-input-background));
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color var(--duration-fast, 120ms) ease,
                border-color var(--duration-fast, 120ms) ease;
  }

  .custom-radio-mark::after {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: transparent;
    transition: background-color var(--duration-fast, 120ms) ease;
  }

  .custom-radio-input:checked + .custom-radio-mark {
    border-color: var(--vscode-radio-activeBorder, var(--focus-border, var(--vscode-focusBorder, #007fd4)));
  }

  .custom-radio-input:checked + .custom-radio-mark::after {
    background: var(--vscode-radio-activeBorder, var(--focus-border, var(--vscode-focusBorder, #007fd4)));
  }

  .custom-radio-input:focus + .custom-radio-mark {
    box-shadow: 0 0 0 1px var(--focus-border, var(--vscode-focusBorder, #007fd4));
  }

  .custom-radio-label {
    font-size: 13px;
    color: var(--fg, var(--vscode-editor-foreground));
    line-height: 1.4;
  }

  /* ─── Toggle 开关 ──────────────────────────────────────────────────── */
  .custom-toggle {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
  }

  .custom-toggle.disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .custom-toggle-input {
    position: absolute;
    opacity: 0;
    width: 0;
    height: 0;
  }

  .custom-toggle-track {
    flex-shrink: 0;
    width: 36px;
    height: 20px;
    border-radius: 10px;
    background: var(--input-border, var(--vscode-input-border));
    position: relative;
    transition: background-color var(--duration-fast, 120ms) ease;
  }

  .custom-toggle-thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: white;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    transition: transform var(--duration-fast, 120ms) ease;
  }

  .custom-toggle-input:checked + .custom-toggle-track {
    background: var(--vscode-checkbox-selectBackground, var(--focus-border, var(--vscode-focusBorder, #007fd4)));
  }

  .custom-toggle-input:checked + .custom-toggle-track .custom-toggle-thumb {
    transform: translateX(16px);
  }

  .custom-toggle-input:focus + .custom-toggle-track {
    box-shadow: 0 0 0 1px var(--focus-border, var(--vscode-focusBorder, #007fd4));
  }

  .custom-toggle-label {
    font-size: 13px;
    color: var(--fg, var(--vscode-editor-foreground));
    line-height: 1.4;
  }
`;
