import { Link, useNavigate } from 'react-router';
import type { Topic } from '../domain/entities';
import { deckCounts } from '../domain/flashcards';
import { accuracy, questionStats, RATING_LABELS, retrievability } from './data/memory';
import { areaFor } from './data/questions/bank';
import { useStudyActions } from './data/study';
import { startFocus, useTimer } from './data/timer';
import { useCollection } from './data/useCollection';
import { useToday } from './data/useToday';
import { useOverlays } from './overlayContext';
import { pct, shortDay } from './ReviewSheet';
import { SubjectLink } from './SubjectLink';
import { InsetGroup } from './ui/apple';
import { Button, plural, Sheet } from './ui/components';
import { Icon } from './ui/Icon';

// Everything about one topic, opened from any screen: how well it is remembered, the lesson it came
// from, its flashcards and its history.

export function TopicSheet({ topicId, onClose }: { topicId: string | null; onClose: () => void }) {
  const topic = useCollection('topics')?.find(t => t.id === topicId);
  return (
    <Sheet open={Boolean(topic)} title="Tema" onClose={onClose}>
      {topic && <TopicDetail key={topic.id} topic={topic} onClose={onClose} />}
    </Sheet>
  );
}

function TopicDetail({ topic, onClose }: { topic: Topic; onClose: () => void }) {
  const today = useToday();
  const navigate = useNavigate();
  const study = useStudyActions();
  const timer = useTimer();
  const { openLesson, openReview, openCard, openTreino } = useOverlays();
  const reviews = useCollection('reviews') ?? [];
  const subject = useCollection('subjects')?.find(s => s.id === topic.subjectId);
  const lesson = useCollection('lessons')?.find(l => topic.lessonIds.includes(l.id));
  const schedule = useCollection('schedules')?.find(s => s.id === lesson?.scheduleId);
  const deck = useCollection('decks')?.find(d => d.topicId === topic.id);
  const cards = useCollection('cards')?.filter(c => c.deckId === deck?.id) ?? [];
  const history = reviews.filter(r => r.targetKind === 'topic' && r.targetId === topic.id).sort((a, b) => b.at - a.at);
  const score = questionStats([topic], history).all;
  const area = areaFor(topic.title, subject?.name);
  const flash = deckCounts(cards, today);

  const focus = () => {
    if (!timer) startFocus({ label: topic.title, topicId: topic.id, subjectId: topic.subjectId, kind: 'questions' });
    onClose();
    navigate('/hoje', { viewTransition: true });
  };

  return (
    <div className="rf-detail">
      <div className="rf-detail-head">
        <SubjectLink id={topic.subjectId} name={subject?.name ?? topic.subjectId} colour={subject?.color} />
        <p className="rf-detail-title">{topic.title}</p>
      </div>
      <div className="rf-detail-actions">
        <Button variant="primary" icon="review" onClick={() => openReview(topic.id)}>Revisar agora</Button>
        <Button icon="clock" onClick={focus}>{timer ? 'Ver cronômetro' : 'Cronometrar'}</Button>
        {area && <Button icon="target" onClick={() => { openTreino({ title: topic.title, area, topicId: topic.id, subjectId: topic.subjectId }); onClose(); }}>Treinar</Button>}
        <Button icon="cards" onClick={() => { openCard({ topicId: topic.id, subjectId: topic.subjectId }); onClose(); }}>Criar flashcard</Button>
      </div>
      <ul className="rf-group-list">
        <li className="rf-cell"><span>Próxima revisão</span><span className="rf-cell-value">{topic.memory ? shortDay(topic.memory.dueAt) : '—'}</span></li>
        <li className="rf-cell"><span>Lembrança estimada hoje</span><span className="rf-cell-value rf-num">{pct(retrievability(topic.memory, today))}</span></li>
        <li className="rf-cell"><span>Acerto</span><span className="rf-cell-value rf-num">{score.total ? `${pct(accuracy(score))} · ${score.correct}/${score.total}` : '—'}</span></li>
        <li className="rf-cell"><span>Revisões · esquecimentos</span><span className="rf-cell-value rf-num">{Math.max(0, history.length - 1)} · {topic.memory?.lapses ?? 0}</span></li>
      </ul>
      {(lesson || deck || topic.link) && (
        <InsetGroup id="topic-links-title" title="Ligado a este tema">
          {lesson && (
            <li>
              <button type="button" className="rf-cell rf-cell-button" onClick={() => openLesson(lesson.id)}>
                <Icon name="book" size={18} />
                <span className="rf-cell-stack"><span>Aula</span>{schedule && <small>{schedule.title}</small>}</span>
                <Icon name="chevronRight" size={16} />
              </button>
            </li>
          )}
          {deck && (
            <li>
              <Link to={`/flashcards/${deck.id}`} className="rf-cell rf-cell-button" viewTransition>
                <Icon name="cards" size={18} />
                <span className="rf-cell-stack"><span>Flashcards</span><small>{plural(flash.total, 'cartão', 'cartões')}{flash.today ? ` · ${flash.today} para hoje` : ''}</small></span>
                <Icon name="chevronRight" size={16} />
              </Link>
            </li>
          )}
          {topic.link && (
            <li>
              <a className="rf-cell rf-cell-button" href={topic.link} target="_blank" rel="noreferrer">
                <Icon name="link" size={18} /><span className="rf-cell-stack"><span>Material</span></span><Icon name="chevronRight" size={16} />
              </a>
            </li>
          )}
        </InsetGroup>
      )}
      {topic.notes && <p className="rf-detail-notes">{topic.notes}</p>}
      <InsetGroup id="hist-title" title="Histórico">
        {history.map(h => (
          <li key={h.id} className="rf-cell">
            <span className="rf-cell-stack">
              <span>{h.id.endsWith('~0') ? 'Estudo inicial' : RATING_LABELS[h.rating]}{h.questions ? ` · ${h.questions.correct}/${h.questions.total}` : ''}</span>
              {h.notes && <small>{h.notes}</small>}
            </span>
            <span className="rf-cell-value">{shortDay(h.date)}</span>
          </li>
        ))}
      </InsetGroup>
      <Button variant="danger" icon="trash" onClick={() => { void study.removeTopic(topic); onClose(); }}>Remover do banco</Button>
    </div>
  );
}
