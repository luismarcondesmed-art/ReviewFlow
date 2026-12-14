import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { importSchedule } from '../../data/repository';
import { addDays, localDate } from '../../domain/dates';
import { coverage, replanDates } from '../../domain/edital/plan';
import { defaultProfile } from '../../domain/entities';
import type { Lesson, Subject } from '../../domain/entities';
import { formatScheduleIssues, parseSchedule } from '../../domain/schedule/validate';
import { useCollection } from '../data/useCollection';
import { useRepository } from '../data/RepositoryProvider';
import { useProfile } from '../data/useProfile';
import { useToday } from '../data/useToday';
import { InsetGroup, LargeTitle, ProgressRing } from '../ui/apple';
import { Button, EmptyState, Help, Segmented, Sheet, Skeleton } from '../ui/components';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/toast';
import { LessonRow } from './HojePage';
import { AiPromptSheet } from './PresetsPage';

type Result = { title: string; summary: string; warnings: string[] };

export function CronogramaPage() {
  const schedules = useCollection('schedules');
  const lessons = useCollection('lessons');
  const navigate = useNavigate();
  const [importing, setImporting] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  return (
    <div className="rf-page">
      <LargeTitle title="Plano de estudo" eyebrow="Seus cronogramas" trailing={
        <button type="button" className="rf-glass-circle rf-accent-circle" aria-label="Importar cronograma" onClick={() => setImporting(true)}><Icon name="plus" /></button>
      } />

      {result && (
        <div role="status" className="rf-alert rf-alert-ok">
          <p><strong>{result.title}</strong> importado. {result.summary}</p>
          {result.warnings.length > 0 && <ul className="rf-issues">{result.warnings.map(line => <li key={line}>{line}</li>)}</ul>}
        </div>
      )}

      {schedules === undefined ? <Skeleton lines={2} /> : schedules.length === 0 ? (
        <EmptyState icon="calendar" title="Nenhum cronograma ainda">
          Comece por um pronto, importe um arquivo ou gere um com IA.
        </EmptyState>
      ) : (
        <InsetGroup id="meus-title" title="Seus cronogramas">
          {schedules.map(s => {
            const own = lessons?.filter(l => l.scheduleId === s.id) ?? [];
            const done = own.filter(l => l.status === 'done').length;
            return (
              <li key={s.id}>
                <Link to={`/cronograma/${encodeURIComponent(s.id)}`} className="rf-cell rf-cell-button rf-schedule-cell" viewTransition>
                  <ProgressRing value={own.length ? done / own.length : 0} label="Concluído" />
                  <span className="rf-cell-stack">
                    <span className="rf-cell-title">{s.title}</span>
                    <small>{own.length} aulas · {done} concluída(s)</small>
                  </span>
                  <Icon name="chevronRight" size={16} />
                </Link>
              </li>
            );
          })}
        </InsetGroup>
      )}
      <ul className="rf-sr" aria-label="Cronogramas">
        {schedules?.map(s => <li key={s.id}>{s.title} · {lessons?.filter(l => l.scheduleId === s.id).length ?? 0} aulas</li>)}
      </ul>

      <section className="rf-section" aria-labelledby="adicionar-title">
        <h2 id="adicionar-title" className="rf-section-title">Adicionar cronograma</h2>
        <div className="rf-options">
          <button type="button" className="rf-option" onClick={() => setImporting(true)}>
            <span className="rf-option-icon" style={{ background: 'var(--subject-1)' }}><Icon name="upload" /></span>
            <strong>Importar arquivo ou JSON</strong><span>De um arquivo .json ou colando o texto.</span>
          </button>
          <button type="button" className="rf-option" onClick={() => navigate('/cronograma/edital')}>
            <span className="rf-option-icon" style={{ background: 'var(--subject-3)' }}><Icon name="target" /></span>
            <strong>Montar pelo edital</strong><span>Cole o conteúdo programático e defina o prazo.</span>
          </button>
          <button type="button" className="rf-option" onClick={() => navigate('/cronograma/prontos')}>
            <span className="rf-option-icon" style={{ background: 'var(--subject-2)' }}><Icon name="book" /></span>
            <strong>Usar um pronto</strong><span>FAFIPA, Medcof, Estratégia e MedReview.</span>
          </button>
          <button type="button" className="rf-option" onClick={() => setPrompting(true)}>
            <span className="rf-option-icon" style={{ background: 'var(--subject-4)' }}><Icon name="sparkles" /></span>
            <strong>Gerar com IA</strong><span>Prints e PDFs viram cronograma.</span>
          </button>
        </div>
      </section>

      <AiPromptSheet open={prompting} onClose={() => setPrompting(false)} />
      <ImportSheet
        open={importing}
        onClose={() => setImporting(false)}
        onImported={r => { setResult(r); setImporting(false); }}
      />
    </div>
  );
}

const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');

/** Seen / missing per discipline, forecast at the current pace and a button to move late lessons forward. */
function CoverageCard({ lessons, subjectById, today, startDate }: { lessons: Lesson[]; subjectById: Map<string, Subject>; today: string; startDate?: string }) {
  const { repo } = useRepository();
  const toast = useToast();
  const profile = useProfile()?.profile ?? defaultProfile(0);
  if (lessons.length === 0) return null;
  const { subjects, weighted } = coverage(lessons);
  const pending = lessons.filter(l => l.status === 'pending').sort((a, b) => a.order - b.order);
  const late = pending.filter(l => l.date && l.date < today);
  // Pace over the last 4 weeks, or since the plan started when that is more recent (at least 1 week).
  const since = startDate && startDate > addDays(today, -27) ? startDate : addDays(today, -27);
  const weeks = Math.max(1, (Date.parse(`${today}T12:00:00`) - Date.parse(`${since}T12:00:00`)) / 86_400_000 / 7);
  const perWeek = lessons.filter(l => l.status === 'done' && l.doneAt && localDate(new Date(l.doneAt)) >= since).length / weeks;
  const finish = perWeek > 0 && pending.length ? addDays(today, Math.ceil((pending.length / perWeek) * 7)) : undefined;
  const exam = profile.examDate;

  function replan() {
    const dates = replanDates(pending, today, { weeklyMinutes: profile.weeklyMinutes });
    const before = pending.map(l => ({ ...l }));
    repo.put('lessons', pending.map(l => ({ ...l, date: dates.get(l.id) ?? l.date })));
    toast({ message: `${pending.length} aula(s) redistribuída(s) a partir de hoje.`, undo: () => { repo.put('lessons', before); } });
  }

  return (
    <section className="rf-card" aria-labelledby="cobertura-title">
      <div className="rf-card-head">
        <h2 id="cobertura-title" className="rf-card-title">Visto e falta</h2>
        <Help title="visto e falta">
          <p>Quanto de cada disciplina você já estudou. O total pondera pela importância: um tema essencial conta mais que um opcional.</p>
        </Help>
      </div>
      <p className="rf-plan-big"><strong className="rf-num">{Math.round(weighted * 100)}%</strong> do conteúdo, pelo peso</p>
      <ul className="rf-coverage">
        {subjects.map(c => (
          <li key={c.subjectId}>
            <span className="rf-coverage-name">{subjectById.get(c.subjectId)?.name ?? c.subjectId}</span>
            <span className="rf-reason-track" aria-hidden="true"><span style={{ inlineSize: `${(c.done / c.total) * 100}%` }} /></span>
            <span className="rf-num rf-coverage-count">{c.done}/{c.total}</span>
          </li>
        ))}
      </ul>
      <p className="rf-muted rf-small">
        {pending.length === 0 ? '1ª passada concluída. Agora é revisar e fazer questões.'
          : finish ? `No ritmo atual (${perWeek.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por semana), a 1ª passada termina em ${shortDay(finish)}${exam && finish > exam ? ', depois da prova' : ''}.`
          : 'Conclua aulas para ver quando a 1ª passada termina no seu ritmo.'}
      </p>
      {late.length > 0 && (
        <div className="rf-pace-note" data-tone="warn">
          <p>{late.length} aula(s) atrasada(s). Redistribuir manda as pendentes, na ordem, para os próximos dias com tempo livre.</p>
          <Button variant="secondary" icon="forward" onClick={replan}>Redistribuir pendentes</Button>
        </div>
      )}
    </section>
  );
}

type LessonFilter = 'pending' | 'all' | 'done';
const FILTERS: { id: LessonFilter; label: string }[] = [{ id: 'pending', label: 'Pendentes' }, { id: 'all', label: 'Todas' }, { id: 'done', label: 'Concluídas' }];

export function CronogramaDetailPage() {
  const { scheduleId = '' } = useParams();
  const schedules = useCollection('schedules');
  const lessons = useCollection('lessons', { field: 'scheduleId', equals: scheduleId });
  const subjects = useCollection('subjects');
  const today = useToday();
  const [filter, setFilter] = useState<LessonFilter>('pending');
  const schedule = schedules?.find(s => s.id === scheduleId);
  const subjectById = new Map<string, Subject>(subjects?.map(s => [s.id, s]));

  if (schedules !== undefined && !schedule) {
    return <EmptyState icon="calendar" title="Cronograma não encontrado" action={<Link className="rf-btn rf-btn-secondary" to="/cronograma">Voltar</Link>} />;
  }
  const all = lessons ?? [];
  const done = all.filter(l => l.status === 'done').length;
  const visible = (l: Lesson) => filter === 'all' || (filter === 'done' ? l.status === 'done' : l.status !== 'done');
  const byBlock = new Map<string, Lesson[]>();
  for (const l of [...all].sort((a, b) => a.order - b.order)) {
    if (!visible(l)) continue;
    byBlock.set(l.blockId, [...(byBlock.get(l.blockId) ?? []), l]);
  }
  const nextBlock = schedule?.blocks.find(b => all.some(l => l.blockId === b.id && l.status !== 'done'));

  return (
    <div className="rf-page">
      <Link to="/cronograma" className="rf-back" viewTransition><Icon name="chevronLeft" size={18} /> Plano de estudo</Link>
      <LargeTitle title={schedule?.title ?? '…'} eyebrow={schedule?.source}>
        <div className="rf-detail-summary">
          <ProgressRing value={all.length ? done / all.length : 0} size={56} label="Concluído" />
          <p><strong className="rf-num">{done}</strong> de <span className="rf-num">{all.length}</span> aulas concluídas{nextBlock ? <> · agora em <strong>{nextBlock.title}</strong></> : null}</p>
        </div>
      </LargeTitle>
      {lessons && <CoverageCard lessons={lessons} subjectById={subjectById} today={today} startDate={schedule?.startDate} />}
      <Segmented label="Mostrar" value={filter} options={FILTERS} onChange={setFilter} />
      {lessons === undefined ? <Skeleton /> : byBlock.size === 0 ? (
        <EmptyState icon="check" title={filter === 'pending' ? 'Tudo concluído' : 'Nenhuma aula aqui'} />
      ) : (
        schedule?.blocks.filter(b => byBlock.has(b.id)).map(b => {
          const list = byBlock.get(b.id) ?? [];
          const blockAll = all.filter(l => l.blockId === b.id);
          return (
            <InsetGroup
              key={b.id} id={`bloco-${b.id}`} title={b.title || 'Sem bloco'}
              trailing={<span className="rf-count">{blockAll.filter(l => l.status === 'done').length}/{blockAll.length}</span>}
            >
              {list.map(l => <LessonRow key={l.id} lesson={l} subject={subjectById.get(l.subjectId)} showDate={l.date !== today} />)}
            </InsetGroup>
          );
        })
      )}
    </div>
  );
}

function ImportSheet({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: (r: Result) => void }) {
  const { repo } = useRepository();
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseSchedule(text);
    if (!parsed.ok) { setErrors(formatScheduleIssues(parsed.errors)); return; }
    setBusy(true);
    try {
      const { stats, schedule } = await importSchedule(repo, parsed.schedule);
      setErrors(null);
      setText('');
      onImported({
        title: schedule.title,
        summary: `${stats.added} aula(s) nova(s), ${stats.updated} atualizada(s), ${stats.removed} removida(s), ${stats.kept} sem mudança.`,
        warnings: formatScheduleIssues(parsed.warnings),
      });
    } catch (error) {
      setErrors([error instanceof Error ? error.message : String(error)]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} title="Importar cronograma" onClose={onClose}>
      <form onSubmit={onSubmit} className="rf-section">
        <p className="rf-muted">
          Formato ReviewFlow (JSON).{' '}
          <Help title="o formato do cronograma">
            <p>Um arquivo com o título do cronograma, blocos (semanas ou módulos) e aulas com matéria, data e duração.</p>
            <p>Importar de novo o mesmo cronograma atualiza as aulas e mantém o que você já concluiu.</p>
          </Help>
        </p>
        <div className="rf-field">
          <label htmlFor="schedule-file">Arquivo .json</label>
          <input
            id="schedule-file" type="file" accept="application/json,.json"
            onChange={e => { const file = e.target.files?.[0]; if (file) void file.text().then(setText); e.target.value = ''; }}
          />
        </div>
        <div className="rf-field">
          <label htmlFor="schedule-json">Ou cole o JSON</label>
          <textarea id="schedule-json" rows={8} value={text} onChange={e => setText(e.target.value)} spellCheck={false} />
        </div>
        {errors && (
          <div role="alert" className="rf-alert rf-alert-error">
            <p>Não foi possível importar:</p>
            <ul className="rf-issues">{errors.map(line => <li key={line}>{line}</li>)}</ul>
          </div>
        )}
        <Button type="submit" variant="primary" busy={busy} disabled={!text.trim()}>{busy ? 'Importando…' : 'Importar'}</Button>
      </form>
    </Sheet>
  );
}
