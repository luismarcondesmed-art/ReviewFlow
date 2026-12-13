import { localDate } from '../../domain/dates';
import { defaultProfile, type Lesson, newId, type Profile, type Review, type ReviewRating, type Topic } from '../../domain/entities';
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

export interface ReviewInput { rating: ReviewRating; correct?: number; total?: number; notes?: string; durationSeconds?: number }

export function useStudyActions() {
  const { repo } = useRepository();
  const toast = useToast();
  const fsrs: Profile['fsrs'] = (useProfile()?.profile ?? defaultProfile(0)).fsrs;

  async function save(topic: Omit<Topic, 'createdAt' | 'updatedAt'> & Partial<Topic>, reviews: Review[]) {
    repo.put('topics', [{ ...topic, memory: replayMemory(reviews, fsrs, topic.priority) }]);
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

    /** When a lesson is reopened, drop its topic only if it was never reviewed. */
    async dropIfUnreviewed(lesson: Lesson) {
      const id = topicIdFor(lesson.id);
      const reviews = await repo.list('reviews', { field: 'targetId', equals: id });
      if (reviews.length <= 1) {
        repo.remove('topics', [id]);
        repo.remove('reviews', reviews.map(r => r.id));
      }
    },

    async addTopic(title: string, subjectId: string) {
      const topic = { id: newId(), title, subjectId, lessonIds: [] };
      const first = firstStudy(topic.id);
      repo.put('reviews', [first]);
      await save(topic, [first]);
      toast({ message: `Tema “${title}” criado; primeira revisão agendada.` });
    },

    async review(topic: Topic, input: ReviewInput) {
      const at = Date.now();
      const r: Review = {
        id: newId(), createdAt: at, updatedAt: at, targetKind: 'topic', targetId: topic.id, at, date: localDate(new Date(at)), rating: input.rating,
        ...(input.total ? { questions: { correct: input.correct ?? 0, total: input.total } } : {}),
        ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
        ...(input.durationSeconds ? { durationSeconds: input.durationSeconds } : {}),
      };
      const history = await repo.list('reviews', { field: 'targetId', equals: topic.id });
      repo.put('reviews', [r]);
      const memory = replayMemory([...history, r], fsrs, topic.priority);
      repo.put('topics', [{ ...topic, memory }]);
      const when = memory ? new Date(`${memory.dueAt}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }) : '';
      toast({
        message: `Revisão registrada. Próxima: ${when}`,
        undo: () => { repo.remove('reviews', [r.id]); repo.put('topics', [topic]); },
      });
    },

    async removeTopic(topic: Topic) {
      const reviews = await repo.list('reviews', { field: 'targetId', equals: topic.id });
      repo.remove('topics', [topic.id]);
      repo.remove('reviews', reviews.map(r => r.id));
      toast({ message: `“${topic.title}” removido do banco`, undo: () => { repo.put('topics', [topic]); repo.put('reviews', reviews); } });
    },
  };
}
