import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { addDays } from '../../domain/dates';
import { DEFAULT_GOALS, type DailyGoals, type Profile, type Subject, type WeeklyMinutes } from '../../domain/entities';
import { accuracy, focusList, questionStats } from '../data/memory';
import { useCollection } from '../data/useCollection';
import { useProfile } from '../data/useProfile';
import { useRepository } from '../data/RepositoryProvider';
import { activeDays, bestStreak, consistency, currentWeek, examScore, minutesBySubject, minutesOn, streak, weeklyTotals } from '../data/stats';
import { useToday } from '../data/useToday';
import { InsetGroup, LargeTitle, ProgressRing, Widget } from '../ui/apple';
import { ACCENTS, FONTS, setAppearance, TEXT_SIZES, THEMES, useAppearance } from '../ui/appearance';
import { Button, EmptyState, formatMinutes, Help, Segmented, SubjectChip } from '../ui/components';
import { Icon } from '../ui/Icon';
import { pct } from './RevisarPage';
import { ExamSheet } from './SimuladosPage';
import { AccountSection } from '../AccountSection';

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const SHORT_WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

/* ── Revisar ───────────────────────────────────────────────────────────── */

/* ── Progresso ─────────────────────────────────────────────────────────── */

const HEATMAP_WEEKS = 18;
const HEATMAP_LABELS = [['mon', 'S'], ['tue', ''], ['wed', 'Q'], ['thu', ''], ['fri', 'S'], ['sat', ''], ['sun', 'D']] as const;

const QUESTION_WEEKS = 8;

function QuestionsSection({ today }: { today: string }) {
  const navigate = useNavigate();
  const topics = useCollection('topics') ?? [];
  const reviews = useCollection('reviews') ?? [];
  const subjects = useCollection('subjects');
  const stats = questionStats(topics, reviews);
  const subjectById = new Map(subjects?.map(s => [s.id, s]));
  const monday = currentWeek(today)[0];
  const weeks = Array.from({ length: QUESTION_WEEKS }, (_, i) => {
    const start = addDays(monday, -7 * (QUESTION_WEEKS - 1 - i));
    const end = addDays(start, 6);
    let correct = 0;
    let total = 0;
    for (const r of reviews) if (r.questions && r.date >= start && r.date <= end) { correct += r.questions.correct; total += r.questions.total; }
    return { start, correct, total };
  });
  const weakest = [...stats.bySubject.entries()].filter(([, s]) => s.total >= 5)
    .map(([id, s]) => ({ id, s, acc: accuracy(s) ?? 0 })).sort((a, b) => a.acc - b.acc).slice(0, 5);
  const focus = focusList(topics, reviews, today, 3);

  return (
    <>
      <section className="rf-widget rf-span-4" aria-labelledby="questoes-title">
        <span className="rf-widget-title" id="questoes-title">
          <Icon name="target" size={15} /> Questões por semana
          <Help title="questões por semana"><p>Altura da barra: questões feitas na semana. O número acima é o percentual de acerto. Barras laranja ficaram abaixo de 70%.</p></Help>
        </span>
        <p className="rf-muted rf-small rf-num">{stats.all.total} questões · {stats.all.correct} acertos · {stats.all.total - stats.all.correct} erros · {pct(accuracy(stats.all))} de acerto</p>
        <div className="rf-exam-chart" role="img" aria-label={weeks.map(w => `semana de ${w.start}: ${w.correct}/${w.total}`).join('; ')}>
          {weeks.map(w => {
            const max = Math.max(1, ...weeks.map(x => x.total));
            const acc = accuracy(w);
            return (
              <div key={w.start} className="rf-exam-bar">
                <small className="rf-num">{acc === undefined ? '' : Math.round(acc * 100)}</small>
                <div><span style={{ blockSize: `${(w.total / max) * 100}%`, background: acc !== undefined && acc < 0.7 ? 'var(--warn)' : 'var(--ok)' }} /></div>
                <small>{new Date(`${w.start}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'numeric' })}</small>
              </div>
            );
          })}
        </div>
      </section>

      <InsetGroup id="fracas-title" title="Onde focar" trailing={<Link to="/revisar/banco" className="rf-btn rf-btn-ghost" viewTransition>Banco de estudo</Link>}
        footer="Matérias com menor acerto (mínimo de 5 questões) e os temas em que uma revisão rende mais agora.">
        {weakest.length === 0 && focus.length === 0 ? <li className="rf-cell rf-cell-empty">Registre revisões com questões para ver onde focar.</li> : null}
        {weakest.map(w => (
          <li key={w.id} className="rf-cell">
            <span className="rf-cell-stack">
              <SubjectChip id={w.id} name={subjectById.get(w.id)?.name ?? w.id} colour={subjectById.get(w.id)?.color} />
              <small className="rf-num">{w.s.total - w.s.correct} erros em {w.s.total} questões</small>
            </span>
            <span className="rf-acc-bar" aria-hidden="true"><span style={{ inlineSize: `${w.acc * 100}%` }} data-low={w.acc < 0.7} /></span>
            <strong className="rf-num rf-acc-value">{pct(w.acc)}</strong>
          </li>
        ))}
        {focus.map(f => (
          <li key={f.topic.id}>
            <button type="button" className="rf-cell rf-cell-button" onClick={() => navigate('/revisar')}>
              <Icon name="review" size={18} />
              <span className="rf-cell-stack"><span className="rf-cell-title">{f.topic.title}</span><small>{f.reasons.join(' · ')}</small></span>
              <Icon name="chevronRight" size={16} />
            </button>
          </li>
        ))}
      </InsetGroup>
    </>
  );
}

const dayMonth = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'numeric' });

export function ProgressoPage() {
  const today = useToday();
  const lessons = useCollection('lessons');
  const sessions = useCollection('sessions');
  const reviews = useCollection('reviews');
  const exams = useCollection('exams');
  const subjects = useCollection('subjects');
  const [examOpen, setExamOpen] = useState(false);
  const navigate = useNavigate();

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
  const record = bestStreak(days);
  const weeks = weeklyTotals(activity, today);
  const weekMax = Math.max(60, ...weeks.map(w => w.minutes));
  const month = consistency(activity, today);
  const timeBySubject = minutesBySubject(activity, addDays(today, -29)).slice(0, 8);
  const subjectMax = timeBySubject[0]?.[1] ?? 1;
  const subjectRows = [...bySubject.entries()].sort((a, b) => b[1].done - a[1].done || b[1].total - a[1].total).slice(0, 12);

  return (
    <div className="rf-page">
      <LargeTitle title="Progresso" eyebrow="Constância, matérias e simulados" />

      <div className="rf-widgets">
        <Widget title="Sequência" icon="flame" tint="var(--warn)">
          <p className="rf-widget-number rf-num">{streak(days, today)}<small> dias</small></p>
          <p className="rf-widget-caption">{record > 0 ? `recorde: ${record} dia(s)` : 'comece hoje'}</p>
        </Widget>
        <Widget title="Esta semana" icon="clock" tint="var(--ring-2)">
          <p className="rf-widget-number rf-num">{formatMinutes(weekMinutes)}</p>
          <p className="rf-widget-caption">estudados</p>
        </Widget>
        <Widget title="Aulas" icon="check" tint="var(--ring-1)">
          <p className="rf-widget-number rf-num">{doneTotal}</p>
          <p className="rf-widget-caption">de {lessons?.length ?? 0} concluídas</p>
        </Widget>
        <Widget title="Simulados" icon="trophy" tint="var(--subject-4)" onClick={() => navigate('/simulados')} label="Abrir simulados">
          <p className="rf-widget-number rf-num">{average ?? '—'}{average !== undefined && <small>%</small>}</p>
          <p className="rf-widget-caption">{sortedExams.length ? `média de ${sortedExams.length}` : 'nenhum ainda'}</p>
        </Widget>

        <section className="rf-widget rf-span-2" aria-labelledby="semanas-title">
          <span className="rf-widget-title" id="semanas-title"><Icon name="chart" size={15} /> Horas por semana</span>
          <ol className="rf-bars">
            {weeks.map((w, i) => (
              <li key={w.start} aria-label={`Semana de ${dayMonth(w.start)}: ${formatMinutes(w.minutes)}`} data-current={i === weeks.length - 1 || undefined}>
                <span className="rf-bar-value rf-num" aria-hidden="true">{w.minutes ? (w.minutes / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : ''}</span>
                <span className="rf-bar" style={{ blockSize: `${Math.max(2, (w.minutes / weekMax) * 100)}%` }} />
                <span className="rf-bar-label" aria-hidden="true">{dayMonth(w.start)}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="rf-widget rf-span-2" aria-labelledby="constancia-title">
          <span className="rf-widget-title" id="constancia-title"><Icon name="target" size={15} /> Constância em 30 dias</span>
          <p className="rf-widget-number rf-num">{month.studied}<small> de 30 dias</small></p>
          <span className="rf-meter rf-progress-meter" aria-hidden="true"><span style={{ inlineSize: `${(month.studied / 30) * 100}%` }} /></span>
          <p className="rf-widget-caption">{month.studied ? `${formatMinutes(month.minutes)} no total · ${formatMinutes(month.perStudyDay)} por dia estudado` : 'Nenhum estudo registrado no último mês.'}</p>
        </section>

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

      <QuestionsSection today={today} />

      <InsetGroup id="tempo-materia-title" title="Tempo por matéria · 30 dias">
        {timeBySubject.length === 0 ? <li className="rf-cell rf-cell-empty">Registre estudo com matéria para ver onde vai o seu tempo.</li> : timeBySubject.map(([id, minutes]) => (
          <li key={id} className="rf-cell rf-cell-column rf-subject-time">
            <span className="rf-account-head"><SubjectChip id={id} name={subjectById.get(id)?.name ?? id} colour={subjectById.get(id)?.color} /><span className="rf-cell-value rf-num">{formatMinutes(minutes)}</span></span>
            <span className="rf-meter" aria-hidden="true"><span style={{ inlineSize: `${(minutes / subjectMax) * 100}%`, background: subjectById.get(id)?.color }} /></span>
          </li>
        ))}
      </InsetGroup>

      <InsetGroup id="materias-title" title="Aulas por matéria">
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
        trailing={<><Button variant="ghost" icon="plus" onClick={() => setExamOpen(true)}>Registrar</Button><Link to="/simulados" className="rf-btn rf-btn-ghost" viewTransition>Ver tudo</Link></>}
      >
        {sortedExams.length === 0 ? <li className="rf-cell rf-cell-empty">Registre seus simulados para acompanhar a evolução.</li> : sortedExams.slice(0, 3).map(e => (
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

function Stepper({ label, value, onChange, step = 15, max = 720, noun = 'tempo na' }: { label: string; value: number; onChange: (v: number) => void; step?: number; max?: number; noun?: string }) {
  return (
    <fieldset className="rf-stepper" aria-label={label}>
      <button type="button" aria-label={`Menos ${noun} ${label}`} onClick={() => onChange(Math.max(0, value - step))} disabled={value <= 0}>−</button>
      <button type="button" aria-label={`Mais ${noun} ${label}`} onClick={() => onChange(Math.min(max, value + step))} disabled={value >= max}>+</button>
    </fieldset>
  );
}

export function AjustesPage() {
  const { repo } = useRepository();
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

      <InsetGroup id="objetivo" title="Objetivo" footer="A data da prova define o ritmo necessário no Hoje; as metas viram a lista “Metas de hoje”.">
        <li className="rf-cell">
          <label htmlFor="exam-name" className="rf-cell-label">Prova</label>
          <input
            id="exam-name" className="rf-cell-input" placeholder="Ex.: Residência · USP-SP" defaultValue={profile?.examName ?? ''} key={`exam-${profile?.updatedAt ?? 0}`}
            onBlur={e => { const examName = e.target.value.trim() || undefined; if (examName !== profile?.examName) saveProfile({ examName }); }}
          />
        </li>
        <li className="rf-cell">
          <label htmlFor="exam-date" className="rf-cell-label">Data da prova</label>
          <input id="exam-date" type="date" className="rf-cell-input" value={profile?.examDate ?? ''} onChange={e => saveProfile({ examDate: e.target.value || undefined })} />
        </li>
        {([
          ['questions', 'Questões por dia', 5, 300],
          ['newTopics', 'Temas novos por dia', 1, 20],
          ['reviewLimit', 'Limite de revisões por dia', 5, 200],
        ] as const).map(([key, label, step, max]) => {
          const goals: DailyGoals = { ...DEFAULT_GOALS, ...profile?.goals };
          return (
            <li key={key} className="rf-cell">
              <span className="rf-cell-stack"><span>{label}</span></span>
              <span className="rf-cell-value rf-num">{goals[key]}</span>
              <Stepper label={label.toLowerCase()} noun="" value={goals[key]} step={step} max={max} onChange={v => saveProfile({ goals: { ...goals, [key]: v } })} />
            </li>
          );
        })}
      </InsetGroup>

      <InsetGroup id="tempo-title" title="Tempo de estudo por dia" footer={`${formatMinutes(weekTotal)} por semana. Usado na carga do dia, na meta da semana e para distribuir cronogramas prontos.`}>
        {WEEKDAYS.map((name, i) => (
          <li key={name} className="rf-cell">
            <span className="rf-weekday-badge" aria-hidden="true">{SHORT_WEEKDAYS[i]}</span>
            <span className="rf-cell-stack"><span>{name}</span></span>
            <span className="rf-cell-value rf-num">{profile ? formatMinutes(profile.weeklyMinutes[i]) : '…'}</span>
            <Stepper label={name.toLowerCase()} noun={i === 0 || i === 6 ? 'tempo no' : 'tempo na'} value={profile?.weeklyMinutes[i] ?? 0} onChange={v => setMinutes(i, v)} />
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

      <AccountSection />

      {!state && <EmptyState icon="settings" title="Carregando…" />}
    </div>
  );
}
