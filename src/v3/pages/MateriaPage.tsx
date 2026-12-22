import { type FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router';
import { addDays } from '../../domain/dates';
import type { Subject } from '../../domain/entities';
import { deckCounts } from '../../domain/flashcards';
import { accuracy, daysLate, questionStats } from '../data/memory';
import { notebookEntries } from '../data/notebook';
import { areaFor } from '../data/questions/bank';
import { useRepository } from '../data/RepositoryProvider';
import { minutesBySubject } from '../data/stats';
import { useCollection } from '../data/useCollection';
import { useToday } from '../data/useToday';
import { useOverlays } from '../overlayContext';
import { pct, shortDay, TopicRow } from '../ReviewSheet';
import { InsetGroup, LargeTitle, ProgressRing, Widget } from '../ui/apple';
import { Button, EmptyState, formatMinutes, plural, Sheet, Skeleton, subjectColour } from '../ui/components';
import { Icon } from '../ui/Icon';
import { LessonRow } from './HojePage';

// One subject, everything in one place: lessons, topics to review, flashcards, errors and mock exams.
// Every subject chip in the app leads here, and each block leads on to the full screen, already filtered.

const COLOURS = Array.from({ length: 8 }, (_, i) => `subject-${i + 1}`);
const SHOWN = 5;

function EditSubject({ subject, onDone }: { subject: Subject; onDone: () => void }) {
  const { repo } = useRepository();
  const [name, setName] = useState(subject.name);
  const [colour, setColour] = useState(subject.color ?? '');
  function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    repo.put('subjects', [{ ...subject, name: name.trim(), ...(colour ? { color: colour } : {}) }]);
    onDone();
  }
  return (
    <form className="rf-section" onSubmit={save}>
      <div className="rf-field"><label htmlFor="subject-name">Nome</label><input id="subject-name" className="rf-input" value={name} onChange={e => setName(e.target.value)} autoComplete="off" /></div>
      <fieldset className="rf-swatches">
        <legend>Cor</legend>
        {COLOURS.map((c, i) => (
          <label key={c}>
            <input type="radio" name="subject-colour" value={c} checked={colour === c} onChange={() => setColour(c)} aria-label={`Cor ${i + 1}`} />
            <span style={{ background: `var(--${c})` }} />
          </label>
        ))}
      </fieldset>
      <Button type="submit" variant="primary" icon="check" disabled={!name.trim()}>Salvar</Button>
    </form>
  );
}

export function MateriaPage() {
  const { subjectId = '' } = useParams();
  const today = useToday();
  const { openLog, openTreino, openCard, openTopic } = useOverlays();
  const subjects = useCollection('subjects');
  const lessons = useCollection('lessons');
  const topics = useCollection('topics');
  const reviews = useCollection('reviews') ?? [];
  const sessions = useCollection('sessions') ?? [];
  const exams = useCollection('exams') ?? [];
  const decks = useCollection('decks') ?? [];
  const cards = useCollection('cards') ?? [];
  const [editing, setEditing] = useState(false);

  if (!subjects || !lessons || !topics) return <div className="rf-page"><Skeleton lines={6} /></div>;
  const subject = subjects.find(s => s.id === subjectId);
  if (!subject) {
    return <div className="rf-page"><EmptyState icon="book" title="Matéria não encontrada" action={<Link to="/progresso" className="rf-btn rf-btn-secondary">Ver progresso</Link>} /></div>;
  }

  const own = lessons.filter(l => l.subjectId === subjectId);
  const done = own.filter(l => l.status === 'done').length;
  const next = own.filter(l => l.status === 'pending').sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.order - b.order);
  const ownTopics = topics.filter(t => t.subjectId === subjectId);
  const topicIds = new Set(ownTopics.map(t => t.id));
  const stats = questionStats(ownTopics, reviews, sessions.filter(s => s.subjectId === subjectId || topicIds.has(s.topicId ?? '')));
  const score = stats.bySubject.get(subjectId) ?? { correct: 0, total: 0 };
  const due = ownTopics.filter(t => t.memory && t.memory.dueAt <= today);
  const listed = [...ownTopics].sort((a, b) =>
    daysLate(b.memory, today) - daysLate(a.memory, today) || (a.memory?.dueAt ?? '9999').localeCompare(b.memory?.dueAt ?? '9999'));
  const minutes = new Map(minutesBySubject({ lessons, sessions }, addDays(today, -29))).get(subjectId) ?? 0;
  const ownDecks = decks.filter(d => d.subjectId === subjectId || topicIds.has(d.topicId ?? ''));
  const notes = notebookEntries({ reviews, sessions, topics, exams }).filter(e => e.subjectIds.includes(subjectId) && e.notes);
  const hardExams = exams.filter(e => e.subjectIds?.includes(subjectId)).sort((a, b) => b.date.localeCompare(a.date));
  const area = areaFor(subject.name, subject.name);
  const query = `?materia=${encodeURIComponent(subjectId)}`;

  return (
    <div className="rf-page">
      <Link to="/progresso" className="rf-back" viewTransition><Icon name="chevronLeft" size={18} /> Progresso</Link>
      <LargeTitle
        title={subject.name} eyebrow="Matéria"
        trailing={<button type="button" className="rf-glass-circle" aria-label="Editar matéria" onClick={() => setEditing(true)}><Icon name="edit" /></button>}
      >
        <span className="rf-subject-bar" style={{ background: subjectColour(subject.id, subject.color) }} aria-hidden="true" />
      </LargeTitle>

      <div className="rf-widgets">
        <Widget title="Acerto" icon="target" tint="var(--ring-2)">
          <p className="rf-widget-number rf-num">{pct(accuracy(score))}</p>
          <p className="rf-widget-caption rf-num">{score.correct}/{score.total} questões</p>
        </Widget>
        <Widget title="Aulas" icon="check" tint="var(--ring-1)">
          <p className="rf-widget-number rf-num">{done}<small>/{own.length}</small></p>
          <p className="rf-widget-caption">concluídas</p>
        </Widget>
        <Widget title="Para revisar" icon="review" tint="var(--ring-3)">
          <p className="rf-widget-number rf-num">{due.length}</p>
          <p className="rf-widget-caption">{plural(ownTopics.length, 'tema estudado', 'temas estudados')}</p>
        </Widget>
        <Widget title="Tempo · 30 dias" icon="clock" tint="var(--subject-4)">
          <p className="rf-widget-number rf-num">{formatMinutes(minutes)}</p>
          <p className="rf-widget-caption">estudados</p>
        </Widget>
      </div>

      <div className="rf-plan-actions">
        <Button variant="primary" icon="plus" onClick={() => openLog({ kind: 'questions', subjectId })}>Registrar estudo</Button>
        {area && <Button icon="target" onClick={() => openTreino({ title: subject.name, area, subjectId })}>Treinar questões</Button>}
        <Button icon="cards" onClick={() => openCard({ subjectId })}>Criar flashcard</Button>
      </div>

      <InsetGroup id="materia-temas" title="Temas" trailing={ownTopics.length > SHOWN ? <Link to={`/revisar/banco${query}`} className="rf-btn rf-btn-ghost" viewTransition>Ver os {ownTopics.length}</Link> : undefined}>
        {ownTopics.length === 0 ? <li className="rf-cell rf-cell-empty">Conclua uma aula desta matéria e ela entra nas revisões.</li>
          : listed.slice(0, SHOWN).map(t => <li key={t.id}><TopicRow topic={t} subject={subject} today={today} score={stats.byTopic.get(t.id)} /></li>)}
      </InsetGroup>

      {next.length > 0 && (
        <InsetGroup id="materia-aulas" title="Próximas aulas" trailing={<Link to="/cronograma" className="rf-btn rf-btn-ghost" viewTransition>Plano</Link>}
          footer={next.length > SHOWN ? `Mais ${plural(next.length - SHOWN, 'aula pendente', 'aulas pendentes')} no plano.` : undefined}>
          {next.slice(0, SHOWN).map(l => <LessonRow key={l.id} lesson={l} subject={subject} showDate />)}
        </InsetGroup>
      )}

      {ownDecks.length > 0 && (
        <InsetGroup id="materia-decks" title="Flashcards" trailing={<Link to="/flashcards" className="rf-btn rf-btn-ghost" viewTransition>Todos</Link>}>
          {ownDecks.map(d => {
            const c = deckCounts(cards.filter(card => card.deckId === d.id), today);
            return (
              <li key={d.id}>
                <Link to={`/flashcards/${d.id}`} className="rf-cell rf-cell-button" viewTransition>
                  <Icon name="cards" size={18} />
                  <span className="rf-cell-stack"><span className="rf-cell-title">{d.title}</span><small>{plural(c.total, 'cartão', 'cartões')}{c.today ? ` · ${c.today} para hoje` : ' · em dia'}</small></span>
                  <Icon name="chevronRight" size={16} />
                </Link>
              </li>
            );
          })}
        </InsetGroup>
      )}

      {notes.length > 0 && (
        <InsetGroup id="materia-erros" title="Caderno de erros" trailing={<Link to={`/caderno${query}`} className="rf-btn rf-btn-ghost" viewTransition>Abrir</Link>}>
          {notes.slice(0, 3).map(e => {
            const topic = topics.find(t => t.id === e.topicId);
            const body = <span className="rf-cell-stack"><span className="rf-cell-title">{e.examTitle ?? topic?.title ?? subject.name}</span><span className="rf-note-text">{e.notes}</span><small>{shortDay(e.date)}</small></span>;
            return <li key={e.id} className="rf-cell">{topic ? <button type="button" className="rf-cell-main" onClick={() => openTopic(topic.id)}>{body}</button> : body}</li>;
          })}
        </InsetGroup>
      )}

      {hardExams.length > 0 && (
        <InsetGroup id="materia-simulados" title="Simulados em que pesou" trailing={<Link to="/simulados" className="rf-btn rf-btn-ghost" viewTransition>Abrir</Link>}>
          {hardExams.slice(0, 3).map(e => (
            <li key={e.id} className="rf-cell">
              <ProgressRing value={e.total ? e.correct / e.total : 0} size={36} label="Acerto" />
              <span className="rf-cell-stack"><span className="rf-cell-title">{e.title}</span><small className="rf-num">{e.correct}/{e.total} · {shortDay(e.date)}</small></span>
            </li>
          ))}
        </InsetGroup>
      )}

      <Sheet open={editing} title="Editar matéria" onClose={() => setEditing(false)}>
        {editing && <EditSubject subject={subject} onDone={() => setEditing(false)} />}
      </Sheet>
    </div>
  );
}
