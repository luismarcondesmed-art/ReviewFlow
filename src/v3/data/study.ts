import { localDate } from '../../domain/dates';
import { defaultProfile, type ErrorCounts, type Lesson, newId, type Profile, type Review, type ReviewRating, type SessionKind, type StudySession, type Topic } from '../../domain/entities';
import type { StudyRepository } from '../../data/repository';
import type { MemoryState } from '../../domain/entities';
import { useToast } from '../ui/toast';
import { replayMemory } from './memory';
import { useRepository } from './RepositoryProvider';
import { useProfile } from './useProfile';

// The study database: every lesson studied becomes a topic with its own review history. Completing a
// lesson counts as the first study (grade "good"); later reviews are question blocks.

/** One topic per lesson; the id is derived so completing twice never duplicates it. */
export const topicIdFor = (lessonId: string) => `t~${lessonId}`;

export function topicFromLesson(lesson: Lesson): Omit<Topic, 'createdAt' | 'updatedAt' | 'memory'> {
  return {
    id: topicIdFor(lesson.id), title: lesson.title, subjectId: lesson.subjectId, lessonIds: [lesson.id],
    ...(lesson.priority ? { priority: lesson.priority } : {}), ...(lesson.notes ? { notes: lesson.notes } : {}),
    ...(lesson.link ? { link: lesson.link } : {}),
  };
}

export function firstStudy(topicId: string, at = Date.now()): Review {
  return { id: `${topicId}~0`, createdAt: at, updatedAt: at, targetKind: 'topic', targetId: topicId, at, date: localDate(new Date(at)), rating: 3 };
}

export interface ReviewInput { rating: ReviewRating; correct?: number; total?: number; notes?: string; durationSeconds?: number; errors?: ErrorCounts; quiet?: boolean }

export interface SessionInput {
  kind: SessionKind; minutes: number; subjectId?: string; topicId?: string; lessonId?: string; deckId?: string;
  questions?: { correct: number; total: number }; errors?: ErrorCounts; notes?: string; reviewId?: string;
}

const cleanErrors = (errors?: ErrorCounts) => {
  const kept = Object.entries(errors ?? {}).filter(([, v]) => (v ?? 0) > 0);
  return kept.length ? (Object.fromEntries(kept) as ErrorCounts) : undefined;
};

/**
 * Recomputes the schedule of every topic and flashcard after a setting that shapes it changed
 * (retention, maximum interval, exam date). Only rows whose memory changed are written, to spare the
 * Firestore write quota. Returns how many were rescheduled.
 */
export async function rescheduleAll(repo: StudyRepository, profile: Profile) {
  const [topics, cards, reviews] = await Promise.all([repo.list('topics'), repo.list('cards'), repo.list('reviews')]);
  const byTarget = new Map<string, Review[]>();
  for (const r of reviews) byTarget.set(r.targetId, [...(byTarget.get(r.targetId) ?? []), r]);
  const same = (a?: MemoryState, b?: MemoryState) => a?.dueAt === b?.dueAt && a?.stability === b?.stability && a?.difficulty === b?.difficulty;
  const exam = (key: string) => ({ date: profile.examDate, key });
  const changedTopics = topics.flatMap(t => {
    const history = byTarget.get(t.id)?.filter(r => r.targetKind === 'topic');
    if (!history?.length) return [];
    const memory = replayMemory(history, profile.fsrs, t.priority, exam(t.id));
    return same(memory, t.memory) ? [] : [{ ...t, memory }];
  });
  const changedCards = cards.flatMap(c => {
    const history = byTarget.get(c.id)?.filter(r => r.targetKind === 'card');
    if (!history?.length) return [];
    const memory = replayMemory(history, profile.fsrs, undefined, exam(c.id));
    return same(memory, c.memory) ? [] : [{ ...c, memory }];
  });
  if (changedTopics.length) repo.put('topics', changedTopics);
  if (changedCards.length) repo.put('cards', changedCards);
  return changedTopics.length + changedCards.length;
}

export function useStudyActions() {
  const { repo } = useRepository();
  const toast = useToast();
  const profile = useProfile()?.profile ?? defaultProfile(0);
  const fsrs: Profile['fsrs'] = profile.fsrs;
  const exam = (id: string) => ({ date: profile.examDate, key: id });

  async function save(topic: Omit<Topic, 'createdAt' | 'updatedAt'> & Partial<Topic>, reviews: Review[]) {
    repo.put('topics', [{ ...topic, memory: replayMemory(reviews, fsrs, topic.priority, exam(topic.id)) }]);
  }

  return {
    /** Adds the topics of completed lessons that are not in the database yet. Returns how many. */
    async addFromLessons(lessons: Lesson[]) {
      const existing = new Set((await repo.list('topics')).map(t => t.id));
      const fresh = lessons.filter(l => l.status === 'done' && !existing.has(topicIdFor(l.id)));
      for (const lesson of fresh) {
        const topic = topicFromLesson(lesson);
        const first = firstStudy(topic.id, lesson.doneAt ?? Date.now());
        repo.put('reviews', [first]);
        await save(topic, [first]);
      }
      return fresh.length;
    },

    /** An edited lesson that already became a topic: the topic follows its title, subject, importance, link and notes. */
    async syncTopic(lesson: Lesson) {
      const topic = await repo.get('topics', topicIdFor(lesson.id));
      if (!topic) return;
      const { priority, notes, link, ...rest } = topic;
      const next = { ...rest, ...topicFromLesson(lesson) };
      if (next.title === topic.title && next.subjectId === topic.subjectId && next.priority === priority && next.notes === notes && next.link === link) return;
      await save(next, await repo.list('reviews', { field: 'targetId', equals: topic.id }));
    },

    /** When a lesson is reopened, drop its topic only if it was never reviewed. */
    async dropIfUnreviewed(lesson: Lesson) {
      const id = topicIdFor(lesson.id);
      const reviews = await repo.list('reviews', { field: 'targetId', equals: id });
      if (reviews.length <= 1) {
        repo.remove('topics', [id]);
        repo.remove('reviews', reviews.map(r => r.id));
      }
    },

    /**
     * Creates a topic studied today. With `first` (questions logged together with the new topic), the
     * first study carries that score and grade instead of the default "good".
     */
    async addTopic(title: string, subjectId: string, quiet = false, first?: { rating: ReviewRating; questions?: { correct: number; total: number }; notes?: string; errors?: ErrorCounts }) {
      const topic = { id: newId(), title, subjectId, lessonIds: [] };
      const base = firstStudy(topic.id);
      const errors = cleanErrors(first?.errors);
      const firstReview: Review = first ? {
        ...base, rating: first.rating, ...(first.questions?.total ? { questions: first.questions } : {}),
        ...(first.notes?.trim() ? { notes: first.notes.trim() } : {}), ...(errors ? { errors } : {}),
      } : base;
      repo.put('reviews', [firstReview]);
      await save(topic, [firstReview]);
      if (!quiet) toast({ message: `Tema “${title}” criado; primeira revisão agendada.` });
      return topic.id;
    },

    /** Logs study time (from the timer or by hand), with questions when they did not become a review. */
    logSession(input: SessionInput) {
      const at = Date.now();
      const errors = cleanErrors(input.errors);
      const session: StudySession = {
        id: newId(), createdAt: at, updatedAt: at, date: localDate(new Date(at)), kind: input.kind, minutes: Math.max(0, Math.round(input.minutes)),
        ...(input.subjectId ? { subjectId: input.subjectId } : {}), ...(input.topicId ? { topicId: input.topicId } : {}),
        ...(input.lessonId ? { lessonId: input.lessonId } : {}), ...(input.deckId ? { deckId: input.deckId } : {}), ...(input.questions?.total ? { questions: input.questions } : {}),
        ...(errors ? { errors } : {}), ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
        ...(input.reviewId ? { reviewId: input.reviewId } : {}),
      };
      repo.put('sessions', [session]);
      return session.id;
    },

    async review(topic: Topic, input: ReviewInput) {
      const at = Date.now();
      const r: Review = {
        id: newId(), createdAt: at, updatedAt: at, targetKind: 'topic', targetId: topic.id, at, date: localDate(new Date(at)), rating: input.rating,
        ...(input.total ? { questions: { correct: input.correct ?? 0, total: input.total } } : {}),
        ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
        ...(input.durationSeconds ? { durationSeconds: input.durationSeconds } : {}),
        ...(cleanErrors(input.errors) ? { errors: cleanErrors(input.errors) } : {}),
      };
      const history = await repo.list('reviews', { field: 'targetId', equals: topic.id });
      repo.put('reviews', [r]);
      const memory = replayMemory([...history, r], fsrs, topic.priority, exam(topic.id));
      repo.put('topics', [{ ...topic, memory }]);
      const when = memory ? new Date(`${memory.dueAt}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }) : '';
      if (!input.quiet) {
        toast({
          message: `Revisão registrada. Próxima: ${when}`,
          undo: () => { repo.remove('reviews', [r.id]); repo.put('topics', [topic]); },
        });
      }
      return { reviewId: r.id, nextDue: memory?.dueAt };
    },

    async removeTopic(topic: Topic) {
      const reviews = await repo.list('reviews', { field: 'targetId', equals: topic.id });
      repo.remove('topics', [topic.id]);
      repo.remove('reviews', reviews.map(r => r.id));
      toast({ message: `“${topic.title}” removido do banco`, undo: () => { repo.put('topics', [topic]); repo.put('reviews', reviews); } });
    },
  };
}
