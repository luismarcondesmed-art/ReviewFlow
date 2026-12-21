import { useState } from 'react';
import type { ErrorCounts, ErrorReason } from '../../domain/entities';
import { ERROR_REASONS, errorTotals } from '../data/plan';
import { useCollection } from '../data/useCollection';
import { InsetGroup, LargeTitle } from '../ui/apple';
import { SubjectChip, plural } from '../ui/components';
import { Icon } from '../ui/Icon';
import { ReviewSheet, shortDay, useReviewSheet } from '../ReviewSheet';

// Error notebook: every "O que errei" note and error reason, from reviews and from sessions, in one
// searchable list. The reason totals say whether the problem is content or exam technique.

interface Entry { id: string; at: number; date: string; notes?: string; errors?: ErrorCounts; score?: { correct: number; total: number }; topicId?: string; subjectId?: string }

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const reasonLabel = new Map(ERROR_REASONS.map(r => [r.id, r.label]));

export function CadernoPage() {
  const reviews = useCollection('reviews');
  const sessions = useCollection('sessions');
  const topics = useCollection('topics');
  const subjects = useCollection('subjects');
  const sheet = useReviewSheet();
  const [query, setQuery] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [reason, setReason] = useState<ErrorReason | ''>('');

  const topicById = new Map(topics?.map(t => [t.id, t]));
  const subjectById = new Map(subjects?.map(s => [s.id, s]));
  const entries: Entry[] = [
    ...(reviews ?? []).filter(r => r.targetKind === 'topic' && (r.notes || r.errors))
      .map(r => ({ id: r.id, at: r.at, date: r.date, notes: r.notes, errors: r.errors, score: r.questions, topicId: r.targetId, subjectId: topicById.get(r.targetId)?.subjectId })),
    ...(sessions ?? []).filter(s => !s.reviewId && (s.notes || s.errors))
      .map(s => ({ id: s.id, at: s.createdAt, date: s.date, notes: s.notes, errors: s.errors, score: s.questions, topicId: s.topicId, subjectId: s.subjectId ?? (s.topicId ? topicById.get(s.topicId)?.subjectId : undefined) })),
  ].sort((a, b) => b.at - a.at);

  const totals = errorTotals(entries);
  const allErrors = totals.reduce((sum, r) => sum + r.count, 0);
  const q = fold(query.trim());
  const shown = entries.filter(e => {
    if (subjectId && e.subjectId !== subjectId) return false;
    if (reason && !(e.errors?.[reason])) return false;
    if (!q) return true;
    const title = e.topicId ? topicById.get(e.topicId)?.title ?? '' : '';
    return fold(`${title} ${e.notes ?? ''}`).includes(q);
  });
  const usedSubjects = [...new Set(entries.map(e => e.subjectId).filter(Boolean))] as string[];

  return (
    <div className="rf-page">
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
            const subject = e.subjectId ? subjectById.get(e.subjectId) : undefined;
            const reasons = Object.entries(e.errors ?? {}).filter(([, n]) => (n ?? 0) > 0).map(([k, n]) => `${reasonLabel.get(k as ErrorReason)} ${n}`);
            const body = (
              <span className="rf-cell-stack">
                <span className="rf-cell-title">{topic?.title ?? subject?.name ?? 'Questões avulsas'}</span>
                {e.notes && <span className="rf-note-text">{e.notes}</span>}
                <span className="rf-cell-meta">
                  {e.subjectId && <SubjectChip id={e.subjectId} name={subject?.name ?? e.subjectId} colour={subject?.color} />}
                  <span className="rf-cell-date">{shortDay(e.date)}{e.score ? ` · ${e.score.correct}/${e.score.total}` : ''}{reasons.length ? ` · ${reasons.join(', ')}` : ''}</span>
                </span>
              </span>
            );
            return (
              <li key={e.id}>
                {topic ? <button type="button" className="rf-cell rf-cell-button" onClick={() => sheet.open(topic)}>{body}<Icon name="chevronRight" size={16} /></button>
                  : <div className="rf-cell">{body}</div>}
              </li>
            );
          })}
      </InsetGroup>

      <ReviewSheet key={sheet.topic?.id ?? 'none'} topic={sheet.topic} onClose={sheet.close} />
    </div>
  );
}
