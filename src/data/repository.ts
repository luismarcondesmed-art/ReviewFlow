// Storage contract for ReviewFlow 3.0. The app talks to this interface only; the Firestore
// implementation (firestoreRepository.ts) is the real one, the memory one backs tests and local
// development without Firebase variables.

import type { CollectionName, Entity, EntityTypes } from '../domain/entities';
import type { StudySchedule } from '../domain/schedule/format';
import { planScheduleImport, type ScheduleImportPlan } from '../domain/schedule/toEntities';

/** A record as callers write it; the repository stamps the timestamps. */
export type Draft<T extends Entity> = Omit<T, 'createdAt' | 'updatedAt'> & Partial<Pick<Entity, 'createdAt' | 'updatedAt'>>;

export type Filter<K extends CollectionName> = { field: keyof EntityTypes[K] & string; equals: string | number | boolean };

export type Unsubscribe = () => void;

export interface StudyRepository {
  get<K extends CollectionName>(collection: K, id: string): Promise<EntityTypes[K] | undefined>;
  list<K extends CollectionName>(collection: K, filter?: Filter<K>): Promise<EntityTypes[K][]>;
  /** Calls back now and on every change (this tab, other tabs, other devices). */
  watch<K extends CollectionName>(collection: K, onChange: (rows: EntityTypes[K][]) => void, filter?: Filter<K>): Unsubscribe;
  /**
   * Writes records and returns them stamped. Local reads see the write at once; `synced` resolves when
   * the server confirms, which may take long offline, so UI code must not wait for it.
   */
  put<K extends CollectionName>(collection: K, rows: Draft<EntityTypes[K]>[]): { rows: EntityTypes[K][]; synced: Promise<void> };
  remove(collection: CollectionName, ids: string[]): { synced: Promise<void> };
  /**
   * Resolves once these collections reflect the server (not only the device). Absent when there is no
   * server: the local state is then the whole truth.
   */
  confirmed?(collections: CollectionName[]): Promise<void>;
}

/** Stamps createdAt (if new) and updatedAt. */
export function stamp<T extends Entity>(rows: Draft<T>[], now: number): T[] {
  return rows.map(row => ({ ...row, createdAt: row.createdAt ?? now, updatedAt: now }) as T);
}

/** Imports or re-imports a validated schedule file. */
export async function importSchedule(
  repo: StudyRepository, file: StudySchedule, options: { now?: number; origin?: ScheduleImportPlan['schedule']['origin'] } = {},
) {
  const [schedule, lessons, subjects] = await Promise.all([
    repo.get('schedules', file.id),
    repo.list('lessons', { field: 'scheduleId', equals: file.id }),
    repo.list('subjects'),
  ]);
  const plan = planScheduleImport(file, {
    now: options.now ?? Date.now(), origin: options.origin ?? 'import',
    existing: { schedule, lessons, subjectIds: subjects.map(s => s.id) },
  });
  const writes = [
    repo.put('subjects', plan.newSubjects).synced,
    repo.put('schedules', [plan.schedule]).synced,
    repo.put('lessons', plan.lessons).synced,
    repo.remove('lessons', plan.removedLessonIds).synced,
  ];
  return { ...plan, synced: Promise.all(writes).then(() => undefined) };
}

/** In-memory repository: tests and local development without Firebase. */
export function createMemoryRepository(clock: () => number = Date.now): StudyRepository {
  const data = new Map<CollectionName, Map<string, Entity>>();
  const listeners = new Set<{ collection: CollectionName; notify: () => void }>();
  const table = (name: CollectionName) => {
    let rows = data.get(name);
    if (!rows) {
      rows = new Map();
      data.set(name, rows);
    }
    return rows;
  };
  const copy = <T>(value: T): T => structuredClone(value);
  const read = <K extends CollectionName>(collection: K, filter?: Filter<K>) =>
    [...table(collection).values()]
      .filter(row => !filter || (row as unknown as Record<string, unknown>)[filter.field] === filter.equals)
      .map(copy) as EntityTypes[K][];
  const changed = (collection: CollectionName) => { for (const l of listeners) if (l.collection === collection) l.notify(); };

  return {
    async get(collection, id) { const row = table(collection).get(id); return row && copy(row) as never; },
    async list(collection, filter) { return read(collection, filter); },
    watch(collection, onChange, filter) {
      const entry = { collection, notify: () => onChange(read(collection, filter)) };
      listeners.add(entry);
      entry.notify();
      return () => { listeners.delete(entry); };
    },
    put(collection, rows) {
      const stamped = stamp(rows, clock());
      for (const row of stamped) table(collection).set(row.id, copy(row));
      if (stamped.length) changed(collection);
      return { rows: stamped as never, synced: Promise.resolve() };
    },
    remove(collection, ids) {
      let any = false;
      for (const id of ids) any = table(collection).delete(id) || any;
      if (any) changed(collection);
      return { synced: Promise.resolve() };
    },
  };
}
