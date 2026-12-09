import type { AreaType, ImportanceType, Review, Simulado, Topic, UserConfig } from '../types';
import { calculateNextLoad, generateId, generateSmartSchedule, getTodayStr } from '../utils';
import { withNextFSRSReview } from './fsrsService';

// Pure study-domain transitions used by the app shell. They never mutate their inputs
// and always stamp updatedAt so sync merges pick the change up.

export type ReviewResult = { correct: number; total: number; difficulty: string; timeSpent?: number };
export type ReviewRef = { tId: string; rIdx: number };

const difficultyOf = (value: string): Review['difficulty'] =>
  value === 'easy' || value === 'medium' || value === 'hard' ? value : null;

const touchesDifficultLesson = (lessons: string[] | undefined, exams: Simulado[]) =>
  !!lessons?.some(lesson => exams.some(exam => exam.difficultyLessons?.includes(lesson)));

/** Soft-deletes an item; deletion wins over concurrent edits for one second. */
export function softDelete<T extends { id: string; updatedAt?: number; deleted?: boolean; deletedAt?: unknown }>(items: T[], id: string, now = Date.now()): T[] {
  const stamp = now + 1000;
  return items.map(item => item.id === id ? { ...item, deleted: true, deletedAt: null, updatedAt: stamp } : item);
}

export function createTopic(draft: Topic, topics: Topic[], config: UserConfig, now = Date.now()): Topic {
  const id = generateId();
  const customSettings = draft.customSettings || (config.customReviewIntervals?.length
    ? { intervals: config.customReviewIntervals, baseQuestions: draft.reviews?.[0]?.targetQ || 25 }
    : undefined);
  const schedule = generateSmartSchedule(draft.studyDate, config.examDate, draft.importance, topics, id, customSettings);
  return { ...draft, id, reviews: config.useFSRS ? schedule.slice(0, 1) : schedule, deleted: false, updatedAt: now };
}

export type AggregatedTopicInput = {
  title: string; area: AreaType; lessons: string[]; priority: ImportanceType;
  baseQuestions?: number; blockId?: string; tags?: string[];
};

/** Creates a topic from schedule lessons, or refreshes the existing topic with the same title. */
export function upsertAggregatedTopic(topics: Topic[], exams: Simulado[], config: UserConfig, input: AggregatedTopicInput, now = Date.now()) {
  const { title, area, lessons, priority, baseQuestions, blockId, tags } = input;
  const hasDifficultLesson = touchesDifficultLesson(lessons, exams);
  const existing = topics.find(t => t.title === title && !t.deleted);
  if (existing) {
    const reviews = existing.reviews.map(r => {
      if (r.done) return r;
      let targetQ = calculateNextLoad(existing.importance, null, r.type, null, existing.reviews[0]?.targetQ);
      if (hasDifficultLesson) targetQ = Math.ceil(targetQ * 1.1);
      return { ...r, targetQ };
    });
    const updated: Topic = { ...existing, linkedLessons: lessons, hasDifficultLesson, source: blockId || existing.source, tags: tags || existing.tags, reviews, updatedAt: now };
    return { created: false, topic: updated, topics: topics.map(t => t.id === existing.id ? updated : t) };
  }
  const id = generateId();
  const today = getTodayStr();
  // baseQuestions keeps the load suggested by the schedule's question generator.
  let reviews = generateSmartSchedule(today, config.examDate, priority, topics, id, undefined, baseQuestions);
  if (config.useFSRS) reviews = reviews.slice(0, 1);
  if (hasDifficultLesson) reviews = reviews.map(r => ({ ...r, targetQ: Math.ceil(r.targetQ * 1.1) }));
  const topic: Topic = {
    id, title, area, subarea: tags?.length ? tags[0] : 'Cronograma', importance: priority, studyDate: today,
    reviews, linkedLessons: lessons, hasDifficultLesson, source: blockId, tags, deleted: false, updatedAt: now,
  };
  return { created: true, topic, topics: [topic, ...topics] };
}

export function validReviewResult({ correct, total }: Pick<ReviewResult, 'correct' | 'total'>) {
  return Number.isInteger(total) && total > 0 && Number.isInteger(correct) && correct >= 0 && correct <= total;
}

/** Records a review result and schedules what comes next (FSRS or fixed intervals). */
export function completeReview(topic: Topic, rIdx: number, result: ReviewResult, config: UserConfig, exams: Simulado[], now = new Date()): Topic {
  const current = topic.reviews[rIdx];
  if (!current || current.done) return topic;
  const { correct, total, difficulty, timeSpent } = result;
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
  const reviews = [...topic.reviews];
  reviews[rIdx] = { ...current, done: true, correct, total, difficulty: difficultyOf(difficulty), completedAt: now.toISOString(), timeSpent };
  if (config.useFSRS) {
    const targetQ = calculateNextLoad(topic.importance, difficulty, 'extra', accuracy / 100, reviews[0].targetQ);
    return withNextFSRSReview({ ...topic, reviews, updatedAt: now.getTime() }, config, targetQ, now);
  }
  if (rIdx + 1 < reviews.length) {
    let targetQ = calculateNextLoad(topic.importance, difficulty, reviews[rIdx + 1].type, accuracy / 100, topic.reviews[0].targetQ);
    if (touchesDifficultLesson(topic.linkedLessons, exams)) targetQ = Math.ceil(targetQ * 1.1);
    reviews[rIdx + 1] = { ...reviews[rIdx + 1], targetQ };
  }
  return { ...topic, reviews, updatedAt: now.getTime() };
}

/**
 * Marks a review done without asking for a score.
 * 2.0 behaviour, kept until the 3.0 review flow: records the planned load as fully correct.
 */
export function quickCompleteReview(topic: Topic, rIdx: number, config: UserConfig, now = new Date()): Topic {
  const current = topic.reviews[rIdx];
  if (!current || current.done) return topic;
  const targetQ = current.targetQ || 10;
  const reviews = [...topic.reviews];
  reviews[rIdx] = { ...current, done: true, correct: targetQ, total: targetQ, difficulty: 'medium', completedAt: now.toISOString() };
  const updated = { ...topic, reviews, updatedAt: now.getTime() };
  return config.useFSRS ? withNextFSRSReview(updated, config, targetQ, now) : updated;
}

export type HistoryEdit = { date: string; correct: number; total: number };

export function validHistoryEdit({ correct, total }: HistoryEdit) {
  return Number.isInteger(total) && total >= 1 && Number.isInteger(correct) && correct >= 0 && correct <= total;
}

/** Edits a past review; a moved completion date also moves completedAt so FSRS replays it correctly. */
export function editReviewHistory(topic: Topic, rIdx: number, edit: HistoryEdit, config: UserConfig, now = new Date()): Topic {
  const reviews = [...topic.reviews];
  const current = reviews[rIdx];
  if (current) {
    reviews[rIdx] = {
      ...current, date: edit.date, correct: edit.correct, total: edit.total,
      ...(current.done && current.date !== edit.date ? { completedAt: new Date(edit.date + 'T12:00:00').toISOString() } : {}),
    };
  }
  const updated = { ...topic, reviews, updatedAt: now.getTime() };
  return config.useFSRS && reviews[rIdx]?.done ? withNextFSRSReview(updated, config, reviews[0]?.targetQ || 20, now) : updated;
}

/** Re-plans every active topic after FSRS is enabled or its limits change. */
export function rescheduleForFSRS(topics: Topic[], config: UserConfig, now = Date.now()): Topic[] {
  return topics.map(t => {
    if (t.deleted) return t;
    if (!t.reviews.some(r => r.done)) return { ...t, reviews: t.reviews.slice(0, 1), updatedAt: now };
    const targetQ = t.reviews.find(r => !r.done)?.targetQ || t.reviews[0]?.targetQ || 20;
    return withNextFSRSReview({ ...t, updatedAt: now }, config, targetQ, new Date(now));
  });
}

export function fsrsSettingsChanged(previous: UserConfig, next: UserConfig) {
  return !!next.useFSRS && (!previous.useFSRS || next.fsrsRetention !== previous.fsrsRetention || next.fsrsMaximumInterval !== previous.fsrsMaximumInterval);
}

export function saveSimulado(exams: Simulado[], draft: Simulado, editingId: string | null, now = Date.now()) {
  const saved = { ...draft, id: draft.id || generateId(), updatedAt: now };
  const next = editingId ? exams.map(s => s.id === editingId ? saved : s) : [...exams, saved];
  return { saved, exams: next };
}
