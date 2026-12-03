import type { KeyValue } from './save';

/** In-memory storage for tests; `full` makes writes fail like a full localStorage. */
export class MemoryStore implements KeyValue {

  readonly data = new Map<string, string>();
  full = false;
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.full) throw new DOMException('full', 'QuotaExceededError');
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

