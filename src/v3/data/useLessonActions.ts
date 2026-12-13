import { addDays } from '../../domain/dates';
import type { Lesson } from '../../domain/entities';
import { useToast } from '../ui/toast';
import { useRepository } from './RepositoryProvider';
import { useStudyActions } from './study';
import { useToday } from './useToday';

/** Complete, reopen and postpone lessons, each with an undo toast. Completing adds the lesson to the study database. */
export function useLessonActions() {
  const { repo } = useRepository();
  const toast = useToast();
  const today = useToday();
  const study = useStudyActions();

  const save = (lesson: Lesson) => repo.put('lessons', [lesson]);

  const complete = (lesson: Lesson) => {
    const done: Lesson = { ...lesson, status: 'done', doneAt: Date.now() };
    save(done);
    void study.addFromLessons([done]);
    toast({ message: `“${lesson.title}” concluída e enviada para revisão`, undo: () => { save(lesson); void study.dropIfUnreviewed(lesson); } });
  };
  const reopen = (lesson: Lesson) => {
    save({ ...lesson, status: 'pending', doneAt: undefined });
    void study.dropIfUnreviewed(lesson);
  };

  return {
    complete,
    reopen,
    toggle: (lesson: Lesson) => (lesson.status === 'done' ? reopen(lesson) : complete(lesson)),
    postpone(lesson: Lesson) {
      // Overdue lessons move to tomorrow; future ones move one day later.
      const base = lesson.date && lesson.date >= today ? lesson.date : today;
      const date = addDays(base, 1);
      save({ ...lesson, date });
      toast({ message: `Adiada para ${new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long' })}`, undo: () => save(lesson) });
    },
  };
}
