import { localDate } from '../../domain/dates';
import type { Lesson } from '../../domain/entities';
import { useCollection } from '../data/useCollection';
import { useRepository } from '../data/RepositoryProvider';

export function HojePage() {
  const { repo } = useRepository();
  const today = localDate();
  const lessons = useCollection('lessons', { field: 'date', equals: today });
  const topics = useCollection('topics');
  const dueTopics = topics?.filter(t => t.memory && t.memory.dueAt <= today).length;

  const toggle = (lesson: Lesson) => {
    const done = lesson.status !== 'done';
    repo.put('lessons', [{ ...lesson, status: done ? 'done' : 'pending', doneAt: done ? Date.now() : undefined }]);
  };

  return (
    <section aria-labelledby="hoje-title">
      <h1 id="hoje-title">Hoje</h1>
      <p className="rf-muted">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>

      <h2>Aulas do dia</h2>
      {lessons === undefined ? <p role="status">Carregando…</p>
        : lessons.length === 0 ? <p className="rf-muted">Nenhuma aula marcada para hoje.</p>
        : (
          <ul className="rf-list">
            {[...lessons].sort((a, b) => a.order - b.order).map(lesson => (
              <li key={lesson.id}>
                <label>
                  <input type="checkbox" checked={lesson.status === 'done'} onChange={() => toggle(lesson)} />
                  {' '}{lesson.title}
                </label>
                {lesson.durationMinutes ? <span className="rf-muted"> · {lesson.durationMinutes} min</span> : null}
              </li>
            ))}
          </ul>
        )}

      <h2>Revisões</h2>
      <p>{dueTopics === undefined ? 'Carregando…' : dueTopics === 0 ? 'Nenhuma revisão pendente.' : `${dueTopics} tema(s) para revisar.`}</p>
    </section>
  );
}
