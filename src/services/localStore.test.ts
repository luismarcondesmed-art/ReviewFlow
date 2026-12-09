import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { ENGINE_FLAG, LocalStore, STUDY_KEYS, StorageUnavailableError, SYNC_BASE_KEY, isBackupKey } from './localStore';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() { return this.data.size; }
  key(index: number) { return [...this.data.keys()][index] ?? null; }
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
  removeItem(key: string) { this.data.delete(key); }
  clear() { this.data.clear(); }
}

/** Two linked fake BroadcastChannels, like two tabs on the same origin. */
function channelPair() {
  const make = () => ({ onmessage: null as ((event: MessageEvent) => void) | null, peer: null as any, postMessage(message: unknown) { const peer = this.peer; setTimeout(() => peer.onmessage?.({ data: message } as MessageEvent)); }, close() {} });
  const a = make(), b = make(); a.peer = b; b.peer = a;
  return [a, b] as const;
}
const tick = () => new Promise(resolve => setTimeout(resolve, 20));

describe('localStore (IndexedDB)', () => {
  it('migrates study data and backups from localStorage once, then frees localStorage', async () => {
    const legacy = new MemoryStorage();
    const topics = JSON.stringify([{ id: 't1', reviews: [] }]);
    legacy.setItem(STUDY_KEYS.topics, topics);
    legacy.setItem(SYNC_BASE_KEY, '{"config":{}}');
    legacy.setItem('reviewflow_account_backup_123', '{"key":"old"}');
    legacy.setItem('reviewflow_sync_key', 'abc');
    legacy.setItem('theme', 'dark');
    const indexedDB = new IDBFactory();

    const store = new LocalStore({ indexedDB, legacy });
    await store.init();

    expect(store.engine).toBe('indexeddb');
    expect(store.get(STUDY_KEYS.topics)).toBe(topics);
    expect(store.get(SYNC_BASE_KEY)).toBe('{"config":{}}');
    expect(legacy.getItem(STUDY_KEYS.topics)).toBeNull();
    expect(legacy.getItem('reviewflow_account_backup_123')).toBeNull();
    // Small settings stay where they were.
    expect(legacy.getItem('reviewflow_sync_key')).toBe('abc');
    expect(legacy.getItem('theme')).toBe('dark');
    expect(legacy.getItem(ENGINE_FLAG)).toBe('indexeddb');
    expect((await store.exportAll())['reviewflow_account_backup_123']).toBe('{"key":"old"}');

    // A later leftover in localStorage (e.g. from an old cached version) never overwrites IndexedDB.
    legacy.setItem(STUDY_KEYS.topics, '[]');
    const reopened = new LocalStore({ indexedDB, legacy });
    await reopened.init();
    expect(reopened.get(STUDY_KEYS.topics)).toBe(topics);
  });

  it('persists writes and removals across reopen', async () => {
    const indexedDB = new IDBFactory();
    const store = new LocalStore({ indexedDB, legacy: new MemoryStorage() });
    await store.init();
    store.set(STUDY_KEYS.dailyNotes, '{"2026-12-09":"x"}');
    store.set(SYNC_BASE_KEY, '{}');
    expect(store.get(STUDY_KEYS.dailyNotes)).toBe('{"2026-12-09":"x"}'); // visible synchronously
    store.remove(SYNC_BASE_KEY);
    await store.flush();

    const reopened = new LocalStore({ indexedDB, legacy: new MemoryStorage() });
    await reopened.init();
    expect(reopened.get(STUDY_KEYS.dailyNotes)).toBe('{"2026-12-09":"x"}');
    expect(reopened.get(SYNC_BASE_KEY)).toBeNull();
  });

  it('stores backups without keeping them in memory', async () => {
    const store = new LocalStore({ indexedDB: new IDBFactory(), legacy: new MemoryStorage() });
    await store.init();
    store.set('reviewflow_pre_import_backup_1', '{"big":true}');
    await store.flush();
    expect(store.get('reviewflow_pre_import_backup_1')).toBeNull();
    expect((await store.exportAll())['reviewflow_pre_import_backup_1']).toBe('{"big":true}');
  });

  it('notifies another tab about committed changes', async () => {
    const indexedDB = new IDBFactory();
    const [channelA, channelB] = channelPair();
    const tabA = new LocalStore({ indexedDB, legacy: new MemoryStorage(), channel: channelA });
    const tabB = new LocalStore({ indexedDB, legacy: new MemoryStorage(), channel: channelB });
    await tabA.init(); await tabB.init();
    const seen: string[][] = [];
    tabB.subscribe(keys => seen.push(keys));

    tabA.set(STUDY_KEYS.config, '{"examDate":"2027-01-01"}');
    await tabA.flush(); await tick();

    expect(seen).toEqual([[STUDY_KEYS.config]]);
    expect(tabB.get(STUDY_KEYS.config)).toBe('{"examDate":"2027-01-01"}');
  });

  it('falls back to localStorage when IndexedDB is missing and data was never migrated', async () => {
    const legacy = new MemoryStorage();
    legacy.setItem(STUDY_KEYS.topics, '[]');
    const store = new LocalStore({ indexedDB: null, legacy });
    await store.init();
    expect(store.engine).toBe('localStorage');
    store.set(STUDY_KEYS.simulados, '[]');
    expect(legacy.getItem(STUDY_KEYS.simulados)).toBe('[]');
  });

  it('refuses to start empty when data already lives in IndexedDB but it cannot open', async () => {
    const legacy = new MemoryStorage();
    legacy.setItem(ENGINE_FLAG, 'indexeddb');
    await expect(new LocalStore({ indexedDB: null, legacy }).init()).rejects.toBeInstanceOf(StorageUnavailableError);
  });

  it('recognises backup keys', () => {
    expect(isBackupKey('reviewflow_v3_data_backup_1700000000000')).toBe(true);
    expect(isBackupKey('reviewflow_account_backup_1')).toBe(true);
    expect(isBackupKey('reviewflow_v3_data')).toBe(false);
    expect(isBackupKey('other_backup_1')).toBe(false);
  });
});
