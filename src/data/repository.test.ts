import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { defaultProfile, PROFILE_ID, type Lesson } from '../domain/entities';
import type { StudySchedule } from '../domain/schedule/format';
import { parseSchedule } from '../domain/schedule/validate';
import { createMemoryRepository, importSchedule } from './repository';

async function exampleSchedule(): Promise<StudySchedule> {
  const result = parseSchedule(await readFile('docs/cronograma-exemplo.json', 'utf8'));
  if (!result.ok) throw new Error('example is invalid');
  return result.schedule;
}

function memory() {
  let t = 1_000;
  return createMemoryRepository(() => ++t);
}

describe('memory repository', () => {
  it('stamps timestamps and keeps createdAt on update', async () => {
    const repo = memory();
    repo.put('profile', [defaultProfile(0)]);
    const [first] = repo.put('topics', [{ id: 't1', title: 'Limites', subjectId: 'calculo', lessonIds: [] }]).rows;
    const [second] = repo.put('topics', [{ ...first, title: 'Limites laterais' }]).rows;
    expect(second.createdAt).toBe(first.createdAt);
    expect(second.updatedAt).toBeGreaterThan(first.updatedAt);
    expect((await repo.get('profile', PROFILE_ID))?.weeklyMinutes).toHaveLength(7);
  });

  it('notifies watchers with the filtered rows', async () => {
    const repo = memory();
    const seen: string[][] = [];
    const stop = repo.watch('cards', rows => seen.push(rows.map(r => r.id)), { field: 'deckId', equals: 'd1' });
    repo.put('cards', [{ id: 'c1', deckId: 'd1', front: 'a', back: 'b' }, { id: 'c2', deckId: 'd2', front: 'a', back: 'b' }]);
    repo.remove('cards', ['c1']);
    stop();
    repo.put('cards', [{ id: 'c3', deckId: 'd1', front: 'a', back: 'b' }]);
    expect(seen).toEqual([[], ['c1'], []]);
  });

  it('returns copies, so callers cannot mutate stored data', async () => {
    const repo = memory();
    repo.put('subjects', [{ id: 's', name: 'Física' }]);
    const row = await repo.get('subjects', 's');
    if (!row) throw new Error('missing subject');
    row.name = 'mudado';
    expect((await repo.get('subjects', 's'))?.name).toBe('Física');
  });
});

describe('importSchedule', () => {
  it('creates subjects and lessons, then keeps progress on re-import', async () => {
    const repo = memory();
    const file = await exampleSchedule();
    const first = await importSchedule(repo, file);
    expect(first.stats).toEqual({ added: 4, updated: 0, removed: 0, kept: 0, newSubjects: 1 });
    expect((await repo.list('subjects')).map(s => s.name)).toEqual(['Direito Constitucional']);

    const lessons = await repo.list('lessons', { field: 'scheduleId', equals: file.id });
    expect(lessons.map(l => l.id)).toEqual([
      'direito-constitucional-trf-2027~dc-01', 'direito-constitucional-trf-2027~dc-02',
      'direito-constitucional-trf-2027~dc-03', 'direito-constitucional-trf-2027~dc-04',
    ]);
    expect(lessons.every(l => l.subjectId === 'direito-constitucional')).toBe(true);
    repo.put('lessons', [{ ...lessons[0], status: 'done', doneAt: 5 } satisfies Lesson]);

    // The course moved one lesson, renamed another, dropped one and added a new subject.
    const [w1, w2] = file.blocks;
    const edited: StudySchedule = { ...file, blocks: [
      { ...w1, lessons: [{ ...w1.lessons[0], date: '2027-01-05' }, w1.lessons[1]] },
      { ...w2, lessons: [{ ...w2.lessons[0], title: 'Organização do Estado' }, { id: 'pt-01', title: 'Crase', subject: 'Português' }] },
    ] };
    const second = await importSchedule(repo, edited);
    expect(second.stats).toEqual({ added: 1, updated: 2, removed: 1, kept: 1, newSubjects: 1 });

    const after = await repo.list('lessons', { field: 'scheduleId', equals: file.id });
    expect(after).toHaveLength(4);
    expect(after.find(l => l.sourceId === 'dc-01')).toMatchObject({ status: 'done', doneAt: 5, date: '2027-01-05' });
    expect(await repo.get('lessons', `${file.id}~dc-04`)).toBeUndefined();
    expect((await repo.list('subjects')).map(s => s.id).sort()).toEqual(['direito-constitucional', 'portugues']);
  });
});
