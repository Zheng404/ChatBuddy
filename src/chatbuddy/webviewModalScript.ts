/**
 * 通用 Modal 组件 JavaScript 模板。
 *
 * 用于替代 VS Code 原生弹窗，在 WebView 中间显示自定义模态框。
 * 此文件导出 JavaScript 代码字符串，由 WebView 注入执行。
 *
 * 注意：使用 IIFE 包裹避免全局污染，不调用 acquireVsCodeApi()
 * （该函数只能调用一次，侧边栏 shared 脚本已调用）。
 * 通过 window.__sb.post() 或 window.__chatVscodeApi 发送消息。
 */

export const MODAL_SCRIPT = `
(function() {
  'use strict';

  // ─── Modal 状态 ──────────────────────────────────────────────────────
  var chatbuddyModalId = null;
  var chatbuddyModalOptions = null;
  var chatbuddySelectedValues = [];
  var chatbuddyModalInitialized = false;

  // ─── Modal 元素引用（延迟获取）────────────────────────────────────────
  var el = {};

  // ─── 获取消息发送通道 ────────────────────────────────────────────────
  // 不调用 acquireVsCodeApi()，复用已有通道
  function sendMessage(msg) {
    // 侧边栏模式：window.__sb.post
    if (window.__sb && typeof window.__sb.post === 'function') {
      window.__sb.post(msg);
      return;
    }
    // 聊天 WebView 模式：window.__chatVscodeApi（由 chat 脚本设置）
    if (window.__chatVscodeApi && typeof window.__chatVscodeApi.postMessage === 'function') {
      window.__chatVscodeApi.postMessage(msg);
      return;
    }
    // 兜底：尝试 vscode 全局变量
    if (typeof vscode !== 'undefined' && typeof vscode.postMessage === 'function') {
      vscode.postMessage(msg);
    }
  }

  // ─── 初始化 Modal 元素 ────────────────────────────────────────────────
  function chatbuddyInitModal() {
    if (chatbuddyModalInitialized) return;
    el.overlay = document.getElementById('modalOverlay');
    el.title = document.getElementById('modalTitle');
    el.message = document.getElementById('modalMessage');
    el.inputs = document.getElementById('modalInputs');
    el.selectList = document.getElementById('modalSelectList');
    el.footer = document.getElementById('modalFooter');
    el.closeBtn = document.getElementById('modalCloseBtn');
    chatbuddyModalInitialized = true;
  }

  // ─── Modal 显示函数 ──────────────────────────────────────────────────

  function chatbuddyShowModal(id, options) {
    chatbuddyInitModal();
    if (!el.overlay) return;

    chatbuddyModalId = id;
    chatbuddyModalOptions = options;
    chatbuddySelectedValues = [];

    var iconMap = { info: 'codicon-info', warning: 'codicon-warning', error: 'codicon-error', question: 'codicon-question' };
    var iconClass = iconMap[options.type] || 'codicon-question';
    el.title.innerHTML = '<span class="codicon ' + iconClass + '"></span> ' + chatbuddyEscapeHtml(options.title || 'Dialog');

    if (options.message) {
      el.message.textContent = options.message;
      el.message.style.display = 'block';
    } else {
      el.message.style.display = 'none';
    }

    el.inputs.innerHTML = '';
    if (options.inputs && options.inputs.length > 0) {
      options.inputs.forEach(function(input, index) {
        var group = document.createElement('div');
        group.className = 'modal-dialog-input-group';
        if (input.label) {
          var label = document.createElement('label');
          label.className = 'modal-dialog-input-label';
          label.textContent = input.label;
          group.appendChild(label);
        }
        var inputEl = document.createElement('input');
        inputEl.className = 'modal-dialog-input';
        inputEl.type = input.password ? 'password' : 'text';
        inputEl.placeholder = input.placeholder || '';
        inputEl.value = input.defaultValue || '';
        inputEl.dataset.index = index;
        inputEl.addEventListener('input', function() { chatbuddyValidateInput(inputEl, input); });
        inputEl.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); chatbuddyHandleConfirm(); } });
        group.appendChild(inputEl);
        var errorEl = document.createElement('div');
        errorEl.className = 'modal-dialog-input-error';
        errorEl.style.display = 'none';
        group.appendChild(errorEl);
        el.inputs.appendChild(group);
      });
      setTimeout(function() { var fi = el.inputs.querySelector('input'); if (fi) fi.focus(); }, 100);
    }

    el.selectList.innerHTML = '';
    if (options.items && options.items.length > 0) {
      el.selectList.style.display = 'block';
      options.items.forEach(function(item, index) {
        var itemEl = document.createElement('div');
        itemEl.className = 'modal-dialog-select-item';
        itemEl.dataset.value = item.value;
        itemEl.dataset.index = index;

        // 图标（如果有）
        if (item.icon) {
          var iconEl = document.createElement('span');
          iconEl.className = 'codicon codicon-' + item.icon;
          iconEl.style.fontSize = '16px';
          iconEl.style.opacity = '0.8';
          iconEl.style.flexShrink = '0';
          itemEl.appendChild(iconEl);
        }

        // 标签
        var labelEl = document.createElement('span');
        labelEl.className = 'modal-dialog-select-item-label';
        labelEl.textContent = item.label;
        itemEl.appendChild(labelEl);

        // 描述（如果有）
        if (item.description) {
          var descEl = document.createElement('span');
          descEl.className = 'modal-dialog-select-item-description';
          descEl.textContent = item.description;
          itemEl.appendChild(descEl);
        }

        itemEl.addEventListener('click', function() {
          if (options.autoConfirm && !options.canSelectMany) {
            // autoConfirm 单选模式：点击即确认
            chatbuddySelectedValues = [item.value];
            chatbuddyHandleButtonClick('ok');
          } else {
            chatbuddyHandleItemClick(item, itemEl, options.canSelectMany);
          }
        });
        el.selectList.appendChild(itemEl);
      });
    } else {
      el.selectList.style.display = 'none';
    }

    el.footer.innerHTML = '';
    el.footer.style.display = ''; // 重置 footer 显示状态
    if (options.buttons && options.buttons.length > 0) {
      options.buttons.forEach(function(button) {
        // 按钮（复用共享 .btn-* 原子类）
        var btnEl = document.createElement('button');
        btnEl.className = 'btn-' + (button.type || 'secondary');
        btnEl.type = 'button';
        btnEl.textContent = button.label;
        btnEl.dataset.value = button.value;
        btnEl.addEventListener('click', function() { chatbuddyHandleButtonClick(button.value); });
        el.footer.appendChild(btnEl);
      });
    } else if (!options.autoConfirm) {
      // 非 autoConfirm 模式下显示默认关闭按钮
      var closeBtn = document.createElement('button');
      closeBtn.className = 'btn-secondary';
      closeBtn.type = 'button';
      closeBtn.textContent = 'Close';
      closeBtn.addEventListener('click', function() { chatbuddyHandleButtonClick('close'); });
      el.footer.appendChild(closeBtn);
    } else {
      // autoConfirm 模式：显示取消按钮
      el.footer.style.display = '';
      var cancelBtn = document.createElement('button');
      cancelBtn.className = 'btn-ghost';
      cancelBtn.type = 'button';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', function() { chatbuddyHandleButtonClick('close'); });
      el.footer.appendChild(cancelBtn);
    }

    // 不显示 X 关闭按钮
    el.closeBtn.style.display = 'none';

    // 绑定 X 关闭按钮点击事件（只绑定一次）
    if (!el.closeBtn._bound) {
      el.closeBtn.addEventListener('click', function() { chatbuddyHandleButtonClick('close'); });
      el.closeBtn._bound = true;
    }

    el.overlay.classList.add('visible');

    el.overlay.removeEventListener('click', chatbuddyHandleOverlayClick);
    el.overlay.removeEventListener('click', chatbuddyHandleNonModalClick);
    if (options.modal !== false) {
      el.overlay.addEventListener('click', chatbuddyHandleOverlayClick);
    } else {
      el.overlay.addEventListener('click', chatbuddyHandleNonModalClick);
    }
  }

  function chatbuddyHideModal() {
    if (!el.overlay) return;
    el.overlay.classList.remove('visible');
    el.overlay.removeEventListener('click', chatbuddyHandleOverlayClick);
    el.overlay.removeEventListener('click', chatbuddyHandleNonModalClick);
    chatbuddyModalId = null;
    chatbuddyModalOptions = null;
    chatbuddySelectedValues = [];
  }

  // ─── 事件处理 ────────────────────────────────────────────────────────

  function chatbuddyHandleOverlayClick(e) {
    if (e.target === el.overlay) { e.preventDefault(); e.stopPropagation(); }
  }

  function chatbuddyHandleNonModalClick(e) {
    if (e.target === el.overlay) { chatbuddyHandleButtonClick('close'); }
  }

  function chatbuddyHandleButtonClick(value) {
    var inputValues = chatbuddyGetInputValues();
    var allValues = inputValues.concat(chatbuddySelectedValues);
    var result = { button: value, values: allValues, closed: value === 'close' };
    if (chatbuddyModalId) {
      try {
        sendMessage({ type: 'modalResult', id: chatbuddyModalId, result: result });
      } catch (e) { console.error('Failed to post modal result:', e); }
    }
    chatbuddyHideModal();
  }

  function chatbuddyHandleConfirm() {
    if (chatbuddyModalOptions && chatbuddyModalOptions.inputs && el.inputs) {
      var inputs = el.inputs.querySelectorAll('input');
      for (var i = 0; i < inputs.length; i++) {
        if (!chatbuddyValidateInput(inputs[i], chatbuddyModalOptions.inputs[i])) {
          inputs[i].focus();
          return;
        }
      }
    }
    chatbuddyHandleButtonClick('ok');
  }

  function chatbuddyHandleItemClick(item, itemEl, canSelectMany) {
    if (canSelectMany) {
      var idx = chatbuddySelectedValues.indexOf(item.value);
      if (idx === -1) { chatbuddySelectedValues.push(item.value); itemEl.classList.add('selected'); }
      else { chatbuddySelectedValues.splice(idx, 1); itemEl.classList.remove('selected'); }
    } else {
      chatbuddySelectedValues = [item.value];
      if (el.selectList) {
        el.selectList.querySelectorAll('.modal-dialog-select-item').forEach(function(x) { x.classList.remove('selected'); });
      }
      itemEl.classList.add('selected');
    }
  }

  function chatbuddyGetInputValues() {
    var values = [];
    if (el.inputs) {
      el.inputs.querySelectorAll('input').forEach(function(inp) { values.push(inp.value); });
    }
    return values;
  }

  function chatbuddyValidateInput(inputEl, inputDef) {
    if (!inputDef || !inputDef.validation) return true;
    var v = inputDef.validation, val = inputEl.value;
    if (v.required && (!val || !val.trim())) { chatbuddyShowInputError(inputEl, 'This field is required'); return false; }
    if (v.minLength && val.length < v.minLength) { chatbuddyShowInputError(inputEl, 'Minimum ' + v.minLength + ' characters'); return false; }
    if (v.maxLength && val.length > v.maxLength) { chatbuddyShowInputError(inputEl, 'Maximum ' + v.maxLength + ' characters'); return false; }
    if (v.pattern && val) { try { if (!new RegExp(v.pattern).test(val)) { chatbuddyShowInputError(inputEl, v.patternMessage || 'Invalid format'); return false; } } catch(e) {} }
    chatbuddyHideInputError(inputEl);
    return true;
  }

  function chatbuddyShowInputError(inputEl, message) {
    inputEl.style.borderColor = 'var(--vscode-editorError-foreground, #f44336)';
    var err = inputEl.parentElement.querySelector('.modal-dialog-input-error');
    if (err) { err.textContent = message; err.style.display = 'block'; }
  }

  function chatbuddyHideInputError(inputEl) {
    inputEl.style.borderColor = '';
    var err = inputEl.parentElement.querySelector('.modal-dialog-input-error');
    if (err) { err.style.display = 'none'; }
  }

  function chatbuddyEscapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ─── 消息监听 ────────────────────────────────────────────────────────

  window.addEventListener('message', function(event) {
    var message = event.data;
    if (message && message.type === 'showModal') {
      chatbuddyShowModal(message.id, message.options);
    } else if (message && message.type === 'hideModal') {
      chatbuddyHideModal();
    }
  });

  // ─── 键盘事件 ────────────────────────────────────────────────────────

  document.addEventListener('keydown', function(e) {
    if (!chatbuddyModalId) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      chatbuddyHandleButtonClick('close');
    }
  });

  // ─── 导出到全局 ─────────────────────────────────────────────────────

  window.chatbuddyModal = {
    showModal: chatbuddyShowModal,
    hideModal: chatbuddyHideModal
  };
})();
`;
