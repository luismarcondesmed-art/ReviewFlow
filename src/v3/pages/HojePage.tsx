import { useNavigate } from 'react-router';
import { addDays } from '../../domain/dates';
import type { Lesson, Subject } from '../../domain/entities';
import { PRIORITIES } from '../../domain/schedule/format';
import { focusList } from '../data/memory';
import { useCollection } from '../data/useCollection';
import { useLessonActions } from '../data/useLessonActions';
import { useProfile } from '../data/useProfile';
import { activeDays, availableOn, currentWeek, examScore, latestExam, minutesOn, overdue, streak, upcomingLoad } from '../data/stats';
import { useToday } from '../data/useToday';
import { useOverlays } from '../overlays';
import { InsetGroup, LargeTitle, SwipeRow } from '../ui/apple';
import { Button, formatMinutes, Help, Priority, Skeleton, SubjectChip } from '../ui/components';
import { Icon } from '../ui/Icon';

const priorityRank = (l: Lesson) => (l.priority ? PRIORITIES.indexOf(l.priority) : PRIORITIES.indexOf('medium'));

/** What to do first: pending lessons by priority, then by their order in the schedule. */
export function sortForToday(lessons: Lesson[]) {
  return [...lessons].sort((a, b) =>
    Number(a.status === 'done') - Number(b.status === 'done') || priorityRank(a) - priorityRank(b) || a.order - b.order);
}

const WEEK_LETTERS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

const shortDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' }).replace(/[.,]/g, '');

export function LessonRow({ lesson, subject, showDate }: { lesson: Lesson; subject?: Subject; showDate?: boolean }) {
  const actions = useLessonActions();
  const { openLesson } = useOverlays();
  const done = lesson.status === 'done';
  return (
    <SwipeRow
      className="rf-lesson"
      leading={{ label: done ? 'Reabrir' : 'Concluir', icon: done ? 'undo' : 'check', tone: 'ok', run: () => actions.toggle(lesson) }}
      trailing={done ? undefined : { label: 'Adiar', icon: 'forward', tone: 'warn', run: () => actions.postpone(lesson) }}
    >
      <div className="rf-cell" data-done={done}>
        <label className="rf-check">
          <input type="checkbox" checked={done} onChange={() => actions.toggle(lesson)} aria-label={lesson.title} />
          <span><Icon name="check" size={14} /></span>
        </label>
        <button type="button" className="rf-cell-main" onClick={() => openLesson(lesson.id)}>
          <span className="rf-cell-title">{lesson.title}</span>
          <span className="rf-cell-meta">
            <SubjectChip id={lesson.subjectId} name={subject?.name ?? lesson.subjectId} colour={subject?.color} />
            <Priority value={lesson.priority} />
            {showDate && lesson.date && <span className="rf-cell-date">{shortDate(lesson.date)}</span>}
          </span>
        </button>
        <span className="rf-cell-value rf-num">{lesson.durationMinutes ? formatMinutes(lesson.durationMinutes) : ''}</span>
        {!done && (
          <button type="button" className="rf-row-action" aria-label={`Adiar ${lesson.title}`} title="Adiar um dia" onClick={() => actions.postpone(lesson)}>
            <Icon name="forward" size={16} />
          </button>
        )}
      </div>
    </SwipeRow>
  );
}

export function HojePage() {
  const navigate = useNavigate();
  const today = useToday();
  const actions = useLessonActions();
  const { openLesson } = useOverlays();
  const lessons = useCollection('lessons');
  const subjects = useCollection('subjects');
  const topics = useCollection('topics');
  const sessions = useCollection('sessions');
  const reviews = useCollection('reviews');
  const exams = useCollection('exams');
  const profile = useProfile()?.profile;

  const subjectById = new Map<string, Subject>(subjects?.map(s => [s.id, s]));
  const todays = lessons ? sortForToday(lessons.filter(l => l.date === today)) : undefined;
  const next = todays?.find(l => l.status !== 'done');
  const late = lessons ? overdue(lessons, today) : [];
  const upcoming = (lessons ?? [])
    .filter(l => l.status === 'pending' && l.date && l.date > today && l.date <= addDays(today, 7))
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.order - b.order)
    .slice(0, 6);

  const activity = { lessons: lessons ?? [], sessions: sessions ?? [], reviews: reviews ?? [] };
  const days = activeDays(activity);
  const week = currentWeek(today);
  const studiedToday = minutesOn(today, activity);
  const available = availableOn(today, profile);
  const weekMinutes = week.reduce((sum, d) => sum + minutesOn(d, activity), 0);
  const weekGoal = profile ? profile.weeklyMinutes.reduce((a, b) => a + b, 0) : 0;
  const dueTopics = topics?.filter(t => t.memory && t.memory.dueAt <= today).length ?? 0;
  // The automatic first study of a completed lesson (id ending in ~0) is not a review.
  const reviewsToday = reviews?.filter(r => r.date === today && !r.id.endsWith('~0')).length ?? 0;
  const load = lessons ? upcomingLoad(lessons, today) : [];
  // Without durations (ready-made schedules have none) the chart counts lessons instead of minutes.
  const byCount = load.every(d => d.planned === 0) && load.some(d => d.count > 0);
  const loadValue = (d: (typeof load)[number]) => (byCount ? d.count : d.planned);
  const maxLoad = byCount
    ? Math.max(1, ...load.map(d => d.count))
    : Math.max(60, ...load.map(d => Math.max(d.planned, availableOn(d.date, profile))));
  const exam = exams && exams.length ? latestExam(exams) : undefined;
  const lessonsDone = todays?.filter(l => l.status === 'done').length ?? 0;

  const dateLabel = new Date(`${today}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const pct = (v: number, goal: number) => (goal > 0 ? Math.min(100, (v / goal) * 100) : 0);
  const streakDays = streak(days, today);

  // Subjects marked as hard in recent mock exams: a first hint of where to focus.
  const hardCount = new Map<string, number>();
  for (const e of [...(exams ?? [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)) {
    for (const id of e.subjectIds ?? []) hardCount.set(id, (hardCount.get(id) ?? 0) + 1);
  }
  const examFocus = [...hardCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const topicFocus = focusList(topics ?? [], reviews ?? [], today, 3);

  const dayStats = [
    { label: 'Aulas', text: `${lessonsDone} de ${todays?.length ?? 0}`, value: pct(lessonsDone, todays?.length ?? 0), colour: 'var(--ring-1)' },
    { label: 'Tempo', text: `${formatMinutes(studiedToday)} de ${formatMinutes(available)}`, value: pct(studiedToday, available), colour: 'var(--ring-2)' },
    { label: 'Revisões', text: `${reviewsToday} de ${dueTopics + reviewsToday}`, value: pct(reviewsToday, dueTopics + reviewsToday), colour: 'var(--ring-3)' },
  ];

  return (
    <div className="rf-page rf-today">
      <LargeTitle title="Hoje" eyebrow={dateLabel}>
        <p className="rf-subtitle">{greeting()}{profile?.name ? `, ${profile.name}` : ''}.</p>
      </LargeTitle>

      <div className="rf-today-grid">
        <div className="rf-today-main">
          {todays === undefined ? (
            <section className="rf-widget"><Skeleton lines={3} /></section>
          ) : next ? (
            <section className="rf-widget rf-next" aria-labelledby="next-title">
              <span className="rf-widget-title"><Icon name="sparkles" size={15} /> Próximo</span>
              <p id="next-title" className="rf-next-title">{next.title}</p>
              <div className="rf-cell-meta">
                <SubjectChip id={next.subjectId} name={subjectById.get(next.subjectId)?.name ?? next.subjectId} colour={subjectById.get(next.subjectId)?.color} />
                {next.durationMinutes ? <span className="rf-num rf-muted">{formatMinutes(next.durationMinutes)}</span> : null}
                <Priority value={next.priority} />
              </div>
              <div className="rf-next-actions">
                <Button variant="primary" icon="check" onClick={() => actions.complete(next)}>Concluir</Button>
                <Button icon="forward" onClick={() => actions.postpone(next)}>Adiar</Button>
                <Button variant="ghost" onClick={() => openLesson(next.id)}>Detalhes</Button>
              </div>
            </section>
          ) : (
            <section className="rf-widget rf-next" aria-label="Próximo">
              <span className="rf-widget-title"><Icon name="sparkles" size={15} /> Próximo</span>
              <p className="rf-next-title">{todays.length ? 'Tudo feito por hoje.' : 'Dia livre no cronograma.'}</p>
              <p className="rf-muted">
                {todays.length ? 'Bom trabalho. Aproveite para adiantar a próxima aula.' : upcoming.length ? 'Que tal adiantar uma das próximas aulas?' : 'Importe ou monte um cronograma para encher o seu dia.'}
              </p>
              <div className="rf-next-actions">
                {upcoming[0]
                  ? <Button variant="primary" icon="arrowRight" onClick={() => openLesson(upcoming[0].id)}>Adiantar a próxima aula</Button>
                  : <Button variant="primary" icon="calendar" onClick={() => navigate('/cronograma')}>Abrir cronograma</Button>}
              </div>
            </section>
          )}

          {late.length > 0 && (
            <InsetGroup
              id="atrasadas-title" title="Atrasadas"
              trailing={<Button variant="ghost" onClick={() => { for (const l of late) actions.postpone(l); }}>Passar para amanhã</Button>}
            >
              {late.slice(0, 5).map(l => <LessonRow key={l.id} lesson={l} subject={subjectById.get(l.subjectId)} showDate />)}
            </InsetGroup>
          )}

          <InsetGroup
            id="aulas-title" title="Aulas do dia"
            trailing={todays && todays.length > 0 ? <span className="rf-count">{lessonsDone}/{todays.length}</span> : undefined}
            footer={todays && todays.length > 0 ? 'Deslize para a direita para concluir e para a esquerda para adiar.' : undefined}
          >
            {todays === undefined ? <li className="rf-cell"><Skeleton lines={2} /></li>
              : todays.length === 0 ? <li className="rf-cell rf-cell-empty">Nenhuma aula marcada para hoje.</li>
              : todays.map(l => <LessonRow key={l.id} lesson={l} subject={subjectById.get(l.subjectId)} />)}
          </InsetGroup>

          {upcoming.length > 0 && (
            <InsetGroup id="proximas-title" title="Próximas aulas">
              {upcoming.map(l => <LessonRow key={l.id} lesson={l} subject={subjectById.get(l.subjectId)} showDate />)}
            </InsetGroup>
          )}
        </div>

        <aside className="rf-today-side" aria-label="Resumo">
          <section className="rf-widget" aria-labelledby="dia-title">
            <span className="rf-widget-title" id="dia-title"><Icon name="today" size={15} /> Seu dia</span>
            <dl className="rf-stat-bars">
              {dayStats.map(d => (
                <div key={d.label}>
                  <dt>{d.label}</dt>
                  <dd className="rf-num">{d.text}</dd>
                  <div className="rf-meter" aria-hidden="true"><span style={{ inlineSize: `${d.value}%`, background: d.colour }} /></div>
                </div>
              ))}
            </dl>
          </section>

          <section className="rf-widget" aria-labelledby="semana-title">
            <span className="rf-widget-title" id="semana-title"><Icon name="flame" size={15} /> Semana</span>
            <div className="rf-week-row">
              <p className="rf-widget-number rf-num" title={`Sequência de ${streakDays} dia(s)`}>{streakDays}<small> {streakDays === 1 ? 'dia' : 'dias'} seguidos</small></p>
            </div>
            <div className="rf-week-dots" aria-hidden="true">
              {week.map((d, i) => <span key={d} data-on={days.has(d)} data-today={d === today}>{WEEK_LETTERS[i]}</span>)}
            </div>
            <div className="rf-meter" aria-hidden="true"><span style={{ inlineSize: `${pct(weekMinutes, weekGoal)}%` }} /></div>
            <p className="rf-widget-caption">{formatMinutes(weekMinutes)} de {formatMinutes(weekGoal)} na semana</p>
          </section>

          <section className="rf-widget" aria-labelledby="carga-title">
            <span className="rf-widget-title" id="carga-title">
              <Icon name="chart" size={15} /> Próximos 7 dias
              <Help title="carga dos próximos dias">
                <p>A barra é o tempo das aulas marcadas (ou o número de aulas, quando elas não têm duração); a linha é o tempo que você reservou para aquele dia em Ajustes.</p>
                <p>Dias acima da linha estão cheios: adie algo para equilibrar.</p>
              </Help>
            </span>
            <div className="rf-load-chart">
              {load.map(d => {
                const cap = availableOn(d.date, profile);
                const over = !byCount && d.planned > cap;
                return (
                  <div key={d.date} className="rf-load-day" data-over={over} data-today={d.date === today}>
                    <div className="rf-load-col" title={byCount ? `${d.count} aula(s)` : `${formatMinutes(d.planned)} de ${formatMinutes(cap)}`}>
                      {!byCount && <i className="rf-load-cap" style={{ insetBlockEnd: `${(cap / maxLoad) * 100}%` }} />}
                      <span style={{ blockSize: `${(loadValue(d) / maxLoad) * 100}%` }} />
                    </div>
                    <small>{d.date === today ? 'hoje' : shortDate(d.date).split(' ')[0]}</small>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rf-widget" aria-labelledby="desempenho-title">
            <span className="rf-widget-title" id="desempenho-title"><Icon name="target" size={15} /> Desempenho</span>
            <button type="button" className="rf-side-link" onClick={() => navigate('/revisar')}>
              <span>Revisões pendentes</span><strong className="rf-num">{dueTopics}</strong>
            </button>
            <button type="button" className="rf-side-link" onClick={() => navigate('/simulados')} aria-label={exam ? `Último simulado: ${examScore(exam)}%` : 'Simulados'}>
              <span>Último simulado</span><strong className="rf-num">{exam ? `${examScore(exam)}%` : '—'}</strong>
            </button>
            {topicFocus.length > 0 ? (
              <div className="rf-focus">
                <small>Onde focar</small>
                <ul className="rf-focus-list">
                  {topicFocus.map(f => (
                    <li key={f.topic.id}>
                      <button type="button" onClick={() => navigate('/revisar')}>
                        <span>{f.topic.title}</span>
                        <small>{f.reasons.slice(0, 2).join(' · ')}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : examFocus.length > 0 && (
              <div className="rf-focus">
                <small>Onde focar</small>
                <div className="rf-cell-meta">
                  {examFocus.map(([id]) => <SubjectChip key={id} id={id} name={subjectById.get(id)?.name ?? id} colour={subjectById.get(id)?.color} />)}
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
