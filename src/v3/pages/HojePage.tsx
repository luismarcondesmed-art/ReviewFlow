import { Link } from 'react-router';
import type { Lesson, Subject } from '../../domain/entities';
import { PRIORITIES } from '../../domain/schedule/format';
import { useCollection } from '../data/useCollection';
import { useProfile } from '../data/useProfile';
import { useRepository } from '../data/RepositoryProvider';
import { useToday } from '../data/useToday';
import { Button, Card, EmptyState, formatMinutes, Help, LoadBar, Priority, Skeleton, SubjectChip } from '../ui/components';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/toast';

const priorityRank = (l: Lesson) => (l.priority ? PRIORITIES.indexOf(l.priority) : PRIORITIES.indexOf('medium'));

/** What to do first: pending lessons by priority, then by their order in the schedule. */
export function sortForToday(lessons: Lesson[]) {
  return [...lessons].sort((a, b) =>
    Number(a.status === 'done') - Number(b.status === 'done') || priorityRank(a) - priorityRank(b) || a.order - b.order);
}

function dateParts(date: string) {
  const d = new Date(`${date}T12:00:00`);
  return {
    weekday: d.toLocaleDateString('pt-BR', { weekday: 'long' }),
    day: d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }),
    index: d.getDay(),
  };
}

export function HojePage() {
  const { repo } = useRepository();
  const toast = useToast();
  const today = useToday();
  const lessons = useCollection('lessons', { field: 'date', equals: today });
  const subjects = useCollection('subjects');
  const topics = useCollection('topics');
  const profile = useProfile()?.profile;
  const dueTopics = topics?.filter(t => t.memory && t.memory.dueAt <= today).length;
  const { weekday, day, index } = dateParts(today);

  const subjectById = new Map<string, Subject>(subjects?.map(s => [s.id, s]));
  const ordered = lessons ? sortForToday(lessons) : undefined;
  const next = ordered?.find(l => l.status !== 'done');
  const doneCount = lessons?.filter(l => l.status === 'done').length ?? 0;
  const planned = lessons?.reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0) ?? 0;
  const available = profile?.weeklyMinutes[index] ?? 0;

  const setDone = (lesson: Lesson, done: boolean) => {
    repo.put('lessons', [{ ...lesson, status: done ? 'done' : 'pending', doneAt: done ? Date.now() : undefined }]);
    if (done) {
      toast({ message: `“${lesson.title}” concluída`, undo: () => repo.put('lessons', [{ ...lesson, status: 'pending', doneAt: undefined }]) });
    }
  };

  return (
    <div className="rf-page">
      <header className="rf-today-head">
        <p className="rf-eyebrow">{weekday}</p>
        <h1 className="rf-today-date">Hoje, <em>{day}</em></h1>
        {lessons && lessons.length > 0 && (
          <div className="rf-section">
            <LoadBar planned={planned} available={available} />
          </div>
        )}
      </header>

      {lessons === undefined ? <Skeleton /> : lessons.length === 0 ? (
        <EmptyState
          icon="calendar" title="Nada marcado para hoje"
          action={<Link to="/cronograma" className="rf-btn rf-btn-secondary" viewTransition>Abrir cronograma</Link>}
        >
          Quando seu cronograma tiver aulas com data de hoje, elas aparecem aqui.
        </EmptyState>
      ) : (
        <>
          {next ? (
            <Card className="rf-next" aria-labelledby="next-title">
              <p className="rf-eyebrow">Próximo</p>
              <p id="next-title" className="rf-next-title">{next.title}</p>
              <div className="rf-row-meta">
                <SubjectChip id={next.subjectId} name={subjectById.get(next.subjectId)?.name ?? next.subjectId} colour={subjectById.get(next.subjectId)?.color} />
                {next.durationMinutes ? <span className="rf-row-side"><Icon name="clock" size={14} /> {formatMinutes(next.durationMinutes)}</span> : null}
                <Priority value={next.priority} />
              </div>
              <div className="rf-next-actions">
                <Button variant="primary" icon="check" onClick={() => setDone(next, true)}>Concluir</Button>
                {next.link && <a className="rf-btn rf-btn-secondary" href={next.link} target="_blank" rel="noreferrer"><Icon name="book" size={18} /> Material</a>}
              </div>
            </Card>
          ) : (
            <Card className="rf-next">
              <p className="rf-next-title">Tudo feito por hoje.</p>
              <p className="rf-muted">Bom trabalho. As revisões de amanhã já estão agendadas.</p>
            </Card>
          )}

          <section className="rf-section" aria-labelledby="aulas-title">
            <div className="rf-section-head">
              <h2 id="aulas-title">Aulas do dia</h2>
              <span className="rf-count">{doneCount}/{lessons.length}</span>
            </div>
            <ul className="rf-rows">
              {ordered?.map(lesson => {
                const subject = subjectById.get(lesson.subjectId);
                const done = lesson.status === 'done';
                return (
                  <li key={lesson.id} className="rf-row" data-done={done}>
                    <label className="rf-check">
                      <input type="checkbox" checked={done} onChange={e => setDone(lesson, e.target.checked)} aria-label={lesson.title} />
                      <span><Icon name="check" size={14} /></span>
                    </label>
                    <div className="rf-row-main">
                      <span className="rf-row-title">{lesson.title}</span>
                      <span className="rf-row-meta">
                        <SubjectChip id={lesson.subjectId} name={subject?.name ?? lesson.subjectId} colour={subject?.color} />
                        <Priority value={lesson.priority} />
                      </span>
                    </div>
                    <span className="rf-row-side">{lesson.durationMinutes ? formatMinutes(lesson.durationMinutes) : ''}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      <section className="rf-section" aria-labelledby="revisoes-title">
        <div className="rf-section-head">
          <h2 id="revisoes-title">Revisões</h2>
          <Help title="revisão espaçada">
            <p>O ReviewFlow usa o FSRS-7, um algoritmo que calcula o melhor dia para rever cada tema: logo antes de você esquecer.</p>
            <p>Revisões chegam na etapa 7.</p>
          </Help>
        </div>
        <p className="rf-muted">
          {dueTopics === undefined ? 'Carregando…' : dueTopics === 0 ? 'Nenhuma revisão pendente.' : `${dueTopics} tema(s) para revisar hoje.`}
        </p>
      </section>
    </div>
  );
}
