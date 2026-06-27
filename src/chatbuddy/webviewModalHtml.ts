/**
 * 通用 Modal 组件 HTML 结构。
 *
 * 用于替代 VS Code 原生弹窗，在 WebView 中间显示自定义模态框。
 */

export const MODAL_HTML = `
  <div class="modal-overlay" id="modalOverlay">
    <div class="modal-dialog" id="modalDialog">
      <div class="modal-dialog-header">
        <span class="modal-dialog-title" id="modalTitle"></span>
        <button class="modal-dialog-close" id="modalCloseBtn" type="button">
          <span class="codicon codicon-close"></span>
        </button>
      </div>
      <div class="modal-dialog-body" id="modalBody">
        <div class="modal-dialog-message" id="modalMessage"></div>
        <div id="modalInputs"></div>
        <div class="modal-dialog-select-list" id="modalSelectList" style="display:none"></div>
      </div>
      <div class="modal-dialog-footer" id="modalFooter"></div>
    </div>
  </div>
`;
