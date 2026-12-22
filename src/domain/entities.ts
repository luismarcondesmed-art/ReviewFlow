// ReviewFlow 3.0 data model. Each entity type is one collection (Firestore: users/{uid}/{collection}),
// see data/repository.ts. Firestore handles offline writes, conflicts and deletions, so records carry
// no tombstones or sync bookkeeping: only a stable id and creation/update times.

import type { ScheduleExtra, SchedulePriority, ScheduleTrack } from './schedule/format';
import { slug } from './schedule/format';

export interface Entity {
  id: string;
  createdAt: number;
  updatedAt: number;
}

/** YYYY-MM-DD in the user's local time zone. */
export type LocalDate = string;

/** Minutes available per weekday, index 0 = Sunday. */
export type WeeklyMinutes = [number, number, number, number, number, number, number];

/** FSRS memory state stored on anything that is reviewed (topics and flashcards). */
export interface MemoryState {
  model: 'fsrs-7';
  dueAt: LocalDate;
  stability: number;
  stabilityFast?: number;
  difficulty: number;
  reps: number;
  lapses: number;
  lastReviewAt?: LocalDate;
}

export interface DailyGoals {
  questions: number;
  newTopics: number;
  /** Reviews per day above which the forecast warns. */
  reviewLimit: number;
}

export const DEFAULT_GOALS: DailyGoals = { questions: 30, newTopics: 1, reviewLimit: 30 };

/** Why a question was missed: content gap or exam technique call for different fixes. */
export type ErrorReason = 'unknown' | 'confused' | 'careless' | 'reading';
export type ErrorCounts = Partial<Record<ErrorReason, number>>;

/** Single document (id "me"): who is studying and how. */
export interface Profile extends Entity {
  name?: string;
  track?: ScheduleTrack;
  examDate?: LocalDate;
  /** The goal the plan is measured against, e.g. "Residência · USP-SP". */
  examName?: string;
  /** Daily targets shown as "Metas de hoje"; minutes come from weeklyMinutes. */
  goals?: DailyGoals;
  /** Study time available per weekday; drives the daily load estimate. */
  weeklyMinutes: WeeklyMinutes;
  fsrs: { desiredRetention: number; maximumIntervalDays: number };
  activeScheduleId?: string;
  /** Some device of this account has reminders on: every device keeps the digest for them up to date. */
  pushReminders?: boolean;
}

/** A discipline ("Cálculo I", "Direito Constitucional", "Cardiologia"), shared by schedules, topics and decks. */
export interface Subject extends Entity {
  name: string;
  area?: string;
  /** Palette token chosen by the design system (stage 4), not a raw colour. */
  color?: string;
  archived?: boolean;
}

export type ScheduleOrigin = 'preset' | 'import' | 'manual' | 'edital';

export interface ScheduleBlockInfo {
  id: string;
  title: string;
  week?: number;
  startDate?: LocalDate;
  endDate?: LocalDate;
}

export interface Schedule extends Entity {
  title: string;
  description?: string;
  source?: string;
  track?: ScheduleTrack;
  origin: ScheduleOrigin;
  startDate?: LocalDate;
  endDate?: LocalDate;
  examDate?: LocalDate;
  /** Block order and metadata; lessons point at a block by id. */
  blocks: ScheduleBlockInfo[];
  extra?: ScheduleExtra;
}

export type LessonStatus = 'pending' | 'done' | 'skipped';

export interface Lesson extends Entity {
  scheduleId: string;
  blockId: string;
  /** Lesson id inside the schedule file; `id` is `${scheduleId}~${sourceId}`. */
  sourceId: string;
  order: number;
  title: string;
  subjectId: string;
  area?: string;
  teacher?: string;
  date?: LocalDate;
  durationMinutes?: number;
  priority?: SchedulePriority;
  tags?: string[];
  notes?: string;
  link?: string;
  extra?: ScheduleExtra;
  status: LessonStatus;
  doneAt?: number;
}

/** Something reviewed with spaced repetition, usually born from one or more lessons. */
export interface Topic extends Entity {
  title: string;
  subjectId: string;
  lessonIds: string[];
  tags?: string[];
  /** Short notes and one link replace the 2.0 Notion tab. */
  notes?: string;
  link?: string;
  /** Copied from the lesson; important topics get a higher retention target. */
  priority?: SchedulePriority;
  memory?: MemoryState;
}

export type SessionKind = 'lesson' | 'review' | 'flashcards' | 'free' | 'questions' | 'theory';

/** Time actually studied (from the focus timer or logged by hand); feeds the load estimate and progress. */
export interface StudySession extends Entity {
  date: LocalDate;
  kind: SessionKind;
  minutes: number;
  subjectId?: string;
  lessonId?: string;
  topicId?: string;
  deckId?: string;
  /** Questions solved without a topic review (with a topic, the score lives in the review). */
  questions?: { total: number; correct: number };
  errors?: ErrorCounts;
  notes?: string;
  /** The review this session produced, so its questions are not counted twice. */
  reviewId?: string;
}

export type ReviewRating = 1 | 2 | 3 | 4; // again, hard, good, easy

/** One review event. FSRS state is always recomputable by replaying these in order. */
export interface Review extends Entity {
  targetKind: 'topic' | 'card';
  targetId: string;
  at: number;
  date: LocalDate;
  rating: ReviewRating;
  /** Question-based topic reviews keep the raw score. */
  questions?: { total: number; correct: number };
  durationSeconds?: number;
  /** What went wrong (error notebook), shown at the next review of the topic. */
  notes?: string;
  errors?: ErrorCounts;
}

/** A mock exam or question set (2.0 "Simulados"), shown under Progresso. */
export interface Exam extends Entity {
  title: string;
  date: LocalDate;
  total: number;
  correct: number;
  subjectIds?: string[];
  notes?: string;
}

/** A to-do for a day ("Tarefas do dia"). Unfinished tasks from earlier days carry over to today. */
export interface Task extends Entity {
  title: string;
  date: LocalDate;
  done: boolean;
  doneAt?: number;
  /** Position inside the day; grows as tasks are added. */
  order: number;
}

export interface Deck extends Entity {
  title: string;
  description?: string;
  subjectId?: string;
  topicId?: string;
}

export interface Card extends Entity {
  deckId: string;
  front: string;
  back: string;
  tags?: string[];
  memory?: MemoryState;
}

export interface EntityTypes {
  profile: Profile;
  subjects: Subject;
  schedules: Schedule;
  lessons: Lesson;
  topics: Topic;
  sessions: StudySession;
  reviews: Review;
  exams: Exam;
  decks: Deck;
  cards: Card;
  tasks: Task;
}
export type CollectionName = keyof EntityTypes;

export const COLLECTIONS: readonly CollectionName[] = [
  'profile', 'subjects', 'schedules', 'lessons', 'topics', 'sessions', 'reviews', 'exams', 'decks', 'cards', 'tasks',
];

export const PROFILE_ID = 'me';

export const newId = () => globalThis.crypto.randomUUID();

/** Subjects are keyed by name so every schedule that mentions "Cálculo I" points at the same one. */
export const subjectIdFor = (name: string) => slug(name);

export const defaultProfile = (now: number): Profile => ({
  id: PROFILE_ID, createdAt: now, updatedAt: now,
  weeklyMinutes: [0, 120, 120, 120, 120, 120, 60],
  fsrs: { desiredRetention: 0.9, maximumIntervalDays: 365 },
});
