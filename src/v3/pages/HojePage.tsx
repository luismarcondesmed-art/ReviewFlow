import { useNavigate } from 'react-router';
import { addDays } from '../../domain/dates';
import type { Lesson, Subject } from '../../domain/entities';
import { PRIORITIES } from '../../domain/schedule/format';
import { useCollection } from '../data/useCollection';
import { useLessonActions } from '../data/useLessonActions';
import { useProfile } from '../data/useProfile';
import { activeDays, availableOn, currentWeek, examScore, latestExam, minutesOn, overdue, streak, upcomingLoad } from '../data/stats';
import { useToday } from '../data/useToday';
import { useOverlays } from '../overlays';
import { InsetGroup, LargeTitle, Rings, SwipeRow, Widget } from '../ui/apple';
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
  const reviewsToday = reviews?.filter(r => r.date === today).length ?? 0;
  const load = lessons ? upcomingLoad(lessons, today) : [];
  // Without durations (ready-made schedules have none) the chart counts lessons instead of minutes.
  const byCount = load.every(d => d.planned === 0) && load.some(d => d.count > 0);
  const loadValue = (d: (typeof load)[number]) => (byCount ? d.count : d.planned);
  const maxLoad = byCount
    ? Math.max(1, ...load.map(d => d.count))
    : Math.max(60, ...load.map(d => Math.max(d.planned, availableOn(d.date, profile))));
  const exam = exams && exams.length ? latestExam(exams) : undefined;
  const lessonsDone = todays?.filter(l => l.status === 'done').length ?? 0;

  const rings = [
    { label: 'Aulas', value: lessonsDone, goal: todays?.length ?? 0, colour: 'var(--ring-1)' },
    { label: 'Tempo', value: studiedToday, goal: available, colour: 'var(--ring-2)', unit: 'min' },
    { label: 'Revisões', value: reviewsToday, goal: dueTopics + reviewsToday, colour: 'var(--ring-3)' },
  ];

  const dateLabel = new Date(`${today}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="rf-page">
      <LargeTitle title="Hoje" eyebrow={dateLabel}>
        <p className="rf-subtitle">{greeting()}{profile?.name ? `, ${profile.name}` : ''}.</p>
      </LargeTitle>

      <div className="rf-widgets">
        <section className="rf-widget rf-span-2 rf-summary" aria-label="Resumo do dia">
          <Rings rings={rings} />
          <dl className="rf-ring-legend">
            {rings.map(r => (
              <div key={r.label}>
                <dt style={{ color: r.colour }}>{r.label}</dt>
                <dd className="rf-num">
                  {r.unit === 'min' ? formatMinutes(r.value) : r.value}
                  <small>/{r.unit === 'min' ? formatMinutes(r.goal) : r.goal}</small>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {todays === undefined ? (
          <section className="rf-widget rf-span-2"><Skeleton lines={3} /></section>
        ) : next ? (
          <section className="rf-widget rf-span-2 rf-next" aria-labelledby="next-title">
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
          <section className="rf-widget rf-span-2 rf-next" aria-label="Próximo">
            <span className="rf-widget-title"><Icon name="sparkles" size={15} /> Próximo</span>
            <p className="rf-next-title">{todays.length ? 'Tudo feito por hoje.' : 'Dia livre no cronograma.'}</p>
            <p className="rf-muted">
              {todays.length ? 'Bom trabalho. Aproveite para adiantar a próxima aula.' : upcoming.length ? 'Que tal adiantar uma das próximas aulas?' : 'Importe ou monte um cronograma para encher o seu dia.'}
            </p>
            <div className="rf-next-actions">
              {upcoming[0]
                ? <Button variant="primary" icon="arrowRight" onClick={() => openLesson(upcoming[0].id)}>Adiantar “{upcoming[0].title}”</Button>
                : <Button variant="primary" icon="calendar" onClick={() => navigate('/cronograma')}>Abrir cronograma</Button>}
            </div>
          </section>
        )}

        <Widget title="Sequência" icon="flame" tint="var(--warn)" label={`Sequência de ${streak(days, today)} dia(s)`}>
          <p className="rf-widget-number rf-num">{streak(days, today)}<small> {streak(days, today) === 1 ? 'dia' : 'dias'}</small></p>
          <div className="rf-week-dots" aria-hidden="true">
            {week.map((d, i) => <span key={d} data-on={days.has(d)} data-today={d === today}>{WEEK_LETTERS[i]}</span>)}
          </div>
        </Widget>

        <Widget title="Revisões" icon="review" tint="var(--ring-3)" onClick={() => navigate('/revisar')} label={`${dueTopics} revisões pendentes`}>
          <p className="rf-widget-number rf-num">{dueTopics}</p>
          <p className="rf-widget-caption">{dueTopics ? 'para hoje' : 'nada pendente'}</p>
        </Widget>

        <Widget title="Meta da semana" icon="target" tint="var(--ring-2)">
          <p className="rf-widget-number rf-num">{formatMinutes(weekMinutes)}</p>
          <div className="rf-meter" aria-hidden="true"><span style={{ inlineSize: `${weekGoal ? Math.min(100, (weekMinutes / weekGoal) * 100) : 0}%` }} /></div>
          <p className="rf-widget-caption">de {formatMinutes(weekGoal)} planejados</p>
        </Widget>

        <Widget title="Simulado" icon="trophy" tint="var(--subject-4)" onClick={() => navigate('/simulados')} label={exam ? `Último simulado: ${examScore(exam)}%` : 'Simulados'}>
          {exam ? (
            <>
              <p className="rf-widget-number rf-num">{examScore(exam)}<small>%</small></p>
              <p className="rf-widget-caption">{exam.title}</p>
            </>
          ) : (
            <>
              <p className="rf-widget-number rf-num">—</p>
              <p className="rf-widget-caption">nenhum registrado</p>
            </>
          )}
        </Widget>

        <section className="rf-widget rf-span-4" aria-labelledby="carga-title">
          <span className="rf-widget-title" id="carga-title">
            <Icon name="chart" size={15} /> Próximos 7 dias
            <Help title="carga dos próximos dias">
              <p>A barra é o tempo das aulas marcadas; a linha é o tempo que você reservou para aquele dia em Ajustes.</p>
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
      </div>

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
  );
}
