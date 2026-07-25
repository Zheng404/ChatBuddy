/**
 * 助手树交互命令注册模块。
 *
 * 注册助手树的搜索、折叠、展开、创建分组等交互命令。
 *
 * 阶段 2.3：assistants / recycleBin 已迁移为 Webview View，
 *          搜索 / 折叠 / 聚焦等命令改为转发到 AssistantsSidebarViewProvider。
 */
import * as vscode from 'vscode';
import { DEFAULT_GROUP_ID, DELETED_GROUP_ID, isLegacyDefaultGroupName } from '../chatbuddy/constants';
import { formatString } from '../chatbuddy/i18n';
import type { ExtensionContext } from './shared';

export function registerAssistantTreeCommands(ctx: ExtensionContext): vscode.Disposable[] {
  const {
    repository,
    assistantEditorPanelController,
    sidebarViewProviders,
    vscodeServices,
    refreshAll,
    getRuntimeStrings
  } = ctx;
  const strings = getRuntimeStrings;

  return [
    vscode.commands.registerCommand('chatbuddy.createAssistant', async () => {
      const choice = await vscodeServices.modal.showQuickPick(
        [
          { label: strings().createAssistantChoiceNew, value: 'new', icon: 'add' },
          { label: strings().createAssistantChoiceFromTemplate, value: 'template', icon: 'layout' },
          { label: strings().createAssistantChoiceImport, value: 'import', icon: 'cloud-upload' }
        ],
        {
          title: strings().createAssistantChoiceTitle,
          targetView: 'chatbuddy.assistantsView',
          autoConfirm: true
        }
      );
      if (!choice || Array.isArray(choice)) { return; }
      if (choice.value === 'new') {
        assistantEditorPanelController.openCreateAssistantEditor();
        return;
      }
      if (choice.value === 'import') {
        // 从文件导入：打开新建编辑器后立即进入导入流程，解析结果覆盖表单，
        // 用户确认后通过正常保存流程创建助手
        assistantEditorPanelController.openCreateAssistantEditor();
        await assistantEditorPanelController.importAssistantIntoEditor();
        return;
      }
      const templates = repository.getTemplates();
      if (!templates.length) {
        void vscodeServices.modal.showConfirm(strings().noTemplatesAvailable, { type: 'info', targetView: 'chatbuddy.assistantsView' });
        return;
      }
      const picked = await vscodeServices.modal.showQuickPick(
        templates.map((t) => ({
          label: t.name,
          description: t.description || '',
          value: t.id,
          icon: 'symbol-misc'
        })),
        {
          title: strings().templatePickerPlaceholder,
          targetView: 'chatbuddy.assistantsView'
        }
      );
      if (!picked || Array.isArray(picked)) { return; }
      const created = repository.createAssistantFromTemplate(picked.value);
      if (!created) { return; }
      refreshAll();
      assistantEditorPanelController.openAssistantEditor(created.id);
      void vscodeServices.modal.showConfirm(formatString(strings().templateCreatedAssistant, { name: created.name }), { type: 'info', targetView: 'chatbuddy.assistantsView' });
    }),
    vscode.commands.registerCommand('chatbuddy.createAssistantFromTemplate', async () => {
      const templates = repository.getTemplates();
      if (!templates.length) {
        void vscodeServices.modal.showConfirm(strings().noTemplatesAvailable, { type: 'info', targetView: 'chatbuddy.assistantsView' });
        return;
      }
      const picked = await vscodeServices.modal.showQuickPick(
        templates.map((t) => ({
          label: t.name,
          description: t.description || '',
          value: t.id,
          icon: 'symbol-misc'
        })),
        {
          title: strings().templatePickerPlaceholder,
          targetView: 'chatbuddy.assistantsView'
        }
      );
      if (!picked || Array.isArray(picked)) { return; }
      const created = repository.createAssistantFromTemplate(picked.value);
      if (!created) { return; }
      refreshAll();
      assistantEditorPanelController.openAssistantEditor(created.id);
      void vscodeServices.modal.showConfirm(formatString(strings().templateCreatedAssistant, { name: created.name }), { type: 'info', targetView: 'chatbuddy.assistantsView' });
    }),
    vscode.commands.registerCommand('chatbuddy.createGroup', async () => {
      const name = await vscodeServices.modal.showInput({
        title: strings().createGroupPrompt,
        label: strings().createGroupPrompt,
        targetView: 'chatbuddy.assistantsView'
      });
      if (!name?.trim()) { return; }
      repository.createGroup(name.trim());
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.searchAssistants', () => {
      // 搜索框由 webview 内嵌实现，命令仅负责聚焦搜索框
      sidebarViewProviders.assistantsViewProvider.focusSearch();
    }),
    vscode.commands.registerCommand('chatbuddy.collapseAllAssistants', () => {
      sidebarViewProviders.assistantsViewProvider.collapseAll();
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.expandAllAssistants', () => {
      sidebarViewProviders.assistantsViewProvider.expandAll();
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.clearAssistantSearch', () => {
      sidebarViewProviders.assistantsViewProvider.clearSearch();
    }),
    vscode.commands.registerCommand('chatbuddy.toggleRecycleBin', () => {
      sidebarViewProviders.assistantsViewProvider.toggleRecycleBin();
    }),
    vscode.commands.registerCommand('chatbuddy.renameGroup', async (groupId?: string, newName?: string) => {
      if (!groupId) { return; }
      if (groupId === DELETED_GROUP_ID) {
        void vscodeServices.modal.showConfirm(strings().groupRenameBlocked, { type: 'warning', targetView: 'chatbuddy.assistantsView' });
        return;
      }
      const group = repository.getGroups().find((g) => g.id === groupId);
      if (!group) { return; }

      // 如果传入了新名称，直接使用（来自内联编辑）
      if (newName?.trim()) {
        repository.renameGroup(group.id, newName.trim());
        refreshAll();
        return;
      }

      // 否则弹出输入框（兼容其他调用方式）
      const name = await vscodeServices.modal.showInput({
        title: strings().renameGroupPrompt,
        label: strings().renameGroupPrompt,
        defaultValue:
          group.id === DEFAULT_GROUP_ID &&
          (!group.name.trim() || (group.updatedAt === group.createdAt && isLegacyDefaultGroupName(group.name)))
            ? strings().defaultGroupName
            : group.name,
        targetView: 'chatbuddy.assistantsView'
      });
      if (!name?.trim()) { return; }
      repository.renameGroup(group.id, name.trim());
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.deleteGroup', async (groupId?: string) => {
      if (!groupId) { return; }
      if (groupId === DEFAULT_GROUP_ID || groupId === DELETED_GROUP_ID) {
        void vscodeServices.modal.showConfirm(strings().groupDeleteBlocked, { type: 'warning', targetView: 'chatbuddy.assistantsView' });
        return;
      }
      // 前端 webview 已通过 Danger Modal 确认（A 类：侧边栏右键触发）
      repository.deleteGroup(groupId);
      refreshAll();
    })
  ];
}
