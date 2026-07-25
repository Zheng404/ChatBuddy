/**
 * withFileLock 跨进程文件锁测试。
 *
 * 验证 O_EXCL 锁的获取/释放、并发串行化、异常释放、stale 抢占行为。
 * 对应 T-01（多窗口并发写入加锁）的验收点。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

import { withFileLock } from '../../../chatbuddy/compassStorage/io';

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'chatbuddy-lock-'));
}

describe('withFileLock 跨进程文件锁', () => {
  test('正常获取/释放：完成后锁文件清除', async () => {
    const dir = tmpDir();
    try {
      const target = path.join(dir, 'target.json');
      const result = await withFileLock(target, async () => 'done');
      assert.equal(result, 'done');
      assert.equal(fs.existsSync(target + '.lock'), false, '锁文件应已释放');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('串行化并发：第二个调用等待第一个完成', async () => {
    const dir = tmpDir();
    try {
      const target = path.join(dir, 'target.json');
      const order: string[] = [];
      const p1 = withFileLock(target, async () => {
        order.push('p1-start');
        await new Promise((r) => setTimeout(r, 50));
        order.push('p1-end');
      });
      const p2 = withFileLock(target, async () => {
        order.push('p2-start');
        await new Promise((r) => setTimeout(r, 10));
        order.push('p2-end');
      });
      await Promise.all([p1, p2]);
      assert.deepEqual(order, ['p1-start', 'p1-end', 'p2-start', 'p2-end']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('fn 抛错时锁仍释放（finally）', async () => {
    const dir = tmpDir();
    try {
      const target = path.join(dir, 'target.json');
      await assert.rejects(
        withFileLock(target, async () => { throw new Error('boom'); }),
        /boom/
      );
      assert.equal(fs.existsSync(target + '.lock'), false, '异常后锁应释放');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('stale 锁被抢占：过期锁文件可被新调用覆盖', async () => {
    const dir = tmpDir();
    try {
      const target = path.join(dir, 'target.json');
      const lockPath = target + '.lock';
      // 手动创建一个 stale 锁文件，并把 mtime 设为 60 秒前
      fs.writeFileSync(lockPath, 'old:0');
      const oldTime = (Date.now() - 60_000) / 1000;
      fs.utimesSync(lockPath, oldTime, oldTime);
      // staleMs=30：当前锁已超期，应被抢占
      const result = await withFileLock(target, async () => 'recovered', { staleMs: 30, retryIntervalMs: 5 });
      assert.equal(result, 'recovered');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('锁占用时超时抛错', async () => {
    const dir = tmpDir();
    try {
      const target = path.join(dir, 'target.json');
      // 先占住锁不释放（持有期间发起第二个）
      const holder = withFileLock(target, async () => {
        await new Promise((r) => setTimeout(r, 200));
      });
      await assert.rejects(
        withFileLock(target, async () => 'should-not-run', { timeoutMs: 50, retryIntervalMs: 10 }),
        /Failed to acquire file lock/
      );
      await holder;
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
