// The repository the app uses in cloud mode. All reads come from in-memory tables, so screens never
// ask the server for data: one sync backend (Firestore) keeps the tables in step by sending only what
// changed since the last visit, and a snapshot in localStorage lets the app open with data before the
// Firebase SDK has even loaded. Deletions are tombstones (`deleted: true`), because a "changed since"
// query cannot see a document that no longer exists.

import { COLLECTIONS, type CollectionName, type Entity, type EntityTypes } from '../domain/entities';
import { type Filter, stamp, type StudyRepository } from './repository';

/** A row as stored: live, or a tombstone left by a deletion. */
export type StoredRow = Entity & { deleted?: true };

export interface SyncSink {
  /** Rows from the device cache (`fromServer` false) or confirmed by the server. */
  apply(rows: StoredRow[], fromServer: boolean): void;
}

export interface SyncBackend {
  /** Starts keeping one collection in step, reporting into `sink`. */
  follow(collection: CollectionName, sink: SyncSink): void;
  /** Sends rows (live or tombstones); resolves when the server confirms. */
  write(collection: CollectionName, rows: StoredRow[]): Promise<void>;
}

/** Where the tables are saved between visits (localStorage in the app). */
export interface BootStore {
  load(collection: CollectionName): Entity[] | undefined;
  save(collection: CollectionName, rows: Entity[]): void;
  loadOutbox(): OutboxEntry[];
  saveOutbox(entries: OutboxEntry[]): void;
}

export interface OutboxEntry { collection: CollectionName; rows: StoredRow[] }

export interface SyncedRepository extends StudyRepository {
  /** Connects the backend: flushes writes made before it was ready and starts following every collection. */
  attach(backend: SyncBackend): void;
}

interface Table {
  rows: Map<string, StoredRow>;
  loaded: boolean;
  confirmed: boolean;
  /** Ids with a write the server has not confirmed yet: incoming rows must not undo them. */
  pending: Map<string, number>;
  live?: Entity[];
  waiters: (() => void)[];
  confirmWaiters: (() => void)[];
  listeners: Set<() => void>;
}

export function createSyncedRepository(options: { clock?: () => number; boot?: BootStore; onWriteError?: (error: unknown) => void } = {}): SyncedRepository {
  const clock = options.clock ?? Date.now;
  const boot = options.boot;
  const tables = new Map<CollectionName, Table>();
  let backend: SyncBackend | undefined;
  let outbox: OutboxEntry[] = boot?.loadOutbox() ?? [];
  const outboxWaiters: { resolve: () => void; reject: (e: unknown) => void }[] = [];

  for (const name of COLLECTIONS) {
    const saved = boot?.load(name);
    tables.set(name, {
      rows: new Map((saved ?? []).map(row => [row.id, row])), loaded: saved !== undefined, confirmed: false,
      pending: new Map(), waiters: [], confirmWaiters: [], listeners: new Set(),
    });
  }
  // Writes from a previous visit that never reached the server are shown at once, and incoming rows
  // must not undo them before they are sent.
  for (const entry of outbox) {
    const t = table(entry.collection);
    for (const row of entry.rows) {
      t.rows.set(row.id, row);
      t.pending.set(row.id, (t.pending.get(row.id) ?? 0) + 1);
    }
  }
  const previousVisit = outbox.slice();

  function table(name: CollectionName) {
    const t = tables.get(name);
    if (!t) throw new Error(`Unknown collection ${name}`);
    return t;
  }

  const live = (t: Table) => {
    t.live ??= [...t.rows.values()].filter(row => !row.deleted);
    return t.live;
  };

  // Saving the snapshot is debounced and flushed when the page is hidden.
  const dirty = new Set<CollectionName>();
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  const flushSnapshot = () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = undefined;
    if (!boot) return;
    for (const name of dirty) boot.save(name, live(table(name)));
    dirty.clear();
  };
  if (boot && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSnapshot(); });
    addEventListener('pagehide', flushSnapshot);
  }

  function changed(name: CollectionName) {
    const t = table(name);
    t.live = undefined;
    if (boot) {
      dirty.add(name);
      saveTimer ??= setTimeout(flushSnapshot, 400);
    }
    for (const notify of t.listeners) notify();
  }

  function markLoaded(t: Table) {
    if (t.loaded) return;
    t.loaded = true;
    for (const w of t.waiters.splice(0)) w();
  }

  const whenLoaded = (t: Table) => t.loaded ? Promise.resolve() : new Promise<void>(resolve => t.waiters.push(resolve));

  function sinkFor(name: CollectionName): SyncSink {
    return {
      apply(rows, fromServer) {
        const t = table(name);
        let any = false;
        for (const row of rows) {
          if (t.pending.get(row.id)) continue;
          const current = t.rows.get(row.id);
          if (current && current.updatedAt === row.updatedAt && !current.deleted === !row.deleted) continue;
          // A tombstone for a row this device never had needs no notification.
          if (row.deleted && (!current || current.deleted)) { t.rows.set(row.id, row); continue; }
          t.rows.set(row.id, row);
          any = true;
        }
        const firstLoad = !t.loaded;
        markLoaded(t);
        if (any || firstLoad) changed(name);
        if (fromServer && !t.confirmed) {
          t.confirmed = true;
          for (const w of t.confirmWaiters.splice(0)) w();
        }
      },
    };
  }

  function send(name: CollectionName, rows: StoredRow[]): Promise<void> {
    const t = table(name);
    for (const row of rows) t.pending.set(row.id, (t.pending.get(row.id) ?? 0) + 1);
    const done = () => {
      for (const row of rows) {
        const left = (t.pending.get(row.id) ?? 1) - 1;
        if (left > 0) t.pending.set(row.id, left);
        else t.pending.delete(row.id);
      }
    };
    let synced: Promise<void>;
    if (backend) synced = backend.write(name, rows);
    else {
      outbox.push({ collection: name, rows });
      boot?.saveOutbox(outbox);
      synced = new Promise((resolve, reject) => outboxWaiters.push({ resolve, reject }));
    }
    synced = synced.finally(done);
    // Attaching a handler also keeps an ignored rejection from surfacing as "unhandled".
    synced.catch(error => {
      console.error('[reviewflow3] write rejected', error);
      options.onWriteError?.(error);
    });
    return synced;
  }

  function write(name: CollectionName, rows: StoredRow[]) {
    if (!rows.length) return Promise.resolve();
    const t = table(name);
    for (const row of rows) t.rows.set(row.id, structuredClone(row));
    changed(name);
    return send(name, rows);
  }

  const read = <K extends CollectionName>(name: K, filter?: Filter<K>) => {
    const rows = live(table(name)) as EntityTypes[K][];
    return filter ? rows.filter(row => (row as unknown as Record<string, unknown>)[filter.field] === filter.equals) : [...rows];
  };

  return {
    async get(collection, id) {
      const t = table(collection);
      await whenLoaded(t);
      const row = t.rows.get(id);
      return row && !row.deleted ? row as never : undefined;
    },
    async list(collection, filter) {
      await whenLoaded(table(collection));
      return read(collection, filter);
    },
    watch(collection, onChange, filter) {
      const t = table(collection);
      const notify = () => { if (t.loaded) onChange(read(collection, filter)); };
      t.listeners.add(notify);
      notify();
      return () => { t.listeners.delete(notify); };
    },
    put(collection, drafts) {
      const rows = stamp(drafts, clock());
      return { rows: rows as never, synced: write(collection, rows) };
    },
    remove(collection, ids) {
      const now = clock();
      const t = table(collection);
      const tombstones = ids.filter(id => !t.rows.get(id)?.deleted)
        .map(id => ({ id, createdAt: t.rows.get(id)?.createdAt ?? now, updatedAt: now, deleted: true as const }));
      return { synced: write(collection, tombstones) };
    },
    confirmed(collections) {
      return Promise.all(collections.map(name => {
        const t = table(name);
        return t.confirmed ? undefined : new Promise<void>(resolve => t.confirmWaiters.push(resolve));
      })).then(() => undefined);
    },
    attach(next) {
      if (backend) throw new Error('Backend already attached');
      backend = next;
      // Writes made before the backend was ready (or on a previous visit) go out first, so the device
      // cache already has them when the collections are read.
      const queued = outbox;
      const waiters = outboxWaiters.splice(0);
      outbox = [];
      if (queued.length) {
        const flushed = Promise.all(queued.map(entry => next.write(entry.collection, entry.rows)));
        flushed.then(() => boot?.saveOutbox(outbox), () => undefined);
        for (const w of waiters) flushed.then(() => w.resolve(), w.reject);
        const settled = () => {
          for (const entry of previousVisit) {
            const t = table(entry.collection);
            for (const row of entry.rows) {
              const left = (t.pending.get(row.id) ?? 1) - 1;
              if (left > 0) t.pending.set(row.id, left);
              else t.pending.delete(row.id);
            }
          }
        };
        flushed.then(settled, error => { settled(); options.onWriteError?.(error); });
      }
      for (const name of COLLECTIONS) next.follow(name, sinkFor(name));
    },
  };
}

/** A backend with no server (local mode and tests): every collection starts empty and confirmed. */
export function createMemoryBackend(): SyncBackend {
  return {
    follow(_collection, sink) { sink.apply([], true); },
    write: () => Promise.resolve(),
  };
}

// ---------- localStorage snapshot ----------

const BOOT_UID = 'rf3-boot-uid';
const bootKey = (uid: string, name: CollectionName) => `rf3-boot:${uid}:${name}`;
const outboxKey = (uid: string) => `rf3-outbox:${uid}`;

/** The account whose snapshot is on this device, if any. */
export function bootUid(): string | undefined {
  try { return localStorage.getItem(BOOT_UID) ?? undefined; } catch { return undefined; }
}

export function setBootUid(uid: string) {
  try { localStorage.setItem(BOOT_UID, uid); } catch { /* storage full or blocked: the app just opens slower */ }
}

/** Removes every snapshot (sign out). */
export function clearBoot() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('rf3-boot') || key.startsWith('rf3-outbox') || key.startsWith('rf3-sync')) localStorage.removeItem(key);
  } catch { /* nothing to clear */ }
}

export function localStorageBoot(uid: string): BootStore {
  return {
    load(name) {
      try {
        const raw = localStorage.getItem(bootKey(uid, name));
        return raw === null ? undefined : JSON.parse(raw) as Entity[];
      } catch { return undefined; }
    },
    save(name, rows) {
      try { localStorage.setItem(bootKey(uid, name), JSON.stringify(rows)); } catch {
        // Too big for localStorage: drop it, so a stale copy is never shown; it loads from Firestore.
        try { localStorage.removeItem(bootKey(uid, name)); } catch { /* ignore */ }
      }
    },
    loadOutbox() {
      try { return JSON.parse(localStorage.getItem(outboxKey(uid)) ?? '[]') as OutboxEntry[]; } catch { return []; }
    },
    saveOutbox(entries) {
      try {
        if (entries.length) localStorage.setItem(outboxKey(uid), JSON.stringify(entries));
        else localStorage.removeItem(outboxKey(uid));
      } catch { /* the writes still go out from memory */ }
    },
  };
}
