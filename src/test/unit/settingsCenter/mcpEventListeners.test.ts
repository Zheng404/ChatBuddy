/**
 * MCP 设置中心事件监听生成测试。
 *
 * 重点验证事件委托通过 closest 查找 data-mcp-action，
 * 避免点击按钮内部子元素时 target 不是按钮本身导致按钮无响应。
 */
import assert from 'node:assert';
import { describe, it } from 'node:test';
import { getMcpJs } from '../../../chatbuddy/settingsCenterJs/eventListeners/mcp';

describe('MCP event listeners', () => {
  it('uses closest to resolve data-mcp-action for click delegation', () => {
    const js = getMcpJs();
    assert.ok(js.includes("target.closest('[data-mcp-action]')"), 'should use closest for data-mcp-action');
    assert.ok(!js.includes("target.getAttribute('data-mcp-action')"), 'should not read data-mcp-action directly from event target');
  });
});
