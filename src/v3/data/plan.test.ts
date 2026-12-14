import { describe, expect, it } from 'vitest';
import type { Lesson, Review, StudySession, Topic } from '../../domain/entities';
import { bestStreak, errorTotals, pace, pickNow, questionsBetween, questionsByDay, redistributeAll, reviewForecast } from './plan';

const base = { createdAt: 0, updatedAt: 0 };
const lesson = (id: string, extra: Partial<Lesson> = {}): Lesson =>
  ({ ...base, id, scheduleId: 's', subjectId: 'x', title: id, order: 0, status: 'pending', ...extra }) as Lesson;
const topic = (id: string, dueAt?: string): Topic =>
  ({ ...base, id, title: id, subjectId: 'x', lessonIds: [], ...(dueAt ? { memory: { model: 'fsrs-7', dueAt, stability: 3, difficulty: 5, reps: 1, lapses: 0, lastReviewAt: '2026-12-01' } } : {}) });
const at = (date: string) => new Date(`${date}T12:00:00`).getTime();

describe('study plan numbers', () => {
  it('counts questions from reviews and from sessions without a review, once', () => {
    const reviews = [{ ...base, id: 'r', targetKind: 'topic', targetId: 't', at: 0, date: '2026-12-10', rating: 3, questions: { correct: 8, total: 10 } }] as Review[];
    const sessions = [
      { ...base, id: 's1', date: '2026-12-10', kind: 'questions', minutes: 20, questions: { correct: 8, total: 10 }, reviewId: 'r' },
      { ...base, id: 's2', date: '2026-12-11', kind: 'questions', minutes: 20, questions: { correct: 3, total: 5 } },
    ] as StudySession[];
    const byDay = questionsByDay(reviews, sessions);
    expect(byDay.get('2026-12-10')).toEqual({ correct: 8, total: 10 });
    expect(questionsBetween(byDay, '2026-12-01', '2026-12-31')).toEqual({ correct: 11, total: 15 });
  });

  it('adds error reasons, most frequent first', () => {
    const totals = errorTotals([{ errors: { unknown: 2, careless: 1 } }, { errors: { careless: 3 } }, {}]);
    expect(totals[0]).toMatchObject({ id: 'careless', count: 4 });
    expect(totals[1]).toMatchObject({ id: 'unknown', count: 2 });
  });

  it('compares the recent pace with what the exam date requires', () => {
    const lessons = [
      ...Array.from({ length: 8 }, (_, i) => lesson(`d${i}`, { status: 'done', doneAt: at('2026-12-05') })),
      ...Array.from({ length: 92 }, (_, i) => lesson(`p${i}`)),
    ];
    const p = pace(lessons, '2026-12-13', '2027-03-15');
    expect(p).toMatchObject({ total: 100, seen: 8, daysLeft: 92, current: 2, status: 'behind' });
    expect(p.needed).toBe(7);
    expect(pace(lessons, '2026-12-13').status).toBe('no-goal');
  });

  it('forecasts reviews per day, overdue ones on today', () => {
    const f = reviewForecast([topic('a', '2026-12-01'), topic('b', '2026-12-13'), topic('c', '2026-12-15'), topic('d', '2027-02-01'), topic('e')], '2026-12-13', 7);
    expect(f.map(d => d.count)).toEqual([2, 0, 1, 0, 0, 0, 0]);
  });

  it('finds the longest run of study days', () => {
    expect(bestStreak(new Set(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06']))).toBe(3);
    expect(bestStreak(new Set())).toBe(0);
  });

  it('picks a late review first, then the day’s lesson', () => {
    const today = '2026-12-13';
    const todays = [lesson('aula', { date: today })];
    expect(pickNow([topic('late', '2026-12-10')], todays, today)).toMatchObject({ kind: 'review', late: 3 });
    expect(pickNow([topic('due', today)], todays, today)).toMatchObject({ kind: 'lesson' });
    expect(pickNow([topic('due', today)], todays, today, true)).toMatchObject({ kind: 'review', minutes: 30, questions: 10 });
    expect(pickNow([], [], today)).toEqual({ kind: 'none' });
  });
});

describe('redistributeAll', () => {
  const week = [0, 120, 120, 120, 120, 120, 60] as const;
  const lessons = [
    lesson('c', { date: '2026-12-15', durationMinutes: 60, scheduleId: 's1', order: 2 }),
    lesson('a', { date: '2026-12-10', durationMinutes: 60, scheduleId: 's1', order: 1 }),
    lesson('b', { date: '2026-12-12', durationMinutes: 60, scheduleId: 's2', order: 1 }),
    lesson('done', { date: '2026-12-09', status: 'done' }),
    lesson('undated'),
  ];

  it('moves late lessons of every plan into one queue from today, keeping their order', () => {
    const moved = redistributeAll(lessons, '2026-12-14', [...week]);
    const date = new Map(moved.map(l => [l.id, l.date]));
    expect(date.get('a')).toBe('2026-12-14');
    expect(moved.some(l => l.id === 'done' || l.id === 'undated')).toBe(false);
    const all = ['a', 'b', 'c'].map(id => date.get(id) ?? lessons.find(l => l.id === id)?.date ?? '');
    expect([...all].sort()).toEqual(all);
    expect(all.every(d => d >= '2026-12-14')).toBe(true);
  });
});
