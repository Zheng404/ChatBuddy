/**
 * WebView sanitizeSvg（Mermaid SVG 清洗）XSS 防护测试。
 *
 * 补齐 T-03 验收缺口：sanitizeSvg 依赖浏览器 DOMParser/XMLSerializer，
 * 纯 Node 环境无 DOM，故引入 jsdom（devDependency，不影响生产包）提供 DOM 环境。
 * 通过 node:vm 评估注入脚本，验证 SVG 清洗剥离危险标签/属性/外部引用。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as vm from 'node:vm';
import { JSDOM } from 'jsdom';

import { getChatMarkdownRendererScript } from '../../../chatbuddy/webviewChatScriptMarkdown';
import { getHtmlEscaperScript } from '../../../chatbuddy/utils/html';

type SanitizeSvgFn = (svg: string) => string;

function setupSvgSandbox(): SanitizeSvgFn {
  const dom = new JSDOM('<!DOCTYPE html>');
  const sandbox: Record<string, unknown> = {
    // jsdom 提供 DOMParser / XMLSerializer，供脚本内的 sanitizeSvg 使用
    DOMParser: dom.window.DOMParser,
    XMLSerializer: dom.window.XMLSerializer,
    console,
    state: { locale: 'en-US' },
    dom: { messagesInner: { addEventListener: () => undefined } }
  };
  vm.createContext(sandbox);
  vm.runInContext(getHtmlEscaperScript(), sandbox);
  const script = getChatMarkdownRendererScript({
    nonce: 'test-nonce',
    katexCssUri: 'about:blank',
    katexJsUri: 'about:blank',
    mermaidEsmUri: 'about:blank',
    latexDisplayPattern: String.raw`/\\\[([\s\S]+?)\\\]/g`,
    latexInlinePattern: String.raw`/\\\(([\s\S]+?)\\\)/g`,
    latexEnvPattern: String.raw`/\\begin\{(equation\*?|align\*?|cases|split|matrix)\}([\s\S]+?)\\end\{\1\}/g`
  });
  vm.runInContext(script, sandbox);
  // sanitizeSvg 是 function 声明，自动挂 sandbox 全局
  const fn = (sandbox as unknown as { sanitizeSvg?: SanitizeSvgFn }).sanitizeSvg;
  if (!fn) {
    throw new Error('Failed to extract sanitizeSvg from sandbox');
  }
  return fn;
}

const SVG_NS = ' xmlns="http://www.w3.org/2000/svg"';

describe('sanitizeSvg XSS 清洗', () => {
  const sanitizeSvg = setupSvgSandbox();

  test('剥离 <script> 标签', () => {
    const out = sanitizeSvg(`<svg${SVG_NS}><script>alert(1)</script><rect/></svg>`);
    assert.equal(out.includes('<script'), false, '不得残留 <script>');
  });

  test('剥离 <foreignObject>（T-03 验收点）', () => {
    const out = sanitizeSvg(`<svg${SVG_NS}><foreignObject><div>x</div></foreignObject></svg>`);
    assert.equal(out.includes('foreignObject'), false, 'foreignObject 必须被移除');
  });

  test('剥离 <iframe>/<object>/<embed>', () => {
    const out = sanitizeSvg(`<svg${SVG_NS}><iframe src="x"></iframe><object data="y"></object><embed src="z"/></svg>`);
    assert.equal(out.includes('<iframe'), false);
    assert.equal(out.includes('<object'), false);
    assert.equal(out.includes('<embed'), false);
  });

  test('剥离 <style>（防 CSS @import/url 数据外泄）', () => {
    const out = sanitizeSvg(`<svg${SVG_NS}><style>@import url('http://evil/x.css')</style></svg>`);
    assert.equal(out.includes('<style'), false);
    assert.equal(out.includes('@import'), false);
  });

  test('剥离 on* 事件处理器', () => {
    const out = sanitizeSvg(`<svg${SVG_NS}><rect onclick="alert(1)" onmouseover="alert(2)"/></svg>`);
    assert.equal(out.includes('onclick'), false);
    assert.equal(out.includes('onmouseover'), false);
  });

  test('剥离 style 属性', () => {
    const out = sanitizeSvg(`<svg${SVG_NS}><rect style="fill:red"/></svg>`);
    assert.equal(out.includes('style'), false);
  });

  test('剥离 javascript: href', () => {
    const out = sanitizeSvg(`<svg${SVG_NS}><a href="javascript:alert(1)"><rect/></a></svg>`);
    assert.equal(out.includes('javascript:'), false);
  });

  test('剥离 data: href', () => {
    const out = sanitizeSvg(`<svg${SVG_NS}><a href="data:text/html,<script>alert(1)</script>"><rect/></a></svg>`);
    assert.equal(out.toLowerCase().includes('data:text/html'), false);
  });

  test('移除外部 <use> 引用（防外部资源加载）', () => {
    const out = sanitizeSvg(`<svg${SVG_NS}><use href="http://evil/external.svg#x"/></svg>`);
    assert.equal(out.includes('http://evil'), false, '外部 use 必须被移除');
  });

  test('保留内部 <use> 引用（#id 合法）', () => {
    const out = sanitizeSvg(`<svg${SVG_NS}><defs><g id="ok"/></defs><use href="#ok"/></svg>`);
    assert.ok(out.includes('#ok'), '内部 #id 引用应保留');
  });

  test('剥离外部 url() 引用', () => {
    const out = sanitizeSvg(`<svg${SVG_NS}><rect fill="url(http://evil/x)"/></svg>`);
    assert.equal(out.includes('http://evil'), false);
  });

  test('非 SVG 输入返回安全占位符', () => {
    const out = sanitizeSvg('<div>not svg</div>');
    assert.equal(out.includes('mermaid-error') || out.includes('SVG render failed'), true, '非 SVG 应返回安全占位符');
    assert.equal(out.includes('not svg'), false, '不得残留原始非 SVG 内容');
  });
});
