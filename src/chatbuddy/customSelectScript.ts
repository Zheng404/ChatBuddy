/**
 * 自定义下拉选择组件 JavaScript 模板。
 *
 * 替代原生 <select> 元素，提供完全可控的样式和交互。
 * 此文件导出 JavaScript 代码字符串，由 WebView 注入执行。
 */

export const CUSTOM_SELECT_SCRIPT = `
(function() {
  'use strict';

  /**
   * 自定义下拉选择组件
   * @param {HTMLElement} container - 容器元素
   * @param {Object} options - 配置选项
   */
  // i18n：各 WebView 在收到 Host 推送的 state 后设置 window.__chatBuddyCustomSelectI18n，
  // 本组件优先读取 options 显式传入的文案，其次读取该全局 i18n 对象，最后回退到内置默认值
  function getCustomSelectI18n() {
    return (typeof window !== 'undefined' && window.__chatBuddyCustomSelectI18n) || {};
  }

  function CustomSelect(container, options) {
    this.container = container;
    this.options = options || {};
    this.items = this.options.items || [];
    this.value = this.options.value || null;
    var i18n = getCustomSelectI18n();
    this.placeholder = this.options.placeholder || i18n.placeholder || '请选择...';
    this.disabled = this.options.disabled || false;
    this.searchable = this.options.searchable || false;
    this.onChange = this.options.onChange || function() {};

    this.isOpen = false;
    this.focusedIndex = -1;
    this.filteredItems = this.items;

    this._render();
    this._bindEvents();
  }

  CustomSelect.prototype._render = function() {
    this.container.innerHTML = '';
    this.container.className = 'custom-select' + (this.disabled ? ' disabled' : '');

    // 创建触发按钮
    this.trigger = document.createElement('div');
    this.trigger.className = 'custom-select-trigger';
    this.trigger.tabIndex = this.disabled ? -1 : 0;
    this.trigger.setAttribute('role', 'combobox');
    this.trigger.setAttribute('aria-expanded', 'false');
    this.trigger.setAttribute('aria-haspopup', 'listbox');

    // 显示值
    this.valueEl = document.createElement('span');
    this.valueEl.className = 'custom-select-value';
    this.trigger.appendChild(this.valueEl);

    // 箭头
    this.arrowEl = document.createElement('span');
    this.arrowEl.className = 'custom-select-arrow';
    this.arrowEl.innerHTML = '<svg width="10" height="6" viewBox="0 0 10 6" fill="none"><path d="M1 1l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    this.trigger.appendChild(this.arrowEl);

    this.container.appendChild(this.trigger);

    // 创建下拉面板
    this.dropdown = document.createElement('div');
    this.dropdown.className = 'custom-select-dropdown';
    this.dropdown.setAttribute('role', 'listbox');

    // 搜索框（如果启用）
    if (this.searchable) {
      this.searchContainer = document.createElement('div');
      this.searchContainer.className = 'custom-select-search';

      this.searchInput = document.createElement('input');
      this.searchInput.type = 'text';
      this.searchInput.placeholder = this.options.searchPlaceholder || getCustomSelectI18n().searchPlaceholder || '搜索...';
      this.searchContainer.appendChild(this.searchInput);

      this.dropdown.appendChild(this.searchContainer);
    }

    // 选项列表容器
    this.optionsList = document.createElement('div');
    this.optionsList.className = 'custom-select-options';
    this.dropdown.appendChild(this.optionsList);

    this.container.appendChild(this.dropdown);

    // 更新显示
    this._updateValue();
    this._renderOptions();
  };

  CustomSelect.prototype._renderOptions = function() {
    this.optionsList.innerHTML = '';

    if (this.filteredItems.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'custom-select-empty';
      empty.textContent = this.options.emptyText || getCustomSelectI18n().emptyText || '无匹配项';
      this.optionsList.appendChild(empty);
      return;
    }

    var self = this;
    this.filteredItems.forEach(function(item, index) {
      var option = document.createElement('div');
      option.className = 'custom-select-option' + (item.value === self.value ? ' selected' : '');
      option.dataset.value = item.value;
      option.dataset.index = index;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', item.value === self.value ? 'true' : 'false');

      // 选中指示器
      var check = document.createElement('span');
      check.className = 'custom-select-option-check codicon codicon-check';
      option.appendChild(check);

      // 标签
      var label = document.createElement('span');
      label.className = 'custom-select-option-label';
      label.textContent = item.label;
      option.appendChild(label);

      // 描述（如果有）
      if (item.description) {
        var desc = document.createElement('span');
        desc.className = 'custom-select-option-description';
        desc.textContent = item.description;
        option.appendChild(desc);
      }

      // 点击事件
      option.addEventListener('click', function() {
        self.select(item.value);
      });

      self.optionsList.appendChild(option);
    });
  };

  CustomSelect.prototype._updateValue = function() {
    var selected = this.items.find(function(item) { return item.value === this.value; }.bind(this));
    if (selected) {
      this.valueEl.textContent = selected.label;
      this.valueEl.className = 'custom-select-value';
    } else {
      this.valueEl.textContent = this.placeholder;
      this.valueEl.className = 'custom-select-value custom-select-placeholder';
    }
  };

  CustomSelect.prototype._bindEvents = function() {
    var self = this;

    // 触发按钮点击
    this.trigger.addEventListener('click', function(e) {
      e.stopPropagation();
      if (!self.disabled) {
        self.toggle();
      }
    });

    // 键盘事件
    this.trigger.addEventListener('keydown', function(e) {
      if (self.disabled) return;

      switch (e.key) {
        case 'Enter':
        case ' ':
          e.preventDefault();
          if (self.isOpen && self.focusedIndex >= 0) {
            self.select(self.filteredItems[self.focusedIndex].value);
          } else {
            self.toggle();
          }
          break;
        case 'ArrowDown':
          e.preventDefault();
          if (!self.isOpen) {
            self.open();
          } else {
            self._focusNext();
          }
          break;
        case 'ArrowUp':
          e.preventDefault();
          if (self.isOpen) {
            self._focusPrev();
          }
          break;
        case 'Escape':
          if (self.isOpen) {
            e.preventDefault();
            self.close();
          }
          break;
        case 'Tab':
          if (self.isOpen) {
            self.close();
          }
          break;
      }
    });

    // 搜索框事件
    if (this.searchable && this.searchInput) {
      this.searchInput.addEventListener('input', function() {
        self._filterItems(this.value);
      });

      this.searchInput.addEventListener('keydown', function(e) {
        switch (e.key) {
          case 'ArrowDown':
            e.preventDefault();
            self._focusNext();
            break;
          case 'ArrowUp':
            e.preventDefault();
            self._focusPrev();
            break;
          case 'Enter':
            e.preventDefault();
            if (self.focusedIndex >= 0) {
              self.select(self.filteredItems[self.focusedIndex].value);
            }
            break;
          case 'Escape':
            e.preventDefault();
            self.close();
            break;
        }
      });
    }

    // 点击外部关闭（打开时下拉面板会被 portal 到 body，需同时排除面板内的点击）
    this._documentClickHandler = function(e) {
      if (!self.container.contains(e.target) && !(self.dropdown && self.dropdown.contains(e.target))) {
        self.close();
      }
    };
    document.addEventListener('click', this._documentClickHandler);

    // Escape 统一收起（弹窗自身的 Escape 关闭逻辑互不干扰，close 幂等）
    this._documentKeyHandler = function(e) {
      if (e.key === 'Escape' && self.isOpen) {
        self.close();
      }
    };
    document.addEventListener('keydown', this._documentKeyHandler);

    // 窗口尺寸变化时重新定位下拉面板
    this._windowResizeHandler = function() {
      if (self.isOpen) { self._positionDropdown(); }
    };
    window.addEventListener('resize', this._windowResizeHandler);

    // 任意祖先容器滚动时重新定位（capture 捕获，避免 trigger 滚动后面板脱节）
    this._windowScrollHandler = function() {
      if (self.isOpen) { self._positionDropdown(); }
    };
    window.addEventListener('scroll', this._windowScrollHandler, true);
  };

  CustomSelect.prototype._focusNext = function() {
    if (this.filteredItems.length === 0) return;
    this.focusedIndex = Math.min(this.focusedIndex + 1, this.filteredItems.length - 1);
    this._updateFocused();
  };

  CustomSelect.prototype._focusPrev = function() {
    if (this.filteredItems.length === 0) return;
    this.focusedIndex = Math.max(this.focusedIndex - 1, 0);
    this._updateFocused();
  };

  CustomSelect.prototype._updateFocused = function() {
    var options = this.optionsList.querySelectorAll('.custom-select-option');
    options.forEach(function(opt, i) {
      opt.classList.toggle('focused', i === this.focusedIndex);
    }.bind(this));

    // 滚动到可见区域
    var focused = this.optionsList.querySelector('.custom-select-option.focused');
    if (focused) {
      focused.scrollIntoView({ block: 'nearest' });
    }
  };

  CustomSelect.prototype._filterItems = function(query) {
    if (!query) {
      this.filteredItems = this.items;
    } else {
      var lowerQuery = query.toLowerCase();
      this.filteredItems = this.items.filter(function(item) {
        return item.label.toLowerCase().includes(lowerQuery) ||
               (item.description && item.description.toLowerCase().includes(lowerQuery));
      });
    }
    this.focusedIndex = -1;
    this._renderOptions();
  };

  CustomSelect.prototype.open = function() {
    if (this.isOpen || this.disabled) return;
    this.isOpen = true;
    // Portal 到 body：position:fixed 的包含块会被 transform/filter 祖先（如弹窗卡片的
    // scale 动画）劫持为该祖先，导致空间按卡片计算、面板被裁剪或飞出。
    // 挂到 body 下后 fixed 恒以视口定位，配合视口坐标计算在所有场景一致。
    if (this.dropdown.parentNode !== document.body) {
      document.body.appendChild(this.dropdown);
    }
    this.container.classList.add('open');
    // 面板自身也标记打开态：portal 到 body 后已脱离容器，容器上的 open 类无法作用到面板样式
    this.dropdown.classList.add('open');
    this.trigger.setAttribute('aria-expanded', 'true');
    this._positionDropdown();
    this.focusedIndex = this.filteredItems.findIndex(function(item) { return item.value === this.value; }.bind(this));
    this._updateFocused();

    if (this.searchable && this.searchInput) {
      this.searchInput.value = '';
      this._filterItems('');
      this.searchInput.focus();
    }
  };

  CustomSelect.prototype._positionDropdown = function() {
    if (!this.dropdown) return;
    // 容器可能已被重渲染移除（如设置中心 stateSync 重绘），此时直接收起避免孤儿面板
    if (!this.container.isConnected) {
      this.close();
      return;
    }
    var rect = this.container.getBoundingClientRect();
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    // 测量下拉面板预期高度（visibility:hidden 仍占据布局，offsetHeight 可测）
    var estHeight = Math.min(this.dropdown.offsetHeight || 280, 280);
    var gap = 4;
    var margin = 8;
    var spaceBelow = vh - rect.bottom;
    var spaceAbove = rect.top;
    // 下方空间不足且上方更充裕时向上展开（修复底部控件下拉被截断）
    var openDownward = spaceBelow >= estHeight + gap || spaceBelow >= spaceAbove;
    var top, maxHeight;
    if (openDownward) {
      top = rect.bottom + gap;
      maxHeight = spaceBelow - gap - margin;
    } else {
      maxHeight = spaceAbove - gap - margin;
      // 先施加高度截断，再实测面板高度定位，保证底边恰好贴住触发器上方
      // （若用估算高度定位，面板实际更矮时底边会越过触发器造成遮挡）
      this.dropdown.style.maxHeight = Math.max(120, maxHeight) + 'px';
      var measured = this.dropdown.offsetHeight || estHeight;
      top = Math.max(gap, rect.top - measured - gap);
    }
    var left = rect.left;
    var width = rect.width;
    // 横向溢出保护（相对视口）
    if (left + width > vw - margin) {
      left = vw - width - margin;
    }
    if (left < margin) {
      left = margin;
    }
    this.dropdown.style.top = top + 'px';
    this.dropdown.style.left = left + 'px';
    this.dropdown.style.width = width + 'px';
    this.dropdown.style.maxHeight = Math.max(120, maxHeight) + 'px';
    this.dropdown.classList.toggle('dropup', !openDownward);
  };

  CustomSelect.prototype.close = function() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.container.classList.remove('open');
    if (this.dropdown) {
      this.dropdown.classList.remove('open');
    }
    this.trigger.setAttribute('aria-expanded', 'false');
    this.focusedIndex = -1;
    // 面板送回容器内，保持 DOM 结构完整（容器被移除时面板随之回收，不留孤儿节点）
    if (this.dropdown && this.dropdown.parentNode !== this.container) {
      this.container.appendChild(this.dropdown);
    }
  };

  CustomSelect.prototype.toggle = function() {
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  };

  CustomSelect.prototype.select = function(value) {
    if (this.disabled) return;
    this.value = value;
    this._updateValue();
    this._renderOptions();
    this.close();
    this.trigger.focus();
    this.onChange(value);
  };

  CustomSelect.prototype.setValue = function(value) {
    this.value = value;
    this._updateValue();
    this._renderOptions();
  };

  CustomSelect.prototype.getValue = function() {
    return this.value;
  };

  CustomSelect.prototype.setItems = function(items) {
    this.items = items;
    this.filteredItems = items;
    this._renderOptions();
    this._updateValue();
  };

  CustomSelect.prototype.setDisabled = function(disabled) {
    this.disabled = disabled;
    this.container.classList.toggle('disabled', disabled);
    this.trigger.tabIndex = disabled ? -1 : 0;
  };

  CustomSelect.prototype.destroy = function() {
    // 清理事件监听器
    if (this._documentClickHandler) {
      document.removeEventListener('click', this._documentClickHandler);
      this._documentClickHandler = null;
    }
    if (this._documentKeyHandler) {
      document.removeEventListener('keydown', this._documentKeyHandler);
      this._documentKeyHandler = null;
    }
    if (this._windowResizeHandler) {
      window.removeEventListener('resize', this._windowResizeHandler);
      this._windowResizeHandler = null;
    }
    if (this._windowScrollHandler) {
      window.removeEventListener('scroll', this._windowScrollHandler, true);
      this._windowScrollHandler = null;
    }
    // 清理 DOM（下拉面板可能仍 portal 在 body 下，需先归还再统一清空）
    this.close();
    this.container.innerHTML = '';
    this.container.className = 'custom-select';
    // 清理引用
    this.trigger = null;
    this.dropdown = null;
    this.optionsList = null;
    this.valueEl = null;
    this.arrowEl = null;
  };

  // 导出到全局
  window.CustomSelect = CustomSelect;
})();
`;
