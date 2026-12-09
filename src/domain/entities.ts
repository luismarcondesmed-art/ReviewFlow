// ReviewFlow 3.0 data model. Every record is one row in its own IndexedDB store (see data/studyDb.ts)
// and carries the sync fields: stable id, updatedAt for last-write-wins merges and a `deleted`
// tombstone instead of hard deletes.

import type { ScheduleExtra, SchedulePriority, ScheduleTrack } from './schedule/format';

export interface Entity {
  id: string;
  createdAt: number;
  updatedAt: number;
  deleted?: boolean;
}

/** YYYY-MM-DD in the user's local time zone. */
export type LocalDate = string;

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

/** Single row (id "me"): who is studying and how. */
export interface Profile extends Entity {
  name?: string;
  track?: ScheduleTrack;
  examDate?: LocalDate;
  /** Study time available per weekday, minutes (index 0 = Sunday). */
  dailyMinutes?: [number, number, number, number, number, number, number];
  fsrs: { desiredRetention: number; maximumIntervalDays: number };
  activeScheduleId?: string;
}

export type ScheduleOrigin = 'preset' | 'import' | 'manual';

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
  /** Lesson id inside the schedule file; `id` is `${scheduleId}/${sourceId}`. */
  sourceId: string;
  order: number;
  title: string;
  subject: string;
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

/** Something the student reviews with spaced repetition (usually born from one or more lessons). */
export interface Topic extends Entity {
  title: string;
  subject: string;
  area?: string;
  lessonIds: string[];
  tags?: string[];
  notes?: string;
  link?: string;
  memory?: MemoryState;
}

export type SessionKind = 'lesson' | 'review' | 'flashcards' | 'free';

/** Time actually spent studying; feeds the daily load estimate and statistics. */
export interface StudySession extends Entity {
  date: LocalDate;
  kind: SessionKind;
  minutes: number;
  lessonId?: string;
  topicId?: string;
  deckId?: string;
  notes?: string;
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
}

export interface Deck extends Entity {
  title: string;
  description?: string;
  subject?: string;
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
  schedules: Schedule;
  lessons: Lesson;
  topics: Topic;
  sessions: StudySession;
  reviews: Review;
  decks: Deck;
  cards: Card;
}
export type StoreName = keyof EntityTypes;

/** Secondary indexes per store; queries go through these instead of full scans. */
export const STORE_INDEXES: { [K in StoreName]: readonly (keyof EntityTypes[K] & string)[] } = {
  profile: [],
  schedules: ['updatedAt'],
  lessons: ['scheduleId', 'date', 'updatedAt'],
  topics: ['updatedAt'],
  sessions: ['date', 'updatedAt'],
  reviews: ['targetId', 'date', 'updatedAt'],
  decks: ['updatedAt'],
  cards: ['deckId', 'updatedAt'],
};

export const PROFILE_ID = 'me';

export const newId = () => globalThis.crypto.randomUUID();

export const defaultProfile = (now: number): Profile => ({
  id: PROFILE_ID, createdAt: now, updatedAt: now,
  fsrs: { desiredRetention: 0.9, maximumIntervalDays: 365 },
});
