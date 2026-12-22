import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { CardSheet } from './CardSheet';
import { areaFor } from './data/questions/bank';
import { useRepository } from './data/RepositoryProvider';
import { topicIdFor } from './data/study';
import { startFocus, useTimer } from './data/timer';
import { useCollection } from './data/useCollection';
import { useLessonActions } from './data/useLessonActions';
import { LessonForm } from './LessonForm';
import { type LogPrefill, LogSheet } from './LogSheet';
import { type CardPrefill, OverlayContext, type Overlays, useOverlays } from './overlayContext';
import { ReviewSheet, shortDay } from './ReviewSheet';
import { SearchSheet } from './SearchSheet';
import { SubjectLink } from './SubjectLink';
import { TopicSheet } from './TopicSheet';
import { type TreinoTarget, TreinoSheet } from './Treino';
import { Button, formatMinutes, Priority, Sheet } from './ui/components';
import { Icon } from './ui/Icon';
import { useToast } from './ui/toast';

// App-wide sheets, opened from any screen: lesson, topic and review panels, search (Ctrl K), "Registrar
// estudo", question practice and "Criar flashcard".

export { useOverlays } from './overlayContext';

const longDate = (date?: string) => date
  ? new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  : 'Sem data';

function LessonSheet({ lessonId, onClose }: { lessonId: string | null; onClose: () => void }) {
  const { repo } = useRepository();
  const toast = useToast();
  const navigate = useNavigate();
  const timer = useTimer();
  const { openTopic, openTreino } = useOverlays();
  const [editing, setEditing] = useState(false);
  const lessons = useCollection('lessons');
  const subjects = useCollection('subjects');
  const schedules = useCollection('schedules');
  const topics = useCollection('topics');
  const actions = useLessonActions();
  const lesson = lessonId ? lessons?.find(l => l.id === lessonId) : undefined;
  const subject = lesson ? subjects?.find(s => s.id === lesson.subjectId) : undefined;
  const schedule = lesson ? schedules?.find(s => s.id === lesson.scheduleId) : undefined;
  const block = lesson ? schedule?.blocks.find(b => b.id === lesson.blockId) : undefined;
  const topic = lesson ? topics?.find(t => t.id === topicIdFor(lesson.id)) : undefined;
  const done = lesson?.status === 'done';
  const area = lesson ? areaFor(lesson.title, subject?.name) : undefined;
  const close = () => { setEditing(false); onClose(); };
  const remove = () => {
    if (!lesson) return;
    repo.remove('lessons', [lesson.id]);
    close();
    toast({ message: `“${lesson.title}” excluída`, undo: () => repo.put('lessons', [lesson]) });
  };
  const focus = () => {
    if (!lesson) return;
    if (!timer) startFocus({ label: lesson.title, lessonId: lesson.id, subjectId: lesson.subjectId, kind: 'theory' });
    close();
    navigate('/hoje', { viewTransition: true });
  };

  return (
    <Sheet open={Boolean(lesson)} title={editing ? 'Editar aula' : 'Aula'} onClose={close}>
      {lesson && editing && <LessonForm scheduleId={lesson.scheduleId} lesson={lesson} onDone={() => setEditing(false)} />}
      {lesson && !editing && (
        <div className="rf-detail">
          <div className="rf-detail-head">
            <SubjectLink id={lesson.subjectId} name={subject?.name ?? lesson.subjectId} colour={subject?.color} />
            <p className="rf-detail-title">{lesson.title}</p>
          </div>
          <ul className="rf-group-list">
            {schedule && (
              <li>
                <Link to={`/cronograma/${encodeURIComponent(schedule.id)}`} className="rf-cell rf-cell-button" onClick={close} viewTransition>
                  <Icon name="list" size={18} />
                  <span className="rf-cell-stack"><span>{schedule.title}</span>{block?.title && <small>{block.title}</small>}</span>
                  <Icon name="chevronRight" size={16} />
                </Link>
              </li>
            )}
            {topic && (
              <li>
                <button type="button" className="rf-cell rf-cell-button" onClick={() => openTopic(topic.id)}>
                  <Icon name="review" size={18} />
                  <span className="rf-cell-stack"><span>Nas revisões</span><small>{topic.memory ? `Próxima em ${shortDay(topic.memory.dueAt)}` : 'Sem data ainda'}</small></span>
                  <Icon name="chevronRight" size={16} />
                </button>
              </li>
            )}
            <li>
              {lesson.date ? (
                <Link to={`/cronograma/agenda?dia=${lesson.date}`} className="rf-cell rf-cell-button" onClick={close} viewTransition>
                  <Icon name="calendar" size={18} /><span className="rf-cell-stack"><span>{longDate(lesson.date)}</span><small>Ver o dia na agenda</small></span><Icon name="chevronRight" size={16} />
                </Link>
              ) : <span className="rf-cell"><Icon name="calendar" size={18} /><span>Data</span><span className="rf-cell-value">Sem data</span></span>}
            </li>
            {lesson.durationMinutes ? <li className="rf-cell"><Icon name="clock" size={18} /><span>Duração</span><span className="rf-cell-value">{formatMinutes(lesson.durationMinutes)}</span></li> : null}
            {lesson.priority && <li className="rf-cell"><Icon name="target" size={18} /><span>Prioridade</span><span className="rf-cell-value"><Priority value={lesson.priority} /></span></li>}
            {lesson.teacher && <li className="rf-cell"><Icon name="book" size={18} /><span>Professor</span><span className="rf-cell-value">{lesson.teacher}</span></li>}
            {lesson.link && (
              <li className="rf-cell">
                <Icon name="link" size={18} /><span>Material</span>
                <a className="rf-cell-value" href={lesson.link} target="_blank" rel="noreferrer">Abrir</a>
              </li>
            )}
          </ul>
          {lesson.notes && <p className="rf-detail-notes">{lesson.notes}</p>}
          <div className="rf-detail-actions">
            <Button variant={done ? 'secondary' : 'primary'} icon={done ? 'undo' : 'check'} onClick={() => { actions.toggle(lesson); if (!done) close(); }}>
              {done ? 'Reabrir' : 'Concluir'}
            </Button>
            {!done && <Button icon="clock" onClick={focus}>{timer ? 'Ver cronômetro' : 'Cronometrar'}</Button>}
            {!done && <Button icon="forward" onClick={() => { actions.postpone(lesson); close(); }}>Adiar um dia</Button>}
            {area && (
              <Button icon="target" onClick={() => { openTreino({ title: lesson.title, area, subjectId: lesson.subjectId, topicId: topic?.id }); close(); }}>
                Treinar questões
              </Button>
            )}
          </div>
          <div className="rf-detail-actions rf-detail-secondary">
            <Button variant="ghost" icon="list" onClick={() => setEditing(true)}>Editar</Button>
            <Button variant="ghost" icon="trash" onClick={remove}>Excluir</Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

type PanelKind = 'lesson' | 'topic' | 'review';

export function OverlayProvider({ children }: { children: ReactNode }) {
  // Lesson, topic and review link to each other, so only one of the three is open at a time.
  const [panel, setPanel] = useState<{ kind: PanelKind; id: string } | null>(null);
  const [searching, setSearching] = useState(false);
  const [log, setLog] = useState<LogPrefill | null>(null);
  const [treino, setTreino] = useState<TreinoTarget | null>(null);
  const [card, setCard] = useState<CardPrefill | null>(null);
  const { key } = useLocation();

  // Any navigation (a link inside a panel, or the back button) leaves the panel behind.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on every navigation.
  useEffect(() => { setPanel(null); setSearching(false); }, [key]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const value = useMemo<Overlays>(() => ({
    openLesson: id => setPanel({ kind: 'lesson', id }),
    openTopic: id => setPanel({ kind: 'topic', id }),
    openReview: id => setPanel({ kind: 'review', id }),
    openCard: setCard,
    openSearch: () => setSearching(true),
    openLog: (prefill = {}) => setLog(prefill),
    openTreino: setTreino,
  }), []);
  // <dialog> reports "close" late: when one panel gives way to another, its event must not close the new one.
  const closePanel = (kind: PanelKind) => () => setPanel(p => (p?.kind === kind ? null : p));
  const idOf = (kind: PanelKind) => (panel?.kind === kind ? panel.id : null);
  const closeSearch = useCallback(() => setSearching(false), []);
  return (
    <OverlayContext value={value}>
      {children}
      <SearchSheet open={searching} onClose={closeSearch} />
      <LessonSheet lessonId={idOf('lesson')} onClose={closePanel('lesson')} />
      <TopicSheet topicId={idOf('topic')} onClose={closePanel('topic')} />
      <ReviewSheet topicId={idOf('review')} onClose={closePanel('review')} />
      <TreinoSheet
        target={treino} onClose={() => setTreino(null)}
        onLog={score => {
          const t = treino;
          setTreino(null);
          setLog({ kind: 'questions', topicId: t?.topicId, subjectId: t?.subjectId, ...score });
        }}
      />
      <LogSheet prefill={log} onClose={() => setLog(null)} />
      <CardSheet prefill={card} onClose={() => setCard(null)} />
    </OverlayContext>
  );
}
