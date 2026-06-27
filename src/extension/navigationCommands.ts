/**
 * 导航相关命令注册模块。
 *
 * 注册"问 AI"、打开助手聊天等导航命令。
 *
 * 阶段 2.3：命令 handler 参数统一为 id（string），适配 Webview View 调用。
 */
import * as vscode from 'vscode';
import type { ExtensionContext } from './shared';

export function registerNavigationCommands(ctx: ExtensionContext): vscode.Disposable[] {
  const { repository, chatController, vscodeServices, refreshAll, getRuntimeStrings } = ctx;
  return [
    vscode.commands.registerCommand('chatbuddy.askAI', async () => {
      const strings = getRuntimeStrings();
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        return;
      }
      const selection = editor.selection;
      const selectedText = editor.document.getText(selection);
      if (!selectedText.trim()) {
        void vscodeServices.modal.showConfirm(strings.askAiEmptySelection || strings.noAssistantSelectedBody, { type: 'info' });
        return;
      }
      const assistant = repository.getSelectedAssistant();
      if (!assistant || assistant.isDeleted) {
        void vscodeServices.modal.showConfirm(strings.noAssistantSelectedBody, { type: 'info' });
        return;
      }
      chatController.prefillComposer(selectedText, assistant.id);
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.openAssistantChat', (assistantId?: string) => {
      chatController.openAssistantChat(assistantId);
      refreshAll();
    }),
    vscode.commands.registerCommand('chatbuddy.openSessionChat', (assistantId?: string, sessionId?: string) => {
      if (!assistantId || !sessionId) { return; }
      repository.setSelectedAssistant(assistantId);
      repository.selectSession(assistantId, sessionId);
      chatController.openAssistantChat(assistantId);
      refreshAll();
    })
  ];
}
