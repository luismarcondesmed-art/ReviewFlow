import { useState } from 'react';
import { Link } from 'react-router';
import type { ErrorReason } from '../../domain/entities';
import { ERROR_REASONS, errorTotals } from '../data/plan';
import { notebookEntries } from '../data/notebook';
import { useCollection } from '../data/useCollection';
import { useParam } from '../data/useParam';
import { useOverlays } from '../overlayContext';
import { InsetGroup, LargeTitle } from '../ui/apple';
import { SubjectChip, plural } from '../ui/components';
import { Icon } from '../ui/Icon';
import { shortDay } from '../ReviewSheet';

// Error notebook: every "O que errei" note and error reason, from reviews, sessions and mock exams, in one
// searchable list. The reason totals say whether the problem is content or exam technique.

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const reasonLabel = new Map(ERROR_REASONS.map(r => [r.id, r.label]));

export function CadernoPage() {
  const reviews = useCollection('reviews');
  const sessions = useCollection('sessions');
  const topics = useCollection('topics');
  const subjects = useCollection('subjects');
  const exams = useCollection('exams');
  const { openTopic, openCard } = useOverlays();
  const [query, setQuery] = useState('');
  const [subjectId, setSubjectId] = useParam('materia');
  const [reason, setReason] = useState<ErrorReason | ''>('');

  const topicById = new Map(topics?.map(t => [t.id, t]));
  const subjectById = new Map(subjects?.map(s => [s.id, s]));
  const entries = notebookEntries({ reviews: reviews ?? [], sessions: sessions ?? [], topics: topics ?? [], exams: exams ?? [] });

  const totals = errorTotals(entries);
  const allErrors = totals.reduce((sum, r) => sum + r.count, 0);
  const q = fold(query.trim());
  const shown = entries.filter(e => {
    if (subjectId && !e.subjectIds.includes(subjectId)) return false;
    if (reason && !(e.errors?.[reason])) return false;
    if (!q) return true;
    const title = e.examTitle ?? (e.topicId ? topicById.get(e.topicId)?.title ?? '' : '');
    return fold(`${title} ${e.notes ?? ''}`).includes(q);
  });
  // The subject in the address stays an option even without notes, so the filter always shows what it does.
  const usedSubjects = [...new Set([...(subjectId ? [subjectId] : []), ...entries.flatMap(e => e.subjectIds)])];

  return (
    <div className="rf-page">
      <Link to="/revisar" className="rf-back" viewTransition><Icon name="chevronLeft" size={18} /> Revisões</Link>
      <LargeTitle title="Caderno de erros" eyebrow={`${plural(entries.length, 'anotação', 'anotações')} · ${plural(allErrors, 'erro classificado', 'erros classificados')}`} />

      <section className="rf-card" aria-labelledby="motivos-title">
        <h2 id="motivos-title" className="rf-card-title">Por que você erra</h2>
        {allErrors === 0 ? (
          <p className="rf-muted rf-small">Ao registrar questões, marque o motivo de cada erro. Aqui aparece se o problema é conteúdo (não sabia) ou prova (desatenção, interpretação).</p>
        ) : (
          <>
            <ul className="rf-reason-bars">
              {totals.map(r => (
                <li key={r.id}>
                  <button type="button" aria-pressed={reason === r.id} onClick={() => setReason(reason === r.id ? '' : r.id)}>
                    <span>{r.label}</span>
                    <span className="rf-reason-track" aria-hidden="true"><span style={{ inlineSize: `${(r.count / allErrors) * 100}%` }} /></span>
                    <strong className="rf-num">{Math.round((r.count / allErrors) * 100)}%</strong>
                  </button>
                </li>
              ))}
            </ul>
            <p className="rf-pace-note" data-tone="warn"><strong>{totals[0].label}</strong> é o motivo mais comum. {totals[0].hint}</p>
          </>
        )}
      </section>

      <div className="rf-section rf-filters">
        <label className="rf-search-field">
          <Icon name="search" size={16} />
          <input type="search" placeholder="Buscar no caderno" aria-label="Buscar no caderno" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        <select className="rf-input" aria-label="Matéria" value={subjectId} onChange={e => setSubjectId(e.target.value)}>
          <option value="">Todas as matérias</option>
          {usedSubjects.map(id => <option key={id} value={id}>{subjectById.get(id)?.name ?? id}</option>)}
        </select>
      </div>

      <InsetGroup id="anotacoes-title" title="Anotações" trailing={<span className="rf-count">{shown.length}</span>}>
        {reviews === undefined ? <li className="rf-cell rf-cell-empty">Carregando…</li>
          : shown.length === 0 ? <li className="rf-cell rf-cell-empty">{entries.length ? 'Nada com esse filtro.' : 'Nenhuma anotação ainda. Use o campo “Caderno de erros” ao registrar questões.'}</li>
          : shown.map(e => {
            const topic = e.topicId ? topicById.get(e.topicId) : undefined;
            const subject = subjectById.get(e.subjectIds[0] ?? '');
            const title = e.examTitle ?? topic?.title ?? subject?.name ?? 'Questões avulsas';
            const reasons = Object.entries(e.errors ?? {}).filter(([, n]) => (n ?? 0) > 0).map(([k, n]) => `${reasonLabel.get(k as ErrorReason)} ${n}`);
            const body = (
              <span className="rf-cell-stack">
                <span className="rf-cell-title">{title}</span>
                {e.notes && <span className="rf-note-text">{e.notes}</span>}
                <span className="rf-cell-meta">
                  {e.subjectIds.map(id => <SubjectChip key={id} id={id} name={subjectById.get(id)?.name ?? id} colour={subjectById.get(id)?.color} />)}
                  <span className="rf-cell-date">{shortDay(e.date)}{e.score ? ` · ${e.score.correct}/${e.score.total}` : ''}{reasons.length ? ` · ${reasons.join(', ')}` : ''}</span>
                </span>
              </span>
            );
            return (
              <li key={e.id} className="rf-cell">
                {topic ? <button type="button" className="rf-cell-main" onClick={() => openTopic(topic.id)}>{body}</button>
                  : e.examTitle ? <Link to="/simulados" className="rf-cell-main rf-plain-link" viewTransition>{body}</Link>
                  : body}
                {e.notes && (
                  <button type="button" className="rf-icon-btn" aria-label={`Criar flashcard de ${title}`} title="Criar flashcard" onClick={() => openCard({ topicId: topic?.id, subjectId: e.subjectIds[0], back: e.notes })}>
                    <Icon name="cards" size={16} />
                  </button>
                )}
              </li>
            );
          })}
      </InsetGroup>

    </div>
  );
}
