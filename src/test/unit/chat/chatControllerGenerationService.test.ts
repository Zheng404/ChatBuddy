/**
 * ChatGenerationService 单元测试。
 *
 * 覆盖错误消息解析、生成状态判断等纯函数/轻逻辑。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ChatGenerationService } from '../../../chatbuddy/chatControllerGenerationService';
import { resolveGenerationErrorMessage } from '../../../chatbuddy/chatControllerToolOrchestrator';

function makeStrings(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    generationStopped: 'Generation stopped by user.',
    requestTimeout: 'Request timed out.',
    networkError: 'Network error occurred.',
    authFailed: 'Authentication failed.',
    rateLimitExceeded: 'Rate limit exceeded.',
    unknownError: 'Unknown error.',
    ...overrides
  };
}

describe('resolveGenerationErrorMessage', () => {
  test('returns generationStopped for manual abort', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(new Error('ignored'), 'manual', strings);
    assert.equal(result, strings.generationStopped);
  });

  test('returns requestTimeout for timeout abort', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(new Error('ignored'), 'timeout', strings);
    assert.equal(result, strings.requestTimeout);
  });

  test('detects network error from message', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(new Error('Network error: connection refused'), undefined, strings);
    assert.equal(result, strings.networkError);
  });

  test('detects fetch error from message', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(new Error('fetch failed'), undefined, strings);
    assert.equal(result, strings.networkError);
  });

  test('detects 401 unauthorized error', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(new Error('Request failed: 401 Unauthorized'), undefined, strings);
    assert.equal(result, strings.authFailed);
  });

  test('detects rate limit from 429', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(new Error('429 Too Many Requests'), undefined, strings);
    assert.equal(result, strings.rateLimitExceeded);
  });

  test('detects rate limit from text', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(new Error('Rate limit exceeded, try later'), undefined, strings);
    assert.equal(result, strings.rateLimitExceeded);
  });

  test('detects timeout from error message', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(new Error('Connection timeout after 30s'), undefined, strings);
    assert.equal(result, strings.requestTimeout);
  });

  test('returns generic error message for unmatched Error', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(new Error('Something went wrong'), undefined, strings);
    assert.equal(result, 'Something went wrong');
  });

  test('falls back to unknownError for non-Error value', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(null, undefined, strings);
    assert.equal(result, strings.unknownError);
  });

  test('falls back to unknownError for string error', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage('raw string error', undefined, strings);
    assert.equal(result, strings.unknownError);
  });

  test('falls back to error.message when localized string missing', () => {
    const strings = { unknownError: 'Fallback' };
    const result = resolveGenerationErrorMessage(new Error('Custom error'), undefined, strings);
    assert.equal(result, 'Custom error');
  });

  test('prioritizes abortReason over error message', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(new Error('timeout in message'), 'manual', strings);
    assert.equal(result, strings.generationStopped);
  });

  test('returns unknownError for empty Error message', () => {
    const strings = makeStrings();
    const result = resolveGenerationErrorMessage(new Error(''), undefined, strings);
    assert.equal(result, strings.unknownError);
  });
});

// ─── ChatGenerationService.editMessage ─────────────────────────────

describe('ChatGenerationService.editMessage', () => {
  function makeService() {
    const assistant = {
      id: 'a1',
      name: 'A',
      isDeleted: false
    };
    const message = {
      id: 'm1',
      role: 'user',
      content: 'original',
      timestamp: 1,
      images: [{ base64: 'img', mimeType: 'image/png' }],
      files: [{ name: 'f.txt', content: 'file' }]
    };
    const session = {
      id: 's1',
      messages: [message]
    };
    const truncateCalls: Array<{ assistantId: string; sessionId: string; keepCount: number }> = [];
    const sendMessageCalls: Array<[string, Array<{ base64: string; mimeType: string }> | undefined, Array<{ name: string; content: string }> | undefined]> = [];
    const repository = {
      getSelectedAssistant: () => assistant,
      getSelectedSession: () => session,
      truncateSessionMessages: (assistantId: string, sessionId: string, keepCount: number) => {
        truncateCalls.push({ assistantId, sessionId, keepCount });
        return session;
      },
      editMessage: () => session,
      editMessageAndTruncateAfter: () => session
    };
    const service = new ChatGenerationService({
      repository: repository as any,
      providerClient: {} as any,
      toolOrchestrator: {} as any,
      getLocale: () => 'en',
      isGenerating: () => false,
      setIsGenerating: () => undefined,
      setGeneratingAssistantId: () => undefined,
      getAbortController: () => undefined,
      setAbortController: () => undefined,
      getAbortReason: () => undefined,
      setAbortReason: () => undefined,
      setStreamingEnabled: () => undefined,
      ensureSession: async () => undefined,
      getSessionTempParams: () => undefined,
      resolveEffectiveProviderConfig: () => ({ config: {} as any, meta: {} as any }),
      postMessage: () => undefined,
      postError: () => undefined,
      postState: () => undefined,
      postStreamDelta: () => undefined,
      scheduleStreamStatePost: () => undefined,
      flushScheduledStreamStatePost: () => undefined,
      confirmDangerousAction: () => Promise.resolve(true)
    });
    // 拦截 sendMessage，避免完整生成链路
    const originalSendMessage = service.sendMessage.bind(service);
    service.sendMessage = async (content, images, files) => {
      sendMessageCalls.push([content, images, files]);
    };
    return { service, truncateCalls, sendMessageCalls, originalSendMessage };
  }

  test('regenerating a user message removes the old message before sending, avoiding duplicate user messages', async () => {
    const { service, truncateCalls, sendMessageCalls } = makeService();
    await service.editMessage('m1', 'updated', true);
    assert.equal(truncateCalls.length, 1, '应截断到旧用户消息之前');
    assert.equal(truncateCalls[0].keepCount, 0, '应移除旧用户消息');
    assert.equal(sendMessageCalls.length, 1, '应调用 sendMessage 重新生成');
    assert.equal(sendMessageCalls[0][0], 'updated', '应使用新内容');
    assert.deepEqual(sendMessageCalls[0][1], [{ base64: 'img', mimeType: 'image/png' }], '应保留图片');
    assert.deepEqual(sendMessageCalls[0][2], [{ name: 'f.txt', content: 'file' }], '应保留文件');
  });
});

// ─── ChatGenerationService.buildFailoverChain ────────────────────────

describe('ChatGenerationService.buildFailoverChain', () => {
  function createService() {
    const sessionTempParamsBySession: Record<string, { temperature?: number; topP?: number; maxTokens?: number; presencePenalty?: number; frequencyPenalty?: number }> = {};
    const service = new ChatGenerationService({
      repository: {} as any,
      providerClient: {} as any,
      toolOrchestrator: {} as any,
      getLocale: () => 'en',
      isGenerating: () => false,
      setIsGenerating: () => undefined,
      setGeneratingAssistantId: () => undefined,
      getAbortController: () => undefined,
      setAbortController: () => undefined,
      getAbortReason: () => undefined,
      setAbortReason: () => undefined,
      setStreamingEnabled: () => undefined,
      ensureSession: async () => undefined,
      getSessionTempParams: (sessionId: string) => sessionTempParamsBySession[sessionId],
      resolveEffectiveProviderConfig: (_settings, assistant, sessionId) => ({
        config: {
          providerId: 'p1',
          providerKind: 'custom',
          providerName: 'P1',
          apiType: 'chat_completions',
          apiKey: '',
          baseUrl: '',
          modelId: 'temp',
          modelRef: 'p1:temp',
          modelLabel: 'Temp',
          temperature: sessionId ? sessionTempParamsBySession[sessionId]?.temperature ?? assistant.temperature : assistant.temperature,
          topP: assistant.topP,
          maxTokens: assistant.maxTokens,
          contextCount: assistant.contextCount,
          presencePenalty: assistant.presencePenalty,
          frequencyPenalty: assistant.frequencyPenalty,
          timeoutMs: 30000
        } as any,
        meta: { providerExists: true, providerEnabled: true, modelExists: true }
      }),
      postMessage: () => undefined,
      postError: () => undefined,
      postState: () => undefined,
      postStreamDelta: () => undefined,
      scheduleStreamStatePost: () => undefined,
      flushScheduledStreamStatePost: () => undefined,
      confirmDangerousAction: () => Promise.resolve(true)
    });
    return { service, sessionTempParamsBySession };
  }

  function createSettings() {
    return {
      providers: [
        {
          id: 'p1',
          name: 'Provider 1',
          enabled: true,
          apiType: 'chat_completions',
          kind: 'custom',
          apiKey: 'key1',
          baseUrl: 'http://p1',
          models: [{ id: 'main', name: 'Main', kind: 'chat', source: 'manual', capabilities: {} }]
        },
        {
          id: 'p2',
          name: 'Provider 2',
          enabled: true,
          apiType: 'chat_completions',
          kind: 'custom',
          apiKey: 'key2',
          baseUrl: 'http://p2',
          models: [{ id: 'backup', name: 'Backup', kind: 'chat', source: 'manual', capabilities: {} }]
        }
      ],
      temperature: 0.7,
      topP: 1,
      maxTokens: 1024,
      presencePenalty: 0,
      frequencyPenalty: 0,
      timeoutMs: 30000
    } as any;
  }

  function createAssistant() {
    return {
      id: 'a1',
      name: 'A',
      modelRef: 'p1:main',
      failoverModelRefs: ['p2:backup'],
      temperature: 0.7,
      topP: 1,
      maxTokens: 1024,
      contextCount: 8,
      presencePenalty: 0,
      frequencyPenalty: 0
    } as any;
  }

  test('uses session temp model as primary and applies temp params to failover models', () => {
    const { service, sessionTempParamsBySession } = createService();
    sessionTempParamsBySession.s1 = { temperature: 0.9 };
    const chain = (service as any).buildFailoverChain(createSettings(), createAssistant(), 's1', undefined);
    assert.equal(chain.length, 2);
    assert.equal(chain[0].config.modelRef, 'p1:temp', '主模型应使用临时模型');
    assert.equal(chain[0].config.temperature, 0.9, '主模型应使用临时温度');
    assert.equal(chain[1].config.modelRef, 'p2:backup', '备用模型应保持原 failover');
    assert.equal(chain[1].config.temperature, 0.9, '备用模型应叠加临时温度');
  });
});
