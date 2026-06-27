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
 * - active 助手：pin / edit / delete(soft)
 * - pinned 助手：unpin / edit / delete(soft)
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
      } else if (a.contextValue === 'chatbuddy.assistant.pinned') {
        items.push({ label: s.unpinAssistant || 'Unpin', icon: 'pinned', command: 'chatbuddy.unpinAssistant', args: [a.id] });
        items.push({ label: s.editAssistant || 'Edit', icon: 'edit', command: 'chatbuddy.editAssistant', args: [a.id] });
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
      } else {
        // active
        items.push({ label: s.pinAssistant || 'Pin', icon: 'pin', command: 'chatbuddy.pinAssistant', args: [a.id] });
        items.push({ label: s.editAssistant || 'Edit', icon: 'edit', command: 'chatbuddy.editAssistant', args: [a.id] });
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
            className: 'icon-button icon-button-danger',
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
          // 活跃/置顶助手：置顶/取消置顶 / 编辑 / 删除
          if (a.contextValue === 'chatbuddy.assistant.pinned') {
            var unpinBtn = sb.createElement('button', {
              className: 'icon-button',
              title: s.unpinAssistant || 'Unpin',
              'aria-label': s.unpinAssistant || 'Unpin'
            }, null);
            unpinBtn.appendChild(sb.createElement('span', { className: 'codicon codicon-pinned' }, null));
            unpinBtn.addEventListener('click', function (e) {
              e.stopPropagation();
              sb.post({ type: 'invokeCommand', command: 'chatbuddy.unpinAssistant', args: [a.id] });
            });
            btns.push(unpinBtn);
          } else {
            var pinBtn = sb.createElement('button', {
              className: 'icon-button',
              title: s.pinAssistant || 'Pin',
              'aria-label': s.pinAssistant || 'Pin'
            }, null);
            pinBtn.appendChild(sb.createElement('span', { className: 'codicon codicon-pin' }, null));
            pinBtn.addEventListener('click', function (e) {
              e.stopPropagation();
              sb.post({ type: 'invokeCommand', command: 'chatbuddy.pinAssistant', args: [a.id] });
            });
            btns.push(pinBtn);
          }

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

          var deleteBtn = sb.createElement('button', {
            className: 'icon-button icon-button-danger',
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
