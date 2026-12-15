import { useState } from 'react';
import { Link } from 'react-router';
import { addDays } from '../../domain/dates';
import type { Lesson, Subject } from '../../domain/entities';
import { agendaMonth, loadLevel, REVIEW_MINUTES } from '../data/stats';
import { useCollection } from '../data/useCollection';
import { useProfile } from '../data/useProfile';
import { useRepository } from '../data/RepositoryProvider';
import { useToday } from '../data/useToday';
import { LargeTitle } from '../ui/apple';
import { formatMinutes, Help, Skeleton, plural } from '../ui/components';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/toast';
import { LessonRow } from './HojePage';

// Agenda: a month of lessons and expected reviews per day, coloured by load against the time
// available that weekday (Ajustes). Pick a day to see what is on it and move lessons around.

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const LEVEL_LABEL = { off: 'Livre', light: 'Folgado', full: 'Cheio', over: 'Acima do tempo' } as const;

const monthLabel = (month: string) => {
  const text = new Date(`${month}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const longDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

function MoveLesson({ lesson }: { lesson: Lesson }) {
  const { repo } = useRepository();
  const toast = useToast();
  return (
    <label className="rf-move">
      <span className="rf-sr">Mover “{lesson.title}” para</span>
      <input
        type="date" className="rf-input rf-input-compact" value={lesson.date ?? ''}
        onChange={e => {
          const date = e.target.value;
          if (!date || date === lesson.date) return;
          repo.put('lessons', [{ ...lesson, date, updatedAt: Date.now() }]);
          toast({ message: `Movida para ${longDay(date)}`, undo: () => repo.put('lessons', [lesson]) });
        }}
      />
    </label>
  );
}

export function AgendaPage() {
  const today = useToday();
  const lessons = useCollection('lessons');
  const topics = useCollection('topics');
  const subjects = useCollection('subjects');
  const profile = useProfile()?.profile;
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  // Picking a day outside the month on screen (padding days, "Próximo dia") follows it to its month.
  const pick = (date: string) => { setSelected(date); setMonth(date.slice(0, 7)); };

  if (!lessons || !topics) return <div className="rf-page"><Skeleton lines={6} /></div>;

  const dueDates = topics.flatMap(t => (t.memory ? [t.memory.dueAt] : []));
  const days = agendaMonth(month, lessons, dueDates, today, profile);
  const subjectById = new Map<string, Subject>(subjects?.map(s => [s.id, s]));
  const day = days.find(d => d.date === selected);
  const inMonth = days.filter(d => d.date.startsWith(month));
  const overloaded = inMonth.filter(d => d.date >= today && loadLevel(d) === 'over').length;

  const go = (by: number) => {
    const next = shiftMonth(month, by);
    setMonth(next);
    setSelected(next === today.slice(0, 7) ? today : `${next}-01`);
  };

  return (
    <div className="rf-page">
      <Link to="/cronograma" className="rf-back" viewTransition><Icon name="chevronLeft" size={18} /> Plano de estudo</Link>
      <LargeTitle title="Agenda" eyebrow="Aulas e revisões por dia" />

      <section className="rf-card rf-agenda" aria-labelledby="agenda-month">
        <div className="rf-agenda-head">
          <button type="button" className="rf-icon-button" aria-label="Mês anterior" onClick={() => go(-1)}><Icon name="chevronLeft" size={18} /></button>
          <h2 id="agenda-month" className="rf-card-title rf-agenda-title">{monthLabel(month)}</h2>
          <button type="button" className="rf-icon-button" aria-label="Próximo mês" onClick={() => go(1)}><Icon name="chevronRight" size={18} /></button>
          {month !== today.slice(0, 7) && <button type="button" className="rf-link-button" onClick={() => { setMonth(today.slice(0, 7)); setSelected(today); }}>Hoje</button>}
          <Help title="a agenda">
            <p>Cada dia soma o tempo das aulas pendentes e {REVIEW_MINUTES} min por revisão prevista pelo FSRS-7, e compara com o tempo que você reservou para aquele dia da semana em Ajustes.</p>
            <p>Revisões atrasadas contam no dia de hoje.</p>
          </Help>
        </div>
        <div className="rf-agenda-grid">
          <div className="rf-agenda-row" aria-hidden="true">
            {WEEKDAYS.map(w => <span key={w} className="rf-agenda-weekday">{w}</span>)}
          </div>
          {Array.from({ length: days.length / 7 }, (_, w) => (
            <div className="rf-agenda-row" key={days[w * 7].date}>
              {days.slice(w * 7, w * 7 + 7).map(d => {
                const level = loadLevel(d);
                const pending = d.lessons.filter(l => l.status !== 'done').length;
                const label = `${longDay(d.date)}: ${plural(d.lessons.length, 'aula', 'aulas')}, ${plural(d.reviews, 'revisão', 'revisões')}, ${formatMinutes(d.minutes)} de ${formatMinutes(d.available)}. ${LEVEL_LABEL[level]}`;
                return (
                  <button
                    key={d.date} type="button" aria-label={label} aria-pressed={d.date === selected}
                    className="rf-agenda-day" data-level={level} data-outside={!d.date.startsWith(month) || undefined}
                    data-today={d.date === today || undefined} data-past={d.date < today || undefined}
                    onClick={() => pick(d.date)}
                  >
                    <span className="rf-agenda-num">{Number(d.date.slice(8))}</span>
                    {(pending > 0 || d.reviews > 0) && (
                      <span className="rf-agenda-counts" aria-hidden="true">
                        {pending > 0 && <span>{pending}a</span>}
                        {d.reviews > 0 && <span>{d.reviews}r</span>}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <p className="rf-agenda-legend rf-muted rf-small">
          <span data-level="light" /> Folgado <span data-level="full" /> Cheio <span data-level="over" /> Acima do tempo · a = aulas, r = revisões
          {overloaded > 0 && <strong> · {plural(overloaded, 'dia', 'dias')} acima do tempo neste mês</strong>}
        </p>
      </section>

      {day && (
        <section className="rf-section" aria-labelledby="agenda-day">
          <div className="rf-agenda-dayhead">
            <h2 id="agenda-day" className="rf-section-title">{longDay(day.date)}</h2>
            <span className="rf-muted rf-small rf-num">{formatMinutes(day.minutes)} de {formatMinutes(day.available)} · {LEVEL_LABEL[loadLevel(day)]}</span>
          </div>
          {day.reviews > 0 && (
            <Link to="/revisar" className="rf-cell rf-cell-button rf-agenda-reviews">
              <Icon name="undo" size={18} />
              <span>{plural(day.reviews, 'revisão', 'revisões')} {day.date === today ? 'para hoje' : day.reviews === 1 ? 'prevista' : 'previstas'}</span>
              <Icon name="chevronRight" size={16} />
            </Link>
          )}
          {day.lessons.length === 0 ? <p className="rf-muted">Nenhuma aula neste dia.</p> : (
            <ul className="rf-agenda-lessons">
              {day.lessons.map(l => (
                <LessonRow key={l.id} lesson={l} subject={subjectById.get(l.subjectId)} extra={l.status !== 'done' && <MoveLesson lesson={l} />} />
              ))}
            </ul>
          )}
          <div className="rf-detail-actions">
            <button type="button" className="rf-link-button" onClick={() => pick(addDays(day.date, -1))}>← Dia anterior</button>
            <button type="button" className="rf-link-button" onClick={() => pick(addDays(day.date, 1))}>Próximo dia →</button>
          </div>
        </section>
      )}
    </div>
  );
}
