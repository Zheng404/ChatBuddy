/**
 * 模板状态服务。
 *
 * 管理助手模板的查询、创建（从助手保存 / 从模板创建助手）、删除和重命名。
 * 从 ChatStateRepository 拆分（SRP），通过依赖注入上下文解耦，
 * 与 AssistantStateService / SessionStateService 保持同一模式。
 */
import type { AssistantProfile, AssistantTemplate, PersistedStateLite } from './types';
import { createId, nowTs } from './utils';
import { sanitizeAssistantName, sanitizeAssistantNote } from './security';
import { cloneAssistant, cloneTemplate } from './stateClone';
import type { CreateAssistantInput, UpdateAssistantInput } from './stateRepository';

/** TemplateStateService 的依赖上下文 */
export type TemplateServiceContext = {
  getState: () => PersistedStateLite;
  bumpVersion: () => void;
  persistLater: () => void;
  createAssistant: (input: CreateAssistantInput) => AssistantProfile;
  updateAssistant: (assistantId: string, patch: UpdateAssistantInput) => AssistantProfile | undefined;
};

export class TemplateStateService {
  constructor(private readonly context: TemplateServiceContext) {}

  public getTemplates(): AssistantTemplate[] {
    return this.context.getState().templates.map(cloneTemplate);
  }

  /**
   * 将指定助手保存为模板。
   * @param assistantId - 要保存的助手 ID
   * @param name - 模板名称
   * @param description - 可选的模板描述
   * @returns 新创建的模板，若助手不存在则返回 undefined
   */
  public saveAsTemplate(assistantId: string, name: string, description?: string): AssistantTemplate | undefined {
    const state = this.context.getState();
    const assistant = state.assistants.find((a) => a.id === assistantId);
    if (!assistant) {
      return undefined;
    }
    const timestamp = nowTs();
    const sanitizedName = sanitizeAssistantName(name) || 'Untitled Template';
    const template: AssistantTemplate = {
      id: createId('tpl'),
      name: sanitizedName,
      // description 是描述性文本，使用更宽松的 sanitizer（与 assistant.note 一致）
      description: description ? sanitizeAssistantNote(description) : undefined,
      avatar: assistant.avatar,
      systemPrompt: assistant.systemPrompt,
      greeting: assistant.greeting,
      questionPrefix: assistant.questionPrefix,
      temperature: assistant.temperature,
      topP: assistant.topP,
      maxTokens: assistant.maxTokens,
      contextCount: assistant.contextCount,
      presencePenalty: assistant.presencePenalty,
      frequencyPenalty: assistant.frequencyPenalty,
      enabledMcpServerIds: [...assistant.enabledMcpServerIds],
      streaming: assistant.streaming,
      createdAt: timestamp,
      updatedAt: timestamp
    };
    state.templates.push(template);
    this.context.bumpVersion();
    this.context.persistLater();
    return cloneTemplate(template);
  }

  /**
   * 从模板创建新助手。
   * @param templateId - 模板 ID
   * @returns 新创建的助手配置，若模板不存在则返回 undefined
   */
  public createAssistantFromTemplate(templateId: string): AssistantProfile | undefined {
    const template = this.context.getState().templates.find((t) => t.id === templateId);
    if (!template) {
      return undefined;
    }
    const assistant = this.context.createAssistant({
      name: template.name,
      note: template.description
    });
    // Apply template configuration
    this.context.updateAssistant(assistant.id, {
      avatar: template.avatar,
      systemPrompt: template.systemPrompt,
      greeting: template.greeting,
      questionPrefix: template.questionPrefix,
      temperature: template.temperature,
      topP: template.topP,
      maxTokens: template.maxTokens,
      contextCount: template.contextCount,
      presencePenalty: template.presencePenalty,
      frequencyPenalty: template.frequencyPenalty,
      enabledMcpServerIds: template.enabledMcpServerIds,
      streaming: template.streaming
    });
    const result = this.context.getState().assistants.find((a) => a.id === assistant.id);
    return result ? cloneAssistant(result) : undefined;
  }

  /**
   * 删除指定模板。
   * @param templateId - 要删除的模板 ID
   * @returns 是否成功删除
   */
  public deleteTemplate(templateId: string): boolean {
    const state = this.context.getState();
    const index = state.templates.findIndex((t) => t.id === templateId);
    if (index === -1) {
      return false;
    }
    state.templates.splice(index, 1);
    this.context.bumpVersion();
    this.context.persistLater();
    return true;
  }

  /**
   * 重命名指定模板。
   * @param templateId - 模板 ID
   * @param name - 新名称
   * @returns 是否成功重命名
   */
  public renameTemplate(templateId: string, name: string): boolean {
    const template = this.context.getState().templates.find((t) => t.id === templateId);
    if (!template || !name.trim()) {
      return false;
    }
    template.name = sanitizeAssistantName(name) || template.name;
    template.updatedAt = nowTs();
    this.context.bumpVersion();
    this.context.persistLater();
    return true;
  }
}
