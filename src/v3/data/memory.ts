import { dateChrono, defineScheduler, Rating } from 'ts-fsrs';
import { schedulerDesiredRetentionMiddleware, schedulerMaximumIntervalMiddleware } from 'ts-fsrs/middlewares';
import { FSRS7_DEFAULT_WEIGHTS, FSRS7Model } from 'ts-fsrs/models/fsrs-7';
import { addDays, localDate } from '../../domain/dates';
import type { LocalDate, MemoryState, Profile, Review, ReviewRating, StudySession, Topic } from '../../domain/entities';
import type { SchedulePriority } from '../../domain/schedule/format';

// Question-based spaced repetition: accuracy on a block of questions becomes an FSRS-7 grade, and the
// topic's memory state is always rebuilt by replaying its reviews in order (no hidden mutable state).

/** Fewer questions than this say little about recall: the student picks the grade instead. */
export const MIN_QUESTIONS_FOR_AUTO = 5;

export const RATING_LABELS: Record<ReviewRating, string> = { 1: 'De novo', 2: 'Difícil', 3: 'Bom', 4: 'Fácil' };

/** <50% again, 50–69% hard, 70–89% good, ≥90% easy. */
export function ratingFromQuestions(correct: number, total: number): ReviewRating | undefined {
  if (total < MIN_QUESTIONS_FOR_AUTO || correct < 0 || correct > total) return undefined;
  const a = correct / total;
  return a < 0.5 ? 1 : a < 0.7 ? 2 : a < 0.9 ? 3 : 4;
}

/** Important topics are reviewed more often: retention target moves with priority, within FSRS-safe bounds. */
export function retentionFor(base: number, priority?: SchedulePriority) {
  const shift = priority === 'essential' ? 0.04 : priority === 'high' ? 0.02 : priority === 'low' ? -0.03 : priority === 'optional' ? -0.05 : 0;
  return Math.min(0.97, Math.max(0.8, base + shift));
}

const definition = defineScheduler({ model: FSRS7Model, chrono: dateChrono })
  .use(schedulerDesiredRetentionMiddleware)
  .use(schedulerMaximumIntervalMiddleware);

const GRADE = {
  1: Rating.Again, 2: Rating.Hard, 3: Rating.Good, 4: Rating.Easy,
} as const;

const timeOf = (r: Review) => new Date(r.at || `${r.date}T12:00:00`);

/** Reviews in the last FINAL_DAYS before the exam make up the reta final. */
export const FINAL_DAYS = 14;

/**
 * Reta final: a topic whose next review would fall on or after the exam, and that was not reviewed in
 * the final stretch, is brought back inside it. Topics are spread over the stretch (by id) so they do
 * not all land on the same day; the last 2 days before the exam stay free.
 */
export function capForExam(dueAt: LocalDate, lastReview: LocalDate, examDate: LocalDate | undefined, key: string): LocalDate {
  if (!examDate || dueAt < examDate || lastReview >= examDate) return dueAt;
  const finalStart = addDays(examDate, -FINAL_DAYS);
  if (lastReview >= finalStart) return dueAt;
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const spread = FINAL_DAYS - 2;
  const day = addDays(finalStart, hash % spread);
  return day > lastReview ? day : addDays(lastReview, 1);
}

/** Replays a topic's reviews (any order in, chronological replay) into its FSRS-7 memory state. */
export function replayMemory(
  reviews: Review[], fsrs: Profile['fsrs'], priority?: SchedulePriority, exam?: { date?: LocalDate; key: string },
): MemoryState | undefined {
  const history = [...reviews].sort((a, b) => timeOf(a).getTime() - timeOf(b).getTime());
  if (history.length === 0) return undefined;
  const scheduler = definition.create({
    config: {
      weights: FSRS7_DEFAULT_WEIGHTS, fractionalDays: false,
      desiredRetention: retentionFor(fsrs.desiredRetention, priority),
      maximumInterval: Math.max(1, Math.min(36500, fsrs.maximumIntervalDays)),
    },
  });
  let card = scheduler.newCard({ now: timeOf(history[0]) });
  let lapses = 0;
  for (const r of history) {
    if (r.rating === 1) lapses++;
    card = scheduler.review({ card, grade: GRADE[r.rating], now: timeOf(r) }).card;
  }
  const last = history[history.length - 1];
  // A review is never due again on the same day it was done.
  const due = localDate(new Date(card.dueAt));
  const dueAt = capForExam(due > last.date ? due : addDays(last.date, 1), last.date, exam?.date, exam?.key ?? '');
  const c = card as unknown as { stability: number; stabilityFast?: number; difficulty: number };
  return {
    model: 'fsrs-7', dueAt, stability: c.stability, ...(c.stabilityFast !== undefined ? { stabilityFast: c.stabilityFast } : {}),
    difficulty: c.difficulty, reps: history.length, lapses, lastReviewAt: last.date,
  };
}

const daysBetween = (from: LocalDate, to: LocalDate) =>
  Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86_400_000);

/** Estimated chance of remembering the topic today (FSRS power forgetting curve). */
export function retrievability(memory: MemoryState | undefined, today: LocalDate) {
  if (!memory?.lastReviewAt || memory.stability <= 0) return undefined;
  const t = Math.max(0, daysBetween(memory.lastReviewAt, today));
  return (1 + (19 / 81) * (t / memory.stability)) ** -0.5;
}

export const daysLate = (memory: MemoryState | undefined, today: LocalDate) =>
  memory && memory.dueAt < today ? daysBetween(memory.dueAt, today) : 0;

/* ── Question statistics ──────────────────────────────────────────────── */

export interface Score { correct: number; total: number }
export const accuracy = (s: Score) => (s.total > 0 ? s.correct / s.total : undefined);
const add = (s: Score, r: Pick<Review, 'questions'>) => ({ correct: s.correct + (r.questions?.correct ?? 0), total: s.total + (r.questions?.total ?? 0) });

/**
 * Right and wrong answers in all, by topic and by subject. `sessions` adds the questions logged with only
 * a subject (no topic, so no review): without them the subject's accuracy would ignore part of the study.
 */
export function questionStats(topics: Topic[], reviews: Review[], sessions: StudySession[] = [], since?: LocalDate) {
  const topicById = new Map(topics.map(t => [t.id, t]));
  const byTopic = new Map<string, Score>();
  const bySubject = new Map<string, Score>();
  let all: Score = { correct: 0, total: 0 };
  for (const r of reviews) {
    if (r.targetKind !== 'topic' || !r.questions || (since && r.date < since)) continue;
    const topic = topicById.get(r.targetId);
    if (!topic) continue;
    all = add(all, r);
    byTopic.set(topic.id, add(byTopic.get(topic.id) ?? { correct: 0, total: 0 }, r));
    bySubject.set(topic.subjectId, add(bySubject.get(topic.subjectId) ?? { correct: 0, total: 0 }, r));
  }
  for (const s of sessions) {
    if (!s.questions || s.reviewId || (since && s.date < since)) continue;
    all = add(all, s);
    const topic = s.topicId ? topicById.get(s.topicId) : undefined;
    if (topic) byTopic.set(topic.id, add(byTopic.get(topic.id) ?? { correct: 0, total: 0 }, s));
    const subjectId = topic?.subjectId ?? s.subjectId;
    if (subjectId) bySubject.set(subjectId, add(bySubject.get(subjectId) ?? { correct: 0, total: 0 }, s));
  }
  return { all, byTopic, bySubject };
}

/* ── Where to focus ───────────────────────────────────────────────────── */

const PRIORITY_WEIGHT: Record<SchedulePriority, number> = { essential: 1.5, high: 1.25, medium: 1, low: 0.8, optional: 0.6 };

export interface FocusItem { topic: Topic; score: number; reasons: string[] }

/**
 * Ranks topics by how much a review would pay off now: recent error rate, forgetting risk and lateness,
 * weighted by importance. Topics never reviewed with questions count only by forgetting risk.
 * `hard` are the subjects marked as hard in recent mock exams (hardSubjects): they come first among equals.
 */
export function focusList(topics: Topic[], reviews: Review[], today: LocalDate, limit = 5, hard?: ReadonlySet<string>): FocusItem[] {
  const recent = questionStats(topics, reviews, [], addDays(today, -60)).byTopic;
  const items: FocusItem[] = [];
  for (const topic of topics) {
    if (!topic.memory) continue;
    const reasons: string[] = [];
    const score = recent.get(topic.id);
    const acc = score && score.total >= 3 ? accuracy(score) : undefined;
    const errorRate = acc === undefined ? 0.3 : 1 - acc;
    if (acc !== undefined && acc < 0.7) reasons.push(`acerto de ${Math.round(acc * 100)}%`);
    const r = retrievability(topic.memory, today) ?? 1;
    if (r < 0.85) reasons.push(`lembrança estimada em ${Math.round(r * 100)}%`);
    const late = daysLate(topic.memory, today);
    if (late > 0) reasons.push(`atrasada ${late} dia${late > 1 ? 's' : ''}`);
    if (topic.memory.lapses >= 2) reasons.push(`esquecida ${topic.memory.lapses} vezes`);
    // Importance only weighs topics that already show a problem; it is never a reason on its own.
    if (reasons.length === 0) continue;
    const inExam = hard?.has(topic.subjectId) ?? false;
    if (inExam) reasons.push('difícil nos simulados');
    const weight = PRIORITY_WEIGHT[topic.priority ?? 'medium'] * (inExam ? 1.2 : 1);
    if (topic.priority === 'essential' || topic.priority === 'high') reasons.push('alta importância');
    const value = weight * (errorRate * 0.55 + (1 - r) * 0.3 + Math.min(late, 14) / 14 * 0.15);
    items.push({ topic, score: value, reasons });
  }
  return items.sort((a, b) => b.score - a.score).slice(0, limit);
}
