import { describe, expect, it } from 'vitest';
import type { Review, Simulado, Topic, UserConfig } from '../types';
import {
  completeReview, createTopic, editReviewHistory, fsrsSettingsChanged, quickCompleteReview,
  rescheduleForFSRS, saveSimulado, softDelete, upsertAggregatedTopic, validHistoryEdit, validReviewResult,
} from './studyActions';
import { applyBackup, buildBackup } from './backup';

const fsrs: UserConfig = { examDate: '', targetAccuracy: 80, useFSRS: true };
const fixed: UserConfig = { examDate: '', targetAccuracy: 80, useFSRS: false };
const review = (over: Partial<Review> = {}): Review => ({ type: 'R0', label: 'Estudo', date: '2026-01-01', done: false, correct: 0, total: 0, targetQ: 20, ...over });
const topic = (over: Partial<Topic> = {}): Topic => ({ id: 't1', title: 'Álgebra', area: 'exatas', subarea: '', importance: 'medium', studyDate: '2026-01-01', reviews: [review()], updatedAt: 1, ...over });
const exam = (over: Partial<Simulado> = {}): Simulado => ({ id: 's1', name: 'Prova', year: '2026', dateTaken: '2026-01-01', totalQuestions: 10, correctCount: 5, updatedAt: 1, ...over } as Simulado);
const now = new Date('2026-01-01T13:00:00');

describe('topic lifecycle', () => {
  it('creates a single pending review under FSRS and a full plan with fixed intervals', () => {
    expect(createTopic(topic(), [], fsrs).reviews).toHaveLength(1);
    expect(createTopic(topic(), [], fixed).reviews.length).toBeGreaterThan(1);
  });

  it('soft-deletes with a stamp that beats concurrent edits', () => {
    const [deleted, other] = softDelete([topic(), topic({ id: 't2' })], 't1', 1000);
    expect(deleted).toMatchObject({ deleted: true, deletedAt: null, updatedAt: 2000 });
    expect(other.deleted).toBeUndefined();
  });

  it('upserts schedule topics by title and raises load for difficult lessons', () => {
    const first = upsertAggregatedTopic([], [], fixed, { title: 'Cardio', area: 'geral', lessons: ['IC'], priority: 'high' });
    expect(first.created).toBe(true);
    const second = upsertAggregatedTopic(first.topics, [exam({ difficultyLessons: ['IC'] })], fixed, { title: 'Cardio', area: 'geral', lessons: ['IC', 'HAS'], priority: 'high' });
    expect(second.created).toBe(false);
    expect(second.topics).toHaveLength(1);
    expect(second.topic.linkedLessons).toEqual(['IC', 'HAS']);
    expect(second.topic.hasDifficultLesson).toBe(true);
    const pending = (t: Topic) => t.reviews.filter(r => !r.done).map(r => r.targetQ);
    pending(second.topic).forEach((q, i) => expect(q).toBeGreaterThanOrEqual(pending(first.topic)[i]));
  });
});

describe('reviews', () => {
  it('validates scores', () => {
    expect(validReviewResult({ correct: 8, total: 10 })).toBe(true);
    expect(validReviewResult({ correct: 11, total: 10 })).toBe(false);
    expect(validReviewResult({ correct: 0, total: 0 })).toBe(false);
    expect(validHistoryEdit({ date: '2026-01-01', correct: 1.5, total: 2 })).toBe(false);
  });

  it('completes a review and schedules one FSRS review ahead', () => {
    const done = completeReview(topic(), 0, { correct: 8, total: 10, difficulty: 'medium' }, fsrs, [], now);
    expect(done.reviews[0]).toMatchObject({ done: true, correct: 8, total: 10, difficulty: 'medium' });
    expect(done.reviews.filter(r => !r.done)).toHaveLength(1);
    expect(done.fsrsCard?.model).toBe('fsrs-7');
  });

  it('does not mutate the next fixed review in place', () => {
    const original = topic({ reviews: [review(), review({ type: 'R1', date: '2026-01-02' })] });
    const snapshot = JSON.stringify(original);
    const done = completeReview(original, 0, { correct: 3, total: 10, difficulty: 'hard' }, fixed, [], now);
    expect(JSON.stringify(original)).toBe(snapshot);
    expect(done.reviews[1]).not.toBe(original.reviews[1]);
  });

  it('ignores already completed reviews', () => {
    const t = topic({ reviews: [review({ done: true, correct: 5, total: 10 })] });
    expect(completeReview(t, 0, { correct: 1, total: 10, difficulty: 'easy' }, fsrs, [], now)).toBe(t);
    expect(quickCompleteReview(t, 0, fsrs, now)).toBe(t);
  });

  it('quick completion records the planned load', () => {
    const done = quickCompleteReview(topic(), 0, fixed, now);
    expect(done.reviews[0]).toMatchObject({ done: true, correct: 20, total: 20 });
  });

  it('moving a completed review also moves completedAt', () => {
    const t = topic({ reviews: [review({ done: true, correct: 5, total: 10, completedAt: '2026-01-01T12:00:00.000Z' })] });
    const edited = editReviewHistory(t, 0, { date: '2025-12-30', correct: 9, total: 10 }, fixed, now);
    expect(edited.reviews[0].completedAt).toBe(new Date('2025-12-30T12:00:00').toISOString());
    expect(edited.reviews[0].correct).toBe(9);
  });
});

describe('settings and exams', () => {
  it('detects FSRS changes and re-plans active topics only', () => {
    expect(fsrsSettingsChanged(fixed, fsrs)).toBe(true);
    expect(fsrsSettingsChanged(fsrs, { ...fsrs })).toBe(false);
    expect(fsrsSettingsChanged(fsrs, { ...fsrs, fsrsRetention: 0.85 })).toBe(true);
    const deleted = topic({ id: 'gone', deleted: true });
    const [kept, replanned] = rescheduleForFSRS([deleted, topic({ reviews: [review(), review({ type: 'R1' })] })], fsrs, 5);
    expect(kept).toBe(deleted);
    expect(replanned.reviews).toHaveLength(1);
  });

  it('saves new and edited exams', () => {
    const added = saveSimulado([], exam({ id: '' }), null, 7);
    expect(added.exams).toHaveLength(1);
    expect(added.saved.id).not.toBe('');
    const edited = saveSimulado(added.exams, { ...added.saved, name: 'Nova' }, added.saved.id, 8);
    expect(edited.exams).toEqual([{ ...added.saved, name: 'Nova', updatedAt: 8 }]);
  });
});

describe('backup', () => {
  it('round-trips and tombstones items missing from the backup', () => {
    const state = { topics: [topic(), topic({ id: 't2', updatedAt: 50 })], simulados: [exam()], config: fixed, scheduleProgress: {}, dailyNotes: {} };
    const backup = buildBackup({ ...state, topics: [state.topics[0]] }, now);
    expect(backup.version).toBe(2);
    const next = applyBackup(state, backup, 10);
    expect(next.topics.find(t => t.id === 't2')).toMatchObject({ deleted: true, updatedAt: 51 });
    expect(next.topics.find(t => t.id === 't1')).toMatchObject({ updatedAt: 51 });
    expect(next.simulados).toHaveLength(1);
  });
});
