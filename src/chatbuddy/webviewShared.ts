import { SHARED_TOAST_STYLE } from './toastTheme';

/** Toast container HTML element (place inside the webview body). */
export const TOAST_CONTAINER_HTML = `
    <div class="toast-stack" id="toastStack" aria-live="polite" aria-atomic="false"></div>
`;

/** Re-export for convenience so consumers don't need two imports. */
export { SHARED_TOAST_STYLE };

/** Shared toast JS function (call `showToast(message, tone)` from webview scripts). */
export function getToastScript(): string {
  // 通过 getElementById 解析 toast 容器，使本脚本同时适用于
  // 聊天/设置 WebView 与侧边栏 Webview（消除重复实现）
  return `
    var _toastTimers = [];
    function showToast(message, tone) {
      tone = tone || 'info';
      var text = String(message || '').trim();
      if (!text) { return; }
      var toastStack = document.getElementById('toastStack');
      if (!toastStack) { return; }
      var toast = document.createElement('div');
      toast.className = 'toast ' + (tone === 'success' || tone === 'error' ? tone : 'info');
      toast.textContent = text;
      toastStack.appendChild(toast);
      while (toastStack.children.length > 4) {
        toastStack.removeChild(toastStack.firstElementChild);
      }
      var timer = window.setTimeout(function() {
        toast.remove();
        var idx = _toastTimers.indexOf(timer);
        if (idx !== -1) { _toastTimers.splice(idx, 1); }
      }, 3200);
      _toastTimers.push(timer);
    }
  `;
}

/**
 * 共享 Danger Modal JS 函数（自包含，注入即用）。
 *
 * 将 `openDangerModal(options)` 注入到 webview。函数行为：
 * - 创建 `.modal-backdrop` + `.modal-card` DOM（动态创建，关闭时移除）
 * - 显示 message 和「取消 / actionLabel」两个按钮
 * - 点击 actionLabel 或按 Enter 返回 true
 * - 点击取消、backdrop、按 Escape 返回 false
 * - 返回 Promise<boolean>
 *
 * 依赖：宿主 WebView 必须已加载 SHARED_MODAL_STYLE（由 MODAL_CSS 或
 * settingsCenterStyles 注入），本脚本不再重复注入样式。
 *
 * options: { message, title?, actionLabel, cancelLabel? }
 *
 * 注入后访问方式：
 * - 设置中心 / 聊天面板：全局函数 `openDangerModal(...)`
 * - 侧边栏：`window.__sb.openDangerModal(...)`
 */
export function getDangerModalScript(): string {
  return `
    (function () {
      'use strict';
      if (window.__dangerModalInstalled) { return; }
      window.__dangerModalInstalled = true;

      var activeResolver = null;
      var activeBackdrop = null;

      function cleanup() {
        if (activeBackdrop) { activeBackdrop.remove(); activeBackdrop = null; }
        document.removeEventListener('keydown', onKeydown, true);
        activeResolver = null;
      }

      function onKeydown(e) {
        if (!activeResolver) { return; }
        if (e.key === 'Escape') {
          e.preventDefault(); e.stopPropagation();
          resolve(false);
        } else if (e.key === 'Enter') {
          e.preventDefault(); e.stopPropagation();
          resolve(true);
        }
      }

      function resolve(value) {
        if (!activeResolver) { return; }
        var r = activeResolver;
        cleanup();
        r(value);
      }

      /**
       * 打开 Danger Modal。
       * @param {object} options
       *   - message: string (必填，支持 \\n 换行)
       *   - title: string (可选)
       *   - actionLabel: string (必填，确认按钮文案)
       *   - cancelLabel: string (可选，默认 'Cancel')
       * @returns {Promise<boolean>} 用户确认返回 true，取消返回 false
       */
      function openDangerModal(options) {
        options = options || {};
        var message = String(options.message == null ? '' : options.message);
        var actionLabel = String(options.actionLabel == null ? 'OK' : options.actionLabel);
        var cancelLabel = String(options.cancelLabel == null ? '' : options.cancelLabel) || 'Cancel';
        var title = String(options.title == null ? '' : options.title);

        // 若已有 modal 打开，先关闭并视为取消
        if (activeResolver) { resolve(false); }

        var backdrop = document.createElement('div');
        backdrop.className = 'modal-backdrop visible';

        var card = document.createElement('div');
        card.className = 'modal-card';
        card.setAttribute('role', 'dialog');
        card.setAttribute('aria-modal', 'true');

        if (title) {
          var header = document.createElement('div');
          header.className = 'modal-header';
          var titleEl = document.createElement('h3');
          titleEl.className = 'modal-title';
          titleEl.textContent = title;
          header.appendChild(titleEl);
          card.appendChild(header);
        }

        var body = document.createElement('div');
        body.className = 'modal-body';

        var msgEl = document.createElement('p');
        msgEl.className = 'modal-copy';
        // 用 textContent 写入，天然防 XSS；支持换行通过 white-space:pre-wrap 呈现
        msgEl.textContent = message;
        body.appendChild(msgEl);
        card.appendChild(body);

        var actions = document.createElement('div');
        actions.className = 'modal-footer';

        var cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn-secondary';
        cancelBtn.textContent = cancelLabel;
        cancelBtn.addEventListener('click', function () { resolve(false); });

        var confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.className = 'btn-danger filled';
        confirmBtn.textContent = actionLabel;
        confirmBtn.addEventListener('click', function () { resolve(true); });

        actions.appendChild(cancelBtn);
        actions.appendChild(confirmBtn);
        card.appendChild(actions);
        backdrop.appendChild(card);

        // 点击 backdrop 空白处 → 取消；点击卡片内不关闭
        backdrop.addEventListener('click', function (ev) {
          if (ev.target === backdrop) { resolve(false); }
        });

        document.body.appendChild(backdrop);
        activeBackdrop = backdrop;
        document.addEventListener('keydown', onKeydown, true);

        // 默认聚焦确认按钮，便于 Enter 直接确认
        try { confirmBtn.focus(); } catch (e) { /* 忽略 focus 异常 */ }

        return new Promise(function (r) { activeResolver = r; });
      }

      // 暴露到全局，供设置中心 / 聊天面板直接调用
      window.openDangerModal = openDangerModal;
      // 兼容侧边栏 __sb 命名空间（侧边栏注入顺序保证本脚本在 shared.ts 之后执行）
      if (window.__sb) {
        window.__sb.openDangerModal = openDangerModal;
      }
    })();
  `;
}
