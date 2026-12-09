import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { defaultProfile, newId, PROFILE_ID } from '../domain/entities';
import type { StudySchedule } from '../domain/schedule/format';
import { parseSchedule } from '../domain/schedule/validate';
import { STORES, StudyDb } from './studyDb';

async function openDb() {
  let t = 1_000;
  const db = await StudyDb.open({ indexedDB: new IDBFactory(), keyRange: IDBKeyRange, now: () => ++t });
  return db;
}

async function exampleSchedule(): Promise<StudySchedule> {
  const result = parseSchedule(await readFile('docs/cronograma-exemplo.json', 'utf8'));
  if (!result.ok) throw new Error('example is invalid');
  return result.schedule;
}

describe('StudyDb', () => {
  it('creates one store per entity', async () => {
    const factory = new IDBFactory();
    const db = await StudyDb.open({ indexedDB: factory });
    db.close();
    const raw = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = factory.open('reviewflow3');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    expect([...raw.objectStoreNames].sort()).toEqual([...STORES].sort());
    expect([...raw.transaction('lessons').objectStore('lessons').indexNames].sort()).toEqual(['date', 'scheduleId', 'updatedAt']);
    raw.close();
  });

  it('fails loudly without IndexedDB instead of opening empty', async () => {
    await expect(StudyDb.open({ indexedDB: null })).rejects.toThrow(/indisponível/);
  });

  it('stamps timestamps, soft-deletes and lists changes for sync', async () => {
    const db = await openDb();
    await db.put('profile', defaultProfile(0));
    const id = newId();
    const [topic] = await db.put('topics', { id, title: 'Limites', subject: 'Cálculo', lessonIds: [] });
    expect(topic.createdAt).toBeGreaterThan(0);
    expect(topic.updatedAt).toBe(topic.createdAt);
    expect((await db.get('profile', PROFILE_ID))?.fsrs.desiredRetention).toBe(0.9);

    await db.remove('topics', id);
    expect(await db.get('topics', id)).toBeUndefined();
    expect(await db.list('topics')).toEqual([]);
    const tomb = await db.get('topics', id, { includeDeleted: true });
    expect(tomb?.deleted).toBe(true);
    expect(tomb!.updatedAt).toBeGreaterThan(topic.updatedAt);
    expect((await db.changedSince('topics', topic.updatedAt)).map(t => t.id)).toEqual([id]);
  });

  it('imports a schedule and keeps progress when it is imported again', async () => {
    const db = await openDb();
    const file = await exampleSchedule();
    const first = await db.importSchedule(file);
    expect(first.stats).toEqual({ added: 4, updated: 0, removed: 0, kept: 0 });

    const lessons = await db.listBy('lessons', 'scheduleId', file.id);
    expect(lessons.map(l => l.id)).toEqual([
      'direito-constitucional-trf-2027/dc-01', 'direito-constitucional-trf-2027/dc-02',
      'direito-constitucional-trf-2027/dc-03', 'direito-constitucional-trf-2027/dc-04',
    ]);
    const done = lessons[0];
    await db.put('lessons', { ...done, status: 'done', doneAt: 5 });

    // The course moved one lesson, renamed another and dropped the last one.
    const [w1, w2] = file.blocks;
    const edited: StudySchedule = { ...file, blocks: [
      { ...w1, lessons: [{ ...w1.lessons[0], date: '2027-01-05' }, w1.lessons[1]] },
      { ...w2, lessons: [{ ...w2.lessons[0], title: 'Organização do Estado' }] },
    ] };
    const second = await db.importSchedule(edited);
    expect(second.stats).toEqual({ added: 0, updated: 2, removed: 1, kept: 1 });

    const after = await db.listBy('lessons', 'scheduleId', file.id);
    expect(after).toHaveLength(3);
    expect(after.find(l => l.sourceId === 'dc-01')).toMatchObject({ status: 'done', doneAt: 5, date: '2027-01-05' });
    expect((await db.get('lessons', `${file.id}/dc-04`, { includeDeleted: true }))?.deleted).toBe(true);
    expect((await db.get('schedules', file.id))?.blocks.map(b => b.id)).toEqual(['semana-1', 'semana-2']);
  });
});
