/**
 * Simple LRU (Least Recently Used) cache with size limit.
 * Used to limit in-memory message storage for sessions.
 */
export class LRUCache<K, V> {
  private cache = new Map<K, V>();

  /**
   * @param maxSize Maximum number of entries to keep.
   * @param canEvict Optional eviction guard: keys for which it returns false are
   *   never evicted. When every entry is protected, the cache is allowed to grow
   *   beyond maxSize (correctness takes priority over the memory bound).
   */
  constructor(
    private readonly maxSize: number,
    private readonly canEvict?: (key: K) => boolean
  ) {
    if (maxSize <= 0) {
      throw new Error('LRUCache maxSize must be positive');
    }
  }

  get(key: K): V | undefined {
    const value = this.cache.get(key);
    if (value !== undefined) {
      // Move to end (most recently used)
      this.cache.delete(key);
      this.cache.set(key, value);
    }
    return value;
  }

  set(key: K, value: V): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxSize) {
      // Evict the least recently used entry that the guard allows to evict.
      // Protected entries are skipped; if all are protected the cache overflows.
      for (const candidate of this.cache.keys()) {
        if (this.canEvict && !this.canEvict(candidate)) {
          continue;
        }
        this.cache.delete(candidate);
        break;
      }
    }
    this.cache.set(key, value);
  }

  has(key: K): boolean {
    return this.cache.has(key);
  }

  delete(key: K): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }

  keys(): IterableIterator<K> {
    return this.cache.keys();
  }

  entries(): IterableIterator<[K, V]> {
    return this.cache.entries();
  }
}
