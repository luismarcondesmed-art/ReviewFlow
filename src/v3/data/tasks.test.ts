import { describe, expect, it } from 'vitest';
import type { Task } from '../../domain/entities';
import { nextOrder, tasksForDay } from './tasks';

const task = (id: string, date: string, order: number, done = false): Task => ({ id, title: id, date, order, done, createdAt: 0, updatedAt: 0 });

describe('tasksForDay', () => {
  const tasks = [task('old-open', '2026-12-10', 1), task('old-done', '2026-12-10', 2, true), task('b', '2026-12-14', 2), task('a', '2026-12-14', 1), task('done', '2026-12-14', 3, true), task('tomorrow', '2026-12-15', 1)];

  it('carries unfinished tasks from earlier days into today, pending first', () => {
    expect(tasksForDay(tasks, '2026-12-14', '2026-12-14').map(t => t.id)).toEqual(['old-open', 'a', 'b', 'done']);
  });

  it('shows only that day for other days', () => {
    expect(tasksForDay(tasks, '2026-12-15', '2026-12-14').map(t => t.id)).toEqual(['tomorrow']);
    expect(tasksForDay(tasks, '2026-12-10', '2026-12-14').map(t => t.id)).toEqual(['old-open', 'old-done']);
  });

  it('numbers new tasks after the last one', () => {
    expect(nextOrder([])).toBe(1);
    expect(nextOrder(tasks)).toBe(4);
  });
});
