/**
 * CompassSessionStore LRU 淘汰安全性专项回归测试。
 *
 * 背景（P0 数据丢失修复）：内存中的会话消息由容量 50 的 LRU 缓存持有。
 * 旧实现中，会话被 LRU 淘汰后：
 *   1. persist() 会对所有会话执行全量重写，被淘汰会话以空数组覆盖磁盘文件（消息被清空）；
 *   2. ensureSessionMessages 对被淘汰会话直接返回空数组，getSessionDetail 返回 0 条消息，
 *      后续的编辑/截断/重命名等操作会基于不完整数据写回磁盘；
 *   3. 搜索索引仅覆盖仍驻留内存的会话，被淘汰会话的搜索结果被静默遗漏。
 *
 * 修复方案：
 *   - LRU 增加淘汰守卫，脏会话（未持久化变更）不允许被淘汰；
 *   - ensureSessionMessages 对被淘汰的干净会话从磁盘同步惰性重载；
 *   - persist() 跳过无变更的干净会话，全量重写路径强制使用完整消息；
 *   - load() 基于完整消息集构建搜索索引。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';

import { CompassSessionStore } from '../../../chatbuddy/compassStorage/sessionStore';
import { createCompassPaths, CompassPaths } from '../../../chatbuddy/compassStorage/paths';
import type { ChatMessage, ChatSessionDetail } from '../../../chatbuddy/types';

// ── Helpers ──────────────────────────────────────────────────────────────

/** 与生产实现保持一致：内存中最多驻留 50 个会话 */
const LRU_CAPACITY = 50;
const SESSION_COUNT = LRU_CAPACITY + 5;

function makeMessage(role: 'user' | 'assistant', content: string, id?: string): ChatMessage {
  return {
    id: id ?? `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    content,
    timestamp: Date.now(),
  };
}

function makeSession(assistantId: string, sessionId: string, messages: ChatMessage[], updatedAt: number): ChatSessionDetail {
  return {
    id: sessionId,
    assistantId,
    title: 'Test Session',
    titleSource: 'default',
    createdAt: updatedAt,
    updatedAt,
    messages,
  };
}

async function createTmpPaths(): Promise<{ paths: CompassPaths; cleanup: () => void }> {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sessionstore-lru-test-'));
  const paths = createCompassPaths(tmpDir);
  await fs.promises.mkdir(paths.sessionsPath, { recursive: true });
  return {
    paths,
    cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true }),
  };
}

function countMessagesOnDisk(paths: CompassPaths, assistantId: string, sessionId: string): number {
  const filePath = path.join(paths.sessionsPath, assistantId, `${sessionId}.jsonl`);
  const content = fs.readFileSync(filePath, 'utf-8');
  return content.split(/\r?\n/).filter((line) => line.trim().length > 0).length;
}

/** 创建 SESSION_COUNT 个会话（updatedAt 严格递增）并持久化，再以新 store 重新加载 */
async function createLoadedStore(paths: CompassPaths, assistantId = 'asst'): Promise<CompassSessionStore> {
  const seed = new CompassSessionStore();
  for (let i = 1; i <= SESSION_COUNT; i++) {
    const session = makeSession(
      assistantId,
      `sess-${i}`,
      [
        makeMessage('user', `uniquekw${i} 问题 ${i}`, `m-${i}-a`),
        makeMessage('assistant', `回答 ${i}`, `m-${i}-b`),
      ],
      1000 + i
    );
    seed.insertSession(session);
  }
  await seed.persist(paths);

  const store = new CompassSessionStore();
  await store.load(paths);
  return store;
}

// ── Tests ────────────────────────────────────────────────────────────────

void test('LRU 安全性 — persist 不会清空被淘汰的干净会话（超过内存上限）', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    const store = await createLoadedStore(paths);

    // 触发一次任意变更后 persist：旧实现会对全部 55 个会话全量重写，
    // 被淘汰的 5 个会话（sess-1..sess-5）会以空数组覆盖磁盘文件
    store.insertSession(makeSession('asst', 'sess-trigger', [makeMessage('user', 'trigger')], Date.now()));
    await store.persist(paths);

    for (let i = 1; i <= SESSION_COUNT; i++) {
      assert.equal(
        countMessagesOnDisk(paths, 'asst', `sess-${i}`),
        2,
        `sess-${i} 持久化后磁盘消息数应仍为 2`
      );
    }
  } finally {
    cleanup();
  }
});

void test('LRU 安全性 — 无变更的 persist 不重写任何会话文件', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    const store = await createLoadedStore(paths);

    const filePath = path.join(paths.sessionsPath, 'asst', 'sess-1.jsonl');
    const before = fs.readFileSync(filePath, 'utf-8');

    // 无任何变更直接 persist（旧实现会清空被淘汰的 sess-1）
    await store.persist(paths);

    assert.equal(fs.readFileSync(filePath, 'utf-8'), before, '干净会话文件内容不应变化');
    assert.equal(countMessagesOnDisk(paths, 'asst', 'sess-1'), 2);
  } finally {
    cleanup();
  }
});

void test('LRU 安全性 — getSessionDetail 对被淘汰会话惰性重载完整消息', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    const store = await createLoadedStore(paths);

    // sess-1 是最早更新的会话，必然已被 LRU 淘汰
    const detail = await store.getSessionDetail('asst', 'sess-1');
    assert.ok(detail, '会话应存在');
    assert.equal(detail.messages.length, 2, '被淘汰会话应惰性重载出完整消息');
    assert.equal(detail.messages[0].content, 'uniquekw1 问题 1');
    assert.equal(detail.messages[1].content, '回答 1');
  } finally {
    cleanup();
  }
});

void test('LRU 安全性 — appendMessage 到被淘汰会话后持久化不丢历史消息', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    const store = await createLoadedStore(paths);

    const appended = await store.appendMessage('asst', 'sess-1', makeMessage('user', '追加的问题', 'm-1-c'), Date.now());
    assert.equal(appended, true);
    await store.persist(paths);

    assert.equal(countMessagesOnDisk(paths, 'asst', 'sess-1'), 3, '磁盘应包含 2 条历史消息 + 1 条新消息');

    const verifier = new CompassSessionStore();
    await verifier.load(paths);
    const detail = await verifier.getSessionDetail('asst', 'sess-1');
    assert.deepEqual(
      detail?.messages.map((m) => m.id),
      ['m-1-a', 'm-1-b', 'm-1-c']
    );
  } finally {
    cleanup();
  }
});

void test('LRU 安全性 — renameSession 被淘汰会话后持久化不清空消息', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    const store = await createLoadedStore(paths);

    // renameSession 不触碰消息数组，但会标记 pendingRewrites 触发全量重写
    const renamed = store.renameSession('asst', 'sess-1', '新标题', 'custom', Date.now());
    assert.equal(renamed, true);
    await store.persist(paths);

    assert.equal(countMessagesOnDisk(paths, 'asst', 'sess-1'), 2, '重命名后磁盘消息不应丢失');
  } finally {
    cleanup();
  }
});

void test('LRU 安全性 — 脏会话受淘汰守卫保护，超容量也不丢失未持久化消息', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    const store = new CompassSessionStore();

    // 创建超过容量上限的新会话（全部处于未持久化的脏状态）
    for (let i = 1; i <= SESSION_COUNT; i++) {
      store.insertSession(makeSession('asst', `dirty-${i}`, [makeMessage('user', `脏数据 ${i}`, `d-${i}`)], 1000 + i));
    }

    // 所有脏会话必须保持完整可读（淘汰守卫禁止淘汰未持久化会话）
    for (let i = 1; i <= SESSION_COUNT; i++) {
      const detail = await store.getSessionDetail('asst', `dirty-${i}`);
      assert.equal(detail?.messages.length, 1, `dirty-${i} 未持久化消息不应被淘汰`);
      assert.equal(detail?.messages[0].id, `d-${i}`);
    }

    await store.persist(paths);
    for (let i = 1; i <= SESSION_COUNT; i++) {
      assert.equal(countMessagesOnDisk(paths, 'asst', `dirty-${i}`), 1);
    }
  } finally {
    cleanup();
  }
});

void test('LRU 安全性 — 搜索索引覆盖被淘汰的会话', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    const store = await createLoadedStore(paths);

    // sess-1 已被 LRU 淘汰，但其内容必须可被搜索到
    const hits = await store.searchSessionIdsByContent('asst', 'uniquekw1');
    assert.deepEqual(hits, ['sess-1'], '被淘汰会话的倒排索引搜索结果不应遗漏');

    // 单字符关键词走 fallback 线性扫描路径，同样需要覆盖被淘汰会话
    const fallbackHits = await store.searchSessionIdsByContent('asst', '问');
    assert.ok(fallbackHits.includes('sess-1'), 'fallback 搜索不应遗漏被淘汰会话');
    assert.equal(fallbackHits.length, SESSION_COUNT);
  } finally {
    cleanup();
  }
});

void test('LRU 安全性 — 被淘汰会话的消息编辑基于完整数据写回', async () => {
  const { paths, cleanup } = await createTmpPaths();
  try {
    const store = await createLoadedStore(paths);

    // 编辑被淘汰会话中的消息（旧实现会在空数组上操作并写回，清空历史消息）
    const edited = await store.updateMessage('asst', 'sess-1', 'm-1-b', '编辑后的回答', Date.now());
    assert.equal(edited, true);
    await store.persist(paths);

    const verifier = new CompassSessionStore();
    await verifier.load(paths);
    const detail = await verifier.getSessionDetail('asst', 'sess-1');
    assert.deepEqual(
      detail?.messages.map((m) => [m.id, m.content]),
      [
        ['m-1-a', 'uniquekw1 问题 1'],
        ['m-1-b', '编辑后的回答'],
      ]
    );
  } finally {
    cleanup();
  }
});
