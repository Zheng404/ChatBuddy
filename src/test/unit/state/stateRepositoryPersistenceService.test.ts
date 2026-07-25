import test from 'node:test';
import assert from 'node:assert/strict';

import { createInitialState } from '../../../chatbuddy/stateSanitizers';
import { StatePersistenceService } from '../../../chatbuddy/stateRepositoryPersistenceService';
import type { PersistedStateLite } from '../../../chatbuddy/types';

test('persist can recover after a failed persist attempt', async () => {
  let state: PersistedStateLite = createInitialState();
  let persistedState: PersistedStateLite | undefined;
  let writeStateLiteCalls = 0;
  let flushCalls = 0;

  const storage = {
    readStateLite: () => undefined,
    writeStateLite: (nextState: PersistedStateLite) => {
      persistedState = nextState;
      writeStateLiteCalls += 1;
    },
    readProviderApiKeys: () => ({}),
    writeProviderApiKeys: () => undefined,
    flush: async () => {
      flushCalls += 1;
      if (flushCalls === 1) {
        throw new Error('flush failed once');
      }
    },
    getStateCorePath: () => undefined
  };

  const persistence = new StatePersistenceService({
    storage: storage as unknown as ConstructorParameters<typeof StatePersistenceService>[0]['storage'],
    storageReady: () => true,
    getState: () => state,
    setState: (next) => {
      state = next;
    },
    getProviderApiKeys: () => ({}),
    setProviderApiKeys: () => undefined,
    bumpVersion: () => undefined,
    getLanguage: () => 'en',
    showWarningMessage: () => Promise.resolve(undefined)
  });

  (persistence as unknown as { persistMaxRetries: number }).persistMaxRetries = 0;
  (persistence as unknown as { persistRetryDelayMs: number }).persistRetryDelayMs = 1;

  await assert.rejects(persistence.persist(), /flush failed once/);
  await persistence.persist();

  assert.equal(flushCalls, 2);
  assert.equal(writeStateLiteCalls, 2);
  assert.ok(persistedState);
});

test('persist retries transient flush failure without rejecting', async () => {
  let state: PersistedStateLite = createInitialState();
  let flushCalls = 0;

  const storage = {
    readStateLite: () => undefined,
    writeStateLite: () => undefined,
    readProviderApiKeys: () => ({}),
    writeProviderApiKeys: () => undefined,
    flush: async () => {
      flushCalls += 1;
      if (flushCalls === 1) {
        throw new Error('transient flush failure');
      }
    },
    getStateCorePath: () => undefined
  };

  const persistence = new StatePersistenceService({
    storage: storage as unknown as ConstructorParameters<typeof StatePersistenceService>[0]['storage'],
    storageReady: () => true,
    getState: () => state,
    setState: (next) => {
      state = next;
    },
    getProviderApiKeys: () => ({}),
    setProviderApiKeys: () => undefined,
    bumpVersion: () => undefined,
    getLanguage: () => 'en',
    showWarningMessage: () => Promise.resolve(undefined)
  });

  (persistence as unknown as { persistMaxRetries: number }).persistMaxRetries = 2;
  (persistence as unknown as { persistRetryDelayMs: number }).persistRetryDelayMs = 1;

  // 首次 flush 失败但重试成功：persist 应正常 resolve，且 flush 被调用两次
  await persistence.persist();
  assert.equal(flushCalls, 2, '瞬态失败应触发一次重试后成功');
});
