import { addDays, localDate } from '../../domain/dates';
import { replanDates } from '../../domain/edital/plan';
import type { ErrorCounts, ErrorReason, Lesson, LocalDate, Review, StudySession, Topic, WeeklyMinutes } from '../../domain/entities';
import { daysLate, retrievability } from './memory';

// Numbers that measure the study against the goal: questions per day, pace to the exam, the review
// forecast and what to do right now. Pure functions, keyed by local date.

export const ERROR_REASONS: readonly { id: ErrorReason; label: string; hint: string }[] = [
  { id: 'unknown', label: 'Não sabia', hint: 'Lacuna de conteúdo: volte à teoria.' },
  { id: 'confused', label: 'Confundi', hint: 'Conceitos parecidos: compare lado a lado.' },
  { id: 'careless', label: 'Desatenção', hint: 'Sabia, mas errou: leia o enunciado até o fim.' },
  { id: 'reading', label: 'Interpretação', hint: 'Não entendeu o que foi pedido: treine com questões da banca.' },
];

export interface Score { correct: number; total: number }

/** Questions solved per day: topic reviews plus sessions that did not produce a review. */
export function questionsByDay(reviews: Review[], sessions: StudySession[]): Map<LocalDate, Score> {
  const days = new Map<LocalDate, Score>();
  const add = (date: LocalDate, q: Score) => {
    const s = days.get(date) ?? { correct: 0, total: 0 };
    days.set(date, { correct: s.correct + q.correct, total: s.total + q.total });
  };
  for (const r of reviews) if (r.questions) add(r.date, r.questions);
  for (const s of sessions) if (s.questions && !s.reviewId) add(s.date, s.questions);
  return days;
}

/** Sum of questions from `from` to `to`, both inclusive. */
export function questionsBetween(byDay: Map<LocalDate, Score>, from: LocalDate, to: LocalDate): Score {
  let correct = 0;
  let total = 0;
  for (const [day, s] of byDay) if (day >= from && day <= to) { correct += s.correct; total += s.total; }
  return { correct, total };
}

/** Error reasons added up, most frequent first. */
export function errorTotals(items: { errors?: ErrorCounts }[]) {
  const totals = new Map<ErrorReason, number>();
  for (const item of items) for (const [k, v] of Object.entries(item.errors ?? {})) totals.set(k as ErrorReason, (totals.get(k as ErrorReason) ?? 0) + (v ?? 0));
  return ERROR_REASONS.map(r => ({ ...r, count: totals.get(r.id) ?? 0 })).sort((a, b) => b.count - a.count);
}

export interface Pace {
  total: number;
  seen: number;
  daysLeft?: number;
  /** Items per week needed to finish by the exam, and the pace of the last four weeks. */
  needed?: number;
  current: number;
  status: 'no-goal' | 'done' | 'ahead' | 'behind' | 'late';
}

/** How the content seen compares with what the exam date requires. Content = lessons of the schedules. */
export function pace(lessons: Lesson[], today: LocalDate, examDate?: LocalDate): Pace {
  const total = lessons.length;
  const done = lessons.filter(l => l.status === 'done');
  const seen = done.length;
  const since = addDays(today, -27);
  const recent = done.filter(l => l.doneAt && localDate(new Date(l.doneAt)) >= since).length;
  const current = Math.round((recent / 4) * 10) / 10;
  if (!examDate) return { total, seen, current, status: 'no-goal' };
  const daysLeft = Math.round((Date.parse(`${examDate}T12:00:00`) - Date.parse(`${today}T12:00:00`)) / 86_400_000);
  if (seen >= total && total > 0) return { total, seen, daysLeft, current, status: 'done' };
  if (daysLeft <= 0) return { total, seen, daysLeft, needed: total - seen, current, status: 'late' };
  const needed = Math.ceil(((total - seen) / daysLeft) * 7 * 10) / 10;
  return { total, seen, daysLeft, needed, current, status: current >= needed ? 'ahead' : 'behind' };
}

/** Topics due per day for the next `days` days; overdue ones count on today. */
export function reviewForecast(topics: Topic[], today: LocalDate, days = 14) {
  const out = Array.from({ length: days }, (_, i) => ({ date: addDays(today, i), count: 0 }));
  for (const t of topics) {
    const due = t.memory?.dueAt;
    if (!due) continue;
    const i = due <= today ? 0 : Math.round((Date.parse(`${due}T12:00:00`) - Date.parse(`${today}T12:00:00`)) / 86_400_000);
    if (i < days) out[i].count += 1;
  }
  return out;
}

/** The longest run of consecutive active days. */
export function bestStreak(days: Set<LocalDate>) {
  let best = 0;
  for (const day of days) {
    if (days.has(addDays(day, -1))) continue;
    let run = 1;
    while (days.has(addDays(day, run))) run += 1;
    best = Math.max(best, run);
  }
  return best;
}

export type NowItem =
  | { kind: 'review'; topic: Topic; minutes: number; questions: number; late: number }
  | { kind: 'lesson'; lesson: Lesson; minutes: number }
  | { kind: 'none' };

/**
 * What to study right now: the most urgent review (most late, then least remembered), else the next
 * lesson of the day. With little time, a shorter block of the same review.
 */
export function pickNow(topics: Topic[], todaysLessons: Lesson[], today: LocalDate, short = false): NowItem {
  const due = topics.filter(t => t.memory && t.memory.dueAt <= today)
    .sort((a, b) => daysLate(b.memory, today) - daysLate(a.memory, today) || (retrievability(a.memory, today) ?? 1) - (retrievability(b.memory, today) ?? 1));
  const lesson = todaysLessons.find(l => l.status !== 'done');
  if (due[0] && (short || !lesson || daysLate(due[0].memory, today) > 0)) {
    return { kind: 'review', topic: due[0], minutes: short ? 30 : 25, questions: short ? 10 : 15, late: daysLate(due[0].memory, today) };
  }
  if (lesson) return { kind: 'lesson', lesson, minutes: lesson.durationMinutes ?? 50 };
  if (due[0]) return { kind: 'review', topic: due[0], minutes: 25, questions: 15, late: 0 };
  return { kind: 'none' };
}

/**
 * New dates for every pending, dated lesson of every plan when some are late: one queue ordered by
 * the current date (then plan order), placed from today on the days with study time. Lessons whose
 * date does not change are left out.
 */
export function redistributeAll(lessons: Lesson[], today: LocalDate, weeklyMinutes: WeeklyMinutes) {
  const queue = lessons
    .filter(l => l.status === 'pending' && l.date)
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.order - b.order);
  const dates = replanDates(queue, today, { weeklyMinutes });
  return queue.flatMap(l => {
    const date = dates.get(l.id);
    return date && date !== l.date ? [{ ...l, date }] : [];
  });
}
