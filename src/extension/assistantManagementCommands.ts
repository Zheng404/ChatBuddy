/**
 * 助手管理命令注册模块。
 *
 * 注册助手的创建、编辑、删除、恢复、彻底删除等 CRUD 命令。
 *
 * 阶段 2.3：所有命令 handler 参数从 AssistantNode 改为 assistantId: string，
 *          适配侧边栏 Webview View 直接传 id 的调用模式。
 */
import * as vscode from 'vscode';
import { formatString } from '../chatbuddy/i18n';
import { exportAssistantProfileToFile } from '../chatbuddy/assistantEditorPanel';
import type { ExtensionContext } from './shared';

export function registerAssistantManagementCommands(ctx: ExtensionContext): vscode.Disposable[] {
  const { repository, chatController, assistantEditorPanelController, vscodeServices, refreshAll, getRuntimeStrings } = ctx;
  const strings = getRuntimeStrings;

  return [
    vscode.commands.registerCommand('chatbuddy.editAssistant', (assistantId?: string) => {
      const id = assistantId ?? repository.getSelectedAssistantId();
      if (!id) { return; }
      const assistant = repository.getAssistantById(id);
      if (!assistant || assistant.isDeleted) {
        void vscodeServices.modal.showConfirm(strings().assistantEditDeletedBlocked, { type: 'warning', targetView: 'chatbuddy.assistantsView' });
        return;
      }
      assistantEditorPanelController.openAssistantEditor(id);
    }),
    vscode.commands.registerCommand('chatbuddy.exportAssistant', async (assistantId?: string) => {
      const id = assistantId ?? repository.getSelectedAssistantId();
      if (!id) { return; }
      // 回收站中的已删除助手不提供导出入口（右键菜单不渲染该项），此处兜底拦截
      const assistant = repository.getAssistantById(id);
      if (!assistant || assistant.isDeleted) { return; }
      const result = await exportAssistantProfileToFile(assistant, strings());
      if (result.status === 'exported') {
        void vscodeServices.modal.showConfirm(formatString(strings().assistantExportDone, { path: result.path }), { type: 'info', targetView: 'chatbuddy.assistantsView' });
      } else if (result.status === 'failed') {
        void vscodeServices.modal.showConfirm(strings().assistantExportFailed, { type: 'error', targetView: 'chatbuddy.assistantsView' });
      }
    }),
    vscode.commands.registerCommand('chatbuddy.renameAssistant', (assistantId?: string, newName?: string) => {
      if (!assistantId || !newName?.trim()) { return; }
      const assistant = repository.getAssistantById(assistantId);
      if (!assistant || assistant.isDeleted) { return; }
      repository.updateAssistant(assistantId, { name: newName.trim() });
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.softDeleteAssistant', async (assistantId?: string) => {
      if (!assistantId) { return; }
      // 前端 webview 已通过 Danger Modal 确认（A 类：侧边栏右键触发）
      repository.softDeleteAssistant(assistantId);
      const remaining = repository.getAssistants().filter((a) => !a.isDeleted);
      const nextId = remaining[0]?.id;
      if (nextId) {
        repository.setSelectedAssistant(nextId);
        chatController.openAssistantChat(nextId);
      } else {
        chatController.openAssistantChat();
      }
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.restoreAssistant', (assistantId?: string) => {
      if (!assistantId) { return; }
      const restored = repository.restoreAssistant(assistantId);
      if (!restored) { return; }
      chatController.openAssistantChat(restored.id);
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.hardDeleteAssistant', async (assistantId?: string) => {
      if (!assistantId) { return; }
      // 前端 webview 已通过 Danger Modal 确认（A 类：侧边栏右键触发）
      chatController.disposePanelForAssistant(assistantId);
      await repository.hardDeleteAssistant(assistantId);
      chatController.openAssistantChat();
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.emptyRecycleBin', async () => {
      const deletedAssistants = repository.getAssistants().filter((assistant) => assistant.isDeleted);
      if (deletedAssistants.length === 0) {
        void vscodeServices.modal.showConfirm(strings().recycleBinAlreadyEmpty, { type: 'info', targetView: 'chatbuddy.assistantsView' });
        return;
      }
      const confirm = await vscodeServices.modal.showWarningConfirm(
        formatString(strings().confirmEmptyRecycleBin, { count: String(deletedAssistants.length) }),
        {
          title: strings().emptyRecycleBinAction,
          confirmLabel: strings().emptyRecycleBinAction,
          cancelLabel: strings().cancelAction,
          targetView: 'chatbuddy.assistantsView'
        }
      );
      if (confirm !== 'confirm') { return; }
      for (const assistant of deletedAssistants) {
        chatController.disposePanelForAssistant(assistant.id);
      }
      const removedCount = await repository.hardDeleteDeletedAssistants();
      chatController.openAssistantChat();
      refreshAll();
      void vscodeServices.modal.showConfirm(formatString(strings().recycleBinEmptied, { count: String(removedCount) }), { type: 'info', targetView: 'chatbuddy.assistantsView' });
    })
  ];
}
