/**
 * ToolCallOrchestrator.executeToolRound 并行执行测试。
 *
 * 验证 T-06 改进：allowParallel=true 时多工具通过 Promise.allSettled 并发执行，
 * 总延迟接近单工具而非叠加；结果顺序与 toolCalls 一致；abort 语义与顺序执行一致。
 * executeToolRound 为 private，通过反射访问以精确覆盖并行分支。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { ToolCallOrchestrator } from '../../../chatbuddy/chatControllerToolOrchestrator';

interface ExecuteToolRoundResult {
  toolCallId: string;
  output: string;
}

type CallBoundToolFn = (settings: unknown, assistant: unknown, name: string, argsText: string, signal?: AbortSignal) => Promise<string>;

function createOrchestrator(callBoundTool: CallBoundToolFn) {
  return new ToolCallOrchestrator({
    repository: {} as never,
    providerClient: {} as never,
    mcpRuntime: { callBoundTool } as never,
    getLocale: () => 'en',
    getPendingToolContinuation: () => undefined,
    setPendingToolContinuation: () => undefined,
    isGenerating: () => false,
    setIsGenerating: () => undefined,
    getAbortController: () => undefined,
    setAbortController: () => undefined,
    getAbortReason: () => undefined,
    setAbortReason: () => undefined,
    stopGeneration: () => undefined,
    postError: () => undefined,
    postState: () => undefined,
    scheduleStreamStatePost: () => undefined,
    flushScheduledStreamStatePost: () => undefined
  });
}

function invokeExecuteToolRound(
  orchestrator: ToolCallOrchestrator,
  toolCalls: Array<{ id: string; name: string; argumentsText: string }>,
  localToolNames: Set<string>,
  signal: AbortSignal | undefined,
  allowParallel: boolean
): Promise<ExecuteToolRoundResult[]> {
  return (orchestrator as unknown as {
    executeToolRound(
      settings: unknown,
      assistant: unknown,
      toolCalls: Array<{ id: string; name: string; argumentsText: string }>,
      localToolNames: Set<string>,
      signal: AbortSignal | undefined,
      allowParallel: boolean
    ): Promise<ExecuteToolRoundResult[]>;
  }).executeToolRound({}, {}, toolCalls, localToolNames, signal, allowParallel);
}

const toolCalls = [
  { id: 'c1', name: 'search', argumentsText: '{}' },
  { id: 'c2', name: 'calc', argumentsText: '{}' }
];
const localToolNames = new Set(['search', 'calc']);

describe('executeToolRound 并行执行', () => {

  test('并行：多工具总延迟接近单工具，而非叠加', async () => {
    const orchestrator = createOrchestrator(async () => {
      await new Promise((r) => setTimeout(r, 60));
      return 'ok';
    });
    const start = Date.now();
    const results = await invokeExecuteToolRound(orchestrator, toolCalls, localToolNames, undefined, true);
    const elapsed = Date.now() - start;
    assert.equal(results.length, 2);
    assert.ok(elapsed < 110, `并行总延迟应接近单工具（60ms），实际 ${elapsed}ms`);
  });

  test('顺序（默认 allowParallel=false）：多工具延迟叠加', async () => {
    const orchestrator = createOrchestrator(async () => {
      await new Promise((r) => setTimeout(r, 60));
      return 'ok';
    });
    const start = Date.now();
    await invokeExecuteToolRound(orchestrator, toolCalls, localToolNames, undefined, false);
    const elapsed = Date.now() - start;
    assert.ok(elapsed >= 110, `顺序总延迟应叠加（120ms），实际 ${elapsed}ms`);
  });

  test('并行保持结果顺序与 toolCalls 一致（与完成顺序无关）', async () => {
    const orchestrator = createOrchestrator(async (_s, _a, name) => {
      // search 延迟更长（后完成），但结果顺序仍应按 toolCalls（search 在前）
      await new Promise((r) => setTimeout(r, name === 'search' ? 60 : 10));
      return `r-${name}`;
    });
    const results = await invokeExecuteToolRound(orchestrator, toolCalls, localToolNames, undefined, true);
    assert.equal(results[0].toolCallId, 'c1', 'search 应在前（按 toolCalls 顺序）');
    assert.equal(results[1].toolCallId, 'c2', 'calc 应在后');
    assert.equal(results[0].output, 'r-search');
    assert.equal(results[1].output, 'r-calc');
  });

  test('单工具时并行分支退化为顺序语义', async () => {
    const orchestrator = createOrchestrator(async () => {
      await new Promise((r) => setTimeout(r, 10));
      return 'single';
    });
    const single = [toolCalls[0]];
    const results = await invokeExecuteToolRound(orchestrator, single, localToolNames, undefined, true);
    assert.equal(results.length, 1);
    assert.equal(results[0].output, 'single');
  });

  test('并行中单个工具失败被捕获为错误输出，不影响其他工具', async () => {
    const orchestrator = createOrchestrator(async (_s, _a, name) => {
      if (name === 'calc') {
        await new Promise((r) => setTimeout(r, 10));
        throw new Error('calc failed');
      }
      await new Promise((r) => setTimeout(r, 50));
      return 'r-search';
    });
    const results = await invokeExecuteToolRound(orchestrator, toolCalls, localToolNames, undefined, true);
    assert.equal(results.length, 2);
    assert.equal(results[0].output, 'r-search');
    assert.ok(String(results[1].output).length > 0, '失败工具应有错误输出');
  });

  test('并行 abort 时向上抛出（与顺序语义一致）', async () => {
    const controller = new AbortController();
    controller.abort();
    const orchestrator = createOrchestrator(async () => {
      await new Promise((r) => setTimeout(r, 10));
      throw new Error('aborted');
    });
    await assert.rejects(
      invokeExecuteToolRound(orchestrator, toolCalls, localToolNames, controller.signal, true)
    );
  });
});
