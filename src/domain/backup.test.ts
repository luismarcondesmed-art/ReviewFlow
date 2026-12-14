import { describe, expect, it } from 'vitest';
import { buildBackup, countRows, parseBackup, planRestore } from './backup';
import type { Subject, Task } from './entities';

const subject = (id: string, updatedAt: number): Subject => ({ id, name: id, createdAt: 1, updatedAt });
const task = (id: string, updatedAt: number): Task => ({ id, title: id, date: '2026-12-14', done: false, order: 1, createdAt: 1, updatedAt });

describe('backup', () => {
  it('round-trips through JSON', () => {
    const backup = buildBackup({ subjects: [subject('b', 2), subject('a', 3)], tasks: [task('t', 5)], lessons: [] }, 99);
    expect(Object.keys(backup.collections)).toEqual(['subjects', 'tasks']);
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok && parsed.backup).toEqual(backup);
    expect(countRows(backup.collections)).toBe(3);
  });

  it('rejects other files and skips what it does not know', () => {
    expect(parseBackup('{').ok).toBe(false);
    expect(parseBackup(JSON.stringify({ format: 'reviewflow.schedule', version: 1 })).ok).toBe(false);
    const parsed = parseBackup(JSON.stringify({ format: 'reviewflow.backup', version: 1, collections: { subjects: [subject('a', 1), { id: 5 }], weird: [] } }));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.collections.subjects).toHaveLength(1);
    expect(parsed.skipped).toEqual(['1 item(ns) inválido(s) em “subjects”', 'coleção desconhecida “weird”']);
  });

  it('restores missing and newer rows only, never deleting', () => {
    const backup = buildBackup({ subjects: [subject('new', 1), subject('newer', 9), subject('older', 1)] }, 0);
    const plan = planRestore(backup, { subjects: [subject('newer', 5), subject('older', 5), subject('only-here', 5)] });
    expect(plan.writes.subjects?.map(s => s.id)).toEqual(['new', 'newer']);
    expect([plan.added, plan.updated, plan.kept]).toEqual([1, 1, 1]);
  });
});
