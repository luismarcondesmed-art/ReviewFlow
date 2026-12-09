import { dateChrono, defineScheduler, Rating } from 'ts-fsrs';
import { schedulerDesiredRetentionMiddleware, schedulerMaximumIntervalMiddleware } from 'ts-fsrs/middlewares';
import { FSRS7_DEFAULT_WEIGHTS, FSRS7Model } from 'ts-fsrs/models/fsrs-7';
import type { Topic, UserConfig, Review } from '../types';

export const FSRS_MODEL = 'fsrs-7';

export function localDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// Question accuracy is a proxy for recall. Explicit difficulty refines successful recall.
export function recallRating(review: Review) {
  const accuracy = review.total > 0 ? review.correct / review.total : 0;
  if (accuracy < 0.5) return Rating.Again;
  if (accuracy < 0.7 || review.difficulty === 'hard') return Rating.Hard;
  if (accuracy >= 0.9 && review.difficulty === 'easy') return Rating.Easy;
  return Rating.Good;
}

// FSRS-7 (dual-trace model). The product schedules daily study blocks, so no learning steps or fuzz.
const schedulerDefinition = defineScheduler({ model: FSRS7Model, chrono: dateChrono })
  .use(schedulerDesiredRetentionMiddleware)
  .use(schedulerMaximumIntervalMiddleware);

export function fsrsLimits(config: UserConfig) {
  return {
    desiredRetention: Math.min(0.97, Math.max(0.8, config.fsrsRetention ?? 0.9)),
    maximumInterval: Math.min(36500, Math.max(1, Math.round(config.fsrsMaximumInterval ?? 730))),
  };
}

export function scheduleTopic(topic: Topic, config: UserConfig, now = new Date()) {
  const limits = fsrsLimits(config);
  const scheduler = schedulerDefinition.create({
    config: { weights: FSRS7_DEFAULT_WEIGHTS, fractionalDays: false, ...limits },
  });
  // Replay real completion times to migrate legacy histories and support history edits.
  const history = topic.reviews.filter(r => r.done).map(r => ({
    review: r,
    time: new Date(r.completedAt || `${r.date}T12:00:00`),
  })).filter(r => Number.isFinite(r.time.getTime()) && r.time <= now)
    .sort((a, b) => a.time.getTime() - b.time.getTime());
  let card = scheduler.newCard({ now: history[0]?.time ?? now });
  let lapses = 0;
  for (const entry of history) {
    const grade = recallRating(entry.review);
    if (grade === Rating.Again) lapses++;
    card = scheduler.review({ card, grade, now: entry.time }).card;
  }
  const due = new Date(card.dueAt);
  // Never schedule a pending review in the past or the same day: the next block starts tomorrow.
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const next = due > now && localDate(due) !== localDate(now) ? due : tomorrow;
  const intervalDays = card.lastReviewAt ? Math.max(0, Math.round((next.getTime() - new Date(card.lastReviewAt).getTime()) / 86_400_000)) : 0;
  return {
    date: localDate(next),
    card: { ...JSON.parse(JSON.stringify(card)), model: FSRS_MODEL, reps: history.length, lapses, intervalDays } as Record<string, unknown>,
  };
}

export function withNextFSRSReview(topic: Topic, config: UserConfig, targetQ: number, now = new Date()): Topic {
  const result = scheduleTopic(topic, config, now);
  const completed = topic.reviews.filter(r => r.done);
  return { ...topic, fsrsCard: result.card, reviews: [...completed, {
    type: 'extra', date: result.date, label: `Revisão adaptativa ${completed.length}`,
    done: false, correct: 0, total: 0, targetQ,
  }] };
}
