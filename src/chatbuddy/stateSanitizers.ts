/**
 * 状态初始化与清理模块。
 *
 * 提供初始状态的工厂函数、数据导入时的清理和规范化逻辑，
 * 确保加载的数据符合预期的结构和约束。
 */
import { DEFAULT_GROUP_ID, DELETED_GROUP_ID, LOCAL_BACKUP, MCP_LIMITS, PROVIDER_LIMITS } from './constants';
import {
  createEmptyDefaultModels,
  createModelRef,
  dedupeModels,
  normalizeApiType,
  parseModelRef
} from './modelCatalog';
import { isValidModelName, isValidUrl, sanitizeAssistantName } from './security';
import { clamp, createId, nowTs } from './utils';
import {
  getDefaultAssistantModelRef,
  inferProviderKind,
  normalizeTitleSource,
  resolveDefaultAssistantName,
  createSystemGroups
} from './stateHelpers';
import {
  AssistantGroup,
  AssistantProfile,
  ChatBuddySettings,
  ChatMessage,
  ChatSession,
  DefaultModelSettings,
  McpKeyValueEntry,
  McpServerProfile,
  McpSettings,
  ModelBinding,
  PersistedStateLite,
  ProviderProfile
} from './types';

// ─── Constants ────────────────────────────────────────────────────────────────

export const MAX_CONTEXT_COUNT = 200;
const DEFAULT_ASSISTANT_SYSTEM_PROMPT = '';
const LEGACY_UNTITLED_SESSION_TITLES = new Set(['新会话', 'New Chat']);

export const DEFAULT_SETTINGS: ChatBuddySettings = {
  providers: [],
  defaultModels: createEmptyDefaultModels(),
  mcp: {
    servers: [],
    groups: [],
    maxToolRounds: 8
  },
  temperature: 0.7,
  topP: 1,
  maxTokens: 0,
  presencePenalty: 0,
  frequencyPenalty: 0,
  timeoutMs: 0,
  streamingDefault: true,
  locale: 'auto',
  sendShortcut: 'enter',
  chatTabMode: 'single' as const,
  localBackup: {
    enabled: false,
    directory: '',
    intervalHours: LOCAL_BACKUP.DEFAULT_INTERVAL_HOURS,
    maxCount: LOCAL_BACKUP.DEFAULT_MAX_COUNT,
    maxAgeDays: LOCAL_BACKUP.DEFAULT_MAX_AGE_DAYS
  }
};

// ─── Normalize ───────────────────────────────────────────────────────────────

export function normalizeProviderBaseUrl(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const normalized = value.trim();
  if (!normalized) {
    return fallback;
  }
  return isValidUrl(normalized) ? normalized : fallback;
}

export function normalizeModelId(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const normalized = value.trim();
  if (!normalized) {
    return fallback;
  }
  return isValidModelName(normalized) ? normalized : fallback;
}

export function normalizeModelBinding(value: unknown): ModelBinding | undefined {
  if (!value || typeof value !== 'object') {
    return undefined;
  }
  const binding = value as Partial<ModelBinding>;
  const providerId = typeof binding.providerId === 'string' ? binding.providerId.trim() : '';
  const modelId = normalizeModelId(binding.modelId);
  if (!providerId || !modelId) {
    return undefined;
  }
  return {
    providerId,
    modelId
  };
}

export function normalizeMcpKeyValueEntries(value: unknown): McpKeyValueEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: McpKeyValueEntry[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const entry = item as Partial<McpKeyValueEntry>;
    const key = typeof entry.key === 'string' ? entry.key.trim() : '';
    if (!key) {
      continue;
    }
    result.push({
      key,
      value: typeof entry.value === 'string' ? entry.value : ''
    });
  }
  return result;
}

// ─── Sanitize ─────────────────────────────────────────────────────────────────

export function sanitizeMcpServer(raw: unknown): McpServerProfile | undefined {
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const source = raw as Partial<McpServerProfile> & { args?: unknown };
  const id = typeof source.id === 'string' ? source.id.trim() : '';
  const name = typeof source.name === 'string' ? source.name.trim() : '';
  if (!id || !name) {
    return undefined;
  }
  const transport =
    source.transport === 'streamableHttp' || source.transport === 'sse' || source.transport === 'stdio'
      ? source.transport
      : 'stdio';
  const args = Array.isArray(source.args)
    ? source.args
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean)
    : [];
  const groupId = typeof source.groupId === 'string' ? source.groupId.trim() || undefined : undefined;
  return {
    id,
    name,
    enabled: source.enabled !== false,
    transport,
    command: typeof source.command === 'string' ? source.command.trim() : '',
    args,
    cwd: typeof source.cwd === 'string' ? source.cwd.trim() : '',
    env: normalizeMcpKeyValueEntries(source.env),
    url: typeof source.url === 'string' ? source.url.trim() : '',
    headers: normalizeMcpKeyValueEntries(source.headers),
    timeoutMs: clamp(typeof source.timeoutMs === 'number' ? source.timeoutMs : 60000, 1000, 600000, 60000),
    remotePassthroughEnabled: source.remotePassthroughEnabled === true,
    groupId
  };
}

export function sanitizeMcpGroup(raw: unknown): import('./types').McpServerGroup | undefined {
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const source = raw as Partial<import('./types').McpServerGroup>;
  const id = typeof source.id === 'string' ? source.id.trim() : '';
  const name = typeof source.name === 'string' ? source.name.trim() : '';
  if (!id || !name) {
    return undefined;
  }
  return {
    id,
    name,
    enabled: source.enabled !== false
  };
}

export function sanitizeMcpSettings(raw: unknown): McpSettings {
  const source = raw && typeof raw === 'object' ? (raw as Partial<McpSettings>) : {};
  const byId = new Map<string, McpServerProfile>();
  for (const item of Array.isArray(source.servers) ? source.servers : []) {
    const server = sanitizeMcpServer(item);
    if (!server || byId.has(server.id)) {
      continue;
    }
    byId.set(server.id, server);
  }
  const groupById = new Map<string, import('./types').McpServerGroup>();
  for (const item of Array.isArray(source.groups) ? source.groups : []) {
    const group = sanitizeMcpGroup(item);
    if (!group || groupById.has(group.id)) {
      continue;
    }
    groupById.set(group.id, group);
  }
  return {
    servers: [...byId.values()],
    groups: [...groupById.values()],
    maxToolRounds: clamp(
      typeof source.maxToolRounds === 'number' ? source.maxToolRounds : DEFAULT_SETTINGS.mcp.maxToolRounds,
      1,
      MCP_LIMITS.MAX_TOOL_ROUNDS,
      DEFAULT_SETTINGS.mcp.maxToolRounds
    )
  };
}

export function sanitizeProviders(input: unknown): ProviderProfile[] {
  if (input === undefined) {
    return [];
  }
  if (!Array.isArray(input)) {
    return [];
  }

  const byId = new Map<string, ProviderProfile>();
  for (const item of input) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const value = item as Partial<ProviderProfile> & { defaultModel?: string };
    let id = typeof value.id === 'string' ? value.id.trim() : '';
    if (!id) {
      id = createId('provider');
    }
    while (byId.has(id)) {
      id = createId('provider');
    }
    const legacyDefaultModel = normalizeModelId(value.defaultModel);
    const models = dedupeModels([
      ...(Array.isArray(value.models) ? value.models : []),
      ...(legacyDefaultModel ? [legacyDefaultModel] : [])
    ]);
    const kind = inferProviderKind(value, id);
    byId.set(id, {
      id,
      kind,
      name: typeof value.name === 'string' && value.name.trim() ? value.name.trim() : 'Provider',
      apiKey: typeof value.apiKey === 'string' ? value.apiKey.trim() : '',
      baseUrl: normalizeProviderBaseUrl(value.baseUrl),
      apiType: normalizeApiType(value.apiType, kind === 'ollama' ? 'chat_completions' : 'responses'),
      enabled: typeof value.enabled === 'boolean' ? value.enabled : true,
      models,
      modelLastSyncedAt: typeof value.modelLastSyncedAt === 'number' ? value.modelLastSyncedAt : undefined
    });
  }

  return [...byId.values()];
}

export function sanitizeDefaultModels(raw: unknown, legacyAssistantBinding?: ModelBinding): DefaultModelSettings {
  const source = raw && typeof raw === 'object' ? (raw as Partial<DefaultModelSettings>) : {};
  return {
    assistant: normalizeModelBinding(source.assistant) ?? legacyAssistantBinding,
    titleSummary: normalizeModelBinding(source.titleSummary),
    titleSummaryPrompt: typeof source.titleSummaryPrompt === 'string' ? source.titleSummaryPrompt.trim() || undefined : undefined
  };
}

export function sanitizeSettings(raw: unknown): ChatBuddySettings {
  const saved = (raw ?? {}) as Partial<ChatBuddySettings> & { defaultProviderId?: string; defaultModel?: string };
  const providers = sanitizeProviders(saved.providers);
  const legacyAssistantBinding =
    typeof saved.defaultProviderId === 'string' && saved.defaultProviderId.trim() && normalizeModelId(saved.defaultModel)
      ? {
          providerId: saved.defaultProviderId.trim(),
          modelId: normalizeModelId(saved.defaultModel)
        }
      : undefined;
  const defaultModels = sanitizeDefaultModels(saved.defaultModels, legacyAssistantBinding);
  const mcp = sanitizeMcpSettings(saved.mcp);

  return {
    providers,
    defaultModels,
    mcp,
    temperature: clamp(saved.temperature ?? DEFAULT_SETTINGS.temperature, 0, 2, DEFAULT_SETTINGS.temperature),
    topP: clamp(saved.topP ?? DEFAULT_SETTINGS.topP, 0, 1, DEFAULT_SETTINGS.topP),
    maxTokens: clamp(saved.maxTokens ?? DEFAULT_SETTINGS.maxTokens, 0, PROVIDER_LIMITS.MAX_TOKENS, DEFAULT_SETTINGS.maxTokens),
    presencePenalty: clamp(
      saved.presencePenalty ?? DEFAULT_SETTINGS.presencePenalty,
      -2,
      2,
      DEFAULT_SETTINGS.presencePenalty
    ),
    frequencyPenalty: clamp(
      saved.frequencyPenalty ?? DEFAULT_SETTINGS.frequencyPenalty,
      -2,
      2,
      DEFAULT_SETTINGS.frequencyPenalty
    ),
    timeoutMs: saved.timeoutMs === 0
      ? 0
      : typeof saved.timeoutMs === 'number' && saved.timeoutMs > 0
        ? clamp(saved.timeoutMs, 5000, 300000, DEFAULT_SETTINGS.timeoutMs)
        : DEFAULT_SETTINGS.timeoutMs,
    streamingDefault:
      typeof saved.streamingDefault === 'boolean' ? saved.streamingDefault : DEFAULT_SETTINGS.streamingDefault,
    locale:
      saved.locale === 'zh-CN' || saved.locale === 'en' || saved.locale === 'auto'
        ? saved.locale
        : DEFAULT_SETTINGS.locale,
    sendShortcut:
      saved.sendShortcut === 'ctrlEnter' || saved.sendShortcut === 'shiftEnter' ? saved.sendShortcut : 'enter',
    chatTabMode: saved.chatTabMode === 'multi' ? 'multi' : 'single',
    localBackup: sanitizeLocalBackupSettings(saved.localBackup)
  };
}

export function sanitizeLocalBackupSettings(raw: unknown): import('./types').LocalBackupSettings {
  const source = raw && typeof raw === 'object' ? (raw as Partial<import('./types').LocalBackupSettings>) : {};
  // 语义对齐 cleanExpiredBackups：maxCount === 0 表示「不限制份数」，
  // maxAgeDays === 0 表示「不限制年龄」（详见 localBackup.ts 的文档注释）。
  return {
    enabled: source.enabled === true,
    directory: typeof source.directory === 'string' ? source.directory.trim() : '',
    intervalHours: clamp(
      typeof source.intervalHours === 'number' ? source.intervalHours : LOCAL_BACKUP.DEFAULT_INTERVAL_HOURS,
      LOCAL_BACKUP.MIN_INTERVAL_HOURS,
      8760,
      LOCAL_BACKUP.DEFAULT_INTERVAL_HOURS
    ),
    maxCount: clamp(
      typeof source.maxCount === 'number' ? source.maxCount : LOCAL_BACKUP.DEFAULT_MAX_COUNT,
      0,
      1000,
      LOCAL_BACKUP.DEFAULT_MAX_COUNT
    ),
    maxAgeDays: clamp(
      typeof source.maxAgeDays === 'number' ? source.maxAgeDays : LOCAL_BACKUP.DEFAULT_MAX_AGE_DAYS,
      0,
      3650,
      LOCAL_BACKUP.DEFAULT_MAX_AGE_DAYS
    ),
  };
}

export function sanitizeGroups(rawGroups: unknown): AssistantGroup[] {
  const timestamp = nowTs();
  let defaultGroup: AssistantGroup = {
    id: DEFAULT_GROUP_ID,
    name: 'Default',
    kind: 'default',
    createdAt: timestamp,
    updatedAt: timestamp
  };
  let deletedGroup: AssistantGroup = {
    id: DELETED_GROUP_ID,
    name: 'Deleted',
    kind: 'deleted',
    createdAt: timestamp,
    updatedAt: timestamp
  };
  if (!Array.isArray(rawGroups)) {
    return [defaultGroup, deletedGroup];
  }

  const customGroups: AssistantGroup[] = [];
  for (const item of rawGroups) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const value = item as Partial<AssistantGroup>;
    const id = typeof value.id === 'string' ? value.id.trim() : '';
    const name = typeof value.name === 'string' ? value.name.trim() : '';
    if (!id || !name) {
      continue;
    }
    if (id === DEFAULT_GROUP_ID) {
      defaultGroup = {
        id: DEFAULT_GROUP_ID,
        name,
        kind: 'default',
        createdAt: typeof value.createdAt === 'number' ? value.createdAt : timestamp,
        updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : timestamp
      };
      continue;
    }
    if (id === DELETED_GROUP_ID) {
      deletedGroup = {
        id: DELETED_GROUP_ID,
        name,
        kind: 'deleted',
        createdAt: typeof value.createdAt === 'number' ? value.createdAt : timestamp,
        updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : timestamp
      };
      continue;
    }
    customGroups.push({
      id,
      name,
      kind: 'custom',
      createdAt: typeof value.createdAt === 'number' ? value.createdAt : timestamp,
      updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : timestamp
    });
  }

  return [defaultGroup, ...customGroups, deletedGroup];
}

/** 归一化助手的分组 ID：已删除助手归入回收站分组，无效分组回退到默认分组 */
function sanitizeAssistantGroupId(
  source: Partial<AssistantProfile>,
  isDeleted: boolean,
  groupIds: Set<string>
): string {
  if (isDeleted) {
    return DELETED_GROUP_ID;
  }
  if (typeof source.groupId === 'string' && groupIds.has(source.groupId)) {
    return source.groupId;
  }
  return groupIds.has(DEFAULT_GROUP_ID) ? DEFAULT_GROUP_ID : [...groupIds][0] ?? DEFAULT_GROUP_ID;
}

/** 归一化模型引用：优先 modelRef，其次 legacy defaultModel/providerId 组合，最后默认助手模型 */
function sanitizeAssistantModelRef(
  source: Partial<AssistantProfile> & { defaultModel?: string; providerId?: string },
  settings: ChatBuddySettings
): string {
  if (typeof source.modelRef === 'string' && parseModelRef(source.modelRef)) {
    return source.modelRef.trim();
  }
  const legacyModelId = normalizeModelId(source.defaultModel);
  const legacyProviderId =
    typeof source.providerId === 'string' && source.providerId.trim()
      ? source.providerId.trim()
      : settings.defaultModels.assistant?.providerId ?? settings.providers[0]?.id ?? '';
  if (legacyModelId && legacyProviderId) {
    return createModelRef(legacyProviderId, legacyModelId);
  }
  return getDefaultAssistantModelRef(settings);
}

/** 归一化 MCP 服务器 ID 列表：去空、去重、过滤不存在的 server */
function sanitizeEnabledMcpServerIds(raw: unknown, settings: ChatBuddySettings): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item, index, array) => item.length > 0 && array.indexOf(item) === index)
    .filter((item) => settings.mcp.servers.some((server) => server.id === item));
}

/** 归一化故障转移模型引用列表：去空、校验格式、去重 */
function sanitizeFailoverModelRefs(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) {
    return undefined;
  }
  return raw
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0 && parseModelRef(item))
    .filter((item, index, array) => array.indexOf(item) === index);
}

export function sanitizeAssistant(
  raw: unknown,
  settings: ChatBuddySettings,
  groupIds: Set<string>,
  timestamp: number
): AssistantProfile | undefined {
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }

  const source = raw as Partial<AssistantProfile> & { defaultModel?: string; bindProvider?: boolean; providerId?: string };
  const isDeleted = source.isDeleted === true;
  const defaultAssistantName = resolveDefaultAssistantName(settings.locale);

  return {
    id: typeof source.id === 'string' && source.id.trim() ? source.id.trim() : createId('assistant'),
    name: sanitizeAssistantName(typeof source.name === 'string' ? source.name : '') || defaultAssistantName,
    note: sanitizeAssistantName(typeof source.note === 'string' ? source.note : ''),
    avatar:
      typeof source.avatar === 'string' && /^[a-z0-9-]+$/i.test(source.avatar.trim())
        ? source.avatar.trim()
        : undefined,
    groupId: sanitizeAssistantGroupId(source, isDeleted, groupIds),
    systemPrompt:
      typeof source.systemPrompt === 'string' && source.systemPrompt.trim()
        ? source.systemPrompt
        : DEFAULT_ASSISTANT_SYSTEM_PROMPT,
    greeting: typeof source.greeting === 'string' ? source.greeting : '',
    questionPrefix: typeof source.questionPrefix === 'string' ? source.questionPrefix : '',
    modelRef: sanitizeAssistantModelRef(source, settings),
    temperature: clamp(source.temperature ?? settings.temperature, 0, 2, settings.temperature),
    topP: clamp(source.topP ?? settings.topP, 0, 1, settings.topP),
    maxTokens: clamp(source.maxTokens ?? 0, 0, PROVIDER_LIMITS.MAX_TOKENS, 0),
    contextCount: clamp(source.contextCount ?? PROVIDER_LIMITS.DEFAULT_CONTEXT_COUNT, 0, MAX_CONTEXT_COUNT, PROVIDER_LIMITS.DEFAULT_CONTEXT_COUNT),
    presencePenalty: clamp(source.presencePenalty ?? settings.presencePenalty, -2, 2, settings.presencePenalty),
    frequencyPenalty: clamp(source.frequencyPenalty ?? settings.frequencyPenalty, -2, 2, settings.frequencyPenalty),
    streaming: typeof source.streaming === 'boolean' ? source.streaming : settings.streamingDefault,
    failoverStreaming: typeof source.failoverStreaming === 'boolean' ? source.failoverStreaming : true,
    enabledMcpServerIds: sanitizeEnabledMcpServerIds(source.enabledMcpServerIds, settings),
    // sortOrder：优先使用源数据中的值；否则按 createdAt 作为稳定回退（最后兜底为当前时间戳）
    sortOrder:
      typeof source.sortOrder === 'number' && Number.isFinite(source.sortOrder)
        ? source.sortOrder
        : typeof source.createdAt === 'number' && Number.isFinite(source.createdAt)
          ? source.createdAt
          : timestamp,
    isDeleted,
    deletedAt: typeof source.deletedAt === 'number' ? source.deletedAt : undefined,
    originalGroupId:
      typeof source.originalGroupId === 'string' && groupIds.has(source.originalGroupId)
        ? source.originalGroupId
        : undefined,
    createdAt: typeof source.createdAt === 'number' ? source.createdAt : timestamp,
    updatedAt: typeof source.updatedAt === 'number' ? source.updatedAt : timestamp,
    lastInteractedAt:
      typeof source.lastInteractedAt === 'number'
        ? source.lastInteractedAt
        : typeof source.updatedAt === 'number'
          ? source.updatedAt
          : timestamp,
    failoverModelRefs: sanitizeFailoverModelRefs(source.failoverModelRefs)
  };
}

export function sanitizeSessions(rawSessions: unknown, assistantIds: Set<string>, untitledSessionTitle: string): ChatSession[] {
  if (!Array.isArray(rawSessions)) {
    return [];
  }

  const sessions: ChatSession[] = [];
  for (const item of rawSessions) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const session = item as Partial<ChatSession>;
    if (
      typeof session.id !== 'string' ||
      typeof session.assistantId !== 'string' ||
      !assistantIds.has(session.assistantId)
    ) {
      continue;
    }
    const rawTitle = typeof session.title === 'string' && session.title.trim() ? session.title : untitledSessionTitle;
    const normalizedTitleSource = normalizeTitleSource({
      title: rawTitle,
      titleSource: session.titleSource ?? 'default'
    }, untitledSessionTitle);
    const normalizedTitle =
      normalizedTitleSource === 'default' && LEGACY_UNTITLED_SESSION_TITLES.has(rawTitle)
        ? untitledSessionTitle
        : rawTitle;

    sessions.push({
      id: session.id,
      assistantId: session.assistantId,
      title: normalizedTitle,
      titleSource: normalizedTitleSource,
      createdAt: typeof session.createdAt === 'number' ? session.createdAt : nowTs(),
      updatedAt: typeof session.updatedAt === 'number' ? session.updatedAt : nowTs(),
      messages: Array.isArray(session.messages) ? [...(session.messages as ChatMessage[])] : []
    });
  }

  return sessions;
}

export function migrateAssistants(
  rawAssistants: unknown,
  settings: ChatBuddySettings,
  groupIds: Set<string>,
  timestamp: number
): AssistantProfile[] {
  if (!Array.isArray(rawAssistants)) {
    return [];
  }
  const assistants: AssistantProfile[] = [];
  for (const raw of rawAssistants) {
    const normalized = sanitizeAssistant(raw, settings, groupIds, timestamp);
    if (normalized) {
      assistants.push(normalized);
    }
  }
  const seen = new Set<string>();
  const deduped: AssistantProfile[] = [];
  for (const assistant of assistants) {
    if (seen.has(assistant.id)) {
      continue;
    }
    seen.add(assistant.id);
    deduped.push(assistant);
  }
  return deduped;
}

// ─── Initial state ────────────────────────────────────────────────────────────

export function createInitialState(): PersistedStateLite {
  const timestamp = nowTs();
  const groups = createSystemGroups(timestamp);
  const settings = sanitizeSettings(undefined);
  return {
    groups,
    assistants: [],
    selectedAssistantId: undefined,
    selectedSessionIdByAssistant: {},
    sessionPanelCollapsed: false,
    collapsedGroupIds: [],
    settings,
    templates: []
  };
}
