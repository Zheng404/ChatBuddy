/**
 * 设置中心消息处理器测试。
 *
 * 聚焦删除竞态保护（recentlyDeletedProviderIds / recentlyDeletedMcpServerIds）
 * 与关键路由行为。通过手写 mock 注入 SettingsMessageHandlerDeps，
 * 验证 delete→save 竞态下已删除项不会被延迟到达的 save 消息重建。
 *
 * 注意：recentlyDeleted 状态为模块级 Set（TTL 5min），跨用例不重置，
 * 故每个用例使用唯一 id（Date.now + 序号）避免污染。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { handleSettingsMessage } from '../../../chatbuddy/settingsMessageHandler';
import type { SettingsMessageHandlerDeps } from '../../../chatbuddy/settingsMessageHandler';
import type { ChatBuddySettings, ProviderProfile, McpServerProfile, RuntimeLocale, RuntimeStrings } from '../../../chatbuddy/types';

interface MockState {
  deps: SettingsMessageHandlerDeps;
  onSaveCalls: ChatBuddySettings[];
  postStateCalls: { value: number };
}

function makeMockDeps(initial: ChatBuddySettings): MockState {
  const onSaveCalls: ChatBuddySettings[] = [];
  const postStateCalls = { value: 0 };
  const deps = {
    repository: { getSettings: () => initial },
    providerClient: {},
    mcpRuntime: {},
    vscodeServices: {
      modal: {
        showWarningConfirm: async () => 'confirm',
        showConfirm: async () => 'confirm',
        showInput: async () => 'New Group'
      }
    },
    onSave: (s: ChatBuddySettings) => { onSaveCalls.push(s); },
    onReset: async () => true,
    onExportData: async () => undefined,
    onImportData: async () => undefined,
    onImportLegacyData: async () => undefined,
    onSelectiveExport: async () => undefined,
    getLocale: () => 'zh-CN' as RuntimeLocale,
    getStrings: () => ({}) as RuntimeStrings,
    postState: () => { postStateCalls.value += 1; },
    postMessage: () => undefined,
    probeAllMcpServers: async () => undefined,
    probeSingleMcpServer: async () => undefined
  } as unknown as SettingsMessageHandlerDeps;
  return { deps, onSaveCalls, postStateCalls };
}

function makeProvider(id: string): ProviderProfile {
  return {
    id,
    name: id,
    kind: 'openai',
    apiType: 'chat_completions',
    baseUrl: 'https://api.example.com',
    apiKey: '',
    enabled: true,
    models: []
  } as unknown as ProviderProfile;
}

function makeServer(id: string): McpServerProfile {
  return {
    id,
    name: id,
    transport: 'stdio',
    command: 'x',
    args: [],
    env: [],
    headers: [],
    enabled: true,
    cwd: '',
    url: '',
    timeoutMs: 30000,
    remotePassthroughEnabled: false
  } as unknown as McpServerProfile;
}

function makeSettings(providers: ProviderProfile[], servers: McpServerProfile[]): ChatBuddySettings {
  return {
    providers,
    mcp: { servers, groups: [], maxToolRounds: 5 }
  } as unknown as ChatBuddySettings;
}

let idSeq = 0;
const uniqueId = (prefix: string): string => `${prefix}-${Date.now()}-${idSeq++}`;

// ─── 删除竞态保护 ─────────────────────────────────────────────────

describe('settingsMessageHandler 删除竞态保护', () => {

  test('deleteProvider 后，延迟到达的 saveProvider（同 id）被跳过', async () => {
    const pid = uniqueId('p');
    const { deps, onSaveCalls } = makeMockDeps(makeSettings([makeProvider(pid)], []));

    // 1. 删除 provider → 触发 onSave，providers 清空
    await handleSettingsMessage(
      { type: 'deleteProvider', payload: { providerId: pid, providerName: pid, skipConfirm: true } },
      deps
    );
    assert.equal(onSaveCalls.length, 1, 'deleteProvider 应触发 onSave');
    assert.equal(onSaveCalls[0].providers.length, 0, '删除后 providers 应为空');

    // 2. 模拟延迟到达的 autosave（竞态重建尝试）→ 应被跳过
    onSaveCalls.length = 0;
    await handleSettingsMessage(
      { type: 'saveProvider', payload: { provider: makeProvider(pid) } },
      deps
    );
    assert.equal(onSaveCalls.length, 0, '已删除 id 的 saveProvider 必须被跳过，不得重建');
  });

  test('deleteProvider 后，saveProvider（其他 id）正常保存', async () => {
    const deletedId = uniqueId('p-del');
    const otherId = uniqueId('p-other');
    const { deps, onSaveCalls } = makeMockDeps(makeSettings([makeProvider(deletedId)], []));

    await handleSettingsMessage(
      { type: 'deleteProvider', payload: { providerId: deletedId, providerName: deletedId, skipConfirm: true } },
      deps
    );

    onSaveCalls.length = 0;
    await handleSettingsMessage(
      { type: 'saveProvider', payload: { provider: makeProvider(otherId) } },
      deps
    );
    assert.equal(onSaveCalls.length, 1, '未删除 id 的 saveProvider 应正常保存');
    assert.ok(onSaveCalls[0].providers.some((p) => p.id === otherId), '应包含新 provider');
  });

  test('deleteMcpServer 后，saveMcpServers 过滤已删除的 server', async () => {
    const sid = uniqueId('s');
    const { deps, onSaveCalls } = makeMockDeps(makeSettings([], [makeServer(sid)]));

    // 删除 server
    await handleSettingsMessage(
      { type: 'deleteMcpServer', payload: { serverId: sid, serverName: sid, skipConfirm: true } },
      deps
    );
    assert.equal(onSaveCalls.length, 1, 'deleteMcpServer 应触发 onSave');

    // 竞态重建尝试：saveMcpServers 含已删除 server → 应被过滤
    onSaveCalls.length = 0;
    await handleSettingsMessage(
      { type: 'saveMcpServers', payload: [makeServer(sid)] },
      deps
    );
    assert.equal(onSaveCalls.length, 1, 'saveMcpServers 应触发 onSave');
    const savedServers = onSaveCalls[0].mcp?.servers ?? [];
    assert.equal(savedServers.some((s) => s.id === sid), false, '已删除 server 不得重建');
  });
});

// ─── 路由行为 ─────────────────────────────────────────────────────

describe('settingsMessageHandler 路由行为', () => {

  test('ready 消息触发 postState', async () => {
    const { deps, postStateCalls } = makeMockDeps(makeSettings([], []));
    await handleSettingsMessage({ type: 'ready' }, deps);
    assert.ok(postStateCalls.value >= 1, 'ready 应触发 postState');
  });

  test('未知消息类型不抛错（仅 warn）', async () => {
    const { deps } = makeMockDeps(makeSettings([], []));
    // 类型断言绕过：模拟未知类型
    await handleSettingsMessage({ type: 'nonExistentType' as never }, deps);
  });

  test('saveLocale 持久化 locale', async () => {
    const { deps, onSaveCalls } = makeMockDeps(makeSettings([], []));
    await handleSettingsMessage({ type: 'saveLocale', payload: { locale: 'en' as never } }, deps);
    assert.equal(onSaveCalls.length, 1, 'saveLocale 应触发 onSave');
    assert.equal((onSaveCalls[0] as { locale?: string }).locale, 'en');
  });
});

// ─── 扩展路由与确认流程 ────────────────────────────────────────────

describe('settingsMessageHandler 扩展路由与确认流程', () => {
  function makeDepsWithModal(initial: ChatBuddySettings, modalConfirm: string | undefined) {
    const onSaveCalls: ChatBuddySettings[] = [];
    const postMessages: Array<{ type: string; payload?: unknown }> = [];
    const modalCalls: number[] = [];
    const deps = {
      repository: { getSettings: () => initial },
      providerClient: {},
      mcpRuntime: {},
      vscodeServices: {
        modal: {
          showWarningConfirm: async () => { modalCalls.push(1); return modalConfirm; },
          showConfirm: async () => 'confirm',
          showInput: async () => 'New Group'
        }
      },
      onSave: (s: ChatBuddySettings) => { onSaveCalls.push(s); },
      onReset: async () => true,
      onExportData: async () => undefined,
      onImportData: async () => undefined,
      onImportLegacyData: async () => undefined,
      onSelectiveExport: async () => undefined,
      getLocale: () => 'zh-CN' as RuntimeLocale,
      getStrings: () => ({
        confirmDeleteProvider: 'Delete provider "{name}"?',
        confirmDisableProvider: 'Disable provider "{name}"?',
        deleteProviderAction: 'Delete',
        disableProviderAction: 'Disable',
        cancelAction: 'Cancel',
        providerIdRequired: 'Provider ID is required',
        providerEnabledApplied: 'Provider "{name}" enabled',
        providerDisabledApplied: 'Provider "{name}" disabled'
      }) as RuntimeStrings,
      postState: () => undefined,
      postMessage: (msg: { type: string; payload?: unknown }) => { postMessages.push(msg); },
      probeAllMcpServers: async () => undefined,
      probeSingleMcpServer: async () => undefined
    } as unknown as SettingsMessageHandlerDeps;
    return { deps, onSaveCalls, postMessages, modalCalls };
  }

  test('deleteProvider 非 skipConfirm：确认后删除', async () => {
    const pid = uniqueId('p-conf');
    const { deps, onSaveCalls, modalCalls } = makeDepsWithModal(makeSettings([makeProvider(pid)], []), 'confirm');
    await handleSettingsMessage({ type: 'deleteProvider', payload: { providerId: pid, providerName: pid, skipConfirm: false } }, deps);
    assert.equal(modalCalls.length, 1, '非 skipConfirm 应调用确认对话框');
    assert.equal(onSaveCalls.length, 1, '确认后应触发 onSave');
    assert.equal(onSaveCalls[0].providers.length, 0);
  });

  test('deleteProvider 非 skipConfirm：取消则不删', async () => {
    const pid = uniqueId('p-cancel');
    const { deps, onSaveCalls, modalCalls } = makeDepsWithModal(makeSettings([makeProvider(pid)], []), undefined);
    await handleSettingsMessage({ type: 'deleteProvider', payload: { providerId: pid, providerName: pid, skipConfirm: false } }, deps);
    assert.equal(modalCalls.length, 1);
    assert.equal(onSaveCalls.length, 0, '取消时不应触发 onSave');
  });

  test('toggleProviderEnabled 切换 enabled 状态', async () => {
    const pid = uniqueId('p-toggle');
    const { deps, onSaveCalls } = makeDepsWithModal(makeSettings([makeProvider(pid)], []), 'confirm');
    await handleSettingsMessage({ type: 'toggleProviderEnabled', payload: { providerId: pid, enabled: false, skipConfirm: true } }, deps);
    assert.equal(onSaveCalls.length, 1, 'toggle 应触发 onSave');
    assert.equal(onSaveCalls[0].providers[0].enabled, false);
  });

  test('requestDeleteMcpGroup 转发 postMessage mcpGroupDeleted', async () => {
    const { deps, postMessages } = makeDepsWithModal(makeSettings([], []), 'confirm');
    await handleSettingsMessage({ type: 'requestDeleteMcpGroup', payload: { groupId: 'g1', groupName: 'Group1' } }, deps);
    assert.equal(postMessages.length, 1);
    assert.equal(postMessages[0].type, 'mcpGroupDeleted');
    assert.equal((postMessages[0].payload as { groupId: string }).groupId, 'g1');
  });

  test('saveMcpServers 接受对象 payload（含 servers + groups）', async () => {
    const sid = uniqueId('s-obj');
    const { deps, onSaveCalls } = makeDepsWithModal(makeSettings([], []), 'confirm');
    await handleSettingsMessage({ type: 'saveMcpServers', payload: { servers: [makeServer(sid)], groups: [{ id: 'g1', name: 'G', enabled: true } as never] } }, deps);
    assert.equal(onSaveCalls.length, 1, '对象 payload 应触发 onSave');
    const servers = onSaveCalls[0].mcp?.servers ?? [];
    assert.ok(servers.some((s) => s.id === sid));
  });
});
