/**
 * Gemini 原生 API 工具调用测试。
 *
 * 验证 T-04 激活的 Gemini 工具调用路径：
 * - 请求构建：tools → functionDeclarations（toGeminiBody）
 * - 响应解析：functionCall → toolCalls（parseGeminiChatResult）
 *
 * 现有 providerClientParsers.test.ts 仅覆盖 parseGeminiModels（模型列表），
 * 本测试补齐工具声明与工具响应解析的纯函数覆盖。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { toGeminiBody } from '../../../chatbuddy/providerClientRequestBuilders';
import { parseGeminiChatResult } from '../../../chatbuddy/providerClientParsers';
import type { ProviderConfig, ProviderToolDefinition } from '../../../chatbuddy/types';

const minimalConfig = { temperature: 0, topP: 0, maxTokens: 0 } as unknown as ProviderConfig;

// ─── 请求构建：tools → functionDeclarations ─────────────────────────

describe('Gemini 工具调用 — 请求构建', () => {
  test('tools 转换为 functionDeclarations', () => {
    const tools: ProviderToolDefinition[] = [
      { type: 'function', function: { name: 'search', description: 'Search the web', parameters: { type: 'object' } } },
      { type: 'function', function: { name: 'calc', description: '', parameters: {} } }
    ];
    const body = toGeminiBody([], minimalConfig, false, tools, []);
    const toolsField = body.tools as Array<{ functionDeclarations: Array<{ name: string; description: string; parameters: unknown }> }>;
    const decls = toolsField[0].functionDeclarations;
    assert.equal(decls.length, 2);
    assert.equal(decls[0].name, 'search');
    assert.equal(decls[0].description, 'Search the web');
    assert.equal(decls[1].name, 'calc');
    assert.equal(decls[1].description, '');
  });

  test('无 tools 时 body 不含 tools 字段', () => {
    const body = toGeminiBody([], minimalConfig, false, [], []);
    assert.equal('tools' in body, false);
  });
});

// ─── 响应解析：functionCall → toolCalls ─────────────────────────────

describe('Gemini 工具调用 — 响应解析', () => {
  test('functionCall 解析为 toolCalls', () => {
    const data = {
      candidates: [{
        content: {
          parts: [{ functionCall: { name: 'search', args: { q: 'hello' } } }]
        }
      }]
    };
    const result = parseGeminiChatResult(data);
    assert.equal(result.toolCalls?.length, 1);
    assert.equal(result.toolCalls![0].name, 'search');
    assert.equal(result.toolCalls![0].argumentsText, '{"q":"hello"}');
  });

  test('多 functionCall 全部解析', () => {
    const data = {
      candidates: [{
        content: {
          parts: [
            { functionCall: { name: 'a', args: { x: 1 } } },
            { functionCall: { name: 'b', args: {} } }
          ]
        }
      }]
    };
    const result = parseGeminiChatResult(data);
    assert.equal(result.toolCalls?.length, 2);
    assert.equal(result.toolCalls![0].name, 'a');
    assert.equal(result.toolCalls![1].name, 'b');
  });

  test('functionCall 无 args 时 argumentsText 为 {}', () => {
    const data = { candidates: [{ content: { parts: [{ functionCall: { name: 'noop' } }] } }] };
    const result = parseGeminiChatResult(data);
    assert.equal(result.toolCalls![0].argumentsText, '{}');
  });

  test('functionCall.args 为字符串时直接保留', () => {
    const data = { candidates: [{ content: { parts: [{ functionCall: { name: 'fn', args: '{"k":"v"}' } }] } }] };
    const result = parseGeminiChatResult(data);
    assert.equal(result.toolCalls![0].argumentsText, '{"k":"v"}');
  });

  test('纯文本响应无 toolCalls', () => {
    const data = { candidates: [{ content: { parts: [{ text: 'hello' }] } }] };
    const result = parseGeminiChatResult(data);
    assert.equal(result.text, 'hello');
    assert.equal(result.toolCalls?.length ?? 0, 0);
  });

  test('thought 部分归入 reasoning 而非 text', () => {
    const data = {
      candidates: [{
        content: {
          parts: [
            { thought: true, text: 'thinking...' },
            { text: 'answer' }
          ]
        }
      }]
    };
    const result = parseGeminiChatResult(data);
    assert.equal(result.text, 'answer');
    assert.equal(result.reasoning, 'thinking...');
  });

  test('无 parts 时返回空文本', () => {
    const data = { candidates: [{ content: {} }] };
    const result = parseGeminiChatResult(data);
    assert.equal(result.text, '');
    assert.equal(result.toolCalls?.length ?? 0, 0);
  });
});
