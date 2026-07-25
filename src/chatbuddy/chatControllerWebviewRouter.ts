/**
 * 聊天 WebView 消息路由器。
 *
 * 将 WebView 发来的 `WebviewInboundMessage` 分发给 `ChatController`
 * 的对应处理函数，是所有用户交互操作的入口分发层。
 */
import * as vscode from 'vscode';

import { formatString, getStrings } from './i18n';
import { AssistantProfile, AssistantTemplate, ChatSessionSummary, RuntimeLocale, SessionTempParams, WebviewInboundMessage } from './types';
import type { ModalResult } from './modalTypes';

export type ChatControllerPanelMessageContext = {
  panel: vscode.WebviewPanel;
  assistantId?: string;
};

type RouterRepository = {
  getSelectedAssistant: () => AssistantProfile | undefined;
  getSelectedSession: (assistantId: string) => Promise<{ id: string } | undefined>;
  getSessionsForAssistant: (assistantId: string) => ChatSessionSummary[];
  selectSession: (assistantId: string, sessionId: string) => void;
  renameSession: (assistantId: string, sessionId: string, title: string) => Promise<void>;
  deleteSession: (assistantId: string, sessionId: string) => Promise<void>;
  getState: () => { sessionPanelCollapsed: boolean };
  getStateShallow: () => { sessionPanelCollapsed: boolean };
  setSessionPanelCollapsed: (collapsed: boolean) => void;
  resolveModelOption: (modelRef: string) => { ref: string } | undefined;
  setAssistantStreaming: (assistantId: string, enabled: boolean) => void;
  saveAsTemplate: (assistantId: string, name: string, description?: string) => AssistantTemplate | undefined;
  createAssistantFromTemplate: (templateId: string) => AssistantProfile | undefined;
  deleteTemplate: (templateId: string) => boolean;
  renameTemplate: (templateId: string, name: string) => boolean;
};

export type ChatControllerWebviewRouterArgs = {
  message: WebviewInboundMessage;
  context?: ChatControllerPanelMessageContext;
  repository: RouterRepository;
  getLocale: () => RuntimeLocale;
  hasPendingToolContinuation: boolean;
  /**
   * 实时读取生成状态的 getter。路由过程中（跨 await 后）生成状态可能变化，
   * 通过 getter 读取保证关键分支看到最新值，避免基于过期快照放行写操作。
   */
  isGenerating: () => boolean;
  handleReady: (context?: ChatControllerPanelMessageContext) => void;
  postError: (message: string, context?: ChatControllerPanelMessageContext) => void;
  postState: (error?: string, context?: ChatControllerPanelMessageContext) => void;
  createSessionForAssistant: (assistantId: string) => Promise<string | undefined>;
  ensureSession: (assistantId: string) => Promise<void>;
  sessionTempModelRefBySession: Record<string, string>;
  sessionTempParamsBySession: Record<string, SessionTempParams>;
  setStreamingEnabled: (enabled: boolean) => void;
  regenerateReply: (context?: ChatControllerPanelMessageContext, confirmed?: boolean) => Promise<void>;
  regenerateFromMessage: (messageId: string, context?: ChatControllerPanelMessageContext, confirmed?: boolean) => Promise<void>;
  copyMessage: (messageId: string) => Promise<void>;
  deleteMessage: (messageId: string, confirmed?: boolean) => Promise<void>;
  editMessage: (messageId: string, newContent: string, regenerate?: boolean) => Promise<void>;
  clearSession: (confirmed?: boolean) => Promise<void>;
  sendMessage: (content: string, images: Array<{ base64: string; mimeType: string }> | undefined, files: Array<{ name: string; content: string; language?: string }> | undefined, context?: ChatControllerPanelMessageContext) => Promise<void>;
  selectFiles: (context?: ChatControllerPanelMessageContext) => Promise<void>;
  selectImages: (context?: ChatControllerPanelMessageContext) => Promise<void>;
  continuePendingToolCalls: (context?: ChatControllerPanelMessageContext) => Promise<void>;
  cancelPendingToolCalls: (context?: ChatControllerPanelMessageContext) => void;
  listMcpResources: (context?: ChatControllerPanelMessageContext) => Promise<void>;
  listMcpPrompts: (context?: ChatControllerPanelMessageContext) => Promise<void>;
  insertMcpResource: (serverId: string, uri: string, context?: ChatControllerPanelMessageContext) => Promise<void>;
  insertMcpPrompt: (
    serverId: string,
    name: string,
    args: Record<string, string>,
    context?: ChatControllerPanelMessageContext
  ) => Promise<void>;
  stopGeneration: (reason?: 'manual' | 'timeout') => void;
  confirmDangerousAction: (message: string, actionLabel: string) => Promise<boolean>;
  handleModalResult: (id: string, result: ModalResult) => void;
};

// ─── 消息处理 dispatch 表 ────────────────────────────────────────────
// 表驱动路由：每个消息类型映射到独立 handler（替代原 30-case 巨大 switch，圈复杂度 53 → <10）。
// 定义处按消息变体精确收窄参数类型；映射类型要求覆盖全部消息类型（编译期穷尽检查），
// 新增消息类型时若未补 handler 会编译失败。

type WebviewMessageHandlerFn = (
  message: WebviewInboundMessage,
  args: ChatControllerWebviewRouterArgs
) => Promise<void> | void;

type WebviewMessageHandlerTable = {
  [K in WebviewInboundMessage['type']]: (
    message: Extract<WebviewInboundMessage, { type: K }>,
    args: ChatControllerWebviewRouterArgs
  ) => Promise<void> | void;
};

const webviewMessageHandlers: WebviewMessageHandlerTable = {
  ready: (_message, args) => {
    args.handleReady(args.context);
  },
  createSession: (_message, args) => {
    const assistant = args.repository.getSelectedAssistant();
    if (!assistant || assistant.isDeleted) { return; }
    args.createSessionForAssistant(assistant.id);
    args.postState();
  },
  selectSession: (message, args) => handleSelectSession(message, args),
  renameSession: (message, args) => {
    const assistant = args.repository.getSelectedAssistant();
    if (!assistant) { return; }
    args.repository.renameSession(assistant.id, message.sessionId, message.title);
    args.postState();
  },
  deleteSession: (message, args) => handleDeleteSession(message, args),
  invokeCommand: (message) => {
    // 转发执行 VS Code 命令
    void vscode.commands.executeCommand(message.command, ...(message.args ?? []));
  },
  setSessionTempModel: (message, args) => handleSetSessionTempModel(message, args),
  setSessionTempParams: async (message, args) => {
    const assistant = args.repository.getSelectedAssistant();
    if (!assistant || assistant.isDeleted) { return; }
    const session = await args.repository.getSelectedSession(assistant.id);
    if (!session) { return; }
    args.sessionTempParamsBySession[session.id] = message.params;
    args.postState();
  },
  clearSessionTempParams: async (_message, args) => {
    const assistant = args.repository.getSelectedAssistant();
    if (!assistant || assistant.isDeleted) { return; }
    const session = await args.repository.getSelectedSession(assistant.id);
    if (!session) { return; }
    delete args.sessionTempParamsBySession[session.id];
    args.postState();
  },
  toggleSessionPanel: (_message, args) => {
    const state = args.repository.getStateShallow();
    args.repository.setSessionPanelCollapsed(!state.sessionPanelCollapsed);
    args.postState();
  },
  setStreaming: (message, args) => {
    const assistant = args.repository.getSelectedAssistant();
    if (!assistant || assistant.isDeleted) { return; }
    args.setStreamingEnabled(message.enabled);
    args.repository.setAssistantStreaming(assistant.id, message.enabled);
    args.postState();
  },
  regenerateReply: (message, args) => args.regenerateReply(args.context, message.confirmed),
  regenerateFromMessage: (message, args) => args.regenerateFromMessage(message.messageId, args.context, message.confirmed),
  copyMessage: (message, args) => args.copyMessage(message.messageId),
  deleteMessage: (message, args) => args.deleteMessage(message.messageId, message.confirmed),
  editMessage: (message, args) => args.editMessage(message.messageId, message.newContent, message.regenerate),
  clearSession: (message, args) => args.clearSession(message.confirmed),
  sendMessage: (message, args) => args.sendMessage(message.content, message.images, message.files, args.context),
  continueToolCalls: (_message, args) => args.continuePendingToolCalls(args.context),
  cancelToolCalls: (_message, args) => {
    args.cancelPendingToolCalls(args.context);
  },
  listMcpResources: (_message, args) => args.listMcpResources(args.context),
  listMcpPrompts: (_message, args) => args.listMcpPrompts(args.context),
  readMcpResource: (message, args) => args.insertMcpResource(message.serverId, message.uri, args.context),
  getMcpPrompt: (message, args) => args.insertMcpPrompt(message.serverId, message.name, message.args, args.context),
  selectFiles: (_message, args) => args.selectFiles(args.context),
  selectImages: (_message, args) => args.selectImages(args.context),
  stopGeneration: (_message, args) => {
    args.stopGeneration('manual');
  },
  saveAsTemplate: (message, args) => {
    args.repository.saveAsTemplate(message.assistantId, message.name, message.description);
    args.postState(undefined, args.context);
  },
  createAssistantFromTemplate: (message, args) => {
    const newAssistant = args.repository.createAssistantFromTemplate(message.templateId);
    if (newAssistant) {
      args.postState(undefined, args.context);
    }
  },
  deleteTemplate: (message, args) => {
    args.repository.deleteTemplate(message.templateId);
    args.postState(undefined, args.context);
  },
  renameTemplate: (message, args) => {
    args.repository.renameTemplate(message.templateId, message.name);
    args.postState(undefined, args.context);
  },
  modalResult: (message, args) => {
    args.handleModalResult(message.id, message.result);
  }
};

export async function routeChatControllerWebviewMessage(args: ChatControllerWebviewRouterArgs): Promise<void> {
  const { message, context, getLocale, hasPendingToolContinuation, isGenerating, postError, postState } = args;

  if (
    hasPendingToolContinuation &&
    message.type !== 'ready' &&
    message.type !== 'continueToolCalls' &&
    message.type !== 'cancelToolCalls'
  ) {
    const strings = getStrings(getLocale());
    const notice = strings.toolContinuationReadonly || strings.generationBusy;
    postError(notice, context);
    postState(notice, context);
    return;
  }

  // Block state-changing messages during generation to prevent data corruption.
  // 实时从 getter 读取，避免路由过程中状态切换导致基于过期快照放行写操作。
  if (isGenerating()) {
    const allowedDuringGeneration = new Set<string>([
      'stopGeneration',
      'toggleSessionPanel',
      'ready'
    ]);
    if (!allowedDuringGeneration.has(message.type)) {
      // 多面板模式下，未持有生成的面板 UI 保持可交互，用户可能触发写操作；
      // 显式反馈 generationBusy，避免静默丢弃造成困惑
      const strings = getStrings(getLocale());
      const notice = strings.generationBusy;
      postError(notice, context);
      return;
    }
  }

  const handler = webviewMessageHandlers[message.type] as unknown as WebviewMessageHandlerFn | undefined;
  if (!handler) {
    // 运行时兜底：WebView 发送了类型表之外的消息则静默忽略
    //（编译期穷尽性由 WebviewMessageHandlerTable 的映射类型在表定义处保证）
    return;
  }
  await handler(message, args);
}

// ─── 提取的复杂 case 处理函数（降低主路由 complexity） ────────────────

async function handleSelectSession(
  message: Extract<WebviewInboundMessage, { type: 'selectSession' }>,
  args: ChatControllerWebviewRouterArgs
): Promise<void> {
  const { repository, postState, sessionTempModelRefBySession, sessionTempParamsBySession } = args;
  const assistant = repository.getSelectedAssistant();
  if (!assistant) {
    return;
  }
  const previousSessionId = (await repository.getSelectedSession(assistant.id))?.id;
  repository.selectSession(assistant.id, message.sessionId);
  if (previousSessionId && previousSessionId !== message.sessionId) {
    delete sessionTempModelRefBySession[previousSessionId];
    delete sessionTempParamsBySession[previousSessionId];
  }
  postState();
}

async function handleDeleteSession(
  message: Extract<WebviewInboundMessage, { type: 'deleteSession' }>,
  args: ChatControllerWebviewRouterArgs
): Promise<void> {
  const { repository, postState, sessionTempModelRefBySession, sessionTempParamsBySession, ensureSession, confirmDangerousAction, getLocale } = args;
  const assistant = repository.getSelectedAssistant();
  if (!assistant) {
    return;
  }
  const session = repository.getSessionsForAssistant(assistant.id).find((item) => item.id === message.sessionId);
  if (!session) {
    return;
  }
  // 前端 webview 已确认时跳过 Host 端 VS Code 原生对话框（A 类：webview 内触发）
  // 保留兜底：confirmed 未传时仍走 Host 端确认（防御性）
  if (!message.confirmed) {
    const strings = getStrings(getLocale());
    const sessionTitle = session.title?.trim() || strings.untitledSession;
    const confirmed = await confirmDangerousAction(
      formatString(strings.confirmDeleteSession, { title: sessionTitle }),
      strings.deleteAction
    );
    if (!confirmed) {
      return;
    }
  }
  repository.deleteSession(assistant.id, message.sessionId);
  delete sessionTempModelRefBySession[message.sessionId];
  delete sessionTempParamsBySession[message.sessionId];
  ensureSession(assistant.id);
  postState();
}

async function handleSetSessionTempModel(
  message: Extract<WebviewInboundMessage, { type: 'setSessionTempModel' }>,
  args: ChatControllerWebviewRouterArgs
): Promise<void> {
  const { repository, postState, postError, getLocale, sessionTempModelRefBySession } = args;
  const assistant = repository.getSelectedAssistant();
  if (!assistant || assistant.isDeleted) {
    return;
  }
  const session = await repository.getSelectedSession(assistant.id);
  if (!session) {
    return;
  }
  const modelRef = message.modelRef.trim();
  if (!modelRef) {
    delete sessionTempModelRefBySession[session.id];
    postState();
    return;
  }
  const option = repository.resolveModelOption(modelRef);
  if (!option) {
    postError(getStrings(getLocale()).modelUnavailable);
    return;
  }
  sessionTempModelRefBySession[session.id] = option.ref;
  postState();
}
