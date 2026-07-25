/**
 * Assistants / RecycleBin 侧边栏 Webview 前端脚本生成器。
 *
 * 导出 getAssistantsScript(): string，返回前端 IIFE JS 字符串，最终内联到 webview。
 * 依赖 shared.ts / treeList.ts / contextMenu.ts / searchBox.ts 暴露的 window.__sb 命名空间。
 *
 * 渲染逻辑：
 * - main 模式：顶部搜索框（一次性创建，跨渲染保留）+ 分组树列表
 * - recycle 模式：无搜索框，平铺已删除助手，不足 minRecycleRows 时补 spacer
 *
   * 右键菜单项与原 TreeView package.json 的 when 子句 1:1 对齐：
   * - active 助手：edit / export / delete(soft)
   * - deleted 助手：restore / hardDelete
   * - default 分组：rename（系统分组不可删除）
   * - custom 分组：rename / delete
   *
 * 安全约束（符合 AGENTS.md WebView 规范）：
 * - 禁止 innerHTML / eval，DOM 全部用 createElement，文本用 textContent
 * - 命令参数通过闭包 capture，不在 DOM 上以 JSON 存储敏感数据
 */
export function getAssistantsScript(): string {
  return `// ─── Assistants / RecycleBin 侧边栏前端脚本 ─────────────────
(function () {
  'use strict';

  var sb = window.__sb;
  if (!sb) { return; }

  var root = sb.dom('assistantsRoot');
  var loading = sb.dom('assistantsLoading');
  // 搜索框控件（仅 main 模式创建一次，跨渲染保留）
  var searchControls = null;
  // 列表容器（创建一次，renderTreeList 每次清空并重填）
  var listEl = null;
  // 最近一次 state，供右键菜单查找节点详情
  var lastState = null;
  // 拖拽状态：当前被拖动的助手 id 与所属分组 id
  var dragState = null;
  var dragListenersAttached = false;
  var DRAGGING_CLASS = 'dragging';
  var DROP_BEFORE_CLASS = 'drop-before';
  var DROP_AFTER_CLASS = 'drop-after';
  var DROP_INTO_CLASS = 'drop-into';

  /** 从 lastState 中按 id 查找助手 */
  function findAssistant(id) {
    if (!lastState) { return null; }
    for (var i = 0; i < lastState.assistants.length; i++) {
      if (lastState.assistants[i].id === id) { return lastState.assistants[i]; }
    }
    return null;
  }

  /** 从 lastState 中按 id 查找分组 */
  function findGroup(id) {
    if (!lastState || !lastState.groups) { return null; }
    for (var i = 0; i < lastState.groups.length; i++) {
      if (lastState.groups[i].id === id) { return lastState.groups[i]; }
    }
    return null;
  }

  /**
   * 返回最近的投放目标（助手行或分组行）。
   * 返回 { kind:'item'|'group', el, id, groupId? }。
   */
  function closestDropTarget(el) {
    while (el && el !== listEl && el !== document.body) {
      if (el.classList && el.dataset) {
        if (el.classList.contains('tree-item') && el.dataset.nodeKind === 'item') {
          return { kind: 'item', el: el, id: el.dataset.itemId, groupId: el.dataset.groupId };
        }
        if (el.classList.contains('tree-group') && el.dataset.nodeKind === 'group') {
          return { kind: 'group', el: el, id: el.dataset.groupId };
        }
      }
      el = el.parentNode;
    }
    return null;
  }

  /** 判断目标分组是否有效（非回收站/已删除） */
  function isValidDropGroup(groupId) {
    var g = findGroup(groupId);
    return g && g.kind !== 'deleted';
  }

  /** 清除所有投放指示器（助手行 + 分组行） */
  function clearDropIndicators() {
    if (!listEl) { return; }
    var items = listEl.querySelectorAll('.tree-item');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.remove(DROP_BEFORE_CLASS, DROP_AFTER_CLASS);
    }
    var groups = listEl.querySelectorAll('.tree-group');
    for (var j = 0; j < groups.length; j++) {
      groups[j].classList.remove(DROP_INTO_CLASS);
    }
  }

  /** 判断助手是否可拖动（仅 main 模式、非搜索、非删除） */
  function isDraggableAssistant(a) {
    if (!a || !lastState) { return false; }
    if (lastState.mode !== 'main') { return false; }
    if (lastState.searchKeyword) { return false; }
    if (a.contextValue === 'chatbuddy.assistant.deleted') { return false; }
    return true;
  }

  /** 计算新的助手 ID 顺序 */
  function reorderAssistantIds(dragId, targetId, before) {
    if (!lastState || !lastState.assistants) { return null; }
    var ids = [];
    for (var i = 0; i < lastState.assistants.length; i++) { ids.push(lastState.assistants[i].id); }
    var dragIdx = ids.indexOf(dragId);
    var targetIdx = ids.indexOf(targetId);
    if (dragIdx < 0 || targetIdx < 0 || dragId === targetId) { return null; }
    ids.splice(dragIdx, 1);
    // 移除被拖动项后，若其原本在目标之前，目标索引会左移一位
    var insertIdx = targetIdx;
    if (dragIdx < targetIdx) { insertIdx = targetIdx - 1; }
    if (!before) { insertIdx += 1; }
    ids.splice(insertIdx, 0, dragId);
    return ids;
  }

  /** 计算分组标题作为目标时的新助手 ID 顺序（拖到目标分组第一个位置） */
  function reorderAssistantIdsForGroup(dragId, targetGroupId) {
    if (!lastState || !lastState.assistants) { return null; }
    var ids = [];
    var firstInGroupIdx = -1;
    for (var i = 0; i < lastState.assistants.length; i++) {
      var id = lastState.assistants[i].id;
      ids.push(id);
      if (firstInGroupIdx < 0 && lastState.assistants[i].groupId === targetGroupId && id !== dragId) {
        firstInGroupIdx = i;
      }
    }
    var dragIdx = ids.indexOf(dragId);
    if (dragIdx < 0) { return null; }
    ids.splice(dragIdx, 1);
    // 目标分组已有助手：插入到该分组第一个助手之前
    if (firstInGroupIdx >= 0) {
      var insertIdx = firstInGroupIdx;
      if (dragIdx < firstInGroupIdx) { insertIdx = firstInGroupIdx - 1; }
      ids.splice(insertIdx, 0, dragId);
    } else {
      // 空分组：放到最后
      ids.push(dragId);
    }
    return ids;
  }

  /** 绑定列表容器的拖拽事件（一次性） */
  function attachDragListeners(container) {
    if (!container || dragListenersAttached) { return; }
    dragListenersAttached = true;

    container.addEventListener('dragstart', function (e) {
      if (!lastState || !listEl) { return; }
      var target = closestDropTarget(e.target);
      if (!target || target.kind !== 'item') { return; }
      var a = findAssistant(target.id);
      if (!isDraggableAssistant(a)) { return; }
      dragState = { id: a.id, groupId: a.groupId };
      e.dataTransfer.setData('text/plain', a.id);
      e.dataTransfer.effectAllowed = 'move';
      target.el.classList.add(DRAGGING_CLASS);
      if (sb.hideContextMenu) { sb.hideContextMenu(); }
    });

    container.addEventListener('dragover', function (e) {
      if (!dragState || !listEl) { return; }
      e.preventDefault();
      clearDropIndicators();
      var target = closestDropTarget(e.target);
      if (!target) { e.dataTransfer.dropEffect = 'none'; return; }

      if (target.kind === 'item') {
        var a = findAssistant(target.id);
        if (!a || !isDraggableAssistant(a) || !isValidDropGroup(a.groupId)) {
          e.dataTransfer.dropEffect = 'none';
          return;
        }
        var rect = target.el.getBoundingClientRect();
        var before = e.clientY < rect.top + rect.height / 2;
        target.el.classList.add(before ? DROP_BEFORE_CLASS : DROP_AFTER_CLASS);
      } else if (target.kind === 'group') {
        var g = findGroup(target.id);
        if (!g || !isValidDropGroup(g.id)) {
          e.dataTransfer.dropEffect = 'none';
          return;
        }
        target.el.classList.add(DROP_INTO_CLASS);
      }
      e.dataTransfer.dropEffect = 'move';
    });

    container.addEventListener('drop', function (e) {
      if (!dragState || !listEl) { return; }
      e.preventDefault();
      e.stopPropagation();
      var target = closestDropTarget(e.target);
      if (!target) { clearDropIndicators(); return; }

      var groupChanges = {};
      var orderedIds = null;

      if (target.kind === 'item') {
        var a = findAssistant(target.id);
        if (!a || !isDraggableAssistant(a) || !isValidDropGroup(a.groupId) || a.id === dragState.id) {
          clearDropIndicators();
          return;
        }
        var before = target.el.classList.contains(DROP_BEFORE_CLASS);
        if (!before && !target.el.classList.contains(DROP_AFTER_CLASS)) {
          var rect = target.el.getBoundingClientRect();
          before = e.clientY < rect.top + rect.height / 2;
        }
        orderedIds = reorderAssistantIds(dragState.id, a.id, before);
        if (a.groupId !== dragState.groupId) { groupChanges[dragState.id] = a.groupId; }
      } else if (target.kind === 'group') {
        var g = findGroup(target.id);
        if (!g || !isValidDropGroup(g.id)) { clearDropIndicators(); return; }
        orderedIds = reorderAssistantIdsForGroup(dragState.id, g.id);
        if (g.id !== dragState.groupId) { groupChanges[dragState.id] = g.id; }
      }

      if (orderedIds) {
        var msg = { type: 'reorderAssistants', orderedIds: orderedIds };
        if (Object.keys(groupChanges).length > 0) { msg.groupChanges = groupChanges; }
        sb.post(msg);
      }
      clearDropIndicators();
    });

    container.addEventListener('dragleave', function (e) {
      if (e.relatedTarget && listEl && !listEl.contains(e.relatedTarget)) {
        clearDropIndicators();
      }
    });

    container.addEventListener('dragend', function () {
      clearDropIndicators();
      if (listEl) {
        var dragging = listEl.querySelector('.' + DRAGGING_CLASS);
        if (dragging) { dragging.classList.remove(DRAGGING_CLASS); }
      }
      dragState = null;
    });
  }

  /**
   * 根据节点 contextValue 构造右键菜单项。
   * node: { kind:'item'|'group', id, contextValue }
   *
   * 危险操作（softDelete / hardDelete / deleteGroup）携带 confirm 字段，
   * 由 contextMenu 组件在点击前先弹 Danger Modal 确认（A 类：webview 内触发）。
   */
  function getMenuItems(node) {
    var items = [];
    var s = (lastState && lastState.strings) || {};

    if (node.kind === 'item') {
      var a = findAssistant(node.id);
      if (!a) { return items; }
      if (a.contextValue === 'chatbuddy.assistant.deleted') {
        items.push({ label: s.restoreAssistant || 'Restore', icon: 'history', command: 'chatbuddy.restoreAssistant', args: [a.id] });
        items.push({ separator: true });
        items.push({
          label: s.hardDeleteAssistant || 'Delete Permanently',
          icon: 'trash',
          command: 'chatbuddy.hardDeleteAssistant',
          args: [a.id],
          confirm: {
            message: (s.confirmHardDeleteAssistant || 'Delete "{name}" permanently?').replace('{name}', a.name || a.id),
            actionLabel: s.hardDeleteAction || 'Delete',
            cancelLabel: s.cancelAction || 'Cancel'
          }
        });
      } else {
        // active
        items.push({ label: s.editAssistant || 'Edit', icon: 'edit', command: 'chatbuddy.editAssistant', args: [a.id] });
        items.push({ label: s.assistantExportAction || 'Export', icon: 'export', command: 'chatbuddy.exportAssistant', args: [a.id] });
        items.push({ separator: true });
        items.push({
          label: s.deleteAssistant || 'Delete',
          icon: 'trash',
          command: 'chatbuddy.softDeleteAssistant',
          args: [a.id],
          confirm: {
            message: (s.confirmDeleteAssistant || 'Delete "{name}"?').replace('{name}', a.name || a.id),
            actionLabel: s.deleteAction || 'Delete',
            cancelLabel: s.cancelAction || 'Cancel'
          }
        });
      }
    } else if (node.kind === 'group') {
      var g = findGroup(node.id);
      if (!g) { return items; }
      items.push({ label: s.rename || 'Rename', icon: 'edit', command: 'chatbuddy.renameGroup', args: [g.id] });
      // 默认分组（系统分组）不可删除
      if (g.contextValue === 'chatbuddy.group.custom') {
        items.push({ separator: true });
        items.push({
          label: s.delete || 'Delete',
          icon: 'trash',
          command: 'chatbuddy.deleteGroup',
          args: [g.id],
          confirm: {
            message: (s.confirmDeleteGroup || 'Delete group "{name}"?').replace('{name}', g.displayName || g.name || g.id),
            actionLabel: s.deleteAction || 'Delete',
            cancelLabel: s.cancelAction || 'Cancel'
          }
        });
      }
    }
    return items;
  }

  /** 首次渲染时创建布局骨架（搜索框 + 列表容器） */
  function ensureLayout(state) {
    if (loading) { loading.style.display = 'none'; }
    // 搜索框仅 main 模式创建一次
    if (!searchControls && state.mode === 'main' && root) {
      searchControls = sb.createSearchBox(root, {
        placeholder: (state.strings && state.strings.assistantSearchPlaceholder) || 'Search assistants...',
        // 过滤由 host 端 buildState 完成，本地 onSearch 无需额外操作
        onSearch: function () { /* no-op */ }
      });
    }
    // 列表容器创建一次，后续 renderTreeList 会清空重填
    if (!listEl && root) {
      listEl = sb.createElement('div', { className: 'tree-list', id: 'assistantsList' }, null);
      root.appendChild(listEl);
      attachDragListeners(listEl);
    }
  }

  /** 更新回收站模式提示 */
  function updateRecycleBinBanner(state) {
    var existingBanner = root.querySelector('.recycle-bin-banner');
    if (state.mode === 'recycle') {
      if (!existingBanner) {
        var banner = sb.createElement('div', { className: 'recycle-bin-banner' }, null);
        var icon = sb.createElement('span', { className: 'codicon codicon-trash' }, null);
        var text = sb.createElement('span', {}, null);
        text.textContent = (state.strings && state.strings.recycleBinMode) || 'Recycle Bin';
        banner.appendChild(icon);
        banner.appendChild(text);
        root.insertBefore(banner, root.firstChild);
      }
    } else {
      if (existingBanner) {
        existingBanner.remove();
      }
    }
  }

  /** 全量渲染 */
  function render(state) {
    lastState = state;
    ensureLayout(state);
    updateRecycleBinBanner(state);
    if (!listEl) { return; }

    // 构造 groups（main 和 recycle 模式都显示分组）
    var groups = (state.groups || []).map(function (g) {
      return { id: g.id, name: g.displayName, collapsed: g.collapsed, contextValue: g.contextValue };
    });

    // 构造 items（平面列表，renderTreeList 会按 groupId 归入各分组）
    var items = (state.assistants || []).map(function (a) {
      return {
        id: a.id,
        groupId: a.groupId,
        label: a.name,
        description: a.note || '',
        icon: a.avatar || 'account',
        selected: state.selectedAssistantId === a.id,
        contextValue: a.contextValue,
        tooltip: a.note || a.name
      };
    });

    sb.renderTreeList(listEl, groups, items, {
      minRows: state.mode === 'recycle' ? (state.minRecycleRows || 4) : 0,
      emptyText: (state.strings && state.strings.sidebarEmpty) || 'No assistants in this group',
      emptyIcon: 'account',
      onLeafClick: function (id) {
        // openAssistantChat 接受 string id
        sb.post({ type: 'invokeCommand', command: 'chatbuddy.openAssistantChat', args: [id] });
      },
      onGroupToggle: function (groupId) {
        // treeList 仅传回 groupId，需自行查表计算新折叠态
        var grp = findGroup(groupId);
        var newCollapsed = grp ? !grp.collapsed : true;
        sb.post({ type: 'toggleGroupCollapse', groupId: groupId, collapsed: newCollapsed });
      },
      onContextMenu: function (node, x, y) {
        var menuItems = getMenuItems(node);
        if (menuItems.length > 0) {
          sb.showContextMenu(menuItems, x, y);
        }
      },
      onLeafActions: function (item, labelEl) {
        var a = findAssistant(item.id);
        if (!a) { return []; }
        var s = (lastState && lastState.strings) || {};
        var btns = [];

        if (a.contextValue === 'chatbuddy.assistant.deleted') {
          // 已删除助手：恢复 / 永久删除
          var restoreBtn = sb.createElement('button', {
            className: 'icon-button',
            title: s.restoreAssistant || 'Restore',
            'aria-label': s.restoreAssistant || 'Restore'
          }, null);
          restoreBtn.appendChild(sb.createElement('span', { className: 'codicon codicon-history' }, null));
          restoreBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            sb.post({ type: 'invokeCommand', command: 'chatbuddy.restoreAssistant', args: [a.id] });
          });
          btns.push(restoreBtn);

          var hardDeleteBtn = sb.createElement('button', {
            className: 'icon-button danger',
            title: s.hardDeleteAssistant || 'Delete Permanently',
            'aria-label': s.hardDeleteAssistant || 'Delete Permanently'
          }, null);
          hardDeleteBtn.appendChild(sb.createElement('span', { className: 'codicon codicon-trash' }, null));
          hardDeleteBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (sb.openDangerModal) {
              void sb.openDangerModal({
                message: (s.confirmHardDeleteAssistant || 'Delete "{name}" permanently?').replace('{name}', a.name || a.id),
                actionLabel: s.hardDeleteAction || 'Delete',
                cancelLabel: s.cancelAction || 'Cancel'
              }).then(function (ok) {
                if (ok) {
                  sb.post({ type: 'invokeCommand', command: 'chatbuddy.hardDeleteAssistant', args: [a.id] });
                }
              });
            }
          });
          btns.push(hardDeleteBtn);
        } else {
          // 活跃助手：编辑 / 导出 / 删除
          var editBtn = sb.createElement('button', {
            className: 'icon-button',
            title: s.editAssistant || 'Edit',
            'aria-label': s.editAssistant || 'Edit'
          }, null);
          editBtn.appendChild(sb.createElement('span', { className: 'codicon codicon-edit' }, null));
          editBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            sb.post({ type: 'invokeCommand', command: 'chatbuddy.editAssistant', args: [a.id] });
          });
          btns.push(editBtn);

          var exportBtn = sb.createElement('button', {
            className: 'icon-button',
            title: s.assistantExportAction || 'Export',
            'aria-label': s.assistantExportAction || 'Export'
          }, null);
          exportBtn.appendChild(sb.createElement('span', { className: 'codicon codicon-export' }, null));
          exportBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            sb.post({ type: 'invokeCommand', command: 'chatbuddy.exportAssistant', args: [a.id] });
          });
          btns.push(exportBtn);

          var deleteBtn = sb.createElement('button', {
            className: 'icon-button danger',
            title: s.deleteAssistant || 'Delete',
            'aria-label': s.deleteAssistant || 'Delete'
          }, null);
          deleteBtn.appendChild(sb.createElement('span', { className: 'codicon codicon-trash' }, null));
          deleteBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (sb.openDangerModal) {
              void sb.openDangerModal({
                message: (s.confirmDeleteAssistant || 'Delete "{name}"?').replace('{name}', a.name || a.id),
                actionLabel: s.deleteAction || 'Delete',
                cancelLabel: s.cancelAction || 'Cancel'
              }).then(function (ok) {
                if (ok) {
                  sb.post({ type: 'invokeCommand', command: 'chatbuddy.softDeleteAssistant', args: [a.id] });
                }
              });
            }
          });
          btns.push(deleteBtn);
        }

        return btns;
      },
      onGroupActions: function (group, labelEl) {
        var g = findGroup(group.id);
        if (!g) { return []; }
        var s = (lastState && lastState.strings) || {};
        var btns = [];

        // 回收站模式不显示重命名按钮
        if (lastState && lastState.mode === 'recycle') {
          return btns;
        }

        // 重命名按钮 - 内联编辑
        var renameBtn = sb.createElement('button', {
          className: 'icon-button',
          title: s.rename || 'Rename',
          'aria-label': s.rename || 'Rename'
        }, null);
        renameBtn.appendChild(sb.createElement('span', { className: 'codicon codicon-edit' }, null));
        renameBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          // 内联编辑
          if (labelEl && sb.startInlineEdit) {
            sb.startInlineEdit(labelEl, g.name, function (newName) {
              if (newName && newName !== g.name) {
                sb.post({ type: 'invokeCommand', command: 'chatbuddy.renameGroup', args: [g.id, newName] });
              }
            });
          }
        });
        btns.push(renameBtn);

        return btns;
      }
    });
  }

  // 监听 Host 消息
  sb.onMessage(function (msg) {
    if (!msg) { return; }
    if (msg.type === 'state') {
      render(msg.payload);
      return;
    }
    if (msg.type === 'clearSearch' && searchControls) {
      searchControls.input.value = '';
      return;
    }
    if (msg.type === 'focusSearch' && searchControls) {
      try {
        searchControls.input.focus();
        // 高亮搜索框，提供视觉反馈
        var searchBox = searchControls.input.parentElement;
        if (searchBox && searchBox.classList.contains('search-box')) {
          searchBox.classList.add('search-box-focused');
          setTimeout(function () { searchBox.classList.remove('search-box-focused'); }, 600);
        }
      } catch (e) { /* 忽略 focus 异常 */ }
      return;
    }
    if (msg.type === 'scrollTo' && msg.id) {
      // treeList 叶子行带 data-item-id 属性
      var el = document.querySelector('[data-item-id="' + sb.escapeAttr(msg.id) + '"]');
      if (el) {
        el.scrollIntoView({ block: 'nearest' });
        el.classList.add('flash-highlight');
        setTimeout(function () { el.classList.remove('flash-highlight'); }, 800);
      }
    }
  });
})();`;
}
