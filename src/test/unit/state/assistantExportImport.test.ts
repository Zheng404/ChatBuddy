/**
 * 助手导出/导入纯函数单元测试。
 *
 * 覆盖 buildAssistantExportFileName 与 parseAssistantExportFile：
 * 信封校验、字段归一化、导入实体标识重置（新 ID/时间戳/非删除/非置顶）。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildAssistantExportFileName,
  parseAssistantExportFile,
  toEditorPayload
} from '../../../chatbuddy/assistantEditorTypes';
import { DEFAULT_SETTINGS } from '../../../chatbuddy/stateSanitizers';
import { DEFAULT_GROUP_ID } from '../../../chatbuddy/constants';
import { makeAssistant } from '../../fixtures';

const GROUP_IDS = new Set([DEFAULT_GROUP_ID, 'group_custom']);
const NOW = 1_700_000_000_000;

function buildExportEnvelope(assistant: unknown): string {
  return JSON.stringify({
    schema: 'chatbuddy.assistant-export',
    version: 1,
    exportedAt: new Date().toISOString(),
    assistant
  });
}

// ─── buildAssistantExportFileName ───────────────────────────────────

describe('buildAssistantExportFileName', () => {
  test('sanitizes illegal file name characters', () => {
    const name = buildAssistantExportFileName('a/b\\c:d*e?f"g<h>i|j');
    assert.ok(name.startsWith('a-b-c-d-e-f-g-h-i-j-'));
    assert.ok(name.endsWith('.json'));
  });

  test('falls back to default segment for empty name', () => {
    const name = buildAssistantExportFileName('   ');
    assert.ok(name.startsWith('assistant-'));
    assert.ok(name.endsWith('.json'));
  });
});

// ─── parseAssistantExportFile ───────────────────────────────────────

describe('parseAssistantExportFile', () => {
  test('parses a valid export and resets entity identity', () => {
    const source = makeAssistant({
      id: 'assistant_source',
      name: 'My Bot',
      groupId: 'group_custom',
      sortOrder: 5,
      systemPrompt: 'Be nice.'
    });
    const parsed = parseAssistantExportFile(buildExportEnvelope(source), DEFAULT_SETTINGS, GROUP_IDS, NOW);

    assert.ok(parsed);
    assert.notEqual(parsed.id, 'assistant_source');
    assert.ok(parsed.id.startsWith('assistant_'));
    assert.equal(parsed.name, 'My Bot');
    assert.equal(parsed.groupId, 'group_custom');
    assert.equal(parsed.systemPrompt, 'Be nice.');
    // 导入为全新实体：sortOrder 重置为当前时间戳（位于活跃列表末尾）
    assert.equal(parsed.sortOrder, NOW);
    assert.equal(parsed.isDeleted, false);
    assert.equal(parsed.deletedAt, undefined);
    assert.equal(parsed.originalGroupId, undefined);
    assert.equal(parsed.createdAt, NOW);
    assert.equal(parsed.updatedAt, NOW);
    assert.equal(parsed.lastInteractedAt, NOW);
  });

  test('imports a soft-deleted source as a normal assistant', () => {
    const source = makeAssistant({ isDeleted: true, deletedAt: 123, groupId: 'group_custom' });
    const parsed = parseAssistantExportFile(buildExportEnvelope(source), DEFAULT_SETTINGS, GROUP_IDS, NOW);

    assert.ok(parsed);
    assert.equal(parsed.isDeleted, false);
    assert.equal(parsed.deletedAt, undefined);
    // 回收站分组不可写，导入后回退默认分组
    assert.equal(parsed.groupId, DEFAULT_GROUP_ID);
  });

  test('falls back to default group for unknown groupId', () => {
    const source = makeAssistant({ groupId: 'group_missing' });
    const parsed = parseAssistantExportFile(buildExportEnvelope(source), DEFAULT_SETTINGS, GROUP_IDS, NOW);

    assert.ok(parsed);
    assert.equal(parsed.groupId, DEFAULT_GROUP_ID);
  });

  test('returns undefined for invalid JSON', () => {
    assert.equal(parseAssistantExportFile('not-json{', DEFAULT_SETTINGS, GROUP_IDS, NOW), undefined);
  });

  test('returns undefined for wrong schema', () => {
    const content = JSON.stringify({ schema: 'chatbuddy.session-export', version: 1, assistant: makeAssistant() });
    assert.equal(parseAssistantExportFile(content, DEFAULT_SETTINGS, GROUP_IDS, NOW), undefined);
  });

  test('returns undefined for wrong version', () => {
    const content = JSON.stringify({ schema: 'chatbuddy.assistant-export', version: 2, assistant: makeAssistant() });
    assert.equal(parseAssistantExportFile(content, DEFAULT_SETTINGS, GROUP_IDS, NOW), undefined);
  });

  test('returns undefined when assistant payload is missing', () => {
    const content = JSON.stringify({ schema: 'chatbuddy.assistant-export', version: 1 });
    assert.equal(parseAssistantExportFile(content, DEFAULT_SETTINGS, GROUP_IDS, NOW), undefined);
  });
});

// ─── toEditorPayload ────────────────────────────────────────────────

describe('toEditorPayload', () => {
  test('maps only form fields and copies arrays', () => {
    const profile = makeAssistant({
      name: 'Bot',
      avatar: 'rocket',
      enabledMcpServerIds: ['m1'],
      failoverModelRefs: ['p1:m2']
    });
    const payload = toEditorPayload(profile);

    assert.equal(payload.name, 'Bot');
    assert.equal(payload.avatar, 'rocket');
    assert.deepEqual(payload.enabledMcpServerIds, ['m1']);
    assert.deepEqual(payload.failoverModelRefs, ['p1:m2']);
    // 数组必须是拷贝，避免表单编辑反向污染仓储状态
    assert.notEqual(payload.enabledMcpServerIds, profile.enabledMcpServerIds);
    assert.notEqual(payload.failoverModelRefs, profile.failoverModelRefs);
    // 实体字段不进入表单载荷
    assert.equal('id' in payload, false);
    assert.equal('createdAt' in payload, false);
    assert.equal('sortOrder' in payload, false);
    assert.equal('isDeleted' in payload, false);
  });

  test('normalizes optional fields to form-safe defaults', () => {
    const profile = makeAssistant({ avatar: undefined, failoverModelRefs: undefined });
    const payload = toEditorPayload(profile);

    assert.equal(payload.avatar, '');
    assert.deepEqual(payload.failoverModelRefs, []);
  });
});
