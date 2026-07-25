import test from 'node:test';
import assert from 'node:assert/strict';
import * as vscode from 'vscode';

import { ChatController } from '../../../chatbuddy/chatController';
import { AssistantProfile, ChatBuddySettings } from '../../../chatbuddy/types';
import type { VscodeServices } from '../../../chatbuddy/vscodeServices';

type Disposable = { dispose: () => void };

type FakeWebview = {
  cspSource: string;
  html: string;
  asWebviewUri: (uri: unknown) => unknown;
  onDidReceiveMessage: (cb: (message: unknown) => void) => Disposable;
  postMessage: (message: unknown) => Promise<boolean>;
};

type FakePanel = {
  title: string;
  iconPath: unknown;
  webview: FakeWebview;
  revealCount: number;
  onDidDispose: (cb: () => void) => Disposable;
  onDidChangeViewState: (cb: (e: { webviewPanel: FakePanel }) => void) => Disposable;
  reveal: (column: unknown) => void;
  dispose: () => void;
};

function makeVscodeServices(): VscodeServices {
  return {
    env: { language: 'en' },
    window: {
      showWarningMessage: () => Promise.resolve(undefined),
      showOpenDialog: () => Promise.resolve(undefined)
    },
    workspace: {
      fs: {
        readFile: () => Promise.resolve(new Uint8Array())
      }
    }
  } as any;
}

function createAssistant(id: string, name: string): AssistantProfile {
  const now = Date.now();
  return {
    id,
    name,
    note: '',
    avatar: 'account',
    groupId: 'default',
    systemPrompt: '',
    greeting: '',
    questionPrefix: '',
    modelRef: 'provider:model',
    temperature: 0.7,
    topP: 1,
    maxTokens: 1024,
    contextCount: 8,
    presencePenalty: 0,
    frequencyPenalty: 0,
    streaming: true,
    enabledMcpServerIds: [],
    sortOrder: 0,
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
    lastInteractedAt: now
  };
}

function createSettings(chatTabMode: 'single' | 'multi'): ChatBuddySettings {
  return {
    providers: [],
    defaultModels: {},
    mcp: {
      servers: [],
      groups: [],
      maxToolRounds: 3
    },
    temperature: 0.7,
    topP: 1,
    maxTokens: 1024,
    presencePenalty: 0,
    frequencyPenalty: 0,
    timeoutMs: 30000,
    streamingDefault: true,
    locale: 'en',
    sendShortcut: 'enter',
    chatTabMode,
    localBackup: { enabled: false, directory: '', intervalHours: 24, maxCount: 10, maxAgeDays: 30 }
  };
}

function createFakePanel(): FakePanel {
  const disposeListeners: Array<() => void> = [];
  const panel: FakePanel = {
    title: '',
    iconPath: undefined,
    webview: {
      cspSource: 'vscode-test',
      html: '',
      asWebviewUri: (uri) => uri,
      onDidReceiveMessage(_cb) {
        return {
          dispose() {
            return undefined;
          }
        };
      },
      async postMessage(_message: unknown) {
        return true;
      }
    },
    revealCount: 0,
    onDidDispose(cb) {
      disposeListeners.push(cb);
      return {
        dispose() {
          const index = disposeListeners.indexOf(cb);
          if (index >= 0) {
            disposeListeners.splice(index, 1);
          }
        }
      };
    },
    onDidChangeViewState() {
      return { dispose() { return undefined; } };
    },
    reveal(_column: unknown) {
      this.revealCount += 1;
    },
    dispose() {
      for (const listener of [...disposeListeners]) {
        listener();
      }
      disposeListeners.length = 0;
    }
  };
  return panel;
}

test('openAssistantChat reuses single-tab panel', () => {
  const assistant = createAssistant('a-1', 'Assistant 1');
  let selectedAssistantId = assistant.id;
  const panels: FakePanel[] = [];
  const originalCreatePanel = (vscode.window as { createWebviewPanel?: unknown }).createWebviewPanel;
  (vscode.window as unknown as { createWebviewPanel: (...args: unknown[]) => FakePanel }).createWebviewPanel = () => {
    const panel = createFakePanel();
    panels.push(panel);
    return panel;
  };

  try {
    const repository = {
      getSelectedAssistant: () => (selectedAssistantId === assistant.id ? assistant : undefined),
      setSelectedAssistant: (id: string) => {
        selectedAssistantId = id;
      },
      getSettings: () => createSettings('single'),
      getModelOptions: () => [],
      getVersion: () => 0
    };

    const controller = new ChatController(
      repository as unknown as ConstructorParameters<typeof ChatController>[0],
      {} as ConstructorParameters<typeof ChatController>[1],
      {} as ConstructorParameters<typeof ChatController>[2],
      vscode.Uri.file('/tmp/chatbuddy-test'),
      makeVscodeServices()
    );
    const controllerProxy = controller as unknown as {
      ensureSession: (assistantId: string) => void;
      postState: () => void;
      panelManager: { getActivePanel: () => FakePanel | undefined };
      openAssistantChat: () => void;
    };
    controllerProxy.ensureSession = () => undefined;
    controllerProxy.postState = () => undefined;

    controllerProxy.openAssistantChat();
    controllerProxy.openAssistantChat();

    assert.equal(panels.length, 1);
    assert.equal(panels[0].revealCount, 1);
    assert.equal(controllerProxy.panelManager.getActivePanel(), panels[0]);
  } finally {
    if (originalCreatePanel) {
      (vscode.window as { createWebviewPanel: unknown }).createWebviewPanel = originalCreatePanel;
    } else {
      delete (vscode.window as { createWebviewPanel?: unknown }).createWebviewPanel;
    }
  }
});

test('openAssistantChat creates separate panels in multi-tab mode', () => {
  const assistantA = createAssistant('a-1', 'Assistant 1');
  const assistantB = createAssistant('a-2', 'Assistant 2');
  const assistants = new Map([
    [assistantA.id, assistantA],
    [assistantB.id, assistantB]
  ]);
  let selectedAssistantId = assistantA.id;
  const panels: FakePanel[] = [];
  const originalCreatePanel = (vscode.window as { createWebviewPanel?: unknown }).createWebviewPanel;
  (vscode.window as unknown as { createWebviewPanel: (...args: unknown[]) => FakePanel }).createWebviewPanel = () => {
    const panel = createFakePanel();
    panels.push(panel);
    return panel;
  };

  try {
    const repository = {
      getSelectedAssistant: () => assistants.get(selectedAssistantId),
      setSelectedAssistant: (id: string) => {
        selectedAssistantId = id;
      },
      getSettings: () => createSettings('multi'),
      getModelOptions: () => [],
      getVersion: () => 0
    };

    const controller = new ChatController(
      repository as unknown as ConstructorParameters<typeof ChatController>[0],
      {} as ConstructorParameters<typeof ChatController>[1],
      {} as ConstructorParameters<typeof ChatController>[2],
      vscode.Uri.file('/tmp/chatbuddy-test'),
      makeVscodeServices()
    );
    const controllerProxy = controller as unknown as {
      ensureSession: (assistantId: string) => void;
      postState: () => void;
      panelManager: { getPanelsByAssistantId: () => Map<string, FakePanel> };
      openAssistantChat: (assistantId?: string) => void;
    };
    controllerProxy.ensureSession = () => undefined;
    controllerProxy.postState = () => undefined;

    controllerProxy.openAssistantChat(assistantA.id);
    controllerProxy.openAssistantChat(assistantA.id);
    controllerProxy.openAssistantChat(assistantB.id);

    assert.equal(panels.length, 2);
    assert.equal(panels[0].revealCount, 1);
    const panelsMap = controllerProxy.panelManager.getPanelsByAssistantId();
    assert.equal(panelsMap.size, 2);
    assert.equal(panelsMap.get(assistantA.id), panels[0]);
    assert.equal(panelsMap.get(assistantB.id), panels[1]);
  } finally {
    if (originalCreatePanel) {
      (vscode.window as { createWebviewPanel: unknown }).createWebviewPanel = originalCreatePanel;
    } else {
      delete (vscode.window as { createWebviewPanel?: unknown }).createWebviewPanel;
    }
  }
});

test('stream state post scheduling is throttled and flush posts immediately', async (t) => {
  const assistant = createAssistant('a-1', 'Assistant 1');
  const repository = {
    getSelectedAssistant: () => assistant,
    setSelectedAssistant: (_id: string) => undefined,
    getSettings: () => createSettings('single'),
    getModelOptions: () => [],
    getVersion: () => 0
  };

    const controller = new ChatController(
      repository as unknown as ConstructorParameters<typeof ChatController>[0],
      {} as ConstructorParameters<typeof ChatController>[1],
      {} as ConstructorParameters<typeof ChatController>[2],
      vscode.Uri.file('/tmp/chatbuddy-test'),
      makeVscodeServices()
    );
  const panel = createFakePanel();
  let postStateCount = 0;
  const controllerProxy = controller as unknown as {
    panel?: FakePanel;
    postState: () => void;
    scheduleStreamStatePost: (context?: { panel: FakePanel }) => void;
    flushScheduledStreamStatePost: (context?: { panel: FakePanel }) => void;
  };
  controllerProxy.panel = panel;
  controllerProxy.postState = () => {
    postStateCount += 1;
  };

  t.mock.timers.enable({ apis: ['setTimeout'] });

  controllerProxy.scheduleStreamStatePost({ panel });
  controllerProxy.scheduleStreamStatePost({ panel });
  t.mock.timers.tick(200);
  assert.equal(postStateCount, 1);

  controllerProxy.scheduleStreamStatePost({ panel });
  controllerProxy.flushScheduledStreamStatePost({ panel });
  assert.equal(postStateCount, 2);
  t.mock.timers.tick(200);
  assert.equal(postStateCount, 2);

  t.mock.timers.reset();
});

test('多面板生成态可见性隔离：仅拥有生成的面板 isGenerating=true', async () => {
  const assistantA = createAssistant('a-1', 'Assistant 1');
  const assistantB = createAssistant('a-2', 'Assistant 2');
  const assistants = new Map([
    [assistantA.id, assistantA],
    [assistantB.id, assistantB]
  ]);
  let selectedAssistantId = assistantA.id;
  const settings = createSettings('multi');
  const statePayloads = new Map<FakePanel, Array<{ type: string; payload: { isGenerating?: boolean } }>>();

  const repository = {
    getSelectedAssistant: () => assistants.get(selectedAssistantId),
    getAssistantById: (id: string) => assistants.get(id),
    setSelectedAssistant: (id: string) => {
      selectedAssistantId = id;
    },
    getSettings: () => settings,
    getModelOptions: () => [],
    getVersion: () => 0,
    getState: () => ({
      groups: [{ id: 'default', name: 'Default', kind: 'default', createdAt: 1, updatedAt: 1 }],
      assistants: [assistantA, assistantB],
      templates: [],
      settings,
      sessionPanelCollapsed: false,
      collapsedGroupIds: []
    }),
    getSessionsForAssistant: () => [],
    getSelectedSession: () => undefined,
    createSession: (assistantId: string) => ({ id: `sess-${assistantId}`, assistantId }),
    getMcpProbeCache: () => undefined,
    resolveModelOption: () => undefined
  };
  const mcpRuntime = { getServerSummaries: () => [] };

  const originalCreatePanel = (vscode.window as { createWebviewPanel?: unknown }).createWebviewPanel;
  (vscode.window as unknown as { createWebviewPanel: (...args: unknown[]) => FakePanel }).createWebviewPanel = () => {
    const panel = createFakePanel();
    statePayloads.set(panel, []);
    panel.webview.postMessage = async (message: unknown) => {
      statePayloads.get(panel)?.push(message as { type: string; payload: { isGenerating?: boolean } });
      return true;
    };
    return panel;
  };

  try {
    const controller = new ChatController(
      repository as unknown as ConstructorParameters<typeof ChatController>[0],
      {} as ConstructorParameters<typeof ChatController>[1],
      mcpRuntime as unknown as ConstructorParameters<typeof ChatController>[2],
      vscode.Uri.file('/tmp/chatbuddy-test'),
      makeVscodeServices()
    );
    const controllerProxy = controller as unknown as {
      _isGenerating: boolean;
      generatingAssistantId: string | undefined;
      postState: (error?: string, context?: { panel: FakePanel; assistantId?: string }) => Promise<void>;
      panelManager: { markPanelReady: (panel: FakePanel) => void };
      openAssistantChat: (assistantId?: string) => void;
    };

    controllerProxy.openAssistantChat(assistantA.id);
    controllerProxy.openAssistantChat(assistantB.id);
    const [panelA, panelB] = [...statePayloads.keys()];
    controllerProxy.panelManager.markPanelReady(panelA);
    controllerProxy.panelManager.markPanelReady(panelB);

    // 模拟 assistantA 正在生成
    controllerProxy._isGenerating = true;
    controllerProxy.generatingAssistantId = assistantA.id;

    await controllerProxy.postState(undefined, { panel: panelA, assistantId: assistantA.id });
    await controllerProxy.postState(undefined, { panel: panelB, assistantId: assistantB.id });

    const lastPayloadA = statePayloads.get(panelA)?.at(-1)?.payload;
    const lastPayloadB = statePayloads.get(panelB)?.at(-1)?.payload;
    assert.equal(lastPayloadA?.isGenerating, true, '拥有生成的面板应显示 isGenerating=true');
    assert.equal(lastPayloadB?.isGenerating, false, '未持有生成的面板应显示 isGenerating=false');

    // 兼容路径：未跟踪 generatingAssistantId 时回退为全局生成态
    controllerProxy.generatingAssistantId = undefined;
    await controllerProxy.postState(undefined, { panel: panelB, assistantId: assistantB.id });
    const fallbackPayloadB = statePayloads.get(panelB)?.at(-1)?.payload;
    assert.equal(fallbackPayloadB?.isGenerating, true, '未跟踪时应回退为全局生成态');
  } finally {
    if (originalCreatePanel) {
      (vscode.window as { createWebviewPanel: unknown }).createWebviewPanel = originalCreatePanel;
    } else {
      delete (vscode.window as { createWebviewPanel?: unknown }).createWebviewPanel;
    }
  }
});

test('关闭非生成面板不应中止其他面板的生成', () => {
  const assistantA = createAssistant('a-1', 'Assistant 1');
  const assistantB = createAssistant('a-2', 'Assistant 2');
  const assistants = new Map([
    [assistantA.id, assistantA],
    [assistantB.id, assistantB]
  ]);
  let selectedAssistantId = assistantA.id;
  const settings = createSettings('multi');
  const panels: FakePanel[] = [];

  const repository = {
    getSelectedAssistant: () => assistants.get(selectedAssistantId),
    getAssistantById: (id: string) => assistants.get(id),
    setSelectedAssistant: (id: string) => {
      selectedAssistantId = id;
    },
    getSettings: () => settings,
    getModelOptions: () => [],
    getVersion: () => 0,
    getState: () => ({
      groups: [{ id: 'default', name: 'Default', kind: 'default', createdAt: 1, updatedAt: 1 }],
      assistants: [assistantA, assistantB],
      templates: [],
      settings,
      sessionPanelCollapsed: false,
      collapsedGroupIds: []
    }),
    getSessionsForAssistant: () => [],
    getSelectedSession: () => undefined,
    createSession: (assistantId: string) => ({ id: `sess-${assistantId}`, assistantId }),
    getMcpProbeCache: () => undefined,
    resolveModelOption: () => undefined
  };
  const mcpRuntime = { getServerSummaries: () => [] };

  const originalCreatePanel = (vscode.window as { createWebviewPanel?: unknown }).createWebviewPanel;
  (vscode.window as unknown as { createWebviewPanel: (...args: unknown[]) => FakePanel }).createWebviewPanel = () => {
    const panel = createFakePanel();
    panels.push(panel);
    return panel;
  };

  try {
    const controller = new ChatController(
      repository as unknown as ConstructorParameters<typeof ChatController>[0],
      {} as ConstructorParameters<typeof ChatController>[1],
      mcpRuntime as unknown as ConstructorParameters<typeof ChatController>[2],
      vscode.Uri.file('/tmp/chatbuddy-test'),
      makeVscodeServices()
    );
    const controllerProxy = controller as unknown as {
      _isGenerating: boolean;
      generatingAssistantId: string | undefined;
      abortReason: string | undefined;
      abortController: AbortController | undefined;
      openAssistantChat: (assistantId?: string) => void;
    };

    controllerProxy.openAssistantChat(assistantA.id);
    controllerProxy.openAssistantChat(assistantB.id);
    const [panelA, panelB] = panels;

    controllerProxy._isGenerating = true;
    controllerProxy.generatingAssistantId = assistantA.id;
    controllerProxy.abortController = new AbortController();

    // 关闭 assistantB 的面板，不应中断 assistantA 的生成
    panelB.dispose();
    assert.equal(controllerProxy._isGenerating, true, '关闭非生成面板后生成态应保持');
    assert.equal(controllerProxy.abortController?.signal.aborted, false, '非生成面板的关闭不应触发 abort');
    assert.equal(controllerProxy.abortReason, undefined, '非生成面板的关闭不应设置 abortReason');

    // 关闭 assistantA 的面板，应触发停止生成
    panelA.dispose();
    assert.equal(controllerProxy.abortController?.signal.aborted, true, '生成面板的关闭应触发 abort');
    assert.equal(controllerProxy.abortReason, 'manual', '生成面板的关闭应设置 abortReason');
  } finally {
    if (originalCreatePanel) {
      (vscode.window as { createWebviewPanel: unknown }).createWebviewPanel = originalCreatePanel;
    } else {
      delete (vscode.window as { createWebviewPanel?: unknown }).createWebviewPanel;
    }
  }
});
