import { describe, expect, it } from 'vitest';
import { addDays } from '../../domain/dates';
import type { Lesson, StudySession } from '../../domain/entities';
import { agendaMonth, activeDays, bestStreak, consistency, currentWeek, loadLevel, minutesBySubject, minutesOn, overdue, REVIEW_MINUTES, streak, hardSubjects, weeklyTotals } from './stats';
import { defaultProfile } from '../../domain/entities';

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
    expect(overdue(lessons, '2026-12-09').map(l => l.id)).toEqual(['c']);
  });
});

describe('mock exams', () => {
  const exam = (id: string, date: string, subjectIds?: string[]) => ({ id, title: id, date, total: 10, correct: 5, createdAt: 0, updatedAt: 0, ...(subjectIds ? { subjectIds } : {}) });

  it('count as a study day', () => {
    expect([...activeDays({ lessons: [], sessions: [], reviews: [], exams: [exam('a', '2026-12-09')] })]).toEqual(['2026-12-09']);
  });

  it('point at the hard subjects of the last three', () => {
    const exams = [exam('old', '2026-01-01', ['port']), exam('a', '2026-10-01', ['mat']), exam('b', '2026-11-01'), exam('c', '2026-12-01', ['cardio'])];
    expect([...hardSubjects(exams)].sort()).toEqual(['cardio', 'mat']);
  });
});

describe('agendaMonth', () => {
  const profile = defaultProfile(0); // Sunday off, 120 min on weekdays, 60 on Saturday

  it('lays the month out in whole Monday-first weeks', () => {
    const days = agendaMonth('2026-12', [], [], '2026-12-14', profile);
    expect(days[0].date).toBe('2026-11-30');
    expect(days.at(-1)?.date).toBe('2027-01-03');
    expect(days.length % 7).toBe(0);
  });

  it('adds pending lesson minutes and review time, counting overdue reviews today', () => {
    const lessons = [
      lesson({ id: 'a', date: '2026-12-15', durationMinutes: 60 }),
      lesson({ id: 'b', date: '2026-12-15', durationMinutes: 30, status: 'done' }),
    ];
    const days = agendaMonth('2026-12', lessons, ['2026-12-10', '2026-12-14', '2026-12-15'], '2026-12-14', profile);
    const today = days.find(d => d.date === '2026-12-14');
    const tue = days.find(d => d.date === '2026-12-15');
    expect(today?.reviews).toBe(2);
    expect(tue?.lessons).toHaveLength(2);
    expect(tue?.minutes).toBe(60 + REVIEW_MINUTES);
    expect(tue?.available).toBe(120);
  });

  it('rates the load against the time available', () => {
    expect(loadLevel({ minutes: 0, available: 0 })).toBe('off');
    expect(loadLevel({ minutes: 60, available: 120 })).toBe('light');
    expect(loadLevel({ minutes: 120, available: 120 })).toBe('full');
    expect(loadLevel({ minutes: 200, available: 120 })).toBe('over');
    expect(loadLevel({ minutes: 30, available: 0 })).toBe('over');
  });
});

describe('detailed progress', () => {
  const session = (date: string, minutes: number, over: Partial<StudySession> = {}): StudySession =>
    ({ id: `${date}-${minutes}`, date, kind: 'study', minutes, createdAt: 0, updatedAt: 0, ...over }) as StudySession;

  it('finds the best streak anywhere in the history', () => {
    expect(bestStreak(new Set(['2026-01-01', '2026-01-02', '2026-01-03', '2026-02-01', '2026-02-02']))).toBe(3);
    expect(bestStreak(new Set())).toBe(0);
  });

  it('totals weeks, recent consistency and minutes per subject', () => {
    const today = '2026-12-16'; // Wednesday
    const sessions = [session('2026-12-14', 60, { subjectId: 'cardio' }), session('2026-12-16', 30, { subjectId: 'pneumo' }), session('2026-12-08', 45, { subjectId: 'cardio' })];
    const done = lesson({ id: 'l1', subjectId: 'pneumo', status: 'done', doneAt: new Date(2026, 11, 15, 10).getTime(), durationMinutes: 90 });
    const activity = { lessons: [done], sessions, reviews: [] };
    expect(weeklyTotals(activity, today, 2)).toEqual([{ start: '2026-12-07', minutes: 45 }, { start: '2026-12-14', minutes: 180 }]);
    expect(consistency(activity, today, 7)).toEqual({ studied: 3, minutes: 180, perStudyDay: 60 });
    expect(minutesBySubject(activity, '2026-12-10')).toEqual([['pneumo', 120], ['cardio', 60]]);
  });
});
