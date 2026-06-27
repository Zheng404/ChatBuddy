/**
 * 侧边栏 WebviewViewProvider 工厂。
 *
 * 仅注册助手视图（chatbuddy.assistantsView），支持运行时 main/recycle 模式切换。
 *
 * 会话管理已迁移至聊天 WebView 内的浮出面板，设置和回收站通过助手视图标题栏按钮触发。
 *
 * 注意：registerWebviewViewProvider 的 options 里设置 retainContextWhenHidden，
 *      避免切换 view 时 webview 被销毁重建（保留滚动位置与状态）。
 */
import * as vscode from 'vscode';
import { buildSidebarHtml } from '../chatbuddy/sidebarViewHtml';
import {
  AssistantsSidebarViewProvider,
  AssistantsSidebarViewProviderDeps
} from '../chatbuddy/sidebarViewAssistants';

export interface SidebarViewProviders {
  assistantsViewProvider: AssistantsSidebarViewProvider;
}

/** createSidebarViewProviders 的依赖集合 */
export interface SidebarViewProvidersDeps {
  assistants: AssistantsSidebarViewProviderDeps;
}

/**
 * 创建并注册侧边栏 WebviewViewProvider。
 *
 * @param context 扩展上下文（用于注册 subscription 与获取 extensionUri）
 * @param deps    Provider 的依赖
 */
export function createSidebarViewProviders(
  context: vscode.ExtensionContext,
  deps: SidebarViewProvidersDeps
): SidebarViewProviders {
  const extensionUri = context.extensionUri;

  // Assistants view（支持运行时 main/recycle 模式切换）
  const assistantsViewProvider = new AssistantsSidebarViewProvider(
    deps.assistants,
    extensionUri,
    (webview) => buildSidebarHtml(webview)
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('chatbuddy.assistantsView', assistantsViewProvider, {
      webviewOptions: { retainContextWhenHidden: true }
    })
  );

  return { assistantsViewProvider };
}
