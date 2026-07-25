/**
 * assistantTreeCommands 单元测试。
 *
 * 覆盖 createAssistant 命令的创建方式选择分支（新建/从文件导入）。
 */
import { describe, test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as vscode from 'vscode';

import { registerAssistantTreeCommands } from '../../../extension/assistantTreeCommands';
import type { ExtensionContext } from '../../../extension/shared';

// ─── Helpers ────────────────────────────────────────────────────────

type CommandHandler = (...args: unknown[]) => unknown;

interface QuickPickItem {
  label: string;
  value: string;
  icon?: string;
}

function createMockContext(
  quickPickResult: QuickPickItem | undefined,
  calls: { openCreate: number; importIntoEditor: number }
): ExtensionContext {
  return {
    repository: {
      getTemplates: () => []
    } as unknown as ExtensionContext['repository'],
    assistantEditorPanelController: {
      openCreateAssistantEditor: () => {
        calls.openCreate += 1;
      },
      importAssistantIntoEditor: async () => {
        calls.importIntoEditor += 1;
      }
    } as unknown as ExtensionContext['assistantEditorPanelController'],
    sidebarViewProviders: {} as unknown as ExtensionContext['sidebarViewProviders'],
    vscodeServices: {
      modal: {
        showQuickPick: async () => quickPickResult,
        showConfirm: async () => undefined,
        showInput: async () => undefined
      }
    } as unknown as ExtensionContext['vscodeServices'],
    refreshAll: () => undefined,
    getRuntimeLocale: () => 'zh-CN',
    getRuntimeStrings: () => ({
      createAssistantChoiceTitle: 'How to create?',
      createAssistantChoiceFromTemplate: 'From Template',
      createAssistantChoiceNew: 'Create New',
      createAssistantChoiceImport: 'Import from File'
    })
  } as unknown as ExtensionContext;
}

// ─── VS Code stubs ──────────────────────────────────────────────────

const registeredCommands = new Map<string, CommandHandler>();
const originalRegisterCommand = (vscode.commands as unknown as Record<string, unknown>).registerCommand;

function setupVscodeStubs() {
  registeredCommands.clear();
  (vscode.commands as unknown as { registerCommand: (cmd: string, handler: CommandHandler) => { dispose: () => void } }).registerCommand = (command, handler) => {
    registeredCommands.set(command, handler);
    return { dispose: () => undefined };
  };
}

function restoreVscodeStubs() {
  (vscode.commands as unknown as { registerCommand: unknown }).registerCommand = originalRegisterCommand;
}

// ─── createAssistant ────────────────────────────────────────────────

describe('createAssistant', () => {
  beforeEach(setupVscodeStubs);
  afterEach(restoreVscodeStubs);

  test('import choice opens create editor and triggers import flow', async () => {
    const calls = { openCreate: 0, importIntoEditor: 0 };
    const ctx = createMockContext({ label: 'Import from File', value: 'import' }, calls);

    registerAssistantTreeCommands(ctx);
    const handler = registeredCommands.get('chatbuddy.createAssistant')!;
    await handler();

    assert.equal(calls.openCreate, 1);
    assert.equal(calls.importIntoEditor, 1);
  });

  test('new choice only opens create editor', async () => {
    const calls = { openCreate: 0, importIntoEditor: 0 };
    const ctx = createMockContext({ label: 'Create New', value: 'new' }, calls);

    registerAssistantTreeCommands(ctx);
    const handler = registeredCommands.get('chatbuddy.createAssistant')!;
    await handler();

    assert.equal(calls.openCreate, 1);
    assert.equal(calls.importIntoEditor, 0);
  });

  test('does nothing when picker is cancelled', async () => {
    const calls = { openCreate: 0, importIntoEditor: 0 };
    const ctx = createMockContext(undefined, calls);

    registerAssistantTreeCommands(ctx);
    const handler = registeredCommands.get('chatbuddy.createAssistant')!;
    await handler();

    assert.equal(calls.openCreate, 0);
    assert.equal(calls.importIntoEditor, 0);
  });
});
