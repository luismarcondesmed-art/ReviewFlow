// IndexedDB database for ReviewFlow 3.0: one object store per entity, keyed by id, with the
// indexes declared in STORE_INDEXES. It is separate from the 2.0 database ("reviewflow", used by
// services/localStore.ts); bringing 2.0 data over is an explicit, optional import (stage 8).

import { STORE_INDEXES, type Entity, type EntityTypes, type Lesson, type StoreName } from '../domain/entities';
import type { StudySchedule } from '../domain/schedule/format';
import { scheduleToEntities, type ScheduleImport } from '../domain/schedule/toEntities';

export const STUDY_DB_NAME = 'reviewflow3';
export const STUDY_DB_VERSION = 1;
export const STORES = Object.keys(STORE_INDEXES) as StoreName[];

export class StudyDbError extends Error {}

const request = <T>(req: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error ?? new StudyDbError('IndexedDB request failed'));
});

const done = (tx: IDBTransaction) => new Promise<void>((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error ?? new StudyDbError('IndexedDB transaction failed'));
  tx.onabort = () => reject(tx.error ?? new StudyDbError('IndexedDB transaction aborted'));
});

export interface ListOptions { includeDeleted?: boolean }

/** A row as callers write it; the database stamps the timestamps. */
export type Draft<T extends Entity> = Omit<T, 'createdAt' | 'updatedAt'> & Partial<Pick<Entity, 'createdAt' | 'updatedAt'>>;

export class StudyDb {
  private constructor(private db: IDBDatabase, private clock: () => number, private keyRange: typeof IDBKeyRange) {}

  static async open(options: { indexedDB?: IDBFactory | null; keyRange?: typeof IDBKeyRange; name?: string; now?: () => number } = {}) {
    const factory = options.indexedDB === undefined ? globalThis.indexedDB : options.indexedDB;
    if (!factory) throw new StudyDbError('IndexedDB indisponível neste navegador.');
    const req = factory.open(options.name ?? STUDY_DB_NAME, STUDY_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      // Version 1 creates everything. Later versions add migrations here, keyed by event.oldVersion.
      for (const name of STORES) {
        const store = db.objectStoreNames.contains(name) ? req.transaction!.objectStore(name) : db.createObjectStore(name, { keyPath: 'id' });
        for (const index of STORE_INDEXES[name]) if (!store.indexNames.contains(index)) store.createIndex(index, index);
      }
    };
    const db = await request(req);
    db.onversionchange = () => db.close();
    return new StudyDb(db, options.now ?? Date.now, options.keyRange ?? globalThis.IDBKeyRange);
  }

  close() { this.db.close(); }

  async get<K extends StoreName>(store: K, id: string, options: ListOptions = {}): Promise<EntityTypes[K] | undefined> {
    const row = await request(this.db.transaction(store).objectStore(store).get(id)) as EntityTypes[K] | undefined;
    return row && (options.includeDeleted || !row.deleted) ? row : undefined;
  }

  async list<K extends StoreName>(store: K, options: ListOptions = {}): Promise<EntityTypes[K][]> {
    const rows = await request(this.db.transaction(store).objectStore(store).getAll()) as EntityTypes[K][];
    return options.includeDeleted ? rows : rows.filter(r => !r.deleted);
  }

  async listBy<K extends StoreName>(
    store: K, index: (typeof STORE_INDEXES)[K][number], value: IDBValidKey | IDBKeyRange, options: ListOptions = {},
  ): Promise<EntityTypes[K][]> {
    const rows = await request(this.db.transaction(store).objectStore(store).index(index).getAll(value)) as EntityTypes[K][];
    return options.includeDeleted ? rows : rows.filter(r => !r.deleted);
  }

  /** Rows changed after `since`, tombstones included: the input for sync. */
  changedSince<K extends StoreName>(store: K, since: number) {
    return this.listBy(store, 'updatedAt' as (typeof STORE_INDEXES)[K][number], this.keyRange.lowerBound(since, true), { includeDeleted: true });
  }

  /** Writes rows as given, stamping updatedAt (and createdAt for new rows). */
  async put<K extends StoreName>(store: K, ...rows: Draft<EntityTypes[K]>[]): Promise<EntityTypes[K][]> {
    const now = this.clock();
    const stamped = rows.map(row => ({ ...row, createdAt: row.createdAt ?? now, updatedAt: now }) as EntityTypes[K]);
    const tx = this.db.transaction(store, 'readwrite');
    const os = tx.objectStore(store);
    for (const row of stamped) os.put(row);
    await done(tx);
    return stamped;
  }

  /** Soft delete: keeps a tombstone so other devices learn about the removal. */
  async remove(store: StoreName, ...ids: string[]) {
    const now = this.clock();
    const tx = this.db.transaction(store, 'readwrite');
    const os = tx.objectStore(store);
    for (const id of ids) {
      const row = await request(os.get(id)) as Entity | undefined;
      if (row && !row.deleted) os.put({ ...row, deleted: true, updatedAt: now });
    }
    await done(tx);
  }

  /** Imports or re-imports a validated schedule file atomically. */
  async importSchedule(file: StudySchedule, origin: ScheduleImport['schedule']['origin'] = 'import'): Promise<ScheduleImport> {
    const tx = this.db.transaction(['schedules', 'lessons'], 'readwrite');
    const schedules = tx.objectStore('schedules');
    const lessons = tx.objectStore('lessons');
    const [schedule, existing] = await Promise.all([
      request(schedules.get(file.id)) as Promise<EntityTypes['schedules'] | undefined>,
      request(lessons.index('scheduleId').getAll(file.id)) as Promise<Lesson[]>,
    ]);
    const result = scheduleToEntities(file, { now: this.clock(), origin, existing: { schedule, lessons: existing } });
    schedules.put(result.schedule);
    for (const lesson of result.lessons) lessons.put(lesson);
    await done(tx);
    return result;
  }
}
