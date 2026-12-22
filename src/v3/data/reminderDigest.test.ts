import { describe, expect, it } from 'vitest';
import type { Card, Lesson, StudySession, Topic } from '../../domain/entities';
import { composeNotice, DIGEST_DAYS } from '../../domain/reminders';
import { buildDigest } from './reminderDigest';

const today = '2026-12-21';
const row = { createdAt: 0, updatedAt: 0 };
const memory = (dueAt: string) => ({ model: 'fsrs-7' as const, dueAt, stability: 1, difficulty: 5, reps: 1, lapses: 0 });
const topic = (id: string, dueAt?: string): Topic => ({ ...row, id, title: id, subjectId: 's', lessonIds: [], memory: dueAt ? memory(dueAt) : undefined });
const card = (id: string, dueAt?: string): Card => ({ ...row, id, deckId: 'd', front: 'f', back: 'b', memory: dueAt ? memory(dueAt) : undefined });
const lesson = (id: string, date: string, status: Lesson['status'] = 'pending'): Lesson => ({ ...row, id, scheduleId: 's', blockId: 'b', sourceId: id, order: 0, title: id, subjectId: 's', date, status });
const session = (date: string): StudySession => ({ ...row, id: date, date, kind: 'free', minutes: 30 });

describe('buildDigest', () => {
  const digest = buildDigest({
    topics: [topic('a', '2026-12-19'), topic('b', '2026-12-22'), topic('new')],
    cards: [card('c', '2026-12-23'), card('new')],
    lessons: [lesson('late', '2026-12-20'), lesson('today', today), lesson('done', '2026-12-01', 'done')],
    sessions: [session('2026-12-19'), session('2026-12-20')], reviews: [],
  }, today);

  it('counts what is due and late on each of the next days', () => {
    expect(digest.due.slice(0, 3)).toEqual([1, 2, 2]);
    expect(digest.cards.slice(0, 3)).toEqual([0, 0, 1]);
    expect(digest.late.slice(0, 2)).toEqual([1, 2]);
    expect(digest.due).toHaveLength(DIGEST_DAYS);
  });

  it('knows whether the streak is at risk', () => {
    expect(digest).toMatchObject({ streak: 2, lastActive: '2026-12-20' });
    const full = { ...digest, uid: 'u', updatedAt: 0 };
    expect(composeNotice(full, ['streak'], today)?.title).toBe('Sequência de 2 dias em risco');
    expect(composeNotice(full, ['streak'], '2026-12-22')).toBeUndefined();
  });
});
