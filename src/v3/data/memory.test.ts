import { describe, expect, it } from 'vitest';
import type { Review, Topic } from '../../domain/entities';
import { capForExam, focusList, questionStats, ratingFromQuestions, replayMemory, retentionFor, retrievability } from './memory';

const fsrs = { desiredRetention: 0.9, maximumIntervalDays: 365 };
let n = 0;
const review = (targetId: string, date: string, rating: 1 | 2 | 3 | 4, questions?: { correct: number; total: number }): Review => ({
  id: `r${n++}`, createdAt: 0, updatedAt: 0, targetKind: 'topic', targetId, date, at: new Date(`${date}T12:00:00`).getTime(), rating, questions,
});
const topic = (id: string, subjectId: string, extra: Partial<Topic> = {}): Topic => ({ id, createdAt: 0, updatedAt: 0, title: id, subjectId, lessonIds: [], ...extra });

describe('question-based FSRS-7', () => {
  it('turns accuracy into a grade and asks when there are too few questions', () => {
    expect(ratingFromQuestions(4, 10)).toBe(1);
    expect(ratingFromQuestions(6, 10)).toBe(2);
    expect(ratingFromQuestions(8, 10)).toBe(3);
    expect(ratingFromQuestions(9, 10)).toBe(4);
    expect(ratingFromQuestions(3, 4)).toBeUndefined();
    expect(ratingFromQuestions(11, 10)).toBeUndefined();
  });

  it('raises retention for important topics within bounds', () => {
    expect(retentionFor(0.9, 'essential')).toBeCloseTo(0.94);
    expect(retentionFor(0.95, 'essential')).toBe(0.97);
    expect(retentionFor(0.82, 'optional')).toBe(0.8);
  });

  it('replays reviews into a growing interval and never schedules the same day', () => {
    const first = replayMemory([review('a', '2026-12-01', 3)], fsrs)!;
    expect(first.dueAt > '2026-12-01').toBe(true);
    const second = replayMemory([review('a', '2026-12-01', 3), review('a', first.dueAt, 3, { correct: 8, total: 10 })], fsrs)!;
    expect(second.stability).toBeGreaterThan(first.stability);
    expect(second.reps).toBe(2);
    const failed = replayMemory([review('a', '2026-12-01', 3), review('a', first.dueAt, 1, { correct: 2, total: 10 })], fsrs)!;
    expect(failed.lapses).toBe(1);
    expect(failed.dueAt < second.dueAt).toBe(true);
    // Order of input does not matter.
    expect(replayMemory([review('a', first.dueAt, 3), review('a', '2026-12-01', 3)], fsrs)?.dueAt).toBe(second.dueAt);
  });

  it('estimates forgetting over time', () => {
    const m = replayMemory([review('a', '2026-12-01', 3)], fsrs)!;
    expect(retrievability(m, '2026-12-01')).toBe(1);
    expect(retrievability(m, '2027-01-01')!).toBeLessThan(retrievability(m, '2026-12-05')!);
  });

  it('counts questions by topic and subject and ranks where to focus', () => {
    const weak = topic('weak', 'port', { priority: 'essential' });
    const strong = topic('strong', 'mat');
    const reviews = [
      review('weak', '2026-12-01', 3), review('weak', '2026-12-05', 1, { correct: 3, total: 10 }),
      review('strong', '2026-12-01', 3), review('strong', '2026-12-05', 4, { correct: 10, total: 10 }),
    ];
    weak.memory = replayMemory(reviews.filter(r => r.targetId === 'weak'), fsrs);
    strong.memory = replayMemory(reviews.filter(r => r.targetId === 'strong'), fsrs);
    const stats = questionStats([weak, strong], reviews);
    expect(stats.all).toEqual({ correct: 13, total: 20 });
    expect(stats.bySubject.get('port')).toEqual({ correct: 3, total: 10 });
    const focus = focusList([weak, strong], reviews, '2026-12-10');
    expect(focus[0].topic.id).toBe('weak');
    expect(focus[0].reasons).toContain('acerto de 30%');
    // Questions logged with only a subject count for that subject; ones that became a review do not count twice.
    const session = { id: 's', createdAt: 0, updatedAt: 0, date: '2026-12-06', kind: 'questions' as const, minutes: 0, subjectId: 'port', questions: { correct: 5, total: 10 } };
    const withSessions = questionStats([weak, strong], reviews, [session, { ...session, id: 's2', reviewId: 'r' }]);
    expect(withSessions.bySubject.get('port')).toEqual({ correct: 8, total: 20 });
    expect(withSessions.all).toEqual({ correct: 18, total: 30 });
    // Hard subjects of the mock exams are named as a reason.
    expect(focusList([weak, strong], reviews, '2026-12-10', 5, new Set(['port']))[0].reasons).toContain('difícil nos simulados');
    // A topic with no problem is not listed just for being important.
    const fresh = topic('fresh', 'port', { priority: 'essential' });
    fresh.memory = replayMemory([review('fresh', '2026-12-10', 3)], fsrs);
    expect(focusList([fresh], [], '2026-12-10')).toEqual([]);
  });
});

describe('capForExam (reta final)', () => {
  it('brings a review that would fall after the exam into the last two weeks', () => {
    const due = capForExam('2027-04-01', '2027-01-10', '2027-03-15', 'topic-a');
    expect(due >= '2027-03-01' && due <= '2027-03-12').toBe(true);
  });

  it('leaves reviews before the exam, and topics already reviewed in the reta final, alone', () => {
    expect(capForExam('2027-02-01', '2027-01-10', '2027-03-15', 'a')).toBe('2027-02-01');
    expect(capForExam('2027-04-01', '2027-03-05', '2027-03-15', 'a')).toBe('2027-04-01');
    expect(capForExam('2027-04-01', '2027-01-10', undefined, 'a')).toBe('2027-04-01');
  });

  it('spreads topics over different days', () => {
    const days = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map(k => capForExam('2027-05-01', '2027-01-10', '2027-03-15', `t~${k}`)));
    expect(days.size).toBeGreaterThan(2);
  });
});
