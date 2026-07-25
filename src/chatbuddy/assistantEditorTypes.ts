/**
 * 助手编辑器类型定义、常量与工具函数。
 *
 * 从 assistantEditorPanel 中提取的类型、头像常量及纯函数。
 */
import * as fs from 'fs';
import * as path from 'path';

import { DEFAULT_GROUP_ID, DELETED_GROUP_ID, isLegacyDefaultGroupName } from './constants';
import { getCodiconRootUri } from './codicon';
import { ChatStateRepository, UpdateAssistantInput } from './stateRepository';
import { sanitizeAssistant } from './stateSanitizers';
import type { AssistantGroup, AssistantProfile, ChatBuddySettings, McpServerSummary, ProviderModelOption, RuntimeStrings } from './types';
import { clamp, createId, warn } from './utils';

// ─── 类型定义 ────────────────────────────────────────────────────────

export type AssistantEditorMessage =
  | { type: 'ready' }
  | { type: 'modalResult'; id: string; result: import('./modalTypes').ModalResult }
  | {
      type: 'pickAvatar';
      currentAvatar?: string;
    }
  | {
      type: 'save';
      payload: AssistantEditorPayload;
    }
  | {
      type: 'saveAsTemplate';
      name: string;
      description?: string;
    }
  | {
      type: 'exportAssistant';
      payload: AssistantEditorPayload;
    }
  | { type: 'importAssistant' };

export type AssistantEditorPayload = {
  name: string;
  note: string;
  avatar: string;
  greeting: string;
  systemPrompt: string;
  questionPrefix: string;
  groupId: string;
  modelRef: string;
  streaming: boolean;
  failoverStreaming?: boolean;
  enabledMcpServerIds: string[];
  temperature: number;
  topP: number;
  maxTokens: number;
  contextCount: number;
  presencePenalty: number;
  frequencyPenalty: number;
  failoverModelRefs?: string[];
};

export type AssistantEditorState = {
  strings: RuntimeStrings;
  assistant: AssistantProfile;
  groups: AssistantGroup[];
  models: ReadonlyArray<ProviderModelOption>;
  mcpServers: ReadonlyArray<McpServerSummary>;
  notice?: string;
  /**
   * 通知的视觉样式。Host 端根据操作结果显式传递，避免前端通过字符串匹配
   * 误判 tone（例如「保存为模板」成功提示被误判为 error）。
   * 默认按 success 渲染。
   */
  noticeTone?: 'success' | 'error';
};

// ─── 头像图标常量 ────────────────────────────────────────────────────

const AVATAR_ICON_OPTIONS: ReadonlyArray<string> = [
  'account',
  'add',
  'archive',
  'arrow-right',
  'beaker',
  'bell',
  'book',
  'bookmark',
  'briefcase',
  'bug',
  'calendar',
  'check',
  'checklist',
  'chip',
  'clock',
  'cloud',
  'code',
  'comment',
  'copilot',
  'database',
  'debug-alt',
  'device-camera',
  'edit',
  'eye',
  'file',
  'flame',
  'gear',
  'git-branch',
  'globe',
  'heart',
  'history',
  'home',
  'info',
  'key',
  'layers',
  'lightbulb',
  'link',
  'list-tree',
  'lock',
  'mail',
  'megaphone',
  'mention',
  'mic',
  'notebook',
  'paintcan',
  'pencil',
  'person',
  'plug',
  'pulse',
  'question',
  'rocket',
  'search',
  'send',
  'server',
  'shield',
  'sparkle',
  'star-full',
  'symbol-color',
  'terminal',
  'tools',
  'wand',
  'zap'
];

let cachedAvailableAvatarIcons: ReadonlyArray<string> | undefined;

export function getAvailableAvatarIcons(): ReadonlyArray<string> {
  if (cachedAvailableAvatarIcons) {
    return cachedAvailableAvatarIcons;
  }
  try {
    const codiconCssPath = path.join(getCodiconRootUri().fsPath, 'codicon.css');
    const cssContent = fs.readFileSync(codiconCssPath, 'utf8');
    const available = AVATAR_ICON_OPTIONS.filter((icon) => cssContent.includes(`.codicon-${icon}:before`));
    cachedAvailableAvatarIcons = available.length > 0 ? available : AVATAR_ICON_OPTIONS;
  } catch (err) {
    warn('Error reading codicon CSS for avatar icons:', err);
    cachedAvailableAvatarIcons = AVATAR_ICON_OPTIONS;
  }
  return cachedAvailableAvatarIcons;
}

// ─── 工具函数 ────────────────────────────────────────────────────────

export function buildAssistantExportFileName(assistantName: string): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const normalized = assistantName
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return `${normalized || 'assistant'}-${stamp}.json`;
}

/**
 * 解析助手导出文件内容（`chatbuddy.assistant-export` schema）。
 *
 * 校验信封结构后经 sanitizeAssistant 防御式归一化，再强制重置实体标识：
 * 导入的助手视为全新实体（新 ID / 新时间戳 / 非删除 / 非置顶），
 * 避免与源助手（可能仍存在于本机）产生主键冲突。
 * 校验失败或内容非法时返回 undefined。
 */
export function parseAssistantExportFile(
  content: string,
  settings: ChatBuddySettings,
  groupIds: Set<string>,
  timestamp: number
): AssistantProfile | undefined {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return undefined;
  }
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const envelope = raw as { schema?: unknown; version?: unknown; assistant?: unknown };
  if (envelope.schema !== 'chatbuddy.assistant-export' || envelope.version !== 1 || !envelope.assistant) {
    return undefined;
  }
  const sanitized = sanitizeAssistant(envelope.assistant, settings, groupIds, timestamp);
  if (!sanitized) {
    return undefined;
  }
  return {
    ...sanitized,
    id: createId('assistant'),
    // 软删除助手的 groupId 会被归一化为回收站分组，导入为正常助手时回退默认分组
    groupId: sanitized.groupId === DELETED_GROUP_ID ? DEFAULT_GROUP_ID : sanitized.groupId,
    // 导入为全新实体：sortOrder 重置为当前时间戳，确保放在活跃列表末尾
    sortOrder: timestamp,
    isDeleted: false,
    deletedAt: undefined,
    originalGroupId: undefined,
    createdAt: timestamp,
    updatedAt: timestamp,
    lastInteractedAt: timestamp
  };
}

/**
 * 将完整助手配置映射为编辑器表单载荷。
 *
 * 用于「导入到编辑器」：仅取表单可见字段（实体字段 id/时间戳不进入表单），
 * 与 WebView collectPayload() 产出的形状一致，便于直接覆盖当前填写内容。
 */
export function toEditorPayload(profile: AssistantProfile): AssistantEditorPayload {
  return {
    name: profile.name,
    note: profile.note,
    avatar: profile.avatar ?? '',
    greeting: profile.greeting,
    systemPrompt: profile.systemPrompt,
    questionPrefix: profile.questionPrefix,
    groupId: profile.groupId,
    modelRef: profile.modelRef,
    streaming: profile.streaming,
    failoverStreaming: profile.failoverStreaming,
    enabledMcpServerIds: [...profile.enabledMcpServerIds],
    temperature: profile.temperature,
    topP: profile.topP,
    maxTokens: profile.maxTokens,
    contextCount: profile.contextCount,
    presencePenalty: profile.presencePenalty,
    frequencyPenalty: profile.frequencyPenalty,
    failoverModelRefs: profile.failoverModelRefs ? [...profile.failoverModelRefs] : []
  };
}

export function toUpdatePayload(input: AssistantEditorPayload, fallback: AssistantProfile): UpdateAssistantInput {
  return {
    name: input.name.trim() || fallback.name,
    note: input.note,
    avatar: input.avatar.trim(),
    greeting: input.greeting,
    systemPrompt: input.systemPrompt,
    questionPrefix: input.questionPrefix,
    groupId: input.groupId,
    modelRef: input.modelRef.trim() || fallback.modelRef,
    streaming: input.streaming,
    failoverStreaming: input.failoverStreaming,
    enabledMcpServerIds: Array.isArray(input.enabledMcpServerIds) ? [...new Set(input.enabledMcpServerIds)] : [],
    temperature: clamp(input.temperature, 0, 2, fallback.temperature),
    topP: clamp(input.topP, 0, 1, fallback.topP),
    maxTokens: clamp(input.maxTokens, 0, 65535, fallback.maxTokens),
    contextCount: clamp(input.contextCount, 0, Number.MAX_SAFE_INTEGER, fallback.contextCount),
    presencePenalty: clamp(input.presencePenalty, -2, 2, fallback.presencePenalty),
    frequencyPenalty: clamp(input.frequencyPenalty, -2, 2, fallback.frequencyPenalty),
    failoverModelRefs: input.failoverModelRefs && input.failoverModelRefs.length > 0
      ? [...new Set(input.failoverModelRefs.filter((ref) => typeof ref === 'string' && ref.trim()))]
      : undefined
  };
}

export function buildEditorGroups(
  repository: ChatStateRepository,
  assistant: AssistantProfile,
  strings: RuntimeStrings
): AssistantGroup[] {
  return repository
    .getGroups()
    .filter((group) => group.kind !== 'deleted' || group.id === assistant.groupId)
    .map((group) => ({
      ...group,
      name:
        group.id === DEFAULT_GROUP_ID
          ? !group.name.trim() || (group.updatedAt === group.createdAt && isLegacyDefaultGroupName(group.name))
            ? strings.defaultGroupName
            : group.name
          : group.id === DELETED_GROUP_ID
            ? strings.deletedGroupName
            : group.name
    }));
}
