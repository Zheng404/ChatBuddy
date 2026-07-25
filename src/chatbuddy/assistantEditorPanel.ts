/**
 * 助手编辑器面板控制器。
 *
 * 管理助手创建/编辑的 WebViewPanel，提供表单界面供用户编辑助手的
 * 所有属性（名称、系统提示词、问候语、模型选择、温度等参数）。
 *
 * 类型/常量/工具 → assistantEditorTypes.ts
 * 自定义样式     → assistantEditorStyles.ts
 * HTML/JS 模板   → assistantEditorJs.ts
 */
import * as vscode from 'vscode';
import * as os from 'os';
import * as path from 'path';

import { getPanelIconPath } from './panelIcon';
import { ChatStateRepository, UpdateAssistantInput } from './stateRepository';
import type { AssistantProfile, RuntimeStrings } from './types';
import { getCodiconStyleText } from './codicon';
import { formatString, getStrings, resolveLocale } from './i18n';
import { getNonce, buildCsp, postMessageSafely, warn } from './utils';

import type {
  AssistantEditorMessage,
  AssistantEditorPayload,
  AssistantEditorState
} from './assistantEditorTypes';
import { toUpdatePayload, toEditorPayload, getAvailableAvatarIcons, buildEditorGroups, buildAssistantExportFileName, parseAssistantExportFile } from './assistantEditorTypes';
import { getAssistantEditorStyles } from './assistantEditorStyles';
import { getAssistantEditorHtmlBody, getAssistantEditorJs } from './assistantEditorJs';
import type { VscodeServices } from './vscodeServices';
import { MODAL_CSS } from './webviewModalCss';
import { MODAL_HTML } from './webviewModalHtml';
import { MODAL_SCRIPT } from './webviewModalScript';
import { CUSTOM_SELECT_SCRIPT } from './customSelectScript';

/** 助手导出结果判别联合：exported 携带写入路径，cancelled 为用户取消，failed 为写入异常 */
export type AssistantExportResult =
  | { status: 'exported'; path: string }
  | { status: 'cancelled' }
  | { status: 'failed' };

/**
 * 将助手配置导出为 JSON 文件（共享核心逻辑）。
 *
 * 供助手编辑器面板与 `chatbuddy.exportAssistant` 命令复用：
 * 弹出系统保存对话框并写入带 schema 标记的 JSON，与选择性导出风格一致，
 * 便于后续通过 sanitize/migrate 流程重新导入。
 */
export async function exportAssistantProfileToFile(
  assistant: AssistantProfile,
  strings: RuntimeStrings
): Promise<AssistantExportResult> {
  const fileName = buildAssistantExportFileName(assistant.name || strings.assistantRole);
  const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri;
  const defaultUri = workspaceRoot
    ? vscode.Uri.joinPath(workspaceRoot, fileName)
    : vscode.Uri.file(path.join(os.homedir(), fileName));
  const saveUri = await vscode.window.showSaveDialog({
    saveLabel: strings.assistantExportAction,
    defaultUri,
    filters: { JSON: ['json'] }
  });
  if (!saveUri) {
    return { status: 'cancelled' };
  }
  try {
    const content = JSON.stringify(
      { schema: 'chatbuddy.assistant-export', version: 1, exportedAt: new Date().toISOString(), assistant },
      null,
      2
    );
    await vscode.workspace.fs.writeFile(saveUri, Buffer.from(content, 'utf8'));
    return { status: 'exported', path: saveUri.fsPath };
  } catch (err) {
    warn('Failed to export assistant:', err);
    return { status: 'failed' };
  }
}

export class AssistantEditorPanelController {
  private panel: vscode.WebviewPanel | undefined;
  private editingAssistantId: string | undefined;
  private creatingAssistantDraft: AssistantProfile | undefined;

  constructor(
    private readonly repository: ChatStateRepository,
    private readonly onSave: (assistantId: string, patch: UpdateAssistantInput) => void,
    private readonly onCreate: (patch: UpdateAssistantInput) => string | undefined,
    private readonly vscodeServices: VscodeServices
  ) {}

  public openAssistantEditor(assistantId: string): void {
    this.editingAssistantId = assistantId;
    this.creatingAssistantDraft = undefined;
    this.ensurePanel();
    this.postState();
  }

  public openCreateAssistantEditor(): void {
    this.editingAssistantId = undefined;
    this.creatingAssistantDraft = this.buildDraftAssistant();
    this.ensurePanel();
    this.postState();
  }

  public refresh(): void {
    this.postState();
  }

  /**
   * 触发「导入到编辑器」流程（公共入口）。
   *
   * 供 `chatbuddy.createAssistant` 的「从文件导入」选项在打开新建编辑器后调用；
   * 编辑器内的导入按钮则通过 importAssistant 消息间接触达。
   */
  public async importAssistantIntoEditor(): Promise<void> {
    await this.importIntoEditor();
  }

  /**
   * 释放资源：关闭当前打开的面板（若存在）。
   *
   * 面板的 `onDidDispose` 回调会清理 messageListener 并重置内部状态，
   * 因此这里只需触发 panel.dispose() 即可级联清理所有资源。
   * 用于扩展卸载/重载时通过 context.subscriptions 注册。
   */
  public dispose(): void {
    this.panel?.dispose();
  }

  private ensurePanel(): void {
    const strings = this.getStrings();
    if (!this.panel) {
      this.panel = vscode.window.createWebviewPanel(
        'chatbuddy.assistantEditorPanel',
        strings.assistantPanelTitle,
        vscode.ViewColumn.One,
        {
          enableScripts: true,
          retainContextWhenHidden: true,
          // 助手编辑器资源全部内联（CSS/JS/字体 data URI），不加载任何本地资源，收紧攻击面
          localResourceRoots: []
        }
      );
      this.panel.iconPath = getPanelIconPath('account');
      this.panel.webview.html = this.getHtml(this.panel.webview);
      const messageListener = this.panel.webview.onDidReceiveMessage((message: AssistantEditorMessage) => {
        // listener 本身保持同步：onDidReceiveMessage 不会自动捕获 async 函数的 rejection，
        // 因此把异步逻辑放到独立方法中，在外层显式 catch 以避免未处理 rejection。
        this.handlePanelMessage(message).catch((err) => {
          const name = err instanceof Error ? err.name : '';
          // 忽略用户主动取消（如 pickAvatar 的 QuickPick）和 abort，仅记录真实错误
          if (name !== 'Canceled' && name !== 'AbortError') {
            warn('Assistant editor message error:', err);
          }
        });
      });
      this.panel.onDidDispose(() => {
        messageListener.dispose();
        // 注销 Modal postMessage
        this.vscodeServices.unregisterModalPostMessage('chatbuddy.assistantEditor');
        this.panel = undefined;
        this.editingAssistantId = undefined;
        this.creatingAssistantDraft = undefined;
      });

      // 注册 Modal postMessage，使 Modal 可以在助手编辑器面板中显示
      this.vscodeServices.registerModalPostMessage('chatbuddy.assistantEditor', (msg: unknown) => {
        if (this.panel) {
          this.panel.webview.postMessage(msg);
        }
      });

      return;
    }
    this.panel.reveal(vscode.ViewColumn.One);
  }

  /**
   * 处理 WebView 入站消息（异步）。
   *
   * 由 `onDidReceiveMessage` 同步 listener 调用，错误由调用方 catch。
   * 提取为独立方法以便统一错误处理，避免 async listener 导致的未处理 rejection。
   */
  private async handlePanelMessage(message: AssistantEditorMessage): Promise<void> {
    if (message.type === 'ready') {
      this.postState();
      return;
    }
    if (message.type === 'modalResult') {
      // 转发 Modal 结果到 VscodeServices
      this.vscodeServices.handleModalResult(message);
      return;
    }
    if (message.type === 'pickAvatar') {
      const selected = await this.pickAvatar(message.currentAvatar);
      if (!selected || !this.panel) {
        return;
      }
      // postMessage may reject when the panel is disposed before delivery; safe to ignore
      postMessageSafely(this.panel.webview.postMessage({
        type: 'avatarPicked',
        payload: {
          icon: selected
        }
      }));
      return;
    }
    if (message.type === 'save') {
      const current = this.getCurrentAssistant();
      if (!current) {
        return;
      }
      const patch = toUpdatePayload(message.payload, current);
      if (this.creatingAssistantDraft) {
        const createdAssistantId = this.onCreate(patch);
        if (!createdAssistantId) {
          return;
        }
        this.editingAssistantId = createdAssistantId;
        this.creatingAssistantDraft = undefined;
        this.postState(this.getStrings().assistantSaved, 'success');
        return;
      }
      if (!this.editingAssistantId) {
        return;
      }
      this.onSave(this.editingAssistantId, patch);
      this.postState(this.getStrings().assistantSaved, 'success');
      return;
    }
    if (message.type === 'exportAssistant') {
      await this.exportCurrentAssistant(message.payload);
      return;
    }
    if (message.type === 'importAssistant') {
      await this.importIntoEditor();
      return;
    }
    if (message.type === 'saveAsTemplate') {
      const current = this.getCurrentAssistant();
      if (!current) {
        return;
      }
      const strings = this.getStrings();
      // 草稿助手（尚未落库）无法保存为模板：stateRepository.saveAsTemplate 仅能基于
      // 已存在的助手 ID 创建模板，草稿 ID 'assistant-draft' 不在 state.assistants 中，
      // 会静默返回 undefined，因此需要显式拦截并提示用户。
      if (current.id === 'assistant-draft') {
        this.postState(strings.templateSaveFailed || 'Failed to save template', 'error');
        return;
      }
      const created = this.repository.saveAsTemplate(current.id, message.name, message.description);
      if (!created) {
        this.postState(strings.templateSaveFailed || 'Failed to save template', 'error');
        return;
      }
      this.postState(strings.templateSaved || 'Template saved', 'success');
    }
  }

  /**
   * 导出当前助手为 JSON 文件。
   *
   * 导出内容以表单当前值为准（WebView 随消息提交 collectPayload）。
   * 草稿助手（尚未落库）禁止导出：其占位 ID 'assistant-draft' 不在 state.assistants 中，
   * 导出无持久化对应的配置会造成数据不一致，因此显式拦截并提示先保存。
   */
  private async exportCurrentAssistant(payload: AssistantEditorPayload): Promise<void> {
    const current = this.getCurrentAssistant();
    if (!current) {
      return;
    }
    const strings = this.getStrings();
    if (current.id === 'assistant-draft') {
      this.postState(strings.assistantExportDraftBlocked, 'error');
      return;
    }
    const assistant: AssistantProfile = { ...current, ...toUpdatePayload(payload, current) };
    const result = await exportAssistantProfileToFile(assistant, strings);
    if (result.status === 'exported') {
      this.postState(formatString(strings.assistantExportDone, { path: result.path }), 'success');
    } else if (result.status === 'failed') {
      this.postState(strings.assistantExportFailed, 'error');
    }
  }

  /**
   * 将导出的助手配置载入编辑器表单（不落库）。
   *
   * 读取并解析导出文件后，仅把表单字段推送给 WebView 覆盖当前填写内容，
   * 实体字段（id/时间戳）不进入表单；用户确认后通过正常保存流程落库。
   * 结果通过 assistantImportResult 消息返回（不触发 postState 全量渲染，
   * 避免未保存的表单修改被 host 侧旧状态覆盖）。
   */
  private async importIntoEditor(): Promise<void> {
    if (!this.panel) {
      return;
    }
    const strings = this.getStrings();
    const openUris = await vscode.window.showOpenDialog({
      openLabel: strings.assistantImportAction,
      canSelectFiles: true,
      canSelectFolders: false,
      canSelectMany: false,
      filters: { JSON: ['json'] }
    });
    const uri = openUris?.[0];
    if (!uri) {
      return;
    }
    const panel = this.panel;
    try {
      const content = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
      const settings = this.repository.getSettings();
      const groupIds = new Set(this.repository.getGroups().map((group) => group.id));
      const profile = parseAssistantExportFile(content, settings, groupIds, Date.now());
      if (!profile) {
        postMessageSafely(panel.webview.postMessage({ type: 'assistantImportResult', error: 'invalid' }));
        return;
      }
      postMessageSafely(panel.webview.postMessage({ type: 'assistantImportResult', payload: toEditorPayload(profile) }));
    } catch (err) {
      warn('Failed to import assistant into editor:', err);
      postMessageSafely(panel.webview.postMessage({ type: 'assistantImportResult', error: 'failed' }));
    }
  }

  private getEditingAssistant(): AssistantProfile | undefined {    if (!this.editingAssistantId) {
      return undefined;
    }
    return this.repository.getAssistantById(this.editingAssistantId);
  }

  private getCurrentAssistant(): AssistantProfile | undefined {
    if (this.creatingAssistantDraft) {
      return this.creatingAssistantDraft;
    }
    return this.getEditingAssistant();
  }

  private buildDraftAssistant(): AssistantProfile {
    const settings = this.repository.getSettings();
    const timestamp = Date.now();
    const strings = this.getStrings();
    const defaultAssistantModel = settings.defaultModels.assistant;
    return {
      id: 'assistant-draft',
      name: strings.assistantRole,
      note: '',
      avatar: undefined,
      groupId: 'default',
      systemPrompt: '',
      greeting: '',
      questionPrefix: '',
      modelRef: defaultAssistantModel ? `${defaultAssistantModel.providerId}:${defaultAssistantModel.modelId}` : '',
      temperature: settings.temperature,
      topP: settings.topP,
      maxTokens: 0,
      contextCount: 16,
      presencePenalty: settings.presencePenalty,
      frequencyPenalty: settings.frequencyPenalty,
      streaming: settings.streamingDefault,
      failoverStreaming: true,
      enabledMcpServerIds: [],
      // 草稿助手：sortOrder 用当前时间戳占位，正式落库时由 createAssistant 重新计算
      sortOrder: timestamp,
      isDeleted: false,
      createdAt: timestamp,
      updatedAt: timestamp,
      lastInteractedAt: timestamp
    };
  }

  private async pickAvatar(currentAvatar?: string): Promise<string | undefined> {
    const strings = this.getStrings();
    const icons = getAvailableAvatarIcons();
    const items = icons.map((icon) => ({
      label: icon,
      description: icon === (currentAvatar?.trim() || '') ? strings.assistantAvatarSelected : undefined,
      value: icon,
      icon: icon
    }));
    const picked = await this.vscodeServices.modal.showQuickPick(items, {
      title: strings.assistantAvatarQuickPickTitle,
      message: strings.assistantAvatarQuickPickPlaceholder,
      targetView: 'chatbuddy.assistantEditor'
    });
    if (!picked || Array.isArray(picked)) { return undefined; }
    return picked.value;
  }

  private getStrings(): RuntimeStrings {
    const locale = resolveLocale(this.repository.getSettings().locale, this.vscodeServices.env.language);
    return getStrings(locale);
  }

  private collectModelOptions(assistant: AssistantProfile) {
    const strings = this.getStrings();
    const options = this.repository.getModelOptions(false, strings as unknown as Record<string, string>);
    const resolvedCurrent = this.repository.resolveModelOption(assistant.modelRef);
    if (resolvedCurrent) {
      return options;
    }
    if (!assistant.modelRef) {
      return options;
    }
    return [
      ...options,
      {
        ref: assistant.modelRef,
        providerId: '',
        providerName: '',
        modelId: assistant.modelRef,
        label: `${assistant.modelRef} (${strings.modelUnavailableShort})`
      }
    ];
  }

  private postState(notice?: string, noticeTone?: 'success' | 'error'): void {
    if (!this.panel) {
      return;
    }
    const assistant = this.getCurrentAssistant();
    if (!assistant) {
      this.panel.dispose();
      return;
    }

    const strings = this.getStrings();
    this.panel.title = `${strings.assistantPanelTitle} · ${assistant.name}`;
    this.panel.iconPath = getPanelIconPath(assistant.avatar ?? 'account');
    const payload: AssistantEditorState = {
      strings,
      assistant,
      groups: buildEditorGroups(this.repository, assistant, strings),
      models: this.collectModelOptions(assistant),
      mcpServers: this.repository.getMcpServers().filter((s) => s.enabled).map((server) => ({
        id: server.id,
        name: server.name,
        enabled: server.enabled,
        transport: server.transport
      })),
      notice,
      noticeTone
    };
    // postMessage may reject when the panel is disposed before delivery; safe to ignore
    postMessageSafely(this.panel.webview.postMessage({ type: 'state', payload }));
  }

  private getHtml(webview: vscode.Webview): string {
    const nonce = getNonce();
    const codiconStyleText = getCodiconStyleText();
    const csp = buildCsp(webview, nonce);

    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${csp}" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>${codiconStyleText}</style>
    <style>${getAssistantEditorStyles()}</style>
    <style>${MODAL_CSS}</style>
  </head>
  <body>
    ${getAssistantEditorHtmlBody()}
    ${MODAL_HTML}
    <script nonce="${nonce}">
      ${getAssistantEditorJs()}
    </script>
    <script nonce="${nonce}">
      ${CUSTOM_SELECT_SCRIPT}
    </script>
    <script nonce="${nonce}">
      ${MODAL_SCRIPT}
    </script>
  </body>
</html>`;
  }
}
