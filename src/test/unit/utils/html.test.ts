/**
 * escapeHtml / escapeHtmlAttr 单元测试（XSS 防护安全关键件）。
 *
 * 同时验证注入 WebView 前端的 escapeHtml 脚本（getHtmlEscaperScript）
 * 与 Host 端 TS 实现的行为一致性——两者不一致会导致某一端出现转义缺口。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as vm from 'node:vm';

import { escapeHtml, escapeHtmlAttr, getHtmlEscaperScript } from '../../../chatbuddy/utils/html';

const XSS_VECTORS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '"><svg onload=alert(1)>',
  "' onclick='alert(1)",
  '&<>"\'',
  '<a href="javascript:alert(1)">x</a>',
  '正常文本 & 符号',
  ''
];

describe('escapeHtml', () => {
  test('转义全部五种危险字符', () => {
    assert.equal(escapeHtml('&<>"\''), '&amp;&lt;&gt;&quot;&#039;');
  });

  test('script 标签被完全中和', () => {
    const out = escapeHtml('<script>alert(1)</script>');
    assert.ok(!out.includes('<'), '输出不应包含未转义的 <');
    assert.ok(!out.includes('>'), '输出不应包含未转义的 >');
    assert.equal(out, '&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  test('空字符串与普通文本原样返回', () => {
    assert.equal(escapeHtml(''), '');
    assert.equal(escapeHtml('hello world'), 'hello world');
    assert.equal(escapeHtml('中文内容'), '中文内容');
  });

  test('重复转义产生双重编码（符合预期，渲染端只解码一次）', () => {
    assert.equal(escapeHtml('&amp;'), '&amp;amp;');
  });
});

describe('escapeHtmlAttr', () => {
  test('在 escapeHtml 基础上额外转义换行符', () => {
    assert.equal(escapeHtmlAttr('a\nb\rc'), 'a&#10;b&#13;c');
    assert.equal(escapeHtmlAttr('<x>\n'), '&lt;x&gt;&#10;');
  });
});

describe('getHtmlEscaperScript 前后端一致性', () => {
  test('注入脚本与 Host 端实现行为一致', () => {
    const sandbox: Record<string, unknown> = {};
    vm.createContext(sandbox);
    vm.runInContext(getHtmlEscaperScript(), sandbox);

    const frontendEscape = sandbox.escapeHtml as (input: string) => string;
    const frontendEscapeAttr = sandbox.escapeHtmlAttr as (input: string) => string;
    assert.equal(typeof frontendEscape, 'function', '注入脚本必须定义 escapeHtml');
    assert.equal(typeof frontendEscapeAttr, 'function', '注入脚本必须定义 escapeHtmlAttr');

    for (const vector of XSS_VECTORS) {
      assert.equal(frontendEscape(vector), escapeHtml(vector), `escapeHtml 对 ${JSON.stringify(vector)} 行为不一致`);
      assert.equal(frontendEscapeAttr(vector), escapeHtmlAttr(vector), `escapeHtmlAttr 对 ${JSON.stringify(vector)} 行为不一致`);
    }
  });
});
