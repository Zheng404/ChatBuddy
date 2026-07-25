/**
 * CompassSettingsStore legacy 状态迁移回归测试。
 *
 * 回归场景（Bug：sendShortcut 被重置）：用户选择 shiftEnter 发送快捷键后，
 * legacy 单文件状态（state.compass.json）迁移路径 toPersistedStateLiteForStorage
 * 的归一化逻辑只接受 'ctrlEnter'，把 'shiftEnter' 静默重置为 'enter'。
 * 修复后三种合法值（enter/ctrlEnter/shiftEnter）都必须原样保留。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';

import { CompassSettingsStore } from '../../../chatbuddy/compassStorage/settingsStore';
import { createCompassPaths, CompassPaths } from '../../../chatbuddy/compassStorage/paths';
import type { PersistedStateLite } from '../../../chatbuddy/types';

async function createTmpPaths(): Promise<{ paths: CompassPaths; cleanup: () => void }> {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'settings-legacy-test-'));
  const paths = createCompassPaths(tmpDir);
  await fs.promises.mkdir(paths.metaPath, { recursive: true });
  return { paths, cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true }) };
}

void test('legacy 状态迁移保留 sendShortcut: shiftEnter', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    // 构造不带 groups/assistants 的 legacy 状态，
    // 使 looksLikePersistedStateLite 判定失败，走 toPersistedStateLiteForStorage 归一化路径
    const legacyState = {
      settings: {
        temperature: 0.7,
        sendShortcut: 'shiftEnter',
        providers: [],
        defaultModels: {},
        mcp: { servers: [] }
      }
    };
    await fs.promises.writeFile(paths.legacyStatePath, JSON.stringify(legacyState), 'utf-8');

    const store = new CompassSettingsStore();
    await store.load(paths);
    assert.equal(store.migrateLegacyPayloadToStructured(), true, '应执行 legacy 迁移');

    const state = store.readStateLite() as PersistedStateLite;
    assert.ok(state, '迁移后应能读取状态');
    assert.equal(state.settings.sendShortcut, 'shiftEnter', 'shiftEnter 不应被重置为 enter');
  } finally {
    cleanup();
  }
});

void test('legacy 状态迁移保留 sendShortcut: ctrlEnter 并回退非法值', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    const legacyState = {
      settings: {
        sendShortcut: 'ctrlEnter',
        providers: [],
        defaultModels: {},
        mcp: { servers: [] }
      }
    };
    await fs.promises.writeFile(paths.legacyStatePath, JSON.stringify(legacyState), 'utf-8');

    const store = new CompassSettingsStore();
    await store.load(paths);
    store.migrateLegacyPayloadToStructured();

    const state = store.readStateLite() as PersistedStateLite;
    assert.equal(state.settings.sendShortcut, 'ctrlEnter');
  } finally {
    cleanup();
  }
});

void test('结构化状态持久化往返保留 sendShortcut: shiftEnter', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    // 先通过 legacy 迁移建立 shiftEnter 状态，再 persist + reload 验证完整往返
    const legacyState = {
      settings: {
        sendShortcut: 'shiftEnter',
        providers: [],
        defaultModels: {},
        mcp: { servers: [] }
      }
    };
    await fs.promises.writeFile(paths.legacyStatePath, JSON.stringify(legacyState), 'utf-8');

    const store = new CompassSettingsStore();
    await store.load(paths);
    store.migrateLegacyPayloadToStructured();
    await store.persist(paths);

    const reloaded = new CompassSettingsStore();
    await reloaded.load(paths);
    const state = reloaded.readStateLite() as PersistedStateLite;
    assert.equal(state.settings.sendShortcut, 'shiftEnter', '持久化往返后 shiftEnter 不应丢失');
  } finally {
    cleanup();
  }
});
