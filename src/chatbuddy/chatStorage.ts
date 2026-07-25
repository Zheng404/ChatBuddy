/**
 * 存储适配器模块。
 *
 * `ChatStorage` 是 `StatePersistenceService` 与底层 Compass 存储之间的桥梁，
 * 负责初始化存储目录、协调 CompassMigrator 迁移、以及提供状态/会话/密钥的读写接口。
 * 同时保留对旧版 VS Code `globalState` 的兼容层。
 */
import * as fs from 'fs';
import * as path from 'path';

import { ChatMessage, ChatSessionDetail, ChatSessionSummary, PersistedStateLite } from './types';
import { error, warn } from './utils';
import {
  CompassKvStore,
  CompassMigrator,
  CompassSessionStore,
  CompassSettingsStore,
  createCompassPaths,
  type CompassPaths
} from './compassStorage';
import { cleanOrphanTempFiles, ensureDir, fileExists, moveDirectoryContents, removeEmptyDirectoriesRecursively, withFileLock } from './compassStorage/io';
import { COMPASS_META_DIR_NAME, COMPASS_SESSIONS_DIR_NAME } from './compassStorage/paths';

export const COMPASS_STATE_STORE_KEY = 'chatbuddy.state.compass';
export const COMPASS_PROVIDER_API_KEYS_STORE_KEY = 'chatbuddy.providerApiKeys.compass';

export class ChatStorage {
  private paths: CompassPaths | undefined;
  private readonly sessionStore = new CompassSessionStore();
  private readonly kvStore = new CompassKvStore();
  private readonly settingsStore = new CompassSettingsStore();
  private persistQueue: Promise<void> = Promise.resolve();

  public async initialize(globalStoragePath: string): Promise<void> {
    this.paths = createCompassPaths(globalStoragePath);
    const paths = this.requirePaths();

    await this.migrateLegacyRootLayout(paths);
    await ensureDir(paths.metaPath);
    await ensureDir(paths.sessionsPath);
    await ensureDir(paths.imagesPath);

    // 清理崩溃残留的孤立 .tmp 文件（目标文件已存在且超过 60 秒的）
    await cleanOrphanTempFiles(paths.rootPath);

    await this.sessionStore.load(paths);
    await this.kvStore.load(paths);
    await this.settingsStore.load(paths);

    const migrator = new CompassMigrator({
      paths,
      sessionStore: this.sessionStore,
      kvStore: this.kvStore,
      settingsStore: this.settingsStore
    });
    await migrator.migrateIfNeeded();
  }

  public hasAnySession(): boolean {
    return this.sessionStore.hasAnySession();
  }

  public countSessions(): number {
    return this.sessionStore.countSessions();
  }

  public listSessionsByAssistant(assistantId: string): ChatSessionSummary[] {
    return this.sessionStore.listSessionsByAssistant(assistantId);
  }

  public async searchSessionIdsByContent(assistantId: string, keyword: string): Promise<string[]> {
    return this.sessionStore.searchSessionIdsByContent(assistantId, keyword);
  }

  public getSessionSummary(assistantId: string, sessionId: string): ChatSessionSummary | undefined {
    return this.sessionStore.getSessionSummary(assistantId, sessionId);
  }

  public getLatestSessionSummary(assistantId: string): ChatSessionSummary | undefined {
    return this.sessionStore.getLatestSessionSummary(assistantId);
  }

  public async getSessionDetailById(sessionId: string): Promise<ChatSessionDetail | undefined> {
    return this.sessionStore.getSessionDetailById(sessionId);
  }

  public async getSessionDetail(assistantId: string, sessionId: string): Promise<ChatSessionDetail | undefined> {
    return this.sessionStore.getSessionDetail(assistantId, sessionId);
  }

  public async loadMessageImages(sessionId: string, messageId: string): Promise<ChatMessage['images']> {
    const paths = this.paths;
    if (!paths) {
      return undefined;
    }
    return this.sessionStore.loadMessageImages(sessionId, messageId, paths);
  }

  public sessionExists(assistantId: string, sessionId: string): boolean {
    return this.sessionStore.sessionExists(assistantId, sessionId);
  }

  public insertSession(session: ChatSessionDetail, persist = true): void {
    this.sessionStore.insertSession(session);
    if (persist) {
      this.schedulePersist();
    }
  }

  public renameSession(
    assistantId: string,
    sessionId: string,
    title: string,
    titleSource: ChatSessionDetail['titleSource'],
    updatedAt: number
  ): boolean {
    const changed = this.sessionStore.renameSession(assistantId, sessionId, title, titleSource, updatedAt);
    if (changed) {
      this.schedulePersist();
    }
    return changed;
  }

  public async appendMessage(
    assistantId: string,
    sessionId: string,
    message: ChatMessage,
    updatedAt: number,
    persist = true
  ): Promise<boolean> {
    const changed = await this.sessionStore.appendMessage(assistantId, sessionId, message, updatedAt);
    if (changed && persist) {
      this.schedulePersist();
    }
    return changed;
  }

  public async updateLastAssistantMessage(
    assistantId: string,
    sessionId: string,
    updater: (current: ChatMessage | undefined) => ChatMessage,
    updatedAt: number,
    persist = true
  ): Promise<boolean> {
    const changed = await this.sessionStore.updateLastAssistantMessage(assistantId, sessionId, updater, updatedAt);
    if (changed && persist) {
      this.schedulePersist();
    }
    return changed;
  }

  public async truncateMessages(
    assistantId: string,
    sessionId: string,
    keepCount: number,
    updatedAt: number,
    persist = true
  ): Promise<boolean> {
    const changed = await this.sessionStore.truncateMessages(assistantId, sessionId, keepCount, updatedAt);
    if (changed && persist) {
      this.schedulePersist();
    }
    return changed;
  }

  public async truncateMessagesAfter(
    assistantId: string,
    sessionId: string,
    messageId: string,
    updatedAt: number,
    persist = true
  ): Promise<boolean> {
    const changed = await this.sessionStore.truncateMessagesAfter(assistantId, sessionId, messageId, updatedAt);
    if (changed && persist) {
      this.schedulePersist();
    }
    return changed;
  }

  public async deleteMessage(
    assistantId: string,
    sessionId: string,
    messageId: string,
    updatedAt: number,
    persist = true
  ): Promise<boolean> {
    const changed = await this.sessionStore.deleteMessage(assistantId, sessionId, messageId, updatedAt);
    if (changed && persist) {
      this.schedulePersist();
    }
    return changed;
  }

  public async deleteSession(assistantId: string, sessionId: string, persist = true): Promise<boolean> {
    const paths = this.paths;
    const changed = this.sessionStore.deleteSession(assistantId, sessionId);
    if (changed && paths) {
      await this.sessionStore.cleanupImagesForSession(sessionId, paths);
    }
    if (changed && persist) {
      this.schedulePersist();
    }
    return changed;
  }

  public async clearSessionsForAssistant(assistantId: string, persist = true): Promise<number> {
    const paths = this.paths;
    const sessionIds = this.sessionStore.listSessionsByAssistant(assistantId).map(s => s.id);
    const removed = this.sessionStore.clearSessionsForAssistant(assistantId);
    if (removed > 0 && paths) {
      for (const sessionId of sessionIds) {
        await this.sessionStore.cleanupImagesForSession(sessionId, paths);
      }
    }
    if (removed > 0 && persist) {
      this.schedulePersist();
    }
    return removed;
  }

  public async clearSessionsForAssistants(assistantIds: string[], persist = true): Promise<void> {
    const paths = this.paths;
    const sessionIds: string[] = [];
    if (paths) {
      for (const assistantId of assistantIds) {
        const sessions = this.sessionStore.listSessionsByAssistant(assistantId);
        for (const session of sessions) {
          sessionIds.push(session.id);
        }
      }
    }
    this.sessionStore.clearSessionsForAssistants(assistantIds);
    if (paths) {
      for (const sessionId of sessionIds) {
        await this.sessionStore.cleanupImagesForSession(sessionId, paths);
      }
    }
    if (persist) {
      this.schedulePersist();
    }
  }

  public replaceAllSessions(sessions: ChatSessionDetail[], persist = true): void {
    this.sessionStore.replaceAllSessions(sessions);
    if (persist) {
      this.schedulePersist();
    }
  }

  public async cleanupAllImages(): Promise<void> {
    const paths = this.paths;
    if (!paths) {
      return;
    }
    try {
      const imagesDir = paths.imagesPath;
      const entries = await fs.promises.readdir(imagesDir).catch(() => [] as string[]);
      for (const entry of entries) {
        await fs.promises.unlink(path.join(imagesDir, entry)).catch((err) => warn('Failed to delete image file:', err));
      }
    } catch (err) {
      warn('Error cleaning up images:', err);
    }
  }

  public async listAllSessions(): Promise<ChatSessionDetail[]> {
    return this.sessionStore.listAllSessions();
  }

  public listAllKv(): Record<string, string> {
    return this.kvStore.listAll();
  }

  public getKv(key: string): string | undefined {
    const compatValue = this.settingsStore.getKvCompat(
      key,
      COMPASS_STATE_STORE_KEY,
      COMPASS_PROVIDER_API_KEYS_STORE_KEY
    );
    if (key === COMPASS_STATE_STORE_KEY || key === COMPASS_PROVIDER_API_KEYS_STORE_KEY) {
      return compatValue;
    }
    return this.kvStore.get(key);
  }

  public setKv(key: string, value: string, persist = true): void {
    const handledBySettingsStore = this.settingsStore.setKvCompat(
      key,
      value,
      COMPASS_STATE_STORE_KEY,
      COMPASS_PROVIDER_API_KEYS_STORE_KEY
    );
    if (!handledBySettingsStore) {
      this.kvStore.set(key, value);
    }
    if (persist) {
      this.schedulePersist();
    }
  }

  public replaceAllKv(entries: Record<string, string>, persist = true): void {
    const filteredEntries = Object.fromEntries(
      Object.entries(entries).filter(
        ([key]) => key !== COMPASS_STATE_STORE_KEY && key !== COMPASS_PROVIDER_API_KEYS_STORE_KEY
      )
    );
    this.kvStore.replaceAll(filteredEntries);
    if (persist) {
      this.schedulePersist();
    }
  }

  public readStateLite(): PersistedStateLite | Record<string, unknown> | undefined {
    return this.settingsStore.readStateLite();
  }

  public writeStateLite(state: PersistedStateLite, persist = true): void {
    this.settingsStore.writeStateLite(state);
    if (persist) {
      this.schedulePersist();
    }
  }

  public readProviderApiKeys(): Record<string, string> {
    return this.settingsStore.getProviderApiKeys();
  }

  public writeProviderApiKeys(providerApiKeys: Record<string, string>, persist = true): void {
    this.settingsStore.setProviderApiKeys(providerApiKeys);
    if (persist) {
      this.schedulePersist();
    }
  }

  public async flush(): Promise<void> {
    await this.enqueuePersist();
  }

  public async close(): Promise<void> {
    await this.flush();
  }

  /** 获取当前存储根路径 */
  public getStorageRootPath(): string | undefined {
    return this.paths?.rootPath;
  }

  public async clearSessionMessages(assistantId: string, sessionId: string, updatedAt: number, persist = true): Promise<boolean> {
    try {
      const changed = await this.sessionStore.clearSessionMessages(assistantId, sessionId, updatedAt);
      if (changed && persist) {
        this.schedulePersist();
      }
      return changed;
    } catch (e) {
      error('Failed to clear session messages:', e);
      return false;
    }
  }

  public async updateMessage(
    assistantId: string,
    sessionId: string,
    messageId: string,
    newContent: string,
    updatedAt: number,
    persist = true
  ): Promise<boolean> {
    try {
      const changed = await this.sessionStore.updateMessage(assistantId, sessionId, messageId, newContent, updatedAt);
      if (changed && persist) {
        this.schedulePersist();
      }
      return changed;
    } catch (e) {
      error('Failed to update message:', e);
      return false;
    }
  }

  private schedulePersist(): void {
    void this.enqueuePersist();
  }

  private async migrateLegacyRootLayout(paths: CompassPaths): Promise<void> {
    const legacyRootPath = await this.findLegacyNestedRootPath(paths);
    if (!legacyRootPath) {
      return;
    }

    await moveDirectoryContents(legacyRootPath, paths.rootPath);
    await removeEmptyDirectoriesRecursively(legacyRootPath);

    const oldRootStillExists = await fileExists(legacyRootPath);
    if (oldRootStillExists) {
      error(`Legacy storage root still contains files after migration: ${legacyRootPath}`);
    }
  }

  private async findLegacyNestedRootPath(paths: CompassPaths): Promise<string | undefined> {
    if ((await fileExists(paths.metaPath)) || (await fileExists(paths.sessionsPath))) {
      return undefined;
    }

    let rootEntries: fs.Dirent[];
    try {
      rootEntries = await fs.promises.readdir(paths.rootPath, { withFileTypes: true });
    } catch (readError) {
      if ((readError as NodeJS.ErrnoException)?.code === 'ENOENT') {
        return undefined;
      }
      throw readError;
    }

    const candidates: string[] = [];
    for (const entry of rootEntries) {
      if (!entry.isDirectory()) {
        continue;
      }
      const candidatePath = path.join(paths.rootPath, entry.name);
      if (await this.isLegacyNestedRootCandidate(candidatePath)) {
        candidates.push(candidatePath);
      }
    }

    if (candidates.length > 1) {
      error(`Multiple legacy storage roots detected, skipping automatic migration: ${candidates.join(', ')}`);
      return undefined;
    }
    return candidates[0];
  }

  private async isLegacyNestedRootCandidate(candidatePath: string): Promise<boolean> {
    return (
      (await fileExists(path.join(candidatePath, COMPASS_META_DIR_NAME))) ||
      // eslint-disable-next-line no-return-await -- await required: || operand must resolve to boolean, not Promise
      (await fileExists(path.join(candidatePath, COMPASS_SESSIONS_DIR_NAME)))
    );
  }

  private async enqueuePersist(): Promise<void> {
    const paths = this.requirePaths();
    const persistTask = async () => {
      // 确保锁文件所在目录存在（跨进程锁创建依赖）
      await ensureDir(paths.metaPath);
      // 跨进程锁：多 IDE 窗口共享同一 globalStorage 时，串行化 persist 避免文件互相覆盖
      await withFileLock(paths.stateCorePath, async () => {
        // 检查是否有脏数据需要写入
        const sessionDirty = this.sessionStore.isDirty();
        const kvDirty = this.kvStore.isDirty();
        const settingsDirty = this.settingsStore.isDirty();

        if (!sessionDirty && !kvDirty && !settingsDirty) {
          return; // 无变更，跳过整个 flush（通常减少 90%+ 的 pre-reload I/O）
        }

        await ensureDir(paths.sessionsPath);

        // 仅写入有变更的 store，并行执行
        const tasks: Promise<void>[] = [];
        if (sessionDirty) {
          tasks.push(this.sessionStore.persist(paths));
        }
        if (kvDirty) {
          tasks.push(this.kvStore.persist(paths));
        }
        if (settingsDirty) {
          tasks.push(this.settingsStore.persist(paths));
        }
        await Promise.all(tasks);
      });
    };

    const run = this.persistQueue.then(persistTask, persistTask);
    this.persistQueue = run.catch((err) => {
      error('ChatStorage persist error:', err);
    });
    // 将失败传播给 flush() 调用方（队列本身已 catch，不会中断后续持久化），
    // 让 StatePersistenceService 的 executeWithRetry 能感知失败并真正执行重试
    await run;
  }

  private requirePaths(): CompassPaths {
    if (!this.paths) {
      throw new Error('ChatStorage is not initialized');
    }
    return this.paths;
  }
}
