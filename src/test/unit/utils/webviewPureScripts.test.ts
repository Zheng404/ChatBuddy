/**
 * webviewPureScripts 单元测试。
 *
 * WebView 前端脚本以字符串模板为单一数据源，此处通过 node:vm 直接评估注入脚本，
 * 验证 messageDigest / cloneMcpServers / cloneMcpGroups / mcpServersSignature / mcpGroupsSignature
 * 的行为与边界条件（与 html.test.ts 的前后端一致性测试同一模式）。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as vm from 'node:vm';

import { getMessageDigestScript, getMcpSignatureScripts } from '../../../chatbuddy/webviewPureScripts';

function evalInContext(script: string): Record<string, unknown> {
  const sandbox: Record<string, unknown> = {};
  vm.createContext(sandbox);
  vm.runInContext(script, sandbox);
  return sandbox;
}

/** vm 跨域对象的原型链与当前域不同，deepEqual 前需序列化回当前域 */
function toLocal<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

type MessageDigestFn = (message: unknown) => string;
type CloneFn = (items: unknown) => Array<Record<string, unknown>>;
type SignatureFn = (items: unknown) => string;

// ─── messageDigest ──────────────────────────────────────────────────

describe('messageDigest', () => {
  const { messageDigest } = evalInContext(getMessageDigestScript()) as { messageDigest: MessageDigestFn };

  test('空消息返回空字符串', () => {
    assert.equal(messageDigest(undefined), '');
    assert.equal(messageDigest(null), '');
  });

  test('摘要包含 id/role/内容长度/尾部内容/时间戳/模型', () => {
    const digest = messageDigest({
      id: 'm1',
      role: 'assistant',
      content: 'hello world',
      timestamp: 123,
      model: 'gpt-4o'
    });
    const parts = digest.split('~');
    assert.equal(parts[0], 'm1');
    assert.equal(parts[1], 'assistant');
    assert.equal(parts[2], '11');
    assert.equal(parts[3], 'hello world');
    assert.equal(parts[6], '123');
    assert.equal(parts[7], 'gpt-4o');
  });

  test('内容变化改变摘要（diff 检测有效性）', () => {
    const base = { id: 'm1', role: 'assistant', content: 'aaa', timestamp: 1 };
    const changed = { ...base, content: 'aab' };
    assert.notEqual(messageDigest(base), messageDigest(changed));
  });

  test('尾部切片只取后 80 字符', () => {
    const long = 'x'.repeat(200);
    const digest = messageDigest({ id: 'm1', role: 'user', content: long, timestamp: 1 });
    const parts = digest.split('~');
    assert.equal(parts[2], '200');
    assert.equal(parts[3].length, 80);
  });

  test('图片/文件/工具调用参与摘要', () => {
    const withExtras = messageDigest({
      id: 'm1',
      role: 'assistant',
      content: 'x',
      timestamp: 1,
      images: [{ base64: 'a', mimeType: 'image/png' }, { base64: 'b', mimeType: 'image/png' }],
      files: [{ name: 'a.ts', content: '1' }],
      toolRounds: [{ calls: [{ name: 'read' }, { name: 'write' }] }]
    });
    const parts = withExtras.split('~');
    assert.equal(parts[8], '2', 'imagesDigest 应包含图片数量');
    assert.equal(parts[9], '1:a.ts', 'filesDigest 应包含文件数量与名称');
    assert.equal(parts[10], '1:2|read,write', 'toolRoundsDigest 应包含调用数与工具名');
  });
});

// ─── cloneMcpServers / cloneMcpGroups / signatures ──────────────────

describe('cloneMcpServers / cloneMcpGroups', () => {
  const sandbox = evalInContext(getMcpSignatureScripts()) as {
    cloneMcpServers: CloneFn;
    cloneMcpGroups: CloneFn;
    mcpServersSignature: SignatureFn;
    mcpGroupsSignature: SignatureFn;
  };

  test('非数组输入返回空数组', () => {
    assert.deepEqual(toLocal(sandbox.cloneMcpServers(undefined)), []);
    assert.deepEqual(toLocal(sandbox.cloneMcpServers(null)), []);
    assert.deepEqual(toLocal(sandbox.cloneMcpGroups('x')), []);
  });

  test('cloneMcpServers 归一化字段与默认值', () => {
    const [server] = sandbox.cloneMcpServers([{ id: 's1', name: 'test' }]);
    assert.equal(server.id, 's1');
    assert.equal(server.enabled, true, 'enabled 缺省应为 true');
    assert.equal(server.transport, 'stdio', 'transport 缺省应为 stdio');
    assert.equal(server.timeoutMs, 30000, 'timeoutMs 缺省应为 30000');
    assert.deepEqual(toLocal(server.args), []);
  });

  test('cloneMcpServers 保留合法 transport 并拒绝非法值', () => {
    const [sse] = sandbox.cloneMcpServers([{ id: 's1', transport: 'sse' }]);
    const [http] = sandbox.cloneMcpServers([{ id: 's2', transport: 'streamableHttp' }]);
    const [bad] = sandbox.cloneMcpServers([{ id: 's3', transport: 'websocket' }]);
    assert.equal(sse.transport, 'sse');
    assert.equal(http.transport, 'streamableHttp');
    assert.equal(bad.transport, 'stdio');
  });

  test('enabled: false 被保留', () => {
    const [server] = sandbox.cloneMcpServers([{ id: 's1', enabled: false }]);
    const [group] = sandbox.cloneMcpGroups([{ id: 'g1', enabled: false }]);
    assert.equal(server.enabled, false);
    assert.equal(group.enabled, false);
  });

  test('签名对顺序敏感、对内容一致稳定', () => {
    const a = [{ id: 's1', name: 'a' }, { id: 's2', name: 'b' }];
    const sig1 = sandbox.mcpServersSignature(a);
    const sig2 = sandbox.mcpServersSignature(a);
    assert.equal(sig1, sig2, '相同内容签名必须稳定');
    const sig3 = sandbox.mcpServersSignature([{ id: 's1', name: 'changed' }, { id: 's2', name: 'b' }]);
    assert.notEqual(sig1, sig3, '内容变化签名必须变化');
  });

  test('mcpGroupsSignature 稳定性与变化检测', () => {
    const groups = [{ id: 'g1', name: 'group' }];
    assert.equal(sandbox.mcpGroupsSignature(groups), sandbox.mcpGroupsSignature(groups));
    assert.notEqual(sandbox.mcpGroupsSignature(groups), sandbox.mcpGroupsSignature([{ id: 'g1', name: 'other' }]));
  });

  test('env/headers 键值对被归一化为字符串', () => {
    const [server] = sandbox.cloneMcpServers([
      { id: 's1', env: [{ key: 'A', value: 1 }], headers: [{ key: 'H' }] }
    ]);
    assert.deepEqual(toLocal(server.env), [{ key: 'A', value: '1' }]);
    assert.deepEqual(toLocal(server.headers), [{ key: 'H', value: '' }]);
  });
});
