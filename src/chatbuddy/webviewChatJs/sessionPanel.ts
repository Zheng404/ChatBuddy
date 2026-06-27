/**
 * 聊天页会话面板前端脚本生成器。
 *
 * 导出 getSessionPanelScript(): string，返回会话面板的 JS 字符串，
 * 最终内联到聊天 WebView 的主脚本中。
 *
 * 依赖主脚本中已有的全局变量：
 * - vscode: acquireVsCodeApi() 返回值
 * - state: 全局状态对象（含 sessions, selectedSessionId, sessionPanelCollapsed, strings）
 * - dom: DOM 元素引用集合
 *
 * 职责：
 * - 会话列表渲染（本地过滤，不走 Host）
 * - 会话选择 → postMessage({type:'selectSession', ...})
 * - 新建会话 → postMessage({type:'createSession'})
 * - 面板展开/折叠（复用 state.sessionPanelCollapsed）
 * - 右键菜单（重命名 / 删除 / 导出）
 *
 * 安全约束：
 * - 禁止 innerHTML / eval，DOM 全部用 createElement
 * - 用户文本用 textContent，防 XSS
 */
export function getSessionPanelScript(): string {
  return `
// ─── 会话面板组件 ──────────────────────────────────────────────
(function() {
  'use strict';

  // DOM 引用（在主脚本 dom 对象初始化后执行，需延迟获取）
  var panel = null;
  var panelTitle = null;
  var panelCloseBtn = null;
  var panelSearchInput = null;
  var panelList = null;
  var panelNewBtn = null;
  var toggleBtn = null;

  var searchKeyword = '';
  var contextMenu = null;
  var initialized = false;

  /** 初始化 DOM 引用 */
  function initDom() {
    panel = document.getElementById('sessionPanel');
    panelTitle = document.getElementById('sessionPanelTitle');
    panelCloseBtn = document.getElementById('sessionPanelCloseBtn');
    panelSearchInput = document.getElementById('sessionPanelSearchInput');
    panelList = document.getElementById('sessionPanelList');
    panelNewBtn = document.getElementById('sessionPanelNewBtn');
    toggleBtn = document.getElementById('sessionPanelToggleBtn');
  }

  /** 格式化时间为简短显示 */
  function formatTime(timestamp) {
    if (!timestamp) return '';
    var d = new Date(timestamp);
    var now = new Date();
    var diff = now - d;
    // 今天内：显示时间
    if (diff < 86400000 && d.getDate() === now.getDate()) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    // 本年内：显示月日
    if (d.getFullYear() === now.getFullYear()) {
      return (d.getMonth() + 1) + '/' + d.getDate();
    }
    // 更早：显示年月日
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  }

  /** 获取时间分组标签 */
  function getTimeGroup(timestamp) {
    if (!timestamp) return 'other';
    var d = new Date(timestamp);
    var now = new Date();
    var diff = now - d;
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    var weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    if (d >= today) return 'today';
    if (d >= yesterday) return 'yesterday';
    if (d >= weekAgo) return 'thisWeek';
    if (d.getFullYear() === now.getFullYear()) return 'thisYear';
    return 'older';
  }

  /** 获取时间分组显示名 */
  function getTimeGroupName(group) {
    var s = state.strings || {};
    switch (group) {
      case 'today': return s.timeGroupToday || 'Today';
      case 'yesterday': return s.timeGroupYesterday || 'Yesterday';
      case 'thisWeek': return s.timeGroupThisWeek || 'This Week';
      case 'thisYear': return s.timeGroupThisYear || 'This Year';
      default: return s.timeGroupOlder || 'Older';
    }
  }

  /** 过滤会话列表 */
  function filterSessions(sessions, keyword) {
    if (!keyword) return sessions;
    var kw = keyword.toLowerCase();
    return sessions.filter(function(session) {
      return (session.title || '').toLowerCase().includes(kw);
    });
  }

  /**
   * 启动会话名称内联编辑。
   * labelEl: 原始标签元素
   * originalValue: 原始值
   * onSave: 保存回调（新值）
   */
  function startSessionInlineEdit(labelEl, originalValue, onSave) {
    var parent = labelEl.parentNode;
    if (!parent) return;

    // 创建输入框容器，保持布局稳定
    var inputWrapper = document.createElement('div');
    inputWrapper.className = 'inline-edit-wrapper';
    inputWrapper.style.display = 'flex';
    inputWrapper.style.alignItems = 'center';
    inputWrapper.style.flex = '1 1 auto';
    inputWrapper.style.minWidth = '0';

    // 创建输入框
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'inline-edit-input';
    input.value = originalValue;
    input.style.flex = '1 1 auto';
    input.style.minWidth = '0';

    inputWrapper.appendChild(input);

    // 替换标签为输入框容器
    parent.replaceChild(inputWrapper, labelEl);
    input.focus();
    input.select();

    // 保存函数
    function save() {
      var newValue = input.value.trim();
      if (newValue && newValue !== originalValue) {
        onSave(newValue);
      }
      // 恢复标签
      labelEl.textContent = newValue || originalValue;
      parent.replaceChild(labelEl, inputWrapper);
    }

    // 取消函数
    function cancel() {
      parent.replaceChild(labelEl, inputWrapper);
    }

    // Enter 保存
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        save();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    });

    // 失焦保存
    input.addEventListener('blur', function () {
      save();
    });
  }

  /** 渲染会话列表 */
  function renderSessionList() {
    if (!panelList) return;
    // 清空
    panelList.textContent = '';

    // 未选中助手或助手已删除
    if (!state.selectedAssistant || state.selectedAssistant.isDeleted) {
      var noAssistantDiv = document.createElement('div');
      noAssistantDiv.className = 'session-panel-empty';
      var noAssistantIcon = document.createElement('span');
      noAssistantIcon.className = 'codicon codicon-account';
      var noAssistantText = document.createElement('div');
      noAssistantText.className = 'session-panel-empty-text';
      noAssistantText.textContent = state.strings.selectAssistantFirst || 'Select an assistant first';
      noAssistantDiv.appendChild(noAssistantIcon);
      noAssistantDiv.appendChild(noAssistantText);
      panelList.appendChild(noAssistantDiv);
      return;
    }

    var filtered = filterSessions(state.sessions || [], searchKeyword);

    if (filtered.length === 0) {
      var emptyDiv = document.createElement('div');
      emptyDiv.className = 'session-panel-empty';
      if (searchKeyword) {
        var icon = document.createElement('span');
        icon.className = 'codicon codicon-search';
        var text = document.createElement('div');
        text.className = 'session-panel-empty-text';
        text.textContent = state.strings.noSessionMatch || 'No matching sessions';
        emptyDiv.appendChild(icon);
        emptyDiv.appendChild(text);
      } else {
        var icon = document.createElement('span');
        icon.className = 'codicon codicon-comment-discussion';
        var text = document.createElement('div');
        text.className = 'session-panel-empty-text';
        text.textContent = state.strings.sessionsEmpty || 'No sessions yet';
        var hint = document.createElement('div');
        hint.className = 'session-panel-empty-hint';
        hint.textContent = state.strings.sessionEmptyHint || 'Start a conversation below';
        emptyDiv.appendChild(icon);
        emptyDiv.appendChild(text);
        emptyDiv.appendChild(hint);
      }
      panelList.appendChild(emptyDiv);
      return;
    }

    // 按 updatedAt 倒序
    var sorted = filtered.slice().sort(function(a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    // 按时间分组
    var groupOrder = ['today', 'yesterday', 'thisWeek', 'thisYear', 'older'];
    var groupedSessions = {};
    groupOrder.forEach(function(g) { groupedSessions[g] = []; });

    for (var i = 0; i < sorted.length; i++) {
      var group = getTimeGroup(sorted[i].updatedAt);
      groupedSessions[group].push(sorted[i]);
    }

    for (var gi = 0; gi < groupOrder.length; gi++) {
      var group = groupOrder[gi];
      var sessions = groupedSessions[group];
      if (sessions.length === 0) continue;

      // 时间分组标题
      var groupHeader = document.createElement('div');
      groupHeader.className = 'session-panel-group';
      groupHeader.textContent = getTimeGroupName(group);
      panelList.appendChild(groupHeader);

      for (var si = 0; si < sessions.length; si++) {
        var session = sessions[si];
      var isSelected = state.selectedSessionId === session.id;

      var item = document.createElement('div');
      item.className = 'session-panel-item' + (isSelected ? ' selected' : '');
      item.setAttribute('data-session-id', session.id);

      var iconSpan = document.createElement('span');
      iconSpan.className = 'session-panel-item-icon codicon ' +
        (isSelected ? 'codicon-comment-discussion' : 'codicon-comment');

      var labelSpan = document.createElement('span');
      labelSpan.className = 'session-panel-item-label';
      labelSpan.textContent = session.title || (state.strings.untitledSession || 'Untitled');

      var timeSpan = document.createElement('span');
      timeSpan.className = 'session-panel-item-time';
      timeSpan.textContent = formatTime(session.updatedAt);

      // 悬停快捷操作按钮
      var actionsDiv = document.createElement('div');
      actionsDiv.className = 'session-panel-item-actions';

      var renameBtn = document.createElement('button');
      renameBtn.className = 'session-panel-action-btn';
      renameBtn.title = (state.strings && state.strings.rename) || 'Rename';
      renameBtn.setAttribute('aria-label', (state.strings && state.strings.rename) || 'Rename');
      var renameIcon = document.createElement('span');
      renameIcon.className = 'codicon codicon-edit';
      renameBtn.appendChild(renameIcon);

      var exportBtn = document.createElement('button');
      exportBtn.className = 'session-panel-action-btn';
      exportBtn.title = (state.strings && state.strings.exportSessionAction) || 'Export Session';
      exportBtn.setAttribute('aria-label', (state.strings && state.strings.exportSessionAction) || 'Export Session');
      exportBtn.appendChild(document.createElement('span')).className = 'codicon codicon-export';

      var deleteBtn = document.createElement('button');
      deleteBtn.className = 'session-panel-action-btn session-panel-action-btn-danger';
      deleteBtn.title = (state.strings && state.strings.delete) || 'Delete';
      deleteBtn.setAttribute('aria-label', (state.strings && state.strings.delete) || 'Delete');
      deleteBtn.appendChild(document.createElement('span')).className = 'codicon codicon-trash';

      actionsDiv.appendChild(renameBtn);
      actionsDiv.appendChild(exportBtn);
      actionsDiv.appendChild(deleteBtn);

      // 文本容器（名称 + 摘要）
      var textDiv = document.createElement('div');
      textDiv.className = 'session-panel-item-text';
      textDiv.appendChild(labelSpan);
      if (session.preview) {
        var previewSpan = document.createElement('span');
        previewSpan.className = 'session-panel-item-preview';
        previewSpan.textContent = session.preview;
        textDiv.appendChild(previewSpan);
      }

      // 内容容器（图标 + 文本 + 时间/操作按钮）
      var contentDiv = document.createElement('div');
      contentDiv.className = 'session-panel-item-content';
      contentDiv.appendChild(iconSpan);
      contentDiv.appendChild(textDiv);
      contentDiv.appendChild(timeSpan);
      contentDiv.appendChild(actionsDiv);
      item.appendChild(contentDiv);



      // 重命名按钮事件 - 内联编辑
      (function(sessionId, currentTitle, labelElement) {
        renameBtn.addEventListener('click', function(e) {
          e.stopPropagation();
          startSessionInlineEdit(labelElement, currentTitle, function(newName) {
            if (newName && newName !== currentTitle) {
              var assistantId = state.selectedAssistant ? state.selectedAssistant.id : '';
              vscode.postMessage({ type: 'invokeCommand', command: 'chatbuddy.renameSession', args: [assistantId, sessionId, newName] });
            }
          });
        });
      })(session.id, session.title || '', labelSpan);

      // 导出按钮事件 - 使用 invokeCommand 调用已有命令
      (function(sessionId) {
        exportBtn.addEventListener('click', function(e) {
          e.stopPropagation();
          var assistantId = state.selectedAssistant ? state.selectedAssistant.id : '';
          vscode.postMessage({ type: 'invokeCommand', command: 'chatbuddy.exportSession', args: [assistantId, sessionId] });
        });
      })(session.id);

      // 删除按钮事件 - 使用 openDangerModal 确认
      (function(sessionId, sessionTitle) {
        deleteBtn.addEventListener('click', function(e) {
          e.stopPropagation();
          var s = state.strings || {};
          var msg = (s.confirmDeleteSession || 'Delete session "{title}"?').replace('{title}', sessionTitle || '');
          if (window.openDangerModal) {
            void window.openDangerModal({
              message: msg,
              actionLabel: s.deleteAction || 'Delete',
              cancelLabel: s.cancelAction || 'Cancel'
            }).then(function(ok) {
              if (ok) {
                var assistantId = state.selectedAssistant ? state.selectedAssistant.id : '';
                vscode.postMessage({ type: 'deleteSession', assistantId: assistantId, sessionId: sessionId, confirmed: true });
              }
            });
          }
        });
      })(session.id, session.title);

      // 点击选择会话并自动隐藏面板
      (function(sessionId) {
        item.addEventListener('click', function() {
          vscode.postMessage({ type: 'selectSession', sessionId: sessionId });
          // 选择会话后自动隐藏面板
          setTimeout(function() {
            if (!state.sessionPanelCollapsed) {
              vscode.postMessage({ type: 'toggleSessionPanel' });
            }
          }, 100);
        });
      })(session.id);

      // 右键菜单
      (function(sessionId, sessionTitle) {
        item.addEventListener('contextmenu', function(e) {
          e.preventDefault();
          showContextMenu(e.clientX, e.clientY, sessionId, sessionTitle);
        });
      })(session.id, session.title);

      panelList.appendChild(item);
      }
    }
  }

  /** 显示右键菜单 */
  function showContextMenu(x, y, sessionId, sessionTitle) {
    hideContextMenu();
    var s = state.strings || {};

    // 使用共享的 contextMenu 组件
    if (window.__sb && window.__sb.showContextMenu) {
      var items = [
        { label: s.rename || 'Rename', icon: 'edit', command: 'chatbuddy.renameSession', args: [state.selectedAssistant ? state.selectedAssistant.id : '', sessionId] },
        { separator: true },
        { label: s.exportSessionAction || 'Export Session', icon: 'export', command: 'chatbuddy.exportSession', args: [state.selectedAssistant ? state.selectedAssistant.id : '', sessionId] },
        {
          label: s.delete || 'Delete',
          icon: 'trash',
          command: 'chatbuddy.deleteSession',
          args: [state.selectedAssistant ? state.selectedAssistant.id : '', sessionId],
          confirm: {
            message: (s.confirmDeleteSession || 'Delete session "{title}"?').replace('{title}', sessionTitle || ''),
            actionLabel: s.deleteAction || 'Delete',
            cancelLabel: s.cancelAction || 'Cancel'
          }
        }
      ];
      window.__sb.showContextMenu(items, x, y);
      return;
    }

    // 降级方案：自己实现
    contextMenu = document.createElement('div');
    contextMenu.className = 'context-menu';
    contextMenu.style.left = x + 'px';
    contextMenu.style.top = y + 'px';

    var items = [
      { label: s.rename || 'Rename', icon: 'edit', action: 'renameSession' },
      { separator: true },
      { label: s.exportSessionAction || 'Export Session', icon: 'export', action: 'exportSession' },
      { label: s.delete || 'Delete', icon: 'trash', action: 'deleteSession' }
    ];

    for (var i = 0; i < items.length; i++) {
      var itemDef = items[i];
      if (itemDef.separator) {
        var sep = document.createElement('div');
        sep.className = 'context-menu-separator';
        contextMenu.appendChild(sep);
        continue;
      }
      (function(def) {
        var menuItem = document.createElement('div');
        menuItem.className = 'context-menu-item';
        var iconEl = document.createElement('span');
        iconEl.className = 'codicon codicon-' + def.icon;
        iconEl.style.marginRight = '8px';
        var labelEl = document.createElement('span');
        labelEl.textContent = def.label;
        menuItem.appendChild(iconEl);
        menuItem.appendChild(labelEl);

        menuItem.addEventListener('click', function() {
          hideContextMenu();
          var assistantId = state.selectedAssistant ? state.selectedAssistant.id : '';
          if (def.action === 'deleteSession') {
            var msg = (s.confirmDeleteSession || 'Delete session "{title}"?').replace('{title}', sessionTitle || '');
            if (window.openDangerModal) {
              void window.openDangerModal({
                message: msg,
                actionLabel: s.deleteAction || 'Delete',
                cancelLabel: s.cancelAction || 'Cancel'
              }).then(function(ok) {
                if (ok) {
                  vscode.postMessage({ type: def.action, assistantId: assistantId, sessionId: sessionId });
                }
              });
            }
          } else if (def.action === 'exportSession') {
            vscode.postMessage({ type: 'invokeCommand', command: 'chatbuddy.exportSession', args: [assistantId, sessionId] });
          } else {
            vscode.postMessage({ type: def.action, assistantId: assistantId, sessionId: sessionId });
          }
        });
        contextMenu.appendChild(menuItem);
      })(itemDef);
    }

    document.body.appendChild(contextMenu);

    // 边界适配
    var rect = contextMenu.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
      contextMenu.style.left = (x - rect.width) + 'px';
    }
    if (rect.bottom > window.innerHeight) {
      contextMenu.style.top = (y - rect.height) + 'px';
    }
  }

  /** 隐藏右键菜单 */
  function hideContextMenu() {
    if (contextMenu && contextMenu.parentNode) {
      contextMenu.parentNode.removeChild(contextMenu);
    }
    contextMenu = null;
  }

  /** 更新面板可见性 */
  function updatePanelVisibility() {
    if (!panel || !toggleBtn) return;
    var collapsed = state.sessionPanelCollapsed;
    if (collapsed) {
      panel.classList.add('collapsed');
      toggleBtn.classList.remove('session-panel-toggle-active');
    } else {
      panel.classList.remove('collapsed');
      toggleBtn.classList.add('session-panel-toggle-active');
    }
  }

  /** 更新面板文案 */
  function updatePanelTexts() {
    if (!panelTitle || !panelSearchInput || !panelNewBtn) return;
    var s = state.strings || {};
    var count = (state.sessions || []).length;
    panelTitle.textContent = (s.sessionPanelTitle || 'Sessions') + (count > 0 ? ' (' + count + ')' : '');
    panelSearchInput.placeholder = s.sessionPanelSearchPlaceholder || 'Search sessions...';
    panelNewBtn.title = s.newSession || 'New Session';
  }

  /** 完整渲染（状态更新时调用） */
  function render() {
    updatePanelTexts();
    updatePanelVisibility();
    renderSessionList();
  }

  /** 初始化（在主脚本 dom 初始化后调用） */
  function init() {
    if (initialized) return;
    initDom();
    if (!panel) return;

    // 关闭按钮
    if (panelCloseBtn) {
      panelCloseBtn.addEventListener('click', function() {
        vscode.postMessage({ type: 'toggleSessionPanel' });
      });
    }

    // 切换按钮
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function() {
        vscode.postMessage({ type: 'toggleSessionPanel' });
      });
    }

    // 新建会话按钮
    if (panelNewBtn) {
      panelNewBtn.addEventListener('click', function() {
        vscode.postMessage({ type: 'createSession' });
      });
    }

    // 搜索输入
    var searchClearBtn = document.getElementById('sessionPanelSearchClear');
    if (panelSearchInput) {
      var debounceTimer = 0;
      panelSearchInput.addEventListener('input', function() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(function() {
          searchKeyword = panelSearchInput.value.trim();
          // 显示/隐藏清除按钮
          if (searchClearBtn) {
            searchClearBtn.style.display = panelSearchInput.value ? 'inline-flex' : 'none';
          }
          renderSessionList();
        }, 150);
      });
    }
    // 清除按钮事件
    if (searchClearBtn) {
      searchClearBtn.addEventListener('click', function() {
        if (panelSearchInput) {
          panelSearchInput.value = '';
          searchKeyword = '';
          searchClearBtn.style.display = 'none';
          renderSessionList();
          panelSearchInput.focus();
        }
      });
    }

    // 全局点击关闭右键菜单和自动隐藏面板
    document.addEventListener('click', function(e) {
      hideContextMenu();
      // 点击面板外部时自动隐藏面板
      if (panel && !panel.contains(e.target) && toggleBtn && !toggleBtn.contains(e.target)) {
        if (!state.sessionPanelCollapsed) {
          vscode.postMessage({ type: 'toggleSessionPanel' });
        }
      }
    });
    document.addEventListener('contextmenu', function(e) {
      // 如果右键不在会话面板内，关闭菜单
      if (panel && !panel.contains(e.target)) {
        hideContextMenu();
      }
    });

    // Escape 关闭右键菜单
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        hideContextMenu();
      }
    });

    // 拖拽调整宽度
    var resizeHandle = document.getElementById('sessionPanelResize');
    if (resizeHandle && panel) {
      var startX = 0;
      var startWidth = 0;
      var isResizing = false;

      resizeHandle.addEventListener('mousedown', function(e) {
        isResizing = true;
        startX = e.clientX;
        startWidth = panel.offsetWidth;
        resizeHandle.classList.add('session-panel-resize-active');
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        e.preventDefault();
      });

      document.addEventListener('mousemove', function(e) {
        if (!isResizing) return;
        var diff = e.clientX - startX;
        var newWidth = Math.max(200, Math.min(500, startWidth + diff));
        panel.style.width = newWidth + 'px';
      });

      document.addEventListener('mouseup', function() {
        if (isResizing) {
          isResizing = false;
          resizeHandle.classList.remove('session-panel-resize-active');
          document.body.style.cursor = '';
          document.body.style.userSelect = '';
        }
      });
    }

    initialized = true;
    render();
  }

  // 暴露给主脚本
  window.__sessionPanel = {
    init: init,
    render: render
  };
})();
`;
}
