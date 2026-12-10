import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { addDays } from '../../domain/dates';
import { newId, type Profile, type Subject, type WeeklyMinutes } from '../../domain/entities';
import { useCollection } from '../data/useCollection';
import { useProfile } from '../data/useProfile';
import { useRepository } from '../data/RepositoryProvider';
import { activeDays, currentWeek, examScore, minutesOn, streak } from '../data/stats';
import { useToday } from '../data/useToday';
import { InsetGroup, LargeTitle, ProgressRing, Widget } from '../ui/apple';
import { ACCENTS, FONTS, setAppearance, TEXT_SIZES, THEMES, useAppearance } from '../ui/appearance';
import { Button, EmptyState, formatMinutes, Help, Segmented, Sheet, SubjectChip } from '../ui/components';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/toast';

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const SHORT_WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

/* ── Revisar ───────────────────────────────────────────────────────────── */

export function RevisarPage() {
  const lessons = useCollection('lessons');
  const done = lessons?.filter(l => l.status === 'done').length ?? 0;
  return (
    <div className="rf-page">
      <LargeTitle title="Revisar" eyebrow="Revisão espaçada · FSRS-7" />
      <div className="rf-hero-card">
        <span className="rf-app-icon rf-app-icon-lg" style={{ background: 'var(--ring-3)' }}><Icon name="review" size={28} /></span>
        <p className="rf-hero-title">Temas e revisões chegam na próxima etapa</p>
        <p className="rf-muted">
          Cada aula concluída vai poder virar um tema com revisões agendadas pelo FSRS-7, como na 2.0: registrar acertos e
          total, dificuldade e histórico. {done > 0 ? `Você já tem ${done} aula(s) concluída(s) prontas para virar tema.` : ''}
        </p>
      </div>
    </div>
  );
}

/* ── Progresso ─────────────────────────────────────────────────────────── */

const HEATMAP_WEEKS = 18;
const HEATMAP_LABELS = [['mon', 'S'], ['tue', ''], ['wed', 'Q'], ['thu', ''], ['fri', 'S'], ['sat', ''], ['sun', 'D']] as const;

function ExamSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { repo } = useRepository();
  const today = useToday();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [total, setTotal] = useState('');
  const [correct, setCorrect] = useState('');
  const t = Number(total);
  const c = Number(correct);
  const valid = title.trim() && t > 0 && c >= 0 && c <= t && Number.isInteger(t) && Number.isInteger(c);

  function save(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    const id = newId();
    repo.put('exams', [{ id, title: title.trim(), date, total: t, correct: c }]);
    toast({ message: `Simulado registrado: ${Math.round((c / t) * 100)}%`, undo: () => repo.remove('exams', [id]) });
    setTitle(''); setTotal(''); setCorrect('');
    onClose();
  }

  return (
    <Sheet open={open} title="Registrar simulado" onClose={onClose}>
      <form className="rf-section" onSubmit={save}>
        <div className="rf-field"><label htmlFor="exam-title">Nome</label><input id="exam-title" className="rf-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex.: Simulado ENARE 1" /></div>
        <div className="rf-field"><label htmlFor="exam-date">Data</label><input id="exam-date" className="rf-input" type="date" value={date} onChange={e => setDate(e.target.value || today)} /></div>
        <div className="rf-field-row">
          <div className="rf-field"><label htmlFor="exam-correct">Acertos</label><input id="exam-correct" className="rf-input" inputMode="numeric" value={correct} onChange={e => setCorrect(e.target.value.replace(/\D/g, ''))} /></div>
          <div className="rf-field"><label htmlFor="exam-total">Questões</label><input id="exam-total" className="rf-input" inputMode="numeric" value={total} onChange={e => setTotal(e.target.value.replace(/\D/g, ''))} /></div>
        </div>
        {t > 0 && c > t && <p role="alert" className="rf-alert rf-alert-error">Acertos não podem passar do total de questões.</p>}
        <Button type="submit" variant="primary" icon="check" disabled={!valid}>Salvar</Button>
      </form>
    </Sheet>
  );
}

export function ProgressoPage() {
  const today = useToday();
  const lessons = useCollection('lessons');
  const sessions = useCollection('sessions');
  const reviews = useCollection('reviews');
  const exams = useCollection('exams');
  const subjects = useCollection('subjects');
  const [examOpen, setExamOpen] = useState(false);

  const activity = { lessons: lessons ?? [], sessions: sessions ?? [], reviews: reviews ?? [] };
  const days = activeDays(activity);
  const week = currentWeek(today);
  const weekMinutes = week.reduce((sum, d) => sum + minutesOn(d, activity), 0);
  const doneTotal = lessons?.filter(l => l.status === 'done').length ?? 0;
  const sortedExams = [...(exams ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  const average = sortedExams.length ? Math.round(sortedExams.reduce((s, e) => s + examScore(e), 0) / sortedExams.length) : undefined;

  // Heatmap: columns are weeks (Monday first), ending with the current week.
  const firstMonday = addDays(week[0], -7 * (HEATMAP_WEEKS - 1));
  const columns = Array.from({ length: HEATMAP_WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(firstMonday, w * 7 + d)));
  const level = (day: string) => {
    if (day > today) return -1;
    const m = minutesOn(day, activity);
    if (!days.has(day)) return 0;
    return m >= 120 ? 4 : m >= 60 ? 3 : m >= 20 ? 2 : 1;
  };

  const bySubject = new Map<string, { done: number; total: number }>();
  for (const l of lessons ?? []) {
    const s = bySubject.get(l.subjectId) ?? { done: 0, total: 0 };
    s.total += 1;
    if (l.status === 'done') s.done += 1;
    bySubject.set(l.subjectId, s);
  }
  const subjectById = new Map<string, Subject>(subjects?.map(s => [s.id, s]));
  const subjectRows = [...bySubject.entries()].sort((a, b) => b[1].done - a[1].done || b[1].total - a[1].total).slice(0, 12);

  return (
    <div className="rf-page">
      <LargeTitle title="Progresso" eyebrow="Constância, matérias e simulados" />

      <div className="rf-widgets">
        <Widget title="Sequência" icon="flame" tint="var(--warn)">
          <p className="rf-widget-number rf-num">{streak(days, today)}<small> dias</small></p>
          <p className="rf-widget-caption">{days.size} dia(s) com estudo</p>
        </Widget>
        <Widget title="Esta semana" icon="clock" tint="var(--ring-2)">
          <p className="rf-widget-number rf-num">{formatMinutes(weekMinutes)}</p>
          <p className="rf-widget-caption">estudados</p>
        </Widget>
        <Widget title="Aulas" icon="check" tint="var(--ring-1)">
          <p className="rf-widget-number rf-num">{doneTotal}</p>
          <p className="rf-widget-caption">de {lessons?.length ?? 0} concluídas</p>
        </Widget>
        <Widget title="Simulados" icon="trophy" tint="var(--subject-4)">
          <p className="rf-widget-number rf-num">{average ?? '—'}{average !== undefined && <small>%</small>}</p>
          <p className="rf-widget-caption">{sortedExams.length ? `média de ${sortedExams.length}` : 'nenhum ainda'}</p>
        </Widget>

        <section className="rf-widget rf-span-4" aria-labelledby="atividade-title">
          <span className="rf-widget-title" id="atividade-title"><Icon name="calendar" size={15} /> Atividade nas últimas {HEATMAP_WEEKS} semanas</span>
          <div className="rf-heatmap" role="img" aria-label={`${days.size} dias com estudo registrados`}>
            <div className="rf-heatmap-days" aria-hidden="true">{HEATMAP_LABELS.map(([key, d]) => <span key={key}>{d}</span>)}</div>
            {columns.map(col => (
              <div key={col[0]} className="rf-heatmap-col">
                {col.map(day => <span key={day} data-level={level(day)} title={day} />)}
              </div>
            ))}
          </div>
          <div className="rf-heatmap-legend" aria-hidden="true">menos {[0, 1, 2, 3, 4].map(l => <span key={l} data-level={l} />)} mais</div>
        </section>
      </div>

      <InsetGroup id="materias-title" title="Por matéria">
        {subjectRows.length === 0 ? <li className="rf-cell rf-cell-empty">Conclua aulas para ver o progresso por matéria.</li> : subjectRows.map(([id, s]) => (
          <li key={id} className="rf-cell">
            <ProgressRing value={s.total ? s.done / s.total : 0} size={36} label="Concluído" />
            <span className="rf-cell-stack">
              <SubjectChip id={id} name={subjectById.get(id)?.name ?? id} colour={subjectById.get(id)?.color} />
              <small className="rf-num">{s.done} de {s.total} aulas</small>
            </span>
          </li>
        ))}
      </InsetGroup>

      <InsetGroup
        id="simulados-title" title="Simulados"
        trailing={<Button variant="ghost" icon="plus" onClick={() => setExamOpen(true)}>Registrar</Button>}
      >
        {sortedExams.length === 0 ? <li className="rf-cell rf-cell-empty">Registre seus simulados para acompanhar a evolução.</li> : sortedExams.map(e => (
          <li key={e.id} className="rf-cell">
            <ProgressRing value={e.total ? e.correct / e.total : 0} size={36} label="Acerto" />
            <span className="rf-cell-stack">
              <span className="rf-cell-title">{e.title}</span>
              <small className="rf-num">{e.correct}/{e.total} · {new Date(`${e.date}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
            </span>
          </li>
        ))}
      </InsetGroup>

      <ExamSheet open={examOpen} onClose={() => setExamOpen(false)} />
    </div>
  );
}

/* ── Ajustes ───────────────────────────────────────────────────────────── */

export function AppearanceControls() {
  const a = useAppearance();
  return (
    <div className="rf-settings-group">
      <Segmented label="Tema" value={a.theme} options={THEMES} onChange={theme => setAppearance({ theme })} />
      <Segmented label="Fonte dos títulos" value={a.font} options={FONTS} onChange={font => setAppearance({ font })} />
      <Segmented label="Cor de destaque" value={a.accent} options={ACCENTS} onChange={accent => setAppearance({ accent })} />
      <Segmented label="Tamanho do texto" value={a.textSize} options={TEXT_SIZES} onChange={textSize => setAppearance({ textSize })} />
    </div>
  );
}

function Stepper({ label, value, onChange, step = 15, max = 720 }: { label: string; value: number; onChange: (v: number) => void; step?: number; max?: number }) {
  return (
    <fieldset className="rf-stepper" aria-label={label}>
      <button type="button" aria-label={`Menos tempo na ${label}`} onClick={() => onChange(Math.max(0, value - step))} disabled={value <= 0}>−</button>
      <button type="button" aria-label={`Mais tempo na ${label}`} onClick={() => onChange(Math.min(max, value + step))} disabled={value >= max}>+</button>
    </fieldset>
  );
}

export function AjustesPage() {
  const { mode, uid, repo } = useRepository();
  const state = useProfile();
  const profile = state?.profile;

  const saveProfile = (patch: Partial<Profile>) => {
    if (!profile) return;
    repo.put('profile', [{ ...profile, ...patch }]);
  };
  const setMinutes = (day: number, minutes: number) => {
    if (!profile) return;
    const next = [...profile.weeklyMinutes] as WeeklyMinutes;
    next[day] = minutes;
    saveProfile({ weeklyMinutes: next });
  };
  const weekTotal = profile?.weeklyMinutes.reduce((a, b) => a + b, 0) ?? 0;
  const retentionOptions = [0.85, 0.9, 0.95].map(r => ({ id: String(r), label: `${Math.round(r * 100)}%` }));

  return (
    <div className="rf-page">
      <LargeTitle title="Ajustes" />

      <InsetGroup id="nome-title" title="Perfil">
        <li className="rf-cell">
          <label htmlFor="profile-name" className="rf-cell-label">Nome</label>
          <input
            id="profile-name" className="rf-cell-input" placeholder="Como quer ser chamado" defaultValue={profile?.name ?? ''}
            key={profile?.updatedAt ?? 0}
            onBlur={e => { const name = e.target.value.trim() || undefined; if (name !== profile?.name) saveProfile({ name }); }}
          />
        </li>
      </InsetGroup>

      <InsetGroup id="tempo-title" title="Tempo de estudo por dia" footer={`${formatMinutes(weekTotal)} por semana. Usado na carga do dia, na meta da semana e para distribuir cronogramas prontos.`}>
        {WEEKDAYS.map((name, i) => (
          <li key={name} className="rf-cell">
            <span className="rf-weekday-badge" aria-hidden="true">{SHORT_WEEKDAYS[i]}</span>
            <span className="rf-cell-stack"><span>{name}</span></span>
            <span className="rf-cell-value rf-num">{profile ? formatMinutes(profile.weeklyMinutes[i]) : '…'}</span>
            <Stepper label={name} value={profile?.weeklyMinutes[i] ?? 0} onChange={v => setMinutes(i, v)} />
          </li>
        ))}
      </InsetGroup>

      <InsetGroup id="revisao-title" title="Revisão">
        <li className="rf-cell rf-cell-column">
          <span className="rf-cell-label">
            Retenção desejada{' '}
            <Help title="retenção desejada">
              <p>A chance de você lembrar de um tema no dia da revisão. 90% é o equilíbrio recomendado: mais alto significa revisões mais frequentes.</p>
            </Help>
          </span>
          <Segmented
            label="Retenção" value={String(profile?.fsrs.desiredRetention ?? 0.9)} options={retentionOptions}
            onChange={v => profile && saveProfile({ fsrs: { ...profile.fsrs, desiredRetention: Number(v) } })}
          />
        </li>
      </InsetGroup>

      <InsetGroup id="aparencia-title" title="Aparência" trailing={<Link to="/visual" className="rf-btn rf-btn-ghost" viewTransition>Comparar</Link>}>
        <li className="rf-cell rf-cell-column"><AppearanceControls /></li>
      </InsetGroup>

      <InsetGroup id="conta-title" title="Conta e dados">
        <li className="rf-cell"><span>Armazenamento</span><span className="rf-cell-value">{mode === 'cloud' ? 'Nuvem, funciona offline' : 'Local, só nesta aba'}</span></li>
        {uid && <li className="rf-cell"><span>Conta</span><span className="rf-cell-value rf-num">Anônima · {uid.slice(0, 8)}…</span></li>}
      </InsetGroup>

      {!state && <EmptyState icon="settings" title="Carregando…" />}
    </div>
  );
}
