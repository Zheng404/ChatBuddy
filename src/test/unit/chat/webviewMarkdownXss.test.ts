/**
 * WebView Markdown 渲染与 XSS 防护测试。
 *
 * 前端 Markdown 渲染脚本以字符串模板为单一数据源，通过 node:vm 直接评估注入脚本，
 * 端到端验证 markdownToHtml 的 XSS 防护与 URL 白名单（toSafeHref）行为。
 * 与 webviewPureScripts.test.ts 的 vm eval 模式一致。
 *
 * 注意：
 * - toSafeHref 是 markdownToHtml 内部局部 const，无法单独导出，故通过 markdownToHtml
 *   的图片/链接语法间接覆盖其 URL 白名单逻辑。
 * - sanitizeSvg 依赖浏览器 DOMParser/XMLSerializer，纯 Node 环境无法测试，故未覆盖。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as vm from 'node:vm';

import { getChatMarkdownRendererScript } from '../../../chatbuddy/webviewChatScriptMarkdown';
import { getHtmlEscaperScript } from '../../../chatbuddy/utils/html';

type MarkdownToHtmlFn = (input: unknown) => string;

function setupMarkdownSandbox(): MarkdownToHtmlFn {
  const sandbox: Record<string, unknown> = {
    state: { locale: 'en-US' },
    // 脚本顶层 attachCodeBlockCopyListener() 立即执行，访问 dom.messagesInner.addEventListener
    dom: { messagesInner: { addEventListener: () => undefined } }
  };
  vm.createContext(sandbox);
  // escapeHtml / escapeHtmlAttr 由独立脚本注入（与生产环境一致）
  vm.runInContext(getHtmlEscaperScript(), sandbox);
  const rendererScript = getChatMarkdownRendererScript({
    nonce: 'test-nonce',
    katexCssUri: 'about:blank',
    katexJsUri: 'about:blank',
    mermaidEsmUri: 'about:blank',
    latexDisplayPattern: String.raw`/\\\[([\s\S]+?)\\\]/g`,
    latexInlinePattern: String.raw`/\\\(([\s\S]+?)\\\)/g`,
    latexEnvPattern: String.raw`/\\begin\{(equation\*?|align\*?|cases|split|matrix)\}([\s\S]+?)\\end\{\1\}/g`
  });
  vm.runInContext(rendererScript, sandbox);
  // markdownToHtml 是 function 声明（自动挂全局）
  vm.runInContext('this.__md = { markdownToHtml: markdownToHtml };', sandbox);
  const md = (sandbox.__md ?? {}) as { markdownToHtml?: MarkdownToHtmlFn };
  if (!md.markdownToHtml) {
    throw new Error('Failed to extract markdownToHtml from sandbox');
  }
  return md.markdownToHtml;
}

// ─── markdownToHtml：XSS 防护与 URL 白名单 ──────────────────────────

describe('markdownToHtml XSS 防护与 URL 白名单', () => {
  const markdownToHtml = setupMarkdownSandbox();

  // ── 标签转义 ────────────────────────────────────────────
  test('<script> 标签被转义为文本', () => {
    const html = markdownToHtml('<script>alert(1)</script>');
    assert.equal(html.includes('<script'), false, '不得残留可执行 <script');
    assert.ok(html.includes('&lt;script&gt;'), '应被转义为 &lt;script&gt;');
  });

  test('裸 HTML img 标签被转义为文本', () => {
    const html = markdownToHtml('<img src="x" onerror="alert(1)">');
    assert.equal(html.includes('<img'), false, '裸 HTML 标签应被转义，不得生成可执行 img');
  });

  // ── 链接 URL 白名单（toSafeHref）────────────────────────
  test('合法 https 链接正常渲染', () => {
    const html = markdownToHtml('[ok](https://example.com)');
    assert.ok(html.includes('https://example.com'), '合法链接应保留');
  });

  test('javascript: 链接不生成可执行 href', () => {
    const html = markdownToHtml('[click](javascript:alert(1))');
    assert.equal(html.includes('href="javascript'), false, '不得生成带引号 javascript: 链接');
    assert.equal(html.includes('href=javascript'), false, '不得生成无引号 javascript: 链接');
  });

  test('无协议裸字符串链接被拒绝', () => {
    const html = markdownToHtml('[bad](not-a-url)');
    assert.equal(html.includes('href="not-a-url'), false, '无协议 url 不应进入 href');
  });

  // ── 图片/视频 URL 白名单（toSafeHref）────────────────────
  test('合法 data:image 图片正常渲染', () => {
    const html = markdownToHtml('![img](data:image/png;base64,iVBORw0KGgo=)');
    assert.ok(html.includes('data:image/png;base64,'), '合法 data 图片应渲染');
  });

  test('data:text/html 伪装图片被拒绝', () => {
    const html = markdownToHtml('![xss](data:text/html;base64,PHNjcmlwdD4=)');
    assert.equal(html.includes('src="data:text/html'), false, '不得生成 data:text/html 图片');
  });

  test('未允许时 data:image 被拒绝（视频语法不接收图片）', () => {
    // video 语法 + image data：toSafeHref(url, false, true) 不允许 image
    const html = markdownToHtml('![video](data:image/png;base64,iVBORw0KGgo=)');
    assert.equal(html.includes('src="data:image/png'), false, 'video 通道不应放行 image data');
  });

  test('合法 data:video 视频正常渲染', () => {
    const html = markdownToHtml('![video](data:video/mp4;base64,AAAAIGZ0eQ==)');
    assert.ok(html.includes('data:video/mp4;base64,'), '合法 data 视频应渲染');
  });

  // ── 混合注入 ────────────────────────────────────────────
  test('混合注入仅保留安全部分', () => {
    const html = markdownToHtml('# Title\n\n[ok](https://safe.example.com) and <script>bad()</script>');
    assert.ok(html.includes('https://safe.example.com'), '安全链接保留');
    assert.equal(html.includes('<script'), false, 'script 被转义');
    assert.equal(html.includes('href="javascript'), false, '无 javascript 链接');
  });
});
