import { useState } from 'react';
import { Link } from 'react-router';
import { accuracy, questionStats } from '../data/memory';
import { useCollection } from '../data/useCollection';
import { useParam } from '../data/useParam';
import { useToday } from '../data/useToday';
import { InsetGroup, LargeTitle } from '../ui/apple';
import { Segmented, SubjectChip, plural } from '../ui/components';
import { Icon } from '../ui/Icon';
import { pct, TopicRow } from '../ReviewSheet';
import { subjectPath } from '../SubjectLink';

type Filter = 'all' | 'weak' | 'due';
const FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'weak', label: 'Abaixo de 70%' },
  { id: 'due', label: 'Para revisar' },
] as const;

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function BancoPage() {
  const today = useToday();
  const topics = useCollection('topics');
  const reviews = useCollection('reviews');
  const subjects = useCollection('subjects');
  const sessions = useCollection('sessions') ?? [];
  const [query, setQuery] = useState('');
  const [shownParam, setFilter] = useParam('mostrar');
  const filter: Filter = shownParam === 'weak' || shownParam === 'due' ? shownParam : 'all';
  const [subjectFilter, setSubjectFilter] = useParam('materia');

  const all = topics ?? [];
  const stats = questionStats(all, reviews ?? [], sessions);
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
        <Segmented label="Mostrar" value={filter} options={FILTERS} onChange={v => setFilter(v === 'all' ? '' : v)} />
      </div>

      <InsetGroup id="temas-title" title={subjectFilter ? `Temas de ${subjectById.get(subjectFilter)?.name ?? subjectFilter}` : 'Temas'}
        trailing={<>{subjectFilter && <Link to={subjectPath(subjectFilter)} className="rf-btn rf-btn-ghost" viewTransition>Abrir matéria</Link>}<span className="rf-count">{shown.length}</span></>}>
        {shown.length === 0 ? <li className="rf-cell rf-cell-empty">Nenhum tema com esse filtro.</li>
          : shown.map(t => <li key={t.id}><TopicRow topic={t} subject={subjectById.get(t.subjectId)} today={today} score={stats.byTopic.get(t.id)} /></li>)}
      </InsetGroup>

    </div>
  );
}
