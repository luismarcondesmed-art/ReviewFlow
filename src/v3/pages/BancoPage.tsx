import { useState } from 'react';
import { Link } from 'react-router';
import type { Topic } from '../../domain/entities';
import { accuracy, questionStats, RATING_LABELS, retrievability } from '../data/memory';
import { useStudyActions } from '../data/study';
import { useCollection } from '../data/useCollection';
import { useToday } from '../data/useToday';
import { InsetGroup, LargeTitle } from '../ui/apple';
import { Button, Segmented, Sheet, SubjectChip, plural } from '../ui/components';
import { Icon } from '../ui/Icon';
import { pct, ReviewSheet, shortDay, TopicRow, useReviewSheet } from '../ReviewSheet';

type Filter = 'all' | 'weak' | 'due';
const FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'weak', label: 'Abaixo de 70%' },
  { id: 'due', label: 'Para revisar' },
] as const;

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function TopicSheet({ topic, onClose, onReview }: { topic: Topic | null; onClose: () => void; onReview: (t: Topic) => void }) {
  const reviews = useCollection('reviews');
  const subjects = useCollection('subjects');
  const today = useToday();
  const study = useStudyActions();
  const history = (reviews ?? []).filter(r => r.targetId === topic?.id).sort((a, b) => b.at - a.at);
  const subject = subjects?.find(s => s.id === topic?.subjectId);
  const r = retrievability(topic?.memory, today);
  return (
    <Sheet open={topic !== null} title="Tema" onClose={onClose}>
      {topic && (
        <div className="rf-detail">
          <div className="rf-detail-head">
            <SubjectChip id={topic.subjectId} name={subject?.name ?? topic.subjectId} colour={subject?.color} />
            <p className="rf-detail-title">{topic.title}</p>
          </div>
          <ul className="rf-group-list">
            <li className="rf-cell"><span>Próxima revisão</span><span className="rf-cell-value">{topic.memory ? shortDay(topic.memory.dueAt) : '—'}</span></li>
            <li className="rf-cell"><span>Lembrança estimada hoje</span><span className="rf-cell-value rf-num">{pct(r)}</span></li>
            <li className="rf-cell"><span>Revisões · esquecimentos</span><span className="rf-cell-value rf-num">{Math.max(0, history.length - 1)} · {topic.memory?.lapses ?? 0}</span></li>
          </ul>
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
          <div className="rf-detail-actions">
            <Button variant="primary" icon="review" onClick={() => { onClose(); onReview(topic); }}>Revisar agora</Button>
            <Button variant="danger" icon="trash" onClick={() => { void study.removeTopic(topic); onClose(); }}>Remover</Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

export function BancoPage() {
  const today = useToday();
  const topics = useCollection('topics');
  const reviews = useCollection('reviews');
  const subjects = useCollection('subjects');
  const sheet = useReviewSheet();
  const [detail, setDetail] = useState<Topic | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [subjectFilter, setSubjectFilter] = useState('');

  const all = topics ?? [];
  const stats = questionStats(all, reviews ?? []);
  const subjectById = new Map(subjects?.map(s => [s.id, s]));
  const q = fold(query.trim());
  const shown = all.filter(t => {
    if (q && !fold(t.title).includes(q)) return false;
    if (subjectFilter && t.subjectId !== subjectFilter) return false;
    const acc = accuracy(stats.byTopic.get(t.id) ?? { correct: 0, total: 0 });
    if (filter === 'weak' && (acc === undefined || acc >= 0.7)) return false;
    if (filter === 'due' && !(t.memory && t.memory.dueAt <= today)) return false;
    return true;
  }).sort((a, b) => (accuracy(stats.byTopic.get(a.id) ?? { correct: 0, total: 0 }) ?? 2) - (accuracy(stats.byTopic.get(b.id) ?? { correct: 0, total: 0 }) ?? 2) || a.title.localeCompare(b.title));

  // Per-subject accuracy, worst first: the clearest signal of where to spend question time.
  const subjectRows = [...new Set(all.map(t => t.subjectId))].map(id => {
    const score = stats.bySubject.get(id) ?? { correct: 0, total: 0 };
    return { id, score, acc: accuracy(score), count: all.filter(t => t.subjectId === id).length };
  }).sort((a, b) => (a.acc ?? 2) - (b.acc ?? 2) || b.count - a.count);

  return (
    <div className="rf-page">
      <Link to="/revisar" className="rf-back" viewTransition><Icon name="chevronLeft" size={18} /> Revisões</Link>
      <LargeTitle title="Banco de estudo" eyebrow={`${all.length} temas · ${stats.all.total} questões · ${pct(accuracy(stats.all))} de acerto`} />

      <InsetGroup id="materias-acerto-title" title="Acerto por matéria" footer="Da matéria com menos acerto para a com mais. Toque para filtrar os temas.">
        {subjectRows.length === 0 ? <li className="rf-cell rf-cell-empty">Os temas aparecem aqui quando você conclui aulas.</li> : subjectRows.map(s => (
          <li key={s.id}>
            <button type="button" className="rf-cell rf-cell-button" aria-pressed={subjectFilter === s.id} onClick={() => setSubjectFilter(subjectFilter === s.id ? '' : s.id)}>
              <span className="rf-cell-stack">
                <SubjectChip id={s.id} name={subjectById.get(s.id)?.name ?? s.id} colour={subjectById.get(s.id)?.color} />
                <small className="rf-num">{plural(s.count, 'tema', 'temas')} · {s.score.correct}/{s.score.total} questões · {s.score.total - s.score.correct} erros</small>
              </span>
              <span className="rf-acc-bar" aria-hidden="true"><span style={{ inlineSize: `${(s.acc ?? 0) * 100}%` }} data-low={s.acc !== undefined && s.acc < 0.7} /></span>
              <strong className="rf-num rf-acc-value">{pct(s.acc)}</strong>
            </button>
          </li>
        ))}
      </InsetGroup>

      <div className="rf-section">
        <label className="rf-search-field">
          <Icon name="search" size={16} />
          <input type="search" placeholder="Buscar tema" aria-label="Buscar tema" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        <Segmented label="Mostrar" value={filter} options={FILTERS} onChange={setFilter} />
      </div>

      <InsetGroup id="temas-title" title="Temas" trailing={<span className="rf-count">{shown.length}</span>}>
        {shown.length === 0 ? <li className="rf-cell rf-cell-empty">Nenhum tema com esse filtro.</li>
          : shown.map(t => <li key={t.id}><TopicRow topic={t} subject={subjectById.get(t.subjectId)} today={today} score={stats.byTopic.get(t.id)} onReview={() => setDetail(t)} /></li>)}
      </InsetGroup>

      <TopicSheet key={detail?.id ?? 'none'} topic={detail} onClose={() => setDetail(null)} onReview={sheet.open} />
      <ReviewSheet key={sheet.topic?.id ?? 'no-review'} topic={sheet.topic} onClose={sheet.close} />
    </div>
  );
}
