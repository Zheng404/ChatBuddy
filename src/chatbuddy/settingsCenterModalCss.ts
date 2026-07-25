/**
 * 设置中心 Modal 弹窗样式。
 *
 * 设置中心专用的 Modal 业务样式（Fetch Models、Provider Template 等）。
 * Modal 基础结构统一由 webviewModalTheme.ts 的 SHARED_MODAL_STYLE 提供。
 */
import { SHARED_MODAL_STYLE } from './webviewModalTheme';

export function getSettingsCenterModalCss(): string {
  return `${SHARED_MODAL_STYLE}
      .modal-card-wide {
        width: min(780px, 100%);
      }

      .modal-card-manual {
        width: min(640px, 100%);
      }

      .modal-header-copy {
        min-width: 0;
      }

      .fetch-models-list {
        display: grid;
        gap: 8px;
        max-height: min(60vh, 520px);
        overflow-y: auto;
      }

      .fetch-models-loading {
        min-height: 220px;
        border: 1px dashed var(--border);
        border-radius: var(--radius-xl);
        display: grid;
        place-items: center;
        gap: 12px;
        padding: 24px;
        color: var(--muted);
        text-align: center;
        background: color-mix(in srgb, var(--bg) 96%, white 4%);
      }

      .fetch-models-spinner {
        width: 26px;
        height: 26px;
        border-radius: var(--radius-pill);
        border: 2px solid color-mix(in srgb, var(--accent) 22%, var(--border) 78%);
        border-top-color: var(--accent);
        animation: settings-modal-spin 0.85s linear infinite;
      }

      .fetch-models-loading-copy {
        max-width: 280px;
        font-size: 12px;
        line-height: 1.6;
      }

      .fetch-models-error {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        padding: 16px 12px 8px;
      }

      .fetch-models-error-text {
        font-size: 12px;
        color: var(--color-error);
        text-align: center;
        line-height: 1.5;
        max-width: 320px;
        word-break: break-word;
      }

      .modal-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }

      .fetch-model-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 12px;
        align-items: start;
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        padding: 10px 12px;
        background: transparent;
      }

      .fetch-model-row.is-added {
        background: color-mix(in srgb, var(--color-success) 10%, var(--bg) 90%);
      }

      .fetch-model-row .btn-secondary {
        padding: 6px 12px;
      }

      @keyframes settings-modal-spin {
        to {
          transform: rotate(360deg);
        }
      }

      .provider-template-grid {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: min(60vh, 420px);
        overflow-y: auto;
      }

      .provider-template-card {
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        padding: 12px 14px;
        background: transparent;
        cursor: pointer;
        transition: background var(--duration-normal) ease, border-color var(--duration-normal) ease;
        outline: none;
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .provider-template-card:hover,
      .provider-template-card:focus-visible {
        background: var(--panel-bg-strong);
        border-color: var(--accent);
      }

      .provider-template-card-info {
        flex: 1;
        min-width: 0;
      }

      .provider-template-card-header {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 2px;
      }

      .provider-template-card-icon {
        color: var(--accent);
        font-size: 16px;
        display: flex;
        align-items: center;
        flex-shrink: 0;
      }

      .provider-template-card-name {
        font-size: 13px;
        font-weight: 700;
      }

      .provider-template-card-description {
        font-size: 11px;
        color: var(--muted);
        line-height: 1.5;
      }

      .provider-template-card-preview {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        flex-shrink: 0;
      }

      .provider-template-card-preview .pill {
        font-size: 10px;
        line-height: 16px;
      }`;
}
