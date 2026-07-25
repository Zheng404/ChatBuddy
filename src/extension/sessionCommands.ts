/**
 * 会话管理命令注册模块。
 *
 * 注册会话的创建、重命名、删除、导出、清空等管理命令。
 *
 * 会话搜索已迁移至聊天 WebView 内的浮出面板，不再需要侧边栏搜索命令。
 */
import * as vscode from 'vscode';
import * as os from 'os';
import * as path from 'path';
import { formatString } from '../chatbuddy/i18n';
import { warn } from '../chatbuddy/utils';
import type { ExtensionContext } from './shared';
import { buildSessionExportFileName, buildSessionExportContent, SessionExportFormat } from './sessionExport';

export function registerSessionCommands(ctx: ExtensionContext): vscode.Disposable[] {
  const { repository, chatController, vscodeServices, refreshAll, getRuntimeLocale, getRuntimeStrings } = ctx;
  const strings = getRuntimeStrings;

  return [
    vscode.commands.registerCommand('chatbuddy.createSession', () => {
      chatController.createSessionForSelectedAssistant();
      chatController.openAssistantChat();
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.renameSession', async (assistantId?: string, sessionId?: string, newName?: string) => {
      if (!assistantId || !sessionId) { return; }
      const assistant = repository.getAssistantById(assistantId);
      if (!assistant) {
        void vscodeServices.modal.showConfirm(strings().noAssistantSelectedBody, { type: 'info' });
        return;
      }
      const currentSession = await repository.getSessionById(sessionId);
      if (!currentSession || currentSession.assistantId !== assistantId) {
        void vscodeServices.modal.showConfirm(strings().noSessionsToRename, { type: 'info' });
        return;
      }

      // 如果传入了新名称，直接使用（来自内联编辑）
      if (newName?.trim()) {
        repository.setSelectedAssistant(assistantId);
        chatController.renameSessionForSelectedAssistant(sessionId, newName.trim());
        chatController.openAssistantChat(assistantId);
        refreshAll();
        return;
      }

      // 否则弹出输入框（兼容其他调用方式）
      const nextTitle = await vscodeServices.modal.showInput({
        title: strings().renameSessionPrompt,
        label: strings().renameSessionPrompt,
        defaultValue: currentSession.title
      });
      if (!nextTitle?.trim()) { return; }
      repository.setSelectedAssistant(assistantId);
      chatController.renameSessionForSelectedAssistant(sessionId, nextTitle.trim());
      chatController.openAssistantChat(assistantId);
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.deleteSession', async (assistantId?: string, sessionId?: string) => {
      if (!assistantId || !sessionId) { return; }
      const assistant = repository.getAssistantById(assistantId);
      if (!assistant) {
        void vscodeServices.modal.showConfirm(strings().noAssistantSelectedBody, { type: 'info' });
        return;
      }
      const currentSession = await repository.getSessionById(sessionId);
      if (!currentSession || currentSession.assistantId !== assistantId) {
        void vscodeServices.modal.showConfirm(strings().noSessionsToDelete, { type: 'info' });
        return;
      }
      // 前端 webview 已通过 Danger Modal 确认（A 类：侧边栏右键触发）
      repository.setSelectedAssistant(assistantId);
      chatController.deleteSessionForSelectedAssistant(sessionId);
      chatController.openAssistantChat(assistantId);
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.exportSession', async (assistantId?: string, sessionId?: string) => {
      const locale = getRuntimeLocale();
      if (!assistantId || !sessionId) {
        void vscodeServices.modal.showConfirm(strings().exportSessionSelectHint, { type: 'info' });
        return;
      }
      const assistant = repository.getAssistantById(assistantId);
      if (!assistant) {
        void vscodeServices.modal.showConfirm(strings().noAssistantSelectedBody, { type: 'info' });
        return;
      }
      const currentSession = await repository.getSessionById(sessionId);
      if (!currentSession || currentSession.assistantId !== assistantId) {
        void vscodeServices.modal.showConfirm(strings().noSessionsToExport, { type: 'info' });
        return;
      }
      const formatPick = await vscodeServices.modal.showQuickPick(
        [
          { label: strings().exportFormatJson, value: 'json' as SessionExportFormat, extension: 'json' },
          { label: strings().exportFormatMarkdown, value: 'markdown' as SessionExportFormat, extension: 'md' },
          { label: strings().exportFormatHtml, value: 'html' as SessionExportFormat, extension: 'html' }
        ],
        {
          title: strings().exportSessionAction,
          message: strings().exportFormatPrompt
        }
      );
      if (!formatPick || Array.isArray(formatPick)) { return; }
      const picked = formatPick;
      const fileName = buildSessionExportFileName(currentSession.title || strings().untitledSession, picked.extension);
      const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri;
      const defaultUri = workspaceRoot
        ? vscode.Uri.joinPath(workspaceRoot, fileName)
        : vscode.Uri.file(path.join(os.homedir(), fileName));
      const saveUri = await vscode.window.showSaveDialog({
        saveLabel: strings().exportSessionAction,
        defaultUri,
        filters: { [picked.extension.toUpperCase()]: [picked.extension] }
      });
      if (!saveUri) { return; }
      try {
        const content = buildSessionExportContent(
          picked.value,
          currentSession,
          { id: assistant.id, name: assistant.name },
          locale,
          strings()
        );
        await vscode.workspace.fs.writeFile(saveUri, Buffer.from(content, 'utf8'));
        void vscodeServices.modal.showConfirm(formatString(strings().exportSessionDone, { path: saveUri.fsPath }), { type: 'info' });
      } catch (err) {
        warn('Failed to export session:', err);
        void vscodeServices.modal.showConfirm(strings().exportSessionFailed, { type: 'error' });
      }
    }),
    vscode.commands.registerCommand('chatbuddy.stopGeneration', () => {
      chatController.stopGeneration('manual');
    }),
    vscode.commands.registerCommand('chatbuddy.regenerateReply', () => {
      chatController.regenerateReply();
    }),
    vscode.commands.registerCommand('chatbuddy.clearAllSessions', async () => {
      const assistant = repository.getSelectedAssistant();
      if (!assistant || assistant.isDeleted) {
        void vscodeServices.modal.showConfirm(strings().noAssistantSelectedBody, { type: 'info' });
        return;
      }
      const sessions = repository.getSessionsForAssistant(assistant.id);
      if (!sessions.length) {
        void vscodeServices.modal.showConfirm(strings().noSessionsToClear, { type: 'info' });
        return;
      }
      const confirm = await vscodeServices.modal.showWarningConfirm(
        formatString(strings().confirmClearAllSessions, { name: assistant.name, count: String(sessions.length) }),
        {
          title: strings().clearAllSessionsAction,
          confirmLabel: strings().clearAllSessionsAction,
          cancelLabel: strings().cancelAction
        }
      );
      if (confirm !== 'confirm') { return; }
      const removedCount = repository.clearSessionsForAssistant(assistant.id);
      chatController.openAssistantChat(assistant.id);
      refreshAll();
      void vscodeServices.modal.showConfirm(formatString(strings().clearAllSessionsDone, { count: String(removedCount) }), { type: 'info' });
    })
  ];
}
