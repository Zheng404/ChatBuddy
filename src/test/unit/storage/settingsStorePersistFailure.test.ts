/**
 * CompassSettingsStore.persist 写失败行为回归测试。
 *
 * 修复「重试机制被架空」：旧实现中 persist 内部捕获写错误仅记日志，
 * 上层 StatePersistenceService 的 executeWithRetry 永远收不到 rejection，
 * 重试从未真正执行。修复后 persist 在任一写入阶段失败时抛出错误（保留 dirty），
 * 上层可感知失败并触发重试。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';

import { CompassSettingsStore } from '../../../chatbuddy/compassStorage/settingsStore';
import { createCompassPaths, CompassPaths } from '../../../chatbuddy/compassStorage/paths';
import type { StructuredStateDocument } from '../../../chatbuddy/compassStorage/types';
import { DEFAULT_SETTINGS } from '../../../chatbuddy/stateSanitizers';
import { createEmptyDefaultModels } from '../../../chatbuddy/modelCatalog';

function buildStructuredDocument(): StructuredStateDocument {
  return {
    core: {
      groups: [{ id: 'default', name: 'Default', kind: 'default', createdAt: 1, updatedAt: 1 }],
      assistants: [],
    },
    ui: {
      selectedAssistantId: undefined,
      selectedSessionIdByAssistant: {},
      sessionPanelCollapsed: false,
      collapsedGroupIds: [],
    },
    settingsGeneral: { ...DEFAULT_SETTINGS },
    settingsModelConfig: { providers: [] },
    settingsDefaultModels: { defaultModels: createEmptyDefaultModels() },
    settingsMcp: { mcp: { servers: [], groups: [], maxToolRounds: 8 } },
  };
}

async function createTmpPaths(): Promise<{ paths: CompassPaths; tmpDir: string; cleanup: () => void }> {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'settings-persist-fail-test-'));
  const paths = createCompassPaths(tmpDir);
  await fs.promises.mkdir(paths.metaPath, { recursive: true });
  return { paths, tmpDir, cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true }) };
}

void test('persist 结构化文件写入失败时抛出错误并保留 dirty', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    // 注入故障：将 state.core.json 预创建为目录，使 writeJsonAtomic 无法写入
    await fs.promises.mkdir(paths.stateCorePath, { recursive: true });

    const store = new CompassSettingsStore();
    store.setStructuredStateDocument(buildStructuredDocument());

    await assert.rejects(
      store.persist(paths),
      /Failed to persist structured state files/,
      '结构化文件写入失败必须抛出错误（供上层重试感知）'
    );
    assert.equal(store.isDirty(), true, '写失败后应保留 dirty 以便下次重试');
  } finally {
    cleanup();
  }
});

void test('persist 恢复正常后再次写入成功并清除 dirty', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    await fs.promises.mkdir(paths.stateCorePath, { recursive: true });

    const store = new CompassSettingsStore();
    store.setStructuredStateDocument(buildStructuredDocument());

    await assert.rejects(store.persist(paths), /Failed to persist/);

    // 移除故障注入后重试：应成功并清除 dirty（模拟 executeWithRetry 重试成功）
    await fs.promises.rmdir(paths.stateCorePath);
    await store.persist(paths);
    assert.equal(store.isDirty(), false, '重试成功后应清除 dirty');

    // 验证文件确实写入
    const written = JSON.parse(await fs.promises.readFile(paths.stateCorePath, 'utf-8'));
    assert.equal(written.groups[0].id, 'default');
  } finally {
    cleanup();
  }
});
