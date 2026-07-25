/**
 * WebView 前端纯函数脚本（单一数据源）。
 *
 * 以字符串模板形式导出并注入各 WebView 使用。
 * 单元测试通过 node:vm 直接评估脚本验证行为（见 test/unit/utils/webviewPureScripts.test.ts），
 * 与 getHtmlEscaperScript（utils/html.ts）模式一致。
 */

/**
 * 聊天消息摘要函数：用于 diff 渲染签名与消息 HTML 缓存键。
 * 注入位置：webviewChatScriptUi.ts（getChatUiScript）。
 */
export function getMessageDigestScript(): string {
  return `
      function messageDigest(message) {
        if (!message) {
          return '';
        }
        const content = String(message.content || '');
        const reasoning = String(message.reasoning || '');
        const toolRoundsDigest = Array.isArray(message.toolRounds)
          ? String(message.toolRounds.length) + ':' + message.toolRounds.map(function(r) {
              return String((r.calls || []).length) + '|' + (r.calls || []).map(function(c) { return c.name || ''; }).join(',');
            }).join(';')
          : '';
        const imagesDigest = Array.isArray(message.images)
          ? String(message.images.length)
          : '';
        const filesDigest = Array.isArray(message.files)
          ? String(message.files.length) + ':' + message.files.map(function(f) { return f.name || ''; }).join(',')
          : '';
        return [
          String(message.id || ''),
          String(message.role || ''),
          String(content.length),
          content.slice(-80),
          String(reasoning.length),
          reasoning.slice(-80),
          String(message.timestamp || ''),
          String(message.model || ''),
          imagesDigest,
          filesDigest,
          toolRoundsDigest
        ].join('~');
      }
  `;
}

/**
 * MCP 服务器/分组的克隆与签名函数（设置中心状态同步）。
 * 注入位置：settingsCenterJs/mcp.ts（getMcpJs）。
 */
export function getMcpSignatureScripts(): string {
  return `
      function cloneMcpServers(items) {
        return (Array.isArray(items) ? items : []).map((server) => ({
          id: String(server.id || ''),
          name: String(server.name || ''),
          enabled: server.enabled !== false,
          transport: server.transport === 'streamableHttp' || server.transport === 'sse' ? server.transport : 'stdio',
          command: String(server.command || ''),
          args: Array.isArray(server.args) ? server.args.slice() : [],
          cwd: String(server.cwd || ''),
          env: Array.isArray(server.env) ? server.env.map((e) => ({ key: String(e.key || ''), value: String(e.value || '') })) : [],
          url: String(server.url || ''),
          headers: Array.isArray(server.headers) ? server.headers.map((h) => ({ key: String(h.key || ''), value: String(h.value || '') })) : [],
          timeoutMs: typeof server.timeoutMs === 'number' ? server.timeoutMs : 30000,
          remotePassthroughEnabled: !!server.remotePassthroughEnabled,
          groupId: server.groupId || undefined
        }));
      }

      function cloneMcpGroups(items) {
        return (Array.isArray(items) ? items : []).map((group) => ({
          id: String(group.id || ''),
          name: String(group.name || ''),
          enabled: group.enabled !== false
        }));
      }

      function mcpServersSignature(items) {
        return JSON.stringify(cloneMcpServers(items));
      }

      function mcpGroupsSignature(items) {
        return JSON.stringify(cloneMcpGroups(items));
      }
  `;
}
