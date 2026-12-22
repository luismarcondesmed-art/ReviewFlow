import type { ErrorCounts, Exam, LocalDate, Review, StudySession, Topic } from '../../domain/entities';

// The error notebook as one list: what was written or classified in topic reviews, in question blocks
// without a review and in mock exams. Shared by Caderno and by each subject's page.

export interface NotebookEntry {
  id: string;
  at: number;
  date: LocalDate;
  notes?: string;
  errors?: ErrorCounts;
  score?: { correct: number; total: number };
  topicId?: string;
  /** Subjects it belongs to: one for reviews and sessions, the hard ones for a mock exam. */
  subjectIds: string[];
  examTitle?: string;
}

/** Newest first. */
export function notebookEntries(data: { reviews: Review[]; sessions: StudySession[]; topics: Topic[]; exams: Exam[] }): NotebookEntry[] {
  const subjectOf = new Map(data.topics.map(t => [t.id, t.subjectId]));
  const one = (id?: string) => (id ? [id] : []);
  return [
    ...data.reviews.filter(r => r.targetKind === 'topic' && (r.notes || r.errors))
      .map(r => ({ id: r.id, at: r.at, date: r.date, notes: r.notes, errors: r.errors, score: r.questions, topicId: r.targetId, subjectIds: one(subjectOf.get(r.targetId)) })),
    ...data.sessions.filter(s => !s.reviewId && (s.notes || s.errors))
      .map(s => ({ id: s.id, at: s.createdAt, date: s.date, notes: s.notes, errors: s.errors, score: s.questions, topicId: s.topicId, subjectIds: one(s.subjectId ?? (s.topicId ? subjectOf.get(s.topicId) : undefined)) })),
    ...data.exams.filter(e => e.notes)
      .map(e => ({ id: e.id, at: new Date(`${e.date}T12:00:00`).getTime(), date: e.date, notes: e.notes, score: { correct: e.correct, total: e.total }, subjectIds: e.subjectIds ?? [], examTitle: e.title })),
  ].sort((a, b) => b.at - a.at);
}
