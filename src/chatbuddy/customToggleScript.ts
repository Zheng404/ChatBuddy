/**
 * 自定义 Radio 和 Checkbox 组件 JavaScript 模板。
 *
 * 替代原生 <input type="radio"> 和 <input type="checkbox"> 元素，
 * 提供完全可控的样式和交互。
 * 此文件导出 JavaScript 代码字符串，由 WebView 注入执行。
 */

export const CUSTOM_TOGGLE_SCRIPT = `
(function() {
  'use strict';

  /**
   * 自定义 Checkbox 组件
   * @param {HTMLElement} container - 容器元素
   * @param {Object} options - 配置选项
   */
  function CustomCheckbox(container, options) {
    this.container = container;
    this.options = options || {};
    this.checked = this.options.checked || false;
    this.disabled = this.options.disabled || false;
    this.label = this.options.label || '';
    this.onChange = this.options.onChange || function() {};

    this._render();
    this._bindEvents();
  }

  CustomCheckbox.prototype._render = function() {
    this.container.innerHTML = '';
    this.container.className = 'custom-checkbox' + (this.disabled ? ' disabled' : '');

    // 隐藏的原生 checkbox（用于表单提交）
    this.input = document.createElement('input');
    this.input.type = 'checkbox';
    this.input.className = 'custom-checkbox-input';
    this.input.checked = this.checked;
    this.input.disabled = this.disabled;
    this.container.appendChild(this.input);

    // 自定义样式
    this.mark = document.createElement('span');
    this.mark.className = 'custom-checkbox-mark';
    this.container.appendChild(this.mark);

    // 标签
    if (this.label) {
      this.labelEl = document.createElement('span');
      this.labelEl.className = 'custom-checkbox-label';
      this.labelEl.textContent = this.label;
      this.container.appendChild(this.labelEl);
    }
  };

  CustomCheckbox.prototype._bindEvents = function() {
    var self = this;
    this.container.addEventListener('click', function(e) {
      if (self.disabled) return;
      e.preventDefault();
      self.toggle();
    });
  };

  CustomCheckbox.prototype.toggle = function() {
    this.checked = !this.checked;
    this.input.checked = this.checked;
    this.onChange(this.checked);
  };

  CustomCheckbox.prototype.setChecked = function(checked) {
    this.checked = checked;
    this.input.checked = checked;
  };

  CustomCheckbox.prototype.isChecked = function() {
    return this.checked;
  };

  CustomCheckbox.prototype.setDisabled = function(disabled) {
    this.disabled = disabled;
    this.input.disabled = disabled;
    this.container.classList.toggle('disabled', disabled);
  };

  /**
   * 自定义 Radio 组件
   * @param {HTMLElement} container - 容器元素
   * @param {Object} options - 配置选项
   */
  function CustomRadio(container, options) {
    this.container = container;
    this.options = options || {};
    this.items = this.options.items || [];
    this.value = this.options.value || null;
    this.name = this.options.name || 'radio-' + Date.now();
    this.disabled = this.options.disabled || false;
    this.onChange = this.options.onChange || function() {};

    this._render();
    this._bindEvents();
  }

  CustomRadio.prototype._render = function() {
    this.container.innerHTML = '';
    this.container.className = 'custom-radio-group' + (this.disabled ? ' disabled' : '');

    var self = this;
    this.items.forEach(function(item) {
      var radio = document.createElement('label');
      radio.className = 'custom-radio' + (self.disabled ? ' disabled' : '');

      var input = document.createElement('input');
      input.type = 'radio';
      input.className = 'custom-radio-input';
      input.name = self.name;
      input.value = item.value;
      input.checked = item.value === self.value;
      input.disabled = self.disabled;
      radio.appendChild(input);

      var mark = document.createElement('span');
      mark.className = 'custom-radio-mark';
      radio.appendChild(mark);

      var label = document.createElement('span');
      label.className = 'custom-radio-label';
      label.textContent = item.label;
      radio.appendChild(label);

      self.container.appendChild(radio);
    });
  };

  CustomRadio.prototype._bindEvents = function() {
    var self = this;
    this.container.addEventListener('change', function(e) {
      if (self.disabled) return;
      if (e.target.classList.contains('custom-radio-input')) {
        self.value = e.target.value;
        self.onChange(self.value);
      }
    });
  };

  CustomRadio.prototype.setValue = function(value) {
    this.value = value;
    var inputs = this.container.querySelectorAll('.custom-radio-input');
    inputs.forEach(function(input) {
      input.checked = input.value === value;
    });
  };

  CustomRadio.prototype.getValue = function() {
    return this.value;
  };

  CustomRadio.prototype.setDisabled = function(disabled) {
    this.disabled = disabled;
    var inputs = this.container.querySelectorAll('.custom-radio-input');
    inputs.forEach(function(input) {
      input.disabled = disabled;
    });
    this.container.classList.toggle('disabled', disabled);
  };

  /**
   * 自定义 Toggle 组件
   * @param {HTMLElement} container - 容器元素
   * @param {Object} options - 配置选项
   */
  function CustomToggle(container, options) {
    this.container = container;
    this.options = options || {};
    this.checked = this.options.checked || false;
    this.disabled = this.options.disabled || false;
    this.label = this.options.label || '';
    this.onChange = this.options.onChange || function() {};

    this._render();
    this._bindEvents();
  }

  CustomToggle.prototype._render = function() {
    this.container.innerHTML = '';
    this.container.className = 'custom-toggle' + (this.disabled ? ' disabled' : '');

    // 隐藏的原生 checkbox（用于表单提交）
    this.input = document.createElement('input');
    this.input.type = 'checkbox';
    this.input.className = 'custom-toggle-input';
    this.input.checked = this.checked;
    this.input.disabled = this.disabled;
    this.container.appendChild(this.input);

    // 自定义样式
    this.track = document.createElement('span');
    this.track.className = 'custom-toggle-track';

    this.thumb = document.createElement('span');
    this.thumb.className = 'custom-toggle-thumb';
    this.track.appendChild(this.thumb);

    this.container.appendChild(this.track);

    // 标签
    if (this.label) {
      this.labelEl = document.createElement('span');
      this.labelEl.className = 'custom-toggle-label';
      this.labelEl.textContent = this.label;
      this.container.appendChild(this.labelEl);
    }
  };

  CustomToggle.prototype._bindEvents = function() {
    var self = this;
    this.container.addEventListener('click', function(e) {
      if (self.disabled) return;
      e.preventDefault();
      self.toggle();
    });
  };

  CustomToggle.prototype.toggle = function() {
    this.checked = !this.checked;
    this.input.checked = this.checked;
    this.onChange(this.checked);
  };

  CustomToggle.prototype.setChecked = function(checked) {
    this.checked = checked;
    this.input.checked = checked;
  };

  CustomToggle.prototype.isChecked = function() {
    return this.checked;
  };

  CustomToggle.prototype.setDisabled = function(disabled) {
    this.disabled = disabled;
    this.input.disabled = disabled;
    this.container.classList.toggle('disabled', disabled);
  };

  // 导出到全局
  window.CustomCheckbox = CustomCheckbox;
  window.CustomRadio = CustomRadio;
  window.CustomToggle = CustomToggle;
})();
`;
