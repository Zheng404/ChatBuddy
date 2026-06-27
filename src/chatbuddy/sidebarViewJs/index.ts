/**
 * 侧边栏前端脚本入口聚合。
 *
 * 导出：
 * - getSidebarBodyHtml(): 助手视图的 body 骨架 HTML
 * - getSidebarScript():   拼接 shared + treeList + contextMenu + searchBox + assistants 脚本
 */
import { getAssistantsScript } from './assistants';
import { getContextMenuScript } from './contextMenu';
import { getSearchBoxScript } from './searchBox';
import { getSharedScript } from './shared';
import { getTreeListScript } from './treeList';
import { getDangerModalScript } from '../webviewShared';

/**
 * 返回助手视图的 body HTML。
 *
 * assistants / recycleBin 统一使用 assistantsRoot + assistantsLoading 骨架，
 * 前端脚本会按 mode 动态创建搜索框与列表容器。
 */
export function getSidebarBodyHtml(): string {
  return (
    '<div class="sidebar-root" id="assistantsRoot">' +
    '<div class="loading" id="assistantsLoading">Loading...</div>' +
    '</div>'
  );
}

/**
 * 返回完整前端脚本。
 *
 * 注入 SIDEBAR_VIEW_KIND 常量（固定为 'assistants'），再依次拼接：
 * - shared + dangerModal + treeList + contextMenu + searchBox（共用基础组件）
 * - assistants 专用脚本（IIFE 自执行）
 *
 * 注意：dangerModal 必须在 shared 之后（依赖 window.__sb 命名空间挂载），
 * 且在 contextMenu 之前（contextMenu 点击确认时调用 sb.openDangerModal）。
 */
export function getSidebarScript(): string {
  const header = 'var SIDEBAR_VIEW_KIND = "assistants";';
  const common =
    header + '\n' +
    getSharedScript() + '\n' +
    getDangerModalScript() + '\n' +
    getTreeListScript() + '\n' +
    getContextMenuScript() + '\n' +
    getSearchBoxScript();

  return common + '\n' + getAssistantsScript();
}
