import { describe, expect, it } from 'vitest';
import { addDays } from '../../domain/dates';
import type { Lesson } from '../../domain/entities';
import { activeDays, currentWeek, minutesOn, overdue, streak, upcomingLoad } from './stats';

const lesson = (over: Partial<Lesson>): Lesson => ({
  id: over.id ?? 'l', createdAt: 0, updatedAt: 0, scheduleId: 's', blockId: 'b', sourceId: 'x', order: 0,
  title: 'Aula', subjectId: 'calc', status: 'pending', ...over,
});
const noon = (date: string) => new Date(`${date}T12:00:00`).getTime();

describe('study stats', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts a streak ending today or yesterday', () => {
    const days = new Set(['2026-12-07', '2026-12-08', '2026-12-09']);
    expect(streak(days, '2026-12-09')).toBe(3);
    expect(streak(days, '2026-12-10')).toBe(3);
    expect(streak(days, '2026-12-11')).toBe(0);
  });

  it('collects active days from lessons, sessions and reviews', () => {
    const days = activeDays({
      lessons: [lesson({ status: 'done', doneAt: noon('2026-12-08') }), lesson({ status: 'pending' })],
      sessions: [{ id: 's', createdAt: 0, updatedAt: 0, date: '2026-12-09', kind: 'free', minutes: 30 }],
      reviews: [],
    });
    expect([...days].sort()).toEqual(['2026-12-08', '2026-12-09']);
  });

  it('builds a Monday-first week', () => {
    expect(currentWeek('2026-12-09')).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
    expect(currentWeek('2026-12-13')[0]).toBe('2026-12-07');
  });

  it('does not count a lesson twice when a session was logged for it', () => {
    const done = lesson({ id: 'a', status: 'done', doneAt: noon('2026-12-09'), durationMinutes: 50 });
    expect(minutesOn('2026-12-09', { lessons: [done], sessions: [] })).toBe(50);
    expect(minutesOn('2026-12-09', {
      lessons: [done],
      sessions: [{ id: 's', createdAt: 0, updatedAt: 0, date: '2026-12-09', kind: 'lesson', minutes: 35, lessonId: 'a' }],
    })).toBe(35);
  });

  it('plans the coming days and finds overdue lessons', () => {
    const lessons = [
      lesson({ id: 'a', date: '2026-12-09', durationMinutes: 40 }),
      lesson({ id: 'b', date: '2026-12-10', durationMinutes: 30, status: 'done' }),
      lesson({ id: 'c', date: '2026-12-01' }),
    ];
    const load = upcomingLoad(lessons, '2026-12-09', 3);
    expect(load.map(d => d.planned)).toEqual([40, 30, 0]);
    expect(overdue(lessons, '2026-12-09').map(l => l.id)).toEqual(['c']);
  });
});
