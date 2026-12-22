import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { importSchedule } from '../../data/repository';
import { addDays, localDate } from '../../domain/dates';
import { coverage, replanDates } from '../../domain/edital/plan';
import { defaultProfile, type Schedule } from '../../domain/entities';
import { scheduleToFile } from '../../domain/schedule/toEntities';
import type { Lesson, Subject } from '../../domain/entities';
import { formatScheduleIssues, parseSchedule } from '../../domain/schedule/validate';
import { useCollection } from '../data/useCollection';
import { useRepository } from '../data/RepositoryProvider';
import { AREA_LABELS, type BankArea, countByArea, loadFafipaQuestions } from '../data/questions/bank';
import { rescheduleAll } from '../data/study';
import { useProfile } from '../data/useProfile';
import { LessonForm } from '../LessonForm';
import { useOverlays } from '../overlayContext';
import { subjectPath } from '../SubjectLink';
import { useToday } from '../data/useToday';
import { InsetGroup, LargeTitle, ProgressRing } from '../ui/apple';
import { Button, EmptyState, Help, Segmented, Sheet, Skeleton, plural } from '../ui/components';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/toast';
import { LessonRow } from './HojePage';
import { AiPromptSheet } from './PresetsPage';

type Result = { title: string; summary: string; warnings: string[] };

/** File Handling API (installed app opening a .json); not in TypeScript's DOM types yet. */
interface LaunchQueue { setConsumer: (consumer: (params: { files: readonly FileSystemFileHandle[] }) => void | Promise<void>) => void }

export function CronogramaPage() {
  const schedules = useCollection('schedules');
  const lessons = useCollection('lessons');
  const navigate = useNavigate();
  const [importing, setImporting] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [dropped, setDropped] = useState('');
  const [dragging, setDragging] = useState(false);
  const [creating, setCreating] = useState(false);

  // Opened from the system ("Abrir com ReviewFlow" on a .json, installed app): same import sheet.
  useEffect(() => {
    const queue = (window as Window & { launchQueue?: LaunchQueue }).launchQueue;
    queue?.setConsumer(async params => {
      const file = await params.files[0]?.getFile();
      if (file) { setDropped(await file.text()); setImporting(true); }
    });
  }, []);

  // Dropping a .json anywhere in the window opens the import sheet with the file already read.
  useEffect(() => {
    const hasFiles = (e: DragEvent) => Boolean(e.dataTransfer?.types.includes('Files'));
    const over = (e: DragEvent) => { if (hasFiles(e)) { e.preventDefault(); setDragging(true); } };
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setDragging(false); };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer?.files[0];
      if (file) void file.text().then(text => { setDropped(text); setImporting(true); });
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => { window.removeEventListener('dragover', over); window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop); };
  }, []);

  return (
    <div className="rf-page">
      {dragging && <div className="rf-drop-hint" aria-hidden="true"><Icon name="upload" size={28} /><p>Solte o arquivo .json para importar</p></div>}
      <LargeTitle title="Plano de estudo" eyebrow="Seus cronogramas" trailing={
        <div className="rf-title-actions">
          <Link to="/cronograma/agenda" className="rf-glass-circle" aria-label="Agenda" viewTransition><Icon name="calendar" /></Link>
          <button type="button" className="rf-glass-circle rf-accent-circle" aria-label="Importar cronograma" onClick={() => setImporting(true)}><Icon name="plus" /></button>
        </div>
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
                    <small>{plural(own.length, 'aula', 'aulas')} · {plural(done, 'concluída', 'concluídas')}</small>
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
          <button type="button" className="rf-option" onClick={() => setCreating(true)}>
            <span className="rf-option-icon" style={{ background: 'var(--subject-5)' }}><Icon name="list" /></span>
            <strong>Montar do zero</strong><span>Dê um nome e adicione as aulas uma a uma.</span>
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
        initialText={dropped}
        onClose={() => { setImporting(false); setDropped(''); }}
        onImported={r => { setResult(r); setImporting(false); setDropped(''); }}
      />
      <NewScheduleSheet open={creating} onClose={() => setCreating(false)} />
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
    toast({ message: `${plural(pending.length, 'aula redistribuída', 'aulas redistribuídas')} a partir de hoje.`, undo: () => { repo.put('lessons', before); } });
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
            <Link to={subjectPath(c.subjectId)} className="rf-coverage-name" viewTransition>{subjectById.get(c.subjectId)?.name ?? c.subjectId}</Link>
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
          <p>{plural(late.length, 'aula atrasada', 'aulas atrasadas')}. Redistribuir manda as pendentes, na ordem, para os próximos dias com tempo livre.</p>
          <Button variant="secondary" icon="forward" onClick={replan}>Redistribuir pendentes</Button>
        </div>
      )}
    </section>
  );
}

/** The plan came with an exam date and the goal has none yet: offer it instead of asking for it again. */
function ExamDateCard({ schedule, today }: { schedule: Schedule; today: string }) {
  const { repo } = useRepository();
  const toast = useToast();
  const state = useProfile();
  const date = schedule.examDate;
  if (!state || !date || date < today || state.profile.examDate) return null;
  const use = () => {
    const [next] = repo.put('profile', [{ ...state.profile, examDate: date, examName: state.profile.examName ?? schedule.title }]).rows;
    void rescheduleAll(repo, next);
    toast({ message: `Prova marcada para ${shortDay(date)}. O Hoje já mostra o ritmo.` });
  };
  return (
    <div className="rf-banner-soft">
      <span>Este plano tem prova em <strong>{shortDay(date)}</strong>.</span>
      <Button variant="primary" icon="target" onClick={use}>Usar como objetivo</Button>
    </div>
  );
}

/** Add a lesson, export the plan as a ReviewFlow file, or delete it (with undo). */
function PlanActions({ schedule, lessons, subjectById }: { schedule: Schedule; lessons: Lesson[]; subjectById: Map<string, Subject> }) {
  const { repo } = useRepository();
  const toast = useToast();
  const navigate = useNavigate();
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(params.get('adicionar') === '1');
  const [deleting, setDeleting] = useState(false);
  const closeAdding = () => { setAdding(false); if (params.has('adicionar')) setParams({}, { replace: true }); };

  function exportFile() {
    const file = scheduleToFile(schedule, lessons, id => subjectById.get(id)?.name ?? id);
    const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${schedule.id}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function remove() {
    repo.remove('lessons', lessons.map(l => l.id));
    repo.remove('schedules', [schedule.id]);
    setDeleting(false);
    navigate('/cronograma');
    toast({ message: `“${schedule.title}” excluído`, undo: () => { repo.put('schedules', [schedule]); repo.put('lessons', lessons); } });
  }

  return (
    <div className="rf-plan-actions">
      <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>Adicionar aula</Button>
      <Button icon="upload" onClick={exportFile}>Exportar</Button>
      <Button variant="ghost" icon="trash" onClick={() => setDeleting(true)}>Excluir plano</Button>
      <Sheet open={adding} title="Adicionar aula" onClose={closeAdding}>
        {adding && <LessonForm scheduleId={schedule.id} defaultDate={today} onDone={l => { closeAdding(); toast({ message: `“${l.title}” adicionada` }); }} />}
      </Sheet>
      <Sheet open={deleting} title="Excluir plano" onClose={() => setDeleting(false)}>
        <p>Excluir <strong>{schedule.title}</strong> e {lessons.length === 1 ? 'sua aula' : `suas ${lessons.length} aulas`}? Os temas que já estão nas revisões continuam lá.</p>
        <div className="rf-detail-actions">
          <Button variant="primary" icon="trash" onClick={remove}>Excluir</Button>
          <Button onClick={() => setDeleting(false)}>Cancelar</Button>
        </div>
      </Sheet>
    </div>
  );
}

/** FAFIPA plan: practice by area from the local question bank (the 2.0 "matriz" and trainer). */
function FafipaCard() {
  const { openTreino } = useOverlays();
  const [counts, setCounts] = useState<Map<BankArea, number> | null>(null);
  useEffect(() => { void loadFafipaQuestions().then(b => setCounts(countByArea(b))); }, []);
  return (
    <section className="rf-card" aria-labelledby="fafipa-title">
      <div className="rf-card-head">
        <h2 id="fafipa-title" className="rf-card-title">Treino no estilo da FAFIPA</h2>
        <Help title="o treino FAFIPA"><p>Questões escritas no estilo da banca para o banco do app (não são de provas anteriores). Cada bloco tem até 5 questões com explicação e dica de como a banca cobra; o resultado pode virar revisão do FSRS-7.</p></Help>
      </div>
      {counts === null ? <Skeleton lines={2} /> : (
        <ul className="rf-area-list">
          {(Object.keys(AREA_LABELS) as BankArea[]).filter(a => counts.get(a)).map(a => (
            <li key={a}>
              <button type="button" onClick={() => openTreino({ title: AREA_LABELS[a], area: a })}>
                <span>{AREA_LABELS[a]}</span>
                <small className="rf-num">{plural(counts.get(a) ?? 0, 'questão', 'questões')}</small>
                <Icon name="chevronRight" size={14} />
              </button>
            </li>
          ))}
        </ul>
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
      {schedule && lessons && <PlanActions schedule={schedule} lessons={lessons} subjectById={subjectById} />}
      {schedule && <ExamDateCard schedule={schedule} today={today} />}
      {lessons && <CoverageCard lessons={lessons} subjectById={subjectById} today={today} startDate={schedule?.startDate} />}
      {schedule?.id === 'preset-fafipa' && <FafipaCard />}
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

/** "Montar do zero": an empty manual plan; lessons are added on its page. */
function NewScheduleSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { repo } = useRepository();
  const navigate = useNavigate();
  const today = useToday();
  const [title, setTitle] = useState('');

  function create(e: FormEvent) {
    e.preventDefault();
    const name = title.trim();
    if (!name) return;
    const now = Date.now();
    const base = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'plano';
    const schedule: Schedule = { id: `manual-${base}-${now.toString(36)}`, title: name, origin: 'manual', startDate: today, blocks: [], createdAt: now, updatedAt: now };
    repo.put('schedules', [schedule]);
    setTitle('');
    onClose();
    navigate(`/cronograma/${encodeURIComponent(schedule.id)}?adicionar=1`);
  }

  return (
    <Sheet open={open} title="Montar do zero" onClose={onClose}>
      <form className="rf-section" onSubmit={create}>
        <div className="rf-field">
          <label htmlFor="new-schedule-title">Nome do plano</label>
          <input id="new-schedule-title" className="rf-input" value={title} placeholder="Ex.: Residência 2027" onChange={e => setTitle(e.target.value)} autoComplete="off" />
        </div>
        <Button type="submit" variant="primary" icon="check" disabled={!title.trim()}>Criar e adicionar aulas</Button>
      </form>
    </Sheet>
  );
}

function ImportSheet({ open, onClose, onImported, initialText = '' }: { open: boolean; onClose: () => void; onImported: (r: Result) => void; initialText?: string }) {
  const { repo } = useRepository();
  const [text, setText] = useState(initialText);
  useEffect(() => { if (initialText) setText(initialText); }, [initialText]);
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
        summary: `${plural(stats.added, 'aula nova', 'aulas novas')}, ${plural(stats.updated, 'atualizada', 'atualizadas')}, ${plural(stats.removed, 'removida', 'removidas')}, ${stats.kept} sem mudança.`,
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
        <div className="rf-muted">
          Formato ReviewFlow (JSON).{' '}
          <Help title="o formato do cronograma">
            <p>Um arquivo com o título do cronograma, blocos (semanas ou módulos) e aulas com matéria, data e duração.</p>
            <p>Importar de novo o mesmo cronograma atualiza as aulas e mantém o que você já concluiu.</p>
          </Help>
        </div>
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
