// Primary local persistence for study data. IndexedDB holds the large, long-lived
// records (topics, simulados, notes, sync base and safety backups); tiny UI
// preferences and sync bookkeeping stay in localStorage.
//
// Reads are synchronous from an in-memory cache filled by init(); writes update
// the cache at once and are committed to IndexedDB in a batched transaction.
// Other tabs are told about committed writes through BroadcastChannel.

export const STUDY_KEYS = {
  topics: 'reviewflow_v3_data',
  simulados: 'reviewflow_simulados',
  config: 'reviewflow_config',
  scheduleProgress: 'reviewflow_schedule_progress',
  dailyNotes: 'reviewflow_daily_notes',
} as const;
export const SYNC_BASE_KEY = 'reviewflow_last_synced_state';
/** Set in localStorage once data lives in IndexedDB, so a later failure never shows an empty app. */
export const ENGINE_FLAG = 'reviewflow_storage_engine';
export const SCHEMA_VERSION = 1;

const HOT_KEYS: string[] = [...Object.values(STUDY_KEYS), SYNC_BASE_KEY];
const KV = 'kv';
const META = 'meta';
const OPEN_TIMEOUT_MS = 5000;

/** Safety copies written by the app: `<key>_backup_<ts>`, `reviewflow_account_backup_<ts>`, `reviewflow_pre_import_backup_<ts>`. */
export const isBackupKey = (key: string) => key.startsWith('reviewflow_') && /_backup_\d+$/.test(key);
const isHotKey = (key: string) => HOT_KEYS.includes(key);
export const isMigratableKey = (key: string) => isHotKey(key) || isBackupKey(key);

export type StoreEngine = 'indexeddb' | 'localStorage';
type Listener = (keys: string[]) => void;
type ErrorListener = (error: unknown) => void;
interface ChannelLike { postMessage(message: unknown): void; onmessage: ((event: MessageEvent) => void) | null; close(): void }
interface Options { indexedDB?: IDBFactory | null; legacy?: Storage | null; channel?: ChannelLike | null; dbName?: string; openTimeoutMs?: number }

const request = <T>(req: IDBRequest<T>) => new Promise<T>((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
const done = (tx: IDBTransaction) => new Promise<void>((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error || new Error('Transação IndexedDB abortada'));
});

export class StorageUnavailableError extends Error {}

export class LocalStore {
  engine: StoreEngine = 'localStorage';
  private db: IDBDatabase | null = null;
  private cache = new Map<string, string>();
  private pending = new Map<string, string | null>();
  private writing: Promise<void> = Promise.resolve();
  private scheduled = false;
  private listeners = new Set<Listener>();
  private errorListeners = new Set<ErrorListener>();
  private ready: Promise<void> | null = null;

  constructor(private options: Options = {}) {}

  /** Opens the database, migrates localStorage data once and fills the cache. Never resolves to an empty app when data was already migrated. */
  init(): Promise<void> {
    this.ready ??= this.open();
    return this.ready;
  }

  private get legacy() { return this.options.legacy ?? null; }

  private async open() {
    const factory = this.options.indexedDB;
    const migratedBefore = this.legacyGet(ENGINE_FLAG) === 'indexeddb';
    try {
      if (!factory) throw new Error('IndexedDB indisponível');
      this.db = await this.openDatabase(factory);
    } catch (error) {
      if (migratedBefore) throw new StorageUnavailableError('O banco local (IndexedDB) não abriu. Feche outras abas do ReviewFlow e recarregue.');
      this.engine = 'localStorage';
      return; // Old browsers/webviews keep the previous behaviour.
    }
    try { await this.migrateLegacy(); }
    catch (error) {
      if (error instanceof StorageUnavailableError || migratedBefore) throw error;
      // The migration transaction is atomic: on failure (e.g. quota) localStorage still holds everything.
      this.db.close(); this.db = null; this.engine = 'localStorage';
      return;
    }
    this.engine = 'indexeddb';
    const tx = this.db.transaction(KV, 'readonly');
    const store = tx.objectStore(KV);
    const values = await Promise.all(HOT_KEYS.map(key => request(store.get(key))));
    HOT_KEYS.forEach((key, i) => { if (typeof values[i] === 'string') this.cache.set(key, values[i]); });
    this.listenToOtherTabs();
  }

  private openDatabase(factory: IDBFactory) {
    return new Promise<IDBDatabase>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('IndexedDB bloqueado')), this.options.openTimeoutMs ?? OPEN_TIMEOUT_MS);
      const req = factory.open(this.options.dbName ?? 'reviewflow', SCHEMA_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
        if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
      };
      req.onsuccess = () => {
        clearTimeout(timer);
        const db = req.result;
        // A future version in another tab must not stay blocked by this one.
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = () => { clearTimeout(timer); reject(req.error); };
      req.onblocked = () => { /* Wait for the timeout; other tabs close on versionchange. */ };
    });
  }

  /** Copies study data and safety backups from localStorage in one transaction, verifies them, then frees localStorage. */
  private async migrateLegacy() {
    const db = this.db!;
    const legacy = this.legacy;
    const entries: [string, string][] = [];
    if (legacy) {
      for (let i = 0; i < legacy.length; i++) {
        const key = legacy.key(i);
        if (key && isMigratableKey(key)) { const value = legacy.getItem(key); if (value !== null) entries.push([key, value]); }
      }
    }
    const tx = db.transaction([KV, META], 'readwrite');
    const meta = tx.objectStore(META);
    let migratedNow = false;
    // Checking the marker inside the same transaction makes concurrent tabs migrate at most once.
    // Callbacks (not await) keep the transaction active between the read and the writes.
    const marker = meta.get('schema');
    marker.onsuccess = () => {
      if (marker.result) return;
      const kv = tx.objectStore(KV);
      for (const [key, value] of entries) kv.put(value, key);
      meta.put({ version: SCHEMA_VERSION, migratedAt: Date.now(), migratedKeys: entries.map(([key]) => key) }, 'schema');
      migratedNow = true;
    };
    await done(tx);
    if (!migratedNow || !legacy) { this.legacySet(ENGINE_FLAG, 'indexeddb'); return; }
    // Only free localStorage after reading every copied value back.
    const check = db.transaction(KV, 'readonly').objectStore(KV);
    const stored = await Promise.all(entries.map(([key]) => request(check.get(key))));
    if (stored.some((value, i) => value !== entries[i][1])) throw new StorageUnavailableError('A cópia para o IndexedDB não conferiu. Os dados originais foram mantidos.');
    this.legacySet(ENGINE_FLAG, 'indexeddb');
    for (const [key] of entries) try { legacy.removeItem(key); } catch { /* A leftover copy is harmless. */ }
  }

  private listenToOtherTabs() {
    const channel = this.options.channel;
    if (!channel) return;
    channel.onmessage = event => {
      const keys = Array.isArray(event.data?.keys) ? (event.data.keys as unknown[]).filter((key): key is string => typeof key === 'string' && isHotKey(key)) : [];
      if (keys.length) void this.reload(keys);
    };
  }

  private async reload(keys: string[]) {
    if (!this.db) return;
    try {
      const store = this.db.transaction(KV, 'readonly').objectStore(KV);
      const values = await Promise.all(keys.map(key => request(store.get(key))));
      const changed: string[] = [];
      keys.forEach((key, i) => {
        if (this.pending.has(key)) return; // Our own newer write wins; it will be merged by the caller.
        const value = typeof values[i] === 'string' ? values[i] as string : null;
        if (value === (this.cache.get(key) ?? null)) return;
        if (value === null) this.cache.delete(key); else this.cache.set(key, value);
        changed.push(key);
      });
      if (changed.length) this.listeners.forEach(listener => listener(changed));
    } catch (error) { this.errorListeners.forEach(listener => listener(error)); }
  }

  get(key: string): string | null {
    if (this.engine === 'localStorage') return this.legacyGet(key);
    return this.cache.get(key) ?? null;
  }

  /** Synchronous in localStorage mode (throws on quota, as before). In IndexedDB mode failures reach onError listeners. */
  set(key: string, value: string) { this.write(key, value); }
  remove(key: string) { this.write(key, null); }

  private write(key: string, value: string | null) {
    if (this.engine === 'localStorage') {
      if (!this.legacy) throw new Error('Armazenamento indisponível');
      if (value === null) this.legacy.removeItem(key); else this.legacy.setItem(key, value);
      return;
    }
    if (isHotKey(key)) { if (value === null) this.cache.delete(key); else this.cache.set(key, value); }
    this.pending.set(key, value);
    if (!this.scheduled) { this.scheduled = true; queueMicrotask(() => { this.scheduled = false; this.writing = this.writing.then(() => this.commit()); }); }
  }

  private async commit() {
    if (!this.db || !this.pending.size) return;
    const batch = new Map(this.pending);
    this.pending.clear();
    try {
      const tx = this.db.transaction(KV, 'readwrite');
      const store = tx.objectStore(KV);
      for (const [key, value] of batch) { if (value === null) store.delete(key); else store.put(value, key); }
      await done(tx);
      const keys = [...batch.keys()].filter(isHotKey);
      if (keys.length) try { this.options.channel?.postMessage({ keys }); } catch { /* Other tabs merge on their next write. */ }
    } catch (error) {
      // Keep the batch so the next write retries it; memory state still holds the data.
      for (const [key, value] of batch) if (!this.pending.has(key)) this.pending.set(key, value);
      this.errorListeners.forEach(listener => listener(error));
    }
  }

  /** Resolves once every write made so far is committed (or has failed). */
  async flush() {
    if (this.engine !== 'indexeddb') return;
    await Promise.resolve();
    await this.writing;
  }

  /** Changes committed by other tabs (hot keys only). */
  subscribe(listener: Listener) { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }
  onError(listener: ErrorListener) { this.errorListeners.add(listener); return () => { this.errorListeners.delete(listener); }; }

  /** Every ReviewFlow value, from IndexedDB and localStorage, for the recovery export. */
  async exportAll(): Promise<Record<string, string>> {
    const result: Record<string, string> = {};
    if (this.legacy) for (let i = 0; i < this.legacy.length; i++) {
      const key = this.legacy.key(i);
      if (key?.startsWith('reviewflow_')) { const value = this.legacy.getItem(key); if (value !== null) result[key] = value; }
    }
    if (this.db) {
      const store = this.db.transaction(KV, 'readonly').objectStore(KV);
      const [keys, values] = await Promise.all([request(store.getAllKeys()), request(store.getAll())]);
      keys.forEach((key, i) => { if (typeof values[i] === 'string') result[String(key)] = values[i]; });
    }
    for (const [key, value] of this.cache) result[key] = value;
    return result;
  }

  private legacyGet(key: string) { try { return this.legacy?.getItem(key) ?? null; } catch { return null; } }
  private legacySet(key: string, value: string) { try { this.legacy?.setItem(key, value); } catch { /* Flag is advisory. */ } }
}

const browserStorage = () => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
const browserChannel = () => { try { return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('reviewflow-store'); } catch { return null; } };
const browserIDB = () => { try { return typeof indexedDB === 'undefined' ? null : indexedDB; } catch { return null; } };

export const localStore = new LocalStore({ indexedDB: browserIDB(), legacy: browserStorage(), channel: browserChannel() });

/** Asks the browser not to evict ReviewFlow data under storage pressure. Best effort. */
export async function requestPersistentStorage() {
  try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch { /* Not supported. */ }
}
