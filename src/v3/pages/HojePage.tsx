import { type CSSProperties, type PointerEvent, type ReactNode, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { addDays } from '../../domain/dates';
import { DEFAULT_GOALS, defaultProfile, type Lesson, type Subject } from '../../domain/entities';
import { deckCounts } from '../../domain/flashcards';
import { PRIORITIES, type SchedulePriority } from '../../domain/schedule/format';
import { accuracy, focusList, questionStats } from '../data/memory';
import { pace, pickNow, questionsBetween, questionsByDay, redistributeAll, reviewForecast } from '../data/plan';
import { activeDays, availableOn, bestStreak, currentWeek, hardSubjects, minutesOn, overdue, streak } from '../data/stats';
import { type BlockChoice, clock, extendBlock, pauseOrResume, setBlockChoice, startFocus, stopTimer, useBlockChoice, useElapsed, useTimer } from '../data/timer';
import { useRepository } from '../data/RepositoryProvider';
import { useCollection } from '../data/useCollection';
import { useLessonActions } from '../data/useLessonActions';
import { useProfile } from '../data/useProfile';
import { useToday } from '../data/useToday';
import { useOverlays } from '../overlays';
import { TasksCard } from '../TasksCard';
import { GoogleNudge } from '../GoogleNudge';
import { WelcomeCard } from '../Welcome';
import { InsetGroup, LargeTitle, SwipeRow } from '../ui/apple';
import { Button, formatMinutes, Help, Priority, Skeleton, SubjectChip, subjectColour, plural } from '../ui/components';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/toast';

const priorityRank = (l: Lesson) => (l.priority ? PRIORITIES.indexOf(l.priority) : PRIORITIES.indexOf('medium'));

/** What to do first: pending lessons by priority, then by their order in the schedule. */
export function sortForToday(lessons: Lesson[]) {
  return [...lessons].sort((a, b) =>
    Number(a.status === 'done') - Number(b.status === 'done') || priorityRank(a) - priorityRank(b) || a.order - b.order);
}

const shortDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' }).replace(/[.,]/g, '');

export function LessonRow({ lesson, subject, showDate, extra }: { lesson: Lesson; subject?: Subject; showDate?: boolean; extra?: ReactNode }) {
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
        {extra}
        {!done && (
          <button type="button" className="rf-row-action" aria-label={`Adiar ${lesson.title}`} title="Adiar um dia" onClick={() => actions.postpone(lesson)}>
            <Icon name="forward" size={16} />
          </button>
        )}
      </div>
    </SwipeRow>
  );
}

const IMPORTANCE: Record<SchedulePriority, number> = { essential: 1, high: 0.78, medium: 0.5, low: 0.25, optional: 0.08 };
const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const longDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '');
const delta = (now: number, before: number, unit = '') => {
  const d = Math.round(now - before);
  return d === 0 ? 'igual à anterior' : `${d > 0 ? '+' : '−'}${Math.abs(d)}${unit} que a anterior`;
};

/** "Agora": the single most useful thing to do, with the focus timer. */
const BLOCKS: { value: BlockChoice; label: string }[] = [{ value: 0, label: 'livre' }, { value: 25, label: '25 min' }, { value: 50, label: '50 min' }];

/** Cycles the focus block used by the play button: open-ended, 25 or 50 minutes. */
function BlockPicker() {
  const block = useBlockChoice();
  const i = BLOCKS.findIndex(b => b.value === block);
  const next = BLOCKS[(i + 1) % BLOCKS.length];
  return (
    <button type="button" aria-label={`Foco: ${BLOCKS[i].label}. Trocar para ${next.label}`} onClick={() => {
      setBlockChoice(next.value);
      // Ask once, from this click, so the end of a block can notify even with the tab in the background.
      if (next.value && 'Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
    }}>
      Foco: {BLOCKS[i].label}
    </button>
  );
}

/** Ring around the play button: block progress while a block runs, a lap per hour in free study. */
function Dial({ progress, children }: { progress: number; children: ReactNode }) {
  return <div className="rf-dial" style={{ '--p': Math.min(1, Math.max(0, progress)) } as CSSProperties}>{children}</div>;
}

/** Spotlight that follows the pointer inside the Agora card (CSS reads --mx/--my). */
function trackPointer(e: PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${Math.round(e.clientX - r.left)}px`);
  e.currentTarget.style.setProperty('--my', `${Math.round(e.clientY - r.top)}px`);
}

const PLAY = <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>;

function NowCard({ today, short, setShort }: { today: string; short: boolean; setShort: (v: boolean) => void }) {
  const navigate = useNavigate();
  const { openLog, openLesson, openTopic } = useOverlays();
  const actions = useLessonActions();
  const timer = useTimer();
  const elapsed = useElapsed(timer);
  const topics = useCollection('topics');
  const reviews = useCollection('reviews') ?? [];
  const lessons = useCollection('lessons');
  const subjects = useCollection('subjects');
  const cards = useCollection('cards') ?? [];
  if (!topics || !lessons) return <section className="rf-now rf-span-2"><Skeleton lines={3} /></section>;

  const subjectName = (id?: string) => subjects?.find(s => s.id === id)?.name ?? id ?? '';
  const stop = () => {
    const done = stopTimer();
    if (done) openLog({ kind: done.kind === 'free' ? undefined : done.kind, topicId: done.topicId, lessonId: done.lessonId, subjectId: done.subjectId, minutes: done.minutes });
  };

  if (timer) {
    const paused = timer.pausedAt !== undefined;
    const left = timer.blockMinutes ? Math.max(0, timer.blockMinutes * 60 - elapsed) : undefined;
    const over = left === 0;
    const eyebrow = over ? 'BLOCO CONCLUÍDO' : paused ? 'PAUSADO' : timer.blockMinutes ? `FOCO DE ${timer.blockMinutes} MIN` : 'ESTUDANDO AGORA';
    return (
      <section className="rf-now rf-span-2" onPointerMove={trackPointer} aria-labelledby="now-title" data-paused={paused || undefined} data-running={!paused && !over ? true : undefined} data-over={over || undefined}>
        <div className="rf-now-main">
          <p className="rf-now-eyebrow">{eyebrow}</p>
          <p id="now-title" className="rf-now-title">{timer.label}</p>
          <p className="rf-now-sub">
            {over ? `${Math.round(elapsed / 60)} min de foco. Faça uma pausa curta ou registre o que estudou.`
              : left !== undefined ? `${clock(elapsed)} estudados${subjectName(timer.subjectId) ? ` · ${subjectName(timer.subjectId)}` : ''}`
              : subjectName(timer.subjectId)}
          </p>
        </div>
        <div className="rf-now-timer">
          <span className="rf-num" role="timer" aria-live="off" aria-label={left !== undefined ? `${clock(left)} restantes` : `${clock(elapsed)} estudados`}>{clock(left ?? elapsed)}</span>
          <Dial progress={timer.blockMinutes ? elapsed / (timer.blockMinutes * 60) : (elapsed % 3600) / 3600}>
            {over ? (
              <button type="button" className="rf-now-play" aria-label="Parar e registrar" onClick={stop}><Icon name="check" size={24} /></button>
            ) : (
              <button type="button" className="rf-now-play" aria-label={paused ? 'Retomar' : 'Pausar'} onClick={pauseOrResume}>
                {paused ? PLAY : <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /></svg>}
              </button>
            )}
          </Dial>
        </div>
        <div className="rf-now-links">
          <button type="button" onClick={stop}>Parar e registrar</button>
          {over && <button type="button" onClick={extendBlock}>Mais um bloco</button>}
          <button type="button" onClick={() => stopTimer()}>Descartar</button>
        </div>
      </section>
    );
  }

  // Today's lessons first, then the overdue ones: with something late the day is not "tudo em dia".
  const queue = [...sortForToday(lessons.filter(l => l.date === today)), ...sortForToday(overdue(lessons, today))];
  const now = pickNow(topics, queue, today, short);
  const stats = questionStats(topics, reviews);

  const flashToday = deckCounts(cards, today).today;

  if (now.kind === 'none') {
    return (
      <section className="rf-now rf-span-2" onPointerMove={trackPointer} aria-labelledby="now-title">
        <div className="rf-now-main">
          <p className="rf-now-eyebrow">AGORA</p>
          <p id="now-title" className="rf-now-title">Tudo em dia.</p>
          <p className="rf-now-sub">{flashToday > 0 ? `Sem revisões nem aulas para hoje. Que tal ${flashToday === 1 ? 'o flashcard' : `os ${flashToday} flashcards`} do dia?` : 'Sem revisões pendentes nem aulas para hoje. Faça um bloco de questões ou adiante uma aula.'}</p>
        </div>
        <div className="rf-now-timer">
          <span className="rf-num">00:00</span>
          <Dial progress={0}><button type="button" className="rf-now-play" aria-label="Começar estudo livre" onClick={() => startFocus({ label: 'Estudo livre', kind: 'free' })}>{PLAY}</button></Dial>
        </div>
        <div className="rf-now-links">
          <BlockPicker />
          {flashToday > 0 && <button type="button" onClick={() => navigate('/flashcards/estudar')}>Flashcards · {flashToday}</button>}
          <button type="button" onClick={() => openLog({ kind: 'questions' })}>Registrar estudo</button>
          <button type="button" onClick={() => navigate('/cronograma')}>Abrir o plano</button>
        </div>
      </section>
    );
  }

  if (now.kind === 'lesson') {
    const l = now.lesson;
    return (
      <section className="rf-now rf-span-2" onPointerMove={trackPointer} aria-labelledby="now-title">
        <div className="rf-now-main">
          <p className="rf-now-eyebrow">{l.date && l.date < today ? 'AGORA · AULA ATRASADA' : 'AGORA · AULA DO DIA'}</p>
          <p id="now-title" className="rf-now-title">{l.title}</p>
          <p className="rf-now-sub">{subjectName(l.subjectId)}</p>
          <div className="rf-now-chips"><span>{formatMinutes(now.minutes)}</span>{l.priority && <span><Priority value={l.priority} /></span>}</div>
        </div>
        <div className="rf-now-timer">
          <span className="rf-num">00:00</span>
          <Dial progress={0}><button type="button" className="rf-now-play" aria-label="Começar a aula" onClick={() => startFocus({ label: l.title, lessonId: l.id, subjectId: l.subjectId, kind: 'theory' })}>{PLAY}</button></Dial>
        </div>
        <div className="rf-now-links">
          <BlockPicker />
          <button type="button" onClick={() => actions.complete(l)}>Concluir aula</button>
          <button type="button" onClick={() => openLesson(l.id)}>Detalhes</button>
          <button type="button" onClick={() => setShort(!short)}>{short ? 'Tenho tempo' : 'Tenho só 30 min'}</button>
          <button type="button" onClick={() => actions.postpone(l)}>Adiar para amanhã</button>
        </div>
      </section>
    );
  }

  const t = now.topic;
  const score = stats.byTopic.get(t.id);
  const acc = score ? accuracy(score) : undefined;
  const lastNotes = [...reviews].filter(r => r.targetId === t.id && r.notes).sort((a, b) => b.at - a.at)[0]?.notes;
  const meta = [subjectName(t.subjectId), now.late > 0 ? `atrasada ${now.late} dia${now.late > 1 ? 's' : ''}` : 'para hoje', acc !== undefined ? `acerto anterior ${Math.round(acc * 100)}%` : ''].filter(Boolean);
  return (
    <section className="rf-now rf-span-2" onPointerMove={trackPointer} aria-labelledby="now-title">
      <div className="rf-now-main">
        <p className="rf-now-eyebrow">AGORA · REVISÃO COM QUESTÕES</p>
        <p id="now-title" className="rf-now-title">{t.title}</p>
        <p className="rf-now-sub">{meta.join(' · ')}</p>
        <div className="rf-now-chips">
          <span>{now.minutes} min</span><span>{now.questions} questões</span>
          {lastNotes && <span className="rf-now-note">Da última vez: {lastNotes}</span>}
        </div>
      </div>
      <div className="rf-now-timer">
        <span className="rf-num">00:00</span>
        <Dial progress={0}><button type="button" className="rf-now-play" aria-label="Começar sessão" onClick={() => startFocus({ label: t.title, topicId: t.id, subjectId: t.subjectId, kind: 'questions' })}>{PLAY}</button></Dial>
      </div>
      <div className="rf-now-links">
        <BlockPicker />
        <button type="button" onClick={() => setShort(!short)}>{short ? 'Tenho tempo' : 'Tenho só 30 min'}</button>
        <button type="button" onClick={() => openLog({ kind: 'questions', topicId: t.id })}>Registrar sem cronômetro</button>
        <button type="button" onClick={() => openTopic(t.id)}>Detalhes</button>
        <button type="button" onClick={() => navigate('/revisar')}>Escolher outro</button>
      </div>
    </section>
  );
}

function PaceCard({ today }: { today: string }) {
  const profile = useProfile()?.profile;
  const lessons = useCollection('lessons') ?? [];
  const p = pace(lessons, today, profile?.examDate);
  const share = p.total ? Math.round((p.seen / p.total) * 100) : 0;
  if (p.status === 'no-goal') {
    return (
      <section className="rf-card rf-pace rf-span-3" data-empty="true" aria-labelledby="pace-title">
        <div className="rf-pace-lead">
          <h2 id="pace-title" className="rf-card-title">Ritmo até a prova</h2>
          <p className="rf-pace-empty">Diga a data da prova e o app mostra se o seu ritmo dá conta do conteúdo.</p>
        </div>
        <Link to="/ajustes#objetivo" className="rf-btn rf-btn-primary" viewTransition>Definir objetivo</Link>
      </section>
    );
  }
  const message = p.status === 'done' ? 'Todo o conteúdo foi visto. Foque em questões e revisões.'
    : p.status === 'late' ? 'A data da prova já passou. Atualize o objetivo em Ajustes.'
    : p.status === 'ahead' ? 'No ritmo. Mantendo assim, você termina antes da prova.'
    : p.current >= (p.needed ?? 0) * 0.7
      ? `Um pouco atrás. ${plural(Math.max(1, Math.ceil((p.needed ?? 0) - p.current)), 'aula', 'aulas')} a mais por semana recuperam o ritmo.`
      : `Bem atrás do necessário. Para fechar o conteúdo, aumente o tempo de estudo, priorize os temas essenciais ou reveja a data em Ajustes.`;
  const tone = p.status === 'ahead' || p.status === 'done' ? 'ok' : 'warn';
  return (
    <section className="rf-card rf-pace rf-span-3" aria-labelledby="pace-title">
      <div className="rf-pace-lead">
        <h2 id="pace-title" className="rf-card-title">Ritmo até a prova</h2>
        <p className="rf-pace-days rf-num">{p.daysLeft !== undefined && p.daysLeft > 0 ? <>{p.daysLeft}<small> dias</small></> : '—'}</p>
        <p className="rf-muted rf-small">{profile?.examDate ? `até ${longDate(profile.examDate)}` : ''}</p>
      </div>
      <div className="rf-pace-progress">
        <div className="rf-pace-track" role="img" aria-label={`${share}% do conteúdo visto`} data-tone={tone}>
          <span style={{ inlineSize: `${share}%` }} />
        </div>
        <p className="rf-small"><strong className="rf-num">{share}%</strong> do conteúdo visto · <span className="rf-num">{p.seen} de {p.total}</span> aulas</p>
        <p className="rf-pace-note" data-tone={tone}>{message}</p>
        <Link to={p.status === 'late' ? '/ajustes#objetivo' : p.status === 'done' ? '/revisar' : '/cronograma'} className="rf-card-link" viewTransition>
          {p.status === 'late' ? 'Atualizar a data' : p.status === 'done' ? 'Abrir as revisões' : 'Abrir o plano'}
        </Link>
      </div>
      {p.needed !== undefined && p.status !== 'done' && (
        <dl className="rf-pace-rows">
          <div><dt>Necessário</dt><dd className="rf-num">{num(p.needed)}<small> aulas/sem.</small></dd></div>
          <div><dt>Seu ritmo (4 sem.)</dt><dd className="rf-num" data-tone={tone}>{num(p.current)}<small> aulas/sem.</small></dd></div>
        </dl>
      )}
    </section>
  );
}

function GoalsCard({ today }: { today: string }) {
  const { openLog } = useOverlays();
  const profile = useProfile()?.profile;
  const lessons = useCollection('lessons') ?? [];
  const topics = useCollection('topics') ?? [];
  const reviews = useCollection('reviews') ?? [];
  const sessions = useCollection('sessions') ?? [];
  const goals = { ...DEFAULT_GOALS, ...profile?.goals };
  const reviewsDone = reviews.filter(r => r.date === today && r.targetKind === 'topic' && !r.id.endsWith('~0')).length;
  const due = topics.filter(t => t.memory && t.memory.dueAt <= today).length;
  const questions = questionsByDay(reviews, sessions).get(today)?.total ?? 0;
  const minutes = minutesOn(today, { lessons, sessions });
  const available = availableOn(today, profile);
  const startOfDay = new Date(`${today}T00:00:00`).getTime();
  const newTopics = lessons.filter(l => l.status === 'done' && (l.doneAt ?? 0) >= startOfDay).length
    + topics.filter(t => t.lessonIds.length === 0 && t.createdAt >= startOfDay).length;
  const items = [
    { label: plural(due + reviewsDone, 'revisão', 'revisões'), value: reviewsDone, target: due + reviewsDone, text: `${reviewsDone}/${due + reviewsDone}`, colour: 'var(--ring-1)', to: '/revisar' },
    { label: plural(goals.newTopics, 'tema novo', 'temas novos'), value: newTopics, target: goals.newTopics, text: `${newTopics}/${goals.newTopics}`, colour: 'var(--warn)', to: '/cronograma' },
    { label: `${goals.questions} questões`, value: questions, target: goals.questions, text: `${questions}/${goals.questions}`, colour: 'var(--ring-3)', to: undefined },
    { label: `${formatMinutes(available)} de estudo`, value: minutes, target: available, text: formatMinutes(minutes), colour: 'var(--ring-2)', to: '/progresso' },
  ].filter(g => g.target > 0);
  const done = items.filter(g => g.value >= g.target).length;
  const allDone = items.length > 0 && done === items.length;
  return (
    <section className="rf-card rf-goals-card" aria-labelledby="goals-title" data-complete={allDone || undefined}>
      <div className="rf-card-head"><h2 id="goals-title" className="rf-card-title">Metas de hoje</h2></div>
      {items.length === 0 ? <p className="rf-muted rf-small"><Link to="/ajustes#metas" viewTransition>Defina suas metas do dia</Link> para acompanhar aqui.</p> : (
        <div className="rf-goals-body">
          <GoalRing items={items} done={done} />
          <ul className="rf-goals">
            {items.map(g => {
              const ok = g.value >= g.target;
              return (
                <li key={g.label} data-done={ok} style={{ '--goal': g.colour } as CSSProperties}>
                  <span className="rf-goal-check" aria-hidden="true">{ok ? <Icon name="check" size={12} /> : null}</span>
                  {g.to ? <Link to={g.to} viewTransition>{g.label}</Link> : <button type="button" onClick={() => openLog({ kind: 'questions' })}>{g.label}</button>}
                  <span className="rf-num">{ok ? 'feito' : g.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {allDone && <p className="rf-pace-note" data-tone="ok" role="status"><strong>Metas de hoje cumpridas.</strong> O que vier agora é bônus; descansar também conta.</p>}
    </section>
  );
}

const point = (r: number, deg: number) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return `${(60 + r * Math.cos(rad)).toFixed(2)} ${(60 + r * Math.sin(rad)).toFixed(2)}`;
};
const arc = (r: number, from: number, to: number) => `M ${point(r, from)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${point(r, to)}`;

/** One ring split into a segment per goal; each segment fills with that goal's progress. */
function GoalRing({ items, done }: { items: { label: string; value: number; target: number; colour: string }[]; done: number }) {
  const gap = items.length > 1 ? 18 : 0; // Wider than the round caps, so segments never touch.
  const span = 360 / items.length;
  return (
    <div className="rf-goal-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        {items.map((g, i) => {
          const from = i * span + gap / 2;
          const to = (i + 1) * span - gap / 2;
          const fill = Math.min(1, g.target ? g.value / g.target : 0);
          return (
            <g key={g.label}>
              <path d={arc(50, from, to)} stroke={g.colour} className="rf-goal-track" />
              {fill > 0 && <path d={arc(50, from, from + Math.max(1, (to - from) * fill))} stroke={g.colour} className="rf-goal-fill" />}
            </g>
          );
        })}
      </svg>
      <p><strong className="rf-num">{done}<small>/{items.length}</small></strong><span>metas</span></p>
    </div>
  );
}

function ReviewsCard({ today }: { today: string }) {
  const { openReview } = useOverlays();
  const topics = useCollection('topics') ?? [];
  const subjects = useCollection('subjects');
  const due = topics.filter(t => t.memory && t.memory.dueAt <= today).sort((a, b) => (a.memory?.dueAt ?? '').localeCompare(b.memory?.dueAt ?? ''));
  const colour = (id: string) => subjects?.find(s => s.id === id)?.color;
  return (
    <section className="rf-card" aria-labelledby="due-title">
      <div className="rf-card-head"><h2 id="due-title" className="rf-card-title">Revisões de hoje</h2><Link to="/revisar" className="rf-card-link" viewTransition>{due.length ? `Ver as ${due.length}` : 'Abrir'}</Link></div>
      {due.length === 0 ? <p className="rf-muted rf-small">Nenhuma revisão pendente. As aulas concluídas entram aqui no dia certo.</p> : (
        <ul className="rf-mini-list">
          {due.slice(0, 5).map(t => {
            const late = t.memory && t.memory.dueAt < today ? Math.round((Date.parse(`${today}T12:00:00`) - Date.parse(`${t.memory.dueAt}T12:00:00`)) / 86_400_000) : 0;
            return (
              <li key={t.id}>
                <button type="button" onClick={() => openReview(t.id)} aria-label={`Revisar ${t.title}`}>
                  <span className="rf-dot" style={{ background: subjectColour(t.subjectId, colour(t.subjectId)) }} aria-hidden="true" />
                  <span className="rf-mini-title">{t.title}</span>
                  <span className="rf-mini-meta" data-late={late > 0}>{late > 0 ? `${late} dia${late > 1 ? 's' : ''}` : 'hoje'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function FocusCard({ today }: { today: string }) {
  const { openTopic } = useOverlays();
  const exams = useCollection('exams') ?? [];
  const topics = useCollection('topics') ?? [];
  const reviews = useCollection('reviews') ?? [];
  const stats = questionStats(topics, reviews);
  const dots = topics.map(t => ({ t, s: stats.byTopic.get(t.id) })).filter(d => d.s && d.s.total >= 5)
    .map(d => ({ id: d.t.id, title: d.t.title, acc: accuracy(d.s ?? { correct: 0, total: 0 }) ?? 0, imp: IMPORTANCE[d.t.priority ?? 'medium'] }));
  const focus = focusList(topics, reviews, today, 2, hardSubjects(exams));
  return (
    <section className="rf-card" aria-labelledby="focus-title">
      <div className="rf-card-head">
        <h2 id="focus-title" className="rf-card-title">Onde focar</h2>
        <Link to="/revisar/banco?mostrar=weak" className="rf-card-link rf-push-end" viewTransition>Ver todos</Link>
        <Help title="onde focar"><p>Cada ponto é um tema com 5 ou mais questões. Para cima, mais importante na prova; para a esquerda, menos acerto. O canto vermelho é onde uma revisão rende mais.</p></Help>
      </div>
      <div className="rf-matrix" role="img" aria-label={dots.length ? `${plural(dots.filter(d => d.acc < 0.7 && d.imp >= 0.5).length, 'tema importante', 'temas importantes')} com acerto abaixo de 70%` : 'Sem dados ainda'}>
        <span className="rf-matrix-hot">cai muito · erro muito</span>
        <span>cai muito · vou bem</span>
        <span>cai pouco · erro</span>
        <span>cai pouco · vou bem</span>
        {dots.slice(0, 60).map(d => (
          <i key={d.id} title={`${d.title}: ${Math.round(d.acc * 100)}%`} data-hot={d.acc < 0.7 && d.imp >= 0.5}
            style={{ insetInlineStart: `calc(${Math.min(94, Math.max(3, d.acc * 100))}% - 5px)`, insetBlockStart: `calc(${Math.min(92, Math.max(4, (1 - d.imp) * 100))}% - 5px)` }} />
        ))}
      </div>
      {focus.length ? (
        <ul className="rf-mini-list">
          {focus.map(f => (
            <li key={f.topic.id}>
              <button type="button" onClick={() => openTopic(f.topic.id)}>
                <span className="rf-mini-title">{f.topic.title}</span>
                <span className="rf-mini-meta" data-late="true">{f.reasons[0]}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="rf-muted rf-small">Registre questões nas revisões e os temas fracos aparecem aqui.</p>}
    </section>
  );
}

function WeekNumbers({ today }: { today: string }) {
  const profile = useProfile()?.profile;
  const lessons = useCollection('lessons') ?? [];
  const sessions = useCollection('sessions') ?? [];
  const reviews = useCollection('reviews') ?? [];
  const exams = useCollection('exams') ?? [];
  const goals = { ...DEFAULT_GOALS, ...profile?.goals };
  const week = currentWeek(today);
  const lastWeek = week.map(d => addDays(d, -7));
  const mins = (days: string[]) => days.reduce((sum, d) => sum + minutesOn(d, { lessons, sessions }), 0);
  const byDay = questionsByDay(reviews, sessions);
  const qWeek = questionsBetween(byDay, week[0], today);
  const month = questionsBetween(byDay, addDays(today, -29), today);
  const prevMonth = questionsBetween(byDay, addDays(today, -59), addDays(today, -30));
  const acc = accuracy(month);
  const prevAcc = accuracy(prevMonth);
  const days = activeDays({ lessons, sessions, reviews, exams });
  const cards = [
    { label: 'Horas · semana', value: formatMinutes(mins(week)), note: mins(week) === mins(lastWeek) ? 'igual à anterior' : `${mins(week) > mins(lastWeek) ? '+' : '−'}${formatMinutes(Math.abs(mins(week) - mins(lastWeek)))} que a anterior`, up: mins(week) >= mins(lastWeek), to: '/progresso' },
    { label: 'Questões · semana', value: String(qWeek.total), note: `meta ${goals.questions * 7}`, up: undefined, to: '/progresso' },
    { label: 'Acerto · 30 dias', value: acc === undefined ? '—' : `${Math.round(acc * 100)}%`, note: acc !== undefined && prevAcc !== undefined ? delta(acc * 100, prevAcc * 100, ' pontos') : `${month.total} questões`, up: acc !== undefined && prevAcc !== undefined ? acc >= prevAcc : undefined, to: '/revisar/banco' },
    { label: 'Sequência', value: `${streak(days, today)} ${streak(days, today) === 1 ? 'dia' : 'dias'}`, note: `recorde: ${bestStreak(days)}`, up: undefined, to: '/cronograma/agenda' },
  ];
  return (
    <section className="rf-kpis rf-span-3" aria-label="Números da semana">
      {cards.map(c => (
        <Link key={c.label} to={c.to} className="rf-kpi" viewTransition>
          <p className="rf-kpi-label">{c.label}</p>
          <p className="rf-kpi-value rf-num">{c.value}</p>
          <p className="rf-kpi-note" data-up={c.up}>{c.note}</p>
        </Link>
      ))}
    </section>
  );
}

function ForecastCard({ today }: { today: string }) {
  const profile = useProfile()?.profile;
  const topics = useCollection('topics') ?? [];
  const limit = { ...DEFAULT_GOALS, ...profile?.goals }.reviewLimit;
  const days = reviewForecast(topics, today, 14);
  const max = Math.max(limit * 1.15, ...days.map(d => d.count), 1);
  const over = days.filter(d => d.count > limit);
  const label = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' }).replace(/[.,]/g, '');
  return (
    <section className="rf-card rf-span-3" aria-labelledby="forecast-title">
      <div className="rf-card-head"><h2 id="forecast-title" className="rf-card-title">Revisões nos próximos 14 dias</h2><span className="rf-muted rf-small">limite diário: {limit}</span></div>
      <div className="rf-forecast">
        <i className="rf-forecast-limit" style={{ insetBlockEnd: `calc(${(limit / max) * 100}% + 1.1rem)` }} aria-hidden="true" />
        {days.map(d => (
          <Link key={d.date} to={`/cronograma/agenda?dia=${d.date}`} data-over={d.count > limit} data-today={d.date === today} viewTransition>
            <span className="rf-sr">{`${label(d.date)}: ${plural(d.count, 'revisão', 'revisões')}. Abrir na agenda`}</span>
            <span className="rf-num" aria-hidden="true">{d.count || ''}</span>
            <b style={{ blockSize: `${(d.count / max) * 100}%` }} />
            <small aria-hidden="true">{d.date === today ? 'hoje' : <><span>{label(d.date).split(' ')[0]} </span>{Number(d.date.slice(8))}</>}</small>
          </Link>
        ))}
      </div>
      <p className="rf-muted rf-small">
        {over.length ? `${label(over[0].date)} passa do limite (${over[0].count} revisões). Adiante algumas nos dias anteriores pela aba Revisões.`
          : topics.length ? 'Carga dentro do limite. As revisões vêm do FSRS-7, tema a tema.' : 'Conclua aulas para ver a previsão de revisões.'}
      </p>
    </section>
  );
}

export function HojePage() {
  const today = useToday();
  const { repo } = useRepository();
  const toast = useToast();
  const profile = useProfile()?.profile;
  const actions = useLessonActions();
  const lessons = useCollection('lessons');
  const subjects = useCollection('subjects');
  const [short, setShort] = useState(false);

  const subjectById = new Map<string, Subject>(subjects?.map(s => [s.id, s]));
  const todays = lessons ? sortForToday(lessons.filter(l => l.date === today)) : undefined;
  const late = lessons ? overdue(lessons, today) : [];
  const lessonsDone = todays?.filter(l => l.status === 'done').length ?? 0;
  const dateLabel = new Date(`${today}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  function redistribute() {
    if (!lessons) return;
    const moved = redistributeAll(lessons, today, (profile ?? defaultProfile(0)).weeklyMinutes);
    if (moved.length === 0) return;
    const before = lessons.filter(l => moved.some(m => m.id === l.id));
    repo.put('lessons', moved.map(l => ({ ...l, updatedAt: Date.now() })));
    toast({ message: `${plural(moved.length, 'aula', 'aulas')} com data nova a partir de hoje`, undo: () => repo.put('lessons', before) });
  }

  return (
    <div className="rf-page rf-today">
      <LargeTitle title="Hoje" eyebrow={dateLabel} />

      <div className="rf-dash">
        <WelcomeCard />
        <GoogleNudge />
        <NowCard today={today} short={short} setShort={setShort} />
        <GoalsCard today={today} />
        <PaceCard today={today} />
        <ReviewsCard today={today} />
        <TasksCard today={today} />
        <FocusCard today={today} />

        <div className="rf-dash-lessons rf-span-3">
          {late.length > 0 && (
            <InsetGroup
              id="atrasadas-title" title="Aulas atrasadas"
              trailing={
                <span className="rf-late-actions">
                  <Button variant="ghost" onClick={redistribute}>Redistribuir</Button>
                  <Button variant="ghost" onClick={() => { for (const l of late) actions.postpone(l); }}>Passar para amanhã</Button>
                </span>
              }
              footer="Redistribuir põe todas as aulas pendentes, de todos os planos, em fila a partir de hoje nos dias com tempo livre."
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
        </div>

        <WeekNumbers today={today} />
        <ForecastCard today={today} />
      </div>
    </div>
  );
}
