import { SHARED_TOAST_STYLE } from './toastTheme';
import { CUSTOM_SELECT_STYLE } from './customSelectCss';
import { CUSTOM_TOGGLE_STYLE } from './customToggleCss';

/**
 * Shared CSS custom properties and base reset styles used across all webview panels.
 * Each panel imports this and supplements with panel-specific variables and overrides.
 */

/** 响应式断点（px）。CSS @media 无法使用 CSS 变量，故在 TS 层面统一。 */
export const BREAKPOINT_MOBILE = 760;

export const SHARED_WEBVIEW_BASE = `
  :root {
    --bg: var(--vscode-editor-background);
    --fg: var(--vscode-editor-foreground);
    --muted: var(--vscode-descriptionForeground);
    --border: var(--vscode-panel-border);
    --input-bg: var(--vscode-input-background);
    --input-fg: var(--vscode-input-foreground);
    --input-border: var(--vscode-input-border, var(--vscode-panel-border));
    --button-bg: var(--vscode-button-background);
    --button-fg: var(--vscode-button-foreground);
    --button-hover: var(--vscode-button-hoverBackground);
    --button-secondary-bg: var(--vscode-button-secondaryBackground, transparent);
    --button-secondary-fg: var(--vscode-button-secondaryForeground, var(--fg));
    --button-secondary-hover: var(--vscode-button-secondaryHoverBackground, var(--vscode-toolbar-hoverBackground));

    --panel-bg: color-mix(in srgb, var(--bg) 92%, white 8%);
    --panel-bg-strong: color-mix(in srgb, var(--bg) 86%, white 14%);
    --accent: var(--vscode-focusBorder, var(--vscode-button-background));

    --radius-sm: 6px;
    --radius-md: 8px;
    --radius-lg: 10px;
    --radius-xl: 12px;
    --radius-pill: 999px;

    --duration-fast: 120ms;
    --duration-normal: 180ms;
    --duration-slow: 300ms;

    --breakpoint-mobile: 760px;

    --color-success: #10b981;
    --color-info: #3b82f6;
    --color-warning: #f59e0b;
    --color-error: #be1100;
    --color-error-hover: #991a0a;
    --color-muted: #6b7280;
    --color-purple: #a855f7;
    --color-violet: #8b5cf6;
    --color-cyan: #06b6d4;
    --color-pink: #ec4899;
    --color-search-highlight: #f0c04080;
    --color-search-highlight-active: #f0a020c0;

    /* VS Code semantic aliases for consistent component theming */
    --focus-border: var(--vscode-focusBorder, #007fd4);
    --hover-bg: var(--vscode-list-hoverBackground);
    --selected-bg: var(--vscode-list-activeSelectionBackground);
    --selected-fg: var(--vscode-list-activeSelectionForeground);
    --toolbar-hover: var(--vscode-toolbar-hoverBackground);
    --description-fg: var(--vscode-descriptionForeground);
    --placeholder-fg: var(--vscode-input-placeholderForeground);
    --icon-fg: var(--vscode-icon-foreground);
    --border-color: var(--vscode-widget-border, var(--vscode-panel-border, var(--border)));
    --accent-color: var(--vscode-textLink-foreground);
  }

  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    background: var(--bg);
    color: var(--fg);
    font-family: var(--vscode-font-family);
  }

  button, input, select, textarea {
    font: inherit;
  }

  /* ── 统一滚动条 ──────────────────────────────────── */
  ::-webkit-scrollbar {
    width: 10px;
    height: 10px;
  }

  ::-webkit-scrollbar-track {
    background: transparent;
  }

  ::-webkit-scrollbar-thumb {
    background-color: var(--vscode-scrollbarSlider-background);
    border-radius: var(--radius-sm);
  }

  ::-webkit-scrollbar-thumb:hover {
    background-color: var(--vscode-scrollbarSlider-hoverBackground);
  }

  ::-webkit-scrollbar-thumb:active {
    background-color: var(--vscode-scrollbarSlider-activeBackground);
  }

  /* ── 统一过渡 ────────────────────────────────────── */
  .transition-bg {
    transition: background var(--duration-normal) ease;
  }

  .transition-border {
    transition: border-color var(--duration-normal) ease;
  }

  .transition-bg-border {
    transition: background var(--duration-normal) ease, border-color var(--duration-normal) ease;
  }

  /* ── 共享空状态卡片 ─────────────────────────────── */
  .empty-state-card {
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
    padding: 16px;
    background: color-mix(in srgb, var(--bg) 96%, white 4%);
    color: var(--muted);
    font-size: 12px;
    line-height: 1.55;
    text-align: center;
  }

  .empty-state-card.with-icon {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .empty-state-card.with-icon .codicon {
    font-size: 24px;
    opacity: 0.4;
  }

  .empty-state-card .empty-state-title {
    color: var(--fg);
    font-size: 13px;
    font-weight: 600;
    margin: 0;
  }

  .empty-state-card .empty-state-body {
    margin: 0;
    line-height: 1.6;
  }

  /* ── 共享 Pill / Badge ───────────────────────────── */
  .pill {
    border: 1px solid var(--border);
    border-radius: var(--radius-pill);
    padding: 1px 8px;
  }

  .pill.success {
    border-color: color-mix(in srgb, var(--color-success) 50%, var(--border) 50%);
    color: var(--color-success);
  }

  .pill.info {
    border-color: color-mix(in srgb, var(--color-info) 50%, var(--border) 50%);
    color: var(--color-info);
  }

  .pill.warning {
    border-color: color-mix(in srgb, var(--color-warning) 50%, var(--border) 50%);
    color: var(--color-warning);
  }

  .pill.error {
    border-color: color-mix(in srgb, var(--color-error) 50%, var(--border) 50%);
    color: var(--color-error);
  }

  .pill.purple {
    border-color: color-mix(in srgb, var(--color-purple) 50%, var(--border) 50%);
    color: var(--color-purple);
  }

  .pill.muted {
    border-color: color-mix(in srgb, var(--color-muted) 50%, var(--border) 50%);
    color: var(--color-muted);
  }

  .cap-pill {
    border: 1px solid var(--border);
    border-radius: var(--radius-pill);
    padding: 0 6px;
    font-size: 10px;
    line-height: 16px;
    color: var(--fg);
    cursor: pointer;
    user-select: none;
  }

  .cap-pill:hover {
    opacity: 0.75;
  }

  .cap-pill.active.cap-vision { border-color: var(--color-info); color: var(--color-info); }
  .cap-pill.active.cap-reasoning { border-color: var(--color-purple); color: var(--color-purple); }
  .cap-pill.active.cap-websearch { border-color: var(--color-info); color: var(--color-info); }
  .cap-pill.active.cap-tools { border-color: var(--color-warning); color: var(--color-warning); }
  .cap-pill.active.cap-json { border-color: var(--color-success); color: var(--color-success); }
  .cap-pill.active.cap-parallel { border-color: var(--color-violet); color: var(--color-violet); }

  .kind-pill {
    border: 1px solid var(--border);
    border-radius: var(--radius-pill);
    padding: 0 6px;
    font-size: 10px;
    line-height: 18px;
    color: var(--muted);
    margin-left: 6px;
  }

  .kind-pill.kind-chat {
    border-color: color-mix(in srgb, var(--color-success) 50%, var(--border) 50%);
    color: var(--color-success);
  }

  .kind-pill.kind-image {
    border-color: color-mix(in srgb, var(--color-info) 50%, var(--border) 50%);
    color: var(--color-info);
  }

  .kind-pill.kind-video {
    border-color: color-mix(in srgb, var(--color-purple) 50%, var(--border) 50%);
    color: var(--color-purple);
  }

  .kind-pill.kind-audio {
    border-color: color-mix(in srgb, var(--color-warning) 50%, var(--border) 50%);
    color: var(--color-warning);
  }

  .kind-pill.kind-embedding {
    border-color: color-mix(in srgb, var(--color-cyan) 50%, var(--border) 50%);
    color: var(--color-cyan);
  }

  .kind-pill.kind-rerank {
    border-color: color-mix(in srgb, var(--color-pink) 50%, var(--border) 50%);
    color: var(--color-pink);
  }

  /* ── 共享卡片容器 ─────────────────────────────────── */
  .card {
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
    padding: 16px;
    background: color-mix(in srgb, var(--bg) 96%, white 4%);
  }

  .card.compact {
    padding: 12px;
  }

  .card.flush {
    padding: 0;
  }

  .card.interactive {
    cursor: pointer;
    transition: background var(--duration-normal) ease, border-color var(--duration-normal) ease;
  }

  .card.interactive:hover,
  .card.interactive:focus-visible {
    background: var(--panel-bg-strong, color-mix(in srgb, var(--bg) 88%, white 12%));
    border-color: var(--accent);
  }

  /* ── 共享图标按钮 ─────────────────────────────────── */
  .icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--muted);
    cursor: pointer;
    transition: background var(--duration-normal) ease, color var(--duration-normal) ease;
  }

  .icon-button:hover {
    color: var(--fg);
    background: var(--toolbar-hover);
  }

  .icon-button .codicon {
    font-size: 16px;
  }

  .icon-button.padded {
    width: auto;
    height: auto;
    padding: 6px;
  }

  .icon-button.danger:hover {
    color: var(--vscode-errorForeground, var(--fg));
    background: var(--vscode-inputValidation-errorBackground, var(--toolbar-hover));
  }

  ${CUSTOM_SELECT_STYLE}

  ${CUSTOM_TOGGLE_STYLE}
`;

/** Re-export for convenience. */
export { SHARED_TOAST_STYLE };
