/**
 * LRUCache 单元测试。
 *
 * 重点覆盖淘汰守卫（canEvict）：受保护条目不被淘汰、全部受保护时允许超容量、
 * 保护解除后恢复正常淘汰——这是会话消息存储数据安全的关键件。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { LRUCache } from '../../../chatbuddy/utils/lruCache';

describe('LRUCache 基础行为', () => {
  test('构造时拒绝非正容量', () => {
    assert.throws(() => new LRUCache(0), /maxSize must be positive/);
    assert.throws(() => new LRUCache(-1), /maxSize must be positive/);
  });

  test('get 命中时返回值并刷新为最近使用', () => {
    const cache = new LRUCache<string, number>(2);
    cache.set('a', 1);
    cache.set('b', 2);
    assert.equal(cache.get('a'), 1);
    // a 刷新后，b 成为最旧条目，插入 c 应淘汰 b
    cache.set('c', 3);
    assert.equal(cache.has('a'), true);
    assert.equal(cache.has('b'), false);
    assert.equal(cache.has('c'), true);
  });

  test('get 未命中返回 undefined', () => {
    const cache = new LRUCache<string, number>(1);
    assert.equal(cache.get('missing'), undefined);
  });

  test('set 同键覆盖不触发淘汰', () => {
    const cache = new LRUCache<string, number>(2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('a', 10);
    assert.equal(cache.get('a'), 10);
    assert.equal(cache.size, 2);
  });

  test('超过容量时淘汰最旧条目', () => {
    const cache = new LRUCache<string, number>(3);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    cache.set('d', 4);
    assert.equal(cache.has('a'), false);
    assert.deepEqual([...cache.keys()], ['b', 'c', 'd']);
  });

  test('delete / clear / size / entries', () => {
    const cache = new LRUCache<string, number>(3);
    cache.set('a', 1);
    cache.set('b', 2);
    assert.equal(cache.delete('a'), true);
    assert.equal(cache.delete('a'), false);
    assert.equal(cache.size, 1);
    assert.deepEqual([...cache.entries()], [['b', 2]]);
    cache.clear();
    assert.equal(cache.size, 0);
  });
});

describe('LRUCache 淘汰守卫（canEvict）', () => {
  test('受保护条目不被淘汰，跳过它淘汰下一个', () => {
    // 保护 'a'：插入 c 时 a 虽最旧但受保护，应淘汰 b
    const cache = new LRUCache<string, number>(2, (key) => key !== 'a');
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    assert.equal(cache.has('a'), true, '受保护条目必须保留');
    assert.equal(cache.has('b'), false, '未保护的最旧可淘汰条目被淘汰');
    assert.equal(cache.has('c'), true);
  });

  test('全部条目受保护时允许超出容量（正确性优先）', () => {
    const cache = new LRUCache<string, number>(2, () => false);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    cache.set('d', 4);
    assert.equal(cache.size, 4, '全部受保护时缓存应溢出而非丢数据');
    assert.equal(cache.get('a'), 1);
    assert.equal(cache.get('d'), 4);
  });

  test('保护解除后恢复正常淘汰', () => {
    const protectedKeys = new Set(['a']);
    const cache = new LRUCache<string, number>(2, (key) => !protectedKeys.has(key));
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    assert.equal(cache.has('a'), true);
    assert.equal(cache.has('b'), false);

    // 解除保护后，a 成为可淘汰条目
    protectedKeys.delete('a');
    cache.set('d', 4);
    assert.equal(cache.has('a'), false, '保护解除后最旧条目应被淘汰');
    assert.equal(cache.has('c'), true);
    assert.equal(cache.has('d'), true);
  });

  test('受保护条目被 get 刷新后仍参与正常 LRU 排序', () => {
    const cache = new LRUCache<string, number>(2, (key) => key !== 'b');
    cache.set('a', 1);
    cache.set('b', 2);
    cache.get('a'); // 刷新 a，b 变成最旧
    cache.set('c', 3);
    // b 受保护跳过，淘汰 a（当前最旧的可淘汰条目）
    assert.equal(cache.has('a'), false);
    assert.equal(cache.has('b'), true);
    assert.equal(cache.has('c'), true);
  });
});
